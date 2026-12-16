// @vitest-environment node
// ============================================================================
// Theme token contrast (WCAG 2)
// ============================================================================
//
// The neutral `--ring` (light) and the `--sidebar-ring` of the default theme
// and every accent theme were below the 3:1 a focus indicator needs against
// its background: violet's dark `--sidebar-ring` (L 0.283) measured 1.17:1 on
// `--sidebar`, and the neutral light `--ring` 2.59:1 on `--background`. Each was
// darkened (light) or lightened (dark) by the smallest lightness step that
// passes, keeping chroma and hue.
//
// The success and warning tokens (Badge and Alert variants) are text colors, so
// they are held to 4.5:1: `-foreground` on the color, and the color on a card,
// also at the 90% opacity the Alert description uses.
//
// scripts/check-contrast.mjs does the math and prints the same table:
//   node scripts/check-contrast.mjs [--fix]

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
	checkAll,
	contrast,
	parseOklch,
	readTheme,
	resolveTheme,
	smallestFix,
	THEMES_DIR,
	themeFiles,
} from "../scripts/check-contrast.mjs";

const color = (v: string) => {
	const c = parseOklch(v);
	if (!c) throw new Error(`not an oklch() value: ${v}`);
	return c;
};

describe("contrast math", () => {
	it("measures black on white as 21:1 and a color on itself as 1:1", () => {
		expect(contrast(color("oklch(0 0 0)"), color("oklch(1 0 0)"))).toBeCloseTo(21, 1);
		expect(contrast(color("oklch(0.5 0.1 200)"), color("oklch(0.5 0.1 200)"))).toBeCloseTo(1, 5);
	});

	it("reproduces the reported failures on the old values", () => {
		// Neutral light --ring on --background.
		expect(contrast(color("oklch(0.708 0 0)"), color("oklch(1 0 0)"))).toBeLessThan(3);
		// Violet dark --sidebar-ring on --sidebar.
		expect(contrast(color("oklch(0.283 0.141 291.089)"), color("oklch(0.205 0 0)"))).toBeLessThan(3);
	});

	it("finds the smallest lightness change that passes", () => {
		const fix = smallestFix(color("oklch(0.708 0 0)"), color("oklch(1 0 0)"), 3);
		expect(fix).toBe("oklch(0.669 0 0)");
		const fixed = color(fix as string);
		expect(contrast(fixed, color("oklch(1 0 0)"))).toBeGreaterThanOrEqual(3);
		// One step less does not pass.
		expect(contrast({ ...fixed, l: fixed.l + 0.001 }, color("oklch(1 0 0)"))).toBeLessThan(3);
	});
});

describe("theme tokens", () => {
	it("checks all 12 shipped theme files", () => {
		expect(themeFiles()).toHaveLength(12);
		const rows = checkAll();
		expect(new Set(rows.map((r) => r.file)).size).toBe(12);
	});

	it("every focus ring reaches 3:1 and every success/warning text pair 4.5:1, light and dark", () => {
		const failures = checkAll()
			.filter((r) => !r.pass)
			.map(
				(r) =>
					`${r.file} ${r.mode}: ${r.fg} (${r.fgValue}) on ${r.bg} (${r.bgValue})` +
					`${r.alpha < 1 ? ` at ${r.alpha}` : ""} = ${r.ratio.toFixed(2)}, needs ${r.min}` +
					`${r.fix ? `; smallest fix ${r.fix}` : ""}`,
			);
		expect(failures).toEqual([]);
	});

	it("default.css defines the success and warning tokens in light and dark", () => {
		const theme = readTheme("default.css");
		for (const mode of ["light", "dark"] as const) {
			for (const token of ["--success", "--success-foreground", "--warning", "--warning-foreground"]) {
				expect(parseOklch(theme[mode][token] ?? ""), `${mode} ${token}`).not.toBeNull();
			}
		}
	});

	it("an accent theme resolves on top of default.css", () => {
		const violet = resolveTheme("violet.css");
		expect(violet.dark["--sidebar-ring"]).toBe(readTheme("violet.css").dark["--sidebar-ring"]);
		expect(violet.dark["--sidebar"]).toBe(readTheme("default.css").dark["--sidebar"]);
		expect(violet.light["--success"]).toBe(readTheme("default.css").light["--success"]);
	});

	it("base.css maps the new tokens to Tailwind colors, like --destructive", () => {
		const base = readFileSync(join(THEMES_DIR, "base.css"), "utf8");
		for (const name of ["destructive", "success", "warning"]) {
			expect(base).toContain(`--color-${name}: var(--${name});`);
			expect(base).toContain(`--color-${name}-foreground: var(--${name}-foreground);`);
		}
	});
});
