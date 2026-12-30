import {
	createId,
	dispose,
	div,
	type NodeChildren,
	registerDisposer,
	span,
} from "sibujs";
import { bindControlled } from "../lib/controlled";
import {
	deferOwned,
	inServerRender,
	nodeOwner,
	ownedEffect,
} from "../lib/lifecycle";
import { cn, cnReactive } from "../lib/utils";
import {
	type BaseProps,
	type ElementWithContext,
	normalizeArgs,
	toChildren,
} from "./types";

export interface TooltipProps extends BaseProps {
	/**
	 * Milliseconds between pointer enter / focus and opening. Defaults to the
	 * enclosing TooltipProvider's `delayDuration`, or 0 without one.
	 */
	delayDuration?: number;
	/** Open state. Accepts a literal OR a reactive getter. */
	open?: boolean | (() => boolean);
	defaultOpen?: boolean;
	onOpenChange?: (open: boolean) => void;
}

export interface TooltipProviderProps extends BaseProps {
	/**
	 * Default open delay (ms) for every Tooltip inside this provider. A
	 * Tooltip's own `delayDuration` still wins.
	 */
	delayDuration?: number;
}

/** Provider settings, keyed by the provider element. */
const providerDelays = new WeakMap<Element, number>();

export function TooltipProvider(
	first?: TooltipProviderProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<TooltipProviderProps>(first, second);
	// `delayDuration` is configuration, not an attribute: keep it off the div.
	const { delayDuration, nodes, ...rest } = props;
	const el = div({
		"data-slot": "tooltip-provider",
		style: { display: "contents" },
		nodes,
		...rest,
	}) as HTMLElement;
	if (delayDuration !== undefined) providerDelays.set(el, delayDuration);
	return el;
}

/**
 * The open delay for a tooltip: its own `delayDuration` when given, else the
 * nearest TooltipProvider's, else 0. Resolved when opening, since a tooltip
 * finds its provider only once it is in the tree.
 */
function resolveDelay(el: HTMLElement, own: number | undefined): number {
	if (own !== undefined) return own;
	let provider = el.parentElement?.closest("[data-slot=tooltip-provider]");
	while (provider) {
		const delay = providerDelays.get(provider);
		if (delay !== undefined) return delay;
		provider = provider.parentElement?.closest("[data-slot=tooltip-provider]");
	}
	return 0;
}

interface TooltipContext {
	isOpen: () => boolean;
	contentId: string;
	open: () => void;
	close: () => void;
}

export function Tooltip(
	first?: TooltipProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<TooltipProps>(first, second);
	const {
		delayDuration: ownDelay,
		open: controlledOpen,
		defaultOpen = false,
		onOpenChange,
		nodes,
		...rest
	} = props;

	// Use the shared helper so reactive `open` getters are supported
	// safely. Without this, `signal(controlledOpen ?? defaultOpen)` would
	// store a getter function as the literal signal value.
	const [isOpen, setIsOpen, isControlled, stopControlled] =
		bindControlled<boolean>(controlledOpen, defaultOpen);
	let delayTimer: ReturnType<typeof setTimeout> | null = null;

	// Stable id so the trigger's `aria-describedby` can point at the content
	const contentId = createId("tooltip-content");

	const el = div({
		"data-slot": "tooltip",
		style: { position: "relative", display: "inline-block" },
		nodes,
		...rest,
	}) as HTMLElement;

	// The controlled-prop subscription dies with this element.
	nodeOwner(el).add(stopControlled);

	const ctx: TooltipContext = {
		isOpen,
		contentId,
		open: () => {
			if (delayTimer) {
				clearTimeout(delayTimer);
				delayTimer = null;
			}
			const delayDuration = resolveDelay(el, ownDelay);
			if (delayDuration > 0) {
				delayTimer = setTimeout(() => {
					delayTimer = null;
					if (!isControlled) setIsOpen(true);
					onOpenChange?.(true);
				}, delayDuration);
			} else {
				if (!isControlled) setIsOpen(true);
				onOpenChange?.(true);
			}
		},
		close: () => {
			if (delayTimer) {
				clearTimeout(delayTimer);
				delayTimer = null;
			}
			if (!isControlled) setIsOpen(false);
			onOpenChange?.(false);
		},
	};
	(el as ElementWithContext).__tooltip = ctx;

	// Clean up the open-delay timer if the tooltip is unmounted mid-delay
	registerDisposer(el, () => {
		if (delayTimer) {
			clearTimeout(delayTimer);
			delayTimer = null;
		}
	});

	return el as HTMLElement;
}

export function TooltipTrigger(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { nodes, ...rest } = props;

	const el = span({
		"data-slot": "tooltip-trigger",
		tabindex: "0",
		nodes,
		...rest,
	}) as HTMLElement;

	const findCtx = (): TooltipContext | undefined =>
		(el.closest("[data-slot=tooltip]") as ElementWithContext | null)
			?.__tooltip as TooltipContext | undefined;

	// `pointerenter` / `pointerleave` cover mouse AND touch in one API —
	// previously only mouse events were wired, so mobile users could not
	// see tooltips. Focus/blur remain as the keyboard path.
	const onEnter = () => findCtx()?.open();
	const onLeave = () => findCtx()?.close();
	const onEscape = (ev: KeyboardEvent) => {
		if (ev.key === "Escape") findCtx()?.close();
	};

	el.addEventListener("pointerenter", onEnter);
	el.addEventListener("pointerleave", onLeave);
	el.addEventListener("focus", onEnter);
	el.addEventListener("blur", onLeave);
	el.addEventListener("keydown", onEscape);

	// Wire aria-describedby once the trigger joins the DOM tree so the
	// screen reader can read the tooltip content when the trigger focuses.
	deferOwned(el, () => {
		const ctx = findCtx();
		if (ctx) el.setAttribute("aria-describedby", ctx.contentId);
	});

	return el;
}

export interface TooltipContentProps extends BaseProps {
	side?: "top" | "right" | "bottom" | "left";
	sideOffset?: number;
	/**
	 * Render the tooltip as a portal attached to `document.body` with fixed
	 * positioning. Use this when the tooltip's nearest scrolling ancestor
	 * has `overflow: hidden` and would otherwise clip the content (e.g.
	 * inside a collapsed Sidebar).
	 */
	portal?: boolean;
}

// Arrow positioning classes per side
const arrowSideClasses: Record<string, string> = {
	top: "absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2 rotate-45",
	bottom: "absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 rotate-45",
	left: "absolute right-0 top-1/2 translate-x-1/2 -translate-y-1/2 rotate-45",
	right: "absolute left-0 top-1/2 -translate-x-1/2 -translate-y-1/2 rotate-45",
};

export function TooltipContent(
	first?: TooltipContentProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<TooltipContentProps>(first, second);
	const {
		class: className,
		side = "top",
		sideOffset = 4,
		portal = false,
		nodes,
		...rest
	} = props;

	const arrow = div({
		"data-slot": "tooltip-arrow",
		class: cn(
			"z-50 size-2.5 rounded-[2px] bg-foreground fill-foreground",
			arrowSideClasses[side],
		),
	}) as HTMLElement;

	const absoluteStyle: Record<string, string> = {
		position: "absolute",
		display: "none",
		pointerEvents: "none",
		...(side === "top"
			? {
					bottom: `calc(100% + ${sideOffset}px)`,
					left: "50%",
					transform: "translateX(-50%)",
				}
			: {}),
		...(side === "bottom"
			? {
					top: `calc(100% + ${sideOffset}px)`,
					left: "50%",
					transform: "translateX(-50%)",
				}
			: {}),
		...(side === "left"
			? {
					right: `calc(100% + ${sideOffset}px)`,
					top: "50%",
					transform: "translateY(-50%)",
				}
			: {}),
		...(side === "right"
			? {
					left: `calc(100% + ${sideOffset}px)`,
					top: "50%",
					transform: "translateY(-50%)",
				}
			: {}),
	};

	const portalStyle: Record<string, string> = {
		position: "fixed",
		display: "none",
		pointerEvents: "none",
		top: "0",
		left: "0",
	};

	const content = div(
		{
			"data-slot": "tooltip-content",
			"data-side": side,
			// Seed `data-state="closed"` at creation so the closed-state CSS
			// applies on the very first paint instead of one microtask later
			// (prevents a FOUC flash of the tooltip when the parent mounts).
			"data-state": "closed",
			role: "tooltip",
			class: cnReactive(
				"z-50 w-max whitespace-nowrap animate-in rounded-md bg-foreground px-3 py-1.5 text-xs text-background fade-in-0 zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95",
				className,
			),
			style: portal ? portalStyle : absoluteStyle,
			...rest,
		},
		[...toChildren(nodes), arrow],
	) as HTMLElement;

	const computePortalPosition = (trigger: HTMLElement) => {
		const r = trigger.getBoundingClientRect();
		// The tooltip is measured after display flips to "" — we need its
		// box to place it correctly relative to the trigger.
		const tr = content.getBoundingClientRect();
		let x = 0;
		let y = 0;
		if (side === "top") {
			x = r.left + r.width / 2 - tr.width / 2;
			y = r.top - tr.height - sideOffset;
		} else if (side === "bottom") {
			x = r.left + r.width / 2 - tr.width / 2;
			y = r.bottom + sideOffset;
		} else if (side === "left") {
			x = r.left - tr.width - sideOffset;
			y = r.top + r.height / 2 - tr.height / 2;
		} else {
			x = r.right + sideOffset;
			y = r.top + r.height / 2 - tr.height / 2;
		}
		content.style.left = `${Math.round(x)}px`;
		content.style.top = `${Math.round(y)}px`;
	};

	deferOwned(content, () => {
		const tooltipEl = content.closest(
			"[data-slot=tooltip]",
		) as HTMLElement | null;
		if (!tooltipEl) return;
		const ctx = (tooltipEl as ElementWithContext).__tooltip as
			| TooltipContext
			| undefined;
		if (!ctx) return;

		// Adopt the stable id from the parent so the trigger's
		// aria-describedby resolves to this element
		content.id = ctx.contentId;

		const trigger = tooltipEl.querySelector(
			"[data-slot=tooltip-trigger]",
		) as HTMLElement | null;

		// When portaled, `content` leaves the caller's tree, so the tooltip root
		// becomes the only node dispose() can reach — it must own the cleanup.
		const anchor: HTMLElement = portal ? tooltipEl : content;
		// A server render keeps it in place (<body> is not part of its output)
		// and takes only the state: nothing listens or waits.
		const server = inServerRender();
		if (portal && !server) {
			document.body.appendChild(content);
		}

		let closeTimer: ReturnType<typeof setTimeout> | undefined;

		ownedEffect(
			anchor,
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
					if (portal && trigger) computePortalPosition(trigger);
				} else {
					content.setAttribute("data-state", "closed");
					closeTimer = setTimeout(() => {
						content.style.display = "none";
						closeTimer = undefined;
					}, 150);
				}
			},
			{ server: true },
		);

		// Unmount-safe cleanup: the effect and pending timer both go away
		// when the tooltip content is removed from the DOM, so stale
		// signals never try to poke a detached element. When portalled,
		// also remove the teleported node.
		nodeOwner(anchor).add(() => {
			if (closeTimer) clearTimeout(closeTimer);
			if (portal) {
				dispose(content);
				content.remove();
			}
		});
	});

	return content as HTMLElement;
}
