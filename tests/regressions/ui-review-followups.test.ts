// ============================================================================
// Review follow-ups for the downstream feedback fixes
// ============================================================================
//
// - Spinner dropped every prop except `class` and `label`: `id`, `data-*`,
//   `aria-*` and listeners never reached the `<svg>`, and an explicit
//   `"aria-label"` lost to the default `"Loading"`.
// - PaginationLink and the Calendar root joined a getter `class` with `cn`,
//   which drops functions: the caller's reactive classes were lost.
// - An open Calendar month list kept the old names when `monthLabels` changed.
// - Sidebar passed its mobile title and description as a lone string, which
//   development builds flag as a possible class list.

import { signal } from "sibujs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	Calendar,
	PaginationLink,
	Sidebar,
	SidebarProvider,
	Spinner,
} from "../../src/index";

const settle = async () => {
	for (let i = 0; i < 8; i++) await Promise.resolve();
};

const originalMatchMedia = window.matchMedia;
if (!Element.prototype.scrollIntoView)
	Element.prototype.scrollIntoView = () => {};
beforeEach(() => {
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
	vi.restoreAllMocks();
});

const mount = <T extends Node>(node: T): T => {
	document.body.appendChild(node);
	return node;
};

describe("Spinner forwards its props", () => {
	it("applies id, data-* and listeners to the svg", () => {
		const onClick = vi.fn();
		const el = Spinner({ id: "busy", "data-test": "x", on: { click: onClick } });
		expect(el.getAttribute("id")).toBe("busy");
		expect(el.getAttribute("data-test")).toBe("x");
		el.dispatchEvent(new MouseEvent("click"));
		expect(onClick).toHaveBeenCalledOnce();
	});

	it("an explicit aria-label wins over label; role stays status", () => {
		const el = Spinner({ "aria-label": "Saving", label: "Loading" });
		expect(el.getAttribute("aria-label")).toBe("Saving");
		expect(el.getAttribute("role")).toBe("status");
	});

	it("keeps the defaults (unchanged)", () => {
		const el = Spinner();
		expect(el.getAttribute("aria-label")).toBe("Loading");
		expect(el.getAttribute("role")).toBe("status");
		expect(el.getAttribute("class")).toContain("animate-spin");
	});

	it("sets ref.current to the svg", () => {
		const ref: { current: Element | null } = { current: null };
		const el = Spinner({ ref });
		expect(ref.current).toBe(el);
	});
});

describe("getter class on PaginationLink and Calendar", () => {
	it("PaginationLink follows a getter class", async () => {
		const [active, setActive] = signal(false);
		const link = mount(
			PaginationLink({ href: "#", class: () => (active() ? "is-on" : "is-off") }, "1"),
		);
		expect(link.className).toContain("is-off");
		setActive(true);
		await settle();
		expect(link.className).toContain("is-on");
		expect(link.className).not.toContain("is-off");
	});

	it("Calendar follows a getter class", async () => {
		const [wide, setWide] = signal(false);
		const cal = mount(
			Calendar({ class: () => (wide() ? "cal-wide" : "cal-narrow") }),
		);
		expect(cal.className).toContain("cal-narrow");
		setWide(true);
		await settle();
		expect(cal.className).toContain("cal-wide");
	});
});

describe("Calendar month list", () => {
	it("an open list shows translated names when monthLabels changes", async () => {
		const en = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
		const es = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
		const [lang, setLang] = signal<"en" | "es">("en");
		const cal = mount(
			Calendar({
				defaultMonth: new Date(2026, 0, 1),
				captionLayout: "dropdown",
				monthLabels: () => (lang() === "es" ? es : en),
			}),
		);
		const trigger = cal.querySelector(
			"[data-slot=calendar-dropdowns] button",
		) as HTMLElement;
		trigger.click();
		const list = () =>
			cal.querySelector("[data-slot=calendar-dropdowns] .absolute") as HTMLElement;
		expect(list().firstElementChild?.textContent).toBe("Jan");
		setLang("es");
		await settle();
		expect(trigger.textContent).toBe("ene");
		expect(list().style.display).toBe("");
		expect(list().firstElementChild?.textContent).toBe("ene");
	});
});

describe("Sidebar mobile labels", () => {
	it("passes the mobile title as a child, with no class-list warning", async () => {
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
		const provider = mount(
			SidebarProvider([Sidebar({ mobileTitle: "Navigation menu" }, "Nav")]),
		);
		await settle();
		expect(provider.ownerDocument.body.textContent).toContain("Navigation menu");
		expect(
			warn.mock.calls.some((c) => String(c[0]).includes("Navigation menu")),
		).toBe(false);
	});
});
