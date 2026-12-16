// ============================================================================
// Translatable built-in text (browser side and adopt hydration)
// ============================================================================
//
// Several components wrote English text of their own (an `aria-label`, a
// visually hidden name, a heading, a placeholder, weekday names) with no way to
// change it, so an application translating its UI could not translate them.
// Each now takes a prop for it, accepting a string or a getter: a getter (a
// `translated()` label) stays reactive. The English defaults are unchanged.
//
// Icon-only controls that had no accessible name at all (the Calendar's month
// buttons, the Combobox chevron, clear and chip-remove buttons, the toast close
// button) take an opt-in label; without one their markup is unchanged.
//
// The server side is in translatable-labels.server.test.ts.

import { signal } from "sibujs";
import * as ssr from "sibujs/ssr";
import * as testing from "sibujs/testing";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
	Breadcrumb,
	BreadcrumbEllipsis,
	Calendar,
	Carousel,
	CarouselContent,
	CarouselItem,
	CarouselNext,
	CarouselPrevious,
	Combobox,
	ComboboxChip,
	ComboboxChips,
	ComboboxChipsInput,
	ComboboxContent,
	ComboboxInput,
	ComboboxItem,
	ComboboxList,
	CommandDialog,
	Dialog,
	DialogContent,
	DialogFooter,
	DialogTitle,
	Input,
	Pagination,
	PaginationEllipsis,
	PaginationNext,
	PaginationPrevious,
	Sheet,
	SheetContent,
	Sidebar,
	SidebarProvider,
	SidebarRail,
	SidebarTrigger,
	Spinner,
	Toaster,
	toast,
} from "../../src/index";

const settle = async () => {
	for (let i = 0; i < 8; i++) await Promise.resolve();
};

const [lang, setLang] = signal<"en" | "es">("es");
/** A `translated()`-style getter. */
const t = (en: string, es: string) => () => (lang() === "es" ? es : en);

const originalMatchMedia = window.matchMedia;
// jsdom has no scrollIntoView; the Calendar's month list calls it.
if (!Element.prototype.scrollIntoView)
	Element.prototype.scrollIntoView = () => {};
beforeEach(() => {
	setLang("es");
	window.matchMedia = ((query: string) => ({
		matches: false,
		media: query,
		addEventListener: () => {},
		removeEventListener: () => {},
	})) as unknown as typeof window.matchMedia;
});
afterEach(() => {
	window.matchMedia = originalMatchMedia;
	document.body.replaceChildren();
});

const mount = <T extends Node>(node: T): T => {
	document.body.appendChild(node);
	return node;
};

const text = (root: ParentNode, sel: string) =>
	root.querySelector(sel)?.textContent ?? null;
const attr = (root: ParentNode, sel: string, name: string) =>
	root.querySelector(sel)?.getAttribute(name) ?? null;

/**
 * Each case builds the component three ways (no label, a string, a getter) and
 * reads the text the label controls.
 */
interface Case {
	build: (label?: string | (() => string)) => Node;
	read: (root: ParentNode) => string | null;
	/** The English text shown without a label (`null`: no attribute at all). */
	english: string | null;
}

const cases: Record<string, Case> = {
	"Spinner label": {
		build: (label) => Spinner(label === undefined ? {} : { label }),
		read: (r) => attr(r, "svg", "aria-label"),
		english: "Loading",
	},
	"SidebarTrigger label": {
		build: (label) => SidebarTrigger(label === undefined ? {} : { label }),
		read: (r) => text(r, "[data-slot=sidebar-trigger] .sr-only"),
		english: "Toggle Sidebar",
	},
	"SidebarRail label (aria-label)": {
		build: (label) => SidebarRail(label === undefined ? {} : { label }),
		read: (r) => attr(r, "[data-slot=sidebar-rail]", "aria-label"),
		english: "Toggle Sidebar",
	},
	"SidebarRail label (title)": {
		build: (label) => SidebarRail(label === undefined ? {} : { label }),
		read: (r) => attr(r, "[data-slot=sidebar-rail]", "title"),
		english: "Toggle Sidebar",
	},
	"Sidebar mobileTitle": {
		build: (label) =>
			SidebarProvider([
				Sidebar(label === undefined ? {} : { mobileTitle: label }, "Nav"),
			]),
		read: (r) => text(r, "[data-slot=sheet-title]"),
		english: "Sidebar",
	},
	"Sidebar mobileDescription": {
		build: (label) =>
			SidebarProvider([
				Sidebar(label === undefined ? {} : { mobileDescription: label }, "Nav"),
			]),
		read: (r) => text(r, "[data-slot=sheet-description]"),
		english: "Displays the mobile sidebar.",
	},
	"Breadcrumb aria-label": {
		build: (label) =>
			Breadcrumb(label === undefined ? {} : { "aria-label": label }, []),
		read: (r) => attr(r, "nav", "aria-label"),
		english: "breadcrumb",
	},
	"BreadcrumbEllipsis label": {
		build: (label) => BreadcrumbEllipsis(label === undefined ? {} : { label }),
		read: (r) => text(r, "[data-slot=breadcrumb-ellipsis] .sr-only"),
		english: "More",
	},
	"Pagination aria-label": {
		build: (label) =>
			Pagination(label === undefined ? {} : { "aria-label": label }, []),
		read: (r) => attr(r, "nav", "aria-label"),
		english: "pagination",
	},
	"PaginationPrevious label": {
		build: (label) =>
			PaginationPrevious(label === undefined ? {} : { label, href: "#" }),
		read: (r) => text(r, "span.hidden"),
		english: "Previous",
	},
	"PaginationPrevious aria-label": {
		build: (label) =>
			PaginationPrevious(label === undefined ? {} : { "aria-label": label }),
		read: (r) => attr(r, "a", "aria-label"),
		english: "Go to previous page",
	},
	"PaginationNext label": {
		build: (label) => PaginationNext(label === undefined ? {} : { label }),
		read: (r) => text(r, "span.hidden"),
		english: "Next",
	},
	"PaginationNext aria-label": {
		build: (label) =>
			PaginationNext(label === undefined ? {} : { "aria-label": label }),
		read: (r) => attr(r, "a", "aria-label"),
		english: "Go to next page",
	},
	"PaginationEllipsis label": {
		build: (label) => PaginationEllipsis(label === undefined ? {} : { label }),
		read: (r) => text(r, "[data-slot=pagination-ellipsis] .sr-only"),
		english: "More pages",
	},
	"Carousel aria-roledescription": {
		build: (label) =>
			Carousel(label === undefined ? {} : { "aria-roledescription": label }, [
				CarouselContent([CarouselItem("1")]),
			]),
		read: (r) => attr(r, "[data-slot=carousel]", "aria-roledescription"),
		english: "carousel",
	},
	"CarouselItem aria-roledescription": {
		build: (label) =>
			Carousel([
				CarouselContent([
					CarouselItem(
						label === undefined ? {} : { "aria-roledescription": label },
						"1",
					),
				]),
			]),
		read: (r) => attr(r, "[data-slot=carousel-item]", "aria-roledescription"),
		english: "slide",
	},
	"CarouselPrevious label": {
		build: (label) =>
			Carousel([
				CarouselContent([CarouselItem("1")]),
				CarouselPrevious(label === undefined ? {} : { label }),
			]),
		read: (r) => text(r, "[data-slot=carousel-previous] .sr-only"),
		english: "Previous slide",
	},
	"CarouselNext label": {
		build: (label) =>
			Carousel([
				CarouselContent([CarouselItem("1")]),
				CarouselNext(label === undefined ? {} : { label }),
			]),
		read: (r) => text(r, "[data-slot=carousel-next] .sr-only"),
		english: "Next slide",
	},
	"DialogContent closeLabel": {
		build: (label) =>
			Dialog({ defaultOpen: false }, [
				DialogContent(label === undefined ? {} : { closeLabel: label }, [
					DialogTitle("Title"),
				]),
			]),
		read: (r) => text(r, "button[data-slot=dialog-close] .sr-only"),
		english: "Close",
	},
	"DialogFooter closeLabel": {
		build: (label) =>
			DialogFooter(
				label === undefined
					? { showCloseButton: true }
					: { showCloseButton: true, closeLabel: label },
				[],
			),
		read: (r) => text(r, "[data-slot=dialog-footer] button"),
		english: "Close",
	},
	"SheetContent closeLabel": {
		build: (label) =>
			Sheet([
				SheetContent(label === undefined ? {} : { closeLabel: label }, "Body"),
			]),
		read: (r) => text(r, "[data-slot=sheet-close] .sr-only"),
		english: "Close",
	},
	"CommandDialog title": {
		build: (label) => CommandDialog(label === undefined ? {} : { title: label }),
		read: (r) => text(r, "[data-slot=dialog-title]"),
		english: "Command Palette",
	},
	"CommandDialog description": {
		build: (label) =>
			CommandDialog(label === undefined ? {} : { description: label }),
		read: (r) => text(r, "[data-slot=dialog-description]"),
		english: "Search for a command to run...",
	},
	"CommandDialog closeLabel": {
		build: (label) =>
			CommandDialog(label === undefined ? {} : { closeLabel: label }),
		read: (r) => text(r, "button[data-slot=dialog-close] .sr-only"),
		english: "Close",
	},
	"ComboboxInput placeholder": {
		build: (label) =>
			Combobox([
				ComboboxInput(label === undefined ? {} : { placeholder: label }),
				ComboboxContent([ComboboxList([ComboboxItem({ value: "a" }, "A")])]),
			]),
		read: (r) => attr(r, "[data-slot=combobox-input]", "placeholder"),
		english: "Search...",
	},
	"ComboboxInput triggerLabel": {
		build: (label) =>
			Combobox([
				ComboboxInput(label === undefined ? {} : { triggerLabel: label }),
				ComboboxContent([ComboboxList([ComboboxItem({ value: "a" }, "A")])]),
			]),
		read: (r) =>
			r
				.querySelector("[data-slot=combobox-trigger-icon]")
				?.closest("button")
				?.getAttribute("aria-label") ?? null,
		english: null,
	},
	"ComboboxInput clearLabel": {
		build: (label) =>
			Combobox({ defaultValue: "a" }, [
				ComboboxInput(
					label === undefined
						? { showClear: true }
						: { showClear: true, clearLabel: label },
				),
				ComboboxContent([ComboboxList([ComboboxItem({ value: "a" }, "A")])]),
			]),
		read: (r) => attr(r, "[data-slot=combobox-clear]", "aria-label"),
		english: null,
	},
	"ComboboxChip removeLabel": {
		build: (label) =>
			ComboboxChip(
				label === undefined ? { value: "a" } : { value: "a", removeLabel: label },
				"Apple",
			),
		read: (r) => attr(r, "[data-slot=combobox-chip-remove]", "aria-label"),
		english: null,
	},
	"ComboboxChipsInput placeholder": {
		build: (label) =>
			Combobox({ multiple: true }, [
				ComboboxChips([
					ComboboxChipsInput(label === undefined ? {} : { placeholder: label }),
				]),
				ComboboxContent([ComboboxList([ComboboxItem({ value: "a" }, "A")])]),
			]),
		read: (r) => attr(r, "[data-slot=combobox-chip-input]", "placeholder"),
		english: "",
	},
	"Input number increaseLabel": {
		build: (label) =>
			Input(
				label === undefined
					? { type: "number" }
					: { type: "number", increaseLabel: label },
			),
		read: (r) => r.querySelectorAll("button")[0]?.getAttribute("aria-label") ?? null,
		english: "Increase",
	},
	"Input number decreaseLabel": {
		build: (label) =>
			Input(
				label === undefined
					? { type: "number" }
					: { type: "number", decreaseLabel: label },
			),
		read: (r) => r.querySelectorAll("button")[1]?.getAttribute("aria-label") ?? null,
		english: "Decrease",
	},
	"Calendar previousMonthLabel": {
		build: (label) =>
			Calendar({
				defaultMonth: new Date(2026, 0, 1),
				...(label === undefined ? {} : { previousMonthLabel: label }),
			}),
		read: (r) => attr(r, "[data-slot=calendar-nav-prev]", "aria-label"),
		english: null,
	},
	"Calendar nextMonthLabel": {
		build: (label) =>
			Calendar({
				defaultMonth: new Date(2026, 0, 1),
				...(label === undefined ? {} : { nextMonthLabel: label }),
			}),
		read: (r) => attr(r, "[data-slot=calendar-nav-next]", "aria-label"),
		english: null,
	},
};

/** A string label is the getter's value now; the getter's value after a switch. */
const ES = "Etiqueta";
const EN = "Label";

describe("translatable built-in text", () => {
	for (const [name, c] of Object.entries(cases)) {
		describe(name, () => {
			it("keeps the English default", async () => {
				const root = mount(c.build());
				await settle();
				expect(c.read(document.body)).toBe(c.english);
				root.parentNode?.removeChild(root);
			});

			it("takes a string", async () => {
				mount(c.build(ES));
				await settle();
				expect(c.read(document.body)).toBe(ES);
			});

			it("takes a getter and follows it", async () => {
				mount(c.build(t(EN, ES)));
				await settle();
				expect(c.read(document.body)).toBe(ES);
				setLang("en");
				await settle();
				expect(c.read(document.body)).toBe(EN);
			});
		});
	}

	it("ComboboxChipsInput hides a getter placeholder while there are chips", async () => {
		mount(
			Combobox({ multiple: true, defaultValue: ["a"] }, [
				ComboboxChips([
					ComboboxChip({ value: "a" }, "A"),
					ComboboxChipsInput({ placeholder: t(EN, ES) }),
				]),
				ComboboxContent([ComboboxList([ComboboxItem({ value: "a" }, "A")])]),
			]),
		);
		await settle();
		const input = document.querySelector("[data-slot=combobox-chip-input]");
		expect(input?.getAttribute("placeholder")).toBe("");
		setLang("en");
		await settle();
		expect(input?.getAttribute("placeholder")).toBe("");
	});

	it("Calendar weekdayLabels and monthLabels: default, array and getter", async () => {
		const weekdays = (root: ParentNode) =>
			Array.from(
				root.querySelector("[data-slot=calendar-grid] > div")?.children ?? [],
			).map((n) => n.textContent);
		const monthButton = (root: ParentNode) =>
			root.querySelector("[data-slot=calendar-dropdowns] button")?.textContent;

		const plain = mount(
			Calendar({ defaultMonth: new Date(2026, 0, 1), captionLayout: "dropdown" }),
		);
		expect(weekdays(plain)).toEqual(["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"]);
		expect(monthButton(plain)).toBe("Jan");

		const esDays = ["Do", "Lu", "Ma", "Mi", "Ju", "Vi", "Sá"];
		const esMonths = [
			"ene", "feb", "mar", "abr", "may", "jun",
			"jul", "ago", "sep", "oct", "nov", "dic",
		];
		const fixed = mount(
			Calendar({
				defaultMonth: new Date(2026, 0, 1),
				captionLayout: "dropdown",
				weekdayLabels: esDays,
				monthLabels: esMonths,
			}),
		);
		expect(weekdays(fixed)).toEqual(esDays);
		expect(monthButton(fixed)).toBe("ene");

		const enDays = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
		const enMonths = [
			"Jan", "Feb", "Mar", "Apr", "May", "Jun",
			"Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
		];
		const live = mount(
			Calendar({
				defaultMonth: new Date(2026, 0, 1),
				captionLayout: "dropdown",
				weekdayLabels: () => (lang() === "es" ? esDays : enDays),
				monthLabels: () => (lang() === "es" ? esMonths : enMonths),
			}),
		);
		expect(weekdays(live)).toEqual(esDays);
		expect(monthButton(live)).toBe("ene");
		setLang("en");
		await settle();
		expect(weekdays(live)).toEqual(enDays);
		expect(monthButton(live)).toBe("Jan");
		// The month list offers the new names too.
		(live.querySelector("[data-slot=calendar-dropdowns] button") as HTMLElement).click();
		expect(
			live.querySelector("[data-slot=calendar-dropdowns] .absolute")?.firstElementChild
				?.textContent,
		).toBe("Jan");
	});

	it("Toaster closeLabel names each toast's close button", async () => {
		mount(Toaster({ closeButton: true, closeLabel: t(EN, ES) }));
		toast("Saved");
		await settle();
		expect(attr(document.body, "[data-slot=toast-close]", "aria-label")).toBe(ES);
	});

	it("a Toaster without closeLabel leaves the close button unnamed (unchanged)", async () => {
		mount(Toaster({ closeButton: true }));
		toast("Saved");
		await settle();
		expect(
			document.querySelector("[data-slot=toast-close]")?.hasAttribute("aria-label"),
		).toBe(false);
	});
});

// ── Adopt hydration ──────────────────────────────────────────────────────────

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

describe.skipIf(!supported)("adopt hydration with a getter label", () => {
	const cleanups: Array<() => void> = [];
	afterEach(() => {
		for (const c of cleanups.splice(0)) c();
	});

	for (const [name, c] of Object.entries(cases)) {
		it(`${name}: no mismatch, and the adopted text follows the getter`, async () => {
			const build = () => c.build(t(EN, ES));
			const { html } = await ssr.renderToStringAsync(build, {
				hydration: "adopt",
			});
			const report = await (hydrateInTest as HydrateInTest)(html, build, {
				strategy: "adopt",
			});
			cleanups.push(() => report.cleanup());
			expect(report.mismatches).toEqual([]);
			await settle();
			expect(c.read(report.container)).toBe(ES);
			setLang("en");
			await settle();
			expect(c.read(report.container)).toBe(EN);
		});
	}
});
