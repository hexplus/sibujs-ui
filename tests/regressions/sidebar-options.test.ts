// ============================================================================
// Sidebar options: cookie, keyboard shortcut, link mode, SidebarStatic
// ============================================================================
//
// - SidebarProvider always wrote a `sidebar_state` cookie and always installed
//   a global Ctrl/Cmd+B handler. `cookieName` renames the cookie or (`false`)
//   turns it off; `keyboardShortcut` changes the key or (`false`) installs no
//   listener. Defaults unchanged; the listeners go away on dispose.
// - SidebarMenuButton always rendered a `<button>`. With `href` it renders an
//   `<a>`, like SidebarMenuSubButton; `sidebarMenuButtonVariants` is exported.
// - `Sidebar` references the mobile Sheet even with `collapsible: "none"`, so
//   a bundler keeps it. `SidebarStatic` renders the same non-collapsible panel
//   without it.
//
// The server side is in sidebar-options.server.test.ts.

import { dispose } from "sibujs";
import * as ssr from "sibujs/ssr";
import * as testing from "sibujs/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as components from "../../src/components/sidebar";
import {
	Sidebar,
	SidebarContent,
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	SidebarProvider,
	SidebarStatic,
	SidebarTrigger,
	cn,
	sidebarMenuButtonVariants,
} from "../../src/index";

const settle = async () => {
	for (let i = 0; i < 8; i++) await Promise.resolve();
};

const mqlListeners = new Set<unknown>();
const originalMatchMedia = window.matchMedia;

const clearCookies = () => {
	for (const part of document.cookie.split(";")) {
		const name = part.split("=")[0].trim();
		// biome-ignore lint/suspicious/noDocumentCookie: test cleanup
		if (name) document.cookie = `${name}=; path=/; max-age=0`;
	}
};

beforeEach(() => {
	mqlListeners.clear();
	window.matchMedia = ((query: string) => ({
		matches: false,
		media: query,
		addEventListener: (_: string, fn: unknown) => mqlListeners.add(fn),
		removeEventListener: (_: string, fn: unknown) => mqlListeners.delete(fn),
	})) as unknown as typeof window.matchMedia;
	clearCookies();
});

afterEach(() => {
	window.matchMedia = originalMatchMedia;
	// Dispose, not just detach: a provider's window listener outlives removal.
	for (const node of [...document.body.childNodes]) dispose(node);
	document.body.replaceChildren();
	clearCookies();
	vi.restoreAllMocks();
});

const mount = <T extends Node>(node: T): T => {
	document.body.appendChild(node);
	return node;
};

const press = (key: string, mods: KeyboardEventInit = { ctrlKey: true }) =>
	window.dispatchEvent(
		new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...mods }),
	);

const state = (provider: HTMLElement) =>
	provider.getAttribute("data-sidebar-state");

describe("SidebarProvider cookie", () => {
	it("writes sidebar_state by default (unchanged)", async () => {
		const provider = mount(SidebarProvider([Sidebar("Nav"), SidebarTrigger()]));
		await settle();
		(provider.querySelector("[data-slot=sidebar-trigger]") as HTMLElement).click();
		expect(document.cookie).toContain("sidebar_state=false");
	});

	it("writes the cookie under cookieName", async () => {
		const provider = mount(
			SidebarProvider({ cookieName: "app_nav" }, [Sidebar("Nav"), SidebarTrigger()]),
		);
		await settle();
		(provider.querySelector("[data-slot=sidebar-trigger]") as HTMLElement).click();
		expect(document.cookie).toContain("app_nav=false");
		expect(document.cookie).not.toContain("sidebar_state");
	});

	it("writes no cookie with cookieName: false, and still toggles", async () => {
		const onOpenChange = vi.fn();
		const provider = mount(
			SidebarProvider({ cookieName: false, onOpenChange }, [
				Sidebar("Nav"),
				SidebarTrigger(),
			]),
		);
		await settle();
		(provider.querySelector("[data-slot=sidebar-trigger]") as HTMLElement).click();
		expect(document.cookie).toBe("");
		expect(onOpenChange).toHaveBeenCalledWith(false);
		expect(state(provider)).toBe("collapsed");
	});

	it("treats an empty cookieName like false (no nameless cookie)", async () => {
		const provider = mount(
			SidebarProvider({ cookieName: "" }, [Sidebar("Nav"), SidebarTrigger()]),
		);
		await settle();
		(provider.querySelector("[data-slot=sidebar-trigger]") as HTMLElement).click();
		expect(document.cookie).toBe("");
		expect(state(provider)).toBe("collapsed");
	});

	it("does not write the options as attributes", () => {
		const provider = SidebarProvider({ cookieName: false, keyboardShortcut: "k" });
		expect(provider.hasAttribute("cookieName")).toBe(false);
		expect(provider.hasAttribute("cookiename")).toBe(false);
		expect(provider.hasAttribute("keyboardshortcut")).toBe(false);
	});
});

describe("SidebarProvider keyboard shortcut", () => {
	it("toggles on Ctrl+B by default (unchanged)", async () => {
		const provider = mount(SidebarProvider([Sidebar("Nav")]));
		await settle();
		press("b");
		expect(state(provider)).toBe("collapsed");
		press("b", { metaKey: true });
		expect(state(provider)).toBe("expanded");
	});

	it("uses keyboardShortcut instead of b", async () => {
		const provider = mount(SidebarProvider({ keyboardShortcut: "k" }, [Sidebar("Nav")]));
		await settle();
		press("b");
		expect(state(provider)).toBe("expanded");
		press("k");
		expect(state(provider)).toBe("collapsed");
	});

	it("installs no keydown listener with keyboardShortcut: false", async () => {
		const add = vi.spyOn(window, "addEventListener");
		const provider = mount(
			SidebarProvider({ keyboardShortcut: false }, [Sidebar("Nav")]),
		);
		await settle();
		expect(add.mock.calls.filter(([type]) => type === "keydown")).toEqual([]);
		const ev = new KeyboardEvent("keydown", {
			key: "b",
			ctrlKey: true,
			cancelable: true,
		});
		window.dispatchEvent(ev);
		expect(ev.defaultPrevented).toBe(false);
		expect(state(provider)).toBe("expanded");
	});

	it("removes its window and media-query listeners on dispose", async () => {
		const add = vi.spyOn(window, "addEventListener");
		const remove = vi.spyOn(window, "removeEventListener");
		const provider = mount(SidebarProvider({ keyboardShortcut: "k" }, [Sidebar("Nav")]));
		await settle();
		const handler = add.mock.calls.find(([type]) => type === "keydown")?.[1];
		expect(handler).toBeTypeOf("function");
		expect(mqlListeners.size).toBe(1);

		dispose(provider);
		expect(remove).toHaveBeenCalledWith("keydown", handler);
		expect(mqlListeners.size).toBe(0);
		press("k");
		expect(state(provider)).toBe("expanded");
	});
});

describe("SidebarMenuButton link mode", () => {
	it("renders a <button type=button> by default, markup unchanged", () => {
		const btn = SidebarMenuButton("Home");
		expect(btn.tagName).toBe("BUTTON");
		expect(btn.outerHTML).toMatch(
			/^<button class="[^"]*" data-slot="sidebar-menu-button" data-sidebar="menu-button" data-size="default" data-active="false" type="button">Home<\/button>$/,
		);
	});

	it("renders an <a href> with the same classes and data attributes", () => {
		const link = SidebarMenuButton(
			{ href: "/settings", isActive: true, size: "lg", "aria-current": "page" },
			"Settings",
		);
		const btn = SidebarMenuButton({ isActive: true, size: "lg" }, "Settings");
		expect(link.tagName).toBe("A");
		expect(link.getAttribute("href")).toBe("/settings");
		expect(link.hasAttribute("type")).toBe(false);
		expect(link.getAttribute("data-slot")).toBe("sidebar-menu-button");
		expect(link.getAttribute("data-active")).toBe("true");
		expect(link.getAttribute("data-size")).toBe("lg");
		expect(link.getAttribute("aria-current")).toBe("page");
		expect(link.className).toBe(btn.className);
		expect(link.textContent).toBe("Settings");
	});

	it("keeps the tooltip in link mode", () => {
		const el = SidebarMenuButton({ href: "/inbox", tooltip: "Inbox" }, "Inbox");
		expect(el.querySelector("a[data-slot=sidebar-menu-button]")).not.toBeNull();
		expect(el.textContent).toContain("Inbox");
	});

	it("exports sidebarMenuButtonVariants (package entry and module)", () => {
		expect(components.sidebarMenuButtonVariants).toBe(sidebarMenuButtonVariants);
		expect(SidebarMenuButton({ variant: "outline", size: "sm" }, "x").className).toBe(
			cn(sidebarMenuButtonVariants({ variant: "outline", size: "sm" })),
		);
	});
});

describe("SidebarStatic", () => {
	it("renders what Sidebar({ collapsible: 'none' }) renders", () => {
		const a = Sidebar({ collapsible: "none", class: "border-r", id: "nav" }, [
			SidebarContent("x"),
		]);
		const b = SidebarStatic({ class: "border-r", id: "nav" }, [SidebarContent("x")]);
		expect(b.outerHTML).toBe(a.outerHTML);
	});
});

// ── Adopt hydration ──────────────────────────────────────────────────────────

type HydrateInTest = (
	html: string,
	app: () => Node,
	options: { strategy: "adopt" },
) => Promise<{ container: HTMLElement; mismatches: unknown[]; cleanup(): void }>;

const hydrateInTest = (testing as unknown as { hydrateInTest?: HydrateInTest })
	.hydrateInTest;
const supported =
	typeof ssr.renderToStringAsync === "function" &&
	typeof hydrateInTest === "function";

describe.skipIf(!supported)("adopt hydration", () => {
	const cleanups: Array<() => void> = [];
	afterEach(() => {
		for (const c of cleanups.splice(0)) c();
	});

	const cases: Record<string, () => Node> = {
		"provider without cookie or shortcut": () =>
			SidebarProvider({ cookieName: false, keyboardShortcut: false }, [
				Sidebar("Nav"),
				SidebarTrigger(),
			]),
		"menu button in link mode": () =>
			SidebarProvider([
				Sidebar([
					SidebarMenu([
						SidebarMenuItem([
							SidebarMenuButton({ href: "/a", isActive: true }, "A"),
							SidebarMenuButton({ href: "/b", tooltip: "B" }, "B"),
						]),
					]),
				]),
			]),
		SidebarStatic: () => SidebarProvider([SidebarStatic([SidebarContent("x")])]),
	};

	for (const [name, build] of Object.entries(cases)) {
		it(`${name} is taken over with no mismatch`, async () => {
			const { html } = await ssr.renderToStringAsync(build, {
				hydration: "adopt",
			});
			const report = await (hydrateInTest as HydrateInTest)(html, build, {
				strategy: "adopt",
			});
			cleanups.push(() => report.cleanup());
			expect(report.mismatches).toEqual([]);
		});
	}

	it("an adopted provider with keyboardShortcut: false ignores Ctrl+B", async () => {
		const build = () =>
			SidebarProvider({ keyboardShortcut: false }, [Sidebar("Nav")]);
		const { html } = await ssr.renderToStringAsync(build, { hydration: "adopt" });
		const report = await (hydrateInTest as HydrateInTest)(html, build, {
			strategy: "adopt",
		});
		cleanups.push(() => report.cleanup());
		await settle();
		press("b");
		const provider = report.container.querySelector(
			"[data-slot=sidebar-wrapper]",
		) as HTMLElement;
		expect(state(provider)).toBe("expanded");
	});
});
