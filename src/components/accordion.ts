import {
	button as buttonTag,
	createId,
	div,
	h3,
	type NodeChildren,
} from "sibujs";
import { ChevronDownIcon } from "../icons";
import { bindControlled } from "../lib/controlled";
import { type Flag, followFlag, isOn } from "../lib/flag";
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

export interface AccordionProps extends BaseProps {
	type?: "single" | "multiple";
	defaultValue?: string | string[];
	value?: string | string[] | (() => string | string[]);
	onValueChange?: (value: string | string[]) => void;
	collapsible?: boolean;
}

export function Accordion(
	first?: AccordionProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<AccordionProps>(first, second);
	const {
		class: className,
		type = "single",
		defaultValue,
		value: controlledValue,
		onValueChange,
		collapsible = true,
		nodes,
		on,
		...rest
	} = props;

	const defaultForType: string | string[] =
		defaultValue ?? (type === "multiple" ? [] : "");
	const [value, setValue, isControlled, stopControlled] = bindControlled<
		string | string[]
	>(controlledValue, defaultForType);

	const el = div({
		"data-slot": "accordion",
		class: className,
		nodes,
		on: {
			...on,
			keydown: (ev: Event) => {
				// Keyboard navigation matching Radix exactly
				const key = (ev as KeyboardEvent).key;
				if (["ArrowDown", "ArrowUp", "Home", "End"].includes(key)) {
					const triggers = Array.from(
						el.querySelectorAll(
							"[data-slot=accordion-trigger]:not([disabled])",
						),
					) as HTMLElement[];

					if (triggers.length === 0) return;

					const currentTarget = ev.target as HTMLElement;
					const idx = triggers.indexOf(currentTarget);

					if (idx === -1) return; // not focused on a valid trigger

					ev.preventDefault();

					let nextIdx = idx;
					if (key === "ArrowDown") {
						nextIdx = (idx + 1) % triggers.length;
					} else if (key === "ArrowUp") {
						nextIdx = (idx - 1 + triggers.length) % triggers.length;
					} else if (key === "Home") {
						nextIdx = 0;
					} else if (key === "End") {
						nextIdx = triggers.length - 1;
					}

					triggers[nextIdx].focus();
				}
				(on as Record<string, (ev: Event) => void>)?.keydown?.(ev);
			},
		},
		...rest,
	}) as HTMLElement;

	// The controlled-prop subscription dies with this element.
	nodeOwner(el).add(stopControlled);

	(el as ElementWithContext).__accordion = {
		type,
		collapsible,
		value,
		toggle: (itemValue: string) => {
			const current = value();
			let next: string | string[];

			if (type === "multiple") {
				const arr = Array.isArray(current) ? [...current] : [];
				const idx = arr.indexOf(itemValue);
				if (idx >= 0) arr.splice(idx, 1);
				else arr.push(itemValue);
				next = arr;
			} else {
				next = current === itemValue && collapsible ? "" : itemValue;
			}

			if (!isControlled) setValue(next);
			onValueChange?.(next);
		},
		isOpen: (itemValue: string): boolean => {
			const current = value();
			if (type === "multiple")
				return Array.isArray(current) && current.includes(itemValue);
			return current === itemValue;
		},
	};

	return el as HTMLElement;
}

export interface AccordionItemProps extends BaseProps {
	value: string;
	/** A boolean, or a getter the item (and its trigger) follows reactively. */
	disabled?: Flag;
}

export function AccordionItem(
	first?: AccordionItemProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<AccordionItemProps>(first, second);
	const { class: className, value, disabled, nodes, ...rest } = props;
	const itemId = createId("acc");

	const el = div({
		"data-slot": "accordion-item",
		"data-value": value,
		class: cnReactive("border-b last:border-b-0", className),
		nodes,
		...rest,
	}) as HTMLElement;

	(el as ElementWithContext).__accordionItemId = itemId;
	(el as ElementWithContext).__accordionItemDisabled = () => isOn(disabled);

	// Bind data-state
	deferOwned(el, () => {
		const accordionEl = el.closest("[data-slot=accordion]");
		if (accordionEl) {
			const ctx = (accordionEl as ElementWithContext).__accordion;
			if (ctx) {
				ownedEffect(
					el,
					() => {
						const open = ctx.isOpen(value);
						el.setAttribute("data-state", open ? "open" : "closed");
					},
					{ server: true },
				);
			}
		}
	});

	followFlag(el, disabled, (on) => el.toggleAttribute("data-disabled", on));

	return el;
}

export function AccordionTrigger(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const {
		class: className,
		nodes,
		on,
		disabled: triggerDisabled,
		...rest
	} = props;

	// Exact replicate of ShadCN ChevronDownIcon styling
	const chevron = ChevronDownIcon({
		class:
			"pointer-events-none size-4 shrink-0 translate-y-0.5 text-muted-foreground transition-transform duration-200",
		"aria-hidden": true,
	});

	const triggerNodes = toChildren(nodes);
	triggerNodes.push(chevron);

	const btn = buttonTag(
		{
			"data-slot": "accordion-trigger",
			type: "button",
			class: cnReactive(
				"flex flex-1 items-start justify-between gap-4 rounded-md py-4 text-left text-sm font-medium transition-all outline-none hover:underline focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 [&[data-state=open]>svg]:rotate-180",
				className,
			),
			on: {
				...on,
				click: (ev: Event) => {
					const itemEl = (ev.currentTarget as HTMLElement).closest(
						"[data-slot=accordion-item]",
					);
					const accordionEl = itemEl?.closest("[data-slot=accordion]");
					if (accordionEl && itemEl) {
						// Don't toggle if disabled matching Radix behavior
						const isDisabled =
							!!(itemEl as ElementWithContext).__accordionItemDisabled?.() ||
							(ev.currentTarget as HTMLButtonElement).disabled;
						if (isDisabled) return;
						const itemValue = itemEl.getAttribute("data-value") ?? "";
						(accordionEl as ElementWithContext).__accordion?.toggle(itemValue);
					}
					(on as Record<string, (ev: Event) => void>)?.click?.(ev);
				},
			},
			...rest,
		},
		triggerNodes,
	) as HTMLButtonElement;

	const header = h3(
		{
			class: "flex",
		},
		[btn],
	) as HTMLElement;

	// Bind open state + ARIA reactively mimicking Radix trigger
	deferOwned(header, () => {
		const itemEl = header.closest("[data-slot=accordion-item]");
		const accordionEl = itemEl?.closest("[data-slot=accordion]");

		if (itemEl) {
			const itemDisabled = (itemEl as ElementWithContext)
				.__accordionItemDisabled as (() => boolean) | undefined;
			// The item's and the trigger's own `disabled`, either a getter.
			const anyDisabled = () =>
				!!itemDisabled?.() || isOn(triggerDisabled as Flag | undefined);
			followFlag(btn, anyDisabled, (on) => {
				btn.toggleAttribute("disabled", on);
				btn.toggleAttribute("data-disabled", on);
			});

			const itemId = (itemEl as ElementWithContext).__accordionItemId ?? "";
			const contentId = `${itemId}-content`;
			const triggerId = `${itemId}-trigger`;
			btn.id = triggerId;
			btn.setAttribute("aria-controls", contentId);

			if (accordionEl) {
				const ctx = (accordionEl as ElementWithContext).__accordion;
				const itemValue = itemEl.getAttribute("data-value") ?? "";
				if (ctx) {
					ownedEffect(
						header,
						() => {
							const open = ctx.isOpen(itemValue);
							btn.setAttribute("data-state", open ? "open" : "closed");
							btn.setAttribute("aria-expanded", String(open));
						},
						{ server: true },
					);
				}
			}
		}
	});

	return header;
}

export function AccordionContent(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;

	// Completely exact ShadCN implementation
	const inner = div({
		class: cnReactive("pt-0 pb-4", className),
		nodes,
	}) as HTMLElement;

	const outer = div(
		{
			"data-slot": "accordion-content",
			class:
				"overflow-hidden text-sm data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down",
			...rest,
		},
		[inner],
	) as HTMLElement;

	deferOwned(outer, (owner) => {
		const itemEl = outer.closest("[data-slot=accordion-item]");
		const accordionEl = itemEl?.closest("[data-slot=accordion]");
		if (accordionEl && itemEl) {
			const ctx = (accordionEl as ElementWithContext).__accordion;
			const itemValue = itemEl.getAttribute("data-value") ?? "";
			const itemId = (itemEl as ElementWithContext).__accordionItemId ?? "";
			const contentId = `${itemId}-content`;
			const triggerId = `${itemId}-trigger`;
			outer.id = contentId;
			outer.setAttribute("role", "region");
			outer.setAttribute("aria-labelledby", triggerId);

			// A server render follows the state alone, reactively, so a value
			// that changes while the render settles reaches the panel as it
			// reaches the item and the trigger. Everything below measures layout
			// or animates, which a server render has neither of.
			if (ctx && inServerRender()) {
				const reflect = () => {
					const open = ctx.isOpen(itemValue);
					outer.setAttribute("data-state", open ? "open" : "closed");
					outer.style.display = open ? "" : "none";
				};
				// Once now, as before: a sibujs older than 4.14 runs no effect on
				// the server, and still gets the initial state.
				reflect();
				ownedEffect(outer, reflect, { server: true });
				return;
			}

			if (ctx) {
				// Keep track of dynamic content height when open (for window resizes).
				// ResizeObserver is absent in jsdom and in SSR/older-browser
				// environments, where constructing it would throw — the accordion
				// still works, it just cannot track dynamic height.
				const ro =
					typeof ResizeObserver !== "undefined"
						? new ResizeObserver(() => {
								if (outer.style.display !== "none") {
									outer.style.setProperty(
										"--radix-accordion-content-height",
										`${inner.offsetHeight}px`,
									);
								}
							})
						: null;
				ro?.observe(inner);

				let closeFallbackTimer: ReturnType<typeof setTimeout> | undefined;

				// Hide completely from DOM unmount after animation
				outer.addEventListener("animationend", (e) => {
					if (e.target !== outer) return;
					if (outer.getAttribute("data-state") === "closed") {
						if (closeFallbackTimer) clearTimeout(closeFallbackTimer);
						outer.style.display = "none";
					}
				});

				// Set initial state without animation
				const initialOpen = ctx.isOpen(itemValue);
				outer.setAttribute("data-state", initialOpen ? "open" : "closed");
				outer.style.display = initialOpen ? "" : "none";

				ownedEffect(outer, () => {
					const open = ctx.isOpen(itemValue);
					if (open) {
						if (closeFallbackTimer) clearTimeout(closeFallbackTimer);
						// Unhide with height forced to 0 so the animation starts from collapsed
						outer.style.display = "";
						outer.style.height = "0px";
						outer.style.setProperty(
							"--radix-accordion-content-height",
							`${inner.offsetHeight}px`,
						);
						// Single rAF: browser has laid out at height:0, now trigger the
						// open animation. Owned, so a disposal between scheduling and
						// the frame cancels it instead of mutating detached DOM.
						owner.raf(() => {
							outer.style.height = "";
							outer.setAttribute("data-state", "open");
						});
					} else {
						outer.style.setProperty(
							"--radix-accordion-content-height",
							`${inner.offsetHeight}px`,
						);
						outer.setAttribute("data-state", "closed");

						const styles = window.getComputedStyle(outer);
						const durationStr = styles.animationDuration || "0s";
						const duration = durationStr.includes("ms")
							? parseFloat(durationStr)
							: parseFloat(durationStr) * 1000;

						if (duration > 0 && styles.animationName !== "none") {
							closeFallbackTimer = setTimeout(() => {
								if (outer.getAttribute("data-state") === "closed") {
									outer.style.display = "none";
								}
							}, duration + 50);
						} else {
							outer.style.display = "none";
						}
					}
				});

				// Tie the ResizeObserver, the pending timer, and the effect
				// to the element's disposer so an unmounted accordion item
				// cleans up all its external resources.
				owner.add(() => {
					ro?.disconnect();
					if (closeFallbackTimer) clearTimeout(closeFallbackTimer);
				});
			}
		}
	});

	return outer;
}
