// Every component that sets inline styles, under `style-src 'self'`: the
// browser reports no violation and the styles apply.
import { expect, test } from "@playwright/test";
import { openPage } from "./page";

// biome-ignore lint/suspicious/noExplicitAny: the CDN globals
type Globals = { Sibu: any; SibuUI: any; violations: string[] };

test.beforeEach(async ({ page }) => {
	await openPage(page);
	await page.evaluate(() => {
		const w = window as unknown as Globals;
		w.violations = [];
		addEventListener("securitypolicyviolation", (e) =>
			w.violations.push(`${e.violatedDirective} ${e.blockedURI}`),
		);
	});
});

test("components set their styles without a violation", async ({ page }) => {
	const result = await page.evaluate(async () => {
		const { Sibu: s, SibuUI: u, violations } = window as unknown as Globals;
		const root = document.getElementById("root") as HTMLElement;
		const cases: Record<string, () => Node> = {
			dialog: () => u.Dialog([u.DialogContent([u.DialogTitle("T"), "x"])]),
			"alert-dialog": () =>
				u.AlertDialog([u.AlertDialogContent([u.AlertDialogTitle("T")])]),
			sheet: () => u.Sheet([u.SheetContent("x")]),
			drawer: () => u.Drawer([u.DrawerContent("x")]),
			popover: () => u.Popover([u.PopoverTrigger("t"), u.PopoverContent("x")]),
			"hover-card": () =>
				u.HoverCard([u.HoverCardTrigger("t"), u.HoverCardContent("x")]),
			tooltip: () =>
				u.TooltipProvider([
					u.Tooltip([u.TooltipTrigger("t"), u.TooltipContent("x")]),
				]),
			"dropdown-menu": () =>
				u.DropdownMenu([
					u.DropdownMenuTrigger("t"),
					u.DropdownMenuContent([
						u.DropdownMenuSub([
							u.DropdownMenuSubTrigger("s"),
							u.DropdownMenuSubContent("x"),
						]),
					]),
				]),
			"context-menu": () =>
				u.ContextMenu([
					u.ContextMenuTrigger("t"),
					u.ContextMenuContent([
						u.ContextMenuSub([
							u.ContextMenuSubTrigger("s"),
							u.ContextMenuSubContent("x"),
						]),
					]),
				]),
			menubar: () =>
				u.Menubar([
					u.MenubarMenu([
						u.MenubarTrigger("t"),
						u.MenubarContent([
							u.MenubarSub([
								u.MenubarSubTrigger("s"),
								u.MenubarSubContent("x"),
							]),
						]),
					]),
				]),
			"navigation-menu": () =>
				u.NavigationMenu([
					u.NavigationMenuList([
						u.NavigationMenuItem([
							u.NavigationMenuTrigger("t"),
							u.NavigationMenuContent("x"),
						]),
					]),
				]),
			command: () =>
				u.Command([
					u.CommandInput(),
					u.CommandList([u.CommandEmpty("none"), u.CommandItem("a")]),
				]),
			select: () =>
				u.Select({ name: "s" }, [
					u.SelectTrigger([u.SelectValue()]),
					u.SelectContent([u.SelectItem({ value: "a" }, "A")]),
				]),
			forms: () =>
				s.form([
					u.Checkbox({ name: "a" }),
					u.Switch({ name: "b" }),
					u.RadioGroup({ name: "c" }, [u.RadioGroupItem({ value: "1" })]),
					u.RadioGroup({ required: true }, [u.RadioGroupItem({ value: "1" })]),
				]),
			"input-otp": () =>
				u.InputOTP({ maxLength: 1 }, [
					u.InputOTPGroup([u.InputOTPSlot({ index: 0 })]),
				]),
			calendar: () =>
				s.div([
					u.Calendar({ locale: "ar" }),
					u.Calendar({ captionLayout: "dropdown" }),
				]),
			"scroll-area": () => u.ScrollArea([s.div("x")]),
			resizable: () =>
				u.ResizablePanelGroup([
					u.ResizablePanel({ defaultSize: 25 }, "a"),
					u.ResizableHandle(),
					u.ResizablePanel({ defaultSize: 75 }, "b"),
				]),
			slider: () => u.Slider(),
			progress: () => u.Progress({ value: 40 }),
			accordion: () =>
				u.Accordion([
					u.AccordionItem({ value: "a" }, [
						u.AccordionTrigger("t"),
						u.AccordionContent("x"),
					]),
				]),
			sidebar: () => u.SidebarProvider([u.Sidebar("x")]),
			toaster: () => u.Toaster(),
			chart: () =>
				u.ChartContainer({ config: { a: { theme: { light: "red", dark: "blue" } } } }, "x"),
			direction: () => u.DirectionProvider({ dir: "ltr" }, "x"),
		};
		const failed: Record<string, string[]> = {};
		for (const [name, build] of Object.entries(cases)) {
			violations.length = 0;
			s.mount(() => s.div([build()]), root);
			// Past the components' deferred wiring, and the event's own task.
			await new Promise((r) => setTimeout(r, 40));
			if (violations.length > 0) failed[name] = [...violations];
		}

		const all = (selector: string, prop: "display" | "position" | "width" | "opacity" | "flexGrow" | "overflowY") => {
			const found = [...document.querySelectorAll(selector)];
			return found.map((el) => getComputedStyle(el)[prop]).join(" ");
		};
		const slots = (...names: string[]) =>
			names.map((n) => `[data-slot=${n}]`).join();
		return {
			failed,
			wrappers: all(slots("dialog", "alert-dialog", "sheet", "drawer", "context-menu", "tooltip-provider"), "display"),
			closed: all(slots("alert-dialog-portal", "sheet-portal", "drawer-portal", "navigation-menu-content", "command-empty", "input-otp-caret"), "display"),
			dialogTitleShown: !!document.querySelector<HTMLElement>("[data-slot=dialog-title]")?.offsetParent,
			anchored: all(slots("popover", "hover-card", "tooltip", "dropdown-menu", "select"), "position"),
			bridges: ["position", "width", "opacity"].map((p) =>
				all("input[data-slot$=bridge]", p as "position"),
			),
			panels: all(slots("resizable-panel"), "flexGrow"),
			viewport: all(slots("scroll-area-viewport"), "overflowY"),
		};
	});

	expect(result.failed).toEqual({});
	// (The sidebar renders a Sheet of its own.)
	expect(result.wrappers).toBe(Array(7).fill("contents").join(" "));
	expect(new Set(result.closed.split(" "))).toEqual(new Set(["none"]));
	expect(result.dialogTitleShown).toBe(false);
	expect(result.anchored).toBe(Array(5).fill("relative").join(" "));
	expect(result.bridges).toEqual([
		Array(5).fill("absolute").join(" "),
		Array(5).fill("1px").join(" "),
		Array(5).fill("0").join(" "),
	]);
	expect(result.panels).toBe("25 75");
	expect(result.viewport).toBe("scroll");
});

test("a style passed to an icon, or as text to a component", async ({ page }) => {
	const run = () =>
		page.evaluate(async () => {
			const { Sibu: s, SibuUI: u, violations } = window as unknown as Globals;
			const root = document.getElementById("root") as HTMLElement;
			const settle = () => new Promise((r) => setTimeout(r, 40));
			// SibuJS up to 5.3.0 writes style text as an attribute.
			s.mount(() => s.div({ style: "color: red" }), root);
			await settle();
			const supported = violations.length === 0;
			violations.length = 0;
			const nodes = [
				u.CheckIcon({ style: { display: "none" } }),
				u.CheckIcon({ style: () => "display: none" }),
				u.Card({ style: "display: none" }, "x"),
			];
			s.mount(() => s.div(nodes), root);
			await settle();
			return {
				supported,
				violations,
				display: nodes.map((n: Element) => getComputedStyle(n).display),
			};
		});
	const result = await run();
	test.skip(!result.supported, "needs the SibuJS release after 5.3.0");
	expect(result.violations).toEqual([]);
	expect(result.display).toEqual(["none", "none", "none"]);
});
