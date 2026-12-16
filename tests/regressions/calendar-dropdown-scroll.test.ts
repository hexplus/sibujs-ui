// PR #30 review: a change of the Calendar's translated labels updated every
// caption dropdown as if the shown month had changed. An open list was rebuilt
// and scrolled back to its selected value, so a user who had scrolled the year
// list away from the selected year was thrown back to it. A label change now
// only rewrites the month names in place: the year list is left alone and no
// list is rebuilt or scrolled. A real change of the shown month or year still
// renders the open list again and scrolls to the new value.
//
// jsdom has no layout or scrolling: `scrollIntoView` is a spy (its `this` is
// the option it was called on) and `scrollTop` is a plain value on the list.
// The dropdown options are plain clickable elements, not focusable and with no
// keyboard navigation or active descendant, so "active option" here means the
// highlighted (selected) option.
import { signal } from "sibujs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Calendar } from "../../src/index";

const settle = async () => {
	for (let i = 0; i < 8; i++) await Promise.resolve();
};
/** Lets the list's scheduled scroll (one animation frame) run. */
const nextFrame = () =>
	new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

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
const toggle = () => setLang(lang() === "es" ? "en" : "es");

const JAN_2026 = new Date(2026, 0, 1);

const original = Element.prototype.scrollIntoView;
let scrolled: ReturnType<typeof vi.fn>;
beforeEach(() => {
	setLang("en");
	scrolled = vi.fn();
	Element.prototype.scrollIntoView = scrolled as unknown as Element["scrollIntoView"];
});
afterEach(() => {
	Element.prototype.scrollIntoView = original;
	document.body.replaceChildren();
});

const mount = <T extends Node>(node: T): T => {
	document.body.appendChild(node);
	return node;
};

const build = (extra: Record<string, unknown> = {}) =>
	mount(
		Calendar({
			defaultMonth: JAN_2026,
			captionLayout: "dropdown",
			startYear: 1990,
			endYear: 2040,
			weekdayLabels,
			monthLabels,
			...extra,
		}),
	);

const triggers = (cal: ParentNode) =>
	Array.from(
		cal.querySelectorAll<HTMLElement>("[data-slot=calendar-dropdowns] > div > button"),
	);
const lists = (cal: ParentNode) =>
	Array.from(
		cal.querySelectorAll<HTMLElement>("[data-slot=calendar-dropdowns] .absolute"),
	);
const isOpen = (list: HTMLElement) => list.style.display !== "none";
const options = (list: HTMLElement) => Array.from(list.children) as HTMLElement[];
const highlighted = (list: HTMLElement) =>
	options(list).filter((o) => o.classList.contains("bg-accent")).map((o) => o.textContent);
/** The options `scrollIntoView` was called on, by their text. */
const scrolledTo = () =>
	(scrolled.mock.contexts as HTMLElement[]).map((el) => el.textContent);

/** Opens a list, lets its initial scroll run, then scrolls it elsewhere. */
async function openAndScrollAway(cal: ParentNode, which: 0 | 1) {
	triggers(cal)[which].click();
	await nextFrame();
	const list = lists(cal)[which];
	list.scrollTop = 120;
	scrolled.mockClear();
	return list;
}

const weekdays = (cal: ParentNode) =>
	Array.from(
		cal.querySelector("[data-slot=calendar-grid] > div")?.children ?? [],
	).map((n) => n.textContent);

describe("Calendar caption dropdowns keep their scroll position on a label change", () => {
	it("opening the year list still scrolls the selected year into view", async () => {
		const cal = build();
		triggers(cal)[1].click();
		await nextFrame();
		expect(isOpen(lists(cal)[1])).toBe(true);
		expect(scrolledTo()).toEqual(["2026"]);
	});

	it("month labels change: the open year list keeps its scroll, nodes and state", async () => {
		const cal = build();
		const list = await openAndScrollAway(cal, 1);
		const before = options(list);

		setLang("es");
		await settle();
		await nextFrame();

		expect(triggers(cal)[0].textContent).toBe("ene");
		expect(scrolled).not.toHaveBeenCalled();
		expect(list.scrollTop).toBe(120);
		expect(options(list)).toEqual(before);
		expect(options(list).every((o, i) => o === before[i])).toBe(true);
		expect(isOpen(list)).toBe(true);
		expect(highlighted(list)).toEqual(["2026"]);
		expect(triggers(cal)[1].textContent).toBe("2026");
	});

	it("weekday labels change: the open year list keeps its scroll", async () => {
		const cal = build({ monthLabels: undefined });
		const list = await openAndScrollAway(cal, 1);
		const before = options(list);

		setLang("es");
		await settle();
		await nextFrame();

		expect(weekdays(cal)).toEqual(ES_DAYS);
		expect(scrolled).not.toHaveBeenCalled();
		expect(list.scrollTop).toBe(120);
		expect(options(list).every((o, i) => o === before[i])).toBe(true);
		expect(isOpen(list)).toBe(true);
	});

	it("repeated switches never scroll the open year list", async () => {
		const cal = build();
		const list = await openAndScrollAway(cal, 1);
		const before = options(list);
		for (let i = 0; i < 6; i++) {
			toggle();
			await settle();
		}
		await nextFrame();
		expect(scrolled).not.toHaveBeenCalled();
		expect(list.scrollTop).toBe(120);
		expect(options(list).every((o, i) => o === before[i])).toBe(true);
		expect(isOpen(list)).toBe(true);
	});

	it("the open month list shows the new names in place, without scrolling", async () => {
		const cal = build();
		const list = await openAndScrollAway(cal, 0);
		const before = options(list);
		expect(before.map((o) => o.textContent)).toEqual(EN_MONTHS);

		setLang("es");
		await settle();
		await nextFrame();

		expect(options(list).map((o) => o.textContent)).toEqual(ES_MONTHS);
		expect(options(list).every((o, i) => o === before[i])).toBe(true);
		expect(scrolled).not.toHaveBeenCalled();
		expect(list.scrollTop).toBe(120);
		expect(isOpen(list)).toBe(true);
		expect(highlighted(list)).toEqual(["ene"]);
		// A pick from the relabelled list still works.
		options(list)[3].click();
		expect(triggers(cal)[0].textContent).toBe("abr");
	});

	it("reopening after a switch scrolls to the selected value again", async () => {
		const cal = build();
		await openAndScrollAway(cal, 0);
		triggers(cal)[0].click();
		setLang("es");
		await settle();
		triggers(cal)[0].click();
		await nextFrame();
		expect(scrolledTo()).toEqual(["ene"]);
		expect(options(lists(cal)[0]).map((o) => o.textContent)).toEqual(ES_MONTHS);
	});

	it("a real change of the shown year still renders and scrolls the open list", async () => {
		const [picked, setPicked] = signal<Date | undefined>(new Date(2026, 0, 12));
		const cal = build({ selected: () => picked() });
		const list = await openAndScrollAway(cal, 1);

		// Same year, other month: the year list is not touched.
		setPicked(new Date(2026, 5, 3));
		await settle();
		await nextFrame();
		expect(scrolled).not.toHaveBeenCalled();
		expect(triggers(cal)[0].textContent).toBe("Jun");

		// Another year: the list follows it.
		setPicked(new Date(2031, 2, 3));
		await settle();
		await nextFrame();
		expect(triggers(cal)[1].textContent).toBe("2031");
		expect(highlighted(list)).toEqual(["2031"]);
		expect(scrolledTo()).toEqual(["2031"]);
	});

	it("the selection, shown month and year, and a focused trigger are unchanged", async () => {
		const cal = build();
		const day = cal.querySelector(
			`[data-slot=calendar-day][data-day="${new Date(2026, 0, 14).toLocaleDateString()}"]`,
		) as HTMLElement;
		day.click();
		const yearTrigger = triggers(cal)[1];
		yearTrigger.focus();
		await openAndScrollAway(cal, 1);

		setLang("es");
		await settle();

		expect(document.activeElement).toBe(yearTrigger);
		expect(triggers(cal).map((b) => b.textContent)).toEqual(["ene", "2026"]);
		const selected = cal.querySelectorAll("[data-selected-single=true]");
		expect(selected).toHaveLength(1);
		expect(selected[0].getAttribute("data-day")).toBe(new Date(2026, 0, 14).toLocaleDateString());
	});

	it("a focused day keeps focus while a list is open (previous fix)", async () => {
		const cal = build();
		await openAndScrollAway(cal, 1);
		const day = cal.querySelector(
			`[data-slot=calendar-day][data-day="${new Date(2026, 0, 21).toLocaleDateString()}"]`,
		) as HTMLElement;
		day.focus();

		setLang("es");
		await settle();

		expect(document.activeElement).toBe(day);
		expect(day.isConnected).toBe(true);
	});

	it("two calendars stay independent", async () => {
		const a = build();
		const b = build({ defaultMonth: new Date(2030, 6, 1) });
		const listA = await openAndScrollAway(a, 1);

		setLang("es");
		await settle();
		await nextFrame();

		expect(scrolled).not.toHaveBeenCalled();
		expect(listA.scrollTop).toBe(120);
		expect(isOpen(listA)).toBe(true);
		expect(lists(b).map(isOpen)).toEqual([false, false]);
		expect(triggers(a).map((t) => t.textContent)).toEqual(["ene", "2026"]);
		expect(triggers(b).map((t) => t.textContent)).toEqual(["jul", "2030"]);
	});
});
