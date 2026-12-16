// @vitest-environment node
// ============================================================================
// SidebarMenuButton / SidebarMenuSubButton link mode on the server DOM
// ============================================================================
//
// The server renders the same tag as the browser: `<a>` for any `href`, the
// empty string included, `<button type="button">` without one.
//
// One framework limit: SibuJS's server serializers omit an empty URL attribute
// (`href=""`), by their own documented rule, while the live DOM keeps it. So
// the server markup for `href: ""` is an `<a>` without `href` until the page
// hydrates (adopt hydration then sets `href=""`, see sidebar-link-mode.test.ts).
// The `it.fails` case below records that: it starts failing, and should become
// a plain `it`, once the server keeps an authored empty href.

import * as ssr from "sibujs/ssr";
import { describe, expect, it } from "vitest";
import { SidebarMenuButton, SidebarMenuSubButton } from "../../src/index";

const hasServerDom = typeof ssr.renderToStringAsync === "function";

async function serverRender(build: () => Node): Promise<string> {
	const { html } = await ssr.renderToStringAsync(build, { marker: "none" });
	return html;
}

const components: Array<[string, (props: Record<string, unknown>) => HTMLElement, string]> = [
	["SidebarMenuButton", (p) => SidebarMenuButton(p, "Current page"), "sidebar-menu-button"],
	["SidebarMenuSubButton", (p) => SidebarMenuSubButton(p, "Current page"), "sidebar-menu-sub-button"],
];

describe.skipIf(!hasServerDom)("sidebar link mode on the server DOM", () => {
	for (const [name, build, slot] of components) {
		for (const href of ["/dashboard", "#", "https://example.com/docs"]) {
			it(`${name} href=${JSON.stringify(href)}: <a> with that href, no type`, async () => {
				const html = await serverRender(() => build({ href }));
				expect(html).toMatch(new RegExp(`^<a [^>]*data-slot="${slot}"`));
				expect(html).toContain(`href="${href}"`);
				expect(html).not.toContain("type=");
			});
		}

		it(`${name} href="": <a>, not a button, with no type`, async () => {
			const html = await serverRender(() => build({ href: "" }));
			expect(html).toMatch(new RegExp(`^<a [^>]*data-slot="${slot}"`));
			expect(html).not.toContain("<button");
			expect(html).not.toContain("type=");
		});

		it.fails(`${name} href="": the server markup keeps href="" (SibuJS omits empty URL attributes)`, async () => {
			const html = await serverRender(() => build({ href: "" }));
			expect(html).toMatch(/^<a [^>]*href=""/);
		});

		for (const href of [undefined, null]) {
			it(`${name} href=${String(href)}: <button type="button"> with no href`, async () => {
				const html = await serverRender(() => build(href === undefined ? {} : { href }));
				expect(html).toMatch(new RegExp(`^<button [^>]*data-slot="${slot}"`));
				expect(html).toContain('type="button"');
				expect(html).not.toContain("href");
			});
		}
	}
});
