// `Calendar` formatted its caption in the browser's locale beside English
// weekday names. `locale` puts the caption, weekdays and months in one
// language; without it nothing changes.
import { signal } from "sibujs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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

	it("several months keep it when navigation crosses December", () => {
		const cal = mount({ locale: "es", numberOfMonths: 2 });
		const captions = () =>
			Array.from(
				cal.querySelectorAll("[data-slot=calendar-caption-label]"),
				(n) => n.textContent,
			);
		expect(captions()).toEqual(["diciembre de 2026", "enero de 2027"]);
		cal.querySelector<HTMLElement>("[data-slot=calendar-nav-next]")?.click();
		expect(captions()).toEqual(["enero de 2027", "febrero de 2027"]);
		expect(weekdays(cal)[0]).toBe("dom");
	});
});

describe("Calendar locale the runtime cannot use", () => {
	// A runtime formats an unknown language in the host's own. This one's host
	// is French, whatever machine runs the test.
	const Real = Intl.DateTimeFormat;
	beforeEach(() => {
		const known = (tag?: string | string[]) =>
			Real.supportedLocalesOf(tag ?? []).length > 0;
		const FrenchHost = function (
			tag?: string,
			options?: Intl.DateTimeFormatOptions,
		) {
			return new Real(known(tag) ? tag : "fr", options);
		};
		FrenchHost.supportedLocalesOf = Real.supportedLocalesOf;
		Intl.DateTimeFormat = FrenchHost as unknown as typeof Real;
	});
	afterEach(() => {
		Intl.DateTimeFormat = Real;
	});

	it.each(["zz-ZZ", "x", "not a locale", "en_US.UTF-8"])(
		"%s gives English, not an error or the host's language",
		(locale) => {
			const cal = mount({ locale });
			expect(caption(cal)).toBe("December 2026");
			expect(weekdays(cal).slice(0, 2)).toEqual(["Sun", "Mon"]);
		},
	);

	it("reads an underscore as a hyphen", () => {
		expect(caption(mount({ locale: "es_ES" }))).toBe("diciembre de 2026");
	});

	it("a getter that turns malformed, and back, keeps the Calendar working", async () => {
		const [locale, setLocale] = signal("es");
		const cal = mount({ locale });
		setLocale("%%");
		await settle();
		expect(caption(cal)).toBe("December 2026");
		expect(weekdays(cal)[0]).toBe("Sun");
		setLocale("es");
		await settle();
		expect(caption(cal)).toBe("diciembre de 2026");
		expect(weekdays(cal)[0]).toBe("dom");
	});
});

describe("Calendar locale with long weekday names", () => {
	it("shows one letter, and keeps the full name for screen readers", () => {
		const cal = mount({ locale: "ar" });
		const sunday = cal.querySelector("[data-slot=calendar-grid] > div > div");
		const letter = sunday?.querySelector("[aria-hidden=true]");
		expect(letter?.textContent).toHaveLength(1);
		expect(sunday?.querySelector(".sr-only")?.textContent).toBe("الأحد");
	});

	it("switching between a long and a short language replaces the header content", async () => {
		const [locale, setLocale] = signal("ar");
		const cal = mount({ locale });
		setLocale("en");
		await settle();
		expect(weekdays(cal)).toEqual(["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]);
		expect(cal.querySelector("[data-slot=calendar-grid] .sr-only")).toBeNull();
	});
});

describe("Calendar locale work", () => {
	it("builds its formatters once per language, and no month names without a dropdown", async () => {
		const Real = Intl.DateTimeFormat;
		const spy = vi
			.spyOn(Intl, "DateTimeFormat")
			.mockImplementation(function (tag, options) {
				return new Real(tag, options);
			} as typeof Real);
		(Intl.DateTimeFormat as { supportedLocalesOf: unknown }).supportedLocalesOf =
			Real.supportedLocalesOf;
		const [locale, setLocale] = signal("es");
		const cal = mount({ locale, numberOfMonths: 3 });
		const built = spy.mock.calls.length;
		expect(built).toBe(2); // weekdays, caption
		for (let i = 0; i < 5; i++)
			cal.querySelector<HTMLElement>("[data-slot=calendar-nav-next]")?.click();
		expect(spy.mock.calls.length).toBe(built);
		setLocale("en");
		await settle();
		expect(spy.mock.calls.length).toBe(built + 2);
		spy.mockRestore();
	});
});
