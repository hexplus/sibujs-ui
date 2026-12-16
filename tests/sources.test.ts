// @vitest-environment node
// ============================================================================
// Per-component Tailwind sources (dist/sources/<name>.css)
// ============================================================================
//
// Tailwind skips node_modules, so an npm consumer names the component classes'
// source. The documented `@source "../node_modules/sibujs-ui/dist"` scans
// dist/index.js, which holds every component, so a five-component app got the
// utilities of all 56 (133.7 kB of CSS against 30.0 kB for the five; measured
// with @tailwindcss/vite 4.3). `@source` on a single file inside node_modules
// does not help: Tailwind then scans the file's whole folder.
//
// scripts/build-sources.mjs writes one `@source inline("...")` file per
// component, with its class names and those of everything it imports, so a
// consumer imports `sibujs-ui/sources/<name>.css` for what it uses.

import {
	existsSync,
	lstatSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { compile } from "tailwindcss";
import { describe, expect, it } from "vitest";
import {
	buildSources,
	classCandidates,
	GENERATED_HEADER,
	isGeneratedSource,
	stringLiterals,
	writeSources,
} from "../scripts/build-sources.mjs";
import { buildRegistry } from "../scripts/registry/build.mjs";

const ROOT = resolve(__dirname, "..");
const require = createRequire(import.meta.url);

/** Compile a stylesheet the way a consumer's Tailwind build would. */
async function compileCss(css: string): Promise<string> {
	const compiler = await compile(css, {
		base: ROOT,
		loadStylesheet: async (id: string, base: string) => {
			const path = id === "tailwindcss" ? require.resolve("tailwindcss/index.css") : resolve(base, id);
			return { path, base: dirname(path), content: readFileSync(path, "utf8") };
		},
	});
	return compiler.build([]);
}

const sources = buildSources();
const byName = new Map(sources.map((s) => [s.name, s]));

describe("string literal scan", () => {
	it("collects strings, including inside template expressions, and skips comments", () => {
		const src = [
			'const a = "x y"; // don\'t "comment"',
			"/* it's a comment */",
			'const b = `p ${c ? "q r" : `s ${"t"}`} u`;',
			"const d = 'v\\'w';",
		].join("\n");
		expect(stringLiterals(src).sort()).toEqual(["p   u", "q r", "s  ", "t", "v'w", "x y"].sort());
	});

	it("keeps class-shaped words and drops what inline() would misread", () => {
		const words = classCandidates(
			'cn("h-9 [&>svg]:size-4 data-[state=open]:bg-accent", "a\\"b", "{x,y}", "@/lib/utils", "42")',
		);
		expect(words).toEqual(expect.arrayContaining(["h-9", "[&>svg]:size-4", "data-[state=open]:bg-accent"]));
		expect(words.some((w) => /["{}\\]/.test(w))).toBe(false);
		expect(words).not.toContain("@/lib/utils");
		expect(words).not.toContain("42");
	});
});

describe("dist/sources", () => {
	it("has one file per component", () => {
		const items = buildRegistry().items as Array<{ name: string; type: string }>;
		const ui = items.filter((i) => i.type === "registry:ui").map((i) => i.name);
		expect(sources.map((s) => s.name).sort()).toEqual(ui.sort());
	});

	it("each file is a single well-formed @source inline()", () => {
		for (const { name, css } of sources) {
			const body = css.replace(/\/\*[\s\S]*?\*\//g, "").trim();
			expect(body, name).toMatch(/^@source inline\("[^"\\{}]+"\);$/);
		}
	});

	it("covers the component and what it imports", () => {
		const badge = byName.get("badge")?.classes ?? [];
		expect(badge).toEqual(expect.arrayContaining(["bg-success", "bg-warning", "inline-flex"]));
		// Dialog imports Button (DialogFooter's close button), so it carries
		// Button's variants.
		const button = byName.get("button")?.classes ?? [];
		const dialog = new Set(byName.get("dialog")?.classes ?? []);
		expect(button.length).toBeGreaterThan(20);
		expect(button.filter((c) => !dialog.has(c))).toEqual([]);
	});

	it("Tailwind generates the component utilities from it, and nothing from other components", async () => {
		const base = readFileSync(resolve(ROOT, "src/themes/base.css"), "utf8");
		const head = `@import "tailwindcss";\n${base}\n`;
		const css = await compileCss(head + (byName.get("badge")?.css ?? ""));
		expect(css).toContain(".bg-success");
		expect(css).toContain(".bg-warning");
		// `@theme inline` resolves the Tailwind color straight to the token.
		expect(css).toContain("var(--success)");
		// A Sidebar-only utility is not pulled in by Badge.
		expect(css).not.toContain("sidebar-width");
	});

	it("Switch and NativeSelect utilities compile to the intended CSS", async () => {
		const base = readFileSync(resolve(ROOT, "src/themes/base.css"), "utf8");
		const head = `@import "tailwindcss";\n${base}\n`;
		const sw = await compileCss(head + (byName.get("switch")?.css ?? ""));
		expect(sw).toMatch(/transition-property:\s*color,\s*background-color,\s*border-color,\s*box-shadow/);
		expect(sw).toMatch(
			/@media \(prefers-reduced-motion: reduce\)\s*\{\s*\.motion-reduce\\:transition-none\s*\{\s*transition-property: none/,
		);
		const ns = await compileCss(head + (byName.get("native-select")?.css ?? ""));
		expect(ns).toMatch(/:is\(\.dark \*\)\s*\{\s*color-scheme: dark/);
		expect(ns).toMatch(/option\s*\{\s*background-color: var\(--popover\)/);
	});

	it("focus rings compile to the opaque ring color, with no color-mix", async () => {
		const base = readFileSync(resolve(ROOT, "src/themes/base.css"), "utf8");
		const head = `@import "tailwindcss";\n${base}\n`;
		for (const name of ["switch", "button", "input"]) {
			const css = await compileCss(head + (byName.get(name)?.css ?? ""));
			const ringColors = [...css.matchAll(/--tw-ring-color:\s*([^;]+);/g)].map((m) => m[1]);
			expect(ringColors, name).toContain("var(--ring)");
			expect(ringColors.filter((c) => c.includes("color-mix")), name).toEqual([]);
		}
	});
});

describe("writeSources", () => {
	const withDir = (run: (dir: string) => void) => {
		const dir = mkdtempSync(join(tmpdir(), "sibujs-ui-sources-"));
		try {
			run(dir);
		} finally {
			rmSync(dir, { recursive: true, force: true });
		}
	};

	it("starts every file it writes with the generated header", () => {
		withDir((dir) => {
			const written = writeSources(dir);
			for (const { name } of written) {
				const file = join(dir, `${name}.css`);
				expect(readFileSync(file, "utf8").startsWith(`${GENERATED_HEADER}\n`), name).toBe(true);
				expect(isGeneratedSource(file), name).toBe(true);
			}
		});
	});

	it("deletes stale generated files and keeps hand-written CSS in the same folder", () => {
		withDir((dir) => {
			// A component removed since the last build, from this version and from
			// an unreleased one that wrote the older header.
			writeFileSync(join(dir, "removed-component.css"), `${GENERATED_HEADER}\n@source inline("p-1");\n`);
			writeFileSync(
				join(dir, "old-component.css"),
				'/* sibujs-ui old-component: the class names its components use (and those of the items it imports). */\n',
			);
			// Hand-written files, one of them with a generated-looking body.
			writeFileSync(join(dir, "app.css"), '@import "tailwindcss";\n');
			writeFileSync(join(dir, "overrides.css"), `/* mine */\n${GENERATED_HEADER}\n`);
			writeFileSync(join(dir, "keep.txt"), "mine");

			const written = writeSources(dir);

			expect(existsSync(join(dir, "removed-component.css"))).toBe(false);
			expect(existsSync(join(dir, "old-component.css"))).toBe(false);
			expect(readFileSync(join(dir, "app.css"), "utf8")).toBe('@import "tailwindcss";\n');
			expect(readFileSync(join(dir, "overrides.css"), "utf8")).toBe(`/* mine */\n${GENERATED_HEADER}\n`);
			expect(readFileSync(join(dir, "keep.txt"), "utf8")).toBe("mine");
			expect(existsSync(join(dir, `${written[0].name}.css`))).toBe(true);
		});
	});

	it("replaces its own files on a second run", () => {
		withDir((dir) => {
			writeSources(dir);
			writeFileSync(join(dir, "button.css"), `${GENERATED_HEADER}\n@source inline("outdated");\n`);
			const written = writeSources(dir);
			const button = written.find(({ name }) => name === "button");
			expect(readFileSync(join(dir, "button.css"), "utf8")).toBe(button?.css);
		});
	});

	it("refuses to overwrite a hand-written file with a component's name, and changes nothing", () => {
		withDir((dir) => {
			writeFileSync(join(dir, "button.css"), ".btn { color: red; }\n");
			writeFileSync(join(dir, "removed-component.css"), `${GENERATED_HEADER}\n`);
			expect(() => writeSources(dir)).toThrow(/did not write: button\.css \(a file this script did not write\)/);
			expect(readFileSync(join(dir, "button.css"), "utf8")).toBe(".btn { color: red; }\n");
			expect(existsSync(join(dir, "removed-component.css"))).toBe(true);
			expect(existsSync(join(dir, "card.css"))).toBe(false);
		});
	});

	it("generates every file into an empty folder and nothing else", () => {
		withDir((dir) => {
			const out = join(dir, "out");
			const written = writeSources(out);
			expect(readdirSync(out).sort()).toEqual(written.map(({ name }) => `${name}.css`).sort());
		});
	});

	it("refuses a directory at a generated path, and leaves it and everything else as it was", () => {
		withDir((dir) => {
			mkdirSync(join(dir, "button.css"));
			writeFileSync(join(dir, "button.css", "inside.txt"), "mine");
			writeFileSync(join(dir, "removed-component.css"), `${GENERATED_HEADER}\n`);
			expect(() => writeSources(dir)).toThrow(/button\.css \(a directory\)/);
			expect(readFileSync(join(dir, "button.css", "inside.txt"), "utf8")).toBe("mine");
			// Validation runs before cleanup: the stale generated file is still there.
			expect(existsSync(join(dir, "removed-component.css"))).toBe(true);
			expect(existsSync(join(dir, "card.css"))).toBe(false);
		});
	});

	it("compares names without case, as a Windows or macOS disk does", () => {
		withDir((dir) => {
			writeFileSync(join(dir, "Button.css"), ".mine {}\n");
			expect(() => writeSources(dir)).toThrow(/Button\.css \(a file this script did not write\)/);
			expect(readFileSync(join(dir, "Button.css"), "utf8")).toBe(".mine {}\n");
		});
	});

	it("names every conflicting entry in one error and says nothing was changed", () => {
		withDir((dir) => {
			writeFileSync(join(dir, "button.css"), ".mine {}\n");
			mkdirSync(join(dir, "card.css"));
			expect(() => writeSources(dir)).toThrow(
				/has entries this script did not write: .*button\.css \(a file this script did not write\).*card\.css \(a directory\).*Nothing was changed/,
			);
		});
	});

	it("never counts a directory link as its own, and refuses one at a generated path", () => {
		// A directory junction (Windows) or directory symlink (elsewhere): no
		// extra permission needed on any platform.
		withDir((dir) => {
			const outside = join(dir, "outside");
			const out = join(dir, "out");
			mkdirSync(outside);
			mkdirSync(out);
			symlinkSync(outside, join(out, "button.css"), "junction");
			expect(() => writeSources(out)).toThrow(/button\.css \(a symbolic link\)/);
			expect(lstatSync(join(out, "button.css")).isSymbolicLink()).toBe(true);
			expect(readdirSync(outside)).toEqual([]);
		});
	});

	// File symbolic links need Developer Mode or an elevated shell on Windows.
	// Probe once; the tests below are skipped (and say so) where links can't be made.
	const canLinkFiles = (() => {
		const dir = mkdtempSync(join(tmpdir(), "sibujs-ui-symlink-probe-"));
		try {
			symlinkSync(join(dir, "missing"), join(dir, "link"), "file");
			return true;
		} catch {
			return false;
		} finally {
			rmSync(dir, { recursive: true, force: true });
		}
	})();
	if (!canLinkFiles) {
		console.warn(
			"[sources.test] skipped the file symbolic link tests: this account cannot create file symlinks (on Windows, enable Developer Mode or run elevated)",
		);
	}

	it.skipIf(!canLinkFiles)("refuses a dangling symbolic link at a generated path and never creates its target", () => {
		withDir((dir) => {
			const out = join(dir, "out");
			const target = join(dir, "outside", "planted.css");
			mkdirSync(out);
			mkdirSync(join(dir, "outside"));
			symlinkSync(target, join(out, "button.css"), "file");
			writeFileSync(join(out, "removed-component.css"), `${GENERATED_HEADER}\n`);
			expect(() => writeSources(out)).toThrow(/button\.css \(a symbolic link\)/);
			expect(existsSync(target)).toBe(false);
			expect(lstatSync(join(out, "button.css")).isSymbolicLink()).toBe(true);
			expect(existsSync(join(out, "removed-component.css"))).toBe(true);
			expect(existsSync(join(out, "card.css"))).toBe(false);
		});
	});

	it.skipIf(!canLinkFiles)("refuses a symbolic link to an existing file and leaves that file as it was", () => {
		withDir((dir) => {
			const out = join(dir, "out");
			const external = join(dir, "external.css");
			mkdirSync(out);
			writeFileSync(external, ".external {}\n");
			symlinkSync(external, join(out, "button.css"), "file");
			expect(() => writeSources(out)).toThrow(/button\.css \(a symbolic link\)/);
			expect(readFileSync(external, "utf8")).toBe(".external {}\n");
			expect(lstatSync(join(out, "button.css")).isSymbolicLink()).toBe(true);
		});
	});

	it.skipIf(!canLinkFiles)("never deletes or follows a link to a generated-looking file during cleanup", () => {
		withDir((dir) => {
			const out = join(dir, "out");
			const external = join(dir, "external.css");
			mkdirSync(out);
			writeFileSync(external, `${GENERATED_HEADER}\n@source inline("p-1");\n`);
			symlinkSync(external, join(out, "removed-component.css"), "file");
			expect(isGeneratedSource(join(out, "removed-component.css"))).toBe(false);
			writeSources(out);
			expect(lstatSync(join(out, "removed-component.css")).isSymbolicLink()).toBe(true);
			expect(readFileSync(external, "utf8")).toBe(`${GENERATED_HEADER}\n@source inline("p-1");\n`);
		});
	});
});
