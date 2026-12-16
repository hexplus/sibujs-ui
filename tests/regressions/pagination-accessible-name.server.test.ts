// @vitest-environment node
// ============================================================================
// PaginationPrevious / PaginationNext names on the server DOM
// ============================================================================
//
// The same precedence as the browser test (pagination-accessible-name.test.ts):
// an explicit `aria-label`, then the caller's `label`, then the English
// default. The expected markup is listed here, not computed, so a drift on
// either side shows up.

import * as ssr from "sibujs/ssr";
import { describe, expect, it } from "vitest";
import { PaginationNext, PaginationPrevious } from "../../src/index";

const hasServerDom = typeof ssr.renderToStringAsync === "function";

async function linkLabel(build: () => Node): Promise<string | null> {
	const { html } = await ssr.renderToStringAsync(build, { marker: "none" });
	const tag = /^<a[^>]*>/.exec(html)?.[0] ?? "";
	return /\saria-label="([^"]*)"/.exec(tag)?.[1] ?? null;
}

describe.skipIf(!hasServerDom)("pagination link names on the server DOM", () => {
	const cases: Array<[string, () => Node, string]> = [
		["Previous default", () => PaginationPrevious({ href: "#" }), "Go to previous page"],
		["Previous label", () => PaginationPrevious({ href: "#", label: "Anterior" }), "Anterior"],
		["Previous getter", () => PaginationPrevious({ href: "#", label: () => "Anterior" }), "Anterior"],
		[
			"Previous label + aria-label",
			() => PaginationPrevious({ href: "#", label: "Anterior", "aria-label": "Ir a la página anterior" }),
			"Ir a la página anterior",
		],
		["Previous empty label", () => PaginationPrevious({ href: "#", label: "" }), "Go to previous page"],
		["Previous children", () => PaginationPrevious({ href: "#", label: "Anterior" }, ["«"]), "Go to previous page"],
		["Next default", () => PaginationNext({ href: "#" }), "Go to next page"],
		["Next label", () => PaginationNext({ href: "#", label: "Siguiente" }), "Siguiente"],
		[
			"Next label + aria-label",
			() => PaginationNext({ href: "#", label: "Siguiente", "aria-label": "Ir a la página siguiente" }),
			"Ir a la página siguiente",
		],
	];
	for (const [name, build, expected] of cases) {
		it(name, async () => {
			expect(await linkLabel(build)).toBe(expected);
		});
	}

	it("the visible text is the label", async () => {
		const { html } = await ssr.renderToStringAsync(
			() => PaginationNext({ href: "#", label: "Siguiente" }),
			{ marker: "none" },
		);
		expect(html).toContain(">Siguiente<");
	});
});
