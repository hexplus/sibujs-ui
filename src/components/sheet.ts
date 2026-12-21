import {
	button as buttonTag,
	div,
	h2,
	type NodeChildren,
	p,
	span,
} from "sibujs";
import { XIcon } from "../icons";
import { bindControlled } from "../lib/controlled";
import { createDismissableLayer } from "../lib/dismissable-layer";
import {
	deferOwned,
	inServerRender,
	nodeOwner,
	ownedEffect,
} from "../lib/lifecycle";
import { createScrollLock } from "../lib/scroll-lock";
import { cnReactive } from "../lib/utils";
import {
	type BaseProps,
	type ElementWithContext,
	normalizeArgs,
	toChildren,
} from "./types";

export interface SheetProps extends BaseProps {
	/** Accepts a getter so a parent signal can drive the sheet reactively. */
	open?: boolean | (() => boolean);
	defaultOpen?: boolean;
	onOpenChange?: (open: boolean) => void;
}

export function Sheet(
	first?: SheetProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<SheetProps>(first, second);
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
		"data-slot": "sheet",
		"data-state": () => (isOpen() ? "open" : "closed"),
		style: { display: "contents" },
		nodes,
		...rest,
	}) as HTMLElement;

	nodeOwner(el).add(stopControlled);

	(el as ElementWithContext).__sheet = {
		isOpen,
		open: () => {
			if (!isControlled) setIsOpen(true);
			onOpenChange?.(true);
		},
		close: () => {
			if (!isControlled) setIsOpen(false);
			onOpenChange?.(false);
		},
	};

	return el as HTMLElement;
}

export function SheetTrigger(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { nodes, on, ...rest } = props;
	return buttonTag({
		"data-slot": "sheet-trigger",
		type: "button",
		nodes,
		on: {
			...on,
			click: (ev: Event) => {
				const sheetEl = (ev.currentTarget as HTMLElement).closest(
					"[data-slot=sheet]",
				);
				if (sheetEl) (sheetEl as ElementWithContext).__sheet?.open();
				(on as Record<string, (ev: Event) => void>)?.click?.(ev);
			},
		},
		...rest,
	}) as HTMLElement;
}

export function SheetClose(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { nodes, on, ...rest } = props;
	// Every `on` handler is forwarded; `click` is composed with the close.
	const el = div({
		"data-slot": "sheet-close",
		class: "flex flex-col",
		nodes,
		on: {
			...on,
			click: (ev: Event) => {
				// Inside SheetContent, close through the content; anywhere else
				// inside the Sheet root (a footer, the trigger area), close the
				// nearest Sheet directly, as DialogClose does.
				const target = ev.currentTarget as HTMLElement;
				const contentEl = target.closest("[data-slot=sheet-content]");
				if (contentEl) (contentEl as ElementWithContext).__sheetClose?.();
				else
					(
						target.closest("[data-slot=sheet]") as ElementWithContext | null
					)?.__sheet?.close();
				(on as Record<string, (ev: Event) => void>)?.click?.(ev);
			},
		},
		...rest,
	}) as HTMLElement;

	return el;
}

export interface SheetContentProps extends BaseProps {
	side?: "top" | "right" | "bottom" | "left";
	showCloseButton?: boolean;
	/**
	 * Accessible name of the close button (the X in the corner), rendered as
	 * visually hidden text. Defaults to `"Close"`. A getter (a translated
	 * label) stays reactive.
	 */
	closeLabel?: string | (() => string);
}

export function SheetContent(
	first?: SheetContentProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<SheetContentProps>(first, second);
	const {
		class: className,
		side = "right",
		showCloseButton = true,
		closeLabel = "Close",
		nodes,
		...rest
	} = props;

	const overlay = div({
		"data-slot": "sheet-overlay",
		class:
			"fixed inset-0 z-50 bg-black/50 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0",
	}) as HTMLElement;

	const sideClasses: Record<string, string> = {
		right:
			"inset-y-0 right-0 h-full w-3/4 border-l data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right sm:max-w-sm",
		left: "inset-y-0 left-0 h-full w-3/4 border-r data-[state=closed]:slide-out-to-left data-[state=open]:slide-in-from-left sm:max-w-sm",
		top: "inset-x-0 top-0 h-auto border-b data-[state=closed]:slide-out-to-top data-[state=open]:slide-in-from-top",
		bottom:
			"inset-x-0 bottom-0 h-auto border-t data-[state=closed]:slide-out-to-bottom data-[state=open]:slide-in-from-bottom",
	};

	const closeBtn = showCloseButton
		? buttonTag(
				{
					"data-slot": "sheet-close",
					type: "button",
					class:
						"absolute top-4 right-4 rounded-xs opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:outline-hidden disabled:pointer-events-none data-[state=open]:bg-secondary",
				},
				[
					XIcon({ class: "size-4", "aria-hidden": true }),
					span(
						{
							class: "sr-only",
						},
						closeLabel,
					),
				],
			)
		: null;

	const content = div(
		{
			"data-slot": "sheet-content",
			role: "dialog",
			"aria-modal": "true",
			class: cnReactive(
				"fixed z-50 flex flex-col gap-4 bg-background shadow-lg transition ease-in-out data-[state=closed]:animate-out data-[state=closed]:duration-300 data-[state=open]:animate-in data-[state=open]:duration-500",
				sideClasses[side],
				className,
			),
			...rest,
		},
		[...toChildren(nodes), ...(closeBtn ? [closeBtn as Node] : [])],
	) as HTMLElement;

	const container = div(
		{
			"data-slot": "sheet-portal",
			style: { display: "none" },
		},
		[overlay, content],
	) as HTMLElement;

	const closeFn = () => {
		const sheetEl = container.parentElement?.closest?.("[data-slot=sheet]");
		if (sheetEl) (sheetEl as ElementWithContext).__sheet?.close();
	};

	(content as ElementWithContext).__sheetClose = closeFn;
	if (closeBtn) closeBtn.addEventListener("click", closeFn);
	overlay.addEventListener("click", closeFn);

	const scrollLock = createScrollLock();

	deferOwned(container, (owner) => {
		const sheetEl = container.parentElement?.closest?.("[data-slot=sheet]");
		if (!sheetEl) return;
		const ctx = (sheetEl as ElementWithContext).__sheet;
		if (!ctx) return;

		let closeTimer: ReturnType<typeof setTimeout> | undefined;
		const escapeLayer = createDismissableLayer(closeFn);

		// A server render takes only the state: nothing listens, locks or waits.
		const server = inServerRender();

		ownedEffect(
			container,
			() => {
				const open = ctx.isOpen();
				const state = open ? "open" : "closed";

				if (server) {
					container.style.display = open ? "contents" : "none";
					overlay.setAttribute("data-state", state);
					content.setAttribute("data-state", state);
					return;
				}

				if (open) {
					if (closeTimer) {
						clearTimeout(closeTimer);
						closeTimer = undefined;
					}
					container.style.display = "contents";
					overlay.setAttribute("data-state", state);
					content.setAttribute("data-state", state);
					escapeLayer.activate();
					scrollLock.acquire();
				} else {
					overlay.setAttribute("data-state", state);
					content.setAttribute("data-state", state);
					escapeLayer.deactivate();
					scrollLock.release();
					closeTimer = setTimeout(() => {
						container.style.display = "none";
						closeTimer = undefined;
					}, 300);
				}
			},
			{ server: true },
		);

		owner.add(() => {
			if (closeTimer) clearTimeout(closeTimer);
			escapeLayer.deactivate();
			scrollLock.release();
		});
	});

	return container as HTMLElement;
}

export function SheetHeader(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;
	return div({
		"data-slot": "sheet-header",
		class: cnReactive("flex flex-col gap-1.5 p-4", className),
		nodes,
		...rest,
	}) as HTMLElement;
}

export function SheetFooter(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;
	return div({
		"data-slot": "sheet-footer",
		class: cnReactive("mt-auto flex flex-col gap-2 p-4", className),
		nodes,
		...rest,
	}) as HTMLElement;
}

export function SheetTitle(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;
	return h2({
		"data-slot": "sheet-title",
		class: cnReactive("font-semibold text-foreground", className),
		nodes,
		...rest,
	}) as HTMLElement;
}

export function SheetDescription(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;
	return p({
		"data-slot": "sheet-description",
		class: cnReactive("text-sm text-muted-foreground", className),
		nodes,
		...rest,
	}) as HTMLElement;
}
