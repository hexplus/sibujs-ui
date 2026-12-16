#!/usr/bin/env node
/**
 * WCAG contrast check for the theme tokens in `src/themes/`.
 *
 *   node scripts/check-contrast.mjs          → prints a table, exits 1 on a failure
 *   node scripts/check-contrast.mjs --fix    → also prints the smallest lightness
 *                                              change that makes each failure pass
 *
 * tests/theme-contrast.test.ts runs the same checks, so CI fails when a token
 * change breaks one.
 *
 * Each theme is resolved the way a page applies it: `default.css` first, then
 * the accent file on top (accents override only some tokens), separately for
 * light (`:root`) and dark (`.dark`). `base.css` holds no color values, only
 * the Tailwind `@theme` bridge, so it resolves to `default.css`.
 *
 * Colors are converted OKLCH -> OKLab -> linear sRGB, then measured twice:
 *
 *  - clipped to the sRGB gamut, which is what an sRGB display shows; and
 *  - unclipped, which is the color's true luminance, what a wide-gamut
 *    display shows for a color sRGB cannot hold.
 *
 * A pair passes only if both pass, so the result holds on either display.
 * Contrast is the WCAG 2 ratio of relative luminances.
 *
 * Focus indicators are measured as the components draw them: the ring colors
 * and their opacity modifiers (`ring-ring/50`) are read from
 * `src/components/*.ts`, and the outline color from `base.css`, and a
 * translucent color is composited over each surface before it is measured.
 */

import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const THEMES_DIR = join(ROOT, "src/themes");

/** The 10 accent themes, applied on top of `default.css`. */
export const ACCENTS = ["amber", "blue", "green", "orange", "purple", "red", "rose", "teal", "violet", "yellow"];

/**
 * Text pairs, held to 4.5:1 (WCAG 2 text contrast, 1.4.3): the success and
 * warning variants put `-foreground` text on the color (Badge) and the color
 * as text on a card (Alert), whose description draws it at 90% opacity.
 */
export const TEXT_PAIRS = [
	{ fg: "--success-foreground", bg: "--success", min: 4.5, use: "Badge success text" },
	{ fg: "--warning-foreground", bg: "--warning", min: 4.5, use: "Badge warning text" },
	{ fg: "--success", bg: "--card", min: 4.5, use: "Alert success title" },
	{ fg: "--warning", bg: "--card", min: 4.5, use: "Alert warning title" },
	{ fg: "--success", bg: "--card", min: 4.5, alpha: 0.9, use: "Alert success description (90%)" },
	{ fg: "--warning", bg: "--card", min: 4.5, alpha: 0.9, use: "Alert warning description (90%)" },
];

/**
 * Focus indicators are held to 3:1 (WCAG 2.2 non-text contrast, 1.4.11)
 * against the surfaces they are drawn on. A ring is a box-shadow outside the
 * element, so it lies on what is behind the element: the page, a card, a
 * popover or dialog, a TabsList (`--muted`) and, for the controls a Sidebar
 * holds (SidebarInput, SidebarTrigger), `--sidebar`. `--sidebar-ring` is only
 * used inside the Sidebar. The status colors are the rings of the destructive,
 * success and warning variants and of an invalid control.
 *
 * A ring color a component uses that is not listed here fails the check, so a
 * new one is measured before it ships.
 */
export const FOCUS_SURFACES = {
	"--ring": ["--background", "--card", "--popover", "--muted", "--sidebar"],
	"--sidebar-ring": ["--sidebar"],
	"--destructive": ["--background", "--card", "--popover", "--muted"],
	"--success": ["--background", "--card", "--popover", "--muted"],
	"--warning": ["--background", "--card", "--popover", "--muted"],
};

/** Ring color utilities in the components that are not focus indicators. */
export const DECORATIVE_RINGS = [
	"ring-background", // avatar.ts: the gap between stacked avatars
	"ring-foreground/10", // combobox.ts: the popup's hairline edge
];

/** Words after `ring-` / `outline-` that are not colors. */
const NOT_A_COLOR = /^(?:offset(?:-.*)?|inset|none|hidden|solid|dashed|dotted|double)$/;

/**
 * The ring and outline colors in a component's class strings, with the opacity
 * of their modifier (`ring-ring/50` is `--ring` at 0.5). Variants are ignored:
 * every ring color a component sets is drawn when the ring is shown.
 *
 * @param {string} source
 * @returns {Array<{ utility: string; token: string; alpha: number }>}
 */
export function ringColors(source) {
	const out = [];
	for (const m of source.matchAll(/(?<=^|[\s"'`:])(ring|outline)-([a-z][a-z-]*)(?:\/(\d+))?(?=[\s"'`]|$)/g)) {
		if (NOT_A_COLOR.test(m[2])) continue;
		const utility = m[0];
		if (DECORATIVE_RINGS.includes(utility)) continue;
		out.push({ utility, token: `--${m[2]}`, alpha: m[3] ? Number(m[3]) / 100 : 1 });
	}
	return out;
}

/**
 * The opacity `base.css` gives the default outline color (`outline-color` in
 * its base layer), as a ring color usage.
 *
 * @param {string} css
 */
export function outlineColors(css) {
	const out = [];
	for (const [, value] of css.matchAll(/outline-color:\s*([^;]+);/g)) {
		const plain = /^var\((--[\w-]+)\)$/.exec(value.trim());
		const mixed = /^color-mix\(in \w+,\s*var\((--[\w-]+)\)\s+([\d.]+)%,\s*transparent\)$/.exec(value.trim());
		if (plain) out.push({ utility: `outline-color: ${value.trim()}`, token: plain[1], alpha: 1 });
		else if (mixed) out.push({ utility: `outline-color: ${value.trim()}`, token: mixed[1], alpha: Number(mixed[2]) / 100 });
		else out.push({ utility: `outline-color: ${value.trim()}`, token: "(unreadable)", alpha: 1 });
	}
	return out;
}

/**
 * Every focus indicator color the package draws, grouped by token and
 * opacity, with the files that use it.
 *
 * @param {string} [root]
 * @returns {Array<{ token: string; alpha: number; utilities: string[]; files: string[] }>}
 */
export function focusIndicators(root = ROOT) {
	const found = [];
	const dir = join(root, "src/components");
	for (const file of readdirSync(dir).filter((f) => f.endsWith(".ts")).sort()) {
		for (const use of ringColors(readFileSync(join(dir, file), "utf8"))) found.push({ ...use, file });
	}
	for (const use of outlineColors(readFileSync(join(root, "src/themes/base.css"), "utf8")))
		found.push({ ...use, file: "base.css" });
	return groupIndicators(found);
}

/**
 * @param {Array<{ utility: string; token: string; alpha: number; file: string }>} found
 */
export function groupIndicators(found) {
	const groups = new Map();
	for (const { utility, token, alpha, file } of found) {
		const key = `${token}@${alpha}`;
		const group = groups.get(key) ?? { token, alpha, utilities: [], files: [] };
		if (!group.utilities.includes(utility)) group.utilities.push(utility);
		if (!group.files.includes(file)) group.files.push(file);
		groups.set(key, group);
	}
	return [...groups.values()];
}

/**
 * The 3:1 pairs for the given indicators: each color, at its opacity, on each
 * surface listed for it in FOCUS_SURFACES. A color with no surfaces listed
 * gives a pair against `(no surfaces listed)`, which fails.
 *
 * @param {ReturnType<typeof focusIndicators>} indicators
 */
export function focusPairs(indicators) {
	return indicators.flatMap(({ token, alpha, files }) =>
		(FOCUS_SURFACES[token] ?? ["(no surfaces listed)"]).map((bg) => ({
			fg: token,
			bg,
			min: 3,
			alpha,
			use: `focus indicator (${files.join(", ")})`,
		})),
	);
}

// ---------------------------------------------------------------------------
// CSS parsing
// ---------------------------------------------------------------------------

/**
 * Read the custom properties of a theme file, per mode.
 *
 * @param {string} css
 * @returns {{ light: Record<string, string>; dark: Record<string, string> }}
 */
export function parseTheme(css) {
	const out = { light: {}, dark: {} };
	const stripped = css.replace(/\/\*[\s\S]*?\*\//g, "");
	for (const [, selector, body] of stripped.matchAll(/(:root|\.dark)\s*\{([^}]*)\}/g)) {
		const target = selector === ":root" ? out.light : out.dark;
		for (const [, name, value] of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
			target[name] = value.trim();
		}
	}
	return out;
}

/** @param {string} file a file name in src/themes */
export function readTheme(file) {
	return parseTheme(readFileSync(join(THEMES_DIR, file), "utf8"));
}

/**
 * The tokens a page sees for one theme file: `default.css` with the file's own
 * tokens on top.
 *
 * @param {string} file e.g. "violet.css", "default.css" or "base.css"
 */
export function resolveTheme(file) {
	const base = readTheme("default.css");
	if (file === "default.css" || file === "base.css")
		return { light: base.light, dark: { ...base.light, ...base.dark }, darkNested: { ...base.light, ...base.dark } };
	const accent = readTheme(file);
	return {
		light: { ...base.light, ...accent.light },
		// `:root` and `.dark` have the same specificity, so with `class="dark"`
		// on <html> the later file wins: an accent's light value overrides the
		// default dark one unless the accent also sets it under `.dark`.
		dark: { ...base.light, ...base.dark, ...accent.light, ...accent.dark },
		// With `.dark` on a descendant, every `.dark` value wins over `:root`.
		darkNested: { ...base.light, ...accent.light, ...base.dark, ...accent.dark },
	};
}

// ---------------------------------------------------------------------------
// Color math
// ---------------------------------------------------------------------------

/**
 * Parse `oklch(L C H)` or `oklch(L C H / A)`. L may be a number or a percent.
 *
 * @param {string} value
 * @returns {{ l: number; c: number; h: number; alpha: number } | null}
 */
export function parseOklch(value) {
	const m = /^oklch\(\s*([\d.]+%?)\s+([\d.]+)\s+([\d.]+)\s*(?:\/\s*([\d.]+%?)\s*)?\)$/.exec(value.trim());
	if (!m) return null;
	const num = (s) => (s.endsWith("%") ? Number.parseFloat(s) / 100 : Number.parseFloat(s));
	return { l: num(m[1]), c: Number.parseFloat(m[2]), h: Number.parseFloat(m[3]), alpha: m[4] ? num(m[4]) : 1 };
}

/** OKLCH -> linear sRGB, unclipped. */
export function oklchToLinearSrgb({ l, c, h }) {
	const rad = (h * Math.PI) / 180;
	const a = c * Math.cos(rad);
	const b = c * Math.sin(rad);
	const l_ = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
	const m_ = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
	const s_ = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
	return [
		4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
		-1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
		-0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_,
	];
}

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const encode = (x) => (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055);
const decode = (x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);

/** True when the color fits in sRGB (with a little rounding slack). */
export function inSrgbGamut(color) {
	return oklchToLinearSrgb(color).every((x) => x >= -1e-4 && x <= 1 + 1e-4);
}

/** Relative luminance from linear sRGB channels. */
const luminanceOf = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/**
 * Relative luminance of `fg` drawn over `bg`, on an sRGB display (`clip`) or
 * with the color's true luminance (`!clip`). A translucent `fg` is composited
 * over `bg` in gamma-encoded sRGB, the way browsers blend.
 */
function layered(fg, bg, alpha, clip) {
	const lin = (c) => {
		const v = oklchToLinearSrgb(c);
		return clip ? v.map(clamp01) : v;
	};
	const top = lin(fg);
	if (alpha >= 1) return luminanceOf(top);
	const under = lin(bg);
	const mixed = top.map((t, i) => {
		const te = encode(clamp01(t));
		const ue = encode(clamp01(under[i]));
		return decode(te * alpha + ue * (1 - alpha));
	});
	return luminanceOf(mixed);
}

/** WCAG 2 contrast ratio of two relative luminances. */
export function ratio(y1, y2) {
	const [hi, lo] = y1 > y2 ? [y1, y2] : [y2, y1];
	return (Math.max(0, hi) + 0.05) / (Math.max(0, lo) + 0.05);
}

/**
 * Contrast of two OKLCH colors: the lower of the sRGB-display and true
 * luminance results.
 *
 * @param {{ l: number; c: number; h: number }} fg
 * @param {{ l: number; c: number; h: number }} bg
 * @param {number} [alpha] opacity of `fg` over `bg`
 */
export function contrast(fg, bg, alpha = 1) {
	const clipped = ratio(layered(fg, bg, alpha, true), layered(bg, bg, 1, true));
	const wide = ratio(layered(fg, bg, alpha, false), layered(bg, bg, 1, false));
	return Math.min(clipped, wide);
}

/**
 * The smallest lightness change (in steps of 0.001, chroma and hue kept) that
 * makes `fg` reach `min` against `bg`, moving away from the background.
 *
 * @returns {string | null} the new `oklch(...)` value, or null if none exists
 */
export function smallestFix(fg, bg, min, alpha = 1) {
	const dir = bg.l > fg.l || (bg.l === fg.l && bg.l > 0.5) ? -1 : 1;
	for (let step = 1; step <= 1000; step++) {
		const l = Math.round((fg.l + dir * step * 0.001) * 1000) / 1000;
		if (l < 0 || l > 1) break;
		const next = { ...fg, l };
		if (contrast(next, bg, alpha) >= min) return formatOklch(next);
	}
	return null;
}

/** @param {{ l: number; c: number; h: number; alpha?: number }} c */
export function formatOklch({ l, c, h }) {
	return `oklch(${l} ${c} ${h})`;
}

// ---------------------------------------------------------------------------
// The check
// ---------------------------------------------------------------------------

/** Every theme file the package ships, in the order the table prints them. */
export function themeFiles() {
	return ["base.css", "default.css", ...ACCENTS.map((a) => `${a}.css`)];
}

/**
 * Run every pair for every theme file and mode: the focus indicators the
 * components draw (or `options.indicators`) and the text pairs.
 *
 * `darkNested` rows appear only when a checked token differs between `.dark`
 * on <html> and `.dark` on a descendant.
 *
 * @param {{ indicators?: ReturnType<typeof focusIndicators> }} [options]
 * @returns {Array<{ file: string; mode: "light" | "dark" | "darkNested"; fg: string; bg: string;
 *   fgValue: string; bgValue: string; min: number; alpha: number; ratio: number;
 *   pass: boolean; use: string; fix: string | null }>}
 */
export function checkAll({ indicators = focusIndicators() } = {}) {
	const pairs = [...focusPairs(indicators), ...TEXT_PAIRS];
	const rows = [];
	for (const file of themeFiles()) {
		const theme = resolveTheme(file);
		const tokenNames = pairs.flatMap((p) => [p.fg, p.bg]);
		const nestedDiffers = tokenNames.some((t) => theme.dark[t] !== theme.darkNested[t]);
		const modes = nestedDiffers ? ["light", "dark", "darkNested"] : ["light", "dark"];
		for (const mode of modes) {
			const tokens = theme[mode];
			for (const pair of pairs) {
				const fgValue = tokens[pair.fg];
				const bgValue = tokens[pair.bg];
				const fg = fgValue && parseOklch(fgValue);
				const bg = bgValue && parseOklch(bgValue);
				if (!fg || !bg) {
					rows.push({
						file,
						mode,
						...pair,
						alpha: pair.alpha ?? 1,
						fgValue: fgValue ?? "(missing)",
						bgValue: bgValue ?? "(missing)",
						ratio: 0,
						pass: false,
						fix: null,
					});
					continue;
				}
				const alpha = pair.alpha ?? 1;
				const r = contrast(fg, bg, alpha);
				const pass = r >= pair.min;
				rows.push({
					file,
					mode,
					...pair,
					alpha,
					fgValue,
					bgValue,
					ratio: r,
					pass,
					fix: pass ? null : smallestFix(fg, bg, pair.min, alpha),
				});
			}
		}
	}
	return rows;
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;

if (isMain) {
	const showFix = process.argv.includes("--fix");
	const rows = checkAll();
	let failures = 0;
	for (const row of rows) {
		if (!row.pass) failures++;
		const mark = row.pass ? "ok  " : "FAIL";
		const extra = !row.pass && showFix && row.fix ? `  -> ${row.fix}` : "";
		console.log(
			`${mark} ${row.file.padEnd(12)} ${row.mode.padEnd(5)} ${`${row.fg} on ${row.bg}${row.alpha < 1 ? ` @${row.alpha}` : ""}`.padEnd(42)} ${row.ratio.toFixed(2).padStart(5)} (min ${row.min})  ${row.fgValue}${extra}`,
		);
	}
	console.log(`\n${rows.length - failures}/${rows.length} pairs pass.`);
	if (failures) process.exit(1);
}
