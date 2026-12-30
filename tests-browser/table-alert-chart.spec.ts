// What needs layout and a real cascade: tabbing to a Table that scrolls, and
// the colors an Alert description and a ChartContainer resolve to, in light and
// dark mode, under `style-src 'self'`.
import { expect, test } from "@playwright/test";
import { openPage } from "./page";

// biome-ignore lint/suspicious/noExplicitAny: the CDN globals
type Globals = { Sibu: any; SibuUI: any };

test.beforeEach(({ page }) => openPage(page));

test("a table wider than the page can be scrolled with the keyboard", async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 600 });
	await page.evaluate(() => {
		const { Sibu: s, SibuUI: u } = window as unknown as Globals;
		const table = (label: string, columns: number) =>
			u.Table({ "aria-label": label }, [
				u.TableBody([
					u.TableRow(Array.from({ length: columns }, (_, i) => u.TableCell(`Column number ${i}`))),
				]),
			]);
		s.mount(
			() => s.div([s.button("before"), table("Narrow", 1), table("Wide", 10), s.button("after")]),
			document.getElementById("root") as HTMLElement,
		);
	});
	const wide = page.getByRole("region", { name: "Wide" });
	await expect(wide).toHaveAttribute("tabindex", "0");
	await expect(page.getByRole("region")).toHaveCount(1);

	await page.getByRole("button", { name: "before" }).focus();
	await page.keyboard.press("Tab");
	await expect(wide).toBeFocused();
	expect(await wide.evaluate((el) => getComputedStyle(el).outlineStyle)).not.toBe("none");
	await page.keyboard.press("ArrowRight");
	await expect.poll(() => wide.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);

	// Once everything fits, it is a plain box again.
	await page.setViewportSize({ width: 2400, height: 600 });
	await expect(page.getByRole("region")).toHaveCount(0);
	await expect(page.locator("[data-slot=table-container][tabindex]")).toHaveCount(0);
});

test("a class recolors the description of a colored Alert", async ({ page }) => {
	const colors = await page.evaluate(() => {
		const { Sibu: s, SibuUI: u } = window as unknown as Globals;
		const root = document.getElementById("root") as HTMLElement;
		const colorOf = (node: Node) => {
			s.mount(() => node, root);
			return node as Element;
		};
		const read = (el: Element) => getComputedStyle(el).color;
		const swatch = (cls: string) => read(colorOf(s.div({ class: cls }, "x")));
		const variants = ["default", "destructive", "success", "warning"].map((variant) => {
			const own = u.AlertDescription("x");
			const recolored = u.AlertDescription({ class: "text-foreground" }, "x");
			colorOf(u.Alert({ variant }, [own]));
			colorOf(u.Alert({ variant }, [recolored]));
			return [read(own), read(recolored)];
		});
		// A default Alert inside a colored one keeps its own color.
		const nested = u.AlertDescription("x");
		colorOf(u.Alert({ variant: "warning" }, [u.Alert([nested])]));
		return {
			variants,
			nested: read(nested),
			muted: swatch("text-muted-foreground"),
			foreground: swatch("text-foreground"),
			destructive: swatch("text-destructive"),
		};
	});
	const own = colors.variants.map(([color]) => color);
	expect(own[0]).toBe(colors.muted);
	expect(new Set(own).size).toBe(4);
	// 90% of the variant's color, as before.
	expect(own[1]).not.toBe(colors.destructive);
	expect(own.slice(1).every((color) => /0\.9\)$/.test(color))).toBe(true);
	expect(colors.variants.map(([, color]) => color)).toEqual(Array(4).fill(colors.foreground));
	expect(colors.nested).toBe(colors.muted);
});

test("ChartContainer colors follow the mode", async ({ page }) => {
	const result = await page.evaluate(() => {
		const { Sibu: s, SibuUI: u } = window as unknown as Globals;
		const violations: string[] = [];
		addEventListener("securitypolicyviolation", (e) => violations.push(e.violatedDirective));
		const red = "rgb(255, 0, 0)";
		const config = {
			plain: { color: red },
			both: { color: "black", theme: { light: red, dark: "rgb(0, 0, 255)" } },
			token: { theme: { light: "var(--test-token)", dark: "rgb(0, 0, 255)" } },
			darkOnly: { theme: { light: "", dark: "rgb(0, 0, 255)" } },
		};
		const marks = Object.keys(config).map((key) => {
			const el = s.div("x") as HTMLElement;
			el.style.setProperty("background-color", `var(--color-${key}, rgb(0, 128, 0))`);
			return el;
		});
		const root = document.getElementById("root") as HTMLElement;
		root.style.setProperty("--test-token", red);
		s.mount(() => u.ChartContainer({ config }, marks), root);
		const read = () => marks.map((el) => getComputedStyle(el).backgroundColor);
		const light = read();
		document.documentElement.classList.add("dark");
		const dark = read();
		return { light, dark, violations };
	});
	const [red, blue, green] = ["rgb(255, 0, 0)", "rgb(0, 0, 255)", "rgb(0, 128, 0)"];
	expect(result.light).toEqual([red, red, red, green]);
	expect(result.dark).toEqual([red, blue, blue, blue]);
	expect(result.violations).toEqual([]);
});
