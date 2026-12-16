// ============================================================================
// Title heading levels and getter icon classes (browser side, adopt hydration)
// ============================================================================
//
// - CardTitle and EmptyTitle render a `<div>`. `level: 1..6` renders `<h1>` to
//   `<h6>` instead, with the same classes and attributes; without it the
//   element is still a `<div>`.
// - `IconProps.class` was typed `string`, although the icons have bound a
//   getter class reactively since 1.11.1. The type now accepts a getter (and
//   `aria-label` too), so `ChevronIcon({ class: () => … })` type-checks
//   (`npm run typecheck:tests` covers this file). Spinner's `class` accepts a
//   getter as well.
//
// The server side is in heading-level-icon-class.server.test.ts.

import { div, signal } from "sibujs";
import * as ssr from "sibujs/ssr";
import * as testing from "sibujs/testing";
import { afterEach, describe, expect, it } from "vitest";
import {
	CardTitle,
	ChevronDownIcon,
	EmptyTitle,
	type HeadingLevel,
	type IconProps,
	Spinner,
} from "../../src/index";

const settle = async () => {
	for (let i = 0; i < 8; i++) await Promise.resolve();
};

describe("CardTitle / EmptyTitle level", () => {
	for (const [name, Title] of [
		["CardTitle", CardTitle],
		["EmptyTitle", EmptyTitle],
	] as const) {
		it(`${name} stays a <div> without level`, () => {
			expect(Title("Profile").tagName).toBe("DIV");
		});

		it(`${name} renders <h1>..<h6> with level, same classes and attributes`, () => {
			const plain = Title({ class: "text-xl", id: "t" }, "Profile");
			for (const level of [1, 2, 3, 4, 5, 6] as HeadingLevel[]) {
				const el = Title({ level, class: "text-xl", id: "t" }, "Profile");
				expect(el.tagName).toBe(`H${level}`);
				expect(el.className).toBe(plain.className);
				expect(el.getAttribute("data-slot")).toBe(plain.getAttribute("data-slot"));
				expect(el.id).toBe("t");
				expect(el.textContent).toBe("Profile");
				expect(el.hasAttribute("level")).toBe(false);
			}
		});

		it(`${name} keeps a getter class reactive in heading mode`, async () => {
			const [big, setBig] = signal(false);
			const el = Title(
				{ level: 2, class: () => (big() ? "text-3xl" : "text-sm") },
				"x",
			);
			expect(el.className).toContain("text-sm");
			setBig(true);
			await settle();
			expect(el.className).toContain("text-3xl");
		});
	}
});

describe("getter icon class", () => {
	it("an icon takes a getter class and aria-label (typed) and follows them", async () => {
		const [open, setOpen] = signal(false);
		const [lang, setLang] = signal("en");
		const props: IconProps = {
			class: () => (open() ? "rotate-180" : "rotate-0"),
			"aria-label": () => (lang() === "es" ? "Abrir" : "Open"),
		};
		const svg = ChevronDownIcon(props);
		expect(svg.getAttribute("class")).toBe("rotate-0");
		expect(svg.getAttribute("aria-label")).toBe("Open");
		setOpen(true);
		setLang("es");
		await settle();
		expect(svg.getAttribute("class")).toBe("rotate-180");
		expect(svg.getAttribute("aria-label")).toBe("Abrir");
	});

	it("Spinner takes a getter class", async () => {
		const [big, setBig] = signal(false);
		const svg = Spinner({ class: () => (big() ? "size-8" : "size-6") });
		expect(svg.getAttribute("class")).toContain("size-6");
		expect(svg.getAttribute("class")).toContain("animate-spin");
		setBig(true);
		await settle();
		expect(svg.getAttribute("class")).toContain("size-8");
		expect(svg.getAttribute("class")).not.toContain("size-6");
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

	it("heading titles and a getter icon class are taken over with no mismatch", async () => {
		const [open, setOpen] = signal(false);
		const build = () =>
			div([
				CardTitle({ level: 2 }, "Card"),
				EmptyTitle({ level: 3 }, "Empty"),
				ChevronDownIcon({ class: () => (open() ? "rotate-180" : "rotate-0") }),
			]);
		const { html } = await ssr.renderToStringAsync(build, { hydration: "adopt" });
		expect(html).toContain("<h2");
		expect(html).toContain("<h3");
		expect(html).toContain('class="rotate-0"');
		const report = await (hydrateInTest as HydrateInTest)(html, build, {
			strategy: "adopt",
		});
		cleanups.push(() => report.cleanup());
		expect(report.mismatches).toEqual([]);
		setOpen(true);
		await settle();
		expect(report.container.querySelector("svg")?.getAttribute("class")).toBe(
			"rotate-180",
		);
	});
});
