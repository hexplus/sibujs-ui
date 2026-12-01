import { renderToString } from "sibujs/ssr";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	Carousel,
	CarouselContent,
	CarouselItem,
	CarouselNext,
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

// Review findings on the fix/review-bugs branch: a disabled Combobox still
// took typing and was enabled in synchronous server markup, chart tooltip
// labels dropped numbers and could come from a hidden series, a series named
// 0 skipped `formatter`, an item's empty `label` was ignored, and the
// carousel's buttons went stale when slides changed and stepped onto the same
// slide on rapid clicks.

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

/** A `disabled` attribute in serialized markup. */
const DISABLED_ATTR = /\sdisabled(?:=""|(?=[\s/>]))/;

const fruitItems = () => [
	ComboboxItem({ value: "a" }, "Apple"),
	ComboboxItem({ value: "b" }, "Banana"),
];

// ── Combobox ─────────────────────────────────────────────────────────────────

describe("disabled Combobox input", () => {
	it("is natively disabled and ignores input and focus events", async () => {
		const root = mount(
			Combobox({ disabled: true }, [
				ComboboxInput(),
				ComboboxContent([ComboboxList(fruitItems())]),
			]),
		);
		await settle();
		const input = q<HTMLInputElement>(root, "[data-slot=combobox-input]");
		expect(input.disabled).toBe(true);
		expect(input.hasAttribute("disabled")).toBe(true);

		input.dispatchEvent(new Event("focus"));
		input.value = "Ban";
		input.dispatchEvent(new Event("input"));
		await settle();
		expect(root.getAttribute("data-state")).toBe("closed");
		// The query did not filter the list.
		expect(q(root, "[data-value=a]").style.display).toBe("");
	});

	it("disables the chips input too", async () => {
		const root = mount(
			Combobox({ disabled: true, multiple: true }, [
				ComboboxChips([ComboboxChipsInput()]),
				ComboboxContent([ComboboxList(fruitItems())]),
			]),
		);
		await settle();
		const input = q<HTMLInputElement>(root, "[data-slot=combobox-chip-input]");
		expect(input.disabled).toBe(true);
	});

	it("is disabled in a synchronous server render, before any deferred setup", () => {
		const html = renderToString(
			Combobox({ disabled: true, multiple: true, defaultValue: ["a"] }, [
				ComboboxInput(),
				ComboboxChips([ComboboxChip({ value: "a" }, "Apple"), ComboboxChipsInput()]),
				ComboboxContent([ComboboxList(fruitItems())]),
			]),
		);
		// The attribute, not a `disabled:` class variant.
		const tag = (slot: string) =>
			html.match(new RegExp(`<[a-z]+[^>]*data-slot="${slot}"[^>]*>`))?.[0] ?? "";
		expect(tag("combobox-input")).toMatch(DISABLED_ATTR);
		expect(tag("combobox-input")).toContain('aria-disabled="true"');
		expect(tag("combobox-chip-input")).toMatch(DISABLED_ATTR);
		expect(tag("combobox-chip-remove")).toMatch(DISABLED_ATTR);
		// ComboboxInput's chevron button.
		const chevron = html.match(/<button[^>]*>(?:(?!<\/button>).)*combobox-trigger-icon/s)?.[0] ?? "";
		expect(chevron.match(/<button[^>]*>/)?.[0]).toMatch(DISABLED_ATTR);
	});

	it("does not disable the controls of an enabled Combobox", () => {
		const html = renderToString(
			Combobox([ComboboxInput(), ComboboxContent([ComboboxList(fruitItems())])]),
		);
		expect(html).not.toMatch(DISABLED_ATTR);
	});
});

describe("ComboboxItem label", () => {
	it("an explicit empty label is used, not the item's text", async () => {
		const root = mount(
			Combobox({ defaultValue: "a" }, [
				ComboboxInput(),
				ComboboxContent([
					ComboboxList([
						ComboboxItem({ value: "a", label: "" }, "Apple"),
						ComboboxItem({ value: "b" }, "Banana"),
					]),
				]),
			]),
		);
		await settle();
		const input = q<HTMLInputElement>(root, "[data-slot=combobox-input]");
		expect(input.value).toBe("");
	});

	it("without a label the item's text is used", async () => {
		const root = mount(
			Combobox({ defaultValue: "b" }, [
				ComboboxInput(),
				ComboboxContent([ComboboxList(fruitItems())]),
			]),
		);
		await settle();
		expect(q<HTMLInputElement>(root, "[data-slot=combobox-input]").value).toBe("Banana");
	});
});

// ── ChartTooltipContent ──────────────────────────────────────────────────────

describe("ChartTooltipContent label row", () => {
	const payload = [
		{ name: "revenue", dataKey: "revenue", value: 4200, color: "red" },
		{ name: "expenses", dataKey: "expenses", value: 1800, color: "blue" },
	];
	const config = {
		revenue: { label: "Revenue" },
		expenses: { label: "Expenses" },
	};
	const labelText = (el: HTMLElement) =>
		el.querySelector("[data-slot=chart-tooltip-label]")?.textContent ?? null;

	it("renders a numeric label", () => {
		expect(labelText(ChartTooltipContent({ payload, config, label: 2027 }))).toBe(
			"2027",
		);
	});

	it("renders a label of 0", () => {
		expect(labelText(ChartTooltipContent({ payload, config, label: 0 }))).toBe("0");
	});

	it("names the row after the first visible series, not a hidden one", () => {
		const el = ChartTooltipContent({
			payload: [{ ...payload[0], type: "none" }, payload[1]],
			config,
		});
		expect(labelText(el)).toBe("Expenses");
	});

	it("renders no label row when every series is hidden", () => {
		const el = ChartTooltipContent({
			payload: payload.map((p) => ({ ...p, type: "none" })),
			config,
		});
		expect(labelText(el)).toBeNull();
	});
});

describe("ChartTooltipContent formatter", () => {
	for (const name of [0, ""]) {
		it(`runs for a series named ${JSON.stringify(name)}`, () => {
			const el = ChartTooltipContent({
				payload: [{ name, dataKey: "v", value: 5 }],
				formatter: (value, n) => `custom:${String(n)}=${String(value)}`,
			});
			expect(el.textContent).toContain(`custom:${name}=5`);
		});
	}

	it("shows a series named 0 and reads its config under \"0\"", () => {
		const el = ChartTooltipContent({
			payload: [{ name: 0, value: 5 }],
			config: { "0": { label: "First" } },
			hideLabel: true,
		});
		expect(el.textContent).toContain("First");
		const bare = ChartTooltipContent({ payload: [{ name: 0, value: 5 }], hideLabel: true });
		expect(bare.querySelector(".text-muted-foreground")?.textContent).toBe("0");
	});
});

// ── Carousel ─────────────────────────────────────────────────────────────────

/**
 * jsdom has no layout: a 100px viewport over 100px slides, the slide count
 * read live so adding a slide widens the scroll range.
 */
function fakeLayout(root: HTMLElement, opts: { applyScroll: boolean }) {
	const viewport = q(root, "[data-slot=carousel-content]");
	const items = () =>
		Array.from(root.querySelectorAll<HTMLElement>("[data-slot=carousel-item]"));
	let pos = 0;
	Object.defineProperty(viewport, "scrollLeft", {
		configurable: true,
		get: () => pos,
		set: (v: number) => {
			pos = v;
		},
	});
	Object.defineProperty(viewport, "clientWidth", { value: 100 });
	Object.defineProperty(viewport, "scrollWidth", {
		get: () => items().length * 100,
	});
	// A smooth scroll that has not moved yet, unless asked to apply at once.
	const scrollTo = vi.fn((o: ScrollToOptions) => {
		if (!opts.applyScroll) return;
		pos = o.left ?? pos;
		viewport.dispatchEvent(new Event("scroll"));
	});
	(viewport as unknown as { scrollTo: unknown }).scrollTo = scrollTo;
	viewport.getBoundingClientRect = () =>
		({ left: 0, top: 0, width: 100, height: 100, right: 100, bottom: 100 }) as DOMRect;
	const layoutItems = () =>
		items().forEach((item, i) => {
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
	layoutItems();
	viewport.dispatchEvent(new Event("scroll"));
	return {
		viewport,
		scrollTo,
		layoutItems,
		setPos: (v: number) => {
			pos = v;
		},
	};
}

describe("Carousel", () => {
	it("re-enables next when slides are added to a carousel with no overflow", async () => {
		const root = mount(
			Carousel([CarouselContent([CarouselItem("1")]), CarouselNext()]),
		);
		await settle();
		const { layoutItems } = fakeLayout(root, { applyScroll: true });
		const next = q<HTMLButtonElement>(root, "[data-slot=carousel-next]");
		expect(next.disabled).toBe(true);

		const track = q(root, "[data-slot=carousel-content]").firstElementChild as HTMLElement;
		track.appendChild(CarouselItem("2"));
		layoutItems();
		// MutationObserver callbacks run as microtasks.
		await settle();
		expect(next.disabled).toBe(false);
	});

	it("rapid next clicks advance one slide each before the scroll moves", async () => {
		const root = mount(
			Carousel([
				CarouselContent([CarouselItem("1"), CarouselItem("2"), CarouselItem("3")]),
				CarouselNext(),
			]),
		);
		await settle();
		const { scrollTo } = fakeLayout(root, { applyScroll: false });
		const next = q(root, "[data-slot=carousel-next]");
		next.click();
		next.click();
		expect(scrollTo.mock.calls.map(([o]) => o.left)).toEqual([100, 200]);
	});

	it("steps from the real position again once the scroll comes to rest", async () => {
		const root = mount(
			Carousel([
				CarouselContent([CarouselItem("1"), CarouselItem("2"), CarouselItem("3")]),
				CarouselNext(),
			]),
		);
		await settle();
		const { viewport, scrollTo, setPos } = fakeLayout(root, { applyScroll: false });
		const next = q(root, "[data-slot=carousel-next]");
		next.click();
		// The user interrupted the smooth scroll: it stopped at 0.
		viewport.dispatchEvent(new Event("scrollend"));
		setPos(0);
		next.click();
		expect(scrollTo.mock.calls.map(([o]) => o.left)).toEqual([100, 100]);
	});
});
