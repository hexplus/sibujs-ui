// PR #30 review: a change of the Calendar's translated labels
// (`weekdayLabels` / `monthLabels` getters) rebuilt every day grid with
// `replaceChildren()`, so a focused day button was removed and keyboard focus
// fell back to <body>. The labels are now written in place and the grids are
// not rebuilt, so the focused element, the selection and the shown month all
// survive a language switch.
//
// The Calendar has no arrow-key navigation or roving tabindex: every enabled
// day is a native button in the Tab order, activated with Enter or Space
// (which browsers turn into a click). These tests therefore check that the
// focused button stays the same connected element, stays tabbable, and still
// activates exactly once.
import { signal } from "sibujs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Calendar } from "../../src/index";
import { isTabbable } from "../helpers/a11y";

const settle = async () => {
	for (let i = 0; i < 8; i++) await Promise.resolve();
};

// jsdom has no scrollIntoView; the Calendar's month list calls it.
if (!Element.prototype.scrollIntoView)
	Element.prototype.scrollIntoView = () => {};

const EN_DAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const ES_DAYS = ["Do", "Lu", "Ma", "Mi", "Ju", "Vi", "Sá"];
const EN_MONTHS = [
	"Jan", "Feb", "Mar", "Apr", "May", "Jun",
	"Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];
const ES_MONTHS = [
	"ene", "feb", "mar", "abr", "may", "jun",
	"jul", "ago", "sep", "oct", "nov", "dic",
];

const [lang, setLang] = signal<"en" | "es">("en");
const weekdayLabels = () => (lang() === "es" ? ES_DAYS : EN_DAYS);
const monthLabels = () => (lang() === "es" ? ES_MONTHS : EN_MONTHS);

const JAN_2026 = new Date(2026, 0, 1);

beforeEach(() => setLang("en"));
afterEach(() => document.body.replaceChildren());

const mount = <T extends Node>(node: T): T => {
	document.body.appendChild(node);
	return node;
};

/** The day button for `date` among the shown month's own days (not outside days). */
const dayButton = (root: ParentNode, date: Date) =>
	root.querySelector(
		`[data-slot=calendar-day][data-day="${date.toLocaleDateString()}"]:not([data-outside])`,
	) as HTMLButtonElement;

const weekdays = (root: ParentNode) =>
	Array.from(
		root.querySelector("[data-slot=calendar-grid] > div")?.children ?? [],
	).map((n) => n.textContent);

const monthTrigger = (root: ParentNode) =>
	root.querySelector("[data-slot=calendar-dropdowns] button") as HTMLElement;

const caption = (root: ParentNode) =>
	root.querySelector("[data-slot=calendar-caption-label]")?.textContent;

const focusDay = (root: ParentNode, date: Date) => {
	const btn = dayButton(root, date);
	btn.focus();
	expect(document.activeElement).toBe(btn);
	return btn;
};

describe("Calendar keeps keyboard focus when its labels change", () => {
	it("weekday labels change: the focused day keeps focus, the headers update", async () => {
		const cal = mount(Calendar({ defaultMonth: JAN_2026, weekdayLabels }));
		const day = focusDay(cal, new Date(2026, 0, 15));
		expect(weekdays(cal)).toEqual(EN_DAYS);

		setLang("es");
		await settle();

		expect(weekdays(cal)).toEqual(ES_DAYS);
		expect(document.activeElement).toBe(day);
		expect(day.isConnected).toBe(true);
		expect(dayButton(cal, new Date(2026, 0, 15))).toBe(day);
	});

	it("month labels change (dropdown caption): the focused day keeps focus, the month name updates", async () => {
		const cal = mount(
			Calendar({ defaultMonth: JAN_2026, captionLayout: "dropdown", monthLabels }),
		);
		const day = focusDay(cal, new Date(2026, 0, 20));
		expect(monthTrigger(cal).textContent).toBe("Jan");

		setLang("es");
		await settle();

		expect(monthTrigger(cal).textContent).toBe("ene");
		expect(document.activeElement).toBe(day);
		expect(day.isConnected).toBe(true);
	});

	it("a focused caption dropdown keeps focus, and its open list shows the new names", async () => {
		const cal = mount(
			Calendar({ defaultMonth: JAN_2026, captionLayout: "dropdown", monthLabels }),
		);
		const trigger = monthTrigger(cal);
		trigger.focus();
		trigger.click();

		setLang("es");
		await settle();

		expect(document.activeElement).toBe(trigger);
		expect(trigger.isConnected).toBe(true);
		expect(
			cal.querySelector("[data-slot=calendar-dropdowns] .absolute")
				?.firstElementChild?.textContent,
		).toBe("ene");
	});

	it("labels loaded asynchronously keep the focused date", async () => {
		// A dictionary that starts empty (the defaults show) and fills in when
		// a fake fetch resolves, then switches language at runtime.
		const [dict, setDict] = signal<{ days?: string[]; months?: string[] }>({});
		const cal = mount(
			Calendar({
				defaultMonth: JAN_2026,
				captionLayout: "dropdown",
				weekdayLabels: () => dict().days ?? [],
				monthLabels: () => dict().months ?? [],
			}),
		);
		const day = focusDay(cal, new Date(2026, 0, 9));
		expect(weekdays(cal)).toEqual(EN_DAYS);

		const load = async (days: string[], months: string[]) => {
			await Promise.resolve();
			setDict({ days, months });
		};
		await load(ES_DAYS, ES_MONTHS);
		await settle();
		expect(weekdays(cal)).toEqual(ES_DAYS);
		expect(monthTrigger(cal).textContent).toBe("ene");
		expect(document.activeElement).toBe(day);

		await load(EN_DAYS, EN_MONTHS);
		await settle();
		expect(weekdays(cal)).toEqual(EN_DAYS);
		expect(document.activeElement).toBe(day);
	});

	it("repeated language switches keep the same focused date", async () => {
		const cal = mount(
			Calendar({
				defaultMonth: JAN_2026,
				captionLayout: "dropdown",
				weekdayLabels,
				monthLabels,
			}),
		);
		const day = focusDay(cal, new Date(2026, 0, 28));
		for (const next of ["es", "en", "es", "en", "es"] as const) {
			setLang(next);
			await settle();
			expect(document.activeElement).toBe(day);
			expect(weekdays(cal)).toEqual(next === "es" ? ES_DAYS : EN_DAYS);
			expect(monthTrigger(cal).textContent).toBe(next === "es" ? "ene" : "Jan");
		}
	});

	it("the selection and the shown month are unchanged", async () => {
		const cal = mount(Calendar({ defaultMonth: JAN_2026, weekdayLabels }));
		// Show February, then select the 10th (a click renders the grid again).
		(cal.querySelector("[data-slot=calendar-nav-next]") as HTMLElement).click();
		const feb10 = new Date(2026, 1, 10);
		dayButton(cal, feb10).click();
		const captionBefore = caption(cal);
		const day = focusDay(cal, feb10);
		expect(day.getAttribute("data-selected-single")).toBe("true");

		setLang("es");
		await settle();

		expect(caption(cal)).toBe(captionBefore);
		expect(document.activeElement).toBe(day);
		expect(day.getAttribute("data-selected-single")).toBe("true");
		expect(cal.querySelectorAll("[data-selected-single=true]")).toHaveLength(1);
	});

	it("a controlled selection is unchanged and onSelect is not called", async () => {
		const onSelect = vi.fn();
		const picked = new Date(2026, 0, 12);
		const cal = mount(
			Calendar({ defaultMonth: JAN_2026, weekdayLabels, selected: () => picked, onSelect }),
		);
		const day = focusDay(cal, picked);

		setLang("es");
		await settle();

		expect(document.activeElement).toBe(day);
		expect(day.getAttribute("data-selected-single")).toBe("true");
		expect(onSelect).not.toHaveBeenCalled();
	});

	it("keyboard activation still works after the update, once (no duplicate listeners)", async () => {
		const onSelect = vi.fn();
		const cal = mount(Calendar({ defaultMonth: JAN_2026, weekdayLabels, onSelect }));
		const day = focusDay(cal, new Date(2026, 0, 6));

		for (const next of ["es", "en", "es"] as const) {
			setLang(next);
			await settle();
		}

		expect(isTabbable(day)).toBe(true);
		// Enter / Space on a focused button is a click.
		(document.activeElement as HTMLElement).click();
		expect(onSelect).toHaveBeenCalledTimes(1);
		expect(onSelect.mock.calls[0][0]).toEqual(new Date(2026, 0, 6));
	});

	it("the tab order is unchanged: day buttons carry no tabindex before or after", async () => {
		const cal = mount(Calendar({ defaultMonth: JAN_2026, weekdayLabels }));
		const tabbable = () =>
			Array.from(cal.querySelectorAll<HTMLElement>("[data-slot=calendar-day]"))
				.filter(isTabbable)
				.map((b) => b.getAttribute("data-day"));
		const before = tabbable();
		expect(cal.querySelectorAll("[data-slot=calendar-day][tabindex]")).toHaveLength(0);

		focusDay(cal, new Date(2026, 0, 15));
		setLang("es");
		await settle();

		expect(tabbable()).toEqual(before);
		expect(cal.querySelectorAll("[data-slot=calendar-day][tabindex]")).toHaveLength(0);
	});

	it("focus outside the calendar is not stolen", async () => {
		const cal = mount(Calendar({ defaultMonth: JAN_2026, weekdayLabels, monthLabels }));
		const outside = mount(document.createElement("input"));
		outside.focus();

		setLang("es");
		await settle();

		expect(document.activeElement).toBe(outside);
		expect(cal.contains(document.activeElement)).toBe(false);
	});

	it("two calendars do not move each other's focus", async () => {
		const a = mount(Calendar({ defaultMonth: JAN_2026, weekdayLabels }));
		const b = mount(Calendar({ defaultMonth: new Date(2026, 5, 1), weekdayLabels }));
		const day = focusDay(b, new Date(2026, 5, 18));

		setLang("es");
		await settle();

		expect(weekdays(a)).toEqual(ES_DAYS);
		expect(weekdays(b)).toEqual(ES_DAYS);
		expect(document.activeElement).toBe(day);
		expect(a.contains(document.activeElement)).toBe(false);
	});

	it("month navigation still works, and a focused nav button keeps focus while its label changes", async () => {
		const cal = mount(
			Calendar({
				defaultMonth: JAN_2026,
				weekdayLabels,
				nextMonthLabel: () => (lang() === "es" ? "Mes siguiente" : "Next month"),
			}),
		);
		const next = cal.querySelector("[data-slot=calendar-nav-next]") as HTMLElement;
		next.focus();
		next.click();
		expect(dayButton(cal, new Date(2026, 1, 1))).not.toBeNull();
		expect(dayButton(cal, new Date(2026, 0, 15))).toBeNull();

		setLang("es");
		await settle();

		expect(next.getAttribute("aria-label")).toBe("Mes siguiente");
		expect(weekdays(cal)).toEqual(ES_DAYS);
		expect(document.activeElement).toBe(next);
		// Still on February, and the next click moves on to March.
		expect(dayButton(cal, new Date(2026, 1, 1))).not.toBeNull();
		next.click();
		expect(dayButton(cal, new Date(2026, 2, 1))).not.toBeNull();
		// Weekday names survive the grid rebuild that navigation does.
		expect(weekdays(cal)).toEqual(ES_DAYS);
	});
});
