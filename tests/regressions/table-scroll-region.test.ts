// ============================================================================
// Table: its scroll box is reachable with the keyboard while it scrolls
// ============================================================================
//
// `Table` wraps the <table> in a box with `overflow-x-auto` that had no
// `tabindex`, role or name, so a table wider than the page could not be scrolled
// without a pointer (axe: scrollable-region-focusable). jsdom has no layout, so
// the sizes are stubbed here; tests-browser/table-alert-chart.spec.ts tabs to a
// real one.

import { dispose, signal } from "sibujs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Table, TableBody, TableCaption, TableCell, TableRow } from "../../src/index";

type Observer = { report: () => void; disconnect: ReturnType<typeof vi.fn>; observe: ReturnType<typeof vi.fn> };
let observers: Observer[] = [];

beforeEach(() => {
	observers = [];
	vi.stubGlobal(
		"ResizeObserver",
		class {
			observe = vi.fn();
			disconnect = vi.fn();
			report: () => void;
			constructor(callback: () => void) {
				this.report = callback;
				observers.push(this as unknown as Observer);
			}
		},
	);
});

afterEach(() => {
	vi.unstubAllGlobals();
	document.body.replaceChildren();
});

/** Lay the box out as `box` pixels wide, with content `content` pixels wide. */
function layout(el: HTMLElement, content: number, box: number): void {
	Object.defineProperty(el, "scrollWidth", { configurable: true, value: content });
	Object.defineProperty(el, "clientWidth", { configurable: true, value: box });
	el.style.overflowX ||= "auto";
	observers[observers.length - 1].report();
}

const attrs = (el: HTMLElement) =>
	Object.fromEntries(
		["tabindex", "role", "aria-label", "aria-labelledby"]
			.filter((name) => el.hasAttribute(name))
			.map((name) => [name, el.getAttribute(name)]),
	);

const body = () => TableBody([TableRow([TableCell("x")])]);

function mounted(el: HTMLElement): HTMLElement {
	document.body.append(el);
	return el;
}

describe("Table scroll box", () => {
	it("is a tab stop only while its content does not fit", () => {
		const el = mounted(Table([body()]));
		expect(attrs(el)).toEqual({});
		layout(el, 390, 390);
		expect(attrs(el)).toEqual({});
		// Rounded widths can differ by one pixel with nothing to scroll.
		layout(el, 391, 390);
		expect(attrs(el)).toEqual({});
		// Without a name it gets no role: a region needs one.
		layout(el, 900, 390);
		expect(attrs(el)).toEqual({ tabindex: "0" });
		layout(el, 390, 390);
		expect(attrs(el)).toEqual({});
	});

	it("is a region named as the table, following a getter", () => {
		const [label, setLabel] = signal("Orders");
		const el = mounted(Table({ "aria-label": () => label() }, [body()]));
		expect(attrs(el)).toEqual({});
		layout(el, 900, 390);
		expect(attrs(el)).toEqual({ tabindex: "0", role: "region", "aria-label": "Orders" });
		setLabel("Pedidos");
		expect(el.getAttribute("aria-label")).toBe("Pedidos");
		expect(el.querySelector("table")?.getAttribute("aria-label")).toBe("Pedidos");
		setLabel("");
		expect(attrs(el)).toEqual({ tabindex: "0" });
	});

	it("takes its name from aria-labelledby, or from the caption", () => {
		const labelled = mounted(Table({ "aria-labelledby": "heading" }, [TableCaption("C"), body()]));
		layout(labelled, 900, 390);
		expect(attrs(labelled)).toEqual({ tabindex: "0", role: "region", "aria-labelledby": "heading" });

		const captioned = mounted(Table([TableCaption("Orders"), body()]));
		expect(captioned.querySelector("caption")?.id).toBe("");
		layout(captioned, 900, 390);
		const id = captioned.querySelector("caption")?.id;
		expect(id).toBeTruthy();
		expect(attrs(captioned)).toEqual({ tabindex: "0", role: "region", "aria-labelledby": id });

		const own = mounted(Table([TableCaption({ id: "mine" }, "Orders"), body()]));
		layout(own, 900, 390);
		expect(own.getAttribute("aria-labelledby")).toBe("mine");
	});

	it("is not a tab stop when the app moved the scrolling to a wrapper", () => {
		const el = mounted(Table([body()]));
		el.style.overflowX = "visible";
		layout(el, 900, 390);
		expect(attrs(el)).toEqual({});
	});

	it("releases the observer and the name getter with the table", () => {
		const [label, setLabel] = signal("Orders");
		const el = mounted(Table({ "aria-label": () => label() }, [body()]));
		layout(el, 900, 390);
		expect(observers[0].observe.mock.calls.map(([target]) => target)).toEqual([el, el.querySelector("table")]);
		dispose(el);
		expect(observers[0].disconnect).toHaveBeenCalledTimes(1);
		setLabel("Pedidos");
		expect(el.getAttribute("aria-label")).toBe("Orders");
	});
});
