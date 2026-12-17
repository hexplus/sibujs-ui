// @vitest-environment node
// ============================================================================
// Component text contrast (WCAG 2, 1.4.3)
// ============================================================================
//
// The theme check measured focus rings and the success / warning tokens, but
// not the text the components draw with the other tokens. Measured as
// rendered (translucent fills composited over the surface under them, the
// `/90` hovers, `dark:` classes only in dark), 108 of the 1,104 text rows
// were below 4.5:1, among them:
//
// - violet dark: `--primary-foreground` on `--primary` (Button, Badge) 4.06;
// - amber dark: the same pair 2.05, orange dark 2.64, red dark 3.50;
// - default light: `--muted-foreground` on `--muted` (Kbd, TabsList) 4.34;
// - a dark destructive Badge rendered as a link, on hover: `[a&]:hover:/90`
//   outranks `dark:bg-destructive/60`, so white sat on a 90% red.
//
// Dark themes now put dark text on a light primary (as the yellow theme
// already did); light themes darken the primary. The destructive Badge link
// keeps a 70% fill on hover in dark. The yellow theme's link variant
// (`--primary` as text on white, 1.32:1) is listed as a known failure: no
// yellow reaches 4.5:1 on white.
//
//   node scripts/check-contrast.mjs [--fix]

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
	ACCEPTED_TEXT_FAILURES,
	checkAll,
	contrast,
	parseOklch,
	resolveTheme,
	TEXT_PAIRS,
	textColors,
	WHITE,
} from "../scripts/check-contrast.mjs";
import { badgeVariants } from "../src/components/badge";

const COMPONENTS = join(__dirname, "..", "src", "components");

const textRows = (rows = checkAll()) => rows.filter((r) => r.kind === "text");

const describeRow = (r: ReturnType<typeof checkAll>[number]) =>
	`${r.file} ${r.mode}: ${r.fg} (${r.fgValue})${r.alpha < 1 ? ` at ${r.alpha}` : ""} on ${r.bg} (${r.bgValue})` +
	`${r.bgAlpha < 1 ? ` at ${r.bgAlpha} over ${r.over}` : ""} = ${r.ratio.toFixed(2)}, needs ${r.min} [${r.use}]`;

/** Shipped tokens with some values replaced, to measure the old ones. */
const withTokens =
	(file: string, mode: "light" | "dark", tokens: Record<string, string>) => (f: string) => {
		const theme = resolveTheme(f);
		if (f !== file) return theme;
		if (mode === "light") return { ...theme, light: { ...theme.light, ...tokens } };
		return {
			...theme,
			dark: { ...theme.dark, ...tokens },
			darkNested: { ...theme.darkNested, ...tokens },
		};
	};

describe("component text contrast", () => {
	it("every text pair reaches its minimum in every theme, light and dark", () => {
		const failures = textRows()
			.filter((r) => !r.pass && !r.accepted)
			.map(describeRow);
		expect(failures).toEqual([]);
	});

	it("measures every pair in every shipped theme file", () => {
		const rows = textRows();
		expect(new Set(rows.map((r) => r.file)).size).toBe(12);
		for (const pair of TEXT_PAIRS) {
			expect(rows.some((r) => r.fg === pair.fg && r.bg === pair.bg && r.use === pair.use)).toBe(true);
		}
	});

	it("each known failure still fails, so a fixed one is taken off the list", () => {
		for (const known of ACCEPTED_TEXT_FAILURES) {
			const rows = textRows().filter(
				(r) => r.file === known.file && r.mode === known.mode && r.fg === known.fg && known.bg.includes(r.bg),
			);
			expect(rows.length).toBe(known.bg.length);
			for (const r of rows) {
				expect(r.pass).toBe(false);
				expect(r.accepted).toBe(known.reason);
			}
		}
	});

	it("a known failure does not hide another pair of the same theme", () => {
		const yellowLight = textRows().filter((r) => r.file === "yellow.css" && r.mode === "light");
		expect(yellowLight.filter((r) => r.accepted).map((r) => r.bg).sort()).toEqual(["--background", "--card"]);
		const brokenFg = checkAll({
			resolve: withTokens("yellow.css", "light", { "--primary-foreground": "oklch(0.9 0.1 98)" }),
		}).filter((r) => r.kind === "text" && r.file === "yellow.css" && r.mode === "light" && !r.pass && !r.accepted);
		expect(brokenFg.some((r) => r.fg === "--primary-foreground" && r.bg === "--primary")).toBe(true);
	});
});

describe("the old token values fail", () => {
	it("violet dark: --primary-foreground on --primary was 4.06:1", () => {
		const rows = checkAll({
			resolve: withTokens("violet.css", "dark", {
				"--primary": "oklch(0.606 0.25 292.717)",
				"--primary-foreground": "oklch(0.98 0.016 293.756)",
			}),
		}).filter((r) => r.file === "violet.css" && r.mode === "dark" && r.fg === "--primary-foreground" && r.bg === "--primary");
		const solid = rows.find((r) => r.bgAlpha === 1);
		expect(solid?.ratio).toBeCloseTo(4.06, 1);
		expect(solid?.pass).toBe(false);
	});

	it("default light: --muted-foreground on --muted was 4.34:1", () => {
		const rows = checkAll({
			resolve: withTokens("default.css", "light", { "--muted-foreground": "oklch(0.556 0 0)" }),
		}).filter((r) => r.file === "default.css" && r.mode === "light" && r.fg === "--muted-foreground" && r.bg === "--muted");
		expect(rows[0]?.ratio).toBeCloseTo(4.34, 1);
		expect(rows[0]?.pass).toBe(false);
	});

	it("amber dark: light text on the light primary was 2.05:1", () => {
		const rows = checkAll({
			resolve: withTokens("amber.css", "dark", { "--primary-foreground": "oklch(0.985 0.016 84.429)" }),
		}).filter(
			(r) => r.file === "amber.css" && r.mode === "dark" && r.fg === "--primary-foreground" && r.bgAlpha === 1,
		);
		expect(rows[0]?.ratio).toBeCloseTo(2.05, 1);
	});
});

describe("translucent fills", () => {
	it("composites a translucent fill over each surface it is listed on", () => {
		const hover = textRows().filter(
			(r) => r.file === "default.css" && r.mode === "light" && r.fg === "--primary-foreground" && r.bgAlpha === 0.9,
		);
		expect(hover.map((r) => r.over).sort()).toEqual(["--background", "--card"]);
		const solid = textRows().find(
			(r) => r.file === "default.css" && r.mode === "light" && r.fg === "--primary-foreground" && r.bgAlpha === 1,
		);
		// A 90% dark fill over white is lighter than the fill itself.
		for (const r of hover) expect(r.ratio).toBeLessThan(solid?.ratio ?? 0);
	});

	it("measures white on the dark destructive fill at 60% and at the 70% link hover", () => {
		const rows = textRows().filter((r) => r.fg === WHITE && r.mode !== "light");
		expect(new Set(rows.map((r) => r.bgAlpha))).toEqual(new Set([0.6, 0.7]));
		expect(rows.every((r) => r.pass)).toBe(true);
	});

	it("the 90% destructive fill fails in dark: the reason the Badge link keeps 70%", () => {
		const dark = resolveTheme("default.css").dark;
		const fill = parseOklch(dark["--destructive"] ?? "");
		const page = parseOklch(dark["--background"] ?? "");
		const white = parseOklch(WHITE);
		if (!fill || !page || !white) throw new Error("unparsable token");
		expect(contrast(white, { ...fill, alpha: 0.9 }, 1, page)).toBeLessThan(4.5);
		expect(contrast(white, { ...fill, alpha: 0.7 }, 1, page)).toBeGreaterThanOrEqual(4.5);
	});
});

describe("Badge destructive link in dark", () => {
	it("overrides the 90% hover with 70% under .dark", () => {
		const classes = badgeVariants({ variant: "destructive" }).split(/\s+/);
		expect(classes).toContain("[a&]:hover:bg-destructive/90");
		expect(classes).toContain("dark:[a&]:hover:bg-destructive/70");
		expect(classes).toContain("dark:bg-destructive/60");
	});
});

describe("every text color a component draws is measured", () => {
	const tokens = new Set(Object.keys(resolveTheme("default.css").light));

	it("reads theme text colors and their opacity, skipping sizes and alignments", () => {
		expect(
			textColors('"text-sm text-muted-foreground/80 hover:text-foreground text-left text-white text-[11px]"', tokens),
		).toEqual([
			{ utility: "text-muted-foreground/80", token: "--muted-foreground", alpha: 0.8 },
			{ utility: "text-foreground", token: "--foreground", alpha: 1 },
		]);
	});

	it("lists a pair for each theme text color and opacity in src/components", () => {
		const listed = new Set(TEXT_PAIRS.map((p) => `${p.fg}@${p.alpha ?? 1}`));
		const missing: string[] = [];
		for (const file of readdirSync(COMPONENTS).filter((f) => f.endsWith(".ts"))) {
			for (const c of textColors(readFileSync(join(COMPONENTS, file), "utf8"), tokens)) {
				if (!listed.has(`${c.token}@${c.alpha}`)) missing.push(`${file}: ${c.utility}`);
			}
		}
		expect(missing).toEqual([]);
	});
});
