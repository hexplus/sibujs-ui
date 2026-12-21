// `Calendar` formatted its caption in the browser's locale beside English
// weekday names. `locale` puts the caption, weekdays and months in one
// language; without it nothing changes.
import { signal } from "sibujs";
import { afterEach, describe, expect, it } from "vitest";
import { Calendar, type CalendarProps } from "../../src/index";

const settle = async () => {
	for (let i = 0; i < 8; i++) await Promise.resolve();
};
if (!Element.prototype.scrollIntoView)
	Element.prototype.scrollIntoView = () => {};

const DEC_2026 = new Date(2026, 11, 1);
const mount = (props: CalendarProps) => {
	const el = Calendar({ defaultMonth: DEC_2026, ...props } as CalendarProps);
	document.body.appendChild(el);
	return el;
};
afterEach(() => document.body.replaceChildren());

const weekdays = (root: ParentNode) =>
	Array.from(
		root.querySelector("[data-slot=calendar-grid] > div")?.children ?? [],
	).map((n) => n.textContent);
const caption = (root: ParentNode) =>
	root.querySelector("[data-slot=calendar-caption-label]")?.textContent;
const monthTrigger = (root: ParentNode) =>
	root.querySelector<HTMLElement>("[data-slot=calendar-dropdowns] button");

describe("Calendar locale", () => {
	it("without it, the names are English and the caption the browser's", () => {
		const cal = mount({});
		expect(weekdays(cal)).toEqual(["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"]);
		expect(caption(cal)).toBe(
			DEC_2026.toLocaleString("default", { month: "long", year: "numeric" }),
		);
	});

	it("puts the caption and the weekdays in one language, Sunday first", () => {
		const cal = mount({ locale: "es" });
		expect(caption(cal)).toBe("diciembre de 2026");
		expect(weekdays(cal)).toEqual(["dom", "lun", "mar", "mié", "jue", "vie", "sáb"]);
	});

	it("puts the month picker in it too", () => {
		const cal = mount({ locale: "es", captionLayout: "dropdown" });
		expect(monthTrigger(cal)?.textContent).toBe("dic");
	});

	it("explicit labels win, and a missing entry falls back to the locale", () => {
		const cal = mount({ locale: "es", weekdayLabels: ["D", "L"] });
		expect(weekdays(cal).slice(0, 3)).toEqual(["D", "L", "mar"]);
	});

	it("stays Gregorian, like the grid, where the locale defaults to another calendar", () => {
		const cal = mount({ locale: "th-TH" });
		expect(caption(cal)).toContain("2026");
	});

	it("a getter updates everything in place and keeps focus", async () => {
		const [locale, setLocale] = signal("en");
		for (const captionLayout of ["label", "dropdown"] as const) {
			setLocale("en");
			const cal = mount({ locale, captionLayout });
			const day = cal.querySelector("button[data-slot=calendar-day]") as HTMLElement;
			day.focus();
			setLocale("es");
			await settle();
			expect(weekdays(cal)[0]).toBe("dom");
			if (captionLayout === "label")
				expect(caption(cal)).toBe("diciembre de 2026");
			else expect(monthTrigger(cal)?.textContent).toBe("dic");
			expect(document.activeElement).toBe(day);
			cal.remove();
		}
	});

	it("navigation keeps the locale", () => {
		const cal = mount({ locale: "es" });
		cal.querySelector<HTMLElement>("[data-slot=calendar-nav-next]")?.click();
		expect(caption(cal)).toBe("enero de 2027");
	});
});
