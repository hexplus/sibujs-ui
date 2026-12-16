// @vitest-environment node
// ============================================================================
// Sidebar options on the built-in server DOM (no jsdom, no window), and the
// SidebarStatic bundle check
// ============================================================================
//
// The browser and adopt-hydration side is in sidebar-options.test.ts.
// `renderToStringAsync` and the server DOM arrived in SibuJS 4.14, so the CI
// compatibility jobs that install an older SibuJS skip the render tests.

import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import * as ssr from "sibujs/ssr";
import { describe, expect, it } from "vitest";
import {
	Sidebar,
	SidebarContent,
	SidebarMenuButton,
	SidebarProvider,
	SidebarStatic,
	SidebarTrigger,
} from "../../src/index";

const hasServerDom = typeof ssr.renderToStringAsync === "function";

async function serverRender(build: () => Node): Promise<string> {
	const { html } = await ssr.renderToStringAsync(build, { marker: "none" });
	return html;
}

describe.skipIf(!hasServerDom)("sidebar options on the server DOM", () => {
	it("runs without a browser DOM", () => {
		expect(typeof window).toBe("undefined");
	});

	it("SidebarProvider renders the same markup with the cookie and shortcut off", async () => {
		const plain = await serverRender(() =>
			SidebarProvider([Sidebar("Nav"), SidebarTrigger()]),
		);
		const off = await serverRender(() =>
			SidebarProvider({ cookieName: false, keyboardShortcut: false }, [
				Sidebar("Nav"),
				SidebarTrigger(),
			]),
		);
		const renamed = await serverRender(() =>
			SidebarProvider({ cookieName: "nav", keyboardShortcut: "k" }, [
				Sidebar("Nav"),
				SidebarTrigger(),
			]),
		);
		expect(off).toBe(plain);
		expect(renamed).toBe(plain);
		expect(plain).toContain('data-sidebar-state="expanded"');
	});

	it("SidebarMenuButton renders a link with href, a button without", async () => {
		const link = await serverRender(() =>
			SidebarMenuButton({ href: "/settings", isActive: true }, "Settings"),
		);
		expect(link).toMatch(/^<a [^>]*data-slot="sidebar-menu-button"/);
		expect(link).toContain('href="/settings"');
		expect(link).toContain('data-active="true"');
		expect(link).not.toContain('type="button"');
		const button = await serverRender(() => SidebarMenuButton("Settings"));
		expect(button).toMatch(/^<button [^>]*type="button"/);
	});

	it("SidebarStatic renders what Sidebar({ collapsible: 'none' }) renders", async () => {
		const a = await serverRender(() =>
			SidebarProvider([
				Sidebar({ collapsible: "none", class: "border-r" }, [SidebarContent("x")]),
			]),
		);
		const b = await serverRender(() =>
			SidebarProvider([SidebarStatic({ class: "border-r" }, [SidebarContent("x")])]),
		);
		expect(b).toBe(a);
		expect(b).not.toContain("sheet");
	});
});

describe("SidebarStatic in a bundle", () => {
	it("does not bring the Sheet in; Sidebar does", async () => {
		const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
		const { build } = createRequire(resolve(root, "package.json"))(
			"esbuild",
		) as typeof import("esbuild");
		const bundle = async (code: string) => {
			const out = await build({
				stdin: { contents: code, resolveDir: root, loader: "ts" },
				bundle: true,
				write: false,
				format: "esm",
				platform: "browser",
				external: ["sibujs"],
				logLevel: "silent",
			});
			return out.outputFiles[0].text;
		};
		const statik = await bundle(
			'import { SidebarProvider, SidebarStatic } from "./src/index"; SidebarProvider([SidebarStatic("x")]);',
		);
		const full = await bundle(
			'import { SidebarProvider, Sidebar } from "./src/index"; SidebarProvider([Sidebar({ collapsible: "none" }, "x")]);',
		);
		expect(full).toContain('"sheet-content"');
		expect(statik).not.toContain('"sheet-content"');
	}, 30_000);
});
