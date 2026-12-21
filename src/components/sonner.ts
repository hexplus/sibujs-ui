import {
	button as buttonTag,
	div,
	type NodeChildren,
	p,
	signal,
	untracked,
} from "sibujs";
import {
	CircleCheckIcon,
	InfoIcon,
	Loader2Icon,
	OctagonXIcon,
	TriangleAlertIcon,
	XIcon,
} from "../icons";
import { nodeOwner, ownedEffect } from "../lib/lifecycle";
import { cn, cnReactive } from "../lib/utils";
import { type BaseProps, normalizeArgs } from "./types";

// Toast state management
interface ToastData {
	id: number;
	title?: string;
	description?: string;
	variant?: "default" | "success" | "error" | "warning" | "info" | "loading";
	duration?: number;
	action?: { label: string; onClick: () => void };
	onDismiss?: () => void;
	/** Already written to a live region: a toast is announced once. */
	announced?: boolean;
}

let toastId = 0;
const [toasts, setToasts] = signal<ToastData[]>([]);
let toasterContainer: HTMLElement | null = null;
let toasterConfig: {
	richColors?: boolean;
	closeButton?: boolean;
	closeLabel?: string | (() => string);
	expand?: boolean;
	visibleToasts?: number;
} = {};

/**
 * One auto-dismiss timer per toast id, started the first time the toast is
 * shown and cleared when the toast goes away (by timer, dismiss or action),
 * so a removed toast's timer can never fire later.
 */
const dismissTimers = new Map<number, ReturnType<typeof setTimeout>>();
/** Rendered toast elements by id, for the container they were built for. */
const toastElements = new Map<number, HTMLElement>();
let elementsContainer: HTMLElement | null = null;

/**
 * Each Toaster's live regions, rendered empty with it: screen readers announce
 * a change inside a region they already know, not reliably one that arrives
 * with its text. The text is a copy, so the toast's own buttons are not read
 * out, and it goes away once announced, so it is not found next to the toast.
 */
interface LiveRegions {
	polite: HTMLElement;
	assertive: HTMLElement;
}
const liveRegions = new WeakMap<HTMLElement, LiveRegions>();
const ANNOUNCEMENT_MS = 1000;
let announcementTimer: ReturnType<typeof setTimeout> | undefined;

/** Empty the regions of `container`, or the ones on screen. */
function clearAnnouncements(container = toasterContainer) {
	clearTimeout(announcementTimer);
	announcementTimer = undefined;
	const regions = container && liveRegions.get(container);
	regions?.polite.replaceChildren();
	regions?.assertive.replaceChildren();
}

/**
 * Announce a toast's title and description: an error interrupts, any other
 * variant waits. Each toast adds a node of its own, so the same text twice is
 * announced twice, and an earlier toast is not read again.
 */
function announce(container: HTMLElement, t: ToastData) {
	const regions = liveRegions.get(container);
	if (!regions || t.announced) return;
	t.announced = true;
	const lines = [t.title, t.description].filter(Boolean) as string[];
	if (lines.length === 0) return;
	regions[t.variant === "error" ? "assertive" : "polite"].append(
		div(lines.map((line) => p(line))) as HTMLElement,
	);
	clearTimeout(announcementTimer);
	announcementTimer = setTimeout(
		() => clearAnnouncements(container),
		ANNOUNCEMENT_MS,
	);
}

/** An empty, visually hidden live region. */
function liveRegion(politeness: "polite" | "assertive"): HTMLElement {
	return div({
		"data-slot": "toaster-announcer",
		"aria-live": politeness,
		"aria-atomic": "false",
		class: "sr-only",
	}) as HTMLElement;
}

function clearDismissTimer(id: number) {
	const timer = dismissTimers.get(id);
	if (timer !== undefined) {
		clearTimeout(timer);
		dismissTimers.delete(id);
	}
}

function removeToast(id: number) {
	clearDismissTimer(id);
	setToasts(toasts().filter((t) => t.id !== id));
	renderToasts();
}

/**
 * Bring the container in line with the toast list. Toasts already on screen
 * keep their element (no rebuild, no replayed enter animation, no second
 * timer); only new toasts are built and only removed ones are dropped.
 */
function renderToasts() {
	const container = toasterContainer;
	if (!container) return;

	// Elements are built with one Toaster's options; a different Toaster
	// instance starts from scratch.
	if (elementsContainer !== container) {
		toastElements.clear();
		elementsContainer = container;
	}

	const currentToasts = toasts();
	const live = new Set(currentToasts.map((t) => t.id));
	for (const id of [...toastElements.keys()]) {
		if (!live.has(id)) toastElements.delete(id);
	}
	for (const id of [...dismissTimers.keys()]) {
		if (!live.has(id)) clearDismissTimer(id);
	}

	const maxVisible = toasterConfig.visibleToasts ?? Infinity;
	const visibleToasts = currentToasts.slice(-maxVisible);
	visibleToasts.forEach((t, index) => {
		let toastEl = toastElements.get(t.id);
		if (!toastEl) {
			toastEl = createToastElement(t);
			toastElements.set(t.id, toastEl);
			announce(container, t);
		}
		startDismissTimer(t);
		const atIndex = container.children[index] ?? null;
		if (atIndex !== toastEl) container.insertBefore(toastEl, atIndex);
	});
	// The live regions stay after the last toast.
	const end = liveRegions.get(container)?.polite ?? null;
	let extra: Element | null = container.children[visibleToasts.length] ?? null;
	while (extra && extra !== end) {
		const next: Element | null = extra.nextElementSibling;
		extra.remove();
		extra = next;
	}
}

/** Start the toast's auto-dismiss timer, once (loading toasts have none by default). */
function startDismissTimer(t: ToastData) {
	if (dismissTimers.has(t.id)) return;
	const duration = t.duration ?? (t.variant === "loading" ? 0 : 4000);
	if (duration > 0) {
		dismissTimers.set(
			t.id,
			setTimeout(() => {
				dismissTimers.delete(t.id);
				removeToast(t.id);
			}, duration),
		);
	}
}

const toastIcons: Record<string, (cls?: string) => SVGSVGElement> = {
	success: (cls) =>
		CircleCheckIcon({ class: cls ?? "size-4", "aria-hidden": true }),
	info: (cls) => InfoIcon({ class: cls ?? "size-4", "aria-hidden": true }),
	warning: (cls) =>
		TriangleAlertIcon({ class: cls ?? "size-4", "aria-hidden": true }),
	error: (cls) => OctagonXIcon({ class: cls ?? "size-4", "aria-hidden": true }),
	loading: (cls) =>
		Loader2Icon({ class: cn("size-4 animate-spin", cls), "aria-hidden": true }),
};

function createToastElement(t: ToastData): HTMLElement {
	const variantClasses: Record<string, string> = {
		default: "bg-background text-foreground border-border",
		success:
			"bg-background text-foreground border-border [&>[data-slot=toast-icon]]:text-green-500",
		error:
			"bg-background text-foreground border-border [&>[data-slot=toast-icon]]:text-destructive",
		warning:
			"bg-background text-foreground border-border [&>[data-slot=toast-icon]]:text-amber-500",
		info: "bg-background text-foreground border-border [&>[data-slot=toast-icon]]:text-blue-500",
		loading: "bg-background text-foreground border-border",
	};

	const richColorClasses: Record<string, string> = {
		success:
			"bg-green-50 text-green-900 border-green-200 dark:bg-green-950 dark:text-green-100 dark:border-green-800 [&>[data-slot=toast-icon]]:text-green-500",
		error:
			"bg-red-50 text-red-900 border-red-200 dark:bg-red-950 dark:text-red-100 dark:border-red-800 [&>[data-slot=toast-icon]]:text-red-500",
		warning:
			"bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-950 dark:text-amber-100 dark:border-amber-800 [&>[data-slot=toast-icon]]:text-amber-500",
		info: "bg-blue-50 text-blue-900 border-blue-200 dark:bg-blue-950 dark:text-blue-100 dark:border-blue-800 [&>[data-slot=toast-icon]]:text-blue-500",
	};

	const variant = t.variant ?? "default";

	const contentNodes: Node[] = [];

	// Add icon for variant
	const iconFactory = toastIcons[variant];
	if (iconFactory) {
		contentNodes.push(
			div(
				{
					"data-slot": "toast-icon",
					class: "shrink-0",
				},
				[iconFactory("size-4")],
			) as HTMLElement as Node,
		);
	}

	const textNodes: Node[] = [];

	if (t.title) {
		textNodes.push(
			div(
				{
					"data-slot": "toast-title",
					class: "text-sm font-semibold",
				},
				t.title,
			) as HTMLElement as Node,
		);
	}

	if (t.description) {
		textNodes.push(
			p(
				{
					"data-slot": "toast-description",
					class: "text-sm text-muted-foreground",
				},
				t.description,
			) as HTMLElement as Node,
		);
	}

	contentNodes.push(
		div(
			{
				class: "flex flex-col gap-1",
			},
			textNodes,
		) as HTMLElement as Node,
	);

	const rightNodes: Node[] = [];

	if (t.action) {
		const actionBtn = buttonTag(
			{
				"data-slot": "toast-action",
				type: "button",
				class:
					"inline-flex h-8 shrink-0 items-center justify-center rounded-md border bg-transparent px-3 text-sm font-medium ring-offset-background transition-colors hover:bg-secondary focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:outline-hidden disabled:pointer-events-none disabled:opacity-50",
				on: {
					click: () => {
						t.action?.onClick();
						removeToast(t.id);
					},
				},
			},
			t.action.label,
		) as HTMLElement;
		rightNodes.push(actionBtn as Node);
	}

	const toastNodes: Node[] = [
		div(
			{
				class: "flex items-center gap-3",
			},
			contentNodes,
		) as HTMLElement as Node,
		...(rightNodes.length > 0 ? rightNodes : []),
	];

	// Add close button if configured
	if (toasterConfig.closeButton) {
		const closeBtn = buttonTag(
			{
				"data-slot": "toast-close",
				type: "button",
				...(toasterConfig.closeLabel != null
					? {
							// Read once, untracked: toasts are rebuilt by an effect and
							// are short-lived, so each takes the label current when it
							// is shown.
							"aria-label": untracked(() => {
								const label = toasterConfig.closeLabel;
								return typeof label === "function" ? label() : label;
							}),
						}
					: {}),
				class:
					"absolute top-2 right-2 rounded-md p-1 text-foreground/50 opacity-0 transition-opacity hover:text-foreground focus:opacity-100 focus:outline-hidden focus:ring-2 group-hover:opacity-100",
				on: {
					click: () => {
						t.onDismiss?.();
						removeToast(t.id);
					},
				},
			},
			[XIcon({ class: "size-4", "aria-hidden": true })],
		) as HTMLElement;
		toastNodes.push(closeBtn as Node);
	}

	const useRichColors = toasterConfig.richColors && variant in richColorClasses;

	const toastEl = div(
		{
			"data-slot": "toast",
			"data-variant": variant,
			class: cn(
				"group pointer-events-auto relative flex w-full items-center justify-between gap-4 overflow-hidden rounded-[var(--border-radius)] border p-4 shadow-lg transition-all animate-in slide-in-from-bottom-full fade-in-80",
				toasterConfig.closeButton && "pr-8",
				useRichColors ? richColorClasses[variant] : variantClasses[variant],
			),
		},
		toastNodes,
	) as HTMLElement;

	// The auto-dismiss timer is owned by renderToasts (one per toast).
	return toastEl as HTMLElement;
}

export interface ToasterProps extends BaseProps {
	position?:
		| "top-left"
		| "top-right"
		| "top-center"
		| "bottom-left"
		| "bottom-right"
		| "bottom-center";
	richColors?: boolean;
	closeButton?: boolean;
	/**
	 * Accessible name (`aria-label`) of each toast's close button
	 * (`closeButton: true`). The button has no name unless you give one. A
	 * getter (a translated label) is read when each toast is shown.
	 */
	closeLabel?: string | (() => string);
	expand?: boolean;
	visibleToasts?: number;
}

/**
 * The stack `toast()` renders into; render one, with the page rather than with
 * the first toast.
 *
 * Toasts are announced to screen readers: the title and description, through
 * visually hidden live regions inside the stack, `assertive` for the `error`
 * variant and `polite` for every other. Passing `role` or `aria-live` replaces
 * that: the stack itself is then your live region (its buttons included), and
 * `"aria-live": "off"` leaves announcing to a region of your own.
 */
export function Toaster(
	first?: ToasterProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<ToasterProps>(first, second);
	const {
		class: className,
		position = "bottom-right",
		richColors = false,
		closeButton = false,
		closeLabel,
		expand = false,
		visibleToasts,
		nodes: _nodes,
		...rest
	} = props;

	toasterConfig = {
		richColors,
		closeButton,
		closeLabel,
		expand,
		visibleToasts,
	};

	const positionClasses: Record<string, string> = {
		"top-left": "top-0 left-0",
		"top-right": "top-0 right-0",
		"top-center": "top-0 left-1/2 -translate-x-1/2",
		"bottom-left": "bottom-0 left-0",
		"bottom-right": "bottom-0 right-0",
		"bottom-center": "bottom-0 left-1/2 -translate-x-1/2",
	};

	const ownRegion = rest.role !== undefined || rest["aria-live"] !== undefined;
	const regions: LiveRegions | null = ownRegion
		? null
		: { polite: liveRegion("polite"), assertive: liveRegion("assertive") };

	const container = div({
		"data-slot": "toaster",
		class: cnReactive(
			"toaster group fixed z-[100] flex max-h-screen w-full flex-col-reverse gap-2 p-4 sm:max-w-[420px]",
			positionClasses[position],
			className,
		),
		style: {
			"--normal-bg": "var(--popover)",
			"--normal-text": "var(--popover-foreground)",
			"--normal-border": "var(--border)",
			"--border-radius": "var(--radius)",
		} as Record<string, string>,
		...rest,
		nodes: regions ? [regions.polite, regions.assertive] : undefined,
	}) as HTMLElement;

	if (regions) liveRegions.set(container, regions);
	toasterContainer = container;

	// React to toast changes — owned by the toaster container so a disposed
	// Toaster stops re-rendering into a detached node.
	ownedEffect(container, () => {
		toasts(); // read to subscribe; renderToasts() reads the list itself
		renderToasts();
	});
	nodeOwner(container).add(() => {
		// Drop the module-level reference to this instance on unmount so a stale
		// container can never be re-rendered into.
		if (toasterContainer !== container) return;
		clearAnnouncements(container);
		toasterContainer = null;
	});

	return container as HTMLElement;
}

export interface ToastOptions {
	title?: string;
	description?: string;
	variant?: "default" | "success" | "error" | "warning" | "info" | "loading";
	duration?: number;
	action?: { label: string; onClick: () => void };
	onDismiss?: () => void;
}

export function toast(options: ToastOptions | string): number {
	const data: ToastData =
		typeof options === "string"
			? { id: ++toastId, description: options }
			: { id: ++toastId, ...options };

	setToasts([...toasts(), data]);
	renderToasts();
	return data.id;
}

toast.success = (
	message: string,
	options?: Omit<ToastOptions, "variant" | "description">,
) => toast({ description: message, variant: "success", ...options });

toast.error = (
	message: string,
	options?: Omit<ToastOptions, "variant" | "description">,
) => toast({ description: message, variant: "error", ...options });

toast.warning = (
	message: string,
	options?: Omit<ToastOptions, "variant" | "description">,
) => toast({ description: message, variant: "warning", ...options });

toast.info = (
	message: string,
	options?: Omit<ToastOptions, "variant" | "description">,
) => toast({ description: message, variant: "info", ...options });

toast.loading = (
	message: string,
	options?: Omit<ToastOptions, "variant" | "description">,
) => toast({ description: message, variant: "loading", ...options });

toast.promise = <T>(
	promise: Promise<T>,
	options: {
		loading: string;
		success: string | ((data: T) => string);
		error: string | ((err: unknown) => string);
	},
): Promise<T> => {
	const id = toast.loading(options.loading);

	promise
		.then((data) => {
			toast.dismiss(id);
			const message =
				typeof options.success === "function"
					? options.success(data)
					: options.success;
			toast.success(message);
		})
		.catch((err) => {
			toast.dismiss(id);
			const message =
				typeof options.error === "function"
					? options.error(err)
					: options.error;
			toast.error(message);
		});

	return promise;
};

toast.dismiss = (id?: number) => {
	if (id !== undefined) {
		removeToast(id);
	} else {
		for (const timer of dismissTimers.values()) clearTimeout(timer);
		dismissTimers.clear();
		clearAnnouncements();
		setToasts([]);
		renderToasts();
	}
};
