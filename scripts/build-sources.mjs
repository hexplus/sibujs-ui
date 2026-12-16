#!/usr/bin/env node
/**
 * Writes one Tailwind source file per component to `dist/sources/`.
 *
 *   node scripts/build-sources.mjs            → writes dist/sources/
 *   node scripts/build-sources.mjs --out dir  → writes somewhere else
 *
 * Why: Tailwind does not scan `node_modules`, so an npm consumer has to name
 * where the component classes are. Pointing `@source` at the package (its
 * `dist/` folder or `dist/index.js`) works, but `dist/index.js` holds every
 * component, so the stylesheet gets the utilities of all of them (about 130 kB
 * for an app that uses five). Pointing it at a single file inside
 * `node_modules` does not help either: Tailwind then scans that file's whole
 * folder.
 *
 * Each `dist/sources/<name>.css` instead holds one `@source inline("...")`
 * with the class names of that component and of every item it imports (Dialog
 * brings Button's), so the consumer imports exactly the components it uses:
 *
 *   @import "sibujs-ui/sources/button.css";
 *   @import "sibujs-ui/sources/dialog.css";
 *
 * The list is generated from the same registry build as `dist/registry/`, so
 * it always matches the shipped components. It is a superset: every
 * whitespace-separated word of every string literal in the component files.
 * Words that are not utilities generate nothing, so a superset costs nothing
 * in the output CSS; a missing class would leave a component unstyled.
 */

import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildRegistry } from "./registry/build.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/**
 * The contents of every string literal in a TS/JS source: "…", '…' and `…`.
 * A template's `${…}` parts are scanned as code (their own strings are
 * collected too) and replaced by a space in the template's text. Comments are
 * skipped, so an apostrophe in prose does not open a string. Escapes are
 * decoded.
 *
 * A regex literal is not recognised; a quote inside one could start a bogus
 * string. The components have none that contain quotes, and a bogus string
 * only adds words, which generate nothing unless they are utilities.
 *
 * @param {string} source
 * @returns {string[]}
 */
export function stringLiterals(source) {
	const out = [];
	const n = source.length;

	/** Scan code from `i`; with `inExpr`, stop after the `}` closing a `${`. */
	const code = (i, inExpr) => {
		let depth = 0;
		while (i < n) {
			const ch = source[i];
			const next = source[i + 1];
			if (ch === "/" && next === "/") {
				const end = source.indexOf("\n", i);
				i = end === -1 ? n : end;
			} else if (ch === "/" && next === "*") {
				const end = source.indexOf("*/", i + 2);
				i = end === -1 ? n : end + 2;
			} else if (ch === '"' || ch === "'") {
				let text = "";
				i++;
				while (i < n && source[i] !== ch && source[i] !== "\n") {
					if (source[i] === "\\") {
						text += source[i + 1] ?? "";
						i += 2;
					} else {
						text += source[i++];
					}
				}
				out.push(text);
				i++;
			} else if (ch === "`") {
				i = template(i + 1);
			} else if (inExpr && ch === "{") {
				depth++;
				i++;
			} else if (inExpr && ch === "}") {
				if (depth === 0) return i + 1;
				depth--;
				i++;
			} else {
				i++;
			}
		}
		return i;
	};

	/** Scan a template literal's body from `i`; returns the index after it. */
	const template = (i) => {
		let text = "";
		while (i < n && source[i] !== "`") {
			if (source[i] === "\\") {
				text += source[i + 1] ?? "";
				i += 2;
			} else if (source[i] === "$" && source[i + 1] === "{") {
				text += " ";
				i = code(i + 2, true);
			} else {
				text += source[i++];
			}
		}
		out.push(text);
		return i + 1;
	};

	code(0, false);
	return out;
}

/**
 * Words that could be class names: printable, no whitespace, at least one
 * letter, and none of the characters `@source inline("…")` gives a meaning to
 * (`"` and `\` end or escape the string, `{` `}` are brace expansion).
 *
 * @param {string} source
 * @returns {string[]} sorted, unique
 */
export function classCandidates(source) {
	const words = new Set();
	for (const literal of stringLiterals(source)) {
		for (const word of literal.split(/\s+/)) {
			if (!word || !/[a-z]/i.test(word)) continue;
			if (/["\\{}`$]/.test(word) || !/^[\x21-\x7e]+$/.test(word)) continue;
			// Import specifiers and paths are never classes.
			if (/^(\.{1,2}\/|@\/)/.test(word)) continue;
			words.add(word);
		}
	}
	return [...words].sort();
}

/**
 * One `{ name, css, classes }` per component (registry `registry:ui` item),
 * covering the component and the items it imports.
 *
 * @param {string} [root]
 */
export function buildSources(root = ROOT) {
	const { items } = buildRegistry(root);
	const byName = new Map(items.map((item) => [item.name, item]));
	const closure = (name, seen = new Set()) => {
		if (seen.has(name)) return seen;
		seen.add(name);
		for (const dep of byName.get(name)?.registryDependencies ?? []) closure(dep, seen);
		return seen;
	};
	const out = [];
	for (const item of items) {
		if (item.type !== "registry:ui") continue;
		const words = new Set();
		for (const name of closure(item.name)) {
			for (const file of byName.get(name)?.files ?? []) {
				if (!/\.[cm]?[jt]s$/.test(file.path)) continue;
				for (const word of classCandidates(file.content)) words.add(word);
			}
		}
		const classes = [...words].sort();
		const css =
			`/* sibujs-ui ${item.name}: the class names its components use (and those of the items it imports).\n` +
			`   Import it after tailwindcss and the themes: @import "sibujs-ui/sources/${item.name}.css"; */\n` +
			`@source inline("${classes.join(" ")}");\n`;
		out.push({ name: item.name, css, classes });
	}
	return out;
}

/**
 * Write `dist/sources/` (or `outDir`). Stale `.css` files from an earlier run
 * are deleted; nothing else in the folder is touched.
 */
export function writeSources(outDir, root = ROOT) {
	const sources = buildSources(root);
	mkdirSync(outDir, { recursive: true });
	for (const entry of readdirSync(outDir, { withFileTypes: true })) {
		if (entry.isFile() && entry.name.endsWith(".css"))
			rmSync(join(outDir, entry.name), { force: true });
	}
	for (const { name, css } of sources) writeFileSync(join(outDir, `${name}.css`), css);
	return sources;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
	const flag = process.argv.indexOf("--out");
	const target = flag === -1 ? join(ROOT, "dist/sources") : process.argv[flag + 1];
	if (!target || target.startsWith("-")) {
		console.error("[sources] --out needs a directory");
		process.exit(1);
	}
	const outDir = resolve(target);
	const sources = writeSources(outDir);
	console.log(`[sources] wrote ${sources.length} files to ${outDir}`);
}
