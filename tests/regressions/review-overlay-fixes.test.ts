/**
 * Regression coverage for the review of sibujs-ui 1.11.0 (icons, overlays,
 * menubar, sidebar, select, tooltip, sonner, scroll-area, resizable, table,
 * sheet, slider, toggle-group).
 */
import { signal } from "sibujs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HoverCardContent } from "../../src/components/hover-card";
import {
	Menubar,
	MenubarContent,
	MenubarItem,
	MenubarMenu,
	MenubarSub,
	MenubarSubContent,
	MenubarSubTrigger,
	MenubarTrigger,
} from "../../src/components/menubar";
import { PopoverContent } from "../../src/components/popover";
import {
	ResizableHandle,
	ResizablePanel,
	ResizablePanelGroup,
} from "../../src/components/resizable";
import { ScrollArea } from "../../src/components/scroll-area";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
} from "../../src/components/select";
import { Sheet, SheetClose, SheetContent } from "../../src/components/sheet";
import { Sidebar, SidebarProvider } from "../../src/components/sidebar";
import { Slider } from "../../src/components/slider";
import { Toaster, toast } from "../../src/components/sonner";
import { TableCell, TableHead } from "../../src/components/table";
import {
	ToggleGroup,
	ToggleGroupItem,
} from "../../src/components/toggle-group";
import {
	Tooltip,
	TooltipContent,
	TooltipProvider,
	TooltipTrigger,
} from "../../src/components/tooltip";
import type { ElementWithContext } from "../../src/components/types";
import { CheckIcon } from "../../src/icons";
import { __resetEscapeLayers } from "../../src/lib/dismissable-layer";

const settle = async () => {
	for (let i = 0; i < 8; i++) await Promise.resolve();
};

const mount = <T extends Node>(node: T): T => {
	document.body.appendChild(node);
	return node;
};

const key = (target: Element, k: string) =>
	target.dispatchEvent(
		new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }),
	);

afterEach(() => {
	document.body.replaceChildren();
	__resetEscapeLayers();
	vi.useRealTimers();
});

// ── V1. Icons ────────────────────────────────────────────────────────────────

describe("V1: icon props reach the <svg>", () => {
	it("applies other SVG attributes, overriding the defaults", () => {
		const svg = CheckIcon({
			"stroke-width": 1.5,
			color: "red",
			id: "check",
			"data-test": "yes",
		});
		expect(svg.getAttribute("stroke-width")).toBe("1.5");
		expect(svg.getAttribute("color")).toBe("red");
		expect(svg.getAttribute("id")).toBe("check");
		expect(svg.getAttribute("data-test")).toBe("yes");
	});

	it("accepts a style string or object", () => {
		expect(
			CheckIcon({ style: "color: red" }).getAttribute("style"),
		).toContain("color: red");
		const fromObject = CheckIcon({ style: { marginLeft: "4px" } });
		expect(fromObject.getAttribute("style")).toContain("margin-left: 4px");
	});

	it("refuses on* handler attributes", () => {
		const svg = CheckIcon({ onclick: "alert(1)" });
		expect(svg.hasAttribute("onclick")).toBe(false);
	});

	it("keeps a getter attribute reactive", () => {
		const [state, setState] = signal("a");
		const svg = CheckIcon({ "data-state": () => state() });
		expect(svg.getAttribute("data-state")).toBe("a");
		setState("b");
		expect(svg.getAttribute("data-state")).toBe("b");
	});

	it("attaches `on` listeners", () => {
		const fn = vi.fn();
		const svg = CheckIcon({ on: { click: fn } });
		svg.dispatchEvent(new MouseEvent("click"));
		expect(fn).toHaveBeenCalledTimes(1);
	});

	it("a labelled icon is an image unless it is explicitly aria-hidden", () => {
		const svg = CheckIcon({ "aria-label": "Done" });
		expect(svg.getAttribute("aria-label")).toBe("Done");
		expect(svg.getAttribute("role")).toBe("img");
		expect(svg.hasAttribute("aria-hidden")).toBe(false);

		// An explicit aria-hidden wins over the label: hidden, no role.
		const hidden = CheckIcon({ "aria-label": "Done", "aria-hidden": "true" });
		expect(hidden.getAttribute("aria-hidden")).toBe("true");
		expect(hidden.hasAttribute("role")).toBe(false);
	});

	it("an unlabelled icon still takes aria-hidden", () => {
		expect(CheckIcon({ "aria-hidden": "true" }).getAttribute("aria-hidden")).toBe(
			"true",
		);
		expect(CheckIcon({ "aria-hidden": true }).getAttribute("aria-hidden")).toBe(
			"true",
		);
		expect(CheckIcon().hasAttribute("aria-hidden")).toBe(false);
	});
});

// ── V2. Popover / HoverCard placement ────────────────────────────────────────

describe("V2: side and align compose", () => {
	for (const [name, Content] of [
		["PopoverContent", PopoverContent],
		["HoverCardContent", HoverCardContent],
	] as const) {
		it(`${name}: side "left" + align "start" sits left, aligned to the top`, () => {
			const el = Content({ side: "left", align: "start" }, "x");
			expect(el.style.right).toBe("calc(100% + 4px)");
			expect(el.style.top).toBe("0px");
			expect(el.style.left).toBe("");
			expect(el.style.bottom).toBe("");
		});

		it(`${name}: side "right" + align "center" centers vertically`, () => {
			const el = Content({ side: "right" }, "x");
			expect(el.style.left).toBe("calc(100% + 4px)");
			expect(el.style.top).toBe("50%");
			expect(el.style.transform).toBe("translateY(-50%)");
		});

		it(`${name}: side "right" + align "end" aligns to the bottom`, () => {
			const el = Content({ side: "right", align: "end" }, "x");
			expect(el.style.left).toBe("calc(100% + 4px)");
			expect(el.style.bottom).toBe("0px");
			expect(el.style.right).toBe("");
		});

		it(`${name}: side "bottom" + align "end" keeps the horizontal alignment`, () => {
			const el = Content({ side: "bottom", align: "end" }, "x");
			expect(el.style.top).toBe("calc(100% + 4px)");
			expect(el.style.right).toBe("0px");
		});
	}
});

// ── V3. Menubar ──────────────────────────────────────────────────────────────

describe("V3: menubar keyboard model and `on` forwarding", () => {
	function build(opts: { onSelect?: () => void; onOpenChange?: () => void }) {
		const bar = mount(
			Menubar([
				MenubarMenu({ onOpenChange: opts.onOpenChange }, [
					MenubarTrigger("File"),
					MenubarContent([
						MenubarItem({ onSelect: opts.onSelect }, "New"),
						MenubarItem({ disabled: true }, "Disabled"),
						MenubarItem("Open"),
						MenubarSub([
							MenubarSubTrigger("Share"),
							MenubarSubContent([MenubarItem("Email"), MenubarItem("Link")]),
						]),
					]),
				]),
				MenubarMenu([
					MenubarTrigger("Edit"),
					MenubarContent([MenubarItem("Undo"), MenubarItem("Redo")]),
				]),
			]),
		);
		const menus = [...bar.querySelectorAll<HTMLElement>("[data-slot=menubar-menu]")];
		const triggers = [
			...bar.querySelectorAll<HTMLElement>("[data-slot=menubar-trigger]"),
		];
		const isOpen = (i: number) =>
			(menus[i] as ElementWithContext).__menubarMenu.isOpen() as boolean;
		const text = () => document.activeElement?.textContent;
		return { bar, menus, triggers, isOpen, text };
	}

	it("MenubarSubTrigger forwards `on` handlers", () => {
		const fn = vi.fn();
		const el = MenubarSubTrigger({ on: { pointerdown: fn } }, "Share");
		el.dispatchEvent(new Event("pointerdown"));
		expect(fn).toHaveBeenCalledTimes(1);
	});

	it("MenubarItem forwards non-click `on` handlers", () => {
		const fn = vi.fn();
		const el = MenubarItem({ on: { pointerenter: fn } }, "New");
		el.dispatchEvent(new Event("pointerenter"));
		expect(fn).toHaveBeenCalledTimes(1);
	});

	it("Enter on a trigger opens the menu on its first item", async () => {
		const m = build({});
		await settle();
		m.triggers[0].focus();
		key(m.triggers[0], "Enter");
		expect(m.isOpen(0)).toBe(true);
		expect(m.text()).toBe("New");
	});

	it("ArrowDown / ArrowUp move between enabled items", async () => {
		const m = build({});
		await settle();
		key(m.triggers[0], "ArrowDown");
		expect(m.text()).toBe("New");
		key(document.activeElement as Element, "ArrowDown");
		expect(m.text()).toBe("Open");
		key(document.activeElement as Element, "ArrowUp");
		expect(m.text()).toBe("New");
		key(document.activeElement as Element, "End");
		expect(m.text()).toBe("Share");
	});

	it("Enter / Space activate the focused item and return focus to the trigger", async () => {
		const onSelect = vi.fn();
		const m = build({ onSelect });
		await settle();
		key(m.triggers[0], "Enter");
		key(document.activeElement as Element, " ");
		expect(onSelect).toHaveBeenCalledTimes(1);
		expect(m.isOpen(0)).toBe(false);
		expect(document.activeElement).toBe(m.triggers[0]);
	});

	it("ArrowRight / ArrowLeft move between menus", async () => {
		const m = build({});
		await settle();
		// Closed: only the focus moves, wrapping.
		m.triggers[0].focus();
		key(m.triggers[0], "ArrowRight");
		expect(document.activeElement).toBe(m.triggers[1]);
		key(m.triggers[1], "ArrowRight");
		expect(document.activeElement).toBe(m.triggers[0]);
		// Open: the next menu opens on its first item.
		key(m.triggers[0], "Enter");
		key(document.activeElement as Element, "ArrowRight");
		expect(m.isOpen(0)).toBe(false);
		expect(m.isOpen(1)).toBe(true);
		expect(m.text()).toBe("Undo");
		key(document.activeElement as Element, "ArrowLeft");
		expect(m.isOpen(1)).toBe(false);
		expect(m.isOpen(0)).toBe(true);
		expect(m.text()).toBe("New");
	});

	it("Escape closes the menu once and focuses the trigger", async () => {
		const onOpenChange = vi.fn();
		const m = build({ onOpenChange });
		await settle();
		key(m.triggers[0], "Enter");
		onOpenChange.mockClear();
		key(document.activeElement as Element, "Escape");
		expect(m.isOpen(0)).toBe(false);
		expect(onOpenChange).toHaveBeenCalledTimes(1);
		expect(onOpenChange).toHaveBeenCalledWith(false);
		expect(document.activeElement).toBe(m.triggers[0]);
	});

	it("ArrowRight opens a submenu, ArrowLeft / Escape close it", async () => {
		const m = build({});
		await settle();
		key(m.triggers[0], "ArrowUp");
		expect(m.text()).toBe("Share");
		const subTrigger = document.activeElement as HTMLElement;
		key(subTrigger, "ArrowRight");
		expect(subTrigger.getAttribute("aria-expanded")).toBe("true");
		expect(m.text()).toBe("Email");
		key(document.activeElement as Element, "ArrowDown");
		expect(m.text()).toBe("Link");
		key(document.activeElement as Element, "ArrowLeft");
		expect(subTrigger.getAttribute("aria-expanded")).toBe("false");
		expect(document.activeElement).toBe(subTrigger);
		key(subTrigger, "Enter");
		expect(m.text()).toBe("Email");
		key(document.activeElement as Element, "Escape");
		expect(document.activeElement).toBe(subTrigger);
		expect(m.isOpen(0)).toBe(true);
	});
});

// ── V4. Sidebar breakpoint ───────────────────────────────────────────────────

describe("V4: SidebarProvider mobile breakpoint", () => {
	it("treats 768px as desktop (max-width: 767px)", () => {
		const queries: string[] = [];
		const original = window.matchMedia;
		window.matchMedia = ((query: string) => {
			queries.push(query);
			return {
				matches: false,
				media: query,
				addEventListener: () => {},
				removeEventListener: () => {},
			};
		}) as unknown as typeof window.matchMedia;
		try {
			SidebarProvider();
		} finally {
			window.matchMedia = original;
		}
		expect(queries).toEqual(["(max-width: 767px)"]);
	});
});

// ── V5. Select disabled ──────────────────────────────────────────────────────

describe("V5: a disabled Select disables its trigger", () => {
	it("sets disabled and data-disabled on the trigger", async () => {
		const root = mount(
			Select({ disabled: true }, [
				SelectTrigger(),
				SelectContent([SelectItem({ value: "a" }, "A")]),
			]),
		);
		await settle();
		const trigger = root.querySelector(
			"[data-slot=select-trigger]",
		) as HTMLButtonElement;
		expect(trigger.disabled).toBe(true);
		expect(trigger.hasAttribute("data-disabled")).toBe(true);
	});

	it("leaves an enabled Select's trigger enabled", async () => {
		const root = mount(Select([SelectTrigger(), SelectContent([])]));
		await settle();
		const trigger = root.querySelector(
			"[data-slot=select-trigger]",
		) as HTMLButtonElement;
		expect(trigger.disabled).toBe(false);
		expect(trigger.hasAttribute("data-disabled")).toBe(false);
	});
});

// ── V6. TooltipProvider delay ────────────────────────────────────────────────

describe("V6: TooltipProvider delayDuration", () => {
	const tooltipOpen = (root: Element, i = 0) =>
		(
			root.querySelectorAll("[data-slot=tooltip]")[i] as ElementWithContext
		).__tooltip.isOpen() as boolean;

	it("does not leak onto the provider element", () => {
		const provider = TooltipProvider({ delayDuration: 300 }, []);
		expect(provider.hasAttribute("delayduration")).toBe(false);
		expect(provider.hasAttribute("delayDuration")).toBe(false);
	});

	it("is the default open delay for tooltips inside, and a tooltip's own wins", () => {
		vi.useFakeTimers();
		const root = mount(
			TooltipProvider({ delayDuration: 500 }, [
				Tooltip([TooltipTrigger("a"), TooltipContent("A")]),
				Tooltip({ delayDuration: 0 }, [
					TooltipTrigger("b"),
					TooltipContent("B"),
				]),
			]),
		);
		const triggers = root.querySelectorAll("[data-slot=tooltip-trigger]");
		triggers[0].dispatchEvent(new Event("pointerenter"));
		vi.advanceTimersByTime(499);
		expect(tooltipOpen(root, 0)).toBe(false);
		vi.advanceTimersByTime(1);
		expect(tooltipOpen(root, 0)).toBe(true);

		triggers[1].dispatchEvent(new Event("pointerenter"));
		expect(tooltipOpen(root, 1)).toBe(true);
	});
});

// ── V7. Sonner ───────────────────────────────────────────────────────────────

describe("V7: one auto-dismiss timer per toast, no rebuilds", () => {
	beforeEach(() => {
		vi.useFakeTimers();
		toast.dismiss();
	});

	it("keeps existing toast elements when another toast is added", () => {
		const toaster = mount(Toaster());
		toast("first");
		const first = toaster.querySelector("[data-slot=toast]");
		toast("second");
		const toasts = toaster.querySelectorAll("[data-slot=toast]");
		expect(toasts).toHaveLength(2);
		expect(toasts[0]).toBe(first);
	});

	it("runs exactly one timer per toast and clears it on dismiss", () => {
		mount(Toaster());
		const a = toast("a");
		toast("b");
		toast("c");
		// The one timer that empties the live regions, shared by every toast.
		expect(vi.getTimerCount()).toBe(4);
		vi.advanceTimersByTime(1000);
		expect(vi.getTimerCount()).toBe(3);
		toast.dismiss(a);
		expect(vi.getTimerCount()).toBe(2);
		toast.dismiss();
		expect(vi.getTimerCount()).toBe(0);
	});

	it("auto-dismisses each toast after its own duration", () => {
		const toaster = mount(Toaster());
		toast({ description: "short", duration: 1000 });
		vi.advanceTimersByTime(500);
		toast({ description: "long", duration: 1000 });
		vi.advanceTimersByTime(500);
		expect(toaster.querySelectorAll("[data-slot=toast]")).toHaveLength(1);
		expect(toaster.textContent).toContain("long");
		vi.advanceTimersByTime(499);
		expect(toaster.querySelectorAll("[data-slot=toast]")).toHaveLength(1);
		vi.advanceTimersByTime(1);
		expect(toaster.querySelectorAll("[data-slot=toast]")).toHaveLength(0);
	});
});

// ── V8. ScrollArea thumb drag ────────────────────────────────────────────────

describe("V8: ScrollArea thumb follows the pointer", () => {
	function setup() {
		const root = mount(ScrollArea({ type: "always" }, "content"));
		const viewport = root.querySelector(
			"[data-slot=scroll-area-viewport]",
		) as HTMLElement;
		const bar = root.querySelector(
			"[data-slot=scroll-area-scrollbar][data-orientation=vertical]",
		) as HTMLElement;
		const thumb = bar.firstElementChild as HTMLElement;
		let scrollTop = 0;
		Object.defineProperties(viewport, {
			clientHeight: { value: 100 },
			scrollHeight: { value: 400 },
			clientWidth: { value: 100 },
			scrollWidth: { value: 100 },
			scrollTop: {
				get: () => scrollTop,
				set: (v: number) => {
					scrollTop = v;
				},
			},
		});
		Object.defineProperty(bar, "clientHeight", { value: 100 });
		bar.getBoundingClientRect = () =>
			({ top: 0, left: 0, height: 100, width: 10 }) as DOMRect;
		bar.setPointerCapture = () => {};
		bar.releasePointerCapture = () => {};
		const pointer = (target: Element, type: string, clientY: number) =>
			target.dispatchEvent(
				new MouseEvent(type, { clientY, bubbles: true, cancelable: true }),
			);
		return { viewport, bar, thumb, pointer, scrollTop: () => scrollTop };
	}

	it("maps thumb travel over the track range to the scroll range", () => {
		// Thumb 25px of a 100px track: 75px of travel for 300px of scroll.
		const s = setup();
		s.pointer(s.thumb, "pointerdown", 10);
		s.pointer(s.bar, "pointermove", 25);
		expect(s.scrollTop()).toBe(60);
		expect(s.thumb.style.top).toBe("15px");
		s.pointer(s.bar, "pointerup", 25);
	});

	it("a track click centers the thumb on the pointer", () => {
		// Click at 20px: the 25px thumb spans 7.5px..32.5px, i.e. 7.5 / 75 of
		// its travel, so the content scrolls 30px of 300px.
		const s = setup();
		s.pointer(s.bar, "pointerdown", 20);
		expect(s.scrollTop()).toBe(30);
		expect(s.thumb.style.top).toBe("7.5px");
		// Dragging on from there keeps the thumb under the pointer.
		s.pointer(s.bar, "pointermove", 35);
		expect(s.thumb.style.top).toBe("22.5px");
		s.pointer(s.bar, "pointerup", 35);
	});
});

// ── V9. Resizable double-click reset ─────────────────────────────────────────

describe("V9: Resizable double-click reset reports collapse / expand", () => {
	it("fires onExpand when the reset re-opens a collapsed panel, onCollapse the other way", async () => {
		const onCollapse = vi.fn();
		const onExpand = vi.fn();
		const group = mount(
			ResizablePanelGroup([
				ResizablePanel({ defaultSize: 50, collapsible: true, onCollapse, onExpand }),
				ResizableHandle(),
				ResizablePanel({ defaultSize: 50 }),
			]),
		);
		await settle();
		const handle = group.querySelector(
			"[data-slot=resizable-handle]",
		) as HTMLElement;
		key(handle, "Home");
		expect(onCollapse).toHaveBeenCalledTimes(1);

		handle.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
		expect(onExpand).toHaveBeenCalledTimes(1);

		onCollapse.mockClear();
		const panels = group.querySelectorAll<HTMLElement>(
			"[data-slot=resizable-panel]",
		);
		expect(Number.parseFloat(panels[0].style.flexGrow)).toBe(50);
	});

	it("fires onCollapse when the reset collapses a panel", async () => {
		const onCollapse = vi.fn();
		const onExpand = vi.fn();
		const group = mount(
			ResizablePanelGroup([
				// Default size equals the collapsed size: a reset collapses it.
				ResizablePanel({
					defaultSize: 10,
					collapsible: true,
					collapsedSize: 10,
					onCollapse,
					onExpand,
				}),
				ResizableHandle(),
				ResizablePanel({ defaultSize: 90 }),
			]),
		);
		await settle();
		const handle = group.querySelector(
			"[data-slot=resizable-handle]",
		) as HTMLElement;
		key(handle, "ArrowRight");
		expect(onExpand).toHaveBeenCalledTimes(1);
		handle.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
		expect(onCollapse).toHaveBeenCalledTimes(1);
	});
});

// ── V10. Getter class ────────────────────────────────────────────────────────

describe("V10: a getter class stays reactive", () => {
	const cases: [string, (cls: () => string) => HTMLElement][] = [
		["TableHead", (cls) => TableHead({ class: cls }, "h")],
		["TableCell", (cls) => TableCell({ class: cls }, "c")],
		[
			'Sidebar collapsible "none"',
			(cls) => Sidebar({ collapsible: "none", class: cls }, "s"),
		],
		[
			"HoverCardContent",
			(cls) => HoverCardContent({ class: cls }, "h"),
		],
		["MenubarItem", (cls) => MenubarItem({ class: cls }, "i")],
		["SelectTrigger", (cls) => SelectTrigger({ class: cls })],
		["SelectItem", (cls) => SelectItem({ value: "a", class: cls }, "A")],
	];
	for (const [name, build] of cases) {
		it(name, () => {
			const [cls, setCls] = signal("custom-a");
			const el = build(cls);
			expect(el.classList.contains("custom-a")).toBe(true);
			setCls("custom-b");
			expect(el.classList.contains("custom-b")).toBe(true);
			expect(el.classList.contains("custom-a")).toBe(false);
		});
	}

	it('Sidebar (collapsible "offcanvas") applies a getter class to its container', () => {
		const [cls, setCls] = signal("custom-a");
		const el = Sidebar({ class: cls }, "s");
		const container = el.querySelector(
			"[data-slot=sidebar-container]",
		) as HTMLElement;
		expect(container.classList.contains("custom-a")).toBe(true);
		setCls("custom-b");
		expect(container.classList.contains("custom-b")).toBe(true);
	});
});

// ── V11. SheetClose ──────────────────────────────────────────────────────────

describe("V11: SheetClose forwards every `on` handler", () => {
	it("keeps non-click handlers and still calls the click handler", () => {
		const pointerdown = vi.fn();
		const click = vi.fn();
		const el = SheetClose({ on: { pointerdown, click } }, "Close");
		el.dispatchEvent(new Event("pointerdown"));
		el.dispatchEvent(new MouseEvent("click"));
		expect(pointerdown).toHaveBeenCalledTimes(1);
		expect(click).toHaveBeenCalledTimes(1);
	});

	it("closes the Sheet from anywhere inside the Sheet root", async () => {
		const onOpenChange = vi.fn();
		const root = mount(
			Sheet({ defaultOpen: true, onOpenChange }, [
				SheetContent("Body"),
				SheetClose("Done"),
			]),
		);
		await settle();
		const close = root.querySelector(
			":scope > [data-slot=sheet-close]",
		) as HTMLElement;
		close.click();
		expect(onOpenChange).toHaveBeenCalledWith(false);
		expect((root as ElementWithContext).__sheet.isOpen()).toBe(false);
	});

	it("still closes through SheetContent when inside it", async () => {
		const root = mount(
			Sheet({ defaultOpen: true }, [SheetContent([SheetClose("Done")])]),
		);
		await settle();
		(
			root.querySelector(
				"[data-slot=sheet-content] [data-slot=sheet-close]",
			) as HTMLElement
		).click();
		expect((root as ElementWithContext).__sheet.isOpen()).toBe(false);
	});
});

// ── V12. Slider disabled ─────────────────────────────────────────────────────

describe("V12: a disabled Slider says so", () => {
	it("sets aria-disabled and data-disabled on the thumb", () => {
		const el = Slider({ disabled: true, defaultValue: [20] });
		const thumb = el.querySelector("[data-slot=slider-thumb]") as HTMLElement;
		expect(thumb.getAttribute("aria-disabled")).toBe("true");
		expect(thumb.hasAttribute("data-disabled")).toBe(true);
		expect(el.hasAttribute("data-disabled")).toBe(true);
	});

	it("an enabled Slider has neither", () => {
		const thumb = Slider().querySelector(
			"[data-slot=slider-thumb]",
		) as HTMLElement;
		expect(thumb.hasAttribute("aria-disabled")).toBe(false);
		expect(thumb.hasAttribute("data-disabled")).toBe(false);
	});
});

// ── V13. ToggleGroupItem styling ─────────────────────────────────────────────

describe("V13: ToggleGroupItem is styled synchronously", () => {
	it("takes the group's variant and size at creation, with no frame in between", () => {
		const group = ToggleGroup({ variant: "outline", size: "sm" }, [
			ToggleGroupItem({ value: "a" }, "A"),
		]);
		const item = group.querySelector(
			"[data-slot=toggle-group-item]",
		) as HTMLElement;
		expect(item.getAttribute("data-variant")).toBe("outline");
		expect(item.getAttribute("data-size")).toBe("sm");
		expect(item.classList.contains("border-input")).toBe(true);
		expect(item.classList.contains("h-8")).toBe(true);
	});

	it("reflects the initial value and group disabled state at creation", () => {
		const group = ToggleGroup({ defaultValue: "b", disabled: true }, [
			ToggleGroupItem({ value: "a" }, "A"),
			ToggleGroupItem({ value: "b" }, "B"),
		]);
		const items = group.querySelectorAll<HTMLButtonElement>(
			"[data-slot=toggle-group-item]",
		);
		expect(items[1].getAttribute("data-state")).toBe("on");
		expect(items[0].getAttribute("data-state")).toBe("off");
		expect(items[0].disabled).toBe(true);
	});

	it("an item without a group is styled from its own props", () => {
		const item = ToggleGroupItem({ value: "a", variant: "outline" }, "A");
		expect(item.classList.contains("border-input")).toBe(true);
	});
});
