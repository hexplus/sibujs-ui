// @vitest-environment node
// ============================================================================
// cva prop getters on the built-in server DOM (no jsdom, no window)
// ============================================================================
//
// A getter variant (and a getter class) is evaluated once at render and
// written exactly as the static value would be, so a server render, and the
// adopt hydration that follows, see the same markup either way. The browser
// side is in cva-getters.test.ts. `renderToStringAsync` and the server DOM
// arrived in SibuJS 4.14, so the CI compatibility jobs that install an older
// SibuJS skip this file.

import { signal } from "sibujs";
import * as ssr from "sibujs/ssr";
import { describe, expect, it } from "vitest";
import {
	Alert,
	Badge,
	Button,
	EmptyMedia,
	InputGroupAddon,
	InputGroupButton,
	Item,
	ItemMedia,
	SidebarMenuButton,
	TabsList,
	Toggle,
} from "../src/index";

const hasServerDom = typeof ssr.renderToStringAsync === "function";

const render = async (build: () => Node) =>
	(await ssr.renderToStringAsync(build, { marker: "none" })).html;

describe.skipIf(!hasServerDom)("server markup with getter variants", () => {
	it("runs without a browser DOM", () => {
		expect(typeof window).toBe("undefined");
	});

	it("Alert", async () => {
		const [tone] = signal<"warning">("warning");
		expect(await render(() => Alert({ variant: () => tone() }, "m"))).toBe(
			await render(() => Alert({ variant: "warning" }, "m")),
		);
	});

	it("Button, with a getter class too", async () => {
		const [variant] = signal<"destructive">("destructive");
		expect(
			await render(() =>
				Button({ variant: () => variant(), size: () => "sm", class: () => "ml-2" }, "b"),
			),
		).toBe(
			await render(() =>
				Button({ variant: "destructive", size: "sm", class: "ml-2" }, "b"),
			),
		);
	});

	it("Badge, Toggle, TabsList, SidebarMenuButton", async () => {
		expect(await render(() => Badge({ variant: () => "success" }, "x"))).toBe(
			await render(() => Badge({ variant: "success" }, "x")),
		);
		expect(await render(() => Toggle({ size: () => "lg" }, "t"))).toBe(
			await render(() => Toggle({ size: "lg" }, "t")),
		);
		expect(await render(() => TabsList({ variant: () => "line" }))).toBe(
			await render(() => TabsList({ variant: "line" })),
		);
		expect(
			await render(() => SidebarMenuButton({ size: () => "lg" }, "s")),
		).toBe(await render(() => SidebarMenuButton({ size: "lg" }, "s")));
	});

	it("Item, ItemMedia, EmptyMedia, InputGroupAddon, InputGroupButton", async () => {
		expect(await render(() => Item({ variant: () => "muted", size: () => "sm" }, "i"))).toBe(
			await render(() => Item({ variant: "muted", size: "sm" }, "i")),
		);
		expect(await render(() => ItemMedia({ variant: () => "image" }))).toBe(
			await render(() => ItemMedia({ variant: "image" })),
		);
		expect(await render(() => EmptyMedia({ variant: () => "icon" }))).toBe(
			await render(() => EmptyMedia({ variant: "icon" })),
		);
		expect(await render(() => InputGroupAddon({ align: () => "block-end" }))).toBe(
			await render(() => InputGroupAddon({ align: "block-end" })),
		);
		expect(await render(() => InputGroupButton({ size: () => "sm" }, "b"))).toBe(
			await render(() => InputGroupButton({ size: "sm" }, "b")),
		);
	});
});
