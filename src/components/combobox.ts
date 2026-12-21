import {
	button as buttonTag,
	dispose,
	div,
	input as inputTag,
	type NodeChildren,
	signal,
	span,
	untracked,
} from "sibujs";
import { CheckIcon, ChevronDownIcon, XIcon } from "../icons";
import { bindControlled } from "../lib/controlled";
import { type Flag, flagAttr, followFlag, isOn } from "../lib/flag";
import { createItemLabelRegistry } from "../lib/item-labels";
import {
	deferOwned,
	inServerRender,
	nodeOwner,
	ownedEffect,
} from "../lib/lifecycle";
import { cnReactive } from "../lib/utils";
import { Button } from "./button";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupButton,
	InputGroupInput,
} from "./input-group";
import {
	type BaseProps,
	type ElementWithContext,
	normalizeArgs,
	toChildren,
} from "./types";

// ── Combobox (Root) ──────────────────────────────────────────────────────────

export interface ComboboxProps extends BaseProps {
	/** Accepts a getter so a parent signal can drive the combobox reactively. */
	open?: boolean | (() => boolean);
	defaultOpen?: boolean;
	onOpenChange?: (open: boolean) => void;
	/**
	 * Controlled value: a selection only calls `onValueChange`. A plain value
	 * is fixed, as it has always been here; a getter lets a parent signal drive
	 * it. Use `defaultValue` for an uncontrolled Combobox.
	 */
	value?: string | string[] | (() => string | string[]);
	defaultValue?: string | string[];
	onValueChange?: (value: string | string[]) => void;
	multiple?: boolean;
	/**
	 * Disables the whole combobox: it no longer opens, and selecting an item,
	 * the clear button and the chip remove buttons do nothing, even in a list
	 * that is already open. The root gets `data-disabled`, the input and the
	 * items `aria-disabled="true"`, and the clear and chip remove buttons are
	 * disabled. A boolean, or a getter the Combobox follows reactively.
	 */
	disabled?: Flag;
}

/** The controls of a Combobox a root `disabled` disables. */
const COMBOBOX_CONTROLS =
	"[data-slot=combobox-input], [data-slot=combobox-chip-input], [data-slot=combobox-trigger], [data-slot=combobox-trigger-icon], [data-slot=combobox-clear], [data-slot=combobox-chip-remove]";

/**
 * Disable, or enable again, the inputs and buttons inside `root` (not those of
 * a nested Combobox), and mark its items `aria-disabled`. ComboboxInput's
 * chevron button is found through its icon. Enabling touches only what an
 * earlier call disabled (`touched`), so a control disabled by its own prop
 * stays disabled.
 */
function setOwnControlsDisabled(
	root: HTMLElement,
	on: boolean,
	touched: WeakSet<Element>,
): void {
	const own = (node: Element | null): node is Element =>
		!!node && node.parentElement?.closest("[data-slot=combobox]") === root;
	for (const node of Array.from(root.querySelectorAll(COMBOBOX_CONTROLS))) {
		const control = node.matches("[data-slot=combobox-trigger-icon]")
			? node.closest("button")
			: node;
		if (!own(control)) continue;
		if (on) {
			if (control.hasAttribute("disabled")) continue;
			control.setAttribute("disabled", "");
			if (control.matches("input"))
				control.setAttribute("aria-disabled", "true");
			touched.add(control);
		} else if (touched.has(control)) {
			control.removeAttribute("disabled");
			control.removeAttribute("aria-disabled");
			touched.delete(control);
		}
	}
	for (const item of Array.from(
		root.querySelectorAll("[data-slot=combobox-item]"),
	)) {
		if (!own(item)) continue;
		if (on) item.setAttribute("aria-disabled", "true");
		else item.removeAttribute("aria-disabled");
	}
}

export function Combobox(
	first?: ComboboxProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<ComboboxProps>(first, second);
	const {
		class: className,
		open: controlledOpen,
		defaultOpen = false,
		onOpenChange,
		value: controlledValue,
		defaultValue,
		onValueChange,
		multiple = false,
		disabled,
		nodes,
		...rest
	} = props;

	const [isOpen, setIsOpen, isControlled, stopControlled] =
		bindControlled<boolean>(controlledOpen, defaultOpen);
	const [query, setQuery] = signal("");
	// Routed through bindControlled like `open`, so a getter drives the value
	// instead of being stored as the value itself.
	const [
		selectedValue,
		setSelectedValue,
		isValueControlled,
		stopValueControlled,
	] = bindControlled<string | string[]>(
		controlledValue,
		defaultValue ?? (multiple ? [] : ""),
	);
	const [highlightedIndex, setHighlightedIndex] = signal(-1);

	const el = div({
		"data-slot": "combobox",
		"data-state": () => (isOpen() ? "open" : "closed"),
		"data-disabled": flagAttr(disabled, ""),
		class: cnReactive("relative", className),
		nodes,
		...rest,
	}) as HTMLElement;

	// Disabled while the tree is still being built, not only in the deferred
	// setup of each part: a synchronous server render serializes before that
	// microtask runs. A getter is followed; a part mounted later calls
	// `syncDisabled()` when it sets up.
	const touched = new WeakSet<Element>();
	if (disabled)
		followFlag(el, disabled, (on) => setOwnControlsDisabled(el, on, touched));
	const syncDisabled = () => {
		if (isOn(disabled)) setOwnControlsDisabled(el, true, touched);
	};

	// The controlled-prop subscriptions die with this element.
	nodeOwner(el).add(stopControlled);
	nodeOwner(el).add(stopValueControlled);

	/** The current selection as a list, whatever shape the value arrived in. */
	const selectedList = (): string[] => {
		const cur = selectedValue();
		if (Array.isArray(cur)) return cur;
		return cur ? [cur] : [];
	};

	const commitValue = (next: string | string[]) => {
		if (!isValueControlled) setSelectedValue(next);
		onValueChange?.(next);
	};

	/**
	 * Mounted items by value, so labels derived from the value are recomputed
	 * when the item that carries a label appears later or its content changes.
	 * Only changes that concern a selected value are announced.
	 */
	const itemLabels = createItemLabelRegistry(el, selectedList);

	const openCb = () => {
		if (isOn(disabled)) return;
		if (!isControlled) setIsOpen(true);
		onOpenChange?.(true);
	};

	const closeCb = () => {
		if (!isControlled) setIsOpen(false);
		onOpenChange?.(false);
		setHighlightedIndex(-1);
	};

	const toggleCb = () => {
		if (isOn(disabled)) return;
		isOpen() ? closeCb() : openCb();
	};

	const selectCb = (value: string) => {
		if (isOn(disabled)) return;
		if (multiple) {
			const cur = selectedList();
			const next = cur.includes(value)
				? cur.filter((v: string) => v !== value)
				: [...cur, value];
			commitValue(next);
		} else {
			commitValue(value);
			closeCb();
		}
	};

	/** Explicit `label` props of mounted items, keyed by the item element. */
	const explicitLabels = new WeakMap<HTMLElement, string>();

	/**
	 * Look up an item's label: its `label` prop, else the text of its first
	 * child that has text, so secondary content in the item (a region next to
	 * a country name, say) does not end up in the input. Reactive on the
	 * registry, so a label shown before its item mounted is corrected once it
	 * does. A map lookup rather than a scan of every item, and no selector is
	 * built from the value, since item values are arbitrary strings.
	 */
	const getItemLabel = (value: string): string => {
		const item = itemLabels.label(value);
		if (!item) return value;
		// An explicit label wins even when empty: `label: ""` shows nothing.
		const explicit = explicitLabels.get(item);
		if (explicit !== undefined) return explicit;
		return itemText(item) || value;
	};

	const clearCb = () => {
		if (isOn(disabled)) return;
		commitValue(multiple ? [] : "");
	};

	const removeChip = (value: string) => {
		if (isOn(disabled)) return;
		commitValue(selectedList().filter((v: string) => v !== value));
	};

	const isSelected = (value: string): boolean => {
		if (multiple) return selectedList().includes(value);
		return selectedValue() === value;
	};

	const filterItems = () => {
		const q = query().toLowerCase();
		const items = el.querySelectorAll("[data-slot=combobox-item]");
		const groups = el.querySelectorAll("[data-slot=combobox-group]");
		let visibleCount = 0;

		items.forEach((item) => {
			const text = (item.textContent ?? "").toLowerCase();
			const matches = !q || text.includes(q);
			(item as HTMLElement).setAttribute(
				"data-hidden",
				matches ? "false" : "true",
			);
			(item as HTMLElement).style.display = matches ? "" : "none";
			if (matches) visibleCount++;
		});

		groups.forEach((group) => {
			const hasVisible = group.querySelector(
				"[data-slot=combobox-item]:not([data-hidden=true])",
			);
			(group as HTMLElement).style.display = hasVisible ? "" : "none";
		});

		// Show/hide empty state
		const contentEl = el.querySelector(
			"[data-slot=combobox-content]",
		) as HTMLElement | null;
		if (contentEl) {
			if (visibleCount === 0) {
				contentEl.setAttribute("data-empty", "");
			} else {
				contentEl.removeAttribute("data-empty");
			}
		}

		setHighlightedIndex(visibleCount > 0 ? 0 : -1);
		updateHighlight();
	};

	const getVisibleItems = () =>
		Array.from(
			el.querySelectorAll("[data-slot=combobox-item]:not([data-hidden=true])"),
		) as HTMLElement[];

	const updateHighlight = () => {
		const items = getVisibleItems();
		const idx = highlightedIndex();
		items.forEach((item, i) => {
			if (i === idx) {
				item.setAttribute("data-highlighted", "");
			} else {
				item.removeAttribute("data-highlighted");
			}
		});
	};

	(el as ElementWithContext).__combobox = {
		isOpen,
		query,
		selectedValue,
		selectedList,
		highlightedIndex,
		multiple,
		get disabled() {
			return isOn(disabled);
		},
		/** Disable the parts mounted since the last change, if disabled. */
		syncDisabled,
		open: openCb,
		close: closeCb,
		toggle: toggleCb,
		select: selectCb,
		clear: clearCb,
		removeChip,
		isSelected,
		setQuery: (v: string) => setQuery(v),
		filter: filterItems,
		getVisibleItems,
		getItemLabel,
		/**
		 * Register a mounted item. Without an explicit `label` its label is
		 * read from the DOM, so a change to the item's content (a translated
		 * label switching locale, say) re-derives the labels shown for the
		 * current value. Mutations inside `ignore` (the check indicator,
		 * rewritten on every selection) are not label changes.
		 */
		registerItem: (
			value: string,
			item: HTMLElement,
			ignore: Node,
			label?: string,
		) => {
			if (label !== undefined) explicitLabels.set(item, label);
			else explicitLabels.delete(item);
			return itemLabels.register(value, item, ignore);
		},
		setHighlightedIndex: (idx: number) => {
			setHighlightedIndex(idx);
			updateHighlight();
		},
		updateHighlight,
	};

	// Keyboard navigation
	el.addEventListener("keydown", (ev: KeyboardEvent) => {
		if (!isOpen()) {
			if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
				ev.preventDefault();
				openCb();
			}
			return;
		}
		const items = getVisibleItems();
		if (ev.key === "ArrowDown") {
			ev.preventDefault();
			setHighlightedIndex(Math.min(highlightedIndex() + 1, items.length - 1));
			updateHighlight();
		} else if (ev.key === "ArrowUp") {
			ev.preventDefault();
			setHighlightedIndex(Math.max(highlightedIndex() - 1, 0));
			updateHighlight();
		} else if (ev.key === "Enter") {
			ev.preventDefault();
			const idx = highlightedIndex();
			if (items[idx]) items[idx].click();
		} else if (ev.key === "Escape") {
			ev.preventDefault();
			closeCb();
		}
	});

	// Close on outside click — use a stable handler and attach/detach based
	// on open state. Previously this effect returned a cleanup function, but
	// `effect()` does not honor return-value cleanups, so the listener was
	// leaked on every re-run.
	const outsideClickHandler = (ev: MouseEvent) => {
		if (!el.contains(ev.target as Node)) closeCb();
	};
	ownedEffect(el, () => {
		if (isOpen()) {
			document.addEventListener("mousedown", outsideClickHandler);
		} else {
			document.removeEventListener("mousedown", outsideClickHandler);
		}
	});
	nodeOwner(el).add(() => {
		document.removeEventListener("mousedown", outsideClickHandler);
	});

	return el;
}

/**
 * The label text of an item without an explicit `label`: the text of its
 * first child node that has any (the check indicator has none). Falls back
 * to the whole text content when the item is a single text run.
 */
function itemText(item: HTMLElement): string {
	for (const child of Array.from(item.childNodes)) {
		// Comments (a reactive child's anchor) carry no visible text.
		if (child.nodeType !== 1 && child.nodeType !== 3) continue;
		if (
			child.nodeType === 1 &&
			(child as Element).getAttribute("data-slot") === "combobox-item-indicator"
		)
			continue;
		const text = child.textContent?.trim();
		if (text) return text;
	}
	return item.textContent?.trim() ?? "";
}

// ── ComboboxValue ────────────────────────────────────────────────────────────

export function ComboboxValue(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;
	const el = span({
		"data-slot": "combobox-value",
		class: cnReactive(className),
		nodes,
		...rest,
	}) as HTMLElement;

	deferOwned(el, () => {
		const comboEl = el.closest("[data-slot=combobox]");
		if (comboEl) {
			const ctx = (comboEl as ElementWithContext).__combobox;
			if (ctx) {
				ownedEffect(
					el,
					() => {
						const placeholder = el.getAttribute("data-placeholder") ?? "";
						const labels = (ctx.selectedList() as string[]).map((v: string) =>
							ctx.getItemLabel(v),
						);
						el.textContent =
							labels.length > 0 ? labels.join(", ") : placeholder;
					},
					{ server: true },
				);
			}
		}
	});

	return el;
}

// ── ComboboxTrigger ──────────────────────────────────────────────────────────

export function ComboboxTrigger(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, on, ...rest } = props;
	const el = buttonTag(
		{
			"data-slot": "combobox-trigger",
			type: "button",
			class: cnReactive("[&_svg:not([class*='size-'])]:size-4", className),
			on: {
				...(on as Record<string, (ev: Event) => void>),
				click: (ev: Event) => {
					const comboEl = (ev.currentTarget as HTMLElement).closest(
						"[data-slot=combobox]",
					);
					if (comboEl) (comboEl as ElementWithContext).__combobox?.toggle();
					(on as Record<string, (ev: Event) => void>)?.click?.(ev);
				},
			},
			...rest,
		},
		[
			...toChildren(nodes),
			ChevronDownIcon({
				"data-slot": "combobox-trigger-icon",
				class: "pointer-events-none size-4 text-muted-foreground",
				"aria-hidden": true,
			}) as unknown as Node,
		],
	) as HTMLElement;
	return el;
}

// ── ComboboxClear ────────────────────────────────────────────────────────────

export function ComboboxClear(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, on, ...rest } = props;
	const el = InputGroupButton(
		{
			"data-slot": "combobox-clear",
			variant: "ghost",
			size: "icon-xs",
			class: cnReactive(className),
			on: {
				...(on as Record<string, (ev: Event) => void>),
				click: (ev: Event) => {
					const comboEl = (ev.currentTarget as HTMLElement).closest(
						"[data-slot=combobox]",
					);
					if (comboEl) (comboEl as ElementWithContext).__combobox?.clear();
					(on as Record<string, (ev: Event) => void>)?.click?.(ev);
				},
			},
			...rest,
		},
		[
			XIcon({
				class: "pointer-events-none size-4",
				"aria-hidden": true,
			}) as unknown as Node,
		],
	) as HTMLElement;

	// A disabled Combobox disables its clear button too.
	deferOwned(el, () => {
		const comboEl = el.closest("[data-slot=combobox]");
		(comboEl as ElementWithContext | null)?.__combobox?.syncDisabled();
	});

	return el;
}

// ── ComboboxInput ────────────────────────────────────────────────────────────

export interface ComboboxInputProps extends BaseProps {
	/**
	 * Placeholder of the input. Defaults to `"Search..."`. A getter (a
	 * translated label) stays reactive.
	 */
	placeholder?: string | (() => string);
	/** A boolean, or a getter the input and its buttons follow reactively. */
	disabled?: Flag;
	showTrigger?: boolean;
	/**
	 * Accessible name (`aria-label`) of the chevron button `showTrigger`
	 * renders. The button has no name unless you give one. A getter stays
	 * reactive.
	 */
	triggerLabel?: string | (() => string);
	/**
	 * Accessible name (`aria-label`) of the clear button `showClear` renders.
	 * The button has no name unless you give one. A getter stays reactive.
	 */
	clearLabel?: string | (() => string);
	/**
	 * Render a clear button while there is a value. The chevron trigger is
	 * hidden while the clear button is shown and comes back once the value is
	 * cleared.
	 */
	showClear?: boolean;
}

export function ComboboxInput(
	first?: ComboboxInputProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<ComboboxInputProps>(first, second);
	const {
		class: className,
		placeholder = "Search...",
		disabled,
		showTrigger = true,
		showClear = false,
		triggerLabel,
		clearLabel,
		nodes,
		...rest
	} = props;

	const inputEl = InputGroupInput({
		"data-slot": "combobox-input",
		type: "text",
		placeholder,
		disabled,
		role: "combobox",
		autocomplete: "nope",
		"data-1p-ignore": "",
		"data-lpignore": "true",
		"aria-expanded": "false",
		"aria-autocomplete": "list",
		...rest,
	}) as HTMLInputElement;

	const addonChildren: Node[] = [];
	let triggerBtn: HTMLElement | null = null;

	if (showTrigger) {
		triggerBtn = InputGroupButton(
			{
				size: "icon-xs",
				variant: "ghost",
				"data-slot": "input-group-button",
				class:
					"group-has-data-[slot=combobox-clear]/input-group:hidden data-pressed:bg-transparent",
				disabled,
				...(triggerLabel != null ? { "aria-label": triggerLabel } : {}),
			},
			[
				ChevronDownIcon({
					"data-slot": "combobox-trigger-icon",
					class: "pointer-events-none size-4 text-muted-foreground",
					"aria-hidden": true,
				}) as unknown as Node,
			],
		) as HTMLElement;
		addonChildren.push(triggerBtn);

		// Trigger click toggles combobox
		triggerBtn.addEventListener("click", () => {
			const comboEl = triggerBtn?.closest("[data-slot=combobox]");
			if (comboEl) (comboEl as ElementWithContext).__combobox?.toggle();
			inputEl.focus();
		});
	}

	// Mounted only while there is a value (see the effect below); the
	// chevron hides itself while it is present.
	const clearBtn = showClear
		? ComboboxClear({
				disabled,
				...(clearLabel != null ? { "aria-label": clearLabel } : {}),
			})
		: null;

	// Forward aria-invalid to InputGroup wrapper so border styling applies
	const ariaInvalid = (rest as Record<string, unknown>)["aria-invalid"];

	const addon = InputGroupAddon(
		{
			align: "inline-end",
		},
		addonChildren,
	) as HTMLElement;

	const wrapper = InputGroup(
		{
			class: cnReactive("w-auto", className),
			...(ariaInvalid ? { "aria-invalid": ariaInvalid } : {}),
		},
		[inputEl, addon, ...toChildren(nodes)],
	) as HTMLElement;

	// Wire input events to combobox context
	deferOwned(wrapper, () => {
		const comboEl = wrapper.closest("[data-slot=combobox]");
		if (!comboEl) return;
		const ctx = (comboEl as ElementWithContext).__combobox;
		if (!ctx) return;

		// A disabled Combobox disables its input and the input's buttons. The
		// attribute (not just the property) so a server render carries it too.
		ctx.syncDisabled();

		// The clear button is present only while there is a value.
		if (clearBtn) {
			ownedEffect(
				wrapper,
				() => {
					const hasValue = ctx.selectedList().length > 0;
					if (hasValue && clearBtn.parentNode !== addon) {
						addon.appendChild(clearBtn);
						untracked(() => ctx.syncDisabled());
					} else if (!hasValue && clearBtn.parentNode === addon) {
						clearBtn.remove();
					}
				},
				{ server: true },
			);
			// While unmounted it is outside the wrapper's subtree, which
			// dispose() walks, so release it explicitly.
			nodeOwner(wrapper).add(() => dispose(clearBtn));
		}

		// On typing, filter items and open if closed
		inputEl.addEventListener("input", () => {
			if (ctx.disabled) return;
			ctx.setQuery(inputEl.value);
			ctx.filter();
			if (!ctx.isOpen()) ctx.open();
		});

		// On focus, open dropdown and select input text for easy re-search
		inputEl.addEventListener("focus", () => {
			if (ctx.disabled) return;
			if (!ctx.isOpen()) ctx.open();
			inputEl.select();
		});

		// Show selected value label in input when selection changes
		const server = inServerRender();
		ownedEffect(
			wrapper,
			() => {
				const val = ctx.selectedValue();
				const open = ctx.isOpen();

				// When closed, show the selected label (not the search query)
				if (!open) {
					if (ctx.multiple) {
						// For multi-select, clear the input (chips show the values)
						inputEl.value = "";
					} else {
						const strVal = typeof val === "string" ? val : "";
						inputEl.value = strVal ? ctx.getItemLabel(strVal) : "";
					}
					// Server markup carries the attribute, not the live value.
					if (server) inputEl.setAttribute("value", inputEl.value);
					ctx.setQuery("");
				}

				inputEl.setAttribute("aria-expanded", String(open));
			},
			{ server: true },
		);

		// When opening, reset filter to show all items
		let wasOpen = ctx.isOpen();
		ownedEffect(wrapper, () => {
			const open = ctx.isOpen();
			if (open && !wasOpen) {
				inputEl.value = "";
				ctx.setQuery("");
				// Show all items without calling filter() to avoid reactive loop
				const items = (comboEl as HTMLElement).querySelectorAll(
					"[data-slot=combobox-item]",
				);
				items.forEach((item) => {
					(item as HTMLElement).setAttribute("data-hidden", "false");
					(item as HTMLElement).style.display = "";
				});
				const groups = (comboEl as HTMLElement).querySelectorAll(
					"[data-slot=combobox-group]",
				);
				groups.forEach((g) => {
					(g as HTMLElement).style.display = "";
				});
				const contentEl = (comboEl as HTMLElement).querySelector(
					"[data-slot=combobox-content]",
				);
				if (contentEl) contentEl.removeAttribute("data-empty");
			}
			wasOpen = open;
		});
	});

	return wrapper;
}

// ── ComboboxContent ──────────────────────────────────────────────────────────

export interface ComboboxContentProps extends BaseProps {
	side?: "top" | "bottom" | "left" | "right";
	sideOffset?: number;
	align?: "start" | "center" | "end";
	alignOffset?: number;
}

export function ComboboxContent(
	first?: ComboboxContentProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<ComboboxContentProps>(first, second);
	const {
		class: className,
		side = "bottom",
		sideOffset = 6,
		align = "start",
		alignOffset = 0,
		nodes,
		...rest
	} = props;

	const content = div({
		"data-slot": "combobox-content",
		"data-side": side,
		class: cnReactive(
			"group/combobox-content relative max-h-96 w-(--anchor-width) max-w-(--available-width) min-w-[calc(var(--anchor-width)+--spacing(7))] origin-(--transform-origin) overflow-hidden rounded-md bg-popover text-popover-foreground shadow-md ring-1 ring-foreground/10 duration-100 data-[chips=true]:min-w-(--anchor-width) data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",
			"*:data-[slot=input-group]:m-1 *:data-[slot=input-group]:mb-0 *:data-[slot=input-group]:h-8 *:data-[slot=input-group]:border-input/30 *:data-[slot=input-group]:bg-input/30 *:data-[slot=input-group]:shadow-none",
			className,
		),
		nodes,
		...rest,
	}) as HTMLElement;

	// Position and visibility
	deferOwned(content, () => {
		const comboEl = content.closest("[data-slot=combobox]");
		if (!comboEl) return;
		const ctx = (comboEl as ElementWithContext).__combobox;
		if (!ctx) return;

		content.style.position = "absolute";
		content.style.left = "0";
		content.style.zIndex = "50";

		const positionContent = () => {
			// Find the anchor element (input-group or chips container)
			const anchor =
				comboEl.querySelector("[data-slot=input-group]") ??
				comboEl.querySelector("[data-slot=combobox-chips]") ??
				comboEl;
			const anchorWidth = (anchor as HTMLElement).offsetWidth;

			content.style.width = `${anchorWidth}px`;
			content.style.minWidth = `${anchorWidth}px`;

			if (side === "bottom") {
				content.style.top = `${(anchor as HTMLElement).offsetTop + (anchor as HTMLElement).offsetHeight + sideOffset}px`;
			} else if (side === "top") {
				content.style.bottom = `calc(100% - ${(anchor as HTMLElement).offsetTop}px + ${sideOffset}px)`;
			}

			if (align === "end") {
				content.style.left = "auto";
				content.style.right = `${alignOffset}px`;
			} else if (align === "center") {
				const left = (anchor as HTMLElement).offsetLeft + anchorWidth / 2;
				content.style.left = `${left + alignOffset}px`;
				content.style.transform = "translateX(-50%)";
			} else {
				content.style.left = `${(anchor as HTMLElement).offsetLeft + alignOffset}px`;
			}
		};

		const server = inServerRender();
		ownedEffect(
			content,
			() => {
				const open = ctx.isOpen();
				content.style.display = open ? "" : "none";
				content.setAttribute("data-state", open ? "open" : "closed");
				if (open) {
					content.setAttribute("data-open", "");
					content.removeAttribute("data-closed");
					// Measuring needs a layout, which a server render does not have.
					if (!server) positionContent();
				} else {
					content.setAttribute("data-closed", "");
					content.removeAttribute("data-open");
				}
			},
			{ server: true },
		);
	});

	return content;
}

// ── ComboboxList ─────────────────────────────────────────────────────────────

export function ComboboxList(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;
	return div({
		"data-slot": "combobox-list",
		role: "listbox",
		class: cnReactive(
			"max-h-[min(calc(--spacing(96)---spacing(9)),calc(var(--available-height)---spacing(9)))] scroll-py-1 overflow-y-auto p-1 data-empty:p-0",
			className,
		),
		nodes,
		...rest,
	}) as HTMLElement;
}

// ── ComboboxItem ─────────────────────────────────────────────────────────────

export interface ComboboxItemProps extends BaseProps {
	value: string;
	/**
	 * The text shown in the input and in ComboboxValue when this item is
	 * selected. Defaults to the text of the item's first child that has text,
	 * so extra content after it (a secondary line, a badge) is not copied.
	 */
	label?: string;
	/** A boolean, or a getter the item follows reactively. */
	disabled?: Flag;
	onSelect?: (value: string) => void;
}

export function ComboboxItem(
	first?: ComboboxItemProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<ComboboxItemProps>(first, second);
	const {
		class: className,
		value,
		label,
		disabled,
		onSelect,
		nodes,
		on,
		...rest
	} = props;

	const indicator = span({
		"data-slot": "combobox-item-indicator",
		class:
			"pointer-events-none absolute right-2 flex size-4 items-center justify-center",
	}) as HTMLElement;

	const el = div(
		{
			"data-slot": "combobox-item",
			"data-value": value,
			"data-disabled": flagAttr(disabled, ""),
			"data-hidden": "false",
			role: "option",
			class: cnReactive(
				"relative flex w-full cursor-default items-center gap-2 rounded-sm py-1.5 pr-8 pl-2 text-sm outline-hidden select-none data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
				className,
			),
			...rest,
		},
		[...toChildren(nodes), indicator],
	) as HTMLElement;

	// Event listeners (attached directly for reliable binding)
	el.addEventListener("click", (ev: Event) => {
		if (isOn(disabled)) return;
		const comboEl = el.closest("[data-slot=combobox]");
		const ctx = (comboEl as ElementWithContext | null)?.__combobox;
		// A disabled Combobox selects nothing, even from a list already open.
		if (ctx?.disabled) return;
		ctx?.select(value);
		onSelect?.(value);
		(on as Record<string, (ev: Event) => void>)?.click?.(ev);
	});

	el.addEventListener("mouseenter", () => {
		const comboEl = el.closest("[data-slot=combobox]");
		if (comboEl) {
			const ctx = (comboEl as ElementWithContext).__combobox;
			if (ctx) {
				const items = ctx.getVisibleItems() as HTMLElement[];
				const idx = items.indexOf(el);
				if (idx >= 0) ctx.setHighlightedIndex(idx);
			}
		}
	});

	// Bind check indicator reactively
	deferOwned(el, (owner) => {
		const comboEl = el.closest("[data-slot=combobox]");
		if (comboEl) {
			const ctx = (comboEl as ElementWithContext).__combobox;
			if (ctx) {
				owner.add(ctx.registerItem(value, el, indicator, label));
				ctx.syncDisabled();
				ownedEffect(
					el,
					() => {
						const selected = ctx.isSelected(value);
						el.setAttribute("aria-selected", String(selected));
						indicator.replaceChildren(
							...(selected
								? [
										CheckIcon({
											class: "pointer-events-none size-4 pointer-coarse:size-5",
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

// ── ComboboxGroup ────────────────────────────────────────────────────────────

export function ComboboxGroup(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;
	return div({
		"data-slot": "combobox-group",
		class: cnReactive(className),
		nodes,
		...rest,
	}) as HTMLElement;
}

// ── ComboboxLabel ────────────────────────────────────────────────────────────

export function ComboboxLabel(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;
	return div({
		"data-slot": "combobox-label",
		class: cnReactive(
			"px-2 py-1.5 text-xs text-muted-foreground pointer-coarse:px-3 pointer-coarse:py-2 pointer-coarse:text-sm",
			className,
		),
		nodes,
		...rest,
	}) as HTMLElement;
}

// ── ComboboxEmpty ────────────────────────────────────────────────────────────

export function ComboboxEmpty(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;
	return div({
		"data-slot": "combobox-empty",
		class: cnReactive(
			"hidden w-full justify-center py-2 text-center text-sm text-muted-foreground group-data-empty/combobox-content:flex",
			className,
		),
		nodes,
		...rest,
	}) as HTMLElement;
}

// ── ComboboxSeparator ────────────────────────────────────────────────────────

export function ComboboxSeparator(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, ...rest } = props;
	return div({
		"data-slot": "combobox-separator",
		class: cnReactive("-mx-1 my-1 h-px bg-border", className),
		...rest,
	}) as HTMLElement;
}

// ── ComboboxChips ────────────────────────────────────────────────────────────

export function ComboboxChips(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;
	return div({
		"data-slot": "combobox-chips",
		class: cnReactive(
			"flex min-h-9 flex-wrap items-center gap-1.5 rounded-md border border-input bg-transparent bg-clip-padding px-2.5 py-1.5 text-sm shadow-xs transition-[color,box-shadow] focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring has-aria-invalid:border-destructive has-aria-invalid:ring-[3px] has-aria-invalid:ring-destructive has-data-[slot=combobox-chip]:px-1.5 dark:bg-input/30 dark:has-aria-invalid:border-destructive/50",
			className,
		),
		nodes,
		...rest,
	}) as HTMLElement;
}

// ── ComboboxChip ─────────────────────────────────────────────────────────────

export interface ComboboxChipProps extends BaseProps {
	value: string;
	showRemove?: boolean;
	/**
	 * Accessible name (`aria-label`) of the remove button `showRemove`
	 * renders, such as `"Remove Apple"`. The button has no name unless you give
	 * one. A getter (a translated label) stays reactive.
	 */
	removeLabel?: string | (() => string);
}

export function ComboboxChip(
	first?: ComboboxChipProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<ComboboxChipProps>(first, second);
	const {
		class: className,
		value,
		showRemove = true,
		removeLabel,
		nodes,
		...rest
	} = props;

	const chipNodes = [...toChildren(nodes)];

	if (showRemove) {
		const removeBtn: HTMLElement = Button(
			{
				variant: "ghost",
				size: "icon-xs",
				"data-slot": "combobox-chip-remove",
				class: "-ml-1 opacity-50 hover:opacity-100",
				...(removeLabel != null ? { "aria-label": removeLabel } : {}),
				on: {
					click: (ev: Event) => {
						ev.stopPropagation();
						const comboEl = (ev.currentTarget as HTMLElement).closest(
							"[data-slot=combobox]",
						);
						if (comboEl)
							(comboEl as ElementWithContext).__combobox?.removeChip(value);
					},
				},
			},
			[
				XIcon({
					class: "pointer-events-none size-3",
					"aria-hidden": true,
				}) as unknown as Node,
			],
		) as HTMLElement;
		chipNodes.push(removeBtn);
		// A disabled Combobox disables the remove buttons of its chips.
		deferOwned(removeBtn, () => {
			const comboEl = removeBtn.closest("[data-slot=combobox]");
			(comboEl as ElementWithContext | null)?.__combobox?.syncDisabled();
		});
	}

	return div(
		{
			"data-slot": "combobox-chip",
			class: cnReactive(
				"flex h-[calc(--spacing(5.5))] w-fit items-center justify-center gap-1 rounded-sm bg-muted px-1.5 text-xs font-medium whitespace-nowrap text-foreground has-disabled:pointer-events-none has-disabled:cursor-not-allowed has-disabled:opacity-50 has-data-[slot=combobox-chip-remove]:pr-0",
				className,
			),
			...rest,
		},
		chipNodes,
	) as HTMLElement;
}

// ── ComboboxChipsInput ───────────────────────────────────────────────────────

export function ComboboxChipsInput(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, ...rest } = props;

	// `placeholder` may be a getter (a translated one). It is then written only
	// by the effect below, which also hides it while there are chips, so the
	// two never fight over the attribute.
	const origPlaceholder = (rest as Record<string, unknown>).placeholder as
		| string
		| (() => string)
		| undefined;
	const tagProps: Record<string, unknown> = {
		"data-slot": "combobox-chip-input",
		autocomplete: "nope",
		"data-1p-ignore": "",
		"data-lpignore": "true",
		class: cnReactive("min-w-16 flex-1 outline-none", className),
		...rest,
	};
	if (typeof origPlaceholder === "function") delete tagProps.placeholder;
	const readPlaceholder = (): string =>
		(typeof origPlaceholder === "function"
			? origPlaceholder()
			: origPlaceholder) ?? "";

	const inputEl = inputTag(tagProps) as HTMLElement;

	deferOwned(inputEl, () => {
		const comboEl = inputEl.closest("[data-slot=combobox]");
		const ctx = comboEl
			? (comboEl as ElementWithContext).__combobox
			: undefined;
		if (!ctx) {
			// Outside a Combobox nothing hides it: just follow the getter.
			if (typeof origPlaceholder === "function")
				ownedEffect(
					inputEl,
					() => inputEl.setAttribute("placeholder", readPlaceholder()),
					{ server: true },
				);
			return;
		}
		ctx.syncDisabled();
		inputEl.addEventListener("input", () => {
			if (ctx.disabled) return;
			ctx.setQuery((inputEl as HTMLInputElement).value);
			ctx.filter();
			if (!ctx.isOpen()) ctx.open();
		});
		inputEl.addEventListener("focus", () => {
			if (ctx.disabled) return;
			if (!ctx.isOpen()) ctx.open();
		});
		// Hide placeholder when chips are present
		ownedEffect(
			inputEl,
			() => {
				const hasValues = ctx.selectedList().length > 0;
				// The attribute, which `placeholder` reflects, so a server
				// render's markup carries it too.
				inputEl.setAttribute("placeholder", hasValues ? "" : readPlaceholder());
			},
			{ server: true },
		);
	});

	return inputEl;
}
