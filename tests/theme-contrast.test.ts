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
// Focus indicators are measured as rendered: the components drew the ring as
// `ring-ring/50` (and `ring-destructive/20` on invalid controls), and base.css
// gave outlines `--ring` at 50%, so a token measured at full opacity passed
// while the ring on screen was about 1.64:1. The checker now reads the ring
// colors and their opacity from the components and base.css and composites
// them over each surface; the components draw their rings at full opacity, and
// the light `--ring` is dark enough for `--muted` (TabsList) and `--sidebar`.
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
	focusIndicators,
	formatOklch,
	groupIndicators,
	outlineColors,
	parseOklch,
	readTheme,
	resolveTheme,
	ringColors,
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

	it("every focus ring reaches 3:1 and every text pair its minimum, light and dark", () => {
		const failures = checkAll()
			.filter((r) => !r.pass && !r.accepted)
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

describe("focus indicators as rendered", () => {
	const white = color("oklch(1 0 0)");
	const indicators = (classes: string) =>
		groupIndicators(ringColors(classes).map((use) => ({ ...use, file: "fixture.ts" })));

	it("composites a translucent ring over its surface before measuring it", () => {
		const ring = color("oklch(0.669 0 0)");
		expect(contrast(ring, white)).toBeGreaterThanOrEqual(3);
		// `ring-ring/50`: the same color at half opacity is far below 3:1.
		expect(contrast(ring, white, 0.5)).toBeCloseTo(1.64, 1);
	});

	it("reads ring colors and their opacity modifiers from class strings", () => {
		expect(
			ringColors(
				'"focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-invalid:ring-destructive/20 ring-offset-2 has-[input:focus-visible]:ring-ring outline-none focus-visible:outline-ring"',
			),
		).toEqual([
			{ utility: "ring-ring/50", token: "--ring", alpha: 0.5 },
			{ utility: "ring-destructive/20", token: "--destructive", alpha: 0.2 },
			{ utility: "ring-ring", token: "--ring", alpha: 1 },
			{ utility: "outline-ring", token: "--ring", alpha: 1 },
		]);
		// Rings that are not focus indicators are skipped.
		expect(ringColors('"ring-2 ring-background ring-1 ring-foreground/10"')).toEqual([]);
	});

	it("reads the outline color's opacity from base.css", () => {
		expect(outlineColors("* { outline-color: color-mix(in oklch, var(--ring) 50%, transparent); }")).toEqual([
			{ utility: "outline-color: color-mix(in oklch, var(--ring) 50%, transparent)", token: "--ring", alpha: 0.5 },
		]);
		expect(outlineColors("* { outline-color: var(--ring); }")).toEqual([
			{ utility: "outline-color: var(--ring)", token: "--ring", alpha: 1 },
		]);
	});

	it("fails a ring drawn at 50% that passes at full opacity (the false positive it used to report)", () => {
		const full = checkAll({ indicators: indicators('"focus-visible:ring-ring"') });
		expect(full.filter((r) => r.kind === "focus" && !r.pass)).toEqual([]);
		const half = checkAll({ indicators: indicators('"focus-visible:ring-ring/50"') }).filter(
			(r) => r.fg === "--ring" && r.alpha === 0.5,
		);
		expect(half.length).toBeGreaterThan(0);
		expect(half.every((r) => !r.pass)).toBe(true);
		const light = half.find((r) => r.file === "default.css" && r.mode === "light" && r.bg === "--background");
		expect(light?.ratio).toBeLessThan(2);
	});

	it("fails an invalid-control ring at 20% and a ring color with no surfaces listed", () => {
		const rows = checkAll({ indicators: indicators('"aria-invalid:ring-destructive/20 focus-visible:ring-primary"') });
		expect(rows.some((r) => r.fg === "--destructive" && r.alpha === 0.2 && !r.pass)).toBe(true);
		const primaryRings = rows.filter((r) => r.kind === "focus" && r.fg === "--primary");
		expect(primaryRings.length).toBeGreaterThan(0);
		expect(primaryRings.every((r) => r.bg === "(no surfaces listed)" && !r.pass)).toBe(true);
	});

	it("finds the indicators the components and base.css draw, all at full opacity", () => {
		const found = focusIndicators();
		const ring = found.find((g) => g.token === "--ring");
		expect(ring?.files).toEqual(expect.arrayContaining(["button.ts", "input.ts", "switch.ts", "tabs.ts", "base.css"]));
		expect(found.map((g) => g.token).sort()).toEqual(["--destructive", "--ring", "--sidebar-ring", "--success", "--warning"]);
		expect(found.filter((g) => g.alpha < 1)).toEqual([]);
	});

	it("measures --ring on every surface a ring is drawn on, light and dark", () => {
		const rows = checkAll().filter((r) => r.fg === "--ring");
		for (const mode of ["light", "dark"]) {
			for (const bg of ["--background", "--card", "--popover", "--muted", "--sidebar"]) {
				const row = rows.find((r) => r.file === "default.css" && r.mode === mode && r.bg === bg);
				expect(row?.pass, `${mode} --ring on ${bg}: ${row?.ratio}`).toBe(true);
			}
		}
	});
});

describe("translucent colors: token alpha times utility opacity", () => {
	// Expected values are derived here from the WCAG 2 / sRGB formulas, not
	// from the checker. For a neutral `oklch(L 0 0)` the linear luminance is
	// exactly L³ (the OKLab matrix rows sum to 1), and a browser blends two
	// colors in gamma-encoded sRGB.
	const decode = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
	const wcag = (y1: number, y2: number) => (Math.max(y1, y2) + 0.05) / (Math.min(y1, y2) + 0.05);
	/** Black drawn at opacity `a` over white: the encoded value is 1 - a. */
	const blackOverWhite = (a: number) => wcag(decode(1 - a), 1);
	/** White drawn at opacity `a` over black: the encoded value is a. */
	const whiteOverBlack = (a: number) => wcag(decode(a), 0);

	const white = color("oklch(1 0 0)");
	const black = color("oklch(0 0 0)");

	it("opaque black on white is 21:1 and fully transparent black is 1:1", () => {
		expect(contrast(black, white)).toBeCloseTo(21, 2);
		expect(contrast(color("oklch(0 0 0 / 0%)"), white)).toBeCloseTo(1, 6);
	});

	it("black at 10% on white is about 1.25:1, not 21:1 (the reported case)", () => {
		const r = contrast(color("oklch(0 0 0 / 10%)"), white);
		expect(r).toBeCloseTo(1.2539, 3);
		expect(r).toBeCloseTo(blackOverWhite(0.1), 6);
	});

	it("black at 50% on white is about 3.98:1", () => {
		const r = contrast(color("oklch(0 0 0 / 50%)"), white);
		expect(r).toBeCloseTo(3.977, 2);
		expect(r).toBeCloseTo(blackOverWhite(0.5), 6);
	});

	it("a 50% token under a /50 utility is drawn at 25%", () => {
		const r = contrast(color("oklch(0 0 0 / 50%)"), white, 0.5);
		expect(r).toBeCloseTo(blackOverWhite(0.25), 6);
		expect(r).toBeCloseTo(contrast(color("oklch(0 0 0 / 25%)"), white), 9);
	});

	it("keeps an explicit zero, defaults a missing alpha to 1, and reads % and decimals alike", () => {
		expect(parseOklch("oklch(0 0 0 / 0)")?.alpha).toBe(0);
		expect(parseOklch("oklch(0 0 0 / 0%)")?.alpha).toBe(0);
		expect(parseOklch("oklch(0 0 0)")?.alpha).toBe(1);
		expect(parseOklch("oklch(0 0 0 / 0.5)")?.alpha).toBe(parseOklch("oklch(0 0 0 / 50%)")?.alpha);
		expect(contrast(color("oklch(0 0 0 / 0.1)"), white)).toBe(contrast(color("oklch(0 0 0 / 10%)"), white));
		// An explicit zero utility opacity draws nothing.
		expect(contrast(black, white, 0)).toBeCloseTo(1, 6);
		// Out-of-range alpha is clamped, as CSS does.
		expect(parseOklch("oklch(0 0 0 / 150%)")?.alpha).toBe(1);
	});

	it("leaves opaque colors as before", () => {
		for (const l of [0.647, 0.669, 0.708]) {
			expect(contrast(color(`oklch(${l} 0 0)`), white)).toBeCloseTo(wcag(l ** 3, 1), 6);
		}
	});

	it("measures a translucent color on a dark background too", () => {
		const r = contrast(color("oklch(1 0 0 / 10%)"), black);
		expect(r).toBeCloseTo(whiteOverBlack(0.1), 6);
		expect(contrast(color("oklch(1 0 0 / 0.5)"), color("oklch(0 0 0)"))).toBeCloseTo(whiteOverBlack(0.5), 6);
	});

	it("composites a translucent surface over the color under it, and refuses to guess one", () => {
		// White at 50% over black is the surface; black text on it.
		const surface = color("oklch(1 0 0 / 50%)");
		expect(contrast(black, surface, 1, black)).toBeCloseTo(wcag(0, decode(0.5)), 6);
		expect(() => contrast(black, surface)).toThrow(/translucent background/);
	});

	it("keeps a token's alpha in a suggested fix", () => {
		expect(formatOklch({ l: 0.5, c: 0, h: 0, alpha: 0.1 })).toBe("oklch(0.5 0 0 / 10%)");
		expect(formatOklch({ l: 0.5, c: 0, h: 0, alpha: 1 })).toBe("oklch(0.5 0 0)");
		// No lightness makes a 10% ring reach 3:1 on white.
		expect(smallestFix(color("oklch(0.5 0 0 / 10%)"), white, 3)).toBeNull();
	});

	describe("the theme check fails on a translucent token", () => {
		const withLightRing = (ring: string) => (file: string) => {
			const theme = resolveTheme(file);
			return { ...theme, light: { ...theme.light, "--ring": ring } };
		};
		const ringRows = (ring: string, classes: string) =>
			checkAll({
				indicators: groupIndicators(ringColors(classes).map((use) => ({ ...use, file: "fixture.ts" }))),
				resolve: withLightRing(ring),
			}).filter((r) => r.fg === "--ring" && r.mode === "light" && r.file === "default.css");

		it("--ring: oklch(0 0 0 / 10%) fails at about 1.25:1 on --background", () => {
			const rows = ringRows("oklch(0 0 0 / 10%)", '"focus-visible:ring-ring"');
			const onPage = rows.find((r) => r.bg === "--background");
			expect(onPage?.pass).toBe(false);
			expect(onPage?.effectiveAlpha).toBeCloseTo(0.1, 9);
			expect(onPage?.ratio).toBeCloseTo(blackOverWhite(0.1), 6);
			expect(rows.every((r) => !r.pass)).toBe(true);
		});

		it("a 50% token under ring-ring/50 is checked at 25%", () => {
			const rows = ringRows("oklch(0 0 0 / 50%)", '"focus-visible:ring-ring/50"');
			const onPage = rows.find((r) => r.bg === "--background");
			expect(onPage?.effectiveAlpha).toBeCloseTo(0.25, 9);
			expect(onPage?.ratio).toBeCloseTo(blackOverWhite(0.25), 6);
			expect(onPage?.pass).toBe(false);
		});

		it("an opaque token passes as before", () => {
			const rows = ringRows("oklch(0.647 0 0)", '"focus-visible:ring-ring"');
			expect(rows.length).toBeGreaterThan(0);
			expect(rows.every((r) => r.pass && r.effectiveAlpha === 1)).toBe(true);
		});
	});
});
