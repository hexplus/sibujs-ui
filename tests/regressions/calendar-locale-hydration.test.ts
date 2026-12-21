// The server markup of a Calendar is what the browser builds, so an adopt
// hydration keeps it whole and reports no mismatch, and the header follows the
// locale after.
// Hydration arrived in SibuJS 4.14: older versions in the CI matrix skip this.
import { signal } from "sibujs";
import * as ssr from "sibujs/ssr";
import * as testing from "sibujs/testing";
import { describe, expect, it } from "vitest";
import { Calendar } from "../../src/index";

type HydrateInTest = (
	html: string,
	app: () => Node,
	options: { strategy: "adopt" },
) => Promise<{
	container: HTMLElement;
	mismatches: unknown[];
	cleanup(): void;
}>;
const hydrateInTest = (testing as unknown as { hydrateInTest?: HydrateInTest })
	.hydrateInTest;
const supported =
	typeof ssr.renderToStringAsync === "function" &&
	typeof hydrateInTest === "function";

const settle = async () => {
	for (let i = 0; i < 8; i++) await Promise.resolve();
};

describe.skipIf(!supported)("Calendar rendered on the server", () => {
	it("the weekday header and the server's cells survive the takeover", async () => {
		const build = () => Calendar({ defaultMonth: new Date(2026, 11, 1) });
		const { html } = await ssr.renderToStringAsync(build, {
			hydration: "adopt",
		});
		const report = await (hydrateInTest as HydrateInTest)(html, build, {
			strategy: "adopt",
		});
		const rows = () =>
			Array.from(
				report.container.querySelectorAll("[data-slot=calendar-grid] > div"),
				(row) => Array.from(row.children, (cell) => cell.textContent).join(),
			);
		expect(rows()).toHaveLength(6);
		expect(rows()[0]).toBe("Su,Mo,Tu,We,Th,Fr,Sa");
		expect(rows()[1]).toBe("29,30,1,2,3,4,5");
		// The next render still replaces the grid instead of adding to it.
		report.container
			.querySelector<HTMLElement>("[data-slot=calendar-nav-next]")
			?.click();
		expect(rows()).toHaveLength(7);
		expect(rows()[0]).toBe("Su,Mo,Tu,We,Th,Fr,Sa");
		report.cleanup();
	});

	it.each([
		["es", "diciembre de 2026", "dom"],
		["zz-ZZ", "December 2026", "Sun"],
		["ar", "ديسمبر 2026", "الأحد"],
	])("%s is taken over with no mismatch", async (tag, caption, sunday) => {
		const [locale, setLocale] = signal(tag);
		const build = () =>
			Calendar({ locale, defaultMonth: new Date(2026, 11, 1) });
		const { html } = await ssr.renderToStringAsync(build, {
			hydration: "adopt",
		});
		expect(html).toContain(sunday);

		const report = await (hydrateInTest as HydrateInTest)(html, build, {
			strategy: "adopt",
		});
		expect(report.mismatches).toEqual([]);
		const label = report.container.querySelector(
			"[data-slot=calendar-caption-label]",
		);
		expect(label?.textContent).toBe(caption);
		setLocale("de");
		await settle();
		expect(label?.textContent).toBe("Dezember 2026");
		expect(
			report.container.querySelector("[data-slot=calendar-grid] > div > div")
				?.textContent,
		).toBe("So");
		report.cleanup();
	});
});
