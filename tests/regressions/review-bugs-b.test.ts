import { signal } from "sibujs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Badge, type BadgeVariant } from "../../src/components/badge";
import {
	Carousel,
	CarouselContent,
	CarouselItem,
	CarouselNext,
	CarouselPrevious,
} from "../../src/components/carousel";
import { ChartTooltipContent } from "../../src/components/chart";
import {
	Combobox,
	ComboboxChip,
	ComboboxChips,
	ComboboxChipsInput,
	ComboboxContent,
	ComboboxInput,
	ComboboxItem,
	ComboboxList,
} from "../../src/components/combobox";
import {
	CommandDialog,
	CommandInput,
	CommandList,
} from "../../src/components/command";
import {
	ContextMenu,
	ContextMenuContent,
	ContextMenuItem,
	ContextMenuSub,
	ContextMenuSubContent,
	ContextMenuSubTrigger,
	ContextMenuTrigger,
} from "../../src/components/context-menu";
import {
	Drawer,
	DrawerClose,
	DrawerContent,
	DrawerTrigger,
} from "../../src/components/drawer";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSub,
	DropdownMenuSubContent,
	DropdownMenuSubTrigger,
	DropdownMenuTrigger,
} from "../../src/components/dropdown-menu";
import { InputGroup, InputGroupAddon } from "../../src/components/input-group";
import { Item, ItemGroup } from "../../src/components/item";
import type { BadgeVariant as IndexBadgeVariant } from "../../src/index";

const settle = async () => {
	for (let i = 0; i < 6; i++) await Promise.resolve();
};

function mount<T extends Node>(node: T): T {
	document.body.appendChild(node);
	return node;
}

const q = <T extends Element = HTMLElement>(root: ParentNode, sel: string) =>
	root.querySelector(sel) as T;

beforeEach(() => {
	document.body.replaceChildren();
});

afterEach(() => {
	vi.useRealTimers();
	document.body.replaceChildren();
});

// ── Combobox ─────────────────────────────────────────────────────────────────

const fruitItems = () => [
	ComboboxItem({ value: "a" }, "Apple"),
	ComboboxItem({ value: "b" }, "Banana"),
];

describe("Combobox disabled", () => {
	it("blocks selection and the clear button while the list is open", async () => {
		const onValueChange = vi.fn();
		const root = mount(
			Combobox(
				{ disabled: true, defaultOpen: true, defaultValue: "a", onValueChange },
				[
					ComboboxInput({ showClear: true }),
					ComboboxContent([ComboboxList(fruitItems())]),
				],
			),
		);
		await settle();

		q(root, "[data-value=b]").click();
		expect(onValueChange).not.toHaveBeenCalled();
		expect(q(root, "[data-value=a]").getAttribute("aria-selected")).toBe("true");

		const clear = q<HTMLButtonElement>(root, "[data-slot=combobox-clear]");
		expect(clear).not.toBeNull();
		expect(clear.disabled).toBe(true);
		clear.click();
		expect(onValueChange).not.toHaveBeenCalled();
	});

	it("blocks chip removal", async () => {
		const onValueChange = vi.fn();
		const root = mount(
			Combobox(
				{
					disabled: true,
					multiple: true,
					defaultValue: ["a"],
					onValueChange,
				},
				[
					ComboboxChips([ComboboxChip({ value: "a" }, "Apple"), ComboboxChipsInput()]),
					ComboboxContent([ComboboxList(fruitItems())]),
				],
			),
		);
		await settle();

		const remove = q<HTMLButtonElement>(root, "[data-slot=combobox-chip-remove]");
		expect(remove.disabled).toBe(true);
		remove.click();
		expect(onValueChange).not.toHaveBeenCalled();
	});

	it("is reflected in data and ARIA attributes", async () => {
		const root = mount(
			Combobox({ disabled: true }, [
				ComboboxInput(),
				ComboboxContent([ComboboxList(fruitItems())]),
			]),
		);
		await settle();
		expect(root.hasAttribute("data-disabled")).toBe(true);
		const input = q(root, "[data-slot=combobox-input]");
		expect(input.getAttribute("aria-disabled")).toBe("true");
		expect(q(root, "[data-value=a]").getAttribute("aria-disabled")).toBe("true");
	});
});

describe("Combobox showClear", () => {
	it("renders the clear button only while there is a value", async () => {
		const root = mount(
			Combobox([
				ComboboxInput({ showClear: true }),
				ComboboxContent([ComboboxList(fruitItems())]),
			]),
		);
		await settle();
		expect(q(root, "[data-slot=combobox-clear]")).toBeNull();

		q(root, "[data-value=a]").click();
		await settle();
		const clear = q(root, "[data-slot=combobox-clear]");
		expect(clear).not.toBeNull();

		clear.click();
		await settle();
		expect(q(root, "[data-slot=combobox-clear]")).toBeNull();
		// The chevron trigger is still there to take its place.
		expect(q(root, "[data-slot=combobox-trigger-icon]")).not.toBeNull();
	});

	it("shows the clear button for an initial value", async () => {
		const root = mount(
			Combobox({ defaultValue: "b" }, [
				ComboboxInput({ showClear: true }),
				ComboboxContent([ComboboxList(fruitItems())]),
			]),
		);
		await settle();
		expect(q(root, "[data-slot=combobox-clear]")).not.toBeNull();
	});
});

describe("Combobox selected label", () => {
	it("uses the first text part, not the whole item content", async () => {
		const root = mount(
			Combobox([
				ComboboxInput(),
				ComboboxContent([
					ComboboxList([
						ComboboxItem({ value: "us" }, [
							Object.assign(document.createElement("span"), {
								textContent: "United States",
							}),
							Object.assign(document.createElement("span"), {
								textContent: "North America",
							}),
						]),
					]),
				]),
			]),
		);
		await settle();
		q(root, "[data-value=us]").click();
		await settle();
		const input = q<HTMLInputElement>(root, "[data-slot=combobox-input]");
		expect(input.value).toBe("United States");
	});

	it("prefers an explicit item label", async () => {
		const root = mount(
			Combobox({ defaultValue: "us" }, [
				ComboboxInput(),
				ComboboxContent([
					ComboboxList([
						ComboboxItem({ value: "us", label: "USA" }, [
							Object.assign(document.createElement("span"), {
								textContent: "United States",
							}),
						]),
					]),
				]),
			]),
		);
		await settle();
		const input = q<HTMLInputElement>(root, "[data-slot=combobox-input]");
		expect(input.value).toBe("USA");
	});
});

// ── ChartTooltipContent ──────────────────────────────────────────────────────

describe("ChartTooltipContent", () => {
	const payload = [
		{ name: "revenue", dataKey: "revenue", value: 4200, color: "red" },
		{ name: "expenses", dataKey: "expenses", value: 1800, color: "blue" },
	];
	const config = {
		revenue: { label: "Revenue" },
		expenses: { label: "Expenses" },
	};

	it("renders the label, rows and dot indicators from a payload", () => {
		const el = ChartTooltipContent({ payload, label: "January", config });
		expect(el.textContent).toContain("January");
		expect(el.textContent).toContain("Revenue");
		expect(el.textContent).toContain((4200).toLocaleString());
		const indicators = el.querySelectorAll("[data-slot=chart-tooltip-indicator]");
		expect(indicators.length).toBe(2);
		expect(indicators[0].getAttribute("data-indicator")).toBe("dot");
		expect((indicators[0] as HTMLElement).style.getPropertyValue("--color-bg")).toBe(
			"red",
		);
	});

	it("honors hideLabel, hideIndicator and indicator", () => {
		const hidden = ChartTooltipContent({
			payload,
			label: "January",
			config,
			hideLabel: true,
			hideIndicator: true,
		});
		expect(hidden.textContent).not.toContain("January");
		expect(hidden.querySelector("[data-slot=chart-tooltip-indicator]")).toBeNull();

		const line = ChartTooltipContent({ payload, config, indicator: "dashed" });
		expect(
			line
				.querySelector("[data-slot=chart-tooltip-indicator]")
				?.getAttribute("data-indicator"),
		).toBe("dashed");
	});

	it("reads labels through nameKey/labelKey without leaking them as attributes", () => {
		const el = ChartTooltipContent({
			payload: [
				{
					name: "x",
					dataKey: "visitors",
					value: 10,
					payload: { browser: "chrome" },
				},
			],
			config: { chrome: { label: "Chrome" } },
			nameKey: "browser",
			labelKey: "browser",
		});
		expect(el.hasAttribute("namekey")).toBe(false);
		expect(el.hasAttribute("labelkey")).toBe(false);
		expect(el.textContent).toContain("Chrome");
	});

	it("keeps rendering plain children without a payload", () => {
		const el = ChartTooltipContent({ nameKey: "a" }, "custom");
		expect(el.textContent).toBe("custom");
		expect(el.hasAttribute("namekey")).toBe(false);
	});
});

// ── Carousel ─────────────────────────────────────────────────────────────────

/**
 * jsdom has no layout: give the scroll container a 100px viewport over three
 * 100px slides, a writable scroll position and a scrollTo that applies it.
 */
function fakeLayout(root: HTMLElement) {
	const viewport = q(root, "[data-slot=carousel-content]");
	const items = Array.from(
		root.querySelectorAll<HTMLElement>("[data-slot=carousel-item]"),
	);
	let pos = 0;
	Object.defineProperty(viewport, "scrollLeft", {
		configurable: true,
		get: () => pos,
		set: (v: number) => {
			pos = v;
		},
	});
	Object.defineProperty(viewport, "clientWidth", { value: 100 });
	Object.defineProperty(viewport, "scrollWidth", { value: items.length * 100 });
	const scrollTo = vi.fn((opts: ScrollToOptions) => {
		pos = opts.left ?? pos;
		viewport.dispatchEvent(new Event("scroll"));
	});
	(viewport as unknown as { scrollTo: unknown }).scrollTo = scrollTo;
	viewport.getBoundingClientRect = () =>
		({ left: 0, top: 0, width: 100, height: 100, right: 100, bottom: 100 }) as DOMRect;
	items.forEach((item, i) => {
		item.getBoundingClientRect = () =>
			({
				left: i * 100 - pos,
				right: i * 100 - pos + 100,
				width: 100,
				top: 0,
				bottom: 100,
				height: 100,
			}) as DOMRect;
	});
	// The state the carousel read on mount had no layout; refresh it.
	viewport.dispatchEvent(new Event("scroll"));
	return { viewport, scrollTo, setPos: (v: number) => (pos = v) };
}

function buildCarousel(opts?: { align?: "start" | "center" | "end"; loop?: boolean }) {
	return mount(
		Carousel({ opts }, [
			CarouselContent([
				CarouselItem("1"),
				CarouselItem("2"),
				CarouselItem("3"),
			]),
			CarouselPrevious(),
			CarouselNext(),
		]),
	);
}

describe("Carousel", () => {
	it("scrolls on the carousel-content element with scroll snap", async () => {
		const root = buildCarousel();
		await settle();
		const viewport = q(root, "[data-slot=carousel-content]");
		expect(viewport.style.scrollSnapType).toBe("x mandatory");
		expect(viewport.classList.contains("overflow-hidden")).toBe(false);
		expect(viewport.classList.contains("overflow-x-auto")).toBe(true);
		const inner = viewport.firstElementChild as HTMLElement;
		expect(inner.style.scrollSnapType).toBe("");
	});

	it("snaps items to opts.align", async () => {
		const root = buildCarousel({ align: "center" });
		await settle();
		const item = q(root, "[data-slot=carousel-item]");
		expect(item.style.scrollSnapAlign).toBe("center");
	});

	it("syncs prev/next disabled state from the real scroll position", async () => {
		const root = buildCarousel();
		await settle();
		const { viewport, setPos } = fakeLayout(root);
		const prev = q<HTMLButtonElement>(root, "[data-slot=carousel-previous]");
		const next = q<HTMLButtonElement>(root, "[data-slot=carousel-next]");

		viewport.dispatchEvent(new Event("scroll"));
		expect(prev.disabled).toBe(true);
		expect(next.disabled).toBe(false);

		setPos(200);
		viewport.dispatchEvent(new Event("scroll"));
		expect(prev.disabled).toBe(false);
		expect(next.disabled).toBe(true);
	});

	it("next / previous buttons and arrow keys scroll by one slide", async () => {
		const root = buildCarousel();
		await settle();
		const { scrollTo } = fakeLayout(root);
		q(root, "[data-slot=carousel-next]").click();
		expect(scrollTo).toHaveBeenLastCalledWith(
			expect.objectContaining({ left: 100 }),
		);
		root.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight" }));
		expect(scrollTo).toHaveBeenLastCalledWith(
			expect.objectContaining({ left: 200 }),
		);
		q(root, "[data-slot=carousel-previous]").click();
		expect(scrollTo).toHaveBeenLastCalledWith(
			expect.objectContaining({ left: 100 }),
		);
	});

	it("opts.loop wraps around at either end", async () => {
		const root = buildCarousel({ loop: true });
		await settle();
		const { viewport, scrollTo, setPos } = fakeLayout(root);
		const prev = q<HTMLButtonElement>(root, "[data-slot=carousel-previous]");
		const next = q<HTMLButtonElement>(root, "[data-slot=carousel-next]");
		viewport.dispatchEvent(new Event("scroll"));
		expect(prev.disabled).toBe(false);

		prev.click();
		expect(scrollTo).toHaveBeenLastCalledWith(
			expect.objectContaining({ left: 200 }),
		);
		setPos(200);
		viewport.dispatchEvent(new Event("scroll"));
		expect(next.disabled).toBe(false);
		next.click();
		expect(scrollTo).toHaveBeenLastCalledWith(
			expect.objectContaining({ left: 0 }),
		);
	});
});

// ── ContextMenu sub-menu ─────────────────────────────────────────────────────

describe("ContextMenuSubTrigger", () => {
	it("keeps the sub-menu open while the pointer moves into the sub-content", async () => {
		const root = mount(
			ContextMenu([
				ContextMenuTrigger("area"),
				ContextMenuContent([
					ContextMenuSub([
						ContextMenuSubTrigger("More"),
						ContextMenuSubContent([ContextMenuItem("Deep")]),
					]),
				]),
			]),
		);
		await settle();
		vi.useFakeTimers();
		const trigger = q(root, "[data-slot=context-menu-sub-trigger]");
		const sub = q(root, "[data-slot=context-menu-sub-content]");

		trigger.dispatchEvent(new MouseEvent("mouseenter"));
		expect(sub.getAttribute("data-state")).toBe("open");

		trigger.dispatchEvent(new MouseEvent("mouseleave"));
		expect(sub.getAttribute("data-state")).toBe("open");
		sub.dispatchEvent(new MouseEvent("mouseenter"));
		vi.advanceTimersByTime(500);
		expect(sub.getAttribute("data-state")).toBe("open");

		sub.dispatchEvent(new MouseEvent("mouseleave"));
		vi.advanceTimersByTime(150);
		expect(sub.getAttribute("data-state")).toBe("closed");
	});
});

// ── DropdownMenu sub-menu ────────────────────────────────────────────────────

describe("DropdownMenuSubContent", () => {
	it("a mousedown on a sub-menu item does not close the menu before the click", async () => {
		const onSelect = vi.fn();
		const onOpenChange = vi.fn();
		const root = mount(
			DropdownMenu({ defaultOpen: true, onOpenChange }, [
				DropdownMenuTrigger("Open"),
				DropdownMenuContent([
					DropdownMenuItem("Top"),
					DropdownMenuSub([
						DropdownMenuSubTrigger("More"),
						DropdownMenuSubContent([DropdownMenuItem({ onSelect }, "Deep")]),
					]),
				]),
			]),
		);
		await settle();
		const subTrigger = document.querySelector(
			"[data-slot=dropdown-menu-sub-trigger]",
		) as HTMLElement;
		subTrigger.dispatchEvent(new MouseEvent("mouseenter"));
		const subContent = document.querySelector(
			"[data-slot=dropdown-menu-sub-content]",
		) as HTMLElement;
		expect(subContent.style.display).toBe("");
		const deep = subContent.querySelector(
			"[data-slot=dropdown-menu-item]",
		) as HTMLElement;

		deep.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
		expect(onOpenChange).not.toHaveBeenCalled();
		expect(subContent.style.display).toBe("");

		deep.click();
		expect(onSelect).toHaveBeenCalledTimes(1);
		expect(onOpenChange).toHaveBeenLastCalledWith(false);
		expect(root.isConnected).toBe(true);
	});
});

// ── Drawer ───────────────────────────────────────────────────────────────────

describe("Drawer", () => {
	it("DrawerClose closes the drawer from anywhere inside the root", async () => {
		const root = mount(
			Drawer({ defaultOpen: true }, [
				DrawerTrigger("Open"),
				DrawerClose("Close outside"),
				DrawerContent("Body"),
			]),
		);
		await settle();
		expect(root.getAttribute("data-state")).toBe("open");
		q(root, "[data-slot=drawer-close]").click();
		expect(root.getAttribute("data-state")).toBe("closed");
	});

	it("a getter class on DrawerContent stays reactive", async () => {
		const [cls, setCls] = signal("first-class");
		const root = mount(
			Drawer({ defaultOpen: true }, [DrawerContent({ class: () => cls() }, "Body")]),
		);
		await settle();
		const content = q(root, "[data-slot=drawer-content]");
		expect(content.classList.contains("first-class")).toBe(true);
		expect(content.classList.contains("fixed")).toBe(true);
		setCls("second-class");
		expect(content.classList.contains("second-class")).toBe(true);
		expect(content.classList.contains("first-class")).toBe(false);
		expect(content.classList.contains("fixed")).toBe(true);
	});
});

// ── CommandDialog ────────────────────────────────────────────────────────────

describe("CommandDialog", () => {
	it("consumes defaultOpen instead of leaking it to the Command", async () => {
		const root = mount(
			CommandDialog({ defaultOpen: true }, [CommandInput(), CommandList([])]),
		);
		await settle();
		expect(root.getAttribute("data-state")).toBe("open");
		const command = document.querySelector("[data-slot=command]") as HTMLElement;
		expect(command).not.toBeNull();
		expect(command.hasAttribute("defaultopen")).toBe(false);
		expect(command.hasAttribute("defaultOpen")).toBe(false);
	});
});

// ── Item ─────────────────────────────────────────────────────────────────────

describe("ItemGroup", () => {
	it("gives its items the listitem role", async () => {
		const group = mount(ItemGroup([Item("One"), Item("Two")]));
		await settle();
		const items = group.querySelectorAll("[data-slot=item]");
		expect(items.length).toBe(2);
		for (const item of items) expect(item.getAttribute("role")).toBe("listitem");
	});

	it("an item added later also gets the role; a standalone item gets none", async () => {
		const group = mount(ItemGroup([]));
		const late = Item("Late");
		group.appendChild(late);
		const alone = mount(Item("Alone"));
		await settle();
		expect(late.getAttribute("role")).toBe("listitem");
		expect(alone.hasAttribute("role")).toBe(false);
	});

	it("keeps an explicit role", async () => {
		const group = mount(ItemGroup([Item({ role: "option" }, "x")]));
		await settle();
		expect(q(group, "[data-slot=item]").getAttribute("role")).toBe("option");
	});
});

// ── InputGroupAddon ──────────────────────────────────────────────────────────

describe("InputGroupAddon", () => {
	it("runs the user's click handler when the click lands on a button", () => {
		const onClick = vi.fn();
		const btn = document.createElement("button");
		const root = mount(
			InputGroup([
				document.createElement("input"),
				InputGroupAddon({ on: { click: onClick } }, [btn]),
			]),
		);
		btn.click();
		expect(onClick).toHaveBeenCalledTimes(1);
		expect(document.activeElement).not.toBe(q(root, "input"));
	});
});

// ── Badge ────────────────────────────────────────────────────────────────────

describe("BadgeVariant", () => {
	it("is exported from the component and the package entry", () => {
		const a: BadgeVariant = "secondary";
		const b: IndexBadgeVariant = a;
		expect(Badge({ variant: b }).getAttribute("data-variant")).toBe("secondary");
	});
});
