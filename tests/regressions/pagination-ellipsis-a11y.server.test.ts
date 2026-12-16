// @vitest-environment node
// ============================================================================
// PaginationEllipsis label on the built-in server DOM (no jsdom, no window)
// ============================================================================
//
// The server markup must not hide the label either: before the fix the root
// span carried `aria-hidden="true"`, so a page read before hydration (or never
// hydrated) had no announced label. Now only the icon is hidden.
// The browser side is in pagination-ellipsis-a11y.test.ts.

import * as ssr from "sibujs/ssr";
import { describe, expect, it } from "vitest";
import { Pagination, PaginationContent, PaginationEllipsis, PaginationItem } from "../../src/index";

const hasServerDom = typeof ssr.renderToStringAsync === "function";

async function serverRender(build: () => Node): Promise<string> {
	const { html } = await ssr.renderToStringAsync(build, { marker: "none" });
	return html;
}

/** The `<span data-slot="pagination-ellipsis" ...>...</span>` element, as markup. */
function ellipsisMarkup(html: string): { open: string; inner: string } {
	const match = /(<span[^>]*data-slot="pagination-ellipsis"[^>]*>)([\s\S]*?<\/svg>[\s\S]*?<\/span>)<\/span>/.exec(html);
	if (!match) throw new Error(`no pagination ellipsis in ${html}`);
	return { open: match[1], inner: match[2] };
}

describe.skipIf(!hasServerDom)("PaginationEllipsis on the server DOM", () => {
	for (const [name, props, label] of [
		["default label", {}, "More pages"],
		["custom label", { label: "Más páginas" }, "Más páginas"],
	] as const) {
		it(`${name}: the root is not aria-hidden, the icon is, and the label is in the sr-only span`, async () => {
			const html = await serverRender(() =>
				Pagination([PaginationContent([PaginationItem([PaginationEllipsis(props)])])]),
			);
			const { open, inner } = ellipsisMarkup(html);
			expect(open).not.toContain("aria-hidden");
			expect(inner).toMatch(/<svg[^>]*aria-hidden="true"/);
			expect(inner).toContain(`<span class="sr-only">${label}</span>`);
			// The only aria-hidden in the whole pagination is the icon's.
			expect(html.match(/aria-hidden=/g)).toHaveLength(1);
		});
	}
});
