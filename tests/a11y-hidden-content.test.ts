// ============================================================================
// Hidden and decorative content, across the whole component library
// ============================================================================
//
// PaginationEllipsis and BreadcrumbEllipsis put `aria-hidden="true"` on the
// span that holds their visually hidden label, so screen readers never got
// "More pages" / "More", nor a translated `label`. Decorative icons had the
// opposite problem: most were left in the accessibility tree with no name,
// so a screen reader could announce an unnamed image next to (or instead of)
// the control's own name.
//
// Each case below renders a component family the way an app uses it, with
// its overlays open (content in body-level portals included), and runs
// tests/helpers/a11y.ts over the whole document: no visually hidden text,
// focusable control, name or live region inside an `aria-hidden` subtree, and
// no `<svg>` in the accessibility tree without a name of its own. A new
// component, or a change to one, that brings the pattern back fails here.

import { signal } from "sibujs";
import * as ssr from "sibujs/ssr";
import * as testing from "sibujs/testing";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
	Accordion,
	AccordionContent,
	AccordionItem,
	AccordionTrigger,
	Alert,
	AlertDescription,
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
	AlertTitle,
	Avatar,
	AvatarFallback,
	Badge,
	Breadcrumb,
	BreadcrumbEllipsis,
	BreadcrumbItem,
	BreadcrumbLink,
	BreadcrumbList,
	BreadcrumbPage,
	BreadcrumbSeparator,
	Button,
	ButtonGroup,
	Calendar,
	Card,
	CardContent,
	CardHeader,
	CardTitle,
	Carousel,
	CarouselContent,
	CarouselItem,
	CarouselNext,
	CarouselPrevious,
	Checkbox,
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
	Combobox,
	ComboboxChip,
	ComboboxChips,
	ComboboxChipsInput,
	ComboboxContent,
	ComboboxInput,
	ComboboxItem,
	ComboboxList,
	CommandDialog,
	CommandGroup,
	CommandInput,
	CommandItem,
	CommandList,
	ContextMenu,
	ContextMenuCheckboxItem,
	ContextMenuContent,
	ContextMenuItem,
	ContextMenuRadioGroup,
	ContextMenuRadioItem,
	ContextMenuSub,
	ContextMenuSubTrigger,
	ContextMenuTrigger,
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogTitle,
	Drawer,
	DrawerContent,
	DrawerTitle,
	DropdownMenu,
	DropdownMenuCheckboxItem,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuSub,
	DropdownMenuSubTrigger,
	DropdownMenuTrigger,
	Empty,
	EmptyTitle,
	Field,
	FieldLabel,
	HoverCard,
	HoverCardContent,
	HoverCardTrigger,
	Input,
	InputGroup,
	InputGroupAddon,
	InputGroupInput,
	InputOTP,
	InputOTPGroup,
	InputOTPSeparator,
	InputOTPSlot,
	Item,
	ItemContent,
	ItemTitle,
	Kbd,
	Label,
	Menubar,
	MenubarCheckboxItem,
	MenubarContent,
	MenubarItem,
	MenubarMenu,
	MenubarRadioGroup,
	MenubarRadioItem,
	MenubarSub,
	MenubarSubTrigger,
	MenubarTrigger,
	NativeSelect,
	NativeSelectOption,
	NavigationMenu,
	NavigationMenuContent,
	NavigationMenuItem,
	NavigationMenuLink,
	NavigationMenuList,
	NavigationMenuTrigger,
	Pagination,
	PaginationContent,
	PaginationEllipsis,
	PaginationItem,
	PaginationLink,
	PaginationNext,
	PaginationPrevious,
	Popover,
	PopoverContent,
	PopoverTrigger,
	Progress,
	RadioGroup,
	RadioGroupItem,
	ResizableHandle,
	ResizablePanel,
	ResizablePanelGroup,
	ScrollArea,
	Select,
	SelectContent,
	SelectItem,
	SelectScrollDownButton,
	SelectScrollUpButton,
	SelectTrigger,
	SelectValue,
	Separator,
	Sheet,
	SheetContent,
	SheetTitle,
	Sidebar,
	SidebarContent,
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	SidebarProvider,
	SidebarRail,
	SidebarTrigger,
	Skeleton,
	Slider,
	Spinner,
	Switch,
	Table,
	TableBody,
	TableCell,
	TableRow,
	Tabs,
	TabsContent,
	TabsList,
	TabsTrigger,
	Textarea,
	Toaster,
	Toggle,
	ToggleGroup,
	ToggleGroupItem,
	Tooltip,
	TooltipContent,
	TooltipProvider,
	TooltipTrigger,
	toast,
} from "../src/index";
import { __resetScrollLock } from "../src/lib/scroll-lock";
import { type A11yIssue, auditHiddenContent, exposedText, isExposed } from "./helpers/a11y";

const settle = async () => {
	for (let i = 0; i < 10; i++) await Promise.resolve();
	await new Promise((r) => setTimeout(r, 0));
	for (let i = 0; i < 10; i++) await Promise.resolve();
};

const click = (el: Element | null) => el?.dispatchEvent(new MouseEvent("click", { bubbles: true }));

const originalMatchMedia = window.matchMedia;
if (!Element.prototype.scrollIntoView) Element.prototype.scrollIntoView = () => {};
beforeEach(() => {
	__resetScrollLock();
	document.body.replaceChildren();
	window.matchMedia = ((query: string) => ({
		matches: false,
		media: query,
		addEventListener: () => {},
		removeEventListener: () => {},
		addListener: () => {},
		removeListener: () => {},
	})) as unknown as typeof window.matchMedia;
});
afterEach(() => {
	document.body.replaceChildren();
	__resetScrollLock();
	window.matchMedia = originalMatchMedia;
});

const mount = (node: Node) => {
	document.body.appendChild(node);
	return node as HTMLElement;
};

/** Issues, as one line each, so a failure says what and where. */
const issues = (): string[] =>
	auditHiddenContent(document).map((i: A11yIssue) => `${i.rule} in ${i.slot ?? "(no slot)"}: ${i.element}`);

/** Each case mounts, opens what it can, and names data-slots that prove the open state rendered. */
interface Case {
	render: () => Promise<void> | void;
	expectSlots: string[];
}

const cases: Record<string, Case> = {
	Breadcrumb: {
		render: () => {
			mount(
				Breadcrumb([
					BreadcrumbList([
						BreadcrumbItem([BreadcrumbLink({ href: "/" }, "Home")]),
						BreadcrumbSeparator(),
						BreadcrumbItem([BreadcrumbEllipsis()]),
						BreadcrumbSeparator(),
						BreadcrumbItem([BreadcrumbPage("Here")]),
					]),
				]),
			);
		},
		expectSlots: ["breadcrumb-ellipsis", "breadcrumb-separator"],
	},
	Pagination: {
		render: () => {
			mount(
				Pagination([
					PaginationContent([
						PaginationItem([PaginationPrevious({ href: "#" })]),
						PaginationItem([PaginationLink({ href: "#", isActive: true }, "1")]),
						PaginationItem([PaginationEllipsis()]),
						PaginationItem([PaginationNext({ href: "#" })]),
					]),
				]),
			);
		},
		expectSlots: ["pagination-ellipsis", "pagination-link"],
	},
	"Accordion and Collapsible": {
		render: () => {
			mount(
				Accordion({ type: "single", defaultValue: "a" }, [
					AccordionItem({ value: "a" }, [AccordionTrigger("Question"), AccordionContent("Answer")]),
				]),
			);
			mount(Collapsible({ defaultOpen: true }, [CollapsibleTrigger("More"), CollapsibleContent("Body")]));
		},
		expectSlots: ["accordion-trigger", "collapsible-content"],
	},
	"Alert, Badge, Card, Empty, Item, Kbd, Separator, Skeleton, Progress, Spinner": {
		render: () => {
			mount(Alert({ variant: "success" }, [AlertTitle("Saved"), AlertDescription("All good")]));
			mount(Badge({ variant: "warning" }, "Beta"));
			mount(Card([CardHeader([CardTitle({ level: 2 }, "Title")]), CardContent("Body")]));
			mount(Empty([EmptyTitle("Nothing")]));
			mount(Item([ItemContent([ItemTitle("Row")])]));
			mount(Kbd("K"));
			mount(Separator());
			mount(Skeleton());
			mount(Progress({ value: 40 }));
			mount(Spinner());
			mount(Avatar([AvatarFallback("AB")]));
			mount(Table([TableBody([TableRow([TableCell("Cell")])])]));
		},
		expectSlots: ["alert", "badge"],
	},
	"Buttons, toggles and form controls": {
		render: () => {
			mount(ButtonGroup([Button("One"), Button("Two")]));
			mount(Toggle("Bold"));
			mount(ToggleGroup({ type: "single" }, [ToggleGroupItem({ value: "a" }, "A")]));
			mount(Checkbox({ defaultChecked: true, name: "agree" }));
			mount(Switch({ defaultChecked: true }));
			mount(RadioGroup({ defaultValue: "a", name: "pick" }, [RadioGroupItem({ value: "a" }), RadioGroupItem({ value: "b" })]));
			mount(Field([FieldLabel("Name"), Input({})]));
			mount(Input({ type: "number" }));
			mount(Label("Label"));
			mount(Textarea({}));
			mount(InputGroup([InputGroupAddon("@"), InputGroupInput({})]));
			mount(NativeSelect([NativeSelectOption({ value: "a" }, "A")]));
			mount(Slider({ defaultValue: [50] }));
			mount(
				InputOTP({ maxLength: 4 }, [
					InputOTPGroup([InputOTPSlot({ index: 0 }), InputOTPSlot({ index: 1 })]),
					InputOTPSeparator(),
					InputOTPGroup([InputOTPSlot({ index: 2 }), InputOTPSlot({ index: 3 })]),
				]),
			);
		},
		expectSlots: ["checkbox-indicator", "radio-group-indicator", "native-select-icon", "input-otp-separator"],
	},
	"Dialog, AlertDialog, Sheet and Drawer": {
		render: async () => {
			mount(
				Dialog({ defaultOpen: true }, [
					DialogContent([DialogTitle("Title"), DialogDescription("Text"), DialogFooter({ showCloseButton: true }, [])]),
				]),
			);
			mount(
				AlertDialog({ defaultOpen: true }, [
					AlertDialogContent([
						AlertDialogHeader([AlertDialogTitle("Sure?"), AlertDialogDescription("Really")]),
						AlertDialogFooter([AlertDialogCancel("No"), AlertDialogAction("Yes")]),
					]),
				]),
			);
			mount(Sheet({ defaultOpen: true }, [SheetContent([SheetTitle("Sheet")])]));
			mount(Drawer({ defaultOpen: true }, [DrawerContent([DrawerTitle("Drawer")])]));
			await settle();
		},
		expectSlots: ["dialog-content", "alert-dialog-content", "sheet-content", "drawer-content"],
	},
	"Popover, HoverCard and Tooltip": {
		render: async () => {
			mount(Popover({ defaultOpen: true }, [PopoverTrigger("Open"), PopoverContent("Popover body")]));
			mount(HoverCard({ defaultOpen: true }, [HoverCardTrigger("Hover"), HoverCardContent("Card body")]));
			mount(
				TooltipProvider([Tooltip({ defaultOpen: true }, [TooltipTrigger("Tip"), TooltipContent("Tooltip text")])]),
			);
			await settle();
		},
		expectSlots: ["popover-content", "hover-card-content", "tooltip-content"],
	},
	DropdownMenu: {
		render: async () => {
			mount(
				DropdownMenu({ defaultOpen: true }, [
					DropdownMenuTrigger("Menu"),
					DropdownMenuContent([
						DropdownMenuItem("Item"),
						DropdownMenuCheckboxItem({ checked: true }, "Checked"),
						DropdownMenuRadioGroup({ value: "a" }, [DropdownMenuRadioItem({ value: "a" }, "A")]),
						DropdownMenuSub([DropdownMenuSubTrigger("More")]),
					]),
				]),
			);
			await settle();
		},
		expectSlots: ["dropdown-menu-content", "dropdown-menu-checkbox-item", "dropdown-menu-radio-item", "dropdown-menu-sub-trigger"],
	},
	ContextMenu: {
		render: async () => {
			const root = mount(
				ContextMenu([
					ContextMenuTrigger("Right-click"),
					ContextMenuContent([
						ContextMenuItem("Item"),
						ContextMenuCheckboxItem({ checked: true }, "Checked"),
						ContextMenuRadioGroup({ value: "a" }, [ContextMenuRadioItem({ value: "a" }, "A")]),
						ContextMenuSub([ContextMenuSubTrigger("More")]),
					]),
				]),
			);
			root
				.querySelector("[data-slot=context-menu-trigger]")
				?.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 5, clientY: 5 }));
			await settle();
		},
		expectSlots: ["context-menu-content", "context-menu-checkbox-item", "context-menu-radio-item", "context-menu-sub-trigger"],
	},
	Menubar: {
		render: async () => {
			const root = mount(
				Menubar([
					MenubarMenu([
						MenubarTrigger("File"),
						MenubarContent([
							MenubarItem("New"),
							MenubarCheckboxItem({ checked: true }, "Checked"),
							MenubarRadioGroup({ value: "a" }, [MenubarRadioItem({ value: "a" }, "A")]),
							MenubarSub([MenubarSubTrigger("More")]),
						]),
					]),
				]),
			);
			click(root.querySelector("[data-slot=menubar-trigger]"));
			await settle();
		},
		expectSlots: ["menubar-content", "menubar-checkbox-item", "menubar-radio-item", "menubar-sub-trigger"],
	},
	Select: {
		render: async () => {
			const root = mount(
				Select({ defaultValue: "a" }, [
					SelectTrigger([SelectValue({ placeholder: "Pick" })]),
					SelectContent([
						SelectScrollUpButton(),
						SelectItem({ value: "a" }, "A"),
						SelectItem({ value: "b" }, "B"),
						SelectScrollDownButton(),
					]),
				]),
			);
			click(root.querySelector("[data-slot=select-trigger]"));
			await settle();
		},
		expectSlots: ["select-trigger", "select-content", "select-item"],
	},
	Combobox: {
		render: async () => {
			mount(
				Combobox({ defaultOpen: true, defaultValue: "a" }, [
					ComboboxInput({ showClear: true }),
					ComboboxContent([ComboboxList([ComboboxItem({ value: "a" }, "A"), ComboboxItem({ value: "b" }, "B")])]),
				]),
			);
			mount(
				Combobox({ multiple: true, defaultValue: ["a"] }, [
					ComboboxChips([ComboboxChip({ value: "a" }, "A"), ComboboxChipsInput({})]),
					ComboboxContent([ComboboxList([ComboboxItem({ value: "a" }, "A")])]),
				]),
			);
			await settle();
		},
		expectSlots: ["combobox-trigger-icon", "combobox-content", "combobox-item", "combobox-chip"],
	},
	Command: {
		render: async () => {
			mount(
				CommandDialog({ defaultOpen: true }, [
					CommandInput({ placeholder: "Search" }),
					CommandList([CommandGroup({ heading: "Group" }, [CommandItem("Item")])]),
				]),
			);
			await settle();
		},
		expectSlots: ["command-input", "command-item"],
	},
	NavigationMenu: {
		render: async () => {
			const root = mount(
				NavigationMenu([
					NavigationMenuList([
						NavigationMenuItem([
							NavigationMenuTrigger("Docs"),
							NavigationMenuContent([NavigationMenuLink({ href: "#" }, "Intro")]),
						]),
					]),
				]),
			);
			click(root.querySelector("[data-slot=navigation-menu-trigger]"));
			await settle();
		},
		expectSlots: ["navigation-menu-trigger", "navigation-menu-content"],
	},
	"Carousel, Calendar, Tabs, ScrollArea, Resizable": {
		render: async () => {
			mount(Carousel([CarouselContent([CarouselItem("1"), CarouselItem("2")]), CarouselPrevious(), CarouselNext()]));
			mount(Calendar({ defaultMonth: new Date(2026, 0, 1), captionLayout: "dropdown" }));
			mount(Tabs({ defaultValue: "a" }, [TabsList([TabsTrigger({ value: "a" }, "A")]), TabsContent({ value: "a" }, "Panel")]));
			mount(ScrollArea("Long content"));
			mount(
				ResizablePanelGroup({ direction: "horizontal" }, [
					ResizablePanel("Left"),
					ResizableHandle({ withHandle: true }),
					ResizablePanel("Right"),
				]),
			);
			await settle();
		},
		expectSlots: ["carousel-previous", "calendar", "tabs-trigger", "resizable-handle"],
	},
	Sidebar: {
		render: async () => {
			mount(
				SidebarProvider([
					Sidebar([
						SidebarContent([
							SidebarMenu([SidebarMenuItem([SidebarMenuButton({ href: "#", isActive: true }, "Home")])]),
						]),
						SidebarRail(),
					]),
					SidebarTrigger(),
				]),
			);
			await settle();
		},
		expectSlots: ["sidebar", "sidebar-trigger", "sidebar-rail"],
	},
	"Sidebar on a phone, sheet open": {
		render: async () => {
			window.matchMedia = ((query: string) => ({
				matches: true,
				media: query,
				addEventListener: () => {},
				removeEventListener: () => {},
				addListener: () => {},
				removeListener: () => {},
			})) as unknown as typeof window.matchMedia;
			const root = mount(
				SidebarProvider([
					Sidebar({ mobileTitle: "Menú", mobileDescription: "Navegación" }, [
						SidebarContent([SidebarMenu([SidebarMenuItem([SidebarMenuButton("Home")])])]),
					]),
					SidebarTrigger({ label: "Abrir menú" }),
				]),
			);
			await settle();
			click(root.querySelector("[data-slot=sidebar-trigger]"));
			await settle();
			// The sheet's title and description are visually hidden, for screen readers only.
			const sheet = document.querySelector('[data-mobile="true"]');
			expect(sheet, "the mobile sheet is open").not.toBeNull();
			expect(exposedText(sheet as Element)).toEqual(expect.arrayContaining(["Menú", "Navegación", "Home"]));
		},
		expectSlots: ["sidebar-trigger", "sidebar"],
	},
	Toaster: {
		render: async () => {
			mount(Toaster({ closeButton: true }));
			for (const variant of ["default", "success", "error", "warning", "info", "loading"] as const)
				toast({ title: variant, description: "Toast text", variant });
			await settle();
		},
		expectSlots: ["toaster", "toast", "toast-icon", "toast-close"],
	},
};

describe("hidden and decorative content, rendered", () => {
	for (const [name, c] of Object.entries(cases)) {
		it(`${name}: nothing meaningful is aria-hidden, nothing decorative is exposed`, async () => {
			await c.render();
			for (const slot of c.expectSlots) {
				expect(document.querySelector(`[data-slot="${slot}"]`), `rendered ${slot}`).not.toBeNull();
			}
			expect(issues()).toEqual([]);
		});
	}
});

describe("BreadcrumbEllipsis label", () => {
	const build = (label?: string | (() => string)) =>
		mount(
			Breadcrumb([
				BreadcrumbList([
					BreadcrumbItem([BreadcrumbLink({ href: "/" }, "Home")]),
					BreadcrumbSeparator(),
					BreadcrumbItem([BreadcrumbEllipsis(label === undefined ? {} : { label })]),
				]),
			]),
		);
	const parts = (root: Element) => {
		const ellipsis = root.querySelector<HTMLElement>("[data-slot=breadcrumb-ellipsis]");
		const label = ellipsis?.querySelector<HTMLElement>(".sr-only");
		const icon = ellipsis?.querySelector("svg");
		if (!ellipsis || !label || !icon) throw new Error("BreadcrumbEllipsis markup changed");
		return { ellipsis, label, icon };
	};

	it("exposes the default label once, and the separator stays hidden", () => {
		const root = build();
		expect(isExposed(parts(root).label)).toBe(true);
		expect(exposedText(root)).toEqual(["Home", "More"]);
		const separator = root.querySelector("[data-slot=breadcrumb-separator]");
		expect(separator?.getAttribute("aria-hidden")).toBe("true");
	});

	it("exposes a custom translated label once, and follows a getter", async () => {
		expect(exposedText(build("Más"))).toEqual(["Home", "Más"]);
		document.body.replaceChildren();
		const [lang, setLang] = signal<"en" | "es">("es");
		const root = build(() => (lang() === "es" ? "Más" : "More"));
		expect(exposedText(root)).toEqual(["Home", "Más"]);
		setLang("en");
		await settle();
		expect(exposedText(root)).toEqual(["Home", "More"]);
	});

	it("hides only the icon; no ancestor of the label is aria-hidden", () => {
		const root = build("Más");
		const { ellipsis, label, icon } = parts(root);
		expect(icon.getAttribute("aria-hidden")).toBe("true");
		expect(isExposed(icon)).toBe(false);
		for (let el: Element | null = label; el; el = el.parentElement) {
			expect(el.getAttribute("aria-hidden"), el.outerHTML.slice(0, 80)).not.toBe("true");
		}
		// One name, from the text: no aria-label or role on the wrapper.
		expect(ellipsis.hasAttribute("aria-label")).toBe(false);
		expect(ellipsis.hasAttribute("role")).toBe(false);
	});

	it("keeps its classes", () => {
		const { ellipsis, label, icon } = parts(build());
		expect(ellipsis.className).toBe("flex size-9 items-center justify-center");
		expect(icon.getAttribute("class")).toBe("size-4");
		expect(label.className).toBe("sr-only");
	});
});

describe("BreadcrumbEllipsis after adopt hydration", () => {
	type HydrateInTest = (
		html: string,
		app: () => Node,
		options: { strategy: "adopt" },
	) => Promise<{ container: HTMLElement; mismatches: unknown[]; cleanup(): void }>;
	const hydrateInTest = (testing as unknown as { hydrateInTest?: HydrateInTest }).hydrateInTest;
	const supported = typeof ssr.renderToStringAsync === "function" && typeof hydrateInTest === "function";

	it.skipIf(!supported)("adopts with no mismatch and exposes the label, with the icon hidden", async () => {
		const [lang, setLang] = signal<"en" | "es">("es");
		const app = () =>
			Breadcrumb([BreadcrumbList([BreadcrumbItem([BreadcrumbEllipsis({ label: () => (lang() === "es" ? "Más" : "More") })])])]);
		const { html } = await ssr.renderToStringAsync(app, { hydration: "adopt" });
		const report = await (hydrateInTest as HydrateInTest)(html, app, { strategy: "adopt" });
		try {
			expect(report.mismatches).toEqual([]);
			await settle();
			expect(exposedText(report.container)).toEqual(["Más"]);
			expect(auditHiddenContent(report.container)).toEqual([]);
			setLang("en");
			await settle();
			expect(exposedText(report.container)).toEqual(["More"]);
		} finally {
			report.cleanup();
		}
	});
});

describe("the audit helper itself", () => {
	const fixture = (html: string) => {
		const host = document.createElement("div");
		host.innerHTML = html;
		document.body.appendChild(host);
		return host;
	};
	const rules = (host: Element) => auditHiddenContent(host).map((i) => i.rule);

	it("reports sr-only text, a focusable control, a name and a live region inside aria-hidden", () => {
		const host = fixture(
			'<span aria-hidden="true"><span class="sr-only">More</span><button>Go</button>' +
				'<span aria-label="Named">x</span><div role="status">Saved</div></span>',
		);
		expect(rules(host)).toEqual(["sr-only-hidden", "focusable-hidden", "named-hidden", "live-region-hidden"]);
	});

	it("does not count aria-hidden=false under a hidden ancestor as exposed, and reports it", () => {
		const host = fixture('<div aria-hidden="true"><span aria-hidden="false" class="sr-only">Label</span></div>');
		expect(isExposed(host.querySelector(".sr-only") as Element)).toBe(false);
		expect(rules(host)).toEqual(["sr-only-hidden", "aria-hidden-false"]);
	});

	it("reports an unnamed exposed icon, and accepts a hidden or labelled one", () => {
		expect(rules(fixture("<button><svg></svg>Save</button>"))).toEqual(["icon-exposed"]);
		expect(rules(fixture('<button><svg aria-hidden="true"></svg>Save</button>'))).toEqual([]);
		expect(rules(fixture('<svg role="img" aria-label="Logo"></svg>'))).toEqual([]);
	});

	it("leaves out-of-tab-order hidden inputs alone (the form bridge inputs)", () => {
		const host = fixture('<input type="checkbox" aria-hidden="true" tabindex="-1">');
		expect(rules(host)).toEqual([]);
	});

	it("reads text the way a screen reader gets it", () => {
		const host = fixture('<p>Visible <span class="sr-only">for readers</span><span aria-hidden="true">*</span></p>');
		expect(exposedText(host)).toEqual(["Visible", "for readers"]);
	});
});
