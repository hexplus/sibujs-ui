// ============================================================================
// cva-backed props accept getters
// ============================================================================
//
// `Alert({ variant })` and the other cva props were read once: a getter was
// handed to cva as a variant name, matched nothing, and the element rendered
// with the base classes only (Badge alone had a getter branch). Each of these
// components now restyles itself when the getter's value changes, keeps its
// `data-*` attribute in step, and still merges the user's `class` (static or
// getter). Without getters the class is the same string as before, with no
// binding. Server markup: cva-getters.server.test.ts.

import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { div, signal } from "sibujs";
import * as ssr from "sibujs/ssr";
import * as testing from "sibujs/testing";
import { afterEach, describe, expect, it } from "vitest";
import {
	Alert,
	type AlertVariant,
	alertVariants,
	Badge,
	Button,
	ButtonGroupText,
	type ButtonSize,
	type ButtonVariant,
	buttonVariants,
	CarouselNext,
	CarouselPrevious,
	EmptyMedia,
	InputGroupAddon,
	InputGroupButton,
	InputGroupText,
	Item,
	ItemMedia,
	NavigationMenuTrigger,
	SidebarMenuButton,
	TabsList,
	TabsTrigger,
	Toggle,
	toggleVariants,
} from "../src/index";
import { cn } from "../src/lib/utils";

const settle = async () => {
	for (let i = 0; i < 8; i++) await Promise.resolve();
};

describe("Alert variant getter", () => {
	it("styles from the getter on creation", () => {
		const [tone] = signal<AlertVariant>("success");
		const el = Alert({ variant: () => tone() }, "msg");
		expect(el.className).toBe(cn(alertVariants({ variant: "success" })));
	});

	it("restyles as the tone changes: success, warning, destructive", async () => {
		const [tone, setTone] = signal<AlertVariant>("success");
		const el = Alert({ variant: () => tone() }, "msg");
		setTone("warning");
		await settle();
		expect(el.className).toBe(cn(alertVariants({ variant: "warning" })));
		setTone("destructive");
		await settle();
		expect(el.className).toBe(cn(alertVariants({ variant: "destructive" })));
		expect(el.getAttribute("role")).toBe("alert");
	});

	it("merges with a getter class, tailwind-merge applied to both", async () => {
		const [tone, setTone] = signal<AlertVariant>("success");
		const [wide, setWide] = signal(false);
		const el = Alert(
			{ variant: () => tone(), class: () => (wide() ? "w-96" : "w-48") },
			"msg",
		);
		expect(el.className).toBe(
			cn(alertVariants({ variant: "success" }), "w-48"),
		);
		setTone("warning");
		setWide(true);
		await settle();
		expect(el.className).toBe(
			cn(alertVariants({ variant: "warning" }), "w-96"),
		);
		expect(el.className).not.toContain("w-full");
	});

	it("merges with a static class", async () => {
		const [tone, setTone] = signal<AlertVariant>("success");
		const el = Alert({ variant: () => tone(), class: "mt-4" }, "msg");
		setTone("warning");
		await settle();
		expect(el.className).toBe(
			cn(alertVariants({ variant: "warning" }), "mt-4"),
		);
	});
});

describe("Button and Toggle getters", () => {
	it("Button variant and size follow their getters, data-* included", async () => {
		const [variant, setVariant] = signal<ButtonVariant>("default");
		const [size, setSize] = signal<ButtonSize>("sm");
		const el = Button({ variant: () => variant(), size: () => size() }, "Go");
		expect(el.className).toBe(
			cn(buttonVariants({ variant: "default", size: "sm" })),
		);
		setVariant("destructive");
		setSize("lg");
		await settle();
		expect(el.className).toBe(
			cn(buttonVariants({ variant: "destructive", size: "lg" })),
		);
		expect(el.getAttribute("data-variant")).toBe("destructive");
		expect(el.getAttribute("data-size")).toBe("lg");
	});

	it("a getter for one prop leaves the other static", async () => {
		const [size, setSize] = signal<ButtonSize>("sm");
		const el = Button({ variant: "outline", size: () => size() }, "Go");
		setSize("icon");
		await settle();
		expect(el.className).toBe(
			cn(buttonVariants({ variant: "outline", size: "icon" })),
		);
		expect(el.getAttribute("data-variant")).toBe("outline");
	});

	it("Toggle variant follows its getter", async () => {
		const [variant, setVariant] = signal<"default" | "outline">("default");
		const el = Toggle({ variant: () => variant() }, "B");
		setVariant("outline");
		await settle();
		expect(el.className).toBe(cn(toggleVariants({ variant: "outline" })));
	});

	it("InputGroupButton size follows its getter", async () => {
		const [size, setSize] = signal<"xs" | "sm">("xs");
		const el = InputGroupButton({ size: () => size() }, "x");
		expect(el.getAttribute("data-size")).toBe("xs");
		setSize("sm");
		await settle();
		expect(el.getAttribute("data-size")).toBe("sm");
		expect(el.className).toContain("h-8");
	});

	it("Badge keeps its getter (now through the shared helper)", async () => {
		const [variant, setVariant] = signal<"success" | "warning">("success");
		const el = Badge({ variant: () => variant() }, "x");
		setVariant("warning");
		await settle();
		expect(el.getAttribute("data-variant")).toBe("warning");
		expect(el.className).toContain("bg-warning");
	});
});

type Case = {
	name: string;
	/** Builds with `value` as the prop: a getter, or a plain value. */
	build: (value: (() => string) | string) => HTMLElement;
	a: string;
	b: string;
	aClass: string;
	bClass: string;
	dataAttr?: string;
};

// The getters are typed per component; the survey builds them from strings.
// biome-ignore lint/suspicious/noExplicitAny: one table for every component's own literal union
type Any = any;
const cases: Case[] = [
	{ name: "TabsList variant", build: (g) => TabsList({ variant: g as Any }), a: "default", b: "line", aClass: "bg-muted", bClass: "bg-transparent", dataAttr: "data-variant" },
	{ name: "Item variant", build: (g) => Item({ variant: g as Any }), a: "default", b: "muted", aClass: "bg-transparent", bClass: "bg-muted/50", dataAttr: "data-variant" },
	{ name: "Item size", build: (g) => Item({ size: g as Any }), a: "default", b: "sm", aClass: "p-4", bClass: "py-3", dataAttr: "data-size" },
	{ name: "ItemMedia variant", build: (g) => ItemMedia({ variant: g as Any }), a: "icon", b: "image", aClass: "size-8", bClass: "size-10", dataAttr: "data-variant" },
	{ name: "EmptyMedia variant", build: (g) => EmptyMedia({ variant: g as Any }), a: "default", b: "icon", aClass: "bg-transparent", bClass: "bg-muted", dataAttr: "data-variant" },
	{ name: "SidebarMenuButton size", build: (g) => SidebarMenuButton({ size: g as Any }), a: "sm", b: "lg", aClass: "h-7", bClass: "h-12", dataAttr: "data-size" },
	{ name: "SidebarMenuButton variant", build: (g) => SidebarMenuButton({ variant: g as Any }), a: "default", b: "outline", aClass: "hover:bg-sidebar-accent", bClass: "bg-background" },
	{ name: "InputGroupAddon align", build: (g) => InputGroupAddon({ align: g as Any }), a: "inline-start", b: "block-end", aClass: "order-first", bClass: "order-last", dataAttr: "data-align" },
	{ name: "InputGroupButton size", build: (g) => InputGroupButton({ size: g as Any }, "b"), a: "xs", b: "sm", aClass: "h-6", bClass: "h-8", dataAttr: "data-size" },
	{ name: "Toggle size", build: (g) => Toggle({ size: g as Any }, "t"), a: "sm", b: "lg", aClass: toggleVariants({ size: "sm" }).split(" ").find((c) => c.startsWith("h-")) ?? "", bClass: toggleVariants({ size: "lg" }).split(" ").find((c) => c.startsWith("h-")) ?? "" },
];

describe("cva prop getters across components", () => {
	for (const c of cases) {
		it(`${c.name}: styled on creation, follows changes`, async () => {
			const [value, setValue] = signal(c.a);
			const el = c.build(() => value());
			expect(el.className).toContain(c.aClass);
			if (c.dataAttr) expect(el.getAttribute(c.dataAttr)).toBe(c.a);
			setValue(c.b);
			await settle();
			expect(el.className).toContain(c.bClass);
			if (c.dataAttr) expect(el.getAttribute(c.dataAttr)).toBe(c.b);
		});
	}
});

describe("without getters nothing changes", () => {
	it("the class is the plain string cva gives, with the user's class merged", () => {
		expect(Alert({ variant: "warning" }).className).toBe(
			cn(alertVariants({ variant: "warning" })),
		);
		expect(Button({ size: "sm", class: "px-8" }).className).toBe(
			cn(buttonVariants({ size: "sm" }), "px-8"),
		);
	});
});

describe("a getter class is kept where the user class was merged with cn()", () => {
	const components: Array<[string, (cls: () => string) => HTMLElement]> = [
		["TabsTrigger", (cls) => TabsTrigger({ value: "a", class: cls }, "A")],
		["NavigationMenuTrigger", (cls) => NavigationMenuTrigger({ class: cls }, "Menu")],
		["ButtonGroupText", (cls) => ButtonGroupText({ class: cls }, "x")],
		["InputGroupText", (cls) => InputGroupText({ class: cls }, "x")],
	];
	for (const [name, build] of components) {
		it(`${name}`, async () => {
			const [cls, setCls] = signal("ml-1");
			const el = build(() => cls());
			expect(el.className.split(" ")).toContain("ml-1");
			setCls("ml-3");
			await settle();
			expect(el.className.split(" ")).toContain("ml-3");
			expect(el.className.split(" ")).not.toContain("ml-1");
		});
	}

	it("no component merges the user class with cn(), which drops a getter", () => {
		const dir = join(__dirname, "../src/components");
		const offenders: string[] = [];
		for (const file of readdirSync(dir).filter((f) => f.endsWith(".ts"))) {
			const src = readFileSync(join(dir, file), "utf8");
			const re = /[^.\w]cn\(/g;
			for (let m = re.exec(src); m; m = re.exec(src)) {
				let depth = 1;
				let i = m.index + m[0].length;
				while (depth > 0 && i < src.length) {
					if (src[i] === "(") depth++;
					else if (src[i] === ")") depth--;
					i++;
				}
				if (/\bclassName\b/.test(src.slice(m.index, i))) {
					offenders.push(`${file}: ${src.slice(m.index + 1, Math.min(i, m.index + 60))}`);
				}
			}
		}
		expect(offenders).toEqual([]);
	});
});

type HydrateInTest = (
	html: string,
	app: () => Node,
	options: { strategy: "adopt" },
) => Promise<{ container: HTMLElement; mismatches: unknown[]; cleanup(): void }>;

// `renderToStringAsync` and `hydrateInTest` arrived in SibuJS 4.14: the CI
// compatibility jobs that install an older SibuJS skip this block.
const hydrateInTest = (testing as unknown as { hydrateInTest?: HydrateInTest }).hydrateInTest as HydrateInTest;
const supported = typeof ssr.renderToStringAsync === "function" && typeof hydrateInTest === "function";

describe.skipIf(!supported)("adopt hydration with getter variants", () => {
	const cleanups: Array<() => void> = [];
	afterEach(() => {
		for (const cleanup of cleanups.splice(0)) cleanup();
	});

	it("the server markup equals the static markup, adopts with no mismatch, then follows", async () => {
		const [tone, setTone] = signal<AlertVariant>("success");
		const [size, setSize] = signal<ButtonSize>("sm");
		const withGetters = () =>
			div([
				Alert({ variant: () => tone(), class: () => "mt-2" }, "m"),
				Button({ size: () => size() }, "b"),
			]);
		const staticValues = () =>
			div([
				Alert({ variant: "success", class: "mt-2" }, "m"),
				Button({ size: "sm" }, "b"),
			]);
		const g = await ssr.renderToStringAsync(withGetters, { hydration: "adopt" });
		const s = await ssr.renderToStringAsync(staticValues, { hydration: "adopt" });
		expect(g.html).toBe(s.html);

		const report = await hydrateInTest(g.html, withGetters, { strategy: "adopt" });
		cleanups.push(() => report.cleanup());
		expect(report.mismatches).toEqual([]);
		setTone("destructive");
		setSize("lg");
		await settle();
		const alert = report.container.querySelector("[data-slot=alert]");
		const button = report.container.querySelector("[data-slot=button]");
		expect(alert?.getAttribute("class")).toBe(
			cn(alertVariants({ variant: "destructive" }), "mt-2"),
		);
		expect(button?.getAttribute("data-size")).toBe("lg");
	});

	for (const c of cases) {
		it(`${c.name}: same markup as the plain value, adopted, then follows`, async () => {
			const [value, setValue] = signal(c.a);
			const withGetter = () => div([c.build(() => value())]);
			const plain = () => div([c.build(c.a)]);
			const g = await ssr.renderToStringAsync(withGetter, { hydration: "adopt" });
			const s = await ssr.renderToStringAsync(plain, { hydration: "adopt" });
			expect(g.html).toBe(s.html);
			const report = await hydrateInTest(g.html, withGetter, { strategy: "adopt" });
			cleanups.push(() => report.cleanup());
			expect(report.mismatches).toEqual([]);
			setValue(c.b);
			await settle();
			const el = report.container.firstElementChild?.firstElementChild as HTMLElement;
			expect(el.className).toContain(c.bClass);
			if (c.dataAttr) expect(el.getAttribute(c.dataAttr)).toBe(c.b);
		});
	}
});

describe("types", () => {
	it("a wrong literal is rejected, plain or from a getter", () => {
		// @ts-expect-error not an Alert variant
		Alert({ variant: "info" });
		// @ts-expect-error a getter must return an Alert variant
		Alert({ variant: () => "info" });
		// @ts-expect-error not a Button size
		Button({ size: () => "huge" });
		expect(true).toBe(true);
	});

	it("Carousel arrows take plain variants only: their position classes are added after render", () => {
		// @ts-expect-error a getter would rewrite the class and drop the position classes
		CarouselPrevious({ variant: () => "ghost" });
		// @ts-expect-error the same for size
		CarouselNext({ size: () => "sm" });
		CarouselPrevious({ variant: "ghost", size: "sm" });
		expect(true).toBe(true);
	});
});
