import { div, type NodeChildren, signal, span } from "sibujs";
import { ArrowLeftIcon, ArrowRightIcon } from "../icons";
import { deferOwned, ownedEffect } from "../lib/lifecycle";
import { cnReactive } from "../lib/utils";
import { Button, type ButtonSize, type ButtonVariant } from "./button";
import {
	type BaseProps,
	type ElementWithContext,
	normalizeArgs,
} from "./types";

// ── Carousel ─────────────────────────────────────────────────────────────────

export interface CarouselProps extends BaseProps {
	orientation?: "horizontal" | "vertical";
	opts?: {
		/**
		 * Where a slide comes to rest in the viewport: its start, its center or
		 * its end. Defaults to `"start"`.
		 */
		align?: "start" | "center" | "end";
		/**
		 * Wrap around: next on the last slide goes back to the first, previous
		 * on the first goes to the last, and neither button is ever disabled.
		 */
		loop?: boolean;
	};
}

/**
 * The carousel scrolls natively: CarouselContent is a scroll container with
 * scroll snapping, so touch, trackpad and wheel scrolling work, and the
 * previous/next buttons and arrow keys scroll it to the neighbouring slide.
 * The buttons' disabled state follows the real scroll position.
 *
 * The root is a `region` with `aria-roledescription="carousel"`, and each
 * CarouselItem a `group` with `aria-roledescription="slide"`. Both are English
 * by default: pass `"aria-roledescription"` (a string, or a getter for a
 * translated one) to replace them, and `"aria-label"` to name the carousel.
 */
export function Carousel(
	first?: CarouselProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<CarouselProps>(first, second);
	const {
		class: className,
		orientation = "horizontal",
		opts,
		nodes,
		...rest
	} = props;

	const align = opts?.align ?? "start";
	const loop = !!opts?.loop;
	const isVertical = orientation === "vertical";

	const [canScrollPrev, setCanScrollPrev] = signal(false);
	const [canScrollNext, setCanScrollNext] = signal(true);

	const el = div({
		"data-slot": "carousel",
		"data-orientation": orientation,
		role: "region",
		"aria-roledescription": "carousel",
		class: cnReactive("relative", className),
		nodes,
		...rest,
	}) as HTMLElement;

	/** This carousel's own descendants matching `sel` (not a nested one's). */
	const own = (sel: string): HTMLElement[] =>
		Array.from(el.querySelectorAll<HTMLElement>(sel)).filter(
			(n) => n.parentElement?.closest("[data-slot=carousel]") === el,
		);

	/** The scroll container. */
	const getViewport = (): HTMLElement | null =>
		own("[data-slot=carousel-content]")[0] ?? null;

	const scrollPos = (vp: HTMLElement) =>
		isVertical ? vp.scrollTop : vp.scrollLeft;

	const maxScroll = (vp: HTMLElement) =>
		Math.max(
			0,
			isVertical
				? vp.scrollHeight - vp.clientHeight
				: vp.scrollWidth - vp.clientWidth,
		);

	/** The leading padding of an item: the gap, not part of the slide. */
	const leadingPadding = (item: HTMLElement): number => {
		if (typeof getComputedStyle !== "function") return 0;
		const style = getComputedStyle(item);
		return (
			Number.parseFloat(isVertical ? style.paddingTop : style.paddingLeft) || 0
		);
	};

	/**
	 * The scroll position at which each slide rests, per `align`, clamped to
	 * the scrollable range and deduplicated, in ascending order.
	 */
	const snapPositions = (vp: HTMLElement): number[] => {
		const vr = vp.getBoundingClientRect();
		const view = isVertical ? vp.clientHeight : vp.clientWidth;
		const max = maxScroll(vp);
		const pos = scrollPos(vp);
		const out: number[] = [];
		for (const item of own("[data-slot=carousel-item]")) {
			const ir = item.getBoundingClientRect();
			const pad = leadingPadding(item);
			const start =
				(isVertical ? ir.top - vr.top : ir.left - vr.left) + pos + pad;
			const size = (isVertical ? ir.height : ir.width) - pad;
			let target = start;
			if (align === "center") target = start + size / 2 - view / 2;
			else if (align === "end") target = start + size - view;
			target = Math.min(max, Math.max(0, Math.round(target)));
			if (!out.some((p) => Math.abs(p - target) <= 1)) out.push(target);
		}
		return out.sort((a, b) => a - b);
	};

	/**
	 * Where a smooth scroll started by the buttons or keys is heading, until
	 * it gets there (or stops). A click before then steps on from this target
	 * rather than from the current position, which has barely moved, so rapid
	 * clicks advance one slide each.
	 */
	let pending: number | null = null;
	let pendingTimer: ReturnType<typeof setTimeout> | undefined;
	const clearPending = () => {
		pending = null;
		clearTimeout(pendingTimer);
	};

	function updateScrollState() {
		const vp = getViewport();
		if (!vp) return;
		const pos = scrollPos(vp);
		if (pending !== null && Math.abs(pos - pending) <= 1) clearPending();
		const max = maxScroll(vp);
		const wraps = loop && max > 1;
		setCanScrollPrev(wraps || pos > 1);
		setCanScrollNext(wraps || pos < max - 1);
	}

	const scrollToPos = (vp: HTMLElement, target: number) => {
		if (typeof vp.scrollTo === "function") {
			pending = target;
			clearTimeout(pendingTimer);
			// A scroll the user interrupts never arrives; `scrollend` clears it
			// too, and this covers browsers without that event.
			pendingTimer = setTimeout(clearPending, 1000);
			vp.scrollTo({
				[isVertical ? "top" : "left"]: target,
				behavior: "smooth",
			});
		} else if (isVertical) {
			vp.scrollTop = target;
		} else {
			vp.scrollLeft = target;
		}
	};

	const scrollBySlide = (dir: 1 | -1) => {
		const vp = getViewport();
		if (!vp) return;
		const positions = snapPositions(vp);
		if (positions.length === 0) return;
		const pos = pending ?? scrollPos(vp);
		let target =
			dir > 0
				? positions.find((p) => p > pos + 1)
				: [...positions].reverse().find((p) => p < pos - 1);
		if (target === undefined) {
			if (!loop) return;
			target = dir > 0 ? positions[0] : positions[positions.length - 1];
		}
		scrollToPos(vp, target);
	};

	(el as ElementWithContext).__carousel = {
		orientation,
		opts,
		align,
		loop,
		canScrollPrev,
		canScrollNext,
		scrollPrev: () => scrollBySlide(-1),
		scrollNext: () => scrollBySlide(1),
		updateScrollState,
		/** A scroll came to rest: drop any pending target and refresh. */
		scrollEnded: () => {
			clearPending();
			updateScrollState();
		},
	};

	// Keyboard navigation
	el.addEventListener("keydown", (ev: KeyboardEvent) => {
		const ctx = (el as ElementWithContext).__carousel;
		if (ev.key === "ArrowLeft" && orientation === "horizontal") {
			ev.preventDefault();
			ctx.scrollPrev();
		} else if (ev.key === "ArrowRight" && orientation === "horizontal") {
			ev.preventDefault();
			ctx.scrollNext();
		} else if (ev.key === "ArrowUp" && orientation === "vertical") {
			ev.preventDefault();
			ctx.scrollPrev();
		} else if (ev.key === "ArrowDown" && orientation === "vertical") {
			ev.preventDefault();
			ctx.scrollNext();
		}
	});

	return el as HTMLElement;
}

// ── CarouselContent ──────────────────────────────────────────────────────────

/**
 * The scroll container (`data-slot="carousel-content"`, scrolled natively
 * with scroll snapping and a hidden scrollbar) around the flex track the
 * items sit in. `class` goes to the track.
 */
export function CarouselContent(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;

	const viewport = div({
		class:
			"[scrollbar-width:none] [&::-webkit-scrollbar]:hidden focus-visible:outline-none",
		"data-slot": "carousel-content",
	}) as HTMLElement;

	const content = div({
		class: cnReactive("flex", className),
		nodes,
		...rest,
	}) as HTMLElement;

	viewport.appendChild(content);

	// Orientation-based styles, and the scroll state follows real scrolling.
	deferOwned(viewport, (owner) => {
		const carouselEl = viewport.closest("[data-slot=carousel]");
		if (!carouselEl) return;
		const ctx = (carouselEl as ElementWithContext).__carousel;
		const isVertical = ctx?.orientation === "vertical";
		if (isVertical) {
			viewport.classList.add("overflow-y-auto", "overscroll-y-contain");
			viewport.style.scrollSnapType = "y mandatory";
			content.classList.add("-mt-4", "flex-col");
		} else {
			viewport.classList.add("overflow-x-auto", "overscroll-x-contain");
			viewport.style.scrollSnapType = "x mandatory";
			content.classList.add("-ml-4");
		}
		const update = () => ctx?.updateScrollState?.();
		owner.listen(viewport, "scroll", update, { passive: true });
		owner.listen(viewport, "scrollend", () => ctx?.scrollEnded?.(), {
			passive: true,
		});
		// The scroll range changes when the viewport or the track resizes, and
		// when slides are added or removed (which need not resize either).
		if (typeof ResizeObserver === "function") {
			const ro = new ResizeObserver(update);
			ro.observe(viewport);
			ro.observe(content);
			owner.observer(ro);
		}
		if (typeof MutationObserver === "function") {
			const mo = new MutationObserver(update);
			mo.observe(content, { childList: true });
			owner.observer(mo);
		}
		update();
		// Once layout has settled (images, fonts), check again.
		owner.raf(update);
	});

	return viewport as HTMLElement;
}

// ── CarouselItem ─────────────────────────────────────────────────────────────

export function CarouselItem(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;
	const el = div({
		"data-slot": "carousel-item",
		role: "group",
		"aria-roledescription": "slide",
		class: cnReactive("min-w-0 shrink-0 grow-0 basis-full", className),
		style: { scrollSnapAlign: "start" },
		nodes,
		...rest,
	}) as HTMLElement;

	// Orientation-based padding (the gap between slides) and snap alignment.
	deferOwned(el, (owner) => {
		const carouselEl = el.closest("[data-slot=carousel]");
		if (!carouselEl) return;
		const ctx = (carouselEl as ElementWithContext).__carousel;
		const isVertical = ctx?.orientation === "vertical";
		el.classList.add(isVertical ? "pt-4" : "pl-4");
		el.style.scrollSnapAlign = ctx?.align ?? "start";
		// The leading padding is the gap to the previous slide, which the
		// track's negative margin offsets. A negative scroll margin of the same
		// size takes it out of the snap area, so a slide snaps by its content.
		owner.raf(() => {
			if (typeof getComputedStyle !== "function") return;
			const style = getComputedStyle(el);
			const pad =
				Number.parseFloat(isVertical ? style.paddingTop : style.paddingLeft) ||
				0;
			if (pad) {
				if (isVertical) el.style.scrollMarginTop = `${-pad}px`;
				else el.style.scrollMarginLeft = `${-pad}px`;
			}
		});
	});

	return el;
}

// ── CarouselPrevious ─────────────────────────────────────────────────────────

export interface CarouselNavProps extends BaseProps {
	/**
	 * Button variant. A plain value only: the arrow's position classes are
	 * added to the element once it is placed, and a reactive class would
	 * replace them.
	 */
	variant?: ButtonVariant;
	/** Button size. A plain value only, as `variant`. */
	size?: ButtonSize;
	/**
	 * Accessible name of the button, rendered as visually hidden text.
	 * Defaults to `"Previous slide"` on CarouselPrevious and `"Next slide"` on
	 * CarouselNext. A getter (a translated label) stays reactive.
	 */
	label?: string | (() => string);
}

export function CarouselPrevious(
	first?: CarouselNavProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<CarouselNavProps>(first, second);
	const {
		class: className,
		variant = "outline",
		size = "icon",
		label = "Previous slide",
		nodes,
		on,
		...rest
	} = props;

	const el = Button(
		{
			"data-slot": "carousel-previous",
			variant,
			size,
			class: cnReactive("absolute size-8 rounded-full", className),
			on: {
				...on,
				click: (ev: Event) => {
					const carouselEl = (ev.currentTarget as HTMLElement).closest(
						"[data-slot=carousel]",
					);
					if (carouselEl)
						(carouselEl as ElementWithContext).__carousel?.scrollPrev();
					(on as Record<string, (ev: Event) => void>)?.click?.(ev);
				},
			},
			...rest,
		},
		[
			ArrowLeftIcon({ class: "size-4", "aria-hidden": true }),
			span(
				{
					class: "sr-only",
				},
				label,
			) as Node,
			...((Array.isArray(nodes)
				? nodes
				: nodes != null
					? [nodes]
					: []) as Node[]),
		],
	) as HTMLElement;

	// Position based on orientation & bind disabled state
	deferOwned(el, () => {
		const carouselEl = el.closest("[data-slot=carousel]");
		if (carouselEl) {
			const ctx = (carouselEl as ElementWithContext).__carousel;
			const isVertical = ctx?.orientation === "vertical";
			if (isVertical) {
				el.classList.add(
					"-top-12",
					"left-1/2",
					"-translate-x-1/2",
					"rotate-90",
				);
			} else {
				el.classList.add("top-1/2", "-left-12", "-translate-y-1/2");
			}
			if (ctx) {
				ownedEffect(
					el,
					() => {
						(el as HTMLButtonElement).disabled = !ctx.canScrollPrev();
					},
					{ server: true },
				);
			}
		}
	});

	return el as HTMLElement;
}

// ── CarouselNext ─────────────────────────────────────────────────────────────

export function CarouselNext(
	first?: CarouselNavProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<CarouselNavProps>(first, second);
	const {
		class: className,
		variant = "outline",
		size = "icon",
		label = "Next slide",
		nodes,
		on,
		...rest
	} = props;

	const el = Button(
		{
			"data-slot": "carousel-next",
			variant,
			size,
			class: cnReactive("absolute size-8 rounded-full", className),
			on: {
				...on,
				click: (ev: Event) => {
					const carouselEl = (ev.currentTarget as HTMLElement).closest(
						"[data-slot=carousel]",
					);
					if (carouselEl)
						(carouselEl as ElementWithContext).__carousel?.scrollNext();
					(on as Record<string, (ev: Event) => void>)?.click?.(ev);
				},
			},
			...rest,
		},
		[
			ArrowRightIcon({ class: "size-4", "aria-hidden": true }),
			span(
				{
					class: "sr-only",
				},
				label,
			) as Node,
			...((Array.isArray(nodes)
				? nodes
				: nodes != null
					? [nodes]
					: []) as Node[]),
		],
	) as HTMLElement;

	// Position based on orientation & bind disabled state
	deferOwned(el, () => {
		const carouselEl = el.closest("[data-slot=carousel]");
		if (carouselEl) {
			const ctx = (carouselEl as ElementWithContext).__carousel;
			const isVertical = ctx?.orientation === "vertical";
			if (isVertical) {
				el.classList.add(
					"-bottom-12",
					"left-1/2",
					"-translate-x-1/2",
					"rotate-90",
				);
			} else {
				el.classList.add("top-1/2", "-right-12", "-translate-y-1/2");
			}
			if (ctx) {
				ownedEffect(
					el,
					() => {
						(el as HTMLButtonElement).disabled = !ctx.canScrollNext();
					},
					{ server: true },
				);
			}
		}
	});

	return el as HTMLElement;
}
