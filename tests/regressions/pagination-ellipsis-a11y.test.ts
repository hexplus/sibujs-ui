// ============================================================================
// PaginationEllipsis label reaches screen readers (browser side and adopt hydration)
// ============================================================================
//
// PaginationEllipsis put `aria-hidden="true"` on its root span, and the
// visually hidden label ("More pages", or the `label` an app passes to
// translate it) is inside that span. `aria-hidden` removes the whole subtree
// from the accessibility tree, so the label was never announced. The root is
// no longer hidden; only the decorative icon is.
//
// The checks walk the accessibility tree the way a screen reader does: a node
// is left out when it or an ancestor has `aria-hidden="true"`, `hidden`,
// `display: none` or `visibility: hidden`. `sr-only` hides text visually only,
// so its text stays in the tree.
//
// The server side is in pagination-ellipsis-a11y.server.test.ts.

import { signal } from "sibujs";
import * as ssr from "sibujs/ssr";
import * as testing from "sibujs/testing";
import { afterEach, describe, expect, it } from "vitest";
import {
	Pagination,
	PaginationContent,
	PaginationEllipsis,
	type PaginationEllipsisProps,
	PaginationItem,
} from "../../src/index";

const settle = async () => {
	for (let i = 0; i < 8; i++) await Promise.resolve();
};

/** True when `node` is in the accessibility tree. */
function isExposed(node: Node): boolean {
	for (let el = node instanceof Element ? node : node.parentElement; el; el = el.parentElement) {
		if (el.getAttribute("aria-hidden") === "true" || el.hasAttribute("hidden")) return false;
		const style = getComputedStyle(el);
		if (style.display === "none" || style.visibility === "hidden") return false;
	}
	return true;
}

/** The text a screen reader reads inside `root`, one entry per text node. */
function exposedText(root: Element): string[] {
	const out: string[] = [];
	const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
	for (let node = walker.nextNode(); node; node = walker.nextNode()) {
		const text = node.textContent?.trim();
		if (text && isExposed(node)) out.push(text);
	}
	return out;
}

/** Exposed elements under `root` that a screen reader could announce without text (images, graphics). */
function exposedGraphics(root: Element): Element[] {
	return [...root.querySelectorAll("svg, img")].filter((el) => isExposed(el));
}

const build = (props?: PaginationEllipsisProps) =>
	Pagination([PaginationContent([PaginationItem([PaginationEllipsis(props ?? {})])])]);

const mounted: HTMLElement[] = [];
const mount = (props?: PaginationEllipsisProps) => {
	const root = build(props);
	document.body.appendChild(root);
	mounted.push(root);
	return root;
};
afterEach(() => {
	for (const root of mounted.splice(0)) root.remove();
});

const parts = (root: Element) => {
	const ellipsis = root.querySelector<HTMLElement>("[data-slot=pagination-ellipsis]");
	const label = ellipsis?.querySelector<HTMLElement>(".sr-only");
	const icon = ellipsis?.querySelector("svg");
	if (!ellipsis || !label || !icon) throw new Error("PaginationEllipsis markup changed");
	return { ellipsis, label, icon };
};

describe("PaginationEllipsis in the accessibility tree", () => {
	it("exposes the default label, once", () => {
		const root = mount();
		const { label } = parts(root);
		expect(isExposed(label)).toBe(true);
		expect(exposedText(root)).toEqual(["More pages"]);
	});

	it("exposes a custom translated label, once, and follows a getter", async () => {
		expect(exposedText(mount({ label: "Más páginas" }))).toEqual(["Más páginas"]);

		const [lang, setLang] = signal<"en" | "es">("es");
		const root = mount({ label: () => (lang() === "es" ? "Más páginas" : "More pages") });
		expect(exposedText(root)).toEqual(["Más páginas"]);
		setLang("en");
		await settle();
		expect(exposedText(root)).toEqual(["More pages"]);
	});

	it("hides the decorative icon, and nothing else is announced", () => {
		const root = mount();
		const { ellipsis, icon } = parts(root);
		expect(icon.getAttribute("aria-hidden")).toBe("true");
		expect(isExposed(icon)).toBe(false);
		expect(exposedGraphics(root)).toEqual([]);
		// No second name for the same thing: the label is the only text.
		expect(ellipsis.hasAttribute("aria-label")).toBe(false);
		expect(ellipsis.hasAttribute("role")).toBe(false);
	});

	it("has no aria-hidden ancestor above the label", () => {
		const root = mount({ label: "Más páginas" });
		const { label } = parts(root);
		for (let el: Element | null = label; el; el = el.parentElement) {
			expect(el.getAttribute("aria-hidden"), el.outerHTML.slice(0, 80)).not.toBe("true");
		}
	});

	it("keeps its look: same classes, the icon and the sr-only label", () => {
		const { ellipsis, label, icon } = parts(mount({ class: "extra" }));
		expect(ellipsis.className).toBe("flex size-9 items-center justify-center extra");
		expect(icon.getAttribute("class")).toBe("size-4");
		expect(label.className).toBe("sr-only");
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

describe.skipIf(!supported)("PaginationEllipsis after adopt hydration", () => {
	it("adopts with no mismatch and exposes the label, with the icon hidden", async () => {
		const [lang, setLang] = signal<"en" | "es">("es");
		const app = () => build({ label: () => (lang() === "es" ? "Más páginas" : "More pages") });
		const { html } = await ssr.renderToStringAsync(app, { hydration: "adopt" });
		const report = await (hydrateInTest as HydrateInTest)(html, app, { strategy: "adopt" });
		try {
			expect(report.mismatches).toEqual([]);
			await settle();
			const { icon } = parts(report.container);
			expect(exposedText(report.container)).toEqual(["Más páginas"]);
			expect(isExposed(icon)).toBe(false);
			setLang("en");
			await settle();
			expect(exposedText(report.container)).toEqual(["More pages"]);
		} finally {
			report.cleanup();
		}
	});
});
