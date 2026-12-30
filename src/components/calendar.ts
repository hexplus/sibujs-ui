import {
	button as buttonTag,
	div,
	type NodeChildren,
	registerDisposer,
	signal,
	span,
	untracked,
} from "sibujs";
import { ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon } from "../icons";
import { nodeOwner, ownedEffect } from "../lib/lifecycle";
import { cn, cnReactive } from "../lib/utils";
import { buttonVariants } from "./button";
import { type BaseProps, normalizeArgs } from "./types";

interface CalendarDropdown {
	root: HTMLElement;
	update: (value: string) => void;
	relabel: () => void;
}

interface ElementWithCalendarDropdowns extends HTMLElement {
	__monthDropdown?: CalendarDropdown;
	__yearDropdown?: CalendarDropdown;
}

// ── Helpers ──────────────────────────────────────────────────────────────────

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const SHORT_MONTHS = [
	"Jan",
	"Feb",
	"Mar",
	"Apr",
	"May",
	"Jun",
	"Jul",
	"Aug",
	"Sep",
	"Oct",
	"Nov",
	"Dec",
];

/** A weekday header: the text shown, and the full name when that is one letter. */
interface WeekdayName {
	text: string;
	full?: string;
}

/** The names and caption format of one language. */
interface LocaleNames {
	tag: string;
	weekdays: WeekdayName[];
	months: () => string[];
	caption: Intl.DateTimeFormat;
}

/**
 * A language the runtime can format, or English. `Intl` throws on a malformed
 * tag, and formats an unknown language in the host's own, so a server and a
 * browser would show different names.
 */
function supportedLocale(locale: string): string {
	const tag = locale.replace(/_/g, "-");
	try {
		if (Intl.DateTimeFormat.supportedLocalesOf(tag).length > 0) return tag;
	} catch {
		// Malformed: English too.
	}
	return "en";
}

/**
 * The most letters of a weekday name that fit a day column at the default cell
 * size (measured in Chromium, Firefox and WebKit over the locales they ship).
 */
const MAX_WEEKDAY_LETTERS = 3;

function createLocaleNames(tag: string): LocaleNames {
	// The grid is Gregorian, so the names are too, also where a locale defaults
	// to another calendar (`fa-IR`, `th-TH`).
	const format = (options: Intl.DateTimeFormatOptions) =>
		new Intl.DateTimeFormat(tag, { ...options, calendar: "gregory" });
	const weekdays = (weekday: "short" | "narrow" | "long") => {
		const names = format({ weekday });
		// January 1st, 2023 was a Sunday.
		return WEEKDAYS.map((_, i) => names.format(new Date(2023, 0, 1 + i)));
	};
	const short = weekdays("short");
	// Marks drawn over a letter and a closing period take next to no width.
	const fits = short.every(
		(name) =>
			Array.from(name.replace(/\p{Mn}|\.$/gu, "")).length <=
			MAX_WEEKDAY_LETTERS,
	);
	const full = fits ? [] : weekdays("long");
	let months: string[] | undefined;
	return {
		tag,
		weekdays: (fits ? short : weekdays("narrow")).map((text, i) => ({
			text,
			full: full[i],
		})),
		months: () => {
			if (!months) {
				const names = format({ month: "short" });
				months = SHORT_MONTHS.map((_, i) => names.format(new Date(2023, i, 1)));
			}
			return months;
		},
		caption: format({ month: "long", year: "numeric" }),
	};
}

/** What a weekday header holds: its text, or a letter plus its spoken name. */
function weekdayContent({ text, full }: WeekdayName): Node[] {
	if (!full) return [document.createTextNode(text)];
	return [
		span({ "aria-hidden": "true" }, text) as Node,
		span({ class: "sr-only" }, full) as Node,
	];
}

function daysInMonth(year: number, month: number): number {
	return new Date(year, month + 1, 0).getDate();
}

function isSameDay(a: Date, b: Date): boolean {
	return (
		a.getFullYear() === b.getFullYear() &&
		a.getMonth() === b.getMonth() &&
		a.getDate() === b.getDate()
	);
}

function isToday(d: Date): boolean {
	return isSameDay(d, new Date());
}

function isInRange(
	d: Date,
	from?: Date,
	to?: Date,
): "start" | "end" | "middle" | false {
	if (!from || !to) return false;
	if (isSameDay(d, from)) return "start";
	if (isSameDay(d, to)) return "end";
	if (d > from && d < to) return "middle";
	return false;
}

// ── Calendar ─────────────────────────────────────────────────────────────────

export interface DateRange {
	from?: Date;
	to?: Date;
}

export type CalendarProps = BaseProps & {
	defaultMonth?: Date;
	disabled?: (date: Date) => boolean;
	showOutsideDays?: boolean;
	numberOfMonths?: number;
	captionLayout?: "label" | "dropdown";
	startYear?: number;
	endYear?: number;
	/**
	 * Language of the caption, the weekday headers and the month names, as a
	 * BCP 47 tag (`"es"`, `"pt-BR"`; `"pt_BR"` is read as that): one language
	 * in all three. A malformed tag, or a language the runtime does not know,
	 * gives English. Where the short weekday names are too long for a column
	 * (Arabic, Hebrew), the header shows one letter and screen readers get the
	 * full name. `weekdayLabels` and `monthLabels` win over it. A getter stays
	 * reactive.
	 *
	 * The language no longer depends on the machine, so a server and a browser
	 * agree on it. The spelling comes from each runtime's own locale data: two
	 * versions can abbreviate a name differently, and one may lack a language.
	 *
	 * Without `locale` the names are English and the `"label"` caption follows
	 * the locale of whoever renders it, server or browser.
	 */
	locale?: string | (() => string);
	/**
	 * Column headers, Sunday first. Defaults to the short names of `locale`,
	 * or `["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"]` without one. A getter
	 * (translated names) stays reactive: the headers change when it does. A
	 * missing entry falls back to the default.
	 */
	weekdayLabels?: string[] | (() => string[]);
	/**
	 * Month names in the `captionLayout: "dropdown"` month picker, January
	 * first. Defaults to the short names of `locale`, or `["Jan", …, "Dec"]`
	 * without one. A getter stays reactive. (The `"label"` caption is formatted
	 * by `locale`, or by the browser's locale.)
	 */
	monthLabels?: string[] | (() => string[]);
	/**
	 * Accessible name (`aria-label`) of the previous-month button. The button
	 * has no name unless you give one. A getter stays reactive.
	 */
	previousMonthLabel?: string | (() => string);
	/**
	 * Accessible name (`aria-label`) of the next-month button. The button has
	 * no name unless you give one. A getter stays reactive.
	 */
	nextMonthLabel?: string | (() => string);
} & (
		| {
				mode?: "single";
				/**
				 * A `Date` is the initial selection. A getter makes the Calendar
				 * controlled: it shows whatever the getter returns, and a click only
				 * calls `onSelect`.
				 */
				selected?: Date | (() => Date | undefined);
				onSelect?: (date: Date) => void;
		  }
		| {
				mode: "range";
				/** A `DateRange` is the initial range; a getter makes it controlled. */
				selected?: DateRange | (() => DateRange | undefined);
				onSelect?: (range: DateRange) => void;
		  }
	);

export function Calendar(
	first?: CalendarProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<CalendarProps>(first, second);
	const {
		class: className,
		mode = "single",
		selected,
		defaultMonth,
		onSelect,
		disabled: isDisabled,
		showOutsideDays = true,
		numberOfMonths = 1,
		captionLayout = "label",
		startYear = new Date().getFullYear() - 100,
		endYear = new Date().getFullYear() + 10,
		locale,
		weekdayLabels,
		monthLabels,
		previousMonthLabel,
		nextMonthLabel,
		...rest
	} = props;

	/** The names of the current `locale`, kept until it changes; null without one. */
	let localeNames: LocaleNames | null = null;
	const readNames = (): LocaleNames | null => {
		const given = typeof locale === "function" ? locale() : locale;
		if (!given) return null;
		const tag = supportedLocale(given);
		if (localeNames?.tag !== tag) localeNames = createLocaleNames(tag);
		return localeNames;
	};
	/** The names to show now: the caller's, with the defaults filling gaps. */
	const readWeekdays = (): WeekdayName[] => {
		const names = readNames()?.weekdays;
		const given =
			typeof weekdayLabels === "function" ? weekdayLabels() : weekdayLabels;
		return WEEKDAYS.map((fallback, i) => {
			const text = given?.[i];
			return text != null ? { text } : (names?.[i] ?? { text: fallback });
		});
	};
	const readMonths = (): string[] => {
		const names = readNames()?.months();
		const given =
			typeof monthLabels === "function" ? monthLabels() : monthLabels;
		return SHORT_MONTHS.map(
			(fallback, i) => given?.[i] ?? names?.[i] ?? fallback,
		);
	};

	/**
	 * `selected` as a getter is controlled: the Calendar renders what it
	 * returns and a click only reports through `onSelect`. A plain value keeps
	 * its long-standing meaning — the initial selection, updated on click.
	 */
	const isControlled = typeof selected === "function";
	const readSelected = (): Date | DateRange | undefined =>
		typeof selected === "function" ? selected() : selected;

	// Selection state. Plain variables: they are only ever read while
	// rendering, which happens imperatively.
	let selectedDate: Date | null = null;
	let rangeFrom: Date | undefined;
	let rangeTo: Date | undefined;

	const applySelection = (next: Date | DateRange | undefined) => {
		if (mode === "single") {
			selectedDate = next instanceof Date ? next : null;
		} else {
			const range = next && !(next instanceof Date) ? next : undefined;
			rangeFrom = range?.from;
			rangeTo = range?.to;
		}
	};

	// Untracked: an enclosing reactive scope must not subscribe to the
	// selection, or it would rebuild the whole Calendar on every date change.
	const initialSelection = untracked(readSelected);
	applySelection(initialSelection);

	const initial =
		defaultMonth ??
		(initialSelection instanceof Date ? initialSelection : undefined) ??
		(initialSelection && !(initialSelection instanceof Date)
			? initialSelection.from
			: undefined) ??
		new Date();
	const [currentYear, setCurrentYear] = signal(initial.getFullYear());
	const [currentMonth, setCurrentMonth] = signal(initial.getMonth());

	// ── Custom dropdown builder ──
	function createCustomDropdown(
		items: { value: string; label: string }[],
		currentValue: string,
		onChange: (value: string) => void,
	): CalendarDropdown {
		let selectedValue = currentValue;
		const triggerLabel = span(
			items.find((i) => i.value === currentValue)?.label ?? "",
		) as HTMLElement;
		const listEl = div({
			class:
				"absolute left-0 top-full z-50 mt-1 max-h-48 min-w-full overflow-y-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-md",
			style: { display: "none" },
		}) as HTMLElement;

		let isOpen = false;
		/** The option rendered for each item, in order (the open list's). */
		let optionEls: HTMLElement[] = [];

		function close() {
			isOpen = false;
			listEl.style.display = "none";
			document.removeEventListener("mousedown", outsideClick);
		}

		function outsideClick(ev: MouseEvent) {
			if (!root.contains(ev.target as Node)) close();
		}

		function renderItems(selected: string) {
			listEl.replaceChildren();
			optionEls = [];
			for (const item of items) {
				const isActive = item.value === selected;
				const option = div(
					{
						class: cn(
							"relative flex cursor-pointer items-center rounded-sm px-2 py-1.5 text-sm outline-hidden select-none hover:bg-accent hover:text-accent-foreground",
							isActive && "bg-accent text-accent-foreground font-medium",
						),
						on: {
							click: () => {
								onChange(item.value);
								close();
							},
						},
					},
					item.label,
				) as HTMLElement;
				optionEls.push(option);
				listEl.appendChild(option);
			}
			// Scroll active into view — owned so a disposed dropdown does not
			// scroll a detached list on the next frame.
			nodeOwner(listEl).raf(() => {
				const activeIdx = items.findIndex((i) => i.value === selected);
				if (activeIdx >= 0 && listEl.children[activeIdx]) {
					(listEl.children[activeIdx] as HTMLElement).scrollIntoView({
						block: "center",
					});
				}
			});
		}

		const trigger = buttonTag(
			{
				type: "button",
				class:
					"flex h-8 items-center gap-1 rounded-md pr-1 pl-2 text-sm select-none",
				on: {
					click: () => {
						if (isOpen) {
							close();
						} else {
							isOpen = true;
							renderItems(selectedValue);
							listEl.style.display = "";
							document.addEventListener("mousedown", outsideClick);
						}
					},
				},
			},
			[
				triggerLabel,
				ChevronDownIcon({
					class: "size-3.5 text-muted-foreground",
					"aria-hidden": true,
				}) as unknown as Node,
			],
		) as HTMLElement;

		const root = div(
			{
				class:
					"relative rounded-md border border-input shadow-xs has-focus:border-ring has-focus:ring-[3px] has-focus:ring-ring",
			},
			[trigger, listEl],
		) as HTMLElement;

		// Detach the outside-click listener if the dropdown is disposed while open
		registerDisposer(root, () => {
			document.removeEventListener("mousedown", outsideClick);
		});

		// The shown month or year changed. An open list is rendered again (and
		// scrolled to the new value) only when the value really changed, so an
		// unrelated update keeps its scroll position.
		function update(value: string) {
			if (value === selectedValue) return;
			selectedValue = value;
			relabel();
			if (isOpen) renderItems(value);
		}

		// The labels changed (translated month names): rewrite the text in
		// place. The options are not rebuilt and nothing is scrolled, so an
		// open list keeps its scroll position and highlighted option.
		function relabel() {
			const item = items.find((i) => i.value === selectedValue);
			if (item) triggerLabel.textContent = item.label;
			optionEls.forEach((option, i) => {
				option.textContent = items[i].label;
			});
		}

		return { root, update, relabel };
	}

	/** Every month dropdown's items, relabelled when `monthLabels` changes. */
	const monthItemLists: { value: string; label: string }[][] = [];

	function createDropdownCaption(panelIndex: number): HTMLElement {
		const monthItems = readMonths().map((label, i) => ({
			value: String(i),
			label,
		}));
		monthItemLists.push(monthItems);
		const yearItems: { value: string; label: string }[] = [];
		for (let y = startYear; y <= endYear; y++) {
			yearItems.push({ value: String(y), label: String(y) });
		}

		const monthDropdown = createCustomDropdown(
			monthItems,
			String(currentMonth() + panelIndex),
			(v) => {
				setCurrentMonth(Number(v));
				updateAll();
			},
		);

		const yearDropdown = createCustomDropdown(
			yearItems,
			String(currentYear()),
			(v) => {
				setCurrentYear(Number(v));
				updateAll();
			},
		);

		const el = div(
			{
				"data-slot": "calendar-dropdowns",
				class:
					"flex h-(--cell-size) w-full items-center justify-center gap-1.5 text-sm font-medium",
			},
			[monthDropdown.root, yearDropdown.root],
		) as HTMLElement;

		// Store update refs on element for updateDropdownCaption
		(el as ElementWithCalendarDropdowns).__monthDropdown = monthDropdown;
		(el as ElementWithCalendarDropdowns).__yearDropdown = yearDropdown;

		return el;
	}

	function updateDropdownCaption(captionEl: HTMLElement, panelIndex: number) {
		const m = currentMonth() + panelIndex;
		const y = currentYear() + Math.floor(m / 12);
		const normalizedM = ((m % 12) + 12) % 12;

		(captionEl as ElementWithCalendarDropdowns).__monthDropdown?.update(
			String(normalizedM),
		);
		(captionEl as ElementWithCalendarDropdowns).__yearDropdown?.update(
			String(y),
		);
	}

	// ── Build month panels ──
	const monthPanels: HTMLElement[] = [];
	const captionElements: HTMLElement[] = [];
	const gridContainers: HTMLElement[] = [];

	for (let i = 0; i < numberOfMonths; i++) {
		let captionEl: HTMLElement;

		if (captionLayout === "dropdown") {
			// Reads the month signals — untracked for the same reason as above.
			const panelIndex = i;
			captionEl = untracked(() => createDropdownCaption(panelIndex));
		} else {
			const label = span({
				"data-slot": "calendar-caption-label",
				class: "text-sm font-medium select-none",
			}) as HTMLElement;
			captionEl = div(
				{
					"data-slot": "calendar-month-caption",
					class:
						"flex h-(--cell-size) w-full items-center justify-center px-(--cell-size)",
				},
				[label],
			) as HTMLElement;
		}

		captionElements.push(captionEl);

		const grid = div({ "data-slot": "calendar-grid" }) as HTMLElement;
		gridContainers.push(grid);

		monthPanels.push(
			div(
				{
					class: "flex w-full flex-col gap-4",
				},
				[captionEl, grid],
			) as HTMLElement,
		);
	}

	function updateCaptions() {
		for (let i = 0; i < numberOfMonths; i++) {
			if (captionLayout === "dropdown") {
				updateDropdownCaption(captionElements[i], i);
			} else {
				const m = currentMonth() + i;
				const y = currentYear() + Math.floor(m / 12);
				const normalizedM = ((m % 12) + 12) % 12;
				const date = new Date(y, normalizedM);
				const label = captionElements[i].querySelector(
					"[data-slot=calendar-caption-label]",
				) as HTMLElement;
				if (label)
					label.textContent =
						readNames()?.caption.format(date) ??
						date.toLocaleString("default", {
							month: "long",
							year: "numeric",
						});
			}
		}
	}

	function updateAll() {
		updateCaptions();
		renderGrids();
	}

	/**
	 * Each grid's weekday header cells, so translated names are written into
	 * them in place: rebuilding the grid would remove a focused day button.
	 */
	const weekdayHeaders = new Map<HTMLElement, HTMLElement[]>();

	function renderGrids() {
		for (let i = 0; i < numberOfMonths; i++) {
			const m = currentMonth() + i;
			const y = currentYear() + Math.floor(m / 12);
			const normalizedM = ((m % 12) + 12) % 12;
			renderSingleGrid(gridContainers[i], y, normalizedM);
		}
	}

	function renderSingleGrid(
		container: HTMLElement,
		year: number,
		month: number,
	) {
		const sel = selectedDate;
		const rFrom = rangeFrom;
		const rTo = rangeTo;
		const totalDays = daysInMonth(year, month);
		const firstDay = new Date(year, month, 1).getDay();

		// Not `innerHTML = ""`: a server DOM has no HTML parser, and this runs
		// while the calendar is built, so also during a server render. The first
		// render has nothing to clear: in an adopting hydration the grid holds the
		// server's cells, which the ones built here take over in place, and
		// clearing them there lost the weekday header.
		if (weekdayHeaders.has(container)) container.replaceChildren();

		// Weekday headers
		const headers = readWeekdays().map(
			(wd) =>
				div(
					{
						class:
							"flex-1 rounded-md text-[0.8rem] font-normal text-muted-foreground select-none",
						style: {
							display: "flex",
							alignItems: "center",
							justifyContent: "center",
							width: "var(--cell-size)",
							height: "var(--cell-size)",
						},
					},
					weekdayContent(wd),
				) as HTMLElement,
		);
		weekdayHeaders.set(container, headers);
		container.appendChild(
			div(
				{
					class: "flex",
				},
				headers,
			) as HTMLElement,
		);

		const cells: Node[] = [];
		const prevMonthDays = daysInMonth(year, month - 1);

		for (let i = 0; i < firstDay; i++) {
			const dayNum = prevMonthDays - firstDay + 1 + i;
			if (showOutsideDays) {
				cells.push(
					createDayCell(
						new Date(year, month - 1, dayNum),
						true,
						sel,
						rFrom,
						rTo,
					),
				);
			} else {
				cells.push(createEmptyCell());
			}
		}

		for (let d = 1; d <= totalDays; d++) {
			cells.push(
				createDayCell(new Date(year, month, d), false, sel, rFrom, rTo),
			);
		}

		const remaining = 7 - (cells.length % 7);
		if (remaining < 7) {
			for (let i = 1; i <= remaining; i++) {
				if (showOutsideDays) {
					cells.push(
						createDayCell(new Date(year, month + 1, i), true, sel, rFrom, rTo),
					);
				} else {
					cells.push(createEmptyCell());
				}
			}
		}

		for (let i = 0; i < cells.length; i += 7) {
			container.appendChild(
				div(
					{
						class: "mt-2 flex w-full",
					},
					cells.slice(i, i + 7),
				) as HTMLElement,
			);
		}
	}

	function createEmptyCell(): Node {
		return div({
			class:
				"group/day relative flex-1 aspect-square p-0 text-center select-none",
		}) as Node;
	}

	function createDayCell(
		date: Date,
		outside: boolean,
		sel: Date | null,
		rFrom?: Date,
		rTo?: Date,
	): Node {
		const isSelected =
			mode === "single" ? (sel ? isSameDay(date, sel) : false) : false;
		const rangePos = mode === "range" ? isInRange(date, rFrom, rTo) : false;
		const isRangeSelected = rangePos === "start" || rangePos === "end";
		const isRangeMiddle = rangePos === "middle";
		const isRangeEndpoint = rangePos === "start" || rangePos === "end";
		const isTodayDate = isToday(date);
		const dayDisabled = isDisabled?.(date) ?? false;

		const btn = buttonTag(
			{
				"data-slot": "calendar-day",
				type: "button",
				disabled: dayDisabled,
				"data-day": date.toLocaleDateString(),
				"data-today": isTodayDate ? "" : undefined,
				"data-selected": isSelected || isRangeEndpoint ? "true" : undefined,
				"data-selected-single": isSelected ? "true" : "false",
				"data-range-start": rangePos === "start" ? "true" : undefined,
				"data-range-end": rangePos === "end" ? "true" : undefined,
				"data-range-middle": isRangeMiddle ? "true" : undefined,
				"data-outside": outside ? "" : undefined,
				"data-disabled": dayDisabled ? "" : undefined,
				class: cn(
					buttonVariants({ variant: "ghost", size: "icon" }),
					"flex aspect-square size-auto w-full min-w-(--cell-size) flex-col gap-1 leading-none font-normal",
					"data-[selected-single=true]:bg-primary data-[selected-single=true]:text-primary-foreground",
					"data-[range-start=true]:rounded-md data-[range-start=true]:bg-primary data-[range-start=true]:text-primary-foreground data-[range-start=true]:rounded-l-md data-[range-start=true]:rounded-r-none",
					"data-[range-end=true]:rounded-md data-[range-end=true]:bg-primary data-[range-end=true]:text-primary-foreground data-[range-end=true]:rounded-r-md data-[range-end=true]:rounded-l-none",
					"data-[range-middle=true]:bg-accent data-[range-middle=true]:text-accent-foreground data-[range-middle=true]:rounded-none",
					"dark:hover:text-accent-foreground [&>span]:text-xs [&>span]:opacity-70",
					"group-data-[focused=true]/day:relative group-data-[focused=true]/day:z-10 group-data-[focused=true]/day:border-ring group-data-[focused=true]/day:ring-[3px] group-data-[focused=true]/day:ring-ring",
					isTodayDate &&
						!isSelected &&
						!isRangeSelected &&
						"rounded-md bg-accent text-accent-foreground",
					isTodayDate && isSelected && "data-[selected=true]:rounded-none",
					outside &&
						"text-muted-foreground aria-selected:text-muted-foreground",
					dayDisabled && "text-muted-foreground opacity-50",
				),
				on: {
					click: () => {
						if (dayDisabled) return;
						if (mode === "single") {
							if (isControlled) proposal = { value: date };
							else selectedDate = date;
							(onSelect as ((d: Date) => void) | undefined)?.(date);
						} else {
							handleRangeClick(date);
						}
						// Controlled: the grid is rendered by the selection effect when
						// (and only when) the owner accepts — rendering here as well drew
						// the grid twice per click.
						if (!isControlled) renderGrids();
					},
				},
			},
			String(date.getDate()),
		);

		return div(
			{
				class: cn(
					"group/day relative flex-1 aspect-square h-full w-full p-0 text-center select-none",
					"[&:last-child[data-selected=true]_button]:rounded-r-md",
					"[&:first-child[data-selected=true]_button]:rounded-l-md",
					isRangeMiddle && "bg-accent rounded-none",
					rangePos === "start" && "rounded-l-md bg-accent",
					rangePos === "end" && "rounded-r-md bg-accent",
					outside && "text-muted-foreground",
				),
				"data-selected": isSelected || isRangeEndpoint ? "true" : undefined,
			},
			[btn as Node],
		) as Node;
	}

	function handleRangeClick(date: Date) {
		const from = rangeFrom;
		const to = rangeTo;

		let next: DateRange;
		if (!from || (from && to)) next = { from: date };
		else if (date < from) next = { from: date, to: from };
		else next = { from, to: date };

		if (isControlled) proposal = { value: next };
		else applySelection(next);
		(onSelect as ((r: DateRange) => void) | undefined)?.(next);
	}

	/**
	 * The selection a click in this Calendar last reported through
	 * `onSelect`, while the owner has not answered yet. When the controlled
	 * selection then changes to exactly that, the change came from the user's
	 * own click, and — as in uncontrolled mode — the view stays where it is:
	 * finishing a range in a later month, or picking an outside day, must not
	 * throw the view to another month.
	 */
	let proposal: { value: Date | DateRange } | null = null;

	const sameDay = (a?: Date, b?: Date) => (a && b ? isSameDay(a, b) : a === b);

	function isProposal(next: Date | DateRange | undefined): boolean {
		const proposed = proposal?.value;
		if (!proposed || !next) return false;
		if (proposed instanceof Date || next instanceof Date) {
			return (
				proposed instanceof Date &&
				next instanceof Date &&
				isSameDay(proposed, next)
			);
		}
		return sameDay(proposed.from, next.from) && sameDay(proposed.to, next.to);
	}

	/** Whether `date` lies in one of the visible months (outside days excluded). */
	function isVisible(date: Date): boolean {
		const offset =
			date.getFullYear() * 12 +
			date.getMonth() -
			(currentYear() * 12 + currentMonth());
		return offset >= 0 && offset < numberOfMonths;
	}

	/**
	 * Bring the selection into view when none of it is visible.
	 *
	 * Called only for a programmatic change of the controlled selection —
	 * never for user navigation or the user's own clicks — so browsing away
	 * from the selected date is not undone. If any endpoint is already
	 * visible the view stays. There is no controlled `month` prop to defer
	 * to: `defaultMonth` only sets the first month shown.
	 */
	function revealSelection() {
		const endpoints = (
			mode === "single" ? [selectedDate] : [rangeFrom, rangeTo]
		).filter((d): d is Date => d instanceof Date);
		if (endpoints.length === 0 || endpoints.some(isVisible)) return;
		const target = endpoints[0];
		setCurrentYear(target.getFullYear());
		setCurrentMonth(target.getMonth());
	}

	/** Show a new controlled selection: synchronously, rendering once. */
	function followSelection(next: Date | DateRange | undefined) {
		const fromClick = isProposal(next);
		proposal = null;
		applySelection(next);
		if (!fromClick) revealSelection();
		updateAll();
	}

	// ── Navigate ──
	function navigate(delta: number) {
		let m = currentMonth() + delta;
		let y = currentYear();
		while (m < 0) {
			m += 12;
			y--;
		}
		while (m > 11) {
			m -= 12;
			y++;
		}
		setCurrentMonth(m);
		setCurrentYear(y);
		updateAll();
	}

	// ── Nav buttons ──
	const prevButton = buttonTag(
		{
			"data-slot": "calendar-nav-prev",
			type: "button",
			...(previousMonthLabel != null
				? { "aria-label": previousMonthLabel }
				: {}),
			class: cn(
				buttonVariants({ variant: "ghost" }),
				"size-(--cell-size) p-0 select-none aria-disabled:opacity-50",
			),
			on: { click: () => navigate(-1) },
		},
		[ChevronLeftIcon({ class: "size-4", "aria-hidden": true })],
	) as HTMLElement;

	const nextButton = buttonTag(
		{
			"data-slot": "calendar-nav-next",
			type: "button",
			...(nextMonthLabel != null ? { "aria-label": nextMonthLabel } : {}),
			class: cn(
				buttonVariants({ variant: "ghost" }),
				"size-(--cell-size) p-0 select-none aria-disabled:opacity-50",
			),
			on: { click: () => navigate(1) },
		},
		[ChevronRightIcon({ class: "size-4", "aria-hidden": true })],
	) as HTMLElement;

	// ── Structure ──
	const nav = div(
		{
			"data-slot": "calendar-nav",
			class:
				"absolute inset-x-0 top-0 flex w-full items-center justify-between gap-1",
		},
		[prevButton, nextButton],
	) as HTMLElement;

	const monthsEl = div(
		{
			class: "relative flex flex-col gap-4 md:flex-row",
		},
		[nav, ...monthPanels],
	) as HTMLElement;

	const root = div(
		{
			"data-slot": "calendar",
			class: "w-fit",
		},
		[monthsEl],
	) as HTMLElement;

	const el = div(
		{
			class: cnReactive(
				"group/calendar bg-background p-3 [--cell-size:--spacing(8)] [[data-slot=card-content]_&]:bg-transparent [[data-slot=popover-content]_&]:bg-transparent",
				className,
			),
			...rest,
		},
		[root],
	) as HTMLElement;

	if (isControlled) {
		// Follow the getter. Only the getter is tracked: the render runs
		// untracked, so month navigation or a `disabled` callback that reads
		// signals never re-runs this effect — and it runs synchronously, once
		// per change, rather than a microtask later.
		let first = true;
		ownedEffect(el, () => {
			const next = readSelected();
			if (first) {
				// Already applied and about to be rendered below.
				first = false;
				return;
			}
			untracked(() => followSelection(next));
		});
	}

	// Translated weekday or month names: follow the getters. Only the getters
	// are tracked; the relabelling itself runs untracked, like every render.
	// The names are written in place and the day grids are not rebuilt, so a
	// focused day (or caption dropdown) keeps focus, and nothing else changes.
	if (
		typeof locale === "function" ||
		typeof weekdayLabels === "function" ||
		typeof monthLabels === "function"
	) {
		let firstLabels = true;
		ownedEffect(el, () => {
			const weekdays = readWeekdays();
			// Only a dropdown caption shows month names.
			const months = captionLayout === "dropdown" ? readMonths() : [];
			if (firstLabels) {
				// Already read by the render below.
				firstLabels = false;
				return;
			}
			untracked(() => {
				for (const cells of weekdayHeaders.values())
					cells.forEach((cell, i) => {
						cell.replaceChildren(...weekdayContent(weekdays[i]));
					});
				for (const items of monthItemLists)
					items.forEach((item, i) => {
						item.label = months[i];
					});
				// A `"label"` caption follows only `locale`. In a dropdown caption
				// only the month names change, never the years.
				if (typeof locale === "function" && captionLayout === "label")
					updateCaptions();
				for (const captionEl of captionElements)
					(
						captionEl as ElementWithCalendarDropdowns
					).__monthDropdown?.relabel();
			});
		});
	}

	untracked(() => {
		updateCaptions();
		renderGrids();
	});

	return el as HTMLElement;
}
