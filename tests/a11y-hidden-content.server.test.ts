// @vitest-environment node
// ============================================================================
// Hidden and decorative content in the server markup (no jsdom, no window)
// ============================================================================
//
// The server DOM builds the same icons and wrappers as the browser, so a page
// read before hydration (or never hydrated) must already hide every
// decorative icon and must not hide the ellipsis labels. The browser side is
// in a11y-hidden-content.test.ts.

import * as ssr from "sibujs/ssr";
import { describe, expect, it } from "vitest";
import {
	Accordion,
	AccordionContent,
	AccordionItem,
	AccordionTrigger,
	Breadcrumb,
	BreadcrumbEllipsis,
	BreadcrumbItem,
	BreadcrumbList,
	BreadcrumbSeparator,
	Calendar,
	Carousel,
	CarouselContent,
	CarouselItem,
	CarouselNext,
	CarouselPrevious,
	Checkbox,
	Input,
	Pagination,
	PaginationContent,
	PaginationEllipsis,
	PaginationItem,
	PaginationNext,
	PaginationPrevious,
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "../src/index";

const hasServerDom = typeof ssr.renderToStringAsync === "function";

async function serverRender(build: () => Node): Promise<string> {
	const { html } = await ssr.renderToStringAsync(build, { marker: "none" });
	return html;
}

describe.skipIf(!hasServerDom)("hidden and decorative content on the server DOM", () => {
	it("the ellipsis labels are not inside aria-hidden; their icons are hidden", async () => {
		const html = await serverRender(() =>
			Breadcrumb([
				BreadcrumbList([
					BreadcrumbItem([BreadcrumbEllipsis({ label: "Más" })]),
					BreadcrumbSeparator(),
					BreadcrumbItem([
						Pagination([PaginationContent([PaginationItem([PaginationEllipsis({ label: "Más páginas" })])])]),
					]),
				]),
			]),
		);
		for (const slot of ["breadcrumb-ellipsis", "pagination-ellipsis"]) {
			const open = new RegExp(`<span[^>]*data-slot="${slot}"[^>]*>`).exec(html)?.[0];
			expect(open, slot).toBeDefined();
			expect(open).not.toContain("aria-hidden");
			expect(open).not.toContain("role=");
		}
		expect(html).toContain('<span class="sr-only">Más</span>');
		expect(html).toContain('<span class="sr-only">Más páginas</span>');
		// The breadcrumb separator stays hidden: it is decoration.
		expect(html).toMatch(/<li[^>]*data-slot="breadcrumb-separator"[^>]*aria-hidden="true"|<li[^>]*aria-hidden="true"[^>]*data-slot="breadcrumb-separator"/);
	});

	it("every icon in the markup is aria-hidden or named", async () => {
		const html = await serverRender(() =>
			Accordion({ type: "single", defaultValue: "a" }, [
				AccordionItem({ value: "a" }, [
					AccordionTrigger("Q"),
					AccordionContent([
						Checkbox({ defaultChecked: true }),
						Input({ type: "number" }),
						Pagination([PaginationContent([PaginationItem([PaginationPrevious({ href: "#" })]), PaginationItem([PaginationNext({ href: "#" })])])]),
						Carousel([CarouselContent([CarouselItem("1")]), CarouselPrevious(), CarouselNext()]),
						Calendar({ defaultMonth: new Date(2026, 0, 1), captionLayout: "dropdown" }),
						Select({ defaultValue: "a" }, [SelectTrigger([SelectValue({})]), SelectContent([SelectItem({ value: "a" }, "A")])]),
					]),
				]),
			]),
		);
		const svgs = html.match(/<svg[^>]*>/g) ?? [];
		expect(svgs.length).toBeGreaterThan(8);
		const exposed = svgs.filter((tag) => !tag.includes('aria-hidden="true"') && !tag.includes("aria-label="));
		expect(exposed).toEqual([]);
	});
});
