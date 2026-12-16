// PR #30 review: `PaginationPrevious` / `PaginationNext` took a translatable
// visible `label`, but their accessible name stayed the hardcoded English
// `aria-label` ("Go to previous page"). A link showing "Anterior" was announced
// in English, and a speech user saying "Anterior" could not activate it
// (WCAG 2.5.3 Label in Name).
//
// The name is now, in order: an explicit `"aria-label"`, then the caller's
// `label` (following a getter), then the English default. An empty label falls
// back to the default so the link is never unnamed. `aria-labelledby`, when
// given, still names the link (it outranks `aria-label` in browsers).
//
// Names are read with `accessibleName` (tests/helpers/a11y.ts), which follows
// the browser's order: aria-labelledby, aria-label, content, title.
import { signal } from "sibujs";
import * as ssr from "sibujs/ssr";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	Pagination,
	PaginationContent,
	PaginationItem,
	PaginationNext,
	PaginationPrevious,
} from "../../src/index";
import { accessibleName, isTabbable, labelInName } from "../helpers/a11y";

const settle = async () => {
	for (let i = 0; i < 8; i++) await Promise.resolve();
};

const [lang, setLang] = signal<"en" | "es">("es");
const t = (en: string, es: string) => () => (lang() === "es" ? es : en);

beforeEach(() => setLang("es"));
afterEach(() => document.body.replaceChildren());

const mount = <T extends Node>(node: T): T => {
	document.body.appendChild(node);
	return node;
};

/** The text shown next to the arrow. */
const visible = (link: Element) =>
	link.querySelector("span")?.textContent ?? "";

type Build = typeof PaginationPrevious;
const sides: Array<{
	name: string;
	build: Build;
	english: { text: string; name: string };
	es: { text: string; name: string };
}> = [
	{
		name: "PaginationPrevious",
		build: PaginationPrevious,
		english: { text: "Previous", name: "Go to previous page" },
		es: { text: "Anterior", name: "Ir a la página anterior" },
	},
	{
		name: "PaginationNext",
		build: PaginationNext,
		english: { text: "Next", name: "Go to next page" },
		es: { text: "Siguiente", name: "Ir a la página siguiente" },
	},
];

for (const side of sides) {
	describe(`${side.name} accessible name`, () => {
		it("keeps the English text and name by default", () => {
			const link = mount(side.build({ href: "#" }));
			expect(visible(link)).toBe(side.english.text);
			expect(accessibleName(link)).toBe(side.english.name);
			expect(labelInName(visible(link), accessibleName(link))).toBe(true);
		});

		it("a custom label is also the name (Label in Name)", () => {
			const link = mount(side.build({ href: "#", label: side.es.text }));
			expect(visible(link)).toBe(side.es.text);
			expect(accessibleName(link)).toBe(side.es.text);
			expect(labelInName(visible(link), accessibleName(link))).toBe(true);
		});

		it("a translated getter label names the link and follows it", async () => {
			const link = mount(
				side.build({ href: "#", label: t(side.english.text, side.es.text) }),
			);
			expect(accessibleName(link)).toBe(side.es.text);
			setLang("en");
			await settle();
			expect(visible(link)).toBe(side.english.text);
			expect(accessibleName(link)).toBe(side.english.text);
			setLang("es");
			await settle();
			expect(accessibleName(link)).toBe(side.es.text);
		});

		it("an explicit aria-label wins over the label", () => {
			const link = mount(
				side.build({ href: "#", label: side.es.text, "aria-label": side.es.name }),
			);
			expect(visible(link)).toBe(side.es.text);
			expect(accessibleName(link)).toBe(side.es.name);
		});

		it("a reactive label does not overwrite an explicit aria-label", async () => {
			const link = mount(
				side.build({
					href: "#",
					label: t(side.english.text, side.es.text),
					"aria-label": side.es.name,
				}),
			);
			setLang("en");
			await settle();
			expect(visible(link)).toBe(side.english.text);
			expect(accessibleName(link)).toBe(side.es.name);
		});

		it("an explicit getter aria-label follows its own getter", async () => {
			const link = mount(
				side.build({
					href: "#",
					label: t(side.english.text, side.es.text),
					"aria-label": t(side.english.name, side.es.name),
				}),
			);
			expect(accessibleName(link)).toBe(side.es.name);
			setLang("en");
			await settle();
			expect(accessibleName(link)).toBe(side.english.name);
		});

		it("an empty label never leaves the link unnamed", async () => {
			const fixed = mount(side.build({ href: "#", label: "" }));
			expect(accessibleName(fixed)).toBe(side.english.name);

			const [text, setText] = signal("");
			const live = mount(side.build({ href: "#", label: text }));
			expect(accessibleName(live)).toBe(side.english.name);
			setText(side.es.text);
			await settle();
			expect(accessibleName(live)).toBe(side.es.text);
			setText("");
			await settle();
			expect(accessibleName(live)).toBe(side.english.name);
		});

		it("aria-labelledby still names the link", () => {
			const caption = mount(document.createElement("span"));
			caption.id = `${side.name}-caption`;
			caption.textContent = "Página previa";
			const link = mount(
				side.build({
					href: "#",
					label: side.es.text,
					"aria-labelledby": caption.id,
				}),
			);
			expect(accessibleName(link)).toBe("Página previa");
		});

		it("custom children keep the English name, and the label is ignored", () => {
			const link = mount(side.build({ href: "#", label: side.es.text }, ["«"]));
			expect(link.textContent).toBe("«");
			expect(accessibleName(link)).toBe(side.english.name);
		});

		it("several instances stay independent", async () => {
			const [other, setOther] = signal("Otra");
			const a = mount(side.build({ href: "#a", label: t(side.english.text, side.es.text) }));
			const b = mount(side.build({ href: "#b", label: other }));
			const c = mount(side.build({ href: "#c" }));
			setLang("en");
			setOther("Otra más");
			await settle();
			expect([a, b, c].map(accessibleName)).toEqual([
				side.english.text,
				"Otra más",
				side.english.name,
			]);
		});

		it("link behaviour is unchanged and focus survives a translation update", async () => {
			const onClick = vi.fn((ev: Event) => ev.preventDefault());
			const link = mount(
				side.build({
					href: "#page",
					label: t(side.english.text, side.es.text),
					on: { click: onClick },
				}),
			) as HTMLAnchorElement;
			expect(link.localName).toBe("a");
			expect(link.getAttribute("href")).toBe("#page");
			expect(isTabbable(link)).toBe(true);
			link.focus();
			expect(document.activeElement).toBe(link);

			setLang("en");
			await settle();

			expect(document.activeElement).toBe(link);
			expect(accessibleName(link)).toBe(side.english.text);
			(document.activeElement as HTMLElement).click();
			expect(onClick).toHaveBeenCalledTimes(1);
		});
	});
}

it("inside a Pagination, each link has its own translated name", async () => {
	const nav = mount(
		Pagination({ "aria-label": t("pagination", "paginación") }, [
			PaginationContent([
				PaginationItem([PaginationPrevious({ href: "#", label: t("Previous", "Anterior") })]),
				PaginationItem([PaginationNext({ href: "#", label: t("Next", "Siguiente") })]),
			]),
		]),
	);
	const links = () => Array.from(nav.querySelectorAll("a")).map(accessibleName);
	expect(accessibleName(nav)).toBe("paginación");
	expect(links()).toEqual(["Anterior", "Siguiente"]);
	setLang("en");
	await settle();
	expect(links()).toEqual(["Previous", "Next"]);
});

describe.skipIf(typeof ssr.renderToStringAsync !== "function")(
	"the browser DOM and the server markup agree",
	() => {
		const read = (link: Element) => ({
			"aria-label": link.getAttribute("aria-label"),
			text: visible(link),
			name: accessibleName(link),
		});
		const serverRead = async (build: () => Element) => {
			const { html } = await ssr.renderToStringAsync(build, { marker: "none" });
			const host = mount(document.createElement("div"));
			host.innerHTML = html;
			return read(host.querySelector("a") as Element);
		};
		const cases: Array<[string, () => Element]> = [
			["Previous default", () => PaginationPrevious({ href: "#" })],
			["Previous label", () => PaginationPrevious({ href: "#", label: "Anterior" })],
			["Previous getter", () => PaginationPrevious({ href: "#", label: t("Previous", "Anterior") })],
			["Previous label + aria-label", () => PaginationPrevious({ href: "#", label: "Anterior", "aria-label": "Ir a la página anterior" })],
			["Previous empty label", () => PaginationPrevious({ href: "#", label: "" })],
			["Next default", () => PaginationNext({ href: "#" })],
			["Next getter", () => PaginationNext({ href: "#", label: t("Next", "Siguiente") })],
			["Next label + aria-label", () => PaginationNext({ href: "#", label: "Siguiente", "aria-label": "Ir a la página siguiente" })],
		];
		for (const [name, build] of cases) {
			it(name, async () => {
				expect(await serverRead(build)).toEqual(read(mount(build())));
			});
		}
	},
);
