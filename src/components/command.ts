import {
	div,
	input as inputTag,
	type NodeChild,
	type NodeChildren,
	signal,
	span,
	untracked,
} from "sibujs";
import { SearchIcon } from "../icons";
import { type Flag, flagAttr, isOn } from "../lib/flag";
import { deferOwned, ownedEffect } from "../lib/lifecycle";
import { cnReactive } from "../lib/utils";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "./dialog";
import {
	type BaseProps,
	type ElementWithContext,
	normalizeArgs,
	toChildren,
} from "./types";

// ── Command ──────────────────────────────────────────────────────────────────

export interface CommandProps extends BaseProps {
	onValueChange?: (value: string) => void;
}

export function Command(
	first?: CommandProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<CommandProps>(first, second);
	const { class: className, onValueChange, nodes, ...rest } = props;

	const [query, setQuery] = signal("");
	const [selectedIndex, setSelectedIndex] = signal(0);

	const el = div({
		"data-slot": "command",
		class: cnReactive(
			"flex h-full w-full flex-col overflow-hidden rounded-md bg-popover text-popover-foreground",
			className,
		),
		nodes,
		...rest,
	}) as HTMLElement;

	(el as ElementWithContext).__command = {
		query,
		setQuery: (v: string) => {
			setQuery(v);
			onValueChange?.(v);
		},
		/** Set the query from a controlled input without announcing it back. */
		applyQuery: (v: string) => {
			setQuery(v);
		},
		/**
		 * Announce a query a controlled input's user typed, without applying
		 * it: the input's getter decides what the query becomes.
		 */
		proposeQuery: (v: string) => {
			onValueChange?.(v);
		},
		selectedIndex,
		setSelectedIndex,
		getVisibleItems: () => {
			return Array.from(
				el.querySelectorAll("[data-slot=command-item]:not([data-hidden=true])"),
			) as HTMLElement[];
		},
		filter: () => {
			const q = query().toLowerCase();
			const items = el.querySelectorAll("[data-slot=command-item]");
			const groups = el.querySelectorAll("[data-slot=command-group]");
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

			// Hide groups with no visible items
			groups.forEach((group) => {
				const hasVisible = group.querySelector(
					"[data-slot=command-item]:not([data-hidden=true])",
				);
				(group as HTMLElement).style.display = hasVisible ? "" : "none";
			});

			// Show/hide empty state
			const emptyEl = el.querySelector(
				"[data-slot=command-empty]",
			) as HTMLElement | null;
			if (emptyEl) {
				emptyEl.style.display = visibleCount === 0 ? "" : "none";
			}

			// Reset selection
			setSelectedIndex(0);
			updateSelection();
		},
		updateSelection: () => updateSelection(),
	};

	function updateSelection() {
		const items = (
			el as ElementWithContext
		).__command.getVisibleItems() as HTMLElement[];
		const idx = selectedIndex();
		items.forEach((item, i) => {
			item.setAttribute("data-selected", i === idx ? "true" : "false");
		});
	}

	// Keyboard navigation
	el.addEventListener("keydown", (ev: KeyboardEvent) => {
		const ctx = (el as ElementWithContext).__command;
		const items = ctx.getVisibleItems() as HTMLElement[];
		if (!items.length) return;

		if (ev.key === "ArrowDown") {
			ev.preventDefault();
			setSelectedIndex(Math.min(selectedIndex() + 1, items.length - 1));
			ctx.updateSelection();
		} else if (ev.key === "ArrowUp") {
			ev.preventDefault();
			setSelectedIndex(Math.max(selectedIndex() - 1, 0));
			ctx.updateSelection();
		} else if (ev.key === "Enter") {
			ev.preventDefault();
			const idx = selectedIndex();
			if (items[idx]) items[idx].click();
		}
	});

	return el as HTMLElement;
}

// ── CommandInput ─────────────────────────────────────────────────────────────

export interface CommandInputProps extends BaseProps {
	placeholder?: string;
	/** A boolean, or a getter the input follows reactively. */
	disabled?: Flag;
	/**
	 * The search text. Filters the items on first render.
	 *
	 * A plain string is the initial text; the user edits it freely. A getter
	 * makes the input controlled and authoritative: the input and the filter
	 * follow it, and a user edit is only proposed through the Command's
	 * `onValueChange` — the getter is read again right after, and an edit the
	 * owner did not commit is reverted.
	 */
	value?: string | (() => string);
}

export function CommandInput(
	first?: CommandInputProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<CommandInputProps>(first, second);
	const { class: className, placeholder, disabled, value, ...rest } = props;

	const inputEl = inputTag({
		"data-slot": "command-input",
		type: "text",
		placeholder,
		disabled,
		class: cnReactive(
			"flex h-10 w-full rounded-md bg-transparent py-3 text-sm outline-hidden placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50",
			className,
		),
		...rest,
	}) as HTMLElement;

	const wrapper = div(
		{
			"data-slot": "command-input-wrapper",
			class: "flex h-9 items-center gap-2 border-b px-3",
		},
		[
			SearchIcon({ class: "size-4 shrink-0 opacity-50", "aria-hidden": true }),
			inputEl,
		],
	) as HTMLElement;

	/** The parent Command's context, once this input has found it. */
	let ctx: ElementWithContext["__command"] | null = null;

	/**
	 * Apply `next` to the input and, once connected to a Command, to the
	 * filter too — setting only the input left every item visible until the
	 * user typed.
	 */
	const apply = (next: string) => {
		const input = inputEl as HTMLInputElement;
		if (input.value !== next) input.value = next;
		if (!ctx) return;
		ctx.applyQuery(next);
		ctx.filter();
	};

	// The input shows the value from construction on, with or without a
	// Command around it.
	if (typeof value === "function") {
		// Only the getter is tracked. Filtering reads the query and selection
		// signals, so it runs untracked — synchronously, once per change.
		ownedEffect(wrapper, () => {
			const next = value();
			untracked(() => apply(next));
		});
	} else if (value !== undefined) {
		apply(value);
	}

	// Wire to parent command — skipped if this input was disposed first, so a
	// dead component never attaches a listener.
	deferOwned(wrapper, (owner) => {
		const cmdEl = wrapper.closest("[data-slot=command]");
		if (!cmdEl) return;
		const found = (cmdEl as ElementWithContext).__command;
		if (!found) return;
		ctx = found;
		owner.listen(inputEl, "input", () => {
			const input = inputEl as HTMLInputElement;
			const proposed = input.value;
			if (typeof value !== "function") {
				found.setQuery(proposed);
				found.filter();
				return;
			}
			// Controlled: propose the edit, then settle on whatever the owner
			// committed. A getter backed by a signal has already been applied by
			// the effect above when the owner accepted; a rejection changes no
			// signal, so nothing else would put the committed text back. Filter
			// only if the query actually moves — a rejected proposal is never
			// filtered, and an accepted one is filtered once.
			found.proposeQuery(proposed);
			const committed = untracked(value);
			if (untracked(found.query) !== committed) apply(committed);
			else if (input.value !== committed) input.value = committed;
		});

		// Items exist now: filter them by the value the input already shows.
		if (value !== undefined) apply((inputEl as HTMLInputElement).value);
	});

	return wrapper as HTMLElement;
}

// ── CommandList ──────────────────────────────────────────────────────────────

export function CommandList(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;
	return div({
		"data-slot": "command-list",
		role: "listbox",
		class: cnReactive(
			"max-h-[300px] scroll-py-1 overflow-x-hidden overflow-y-auto",
			className,
		),
		nodes,
		...rest,
	}) as HTMLElement;
}

// ── CommandEmpty ─────────────────────────────────────────────────────────────

export function CommandEmpty(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;
	const el = div({
		"data-slot": "command-empty",
		class: cnReactive("py-6 text-center text-sm", className),
		style: { display: "none" },
		nodes,
		...rest,
	}) as HTMLElement;
	return el as HTMLElement;
}

// ── CommandGroup ─────────────────────────────────────────────────────────────

export interface CommandGroupProps extends BaseProps {
	heading?: string;
}

export function CommandGroup(
	first?: CommandGroupProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<CommandGroupProps>(first, second);
	const { class: className, heading, nodes, ...rest } = props;

	const headingEl = heading
		? div(
				{
					"cmdk-group-heading": "",
					"data-slot": "command-group-heading",
				},
				heading,
			)
		: null;

	// NodeChild[] rather than Node[] so a reactive child survives, with the
	// heading still first.
	const childNodes: NodeChild[] = [];
	if (headingEl) childNodes.push(headingEl as Node);
	childNodes.push(...toChildren(nodes));

	return div(
		{
			"data-slot": "command-group",
			role: "group",
			class: cnReactive(
				"overflow-hidden p-1 text-foreground [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted-foreground",
				className,
			),
			...rest,
		},
		childNodes,
	) as HTMLElement;
}

// ── CommandItem ──────────────────────────────────────────────────────────────

export interface CommandItemProps extends BaseProps {
	/** A boolean, or a getter the item follows reactively. */
	disabled?: Flag;
	value?: string;
	onSelect?: (value: string) => void;
}

export function CommandItem(
	first?: CommandItemProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<CommandItemProps>(first, second);
	const {
		class: className,
		disabled,
		value,
		onSelect,
		nodes,
		on,
		...rest
	} = props;

	const el = div({
		"data-slot": "command-item",
		"data-disabled": flagAttr(disabled, "true"),
		"data-value": value,
		"data-selected": "false",
		"data-hidden": "false",
		role: "option",
		class: cnReactive(
			"relative flex cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-hidden select-none data-[disabled=true]:pointer-events-none data-[disabled=true]:opacity-50 data-[selected=true]:bg-accent data-[selected=true]:text-accent-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 [&_svg:not([class*='text-'])]:text-muted-foreground",
			className,
		),
		nodes,
		on: {
			...on,
			click: (ev: Event) => {
				if (isOn(disabled)) return;
				const val =
					value ?? (ev.currentTarget as HTMLElement).textContent ?? "";
				onSelect?.(val);
				(on as Record<string, (ev: Event) => void>)?.click?.(ev);
			},
		},
		...rest,
	}) as HTMLElement;

	return el as HTMLElement;
}

// ── CommandShortcut ──────────────────────────────────────────────────────────

export function CommandShortcut(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;
	return span({
		"data-slot": "command-shortcut",
		class: cnReactive(
			"ml-auto text-xs tracking-widest text-muted-foreground",
			className,
		),
		nodes,
		...rest,
	}) as HTMLElement;
}

// ── CommandSeparator ─────────────────────────────────────────────────────────

export function CommandSeparator(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, ...rest } = props;
	return div({
		"data-slot": "command-separator",
		role: "separator",
		class: cnReactive("-mx-1 h-px bg-border", className),
		...rest,
	}) as HTMLElement;
}

// ── CommandDialog ────────────────────────────────────────────────────────────

export interface CommandDialogProps extends BaseProps {
	/** Accepts a getter so a parent signal can drive the dialog reactively. */
	open?: boolean | (() => boolean);
	/** Initial open state when uncontrolled. */
	defaultOpen?: boolean;
	onOpenChange?: (open: boolean) => void;
	/**
	 * Title of the dialog, read by assistive tech only (it is visually
	 * hidden). Defaults to `"Command Palette"`. A getter (a translated label)
	 * stays reactive.
	 */
	title?: string | (() => string);
	/**
	 * Description of the dialog, read by assistive tech only. Defaults to
	 * `"Search for a command to run..."`. A getter stays reactive.
	 */
	description?: string | (() => string);
	showCloseButton?: boolean;
	/**
	 * Accessible name of the close button. Defaults to `"Close"`. A getter
	 * stays reactive.
	 */
	closeLabel?: string | (() => string);
}

export function CommandDialog(
	first?: CommandDialogProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<CommandDialogProps>(first, second);
	const {
		open,
		defaultOpen,
		onOpenChange,
		title = "Command Palette",
		description = "Search for a command to run...",
		showCloseButton = true,
		closeLabel,
		nodes,
		...rest
	} = props;

	return Dialog(
		{
			open,
			defaultOpen,
			onOpenChange,
		},
		[
			DialogContent(
				{
					class: "overflow-hidden p-0",
					showCloseButton,
					closeLabel,
				},
				[
					DialogHeader(
						{
							class: "sr-only",
						},
						[DialogTitle(title), DialogDescription(description)],
					),
					Command({
						class:
							"**:data-[slot=command-input-wrapper]:h-12 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted-foreground [&_[cmdk-group]]:px-2 [&_[cmdk-group]:not([hidden])_~[cmdk-group]]:pt-0 [&_[cmdk-input-wrapper]_svg]:h-5 [&_[cmdk-input-wrapper]_svg]:w-5 [&_[cmdk-input]]:h-12 [&_[cmdk-item]]:px-2 [&_[cmdk-item]]:py-3 [&_[cmdk-item]_svg]:h-5 [&_[cmdk-item]_svg]:w-5",
						nodes,
						...rest,
					}),
				],
			),
		],
	) as HTMLElement;
}
