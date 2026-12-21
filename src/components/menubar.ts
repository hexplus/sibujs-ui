import {
	button as buttonTag,
	dispose,
	div,
	type NodeChildren,
	signal,
	span,
} from "sibujs";
import { CheckIcon, ChevronRightIcon, CircleIcon } from "../icons";
import { bindControlled, bindGetterControlled } from "../lib/controlled";
import { createDismissableLayer } from "../lib/dismissable-layer";
import { type Flag, flagAttr, isOn } from "../lib/flag";
import {
	deferOwned,
	inServerRender,
	nodeOwner,
	ownedEffect,
} from "../lib/lifecycle";
import { cnReactive } from "../lib/utils";
import {
	type BaseProps,
	type ElementWithContext,
	normalizeArgs,
	toChildren,
} from "./types";

// ── Keyboard model ───────────────────────────────────────────────────────────
//
// The WAI-ARIA menubar pattern: on a trigger, ArrowLeft / ArrowRight move
// between menus and Enter / Space / ArrowDown (ArrowUp) open the menu on its
// first (last) item. Inside an open menu, ArrowDown / ArrowUp / Home / End
// move between items, Enter / Space activate the focused item, ArrowRight
// opens a submenu or moves to the next menu, ArrowLeft closes a submenu or
// moves to the previous menu, and Escape closes the innermost open menu and
// returns focus to what opened it.

type Handler = (ev: Event) => void;

const ITEM_SELECTOR =
	"[role=menuitem],[role=menuitemcheckbox],[role=menuitemradio]";
const PANEL_SELECTOR =
	"[data-slot=menubar-content],[data-slot=menubar-sub-content]";

/** Enabled items of one menu panel, in order (not those of nested panels). */
function panelItems(panel: Element): HTMLElement[] {
	return Array.from(panel.querySelectorAll<HTMLElement>(ITEM_SELECTOR)).filter(
		(item) =>
			!item.hasAttribute("data-disabled") &&
			item.closest(PANEL_SELECTOR) === panel,
	);
}

function focusItem(panel: Element, which: "first" | "last"): void {
	const items = panelItems(panel);
	(which === "first" ? items[0] : items[items.length - 1])?.focus();
}

/** Move focus inside a panel for ArrowDown / ArrowUp / Home / End. */
function moveFocus(panel: Element, key: string): void {
	const items = panelItems(panel);
	if (items.length === 0) return;
	const idx = items.indexOf(document.activeElement as HTMLElement);
	let next: number;
	if (key === "Home") next = 0;
	else if (key === "End") next = items.length - 1;
	else if (key === "ArrowDown")
		next = idx < 0 ? 0 : Math.min(idx + 1, items.length - 1);
	else next = idx < 0 ? items.length - 1 : Math.max(idx - 1, 0);
	items[next].focus();
}

/** The `slot` part of a menu (not one of a nested menu). */
function menuPart(menuEl: Element, slot: string): HTMLElement | null {
	for (const node of menuEl.querySelectorAll<HTMLElement>(
		`[data-slot=${slot}]`,
	)) {
		if (node.closest("[data-slot=menubar-menu]") === menuEl) return node;
	}
	return null;
}

/** Open a menu from the keyboard and focus its first (or last) item. */
function openMenuAndFocus(menuEl: Element, which: "first" | "last"): void {
	const ctx = (menuEl as ElementWithContext).__menubarMenu;
	if (!ctx) return;
	if (!ctx.isOpen()) ctx.open();
	const content = menuPart(menuEl, "menubar-content");
	if (content && ctx.isOpen()) focusItem(content, which);
}

/**
 * ArrowLeft / ArrowRight between the menubar's menus, wrapping. An open menu
 * hands over to the next one (opened on its first item); otherwise only the
 * focus moves to the next trigger.
 */
function moveToMenu(menuEl: Element, dir: 1 | -1): void {
	const bar = menuEl.closest("[data-slot=menubar]");
	if (!bar) return;
	const menus = Array.from(
		bar.querySelectorAll("[data-slot=menubar-menu]"),
	).filter((m) => m.closest("[data-slot=menubar]") === bar);
	const idx = menus.indexOf(menuEl);
	if (idx < 0 || menus.length < 2) return;
	const next = menus[(idx + dir + menus.length) % menus.length];
	const ctx = (menuEl as ElementWithContext).__menubarMenu;
	if (ctx?.isOpen()) {
		ctx.close();
		openMenuAndFocus(next, "first");
	} else {
		menuPart(next, "menubar-trigger")?.focus();
	}
}

/** Open the submenu a sub-trigger belongs to and focus its first item. */
function openSubAndFocus(subTrigger: HTMLElement): void {
	const subEl = subTrigger.closest("[data-slot=menubar-sub]");
	const ctx = (subEl as ElementWithContext | null)?.__menubarSub;
	if (!subEl || !ctx) return;
	ctx.open();
	const content = (subEl as ElementWithContext).__menubarSubContent as
		| HTMLElement
		| undefined;
	if (content) focusItem(content, "first");
}

function closeSubAndFocusTrigger(subEl: Element): void {
	(subEl as ElementWithContext).__menubarSub?.closeImmediate?.();
	subEl.querySelector<HTMLElement>("[data-slot=menubar-sub-trigger]")?.focus();
}

/**
 * Keys inside an open menu panel. `subEl` is set for a submenu panel. A key
 * handled here is `preventDefault()`ed, so the shared Escape layer and an
 * enclosing panel (a submenu rendered in place) leave it alone.
 */
function handlePanelKeydown(
	ev: KeyboardEvent,
	panel: HTMLElement,
	menuEl: Element | null,
	subEl: Element | null,
): void {
	if (ev.defaultPrevented) return;
	const item = (ev.target as Element).closest?.(
		ITEM_SELECTOR,
	) as HTMLElement | null;
	const onSubTrigger =
		item?.getAttribute("data-slot") === "menubar-sub-trigger";
	switch (ev.key) {
		case "ArrowDown":
		case "ArrowUp":
		case "Home":
		case "End":
			ev.preventDefault();
			moveFocus(panel, ev.key);
			return;
		case "Enter":
		case " ":
			if (!item || item.hasAttribute("data-disabled")) return;
			ev.preventDefault();
			if (onSubTrigger) {
				openSubAndFocus(item);
				return;
			}
			item.click();
			// An item that closed the menu hands focus back to its trigger.
			if (menuEl && !(menuEl as ElementWithContext).__menubarMenu?.isOpen())
				menuPart(menuEl, "menubar-trigger")?.focus();
			return;
		case "ArrowRight":
			ev.preventDefault();
			if (item && onSubTrigger) openSubAndFocus(item);
			else if (menuEl) moveToMenu(menuEl, 1);
			return;
		case "ArrowLeft":
			ev.preventDefault();
			if (subEl) closeSubAndFocusTrigger(subEl);
			else if (menuEl) moveToMenu(menuEl, -1);
			return;
		case "Escape":
			ev.preventDefault();
			if (subEl) closeSubAndFocusTrigger(subEl);
			else if (menuEl) {
				(menuEl as ElementWithContext).__menubarMenu?.close();
				menuPart(menuEl, "menubar-trigger")?.focus();
			}
			return;
	}
}

// ── Menubar ──────────────────────────────────────────────────────────────────

export function Menubar(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;
	return div({
		"data-slot": "menubar",
		role: "menubar",
		class: cnReactive(
			"flex h-9 items-center gap-1 rounded-md border bg-background p-1 shadow-xs",
			className,
		),
		nodes,
		...rest,
	}) as HTMLElement;
}

// ── MenubarMenu ──────────────────────────────────────────────────────────────

export interface MenubarMenuProps extends BaseProps {
	/** Accepts a getter so a parent signal can drive the menu reactively. */
	open?: boolean | (() => boolean);
	onOpenChange?: (open: boolean) => void;
}

export function MenubarMenu(
	first?: MenubarMenuProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<MenubarMenuProps>(first, second);
	const { open: controlledOpen, onOpenChange, nodes, ...rest } = props;
	const [isOpen, setIsOpen, isControlled, stopControlled] =
		bindControlled<boolean>(controlledOpen, false);

	const el = div({
		"data-slot": "menubar-menu",
		style: { position: "relative" },
		"data-state": () => (isOpen() ? "open" : "closed"),
		nodes,
		...rest,
	}) as HTMLElement;

	// The controlled-prop subscription dies with this element.
	nodeOwner(el).add(stopControlled);

	const closeAll = () => {
		// Close all sub-menus immediately
		el.querySelectorAll("[data-slot=menubar-sub]").forEach((sub) => {
			(sub as ElementWithContext).__menubarSub?.closeImmediate?.();
		});
		document
			.querySelectorAll("[data-slot=menubar-sub-content]")
			.forEach((sc) => {
				if ((sc as ElementWithContext).__menubarRoot === el) {
					(sc as HTMLElement).style.display = "none";
				}
			});
		if (!isControlled) setIsOpen(false);
		onOpenChange?.(false);
	};

	(el as ElementWithContext).__menubarMenu = {
		isOpen,
		open: () => {
			if (!isControlled) setIsOpen(true);
			onOpenChange?.(true);
		},
		close: closeAll,
		toggle: () => {
			if (isOpen()) closeAll();
			else {
				if (!isControlled) setIsOpen(true);
				onOpenChange?.(true);
			}
		},
	};

	return el as HTMLElement;
}

// ── MenubarTrigger ───────────────────────────────────────────────────────────

export function MenubarTrigger(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, on, ...rest } = props;

	const el = buttonTag({
		"data-slot": "menubar-trigger",
		type: "button",
		role: "menuitem",
		class: cnReactive(
			"flex items-center rounded-sm px-2 py-1 text-sm font-medium outline-hidden select-none focus:bg-accent focus:text-accent-foreground data-[state=open]:bg-accent data-[state=open]:text-accent-foreground",
			className,
		),
		nodes,
		on: {
			...on,
			click: (ev: Event) => {
				const menuEl = (ev.currentTarget as HTMLElement).closest(
					"[data-slot=menubar-menu]",
				);
				if (menuEl) (menuEl as ElementWithContext).__menubarMenu?.toggle();
				(on as Record<string, Handler>)?.click?.(ev);
			},
			keydown: (ev: Event) => {
				const kev = ev as KeyboardEvent;
				const menuEl = (ev.currentTarget as HTMLElement).closest(
					"[data-slot=menubar-menu]",
				);
				if (menuEl && !kev.defaultPrevented) {
					switch (kev.key) {
						case "ArrowRight":
						case "ArrowLeft":
							kev.preventDefault();
							moveToMenu(menuEl, kev.key === "ArrowRight" ? 1 : -1);
							break;
						case "ArrowDown":
						case "Enter":
						case " ":
							// Prevented, so the button's own click does not toggle
							// the menu straight back closed.
							kev.preventDefault();
							openMenuAndFocus(menuEl, "first");
							break;
						case "ArrowUp":
							kev.preventDefault();
							openMenuAndFocus(menuEl, "last");
							break;
					}
				}
				(on as Record<string, Handler>)?.keydown?.(ev);
			},
			keyup: (ev: Event) => {
				// Some browsers activate a button on the Space keyup; the keydown
				// already opened the menu.
				if ((ev as KeyboardEvent).key === " ") ev.preventDefault();
				(on as Record<string, Handler>)?.keyup?.(ev);
			},
		},
		...rest,
	}) as HTMLElement;

	deferOwned(el, () => {
		const menuEl = el.closest("[data-slot=menubar-menu]");
		if (menuEl) {
			const ctx = (menuEl as ElementWithContext).__menubarMenu;
			if (ctx) {
				ownedEffect(
					el,
					() => {
						el.setAttribute("data-state", ctx.isOpen() ? "open" : "closed");
					},
					{ server: true },
				);
			}
		}
	});

	return el;
}

// ── MenubarContent ───────────────────────────────────────────────────────────

export interface MenubarContentProps extends BaseProps {
	align?: "start" | "center" | "end";
	side?: "top" | "bottom";
	sideOffset?: number;
}

export function MenubarContent(
	first?: MenubarContentProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<MenubarContentProps>(first, second);
	const {
		class: className,
		align = "start",
		side = "bottom",
		sideOffset = 8,
		nodes,
		...rest
	} = props;

	const content = div({
		"data-slot": "menubar-content",
		role: "menu",
		class: cnReactive(
			"z-50 min-w-[12rem] overflow-hidden rounded-md border bg-popover p-1 text-popover-foreground shadow-md data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95",
			className,
		),
		style: {
			position: "absolute",
			...(side === "bottom" ? { top: `calc(100% + ${sideOffset}px)` } : {}),
			...(side === "top" ? { bottom: `calc(100% + ${sideOffset}px)` } : {}),
			...(align === "start" ? { left: "0" } : {}),
			...(align === "center"
				? { left: "50%", transform: "translateX(-50%)" }
				: {}),
			...(align === "end" ? { right: "0" } : {}),
		} as Record<string, string>,
		nodes,
		...rest,
	}) as HTMLElement;

	const handleOutsideClick = (ev: MouseEvent) => {
		const menuEl = content.closest("[data-slot=menubar-menu]");
		if (menuEl && !menuEl.contains(ev.target as Node)) {
			// Also check portaled sub-contents
			let insidePortaled = false;
			document
				.querySelectorAll("[data-slot=menubar-sub-content]")
				.forEach((sc) => {
					if ((sc as HTMLElement).contains(ev.target as Node))
						insidePortaled = true;
				});
			if (!insidePortaled)
				(menuEl as ElementWithContext).__menubarMenu?.close();
		}
	};

	content.addEventListener("keydown", (ev: KeyboardEvent) => {
		handlePanelKeydown(
			ev,
			content,
			content.closest("[data-slot=menubar-menu]"),
			null,
		);
	});

	deferOwned(content, (owner) => {
		const menuEl = content.closest("[data-slot=menubar-menu]");
		if (menuEl) {
			const ctx = (menuEl as ElementWithContext).__menubarMenu;
			if (ctx) {
				const escapeLayer = createDismissableLayer(() => ctx.close());
				const server = inServerRender();
				ownedEffect(
					content,
					() => {
						const open = ctx.isOpen();
						content.style.display = open ? "" : "none";
						content.setAttribute("data-state", open ? "open" : "closed");
						// A server render takes only the state.
						if (server) return;
						if (open) {
							document.addEventListener("mousedown", handleOutsideClick);
							escapeLayer.activate();
						} else {
							document.removeEventListener("mousedown", handleOutsideClick);
							escapeLayer.deactivate();
						}
					},
					{ server: true },
				);
				owner.add(() => {
					document.removeEventListener("mousedown", handleOutsideClick);
					escapeLayer.deactivate();
				});
			}
		}
	});

	return content;
}

// ── MenubarGroup ─────────────────────────────────────────────────────────────

export function MenubarGroup(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { nodes, ...rest } = props;
	return div({
		"data-slot": "menubar-group",
		role: "group",
		nodes,
		...rest,
	}) as HTMLElement;
}

// ── MenubarLabel ─────────────────────────────────────────────────────────────

export interface MenubarLabelProps extends BaseProps {
	inset?: boolean;
}

export function MenubarLabel(
	first?: MenubarLabelProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<MenubarLabelProps>(first, second);
	const { class: className, inset, nodes, ...rest } = props;
	return div({
		"data-slot": "menubar-label",
		"data-inset": inset,
		class: cnReactive(
			"px-2 py-1.5 text-sm font-medium data-[inset]:pl-8",
			className,
		),
		nodes,
		...rest,
	}) as HTMLElement;
}

// ── MenubarItem ──────────────────────────────────────────────────────────────

export interface MenubarItemProps extends BaseProps {
	inset?: boolean;
	variant?: "default" | "destructive";
	/** A boolean, or a getter the item follows reactively. */
	disabled?: Flag;
	onSelect?: () => void;
}

export function MenubarItem(
	first?: MenubarItemProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<MenubarItemProps>(first, second);
	const {
		class: className,
		inset,
		variant = "default",
		disabled,
		onSelect,
		nodes,
		on,
		...rest
	} = props;

	const el = div({
		"data-slot": "menubar-item",
		"data-inset": inset,
		"data-variant": variant,
		"data-disabled": flagAttr(disabled, ""),
		role: "menuitem",
		tabindex: flagAttr(disabled, undefined, "0"),
		class: cnReactive(
			"relative flex cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-hidden select-none focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50 data-[inset]:pl-8 data-[variant=destructive]:text-destructive data-[variant=destructive]:focus:bg-destructive/10 data-[variant=destructive]:focus:text-destructive dark:data-[variant=destructive]:focus:bg-destructive/20 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 [&_svg:not([class*='text-'])]:text-muted-foreground data-[variant=destructive]:*:[svg]:text-destructive!",
			className,
		),
		nodes,
		// Every `on` handler is forwarded; `click` is composed with the select.
		on: {
			...on,
			click: (ev: Event) => {
				if (isOn(disabled)) return;
				onSelect?.();
				// Close from root menu or portaled sub-content
				const menuEl =
					el.closest("[data-slot=menubar-menu]") ??
					(el.closest("[data-slot=menubar-sub-content]") as ElementWithContext)
						?.__menubarRoot;
				if (menuEl) (menuEl as ElementWithContext).__menubarMenu?.close();
				(on as Record<string, Handler>)?.click?.(ev);
			},
		},
		...rest,
	}) as HTMLElement;

	return el;
}

// ── MenubarSeparator ─────────────────────────────────────────────────────────

export function MenubarSeparator(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, ...rest } = props;
	return div({
		"data-slot": "menubar-separator",
		role: "separator",
		class: cnReactive("-mx-1 my-1 h-px bg-border", className),
		...rest,
	}) as HTMLElement;
}

// ── MenubarShortcut ──────────────────────────────────────────────────────────

export function MenubarShortcut(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;
	return span({
		"data-slot": "menubar-shortcut",
		class: cnReactive(
			"ml-auto text-xs tracking-widest text-muted-foreground",
			className,
		),
		nodes,
		...rest,
	}) as HTMLElement;
}

// ── MenubarCheckboxItem ──────────────────────────────────────────────────────

export interface MenubarCheckboxItemProps extends BaseProps {
	/**
	 * A plain boolean is the initial state: a click toggles it and reports
	 * through `onCheckedChange`. A getter makes the item controlled — it shows
	 * what the getter returns, and a click only calls `onCheckedChange`.
	 */
	checked?: boolean | (() => boolean);
	/** Initial state when uncontrolled — the explicit form of a plain `checked`. */
	defaultChecked?: boolean;
	onCheckedChange?: (checked: boolean) => void;
	/** A boolean, or a getter the item follows reactively. */
	disabled?: Flag;
}

export function MenubarCheckboxItem(
	first?: MenubarCheckboxItemProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<MenubarCheckboxItemProps>(first, second);
	const {
		class: className,
		checked,
		defaultChecked = false,
		onCheckedChange,
		disabled,
		nodes,
		on,
		...rest
	} = props;
	const [isChecked, setIsChecked, isControlled, stopControlled] =
		bindGetterControlled<boolean>(checked, defaultChecked);

	const el = div(
		{
			"data-slot": "menubar-checkbox-item",
			role: "menuitemcheckbox",
			"aria-checked": () => String(isChecked()),
			"data-disabled": flagAttr(disabled, ""),
			tabindex: flagAttr(disabled, undefined, "0"),
			class: cnReactive(
				"relative flex cursor-default items-center gap-2 rounded-xs py-1.5 pr-2 pl-8 text-sm outline-hidden select-none focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
				className,
			),
			on: {
				...on,
				click: (ev: Event) => {
					if (isOn(disabled)) return;
					const next = !isChecked();
					if (!isControlled) setIsChecked(next);
					onCheckedChange?.(next);
					(on as Record<string, (ev: Event) => void>)?.click?.(ev);
				},
			},
			...rest,
		},
		[
			span(
				{
					class:
						"pointer-events-none absolute left-2 flex size-3.5 items-center justify-center",
				},
				() =>
					isChecked()
						? [CheckIcon({ class: "size-4", "aria-hidden": true })]
						: [],
			),
			...toChildren(nodes),
		],
	) as HTMLElement;

	// The controlled-prop subscription dies with this element.
	nodeOwner(el).add(stopControlled);

	return el;
}

// ── MenubarRadioGroup ────────────────────────────────────────────────────────

export interface MenubarRadioGroupProps extends BaseProps {
	/**
	 * Controlled value. A plain string is a fixed value, as it has always been
	 * here: a click only calls `onValueChange`. A getter lets a parent signal
	 * drive it. Use `defaultValue` for an uncontrolled group.
	 */
	value?: string | (() => string);
	/** Initial value when uncontrolled. */
	defaultValue?: string;
	onValueChange?: (value: string) => void;
}

export function MenubarRadioGroup(
	first?: MenubarRadioGroupProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<MenubarRadioGroupProps>(first, second);
	const {
		value: controlledValue,
		defaultValue = "",
		onValueChange,
		nodes,
		...rest
	} = props;
	const [value, setValue, isControlled, stopControlled] =
		bindControlled<string>(controlledValue, defaultValue);

	const el = div({
		"data-slot": "menubar-radio-group",
		role: "group",
		nodes,
		...rest,
	}) as HTMLElement;

	(el as ElementWithContext).__menubarRadioGroup = {
		value,
		setValue: (v: string) => {
			if (!isControlled) setValue(v);
			onValueChange?.(v);
		},
	};

	// The controlled-prop subscription dies with this element.
	nodeOwner(el).add(stopControlled);

	return el;
}

// ── MenubarRadioItem ─────────────────────────────────────────────────────────

export interface MenubarRadioItemProps extends BaseProps {
	value: string;
	/** A boolean, or a getter the item follows reactively. */
	disabled?: Flag;
}

export function MenubarRadioItem(
	first?: MenubarRadioItemProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<MenubarRadioItemProps>(first, second);
	const { class: className, value, disabled, nodes, on, ...rest } = props;

	const indicator = span({
		"data-slot": "menubar-radio-indicator",
		class:
			"pointer-events-none absolute left-2 flex size-3.5 items-center justify-center",
	});

	const el = div(
		{
			"data-slot": "menubar-radio-item",
			role: "menuitemradio",
			"data-disabled": flagAttr(disabled, ""),
			tabindex: flagAttr(disabled, undefined, "0"),
			class: cnReactive(
				"relative flex cursor-default items-center gap-2 rounded-xs py-1.5 pr-2 pl-8 text-sm outline-hidden select-none focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
				className,
			),
			on: {
				...on,
				click: (ev: Event) => {
					if (isOn(disabled)) return;
					const groupEl = el.closest("[data-slot=menubar-radio-group]");
					if (groupEl)
						(groupEl as ElementWithContext).__menubarRadioGroup?.setValue(
							value,
						);
					(on as Record<string, (ev: Event) => void>)?.click?.(ev);
				},
			},
			...rest,
		},
		[indicator, ...toChildren(nodes)],
	) as HTMLElement;

	deferOwned(el, () => {
		const groupEl = el.closest("[data-slot=menubar-radio-group]");
		if (groupEl) {
			const ctx = (groupEl as ElementWithContext).__menubarRadioGroup;
			if (ctx) {
				ownedEffect(
					el,
					() => {
						const checked = ctx.value() === value;
						el.setAttribute("aria-checked", String(checked));
						indicator.replaceChildren(
							...(checked
								? [
										CircleIcon({
											class: "size-2 fill-current",
											"aria-hidden": true,
										}) as Node,
									]
								: []),
						);
					},
					{ server: true },
				);
			}
		}
	});

	return el;
}

// ── MenubarSub ───────────────────────────────────────────────────────────────

export function MenubarSub(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { nodes, ...rest } = props;
	const [isOpen, setIsOpen] = signal(false);
	let closeTimer: ReturnType<typeof setTimeout> | undefined;

	const el = div({
		"data-slot": "menubar-sub",
		style: { position: "relative" },
		nodes,
		...rest,
	}) as HTMLElement;

	(el as ElementWithContext).__menubarSub = {
		isOpen,
		open: () => {
			if (closeTimer) {
				clearTimeout(closeTimer);
				closeTimer = undefined;
			}
			setIsOpen(true);
		},
		close: () => {
			closeTimer = setTimeout(() => {
				setIsOpen(false);
				closeTimer = undefined;
			}, 100);
		},
		closeImmediate: () => {
			if (closeTimer) {
				clearTimeout(closeTimer);
				closeTimer = undefined;
			}
			setIsOpen(false);
		},
	};

	el.addEventListener("mouseenter", () => {
		if (closeTimer) {
			clearTimeout(closeTimer);
			closeTimer = undefined;
		}
	});
	el.addEventListener("mouseleave", () => {
		(el as ElementWithContext).__menubarSub?.close();
	});

	return el;
}

// ── MenubarSubTrigger ────────────────────────────────────────────────────────

export interface MenubarSubTriggerProps extends BaseProps {
	inset?: boolean;
}

export function MenubarSubTrigger(
	first?: MenubarSubTriggerProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<MenubarSubTriggerProps>(first, second);
	const { class: className, inset, nodes, on, ...rest } = props;

	const openSub = () => {
		const subEl = el.closest("[data-slot=menubar-sub]");
		if (subEl) (subEl as ElementWithContext).__menubarSub?.open();
	};

	const el = div(
		{
			"data-slot": "menubar-sub-trigger",
			"data-inset": inset,
			"data-state": "closed",
			role: "menuitem",
			"aria-haspopup": "menu",
			"aria-expanded": "false",
			tabindex: "0",
			class: cnReactive(
				"flex cursor-default items-center rounded-sm px-2 py-1.5 text-sm outline-none select-none focus:bg-accent focus:text-accent-foreground data-[inset]:pl-8 data-[state=open]:bg-accent data-[state=open]:text-accent-foreground",
				className,
			),
			// Every `on` handler is forwarded; the open handlers compose with them.
			on: {
				...on,
				mouseenter: (ev: Event) => {
					openSub();
					(on as Record<string, Handler>)?.mouseenter?.(ev);
				},
				click: (ev: Event) => {
					openSub();
					(on as Record<string, Handler>)?.click?.(ev);
				},
			},
			...rest,
		},
		[
			...toChildren(nodes),
			ChevronRightIcon({ class: "ml-auto h-4 w-4", "aria-hidden": true }),
		],
	) as HTMLElement;

	deferOwned(el, () => {
		const subEl = el.closest("[data-slot=menubar-sub]");
		const ctx = (subEl as ElementWithContext | null)?.__menubarSub;
		if (!ctx) return;
		ownedEffect(
			el,
			() => {
				const open = ctx.isOpen();
				el.setAttribute("data-state", open ? "open" : "closed");
				el.setAttribute("aria-expanded", String(open));
			},
			{ server: true },
		);
	});

	return el;
}

// ── MenubarSubContent ────────────────────────────────────────────────────────

export function MenubarSubContent(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;

	const content = div({
		"data-slot": "menubar-sub-content",
		role: "menu",
		class: cnReactive(
			"z-50 min-w-[8rem] overflow-hidden rounded-md border bg-popover p-1 text-popover-foreground shadow-lg data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95",
			className,
		),
		style: { position: "fixed", zIndex: "50" },
		nodes,
		...rest,
	}) as HTMLElement;

	deferOwned(content, () => {
		const subEl = content.closest("[data-slot=menubar-sub]");
		if (!subEl) return;
		const ctx = (subEl as ElementWithContext).__menubarSub;
		if (!ctx) return;

		// Store root menu reference before portaling
		const rootMenu = subEl.closest("[data-slot=menubar-menu]");
		if (rootMenu)
			(content as ElementWithContext).__menubarRoot = rootMenu as HTMLElement;
		// The sub-trigger's keyboard path finds the (portaled) panel here.
		(subEl as ElementWithContext).__menubarSubContent = content;

		// Keys inside the portaled panel never bubble through the menubar.
		content.addEventListener("keydown", (ev: KeyboardEvent) => {
			handlePanelKeydown(ev, content, rootMenu, subEl);
		});

		// Portal to body. Cleanup is owned by the in-tree sub root, since a
		// disposer on the portaled node would never run. A server render keeps
		// it in place and takes only the state.
		const server = inServerRender();
		if (!server) document.body.appendChild(content);

		ownedEffect(
			subEl,
			() => {
				const open = ctx.isOpen();
				content.style.display = open ? "" : "none";
				content.setAttribute("data-state", open ? "open" : "closed");
				if (open && !server) {
					const trigger = subEl.querySelector(
						"[data-slot=menubar-sub-trigger]",
					);
					if (trigger) {
						const rect = trigger.getBoundingClientRect();
						content.style.left = `${rect.right + 2}px`;
						content.style.top = `${rect.top}px`;
					}
				}
			},
			{ server: true },
		);

		content.addEventListener("mouseenter", () => ctx.open());
		content.addEventListener("mouseleave", () => ctx.close());

		// `content` is portaled to <body>; anchor cleanup on the in-tree sub
		// root so unmount tears down the effect subscription and removes the
		// orphaned node.
		nodeOwner(subEl).add(() => {
			dispose(content);
			content.remove();
		});
	});

	return content;
}
