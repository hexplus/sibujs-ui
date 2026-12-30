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

export interface DropdownMenuProps extends BaseProps {
	/** Accepts a getter so a parent signal can drive the menu reactively. */
	open?: boolean | (() => boolean);
	defaultOpen?: boolean;
	onOpenChange?: (open: boolean) => void;
}

export function DropdownMenu(
	first?: DropdownMenuProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<DropdownMenuProps>(first, second);
	const {
		open: controlledOpen,
		defaultOpen = false,
		onOpenChange,
		nodes,
		...rest
	} = props;
	const [isOpen, setIsOpen, isControlled, stopControlled] =
		bindControlled<boolean>(controlledOpen, defaultOpen);

	const el = div({
		"data-slot": "dropdown-menu",
		style: { position: "relative", display: "inline-block" },
		nodes,
		...rest,
	}) as HTMLElement;

	// The controlled-prop subscription dies with this element.
	nodeOwner(el).add(stopControlled);

	const closeAll = () => {
		// Close all sub-menus immediately
		el.querySelectorAll("[data-slot=dropdown-menu-sub]").forEach((sub) => {
			const ctx = (sub as ElementWithContext).__dropdownSub;
			if (ctx?.closeImmediate) ctx.closeImmediate();
			else if (ctx?.close) ctx.close();
		});
		// Also hide any portaled sub-contents that reference this root
		document
			.querySelectorAll("[data-slot=dropdown-menu-sub-content]")
			.forEach((sc) => {
				if ((sc as ElementWithContext).__dropdownRoot === el) {
					(sc as HTMLElement).style.display = "none";
				}
			});
		if (!isControlled) setIsOpen(false);
		onOpenChange?.(false);
	};

	(el as ElementWithContext).__dropdown = {
		isOpen,
		open: () => {
			if (!isControlled) setIsOpen(true);
			onOpenChange?.(true);
		},
		close: closeAll,
		toggle: () => {
			if (isOpen()) {
				closeAll();
			} else {
				if (!isControlled) setIsOpen(true);
				onOpenChange?.(true);
			}
		},
	};

	return el as HTMLElement;
}

export function DropdownMenuTrigger(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { nodes, on, ...rest } = props;

	const el = buttonTag({
		"data-slot": "dropdown-menu-trigger",
		type: "button",
		nodes,
		on: {
			...on,
			click: (ev: Event) => {
				const menuEl = (ev.currentTarget as HTMLElement).closest(
					"[data-slot=dropdown-menu]",
				);
				if (menuEl) (menuEl as ElementWithContext).__dropdown?.toggle();
				(on as Record<string, (ev: Event) => void>)?.click?.(ev);
			},
		},
		...rest,
	}) as HTMLElement;

	// Bind aria-expanded reactively
	deferOwned(el, () => {
		const menuEl = el.closest("[data-slot=dropdown-menu]");
		if (menuEl) {
			const ctx = (menuEl as ElementWithContext).__dropdown;
			if (ctx) {
				ownedEffect(
					el,
					() => {
						el.setAttribute("aria-expanded", String(ctx.isOpen()));
					},
					{ server: true },
				);
			}
		}
	});

	return el;
}

export interface DropdownMenuContentProps extends BaseProps {
	align?: "start" | "center" | "end";
	side?: "top" | "right" | "bottom" | "left";
	sideOffset?: number;
}

export function DropdownMenuContent(
	first?: DropdownMenuContentProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<DropdownMenuContentProps>(first, second);
	const {
		class: className,
		align = "start",
		side = "bottom",
		sideOffset = 4,
		nodes,
		...rest
	} = props;

	const content = div({
		"data-slot": "dropdown-menu-content",
		"data-side": side,
		role: "menu",
		class: cnReactive(
			"z-50 max-h-(--radix-dropdown-menu-content-available-height) min-w-[8rem] origin-(--radix-dropdown-menu-content-transform-origin) overflow-x-hidden overflow-y-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-md data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95",
			className,
		),
		style: { position: "fixed", zIndex: "50" },
		nodes,
		...rest,
	}) as HTMLElement;

	// Store menuEl reference to survive portaling to body
	let menuEl: HTMLElement | null = null;

	// Sub-contents are portaled to <body> on their own, so a press inside one
	// is outside both the root and this content; it still belongs to the menu.
	const inOwnSubContent = (target: Node): boolean => {
		const sub = (
			target instanceof Element ? target : target.parentElement
		)?.closest?.("[data-slot=dropdown-menu-sub-content]") as
			| ElementWithContext
			| null
			| undefined;
		return !!sub && sub.__dropdownRoot === menuEl;
	};

	const handleOutsideClick = (ev: MouseEvent) => {
		const target = ev.target as Node;
		if (
			menuEl &&
			!menuEl.contains(target) &&
			!content.contains(target) &&
			!inOwnSubContent(target)
		) {
			(menuEl as ElementWithContext).__dropdown?.close();
		}
	};

	deferOwned(content, () => {
		menuEl = content.closest("[data-slot=dropdown-menu]") as HTMLElement | null;
		if (!menuEl) return;
		const ctx = (menuEl as ElementWithContext).__dropdown;
		if (!ctx) return;

		// Store root reference so portaled items can find the menu
		(content as ElementWithContext).__dropdownRoot = menuEl;

		// Portal to body to avoid overflow clipping. From here on `content` is
		// NOT a descendant of the caller's tree, so everything below must be
		// owned by the in-tree menu root — a disposer on `content` would never
		// be reached by dispose().
		const anchor: HTMLElement = menuEl;
		// A server render keeps the content in place (<body> is not part of
		// its output) and takes only the state.
		const server = inServerRender();
		if (!server) document.body.appendChild(content);

		const escapeLayer = createDismissableLayer(() => ctx.close());

		ownedEffect(
			anchor,
			() => {
				const open = ctx.isOpen();
				content.setAttribute("data-state", open ? "open" : "closed");
				if (server) {
					content.style.display = open ? "" : "none";
					return;
				}
				if (open) {
					content.style.display = "";
					// Position relative to trigger
					const trigger = menuEl?.querySelector(
						"[data-slot=dropdown-menu-trigger]",
					);
					if (trigger) {
						const rect = trigger.getBoundingClientRect();
						const contentRect = content.getBoundingClientRect();

						let top = 0;
						let left = 0;

						switch (side) {
							case "bottom":
								top = rect.bottom + sideOffset;
								break;
							case "top":
								top = rect.top - sideOffset - contentRect.height;
								break;
							case "right":
								left = rect.right + sideOffset;
								top = rect.top;
								break;
							case "left":
								left = rect.left - sideOffset - contentRect.width;
								top = rect.top;
								break;
						}

						if (side === "bottom" || side === "top") {
							switch (align) {
								case "start":
									left = rect.left;
									break;
								case "center":
									left = rect.left + (rect.width - contentRect.width) / 2;
									break;
								case "end":
									left = rect.right - contentRect.width;
									break;
							}
						}

						content.style.top = `${top}px`;
						content.style.left = `${left}px`;
					}
					document.addEventListener("mousedown", handleOutsideClick);
					escapeLayer.activate();
				} else {
					content.style.display = "none";
					document.removeEventListener("mousedown", handleOutsideClick);
					escapeLayer.deactivate();
				}
			},
			{ server: true },
		);

		// `content` is portaled to <body>, so a disposer registered on it is
		// never reached by dispose() (which only walks the owner's subtree).
		// Anchor cleanup on the in-tree menu root instead: on unmount, stop the
		// positioning effect, drop the global listeners, and remove the
		// orphaned portaled node.
		nodeOwner(anchor).add(() => {
			document.removeEventListener("mousedown", handleOutsideClick);
			escapeLayer.deactivate();
			// Dispose the portaled subtree's own bindings before detaching it —
			// dispose(anchor) cannot walk into it any more.
			dispose(content);
			content.remove();
		});
	});

	return content as HTMLElement;
}

export function DropdownMenuGroup(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { nodes, ...rest } = props;
	return div({
		"data-slot": "dropdown-menu-group",
		role: "group",
		nodes,
		...rest,
	}) as HTMLElement;
}

export interface DropdownMenuItemProps extends BaseProps {
	inset?: boolean;
	variant?: "default" | "destructive";
	/** A boolean, or a getter the item follows reactively. */
	disabled?: Flag;
	onSelect?: () => void;
}

export function DropdownMenuItem(
	first?: DropdownMenuItemProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<DropdownMenuItemProps>(first, second);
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
	return div({
		"data-slot": "dropdown-menu-item",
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
		on: {
			...on,
			click: (ev: Event) => {
				if (isOn(disabled)) return;
				onSelect?.();
				const item = ev.currentTarget as HTMLElement;
				const menuEl =
					item.closest("[data-slot=dropdown-menu]") ??
					(
						item.closest(
							"[data-slot=dropdown-menu-sub-content]",
						) as ElementWithContext
					)?.__dropdownRoot ??
					(
						item.closest(
							"[data-slot=dropdown-menu-content]",
						) as ElementWithContext
					)?.__dropdownRoot;
				if (menuEl) (menuEl as ElementWithContext).__dropdown?.close();
				(on as Record<string, (ev: Event) => void>)?.click?.(ev);
			},
		},
		...rest,
	}) as HTMLElement;
}

export interface DropdownMenuCheckboxItemProps extends BaseProps {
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

export function DropdownMenuCheckboxItem(
	first?: DropdownMenuCheckboxItemProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<DropdownMenuCheckboxItemProps>(first, second);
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
			"data-slot": "dropdown-menu-checkbox-item",
			role: "menuitemcheckbox",
			"aria-checked": () => String(isChecked()),
			"data-disabled": flagAttr(disabled, ""),
			tabindex: flagAttr(disabled, undefined, "0"),
			class: cnReactive(
				"relative flex cursor-default items-center gap-2 rounded-sm py-1.5 pr-2 pl-8 text-sm outline-hidden select-none focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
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

export interface DropdownMenuLabelProps extends BaseProps {
	inset?: boolean;
}

export function DropdownMenuLabel(
	first?: DropdownMenuLabelProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<DropdownMenuLabelProps>(first, second);
	const { class: className, inset, nodes, ...rest } = props;
	return div({
		"data-slot": "dropdown-menu-label",
		"data-inset": inset,
		class: cnReactive(
			"px-2 py-1.5 text-sm font-medium data-[inset]:pl-8",
			className,
		),
		nodes,
		...rest,
	}) as HTMLElement;
}

export function DropdownMenuSeparator(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, ...rest } = props;
	return div({
		"data-slot": "dropdown-menu-separator",
		role: "separator",
		class: cnReactive("-mx-1 my-1 h-px bg-border", className),
		...rest,
	}) as HTMLElement;
}

export function DropdownMenuShortcut(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;
	return span({
		"data-slot": "dropdown-menu-shortcut",
		class: cnReactive(
			"ml-auto text-xs tracking-widest text-muted-foreground",
			className,
		),
		nodes,
		...rest,
	}) as HTMLElement;
}

export interface DropdownMenuRadioGroupProps extends BaseProps {
	/**
	 * A plain string is the initial value: a click selects the item and reports
	 * through `onValueChange`. A getter makes the group controlled — it shows
	 * what the getter returns, and a click only calls `onValueChange`.
	 */
	value?: string | (() => string);
	/** Initial value when uncontrolled — the explicit form of a plain `value`. */
	defaultValue?: string;
	onValueChange?: (value: string) => void;
}

export function DropdownMenuRadioGroup(
	first?: DropdownMenuRadioGroupProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<DropdownMenuRadioGroupProps>(first, second);
	const {
		value: controlledValue,
		defaultValue = "",
		onValueChange,
		nodes,
		...rest
	} = props;
	const [currentValue, setCurrentValue, isControlled, stopControlled] =
		bindGetterControlled<string>(controlledValue, defaultValue);

	const el = div({
		"data-slot": "dropdown-menu-radio-group",
		role: "group",
		nodes,
		...rest,
	}) as HTMLElement;

	(el as ElementWithContext).__radioGroup = {
		value: currentValue,
		setValue: (v: string) => {
			if (!isControlled) setCurrentValue(v);
			onValueChange?.(v);
		},
	};

	// The controlled-prop subscription dies with this element.
	nodeOwner(el).add(stopControlled);

	return el as HTMLElement;
}

export interface DropdownMenuRadioItemProps extends BaseProps {
	value: string;
	/** A boolean, or a getter the item follows reactively. */
	disabled?: Flag;
}

export function DropdownMenuRadioItem(
	first?: DropdownMenuRadioItemProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<DropdownMenuRadioItemProps>(first, second);
	const { class: className, value: val, disabled, nodes, on, ...rest } = props;

	const indicatorWrapper = span({
		"data-slot": "dropdown-menu-radio-indicator",
		class:
			"pointer-events-none absolute left-2 flex size-3.5 items-center justify-center",
	});

	const el = div(
		{
			"data-slot": "dropdown-menu-radio-item",
			role: "menuitemradio",
			"data-disabled": flagAttr(disabled, ""),
			tabindex: flagAttr(disabled, undefined, "0"),
			class: cnReactive(
				"relative flex cursor-default items-center gap-2 rounded-sm py-1.5 pr-2 pl-8 text-sm outline-hidden select-none focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
				className,
			),
			on: {
				...on,
				click: (ev: Event) => {
					if (isOn(disabled)) return;
					const groupEl = (ev.currentTarget as HTMLElement).closest(
						"[data-slot=dropdown-menu-radio-group]",
					);
					if (groupEl)
						(groupEl as ElementWithContext).__radioGroup?.setValue(val);
					const item = ev.currentTarget as HTMLElement;
					const menuEl =
						item.closest("[data-slot=dropdown-menu]") ??
						(
							item.closest(
								"[data-slot=dropdown-menu-sub-content]",
							) as ElementWithContext
						)?.__dropdownRoot ??
						(
							item.closest(
								"[data-slot=dropdown-menu-content]",
							) as ElementWithContext
						)?.__dropdownRoot;
					if (menuEl) (menuEl as ElementWithContext).__dropdown?.close();
					(on as Record<string, (ev: Event) => void>)?.click?.(ev);
				},
			},
			...rest,
		},
		[indicatorWrapper, ...toChildren(nodes)],
	) as HTMLElement;

	// Reactively show/hide radio indicator
	deferOwned(el, () => {
		const groupEl = el.closest("[data-slot=dropdown-menu-radio-group]");
		if (groupEl) {
			const ctx = (groupEl as ElementWithContext).__radioGroup;
			if (ctx) {
				ownedEffect(
					el,
					() => {
						const isSelected = ctx.value() === val;
						el.setAttribute("aria-checked", String(isSelected));
						indicatorWrapper.replaceChildren(
							...(isSelected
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

	return el as HTMLElement;
}

export function DropdownMenuSub(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { nodes, ...rest } = props;
	const [isOpen, setIsOpen] = signal(false);
	let closeTimer: ReturnType<typeof setTimeout> | undefined;

	const el = div({
		"data-slot": "dropdown-menu-sub",
		style: { position: "relative" },
		nodes,
		...rest,
	}) as HTMLElement;

	(el as ElementWithContext).__dropdownSub = {
		isOpen,
		open: () => {
			if (closeTimer) {
				clearTimeout(closeTimer);
				closeTimer = undefined;
			}
			setIsOpen(true);
		},
		close: () => {
			// Delay close so mouse can move from trigger to sub-content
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

	// Keep open while mouse is anywhere inside the sub container
	el.addEventListener("mouseenter", () => {
		if (closeTimer) {
			clearTimeout(closeTimer);
			closeTimer = undefined;
		}
	});
	el.addEventListener("mouseleave", () => {
		(el as ElementWithContext).__dropdownSub?.close();
	});

	return el as HTMLElement;
}

export interface DropdownMenuSubTriggerProps extends BaseProps {
	inset?: boolean;
}

export function DropdownMenuSubTrigger(
	first?: DropdownMenuSubTriggerProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<DropdownMenuSubTriggerProps>(first, second);
	const { class: className, inset, nodes, on, ...rest } = props;
	return div(
		{
			"data-slot": "dropdown-menu-sub-trigger",
			"data-inset": inset,
			class: cnReactive(
				"flex cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-hidden select-none focus:bg-accent focus:text-accent-foreground data-[inset]:pl-8 data-[state=open]:bg-accent data-[state=open]:text-accent-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 [&_svg:not([class*='text-'])]:text-muted-foreground",
				className,
			),
			on: {
				...on,
				mouseenter: (ev: Event) => {
					const subEl = (ev.currentTarget as HTMLElement).closest(
						"[data-slot=dropdown-menu-sub]",
					);
					if (subEl) (subEl as ElementWithContext).__dropdownSub?.open();
					(on as Record<string, (ev: Event) => void>)?.mouseenter?.(ev);
				},
			},
			...rest,
		},
		[
			...toChildren(nodes),
			ChevronRightIcon({ class: "ml-auto size-4", "aria-hidden": true }),
		],
	) as HTMLElement;
}

export function DropdownMenuSubContent(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;

	const content = div({
		"data-slot": "dropdown-menu-sub-content",
		class: cnReactive(
			"z-50 min-w-[8rem] overflow-hidden rounded-md border bg-popover p-1 text-popover-foreground shadow-lg data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95",
			className,
		),
		style: { position: "fixed", zIndex: "50" },
		nodes,
		...rest,
	}) as HTMLElement;

	deferOwned(content, () => {
		const subEl = content.closest("[data-slot=dropdown-menu-sub]");
		if (!subEl) return;
		const ctx = (subEl as ElementWithContext).__dropdownSub;
		if (!ctx) return;

		// Store root menu reference before portaling (for item click to close all)
		const rootMenu = subEl.closest("[data-slot=dropdown-menu]");
		if (rootMenu)
			(content as ElementWithContext).__dropdownRoot = rootMenu as HTMLElement;

		// Move to body so it's not clipped by parent overflow. Cleanup is owned
		// by the in-tree sub root, not the portaled node. A server render keeps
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
					// Position relative to the sub-trigger
					const trigger = subEl.querySelector(
						"[data-slot=dropdown-menu-sub-trigger]",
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

		// Keep sub open when mouse enters the portaled content
		content.addEventListener("mouseenter", () => {
			ctx.open();
		});
		content.addEventListener("mouseleave", () => {
			ctx.close();
		});

		// `content` is portaled to <body>; anchor cleanup on the in-tree sub
		// root so unmount tears down the effect subscription and removes the
		// orphaned node (without this both leak forever).
		nodeOwner(subEl).add(() => {
			dispose(content);
			content.remove();
		});
	});

	return content as HTMLElement;
}
