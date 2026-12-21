import { button as buttonTag, div, type NodeChildren, p } from "sibujs";
import { bindControlled } from "../lib/controlled";
import { createDismissableLayer } from "../lib/dismissable-layer";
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
} from "./types";

export interface PopoverProps extends BaseProps {
	/** Accepts a getter so a parent signal can drive the popover reactively. */
	open?: boolean | (() => boolean);
	defaultOpen?: boolean;
	onOpenChange?: (open: boolean) => void;
}

export function Popover(
	first?: PopoverProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<PopoverProps>(first, second);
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
		"data-slot": "popover",
		style: { position: "relative", display: "inline-block" },
		nodes,
		...rest,
	}) as HTMLElement;

	// The controlled-prop subscription dies with this element.
	nodeOwner(el).add(stopControlled);

	(el as ElementWithContext).__popover = {
		isOpen,
		open: () => {
			if (!isControlled) setIsOpen(true);
			onOpenChange?.(true);
		},
		close: () => {
			if (!isControlled) setIsOpen(false);
			onOpenChange?.(false);
		},
		toggle: () => {
			const next = !isOpen();
			if (!isControlled) setIsOpen(next);
			onOpenChange?.(next);
		},
	};

	return el as HTMLElement;
}

export function PopoverTrigger(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { nodes, on, ...rest } = props;

	const el = buttonTag({
		"data-slot": "popover-trigger",
		type: "button",
		nodes,
		on: {
			...on,
			click: (ev: Event) => {
				const popoverEl = (ev.currentTarget as HTMLElement).closest(
					"[data-slot=popover]",
				);
				if (popoverEl) (popoverEl as ElementWithContext).__popover?.toggle();
				(on as Record<string, (ev: Event) => void>)?.click?.(ev);
			},
		},
		...rest,
	}) as HTMLElement;

	// Bind aria-expanded reactively
	deferOwned(el, () => {
		const popoverEl = el.closest("[data-slot=popover]");
		if (popoverEl) {
			const ctx = (popoverEl as ElementWithContext).__popover;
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

/**
 * Inline placement for the content, as in Radix: `side` picks the edge of
 * the trigger the content sits against, and `align` positions it along that
 * edge (start / center / end of the trigger's width for top and bottom, of
 * its height for left and right).
 */
function placementStyle(
	side: "top" | "right" | "bottom" | "left",
	align: "start" | "center" | "end",
	sideOffset: number,
): Record<string, string> {
	const offset = `calc(100% + ${sideOffset}px)`;
	const style: Record<string, string> = {};
	if (side === "bottom") style.top = offset;
	else if (side === "top") style.bottom = offset;
	else if (side === "left") style.right = offset;
	else style.left = offset;

	const vertical = side === "left" || side === "right";
	const start = vertical ? "top" : "left";
	const end = vertical ? "bottom" : "right";
	if (align === "start") style[start] = "0";
	else if (align === "end") style[end] = "0";
	else {
		style[start] = "50%";
		style.transform = vertical ? "translateY(-50%)" : "translateX(-50%)";
	}
	return style;
}

export interface PopoverContentProps extends BaseProps {
	align?: "start" | "center" | "end";
	side?: "top" | "right" | "bottom" | "left";
	sideOffset?: number;
}

export function PopoverContent(
	first?: PopoverContentProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<PopoverContentProps>(first, second);
	const {
		class: className,
		align = "center",
		side = "bottom",
		sideOffset = 4,
		nodes,
		...rest
	} = props;

	const content = div({
		"data-slot": "popover-content",
		"data-side": side,
		"data-align": align,
		style: {
			display: "none",
			position: "absolute",
			...placementStyle(side, align, sideOffset),
		} as Record<string, string>,
		class: cnReactive(
			"z-50 w-72 rounded-md border bg-popover p-4 text-popover-foreground shadow-md outline-hidden data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95",
			className,
		),
		nodes,
		...rest,
	}) as HTMLElement;

	const handleOutsideClick = (ev: MouseEvent) => {
		const popoverEl = content.closest("[data-slot=popover]");
		if (popoverEl && !popoverEl.contains(ev.target as Node)) {
			(popoverEl as ElementWithContext).__popover?.close();
		}
	};

	deferOwned(content, (owner) => {
		const popoverEl = content.closest("[data-slot=popover]");
		if (!popoverEl) return;
		const ctx = (popoverEl as ElementWithContext).__popover;
		if (!ctx) return;

		let closeTimer: ReturnType<typeof setTimeout> | undefined;
		const escapeLayer = createDismissableLayer(() => ctx.close());

		// A server render takes only the state: nothing listens or waits.
		const server = inServerRender();

		ownedEffect(
			content,
			() => {
				const open = ctx.isOpen();
				if (server) {
					content.style.display = open ? "" : "none";
					content.setAttribute("data-state", open ? "open" : "closed");
					return;
				}
				if (open) {
					if (closeTimer) {
						clearTimeout(closeTimer);
						closeTimer = undefined;
					}
					content.style.display = "";
					content.setAttribute("data-state", "open");
					document.addEventListener("mousedown", handleOutsideClick);
					escapeLayer.activate();
				} else {
					content.setAttribute("data-state", "closed");
					document.removeEventListener("mousedown", handleOutsideClick);
					escapeLayer.deactivate();
					closeTimer = setTimeout(() => {
						content.style.display = "none";
						closeTimer = undefined;
					}, 150);
				}
			},
			{ server: true },
		);

		// Detach listeners if the element is disposed while still open
		owner.add(() => {
			if (closeTimer) clearTimeout(closeTimer);
			document.removeEventListener("mousedown", handleOutsideClick);
			escapeLayer.deactivate();
		});
	});

	return content;
}

export function PopoverHeader(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;
	return div({
		"data-slot": "popover-header",
		class: cnReactive("flex flex-col gap-1 text-sm", className),
		nodes,
		...rest,
	}) as HTMLElement;
}

export function PopoverTitle(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;
	return div({
		"data-slot": "popover-title",
		class: cnReactive("font-medium", className),
		nodes,
		...rest,
	}) as HTMLElement;
}

export function PopoverAnchor(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { nodes, ...rest } = props;
	return div({
		"data-slot": "popover-anchor",
		nodes,
		...rest,
	}) as HTMLElement;
}

export function PopoverDescription(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;
	return p({
		"data-slot": "popover-description",
		class: cnReactive("text-muted-foreground", className),
		nodes,
		...rest,
	}) as HTMLElement;
}
