// @vitest-environment node
// ============================================================================
// Title heading levels and getter icon classes on the built-in server DOM
// ============================================================================
//
// The browser and adopt-hydration side is in heading-level-icon-class.test.ts.
// `renderToStringAsync` and the server DOM arrived in SibuJS 4.14, so the CI
// compatibility jobs that install an older SibuJS skip this file.

import { div, signal } from "sibujs";
import * as ssr from "sibujs/ssr";
import { describe, expect, it } from "vitest";
import { CardTitle, ChevronDownIcon, EmptyTitle, Spinner } from "../../src/index";

const hasServerDom = typeof ssr.renderToStringAsync === "function";

async function serverRender(build: () => Node): Promise<string> {
	const { html } = await ssr.renderToStringAsync(build, { marker: "none" });
	return html;
}

describe.skipIf(!hasServerDom)("on the server DOM", () => {
	it("runs without a browser DOM", () => {
		expect(typeof window).toBe("undefined");
	});

	it("titles are <div>s by default and headings with level", async () => {
		const html = await serverRender(() =>
			div([
				CardTitle("A"),
				EmptyTitle("B"),
				CardTitle({ level: 2 }, "C"),
				EmptyTitle({ level: 4 }, "D"),
			]),
		);
		expect(html).toMatch(/<div [^>]*data-slot="card-title"[^>]*>A<\/div>/);
		expect(html).toMatch(/<div [^>]*data-slot="empty-title"[^>]*>B<\/div>/);
		expect(html).toMatch(/<h2 [^>]*data-slot="card-title"[^>]*>C<\/h2>/);
		expect(html).toMatch(/<h4 [^>]*data-slot="empty-title"[^>]*>D<\/h4>/);
		expect(html).not.toContain("level");
	});

	it("an icon and Spinner render a getter class's current value", async () => {
		const [open] = signal(true);
		const html = await serverRender(() =>
			div([
				ChevronDownIcon({ class: () => (open() ? "rotate-180" : "rotate-0") }),
				Spinner({ class: () => "size-8" }),
			]),
		);
		expect(html).toContain('class="rotate-180"');
		expect(html).toMatch(/class="[^"]*animate-spin[^"]*size-8|class="[^"]*size-8[^"]*animate-spin/);
		expect(html).not.toContain("=>");
	});
});
