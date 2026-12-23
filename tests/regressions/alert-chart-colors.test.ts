// ============================================================================
// Alert description and ChartContainer colors
// ============================================================================
//
//   - The description of a colored Alert was colored by a selector on the Alert,
//     more specific than any class on the description, so `text-foreground`
//     there did nothing. The variant now sets a variable the description reads.
//   - ChartContainer rendered a <style> element, which a Content-Security-Policy
//     with `style-src 'self'` blocks. The colors are now inline custom
//     properties. tests-browser/table-alert-chart.spec.ts reads what both
//     resolve to.

import { signal } from "sibujs";
import { describe, expect, it } from "vitest";
import { AlertDescription, ChartContainer } from "../../src/index";

describe("AlertDescription", () => {
	it("drops its own color for a color in `class`, and keeps it otherwise", () => {
		const own = "text-[color:var(--alert-description,var(--muted-foreground))]";
		expect(AlertDescription("x").classList.contains(own)).toBe(true);
		expect(AlertDescription({ class: "text-xs" }, "x").classList.contains(own)).toBe(true);
		const recolored = AlertDescription({ class: "text-foreground" }, "x");
		expect(recolored.classList.contains(own)).toBe(false);
		expect(recolored.classList.contains("text-foreground")).toBe(true);
	});
});

describe("ChartContainer colors", () => {
	const color = (el: HTMLElement, key: string) => el.style.getPropertyValue(`--color-${key}`).trim();

	it("are inline, with no <style> element", () => {
		const el = ChartContainer(
			{
				config: {
					plain: { color: "red" },
					both: { theme: { light: "red", dark: "blue" } },
					same: { theme: { light: "red", dark: "red" } },
					darkOnly: { theme: { light: "", dark: "blue" } },
					none: { label: "None" },
				},
			},
			"x",
		);
		expect(el.querySelector("style")).toBeNull();
		expect(el.textContent).toBe("x");
		expect(color(el, "plain")).toBe("red");
		expect(color(el, "both")).toBe("var(--chart-light,red) var(--chart-dark,blue)");
		expect(color(el, "same")).toBe("red");
		expect(color(el, "darkOnly")).toBe("var(--chart-light) var(--chart-dark,blue)");
		expect(color(el, "none")).toBe("");
	});

	const config = { a: { color: "red" }, b: { color: "blue" } };

	it.each([
		["an object", { height: "10px", "--color-b": "green" }],
		["text", "height: 10px; --color-b: green"],
	])("keep a `style` given as %s, which wins", (_name, style) => {
		const el = ChartContainer({ config, style }, "x");
		expect([el.style.height, color(el, "a"), color(el, "b")]).toEqual(["10px", "red", "green"]);
	});

	it("survive a `style` getter that runs again", () => {
		const [height, setHeight] = signal("10px");
		const el = ChartContainer({ config, style: () => `height: ${height()}` }, "x");
		setHeight("20px");
		expect([el.style.height, color(el, "a"), color(el, "b")]).toEqual(["20px", "red", "blue"]);
	});
});
