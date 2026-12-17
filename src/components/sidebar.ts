import { cva } from "class-variance-authority";
import {
	a as aTag,
	button as buttonTag,
	createId,
	div,
	li,
	main as mainTag,
	type NodeChildren,
	registerDisposer,
	signal,
	span,
	ul,
} from "sibujs";
import { PanelLeftIcon } from "../icons";
import { bindControlled } from "../lib/controlled";
import {
	deferOwned,
	inServerRender,
	nodeOwner,
	ownedEffect,
} from "../lib/lifecycle";
import { cn, cnReactive, variantClass } from "../lib/utils";
import { Button } from "./button";
import { Input } from "./input";
import { Separator } from "./separator";
import {
	Sheet,
	SheetContent,
	SheetDescription,
	SheetHeader,
	SheetTitle,
} from "./sheet";
import { Skeleton } from "./skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "./tooltip";
import {
	type BaseProps,
	type ElementWithContext,
	normalizeArgs,
} from "./types";

// ── Constants ────────────────────────────────────────────────────────────────

const SIDEBAR_COOKIE_NAME = "sidebar_state";
const SIDEBAR_COOKIE_MAX_AGE = 60 * 60 * 24 * 7;
const SIDEBAR_WIDTH = "16rem";
const SIDEBAR_WIDTH_MOBILE = "18rem";
const SIDEBAR_WIDTH_ICON = "3rem";
const SIDEBAR_KEYBOARD_SHORTCUT = "b";
const SIDEBAR_CSS_VARS = {
	"--sidebar-width": SIDEBAR_WIDTH,
	"--sidebar-width-icon": SIDEBAR_WIDTH_ICON,
} as Record<string, string>;

// ── SidebarProvider ──────────────────────────────────────────────────────────

export interface SidebarProviderProps extends BaseProps {
	defaultOpen?: boolean;
	/** Accepts a getter so a parent signal can drive the sidebar reactively. */
	open?: boolean | (() => boolean);
	onOpenChange?: (open: boolean) => void;
	/**
	 * Name of the cookie the provider writes the desktop open state to
	 * (`"true"` / `"false"`, path `/`, 7 days, `SameSite=Lax`) whenever the
	 * sidebar is opened or closed. Defaults to `"sidebar_state"`; `false` writes
	 * no cookie. The provider never reads the cookie: pass the stored value as
	 * `defaultOpen` (for example from the request on the server). An empty
	 * name is treated like `false`.
	 */
	cookieName?: string | false;
	/**
	 * Key that toggles the sidebar together with Ctrl (or ⌘ on macOS),
	 * compared with `KeyboardEvent.key`. Defaults to `"b"` (Ctrl/⌘+B); `false`
	 * installs no keyboard listener. The listener is on `window` and is removed
	 * when the provider is disposed.
	 */
	keyboardShortcut?: string | false;
}

export function SidebarProvider(
	first?: SidebarProviderProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<SidebarProviderProps>(first, second);
	const {
		class: className,
		defaultOpen = true,
		open: controlledOpen,
		onOpenChange,
		cookieName = SIDEBAR_COOKIE_NAME,
		keyboardShortcut = SIDEBAR_KEYBOARD_SHORTCUT,
		nodes,
		style,
		...rest
	} = props;

	const [isOpen, setIsOpen, isControlled, stopControlled] =
		bindControlled<boolean>(controlledOpen, defaultOpen);
	const [isMobile, setIsMobile] = signal(false);
	const [openMobile, setOpenMobile] = signal(false);

	const el = div({
		"data-slot": "sidebar-wrapper",
		class: cnReactive(
			"group/sidebar-wrapper flex min-h-svh w-full has-data-[variant=inset]:bg-sidebar",
			className,
		),
		style: {
			...SIDEBAR_CSS_VARS,
			...(typeof style === "object" &&
			style !== null &&
			!Array.isArray(style) &&
			typeof style !== "function"
				? (style as Record<string, string>)
				: {}),
		} as Record<string, string>,
		nodes,
		...rest,
	}) as HTMLElement;

	// The controlled-prop subscription dies with this element.
	nodeOwner(el).add(stopControlled);

	const setOpen = (value: boolean) => {
		if (!isControlled) setIsOpen(value);
		onOpenChange?.(value);
		if (!cookieName || typeof document === "undefined") return;
		// Security: add `SameSite=Lax` (protects against CSRF) and `Secure`
		// when the page is loaded over HTTPS. `HttpOnly` cannot be set from
		// JavaScript — only servers can emit that flag. The sidebar state
		// is non-sensitive (just open/closed), but defense-in-depth.
		const isHttps =
			typeof location !== "undefined" && location.protocol === "https:";
		const secureFlag = isHttps ? "; Secure" : "";
		// biome-ignore lint/suspicious/noDocumentCookie: intentional cookie for sidebar state persistence
		document.cookie = `${encodeURIComponent(cookieName)}=${value}; path=/; max-age=${SIDEBAR_COOKIE_MAX_AGE}; SameSite=Lax${secureFlag}`;
	};

	const toggleSidebar = () => {
		if (isMobile()) {
			setOpenMobile(!openMobile());
		} else {
			setOpen(!isOpen());
		}
	};

	// Expose context
	(el as ElementWithContext).__sidebar = {
		state: () => (isOpen() ? "expanded" : "collapsed"),
		isOpen,
		setOpen,
		isMobile,
		openMobile,
		setOpenMobile,
		toggleSidebar,
	};

	// Reactive data-sidebar-state
	deferOwned(el, () => {
		ownedEffect(
			el,
			() => {
				el.setAttribute(
					"data-sidebar-state",
					isOpen() ? "expanded" : "collapsed",
				);
			},
			{ server: true },
		);
	});

	// Mobile breakpoint detection + keyboard shortcut — all cleanup tied
	// to the element's disposer so the listeners go away when the
	// SidebarProvider is unmounted.
	// Not during a server render, even one with a browser-like DOM registered:
	// there is no viewport to match and no keyboard to listen to.
	if (typeof window !== "undefined" && !inServerRender()) {
		// 767px, not 768px: Tailwind's `md` variant starts at min-width 768px,
		// so at exactly 768px the provider must report desktop, matching the
		// `md:` classes that show the desktop sidebar.
		const mql = window.matchMedia("(max-width: 767px)");
		setIsMobile(mql.matches);
		const onMqlChange = (e: MediaQueryListEvent) => setIsMobile(e.matches);
		mql.addEventListener("change", onMqlChange);

		// Keyboard shortcut: Ctrl/Cmd+B by default, or none with `false`.
		const handleKeyDown = (event: KeyboardEvent) => {
			if (event.key === keyboardShortcut && (event.metaKey || event.ctrlKey)) {
				event.preventDefault();
				toggleSidebar();
			}
		};
		if (keyboardShortcut !== false)
			window.addEventListener("keydown", handleKeyDown);

		registerDisposer(el, () => {
			mql.removeEventListener("change", onMqlChange);
			if (keyboardShortcut !== false)
				window.removeEventListener("keydown", handleKeyDown);
		});
	}

	return el;
}

// ── useSidebar (DOM-based context access) ────────────────────────────────────

export function useSidebar(el: HTMLElement) {
	const provider = el.closest("[data-slot=sidebar-wrapper]");
	if (!provider)
		throw new Error("useSidebar must be used within a SidebarProvider.");
	return (provider as ElementWithContext).__sidebar;
}

// ── Sidebar ──────────────────────────────────────────────────────────────────

export interface SidebarProps extends BaseProps {
	side?: "left" | "right";
	variant?: "sidebar" | "floating" | "inset";
	collapsible?: "offcanvas" | "icon" | "none";
	/**
	 * Title of the mobile sheet, read by assistive tech only (it is visually
	 * hidden). Defaults to `"Sidebar"`. A getter (a translated label) stays
	 * reactive. Not used with `collapsible: "none"`, which has no mobile sheet.
	 */
	mobileTitle?: string | (() => string);
	/**
	 * Description of the mobile sheet, read by assistive tech only. Defaults to
	 * `"Displays the mobile sidebar."`. A getter stays reactive. Not used with
	 * `collapsible: "none"`.
	 */
	mobileDescription?: string | (() => string);
}

/**
 * A sidebar that does not collapse: what `Sidebar({ collapsible: "none" })`
 * renders, as its own function.
 *
 * `Sidebar` decides at run time whether it needs the mobile `Sheet`, so a
 * bundler has to keep the Sheet (and the dialog machinery under it) for every
 * app that calls `Sidebar`. An app whose sidebar never collapses can call
 * `SidebarStatic` instead: it does not reference the Sheet, so a bundler drops
 * it when nothing else uses it. Same markup, same props (minus `collapsible`,
 * `side`, `variant` and the mobile labels, which only apply to a collapsible
 * sidebar).
 */
export function SidebarStatic(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;
	return div({
		"data-slot": "sidebar",
		class: cnReactive(
			"flex h-full w-(--sidebar-width) flex-col bg-sidebar text-sidebar-foreground",
			className,
		),
		nodes,
		...rest,
	}) as HTMLElement;
}

/**
 * The application sidebar. On desktop it is a fixed panel that collapses
 * (`collapsible: "offcanvas"` slides it out, `"icon"` shrinks it to icons);
 * below 768px it moves into a `Sheet`. `collapsible: "none"` renders a plain
 * panel; see {@link SidebarStatic} for the same panel without the Sheet in
 * the bundle.
 */
export function Sidebar(
	first?: SidebarProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<SidebarProps>(first, second);
	const {
		class: className,
		side = "left",
		variant = "sidebar",
		collapsible = "offcanvas",
		mobileTitle = "Sidebar",
		mobileDescription = "Displays the mobile sidebar.",
		nodes,
		...rest
	} = props;

	if (collapsible === "none") {
		return SidebarStatic({ class: className, nodes, ...rest });
	}

	// Inner sidebar content wrapper
	const inner = div({
		"data-sidebar": "sidebar",
		"data-slot": "sidebar-inner",
		class:
			"flex h-full w-full flex-col bg-sidebar group-data-[variant=floating]:rounded-lg group-data-[variant=floating]:border group-data-[variant=floating]:border-sidebar-border group-data-[variant=floating]:shadow-sm",
		nodes,
	}) as HTMLElement;

	// Gap element
	const gapEl = div({
		"data-slot": "sidebar-gap",
		class: cn(
			"relative w-(--sidebar-width) bg-transparent transition-[width] duration-200 ease-linear",
			"group-data-[collapsible=offcanvas]:w-0",
			"group-data-[side=right]:rotate-180",
			variant === "floating" || variant === "inset"
				? "group-data-[collapsible=icon]:w-[calc(var(--sidebar-width-icon)+(--spacing(4)))]"
				: "group-data-[collapsible=icon]:w-(--sidebar-width-icon)",
		),
	}) as HTMLElement;

	// Container (fixed)
	const containerEl = div(
		{
			"data-slot": "sidebar-container",
			class: cnReactive(
				"fixed inset-y-0 z-10 hidden h-svh w-(--sidebar-width) transition-[left,right,width] duration-200 ease-linear md:flex",
				side === "left"
					? "left-0 group-data-[collapsible=offcanvas]:left-[calc(var(--sidebar-width)*-1)]"
					: "right-0 group-data-[collapsible=offcanvas]:right-[calc(var(--sidebar-width)*-1)]",
				variant === "floating" || variant === "inset"
					? "p-2 group-data-[collapsible=icon]:w-[calc(var(--sidebar-width-icon)+(--spacing(4))+2px)]"
					: "group-data-[collapsible=icon]:w-(--sidebar-width-icon) group-data-[side=left]:border-r group-data-[side=right]:border-l",
				className,
			),
			...rest,
		},
		[inner],
	) as HTMLElement;

	// Desktop sidebar wrapper
	const sidebarEl = div(
		{
			"data-slot": "sidebar",
			"data-side": side,
			"data-variant": variant,
			"data-collapsible": "",
			class: "group peer hidden text-sidebar-foreground md:block",
		},
		[gapEl, containerEl],
	) as HTMLElement;

	// Mobile sidebar (Sheet) — created eagerly so SheetContent's
	// microtask can set up before any open/close calls.
	// Instead of cloneNode (which loses event listeners and reactive bindings),
	// we move the actual `inner` element between desktop and mobile containers.
	const mobileInnerHost = div({
		class: "flex h-full w-full flex-col",
	}) as HTMLElement;

	const mobileSheet = Sheet(
		{
			onOpenChange: (open: boolean) => {
				// Sync back to provider (set up in the deferred wiring below)
				mobileOnOpenChange?.(open);
			},
		},
		[
			SheetContent(
				{
					"data-sidebar": "sidebar",
					"data-slot": "sidebar",
					"data-mobile": "true",
					class:
						"w-(--sidebar-width) bg-sidebar p-0 text-sidebar-foreground [&>button]:hidden",
					style: {
						"--sidebar-width": SIDEBAR_WIDTH_MOBILE,
					} as Record<string, string>,
					side,
				},
				[
					SheetHeader(
						{
							class: "sr-only",
						},
						[
							SheetTitle({}, mobileTitle),
							SheetDescription({}, mobileDescription),
						],
					),
					mobileInnerHost,
				],
			),
		],
	) as HTMLElement;

	const mobileSheetCtx = (mobileSheet as ElementWithContext).__sheet;
	let mobileOnOpenChange: ((open: boolean) => void) | null = null;

	// Bind reactive state after mount
	deferOwned(sidebarEl, () => {
		const providerEl = sidebarEl.closest("[data-slot=sidebar-wrapper]");
		if (!providerEl) return;
		const ctx = (providerEl as ElementWithContext).__sidebar;
		if (!ctx) return;

		// Wire up the onOpenChange callback
		mobileOnOpenChange = (open: boolean) => ctx.setOpenMobile(open);

		// Insert mobile sheet into DOM (before desktop sidebar)
		sidebarEl.parentElement?.insertBefore(mobileSheet, sidebarEl);

		// Desktop: reactive data-state and data-collapsible
		ownedEffect(
			sidebarEl,
			() => {
				const state = ctx.isOpen() ? "expanded" : "collapsed";
				sidebarEl.setAttribute("data-state", state);
				sidebarEl.setAttribute(
					"data-collapsible",
					state === "collapsed" ? collapsible : "",
				);
			},
			{ server: true },
		);

		// Mobile: sync sheet open state with provider's openMobile signal
		if (mobileSheetCtx) {
			ownedEffect(sidebarEl, () => {
				const mobileOpen = ctx.openMobile();
				if (mobileOpen && !mobileSheetCtx?.isOpen()) {
					// Move inner content to mobile sheet
					mobileInnerHost.appendChild(inner);
					mobileSheetCtx?.open();
				} else if (!mobileOpen && mobileSheetCtx?.isOpen()) {
					mobileSheetCtx?.close();
					// Move inner content back to desktop container
					containerEl.appendChild(inner);
				}
			});
		}
	});

	return sidebarEl;
}

// ── SidebarTrigger ───────────────────────────────────────────────────────────

export interface SidebarTriggerProps extends BaseProps {
	/**
	 * Accessible name of the button, rendered as visually hidden text.
	 * Defaults to `"Toggle Sidebar"`. A getter (a translated label) stays
	 * reactive.
	 */
	label?: string | (() => string);
}

export function SidebarTrigger(
	first?: SidebarTriggerProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<SidebarTriggerProps>(first, second);
	const {
		class: className,
		label = "Toggle Sidebar",
		nodes,
		on,
		...rest
	} = props;

	return Button(
		{
			"data-slot": "sidebar-trigger",
			"data-sidebar": "trigger",
			variant: "ghost",
			size: "icon",
			class: cnReactive("size-7", className),
			on: {
				...(on as Record<string, (ev: Event) => void>),
				click: (ev: Event) => {
					const providerEl = (ev.currentTarget as HTMLElement).closest(
						"[data-slot=sidebar-wrapper]",
					);
					if (providerEl)
						(providerEl as ElementWithContext).__sidebar?.toggleSidebar();
					(on as Record<string, (ev: Event) => void>)?.click?.(ev);
				},
			},
			...rest,
		},
		[
			PanelLeftIcon({ class: "size-4", "aria-hidden": true }),
			span(
				{
					class: "sr-only",
				},
				label,
			),
			...((Array.isArray(nodes)
				? nodes
				: nodes != null
					? [nodes]
					: []) as Node[]),
		],
	) as HTMLElement;
}

// ── SidebarRail ──────────────────────────────────────────────────────────────

export interface SidebarRailProps extends BaseProps {
	/**
	 * Accessible name and tooltip of the rail (its `aria-label` and `title`).
	 * Defaults to `"Toggle Sidebar"`. A getter (a translated label) stays
	 * reactive.
	 */
	label?: string | (() => string);
}

export function SidebarRail(
	first?: SidebarRailProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<SidebarRailProps>(first, second);
	const { class: className, label = "Toggle Sidebar", on, ...rest } = props;
	return buttonTag({
		"data-slot": "sidebar-rail",
		"data-sidebar": "rail",
		type: "button",
		"aria-label": label,
		title: label,
		tabindex: "-1",
		class: cnReactive(
			"absolute inset-y-0 z-20 hidden w-4 -translate-x-1/2 transition-all ease-linear after:absolute after:inset-y-0 after:left-1/2 after:w-[2px] hover:after:bg-sidebar-border group-data-[side=left]:-right-4 group-data-[side=right]:left-0 sm:flex",
			"in-data-[side=left]:cursor-w-resize in-data-[side=right]:cursor-e-resize",
			"[[data-side=left][data-state=collapsed]_&]:cursor-e-resize [[data-side=right][data-state=collapsed]_&]:cursor-w-resize",
			"group-data-[collapsible=offcanvas]:translate-x-0 group-data-[collapsible=offcanvas]:after:left-full hover:group-data-[collapsible=offcanvas]:bg-sidebar",
			"[[data-side=left][data-collapsible=offcanvas]_&]:-right-2",
			"[[data-side=right][data-collapsible=offcanvas]_&]:-left-2",
			className,
		),
		on: {
			...(on as Record<string, (ev: Event) => void>),
			click: (ev: Event) => {
				const providerEl = (ev.currentTarget as HTMLElement).closest(
					"[data-slot=sidebar-wrapper]",
				);
				if (providerEl)
					(providerEl as ElementWithContext).__sidebar?.toggleSidebar();
				(on as Record<string, (ev: Event) => void>)?.click?.(ev);
			},
		},
		...rest,
	}) as HTMLElement;
}

// ── SidebarInset ─────────────────────────────────────────────────────────────

export function SidebarInset(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;
	return mainTag({
		"data-slot": "sidebar-inset",
		class: cnReactive(
			"relative flex w-full flex-1 flex-col bg-background",
			"md:peer-data-[variant=inset]:m-2 md:peer-data-[variant=inset]:ml-0 md:peer-data-[variant=inset]:rounded-xl md:peer-data-[variant=inset]:shadow-sm md:peer-data-[variant=inset]:peer-data-[state=collapsed]:ml-2",
			className,
		),
		nodes,
		...rest,
	}) as HTMLElement;
}

// ── SidebarInput ─────────────────────────────────────────────────────────────

export function SidebarInput(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, ...rest } = props;
	return Input({
		"data-slot": "sidebar-input",
		"data-sidebar": "input",
		class: cnReactive("h-8 w-full bg-background shadow-none", className),
		...rest,
	}) as HTMLElement;
}

// ── SidebarHeader ────────────────────────────────────────────────────────────

export function SidebarHeader(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;
	return div({
		"data-slot": "sidebar-header",
		"data-sidebar": "header",
		class: cnReactive("flex flex-col gap-2 p-2", className),
		nodes,
		...rest,
	}) as HTMLElement;
}

// ── SidebarFooter ────────────────────────────────────────────────────────────

export function SidebarFooter(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;
	return div({
		"data-slot": "sidebar-footer",
		"data-sidebar": "footer",
		class: cnReactive("flex flex-col gap-2 p-2", className),
		nodes,
		...rest,
	}) as HTMLElement;
}

// ── SidebarSeparator ─────────────────────────────────────────────────────────

export function SidebarSeparator(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, ...rest } = props;
	return Separator({
		"data-slot": "sidebar-separator",
		"data-sidebar": "separator",
		class: cnReactive("mx-2 w-auto bg-sidebar-border", className),
		...rest,
	}) as HTMLElement;
}

// ── SidebarContent ───────────────────────────────────────────────────────────

export function SidebarContent(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;
	return div({
		"data-slot": "sidebar-content",
		"data-sidebar": "content",
		class: cnReactive(
			"flex min-h-0 flex-1 flex-col gap-2 overflow-auto group-data-[collapsible=icon]:overflow-hidden",
			className,
		),
		nodes,
		...rest,
	}) as HTMLElement;
}

// ── SidebarGroup ─────────────────────────────────────────────────────────────

export function SidebarGroup(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;
	return div({
		"data-slot": "sidebar-group",
		"data-sidebar": "group",
		class: cnReactive("relative flex w-full min-w-0 flex-col p-2", className),
		nodes,
		...rest,
	}) as HTMLElement;
}

// ── SidebarGroupLabel ────────────────────────────────────────────────────────

export function SidebarGroupLabel(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;
	return div({
		"data-slot": "sidebar-group-label",
		"data-sidebar": "group-label",
		class: cnReactive(
			"flex h-8 shrink-0 items-center rounded-md px-2 text-xs font-medium text-sidebar-foreground/70 ring-sidebar-ring outline-hidden transition-[margin,opacity] duration-200 ease-linear focus-visible:ring-2 [&>svg]:size-4 [&>svg]:shrink-0",
			"group-data-[collapsible=icon]:-mt-8 group-data-[collapsible=icon]:opacity-0",
			className,
		),
		nodes,
		...rest,
	}) as HTMLElement;
}

// ── SidebarGroupAction ───────────────────────────────────────────────────────

export function SidebarGroupAction(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, on, ...rest } = props;
	return buttonTag({
		"data-slot": "sidebar-group-action",
		"data-sidebar": "group-action",
		type: "button",
		class: cnReactive(
			"absolute top-3.5 right-3 flex aspect-square w-5 items-center justify-center rounded-md p-0 text-sidebar-foreground ring-sidebar-ring outline-hidden transition-transform hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 [&>svg]:size-4 [&>svg]:shrink-0",
			"after:absolute after:-inset-2 md:after:hidden",
			"group-data-[collapsible=icon]:hidden",
			className,
		),
		nodes,
		on,
		...rest,
	}) as HTMLElement;
}

// ── SidebarGroupContent ──────────────────────────────────────────────────────

export function SidebarGroupContent(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;
	return div({
		"data-slot": "sidebar-group-content",
		"data-sidebar": "group-content",
		class: cnReactive("w-full text-sm", className),
		nodes,
		...rest,
	}) as HTMLElement;
}

// ── SidebarMenu ──────────────────────────────────────────────────────────────

export function SidebarMenu(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;
	return ul({
		"data-slot": "sidebar-menu",
		"data-sidebar": "menu",
		class: cnReactive("flex w-full min-w-0 flex-col gap-1", className),
		nodes,
		...rest,
	}) as HTMLElement;
}

// ── SidebarMenuItem ──────────────────────────────────────────────────────────

export function SidebarMenuItem(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;
	return li({
		"data-slot": "sidebar-menu-item",
		"data-sidebar": "menu-item",
		class: cnReactive("group/menu-item relative", className),
		nodes,
		...rest,
	}) as HTMLElement;
}

// ── SidebarMenuButton ────────────────────────────────────────────────────────

/**
 * The classes of `SidebarMenuButton`, as a `cva` function, for styling another
 * element (a router link, say) like a sidebar menu button:
 * `sidebarMenuButtonVariants({ variant: "outline", size: "lg" })`.
 */
export const sidebarMenuButtonVariants = cva(
	"peer/menu-button flex w-full items-center gap-2 overflow-hidden rounded-md p-2 text-left text-sm ring-sidebar-ring outline-hidden transition-[width,height,padding] group-has-data-[sidebar=menu-action]/menu-item:pr-8 group-data-[collapsible=icon]:size-8! group-data-[collapsible=icon]:p-2! hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 active:bg-sidebar-accent active:text-sidebar-accent-foreground disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 data-[active=true]:bg-sidebar-accent data-[active=true]:font-medium data-[active=true]:text-sidebar-accent-foreground data-[state=open]:hover:bg-sidebar-accent data-[state=open]:hover:text-sidebar-accent-foreground [&>span:last-child]:truncate [&>svg]:size-4 [&>svg]:shrink-0",
	{
		variants: {
			variant: {
				default: "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
				outline:
					"bg-background shadow-[0_0_0_1px_hsl(var(--sidebar-border))] hover:bg-sidebar-accent hover:text-sidebar-accent-foreground hover:shadow-[0_0_0_1px_hsl(var(--sidebar-accent))]",
			},
			size: {
				default: "h-8 text-sm",
				sm: "h-7 text-xs",
				lg: "h-12 text-sm group-data-[collapsible=icon]:p-0!",
			},
		},
		defaultVariants: {
			variant: "default",
			size: "default",
		},
	},
);

export interface SidebarMenuButtonProps extends BaseProps {
	isActive?: boolean;
	/** `"default"` or `"outline"`, or a getter for one: the button restyles itself. */
	variant?: "default" | "outline" | (() => "default" | "outline");
	/**
	 * `"default"`, `"sm"` or `"lg"`, or a getter for one: the button restyles
	 * itself, and its `data-size` (which the menu's action and badge follow)
	 * updates with it.
	 */
	size?: "default" | "sm" | "lg" | (() => "default" | "sm" | "lg");
	tooltip?: string | Record<string, unknown>;
	/**
	 * Link mode: with `href` the button renders an `<a href>` (no `type`)
	 * instead of a `<button type="button">`, with the same classes, data
	 * attributes, tooltip and props. Set `"aria-current": "page"` yourself on
	 * the link to the current page. An empty string is a link too (`href=""`
	 * is the current page); only an omitted (or `null`) `href` gives a button.
	 */
	href?: string;
}

export function SidebarMenuButton(
	first?: SidebarMenuButtonProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<SidebarMenuButtonProps>(first, second);
	const {
		class: className,
		isActive = false,
		variant = "default",
		size = "default",
		tooltip,
		href,
		nodes,
		on,
		...rest
	} = props;

	// Same shape as SidebarMenuSubButton: an anchor with `href`, else a button
	// (whose attributes keep their order, so its markup is unchanged). `""` is
	// a valid (relative) URL, so only a missing `href` means button.
	const isLink = href != null;
	const btnProps: Record<string, unknown> = {
		"data-slot": "sidebar-menu-button",
		"data-sidebar": "menu-button",
		"data-size": size,
		"data-active": isActive ? "true" : "false",
		...(isLink ? {} : { type: "button" }),
		class: variantClass(
			sidebarMenuButtonVariants,
			{ variant, size },
			className,
		),
		nodes,
		on,
		...rest,
	};
	if (isLink) btnProps.href = href;
	const btn = (isLink ? aTag(btnProps) : buttonTag(btnProps)) as HTMLElement;

	if (!tooltip) return btn;

	const tooltipEl = Tooltip([
		TooltipTrigger([btn]),
		typeof tooltip === "string"
			? TooltipContent(
					{ side: "right", align: "center", portal: true },
					tooltip,
				)
			: TooltipContent({
					side: "right",
					align: "center",
					portal: true,
					...tooltip,
				}),
	]) as HTMLElement;

	// Gate tooltip opening on sidebar state. Wrapping `ctx.open` (instead of
	// toggling `display` on the content) avoids racing with TooltipContent's
	// own display effect, which would otherwise overwrite our override on
	// every hover.
	deferOwned(tooltipEl, () => {
		const providerEl = tooltipEl.closest("[data-slot=sidebar-wrapper]");
		if (!providerEl) return;
		const sidebarCtx = (providerEl as ElementWithContext).__sidebar;
		const tooltipCtx = (tooltipEl as ElementWithContext).__tooltip;
		if (!sidebarCtx || !tooltipCtx) return;
		const originalOpen = tooltipCtx.open;
		tooltipCtx.open = () => {
			if (sidebarCtx.state() !== "collapsed" || sidebarCtx.isMobile()) return;
			originalOpen();
		};
	});

	return tooltipEl;
}

// ── SidebarMenuAction ────────────────────────────────────────────────────────

export interface SidebarMenuActionProps extends BaseProps {
	showOnHover?: boolean;
}

export function SidebarMenuAction(
	first?: SidebarMenuActionProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<SidebarMenuActionProps>(first, second);
	const { class: className, showOnHover, nodes, on, ...rest } = props;
	return buttonTag({
		"data-slot": "sidebar-menu-action",
		"data-sidebar": "menu-action",
		type: "button",
		class: cnReactive(
			"absolute top-1.5 right-1 flex aspect-square w-5 items-center justify-center rounded-md p-0 text-sidebar-foreground ring-sidebar-ring outline-hidden transition-transform peer-hover/menu-button:text-sidebar-accent-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 [&>svg]:size-4 [&>svg]:shrink-0",
			"after:absolute after:-inset-2 md:after:hidden",
			"peer-data-[size=sm]/menu-button:top-1",
			"peer-data-[size=default]/menu-button:top-1.5",
			"peer-data-[size=lg]/menu-button:top-2.5",
			"group-data-[collapsible=icon]:hidden",
			showOnHover &&
				"group-focus-within/menu-item:opacity-100 group-hover/menu-item:opacity-100 peer-data-[active=true]/menu-button:text-sidebar-accent-foreground data-[state=open]:opacity-100 md:opacity-0",
			className,
		),
		nodes,
		on,
		...rest,
	}) as HTMLElement;
}

// ── SidebarMenuBadge ─────────────────────────────────────────────────────────

export function SidebarMenuBadge(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;
	return div({
		"data-slot": "sidebar-menu-badge",
		"data-sidebar": "menu-badge",
		class: cnReactive(
			"pointer-events-none absolute right-1 flex h-5 min-w-5 items-center justify-center rounded-md px-1 text-xs font-medium text-sidebar-foreground tabular-nums select-none",
			"peer-hover/menu-button:text-sidebar-accent-foreground peer-data-[active=true]/menu-button:text-sidebar-accent-foreground",
			"peer-data-[size=sm]/menu-button:top-1",
			"peer-data-[size=default]/menu-button:top-1.5",
			"peer-data-[size=lg]/menu-button:top-2.5",
			"group-data-[collapsible=icon]:hidden",
			className,
		),
		nodes,
		...rest,
	}) as HTMLElement;
}

// ── SidebarMenuSkeleton ──────────────────────────────────────────────────────

export interface SidebarMenuSkeletonProps extends BaseProps {
	showIcon?: boolean;
}

export function SidebarMenuSkeleton(
	first?: SidebarMenuSkeletonProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<SidebarMenuSkeletonProps>(first, second);
	const { class: className, showIcon = false, ...rest } = props;

	// Between 50% and 89%, varying per skeleton but derived from createId() — the
	// same sequence on the server and in the browser — rather than random, so the
	// server markup is what the browser builds.
	const n = Number(createId("sidebar-skeleton").split("-").pop());
	const width = `${50 + ((n * 37) % 40)}%`;

	const skeletonNodes: Node[] = [];
	if (showIcon) {
		skeletonNodes.push(
			Skeleton({
				class: "size-4 rounded-md",
				"data-sidebar": "menu-skeleton-icon",
			}) as Node,
		);
	}
	skeletonNodes.push(
		Skeleton({
			class: "h-4 max-w-(--skeleton-width) flex-1",
			"data-sidebar": "menu-skeleton-text",
			style: {
				"--skeleton-width": width,
			} as Record<string, string>,
		}) as Node,
	);

	return div(
		{
			"data-slot": "sidebar-menu-skeleton",
			"data-sidebar": "menu-skeleton",
			class: cnReactive(
				"flex h-8 items-center gap-2 rounded-md px-2",
				className,
			),
			...rest,
		},
		skeletonNodes,
	) as HTMLElement;
}

// ── SidebarMenuSub ───────────────────────────────────────────────────────────

export function SidebarMenuSub(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;
	return ul({
		"data-slot": "sidebar-menu-sub",
		"data-sidebar": "menu-sub",
		class: cnReactive(
			"mx-3.5 flex min-w-0 translate-x-px flex-col gap-1 border-l border-sidebar-border px-2.5 py-0.5",
			"group-data-[collapsible=icon]:hidden",
			className,
		),
		nodes,
		...rest,
	}) as HTMLElement;
}

// ── SidebarMenuSubItem ───────────────────────────────────────────────────────

export function SidebarMenuSubItem(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;
	return li({
		"data-slot": "sidebar-menu-sub-item",
		"data-sidebar": "menu-sub-item",
		class: cnReactive("group/menu-sub-item relative", className),
		nodes,
		...rest,
	}) as HTMLElement;
}

// ── SidebarMenuSubButton ─────────────────────────────────────────────────────

export interface SidebarMenuSubButtonProps extends BaseProps {
	isActive?: boolean;
	size?: "sm" | "md";
	/**
	 * With `href` (an empty string included) it renders an `<a href>`;
	 * without one, a `<button type="button">`.
	 */
	href?: string;
}

export function SidebarMenuSubButton(
	first?: SidebarMenuSubButtonProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<SidebarMenuSubButtonProps>(first, second);
	const {
		class: className,
		isActive = false,
		size = "md",
		href,
		nodes,
		on,
		...rest
	} = props;

	const isLink = href != null;
	const tag = isLink ? aTag : buttonTag;
	const tagProps: Record<string, unknown> = {
		"data-slot": "sidebar-menu-sub-button",
		"data-sidebar": "menu-sub-button",
		"data-size": size,
		"data-active": isActive ? "true" : "false",
		class: cnReactive(
			"flex h-7 min-w-0 -translate-x-px items-center gap-2 overflow-hidden rounded-md px-2 text-sidebar-foreground ring-sidebar-ring outline-hidden hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 active:bg-sidebar-accent active:text-sidebar-accent-foreground disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 [&>span:last-child]:truncate [&>svg]:size-4 [&>svg]:shrink-0 [&>svg]:text-sidebar-accent-foreground",
			"data-[active=true]:bg-sidebar-accent data-[active=true]:text-sidebar-accent-foreground",
			size === "sm" && "text-xs",
			size === "md" && "text-sm",
			"group-data-[collapsible=icon]:hidden",
			className,
		),
		nodes,
		on,
		...rest,
	};
	if (isLink) tagProps.href = href;
	else tagProps.type = "button";

	return tag(tagProps) as HTMLElement;
}
