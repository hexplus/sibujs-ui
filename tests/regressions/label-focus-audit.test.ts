// PR #30 review follow-up: an audit of every keyboard-reachable control whose
// built-in text became translatable in this PR. Each control is focused, the
// language is switched, and the test checks that the same element still has
// focus (it was updated in place, not rebuilt), that the new label is shown,
// and that open/expanded state did not reset. The Calendar's own cases are in
// calendar-label-focus.test.ts.
import { signal } from "sibujs";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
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
	PaginationNext,
	PaginationPrevious,
	Sheet,
	SheetContent,
	SidebarProvider,
	SidebarRail,
	SidebarTrigger,
} from "../../src/index";

const settle = async () => {
	for (let i = 0; i < 8; i++) await Promise.resolve();
};

const [lang, setLang] = signal<"en" | "es">("es");
const EN = "Label";
const ES = "Etiqueta";
const t = () => (lang() === "es" ? ES : EN);

const originalMatchMedia = window.matchMedia;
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

interface Case {
	build: () => Node;
	/** The control that is focused; it carries the translated label. */
	control: () => HTMLElement | null;
	/** The label as assistive tech gets it (text or aria-label). */
	read: (control: HTMLElement) => string | null;
	/** State that must not reset, read before and after the switch. */
	state?: () => unknown;
	/** Runs after mounting, before the control is focused. */
	prepare?: () => void;
}

const q = (sel: string) => document.querySelector(sel) as HTMLElement | null;
const srText = (el: HTMLElement) => el.querySelector(".sr-only")?.textContent ?? null;
const ariaLabel = (el: HTMLElement) => el.getAttribute("aria-label");
const openState = (sel: string) => () => q(sel)?.getAttribute("data-state");
/**
 * jsdom has no layout, so a Carousel sees nothing to scroll and disables both
 * buttons. Give the viewport a scroll range and park it in the middle.
 */
const scrollCarouselToMiddle = () => {
	const vp = q("[data-slot=carousel-content]") as HTMLElement;
	Object.defineProperty(vp, "scrollWidth", { configurable: true, value: 600 });
	Object.defineProperty(vp, "clientWidth", { configurable: true, value: 200 });
	vp.scrollLeft = 200;
	vp.dispatchEvent(new Event("scroll"));
};

const cases: Record<string, Case> = {
	"SidebarTrigger label": {
		build: () => SidebarProvider([SidebarTrigger({ label: t })]),
		control: () => q("[data-slot=sidebar-trigger]"),
		read: srText,
		state: () => q("[data-slot=sidebar-wrapper]")?.getAttribute("data-state") ?? null,
	},
	"SidebarRail label": {
		build: () => SidebarProvider([SidebarRail({ label: t })]),
		control: () => q("[data-slot=sidebar-rail]"),
		read: ariaLabel,
	},
	"PaginationPrevious label": {
		build: () => PaginationPrevious({ label: t, "aria-label": t, href: "#p" }),
		control: () => q("a"),
		read: (el) => `${el.textContent?.trim()}|${ariaLabel(el)}`,
	},
	"PaginationNext label": {
		build: () => PaginationNext({ label: t, "aria-label": t, href: "#n" }),
		control: () => q("a"),
		read: (el) => `${el.textContent?.trim()}|${ariaLabel(el)}`,
	},
	"CarouselPrevious label": {
		build: () =>
			Carousel([
				CarouselContent([CarouselItem("1"), CarouselItem("2")]),
				CarouselPrevious({ label: t }),
			]),
		control: () => q("[data-slot=carousel-previous]"),
		read: srText,
		prepare: scrollCarouselToMiddle,
	},
	"CarouselNext label": {
		build: () =>
			Carousel([
				CarouselContent([CarouselItem("1"), CarouselItem("2")]),
				CarouselNext({ label: t }),
			]),
		control: () => q("[data-slot=carousel-next]"),
		read: srText,
		prepare: scrollCarouselToMiddle,
	},
	"DialogContent closeLabel": {
		build: () =>
			Dialog({ defaultOpen: true }, [
				DialogContent({ closeLabel: t }, [DialogTitle("Title")]),
			]),
		control: () => q("button[data-slot=dialog-close]"),
		read: srText,
		state: openState("[data-slot=dialog-content]"),
	},
	"DialogFooter closeLabel": {
		build: () => DialogFooter({ showCloseButton: true, closeLabel: t }, []),
		control: () => q("[data-slot=dialog-footer] button"),
		read: (el) => el.textContent,
	},
	"SheetContent closeLabel": {
		build: () =>
			Sheet({ defaultOpen: true }, [SheetContent({ closeLabel: t }, "Body")]),
		control: () => q("[data-slot=sheet-close]"),
		read: srText,
		state: openState("[data-slot=sheet-content]"),
	},
	"CommandDialog closeLabel": {
		build: () => CommandDialog({ defaultOpen: true, closeLabel: t }),
		control: () => q("button[data-slot=dialog-close]"),
		read: srText,
		state: openState("[data-slot=dialog-content]"),
	},
	"ComboboxInput placeholder (input focused, list open)": {
		build: () =>
			Combobox([
				ComboboxInput({ placeholder: t }),
				ComboboxContent([ComboboxList([ComboboxItem({ value: "a" }, "A")])]),
			]),
		control: () => q("[data-slot=combobox-input]"),
		read: (el) => el.getAttribute("placeholder"),
		state: () => q("[data-slot=combobox]")?.querySelector("[aria-expanded]")?.getAttribute("aria-expanded"),
	},
	"ComboboxInput triggerLabel": {
		build: () =>
			Combobox([
				ComboboxInput({ triggerLabel: t }),
				ComboboxContent([ComboboxList([ComboboxItem({ value: "a" }, "A")])]),
			]),
		control: () =>
			(q("[data-slot=combobox-trigger-icon]")?.closest("button") as HTMLElement) ?? null,
		read: ariaLabel,
	},
	"ComboboxInput clearLabel": {
		build: () =>
			Combobox({ defaultValue: "a" }, [
				ComboboxInput({ showClear: true, clearLabel: t }),
				ComboboxContent([ComboboxList([ComboboxItem({ value: "a" }, "A")])]),
			]),
		control: () => q("[data-slot=combobox-clear]"),
		read: ariaLabel,
	},
	"ComboboxChip removeLabel": {
		build: () => ComboboxChip({ value: "a", removeLabel: t }, "Apple"),
		control: () => q("[data-slot=combobox-chip-remove]"),
		read: ariaLabel,
	},
	"ComboboxChipsInput placeholder": {
		build: () =>
			Combobox({ multiple: true }, [
				ComboboxChips([ComboboxChipsInput({ placeholder: t })]),
				ComboboxContent([ComboboxList([ComboboxItem({ value: "a" }, "A")])]),
			]),
		control: () => q("[data-slot=combobox-chip-input]"),
		read: (el) => el.getAttribute("placeholder"),
	},
	"Input number increaseLabel": {
		build: () => Input({ type: "number", increaseLabel: t, decreaseLabel: t }),
		control: () => document.querySelectorAll("button")[0] as HTMLElement,
		read: ariaLabel,
	},
	"Input number decreaseLabel": {
		build: () => Input({ type: "number", increaseLabel: t, decreaseLabel: t }),
		control: () => document.querySelectorAll("button")[1] as HTMLElement,
		read: ariaLabel,
	},
};

describe("a language switch keeps focus on translated controls", () => {
	for (const [name, c] of Object.entries(cases)) {
		it(name, async () => {
			document.body.appendChild(c.build());
			await settle();
			c.prepare?.();
			const control = c.control();
			expect(control).not.toBeNull();
			const el = control as HTMLElement;
			el.focus();
			expect(document.activeElement).toBe(el);
			const before = c.state?.();
			const esLabel = c.read(el);
			expect(esLabel).toContain(ES);

			setLang("en");
			await settle();

			expect(c.read(el)).toBe(esLabel?.replaceAll(ES, EN));
			expect(el.isConnected).toBe(true);
			expect(c.control()).toBe(el);
			expect(document.activeElement).toBe(el);
			expect(c.state?.()).toEqual(before);
		});
	}
});
