// ============================================================================
// SidebarMenuButton / SidebarMenuSubButton: an empty href is still a link
// ============================================================================
//
// Both chose between `<a>` and `<button>` with a truthiness test on `href`,
// so `SidebarMenuButton({ href: "" }, "Current page")` rendered a button: no
// link role, no navigation, no "open in new tab". `""` is a valid relative URL
// (the current page). Link mode is now `href != null`, used for the tag, the
// `href` attribute and the button-only `type` alike.
//
// The server side is in sidebar-link-mode.server.test.ts.

import * as ssr from "sibujs/ssr";
import * as testing from "sibujs/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SidebarMenuButton, SidebarMenuSubButton } from "../../src/index";

type Build = (props: Record<string, unknown>, label: string) => HTMLElement;

const components: Array<[string, Build, string]> = [
	["SidebarMenuButton", (p, l) => SidebarMenuButton(p, l), "sidebar-menu-button"],
	["SidebarMenuSubButton", (p, l) => SidebarMenuSubButton(p, l), "sidebar-menu-sub-button"],
];

const links: Array<[string, string]> = [
	["an empty href", ""],
	["a path", "/dashboard"],
	["a fragment", "#"],
	["an absolute URL", "https://example.com/docs"],
];

const mounted: HTMLElement[] = [];
const mount = (el: HTMLElement) => {
	document.body.appendChild(el);
	mounted.push(el);
	return el;
};
afterEach(() => {
	for (const el of mounted.splice(0)) el.remove();
});

for (const [name, build, slot] of components) {
	describe(`${name} link mode`, () => {
		for (const [what, href] of links) {
			it(`${what} renders an <a> with that exact href and no type`, () => {
				const el = mount(build({ href }, "Current page"));
				expect(el.localName).toBe("a");
				expect(el.hasAttribute("href")).toBe(true);
				expect(el.getAttribute("href")).toBe(href);
				expect(el.hasAttribute("type")).toBe(false);
				expect(el.getAttribute("data-slot")).toBe(slot);
				// A link role needs the href attribute, not just the tag.
				expect(el.matches("a[href]")).toBe(true);
				expect(el.textContent).toBe("Current page");
			});
		}

		it("an omitted href renders a <button type=button> with no href", () => {
			const el = mount(build({}, "Action"));
			expect(el.localName).toBe("button");
			expect(el.getAttribute("type")).toBe("button");
			expect(el.hasAttribute("href")).toBe(false);
		});

		it("href: undefined and href: null render a button too", () => {
			for (const href of [undefined, null]) {
				const el = mount(build({ href }, "Action"));
				expect(el.localName, String(href)).toBe("button");
				expect(el.getAttribute("type")).toBe("button");
				expect(el.hasAttribute("href")).toBe(false);
			}
		});

		it("the link and the button share their classes and data attributes", () => {
			const link = mount(build({ href: "", isActive: true }, "x"));
			const button = mount(build({ isActive: true }, "x"));
			expect(link.className).toBe(button.className);
			expect(link.getAttribute("data-active")).toBe("true");
			expect(link.getAttribute("data-size")).toBe(button.getAttribute("data-size"));
		});

		it("keeps listeners and ARIA props in both modes", () => {
			for (const href of ["", undefined]) {
				const click = vi.fn();
				const el = mount(build({ href, on: { click }, "aria-current": "page" }, "x"));
				el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
				expect(click, String(href)).toHaveBeenCalledTimes(1);
				expect(el.getAttribute("aria-current")).toBe("page");
			}
		});

		it("button mode still honours disabled", () => {
			const el = mount(build({ disabled: true }, "x"));
			expect(el.localName).toBe("button");
			expect((el as HTMLButtonElement).disabled).toBe(true);
		});
	});
}

describe("SidebarMenuButton link mode with a tooltip", () => {
	it("an empty href is still the <a> inside the tooltip trigger", () => {
		const root = mount(SidebarMenuButton({ href: "", tooltip: "Home" }, "Home"));
		const link = root.querySelector("[data-slot=sidebar-menu-button]");
		expect(link?.localName).toBe("a");
		expect(link?.getAttribute("href")).toBe("");
		expect(link?.hasAttribute("type")).toBe(false);
	});
});

// ── Adopt hydration ──────────────────────────────────────────────────────────

type HydrateInTest = (
	html: string,
	app: () => Node,
	options: { strategy: "adopt" },
) => Promise<{ container: HTMLElement; mismatches: unknown[]; cleanup(): void }>;

const hydrateInTest = (testing as unknown as { hydrateInTest?: HydrateInTest }).hydrateInTest;
const supported = typeof ssr.renderToStringAsync === "function" && typeof hydrateInTest === "function";

describe.skipIf(!supported)("link mode after adopt hydration", () => {
	for (const [name, build, slot] of components) {
		for (const href of ["", "/dashboard"]) {
			it(`${name} with href=${JSON.stringify(href)} is taken over as a link with that href`, async () => {
				const app = () => build({ href }, "Current page");
				const { html } = await ssr.renderToStringAsync(app, { hydration: "adopt" });
				const report = await (hydrateInTest as HydrateInTest)(html, app, { strategy: "adopt" });
				try {
					expect(report.mismatches).toEqual([]);
					const el = report.container.querySelector(`[data-slot=${slot}]`);
					expect(el?.localName).toBe("a");
					expect(el?.getAttribute("href")).toBe(href);
					expect(el?.hasAttribute("type")).toBe(false);
				} finally {
					report.cleanup();
				}
			});
		}
	}
});
