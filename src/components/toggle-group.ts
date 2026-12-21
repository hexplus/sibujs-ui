import type { VariantProps } from "class-variance-authority";
import { button as buttonTag, div, type NodeChildren, signal } from "sibujs";
import { bindGetterControlled } from "../lib/controlled";
import { type Flag, flagAttr, isOn } from "../lib/flag";
import { deferOwned, nodeOwner, ownedEffect } from "../lib/lifecycle";
import { cnReactive } from "../lib/utils";
import { toggleVariants } from "./toggle";
import {
	type BaseProps,
	type ElementWithContext,
	normalizeArgs,
} from "./types";

export interface ToggleGroupProps
	extends BaseProps,
		VariantProps<typeof toggleVariants> {
	type?: "single" | "multiple";
	/**
	 * A plain value is the initial value: a click toggles items and reports
	 * through `onValueChange`. A getter makes the group controlled — it shows
	 * what the getter returns, and a click only calls `onValueChange`.
	 */
	value?: string | string[] | (() => string | string[]);
	/** Initial value when uncontrolled — the explicit form of a plain `value`. */
	defaultValue?: string | string[];
	onValueChange?: (value: string | string[]) => void;
	spacing?: number;
	/** A boolean, or a getter the group (every item) follows reactively. */
	disabled?: Flag;
}

export interface ToggleGroupItemProps
	extends BaseProps,
		VariantProps<typeof toggleVariants> {
	value: string;
	/** A boolean, or a getter the item follows reactively. */
	disabled?: Flag;
}

export function ToggleGroup(
	first?: ToggleGroupProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<ToggleGroupProps>(first, second);
	const {
		class: className,
		variant = "default",
		size = "default",
		type = "single",
		value: controlledValue,
		defaultValue,
		onValueChange,
		spacing = 0,
		disabled,
		nodes,
		...rest
	} = props;

	const [value, setValue, isControlled, stopControlled] = bindGetterControlled<
		string | string[]
	>(controlledValue, defaultValue ?? (type === "multiple" ? [] : ""));

	const el = div({
		"data-slot": "toggle-group",
		"data-variant": variant,
		"data-size": size,
		"data-spacing": String(spacing),
		"data-disabled": flagAttr(disabled, "true"),
		role: "group",
		style: { "--gap": String(spacing) } as Record<string, string>,
		class: cnReactive(
			"group/toggle-group flex w-fit items-center gap-[--spacing(var(--gap))] rounded-md data-[spacing=default]:data-[variant=outline]:shadow-xs",
			className,
		),
		nodes,
		...rest,
	}) as HTMLElement;

	// The controlled-prop subscription dies with this element.
	nodeOwner(el).add(stopControlled);

	const ctx = {
		variant,
		size,
		spacing,
		type,
		/** The group's `disabled`, read when it is needed. */
		disabled: () => isOn(disabled),
		value,
		/** Ask for `next`; only an uncontrolled group changes on its own. */
		commit: (next: string | string[]) => {
			if (!isControlled) setValue(next);
			onValueChange?.(next);
		},
	};
	(el as ElementWithContext).__toggleGroup = ctx;

	// The items were built before this group (they are its arguments), so
	// hand them the group's variant, size and spacing now, in the same
	// synchronous pass: they are styled from their first paint, and in server
	// markup. Items added later pick the group up when they mount.
	for (const item of el.querySelectorAll("[data-slot=toggle-group-item]")) {
		if (item.closest("[data-slot=toggle-group]") === el)
			(item as ElementWithContext).__toggleGroupItemAttach?.(ctx);
	}

	return el as HTMLElement;
}

export function ToggleGroupItem(
	first?: ToggleGroupItemProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<ToggleGroupItemProps>(first, second);
	const {
		class: className,
		variant: itemVariant,
		size: itemSize,
		value: itemValue,
		disabled: itemDisabled,
		nodes,
		on,
		...rest
	} = props;

	// Variant and size: the item's own until it joins a group, then the
	// group's. A signal, so the class is right from creation and follows the
	// group as soon as it attaches (no frame in between, no flash).
	const [style, setStyle] = signal<{
		variant: ToggleGroupItemProps["variant"];
		size: ToggleGroupItemProps["size"];
	}>({ variant: itemVariant ?? "default", size: itemSize ?? "default" });

	const [groupDisabled, setGroupDisabled] = signal<(() => boolean) | undefined>(
		undefined,
	);

	const el = buttonTag({
		"data-slot": "toggle-group-item",
		"data-value": itemValue,
		"data-state": "off",
		"aria-pressed": "false",
		"data-variant": () => style().variant || "default",
		"data-size": () => style().size || "default",
		"data-spacing": "0",
		type: "button",
		// The item's own `disabled`, or its group's once it joins one; either
		// may be a getter.
		disabled: () => isOn(itemDisabled) || !!groupDisabled()?.(),
		class: cnReactive(
			() => toggleVariants(style()),
			"w-auto min-w-0 shrink-0 px-3 focus:z-10 focus-visible:z-10",
			"data-[spacing=0]:rounded-none data-[spacing=0]:shadow-none data-[spacing=0]:first:rounded-l-md data-[spacing=0]:last:rounded-r-md data-[spacing=0]:data-[variant=outline]:border-l-0 data-[spacing=0]:data-[variant=outline]:first:border-l",
			className,
		),
		nodes,
		...rest,
	}) as HTMLElement;

	let attachedTo: unknown = null;
	/** Take the group's variant, size, spacing, disabled state and value. */
	const attach = (ctx: ElementWithContext["__toggleGroup"]) => {
		if (!ctx || attachedTo === ctx) return;
		attachedTo = ctx;
		setStyle({
			variant: ctx.variant ?? itemVariant ?? "default",
			size: ctx.size ?? itemSize ?? "default",
		});
		el.setAttribute("data-spacing", String(ctx.spacing ?? 0));
		// The group's `disabled` joins the item's own (see the tag's binding).
		// An updater, so the signal holds `ctx.disabled` itself.
		setGroupDisabled(() => ctx.disabled);
		const current = ctx.value();
		const isOn =
			ctx.type === "multiple"
				? Array.isArray(current) && current.includes(itemValue)
				: current === itemValue;
		el.setAttribute("data-state", isOn ? "on" : "off");
		el.setAttribute("aria-pressed", String(isOn));
	};
	// Called by ToggleGroup right after it is built around this item.
	(el as ElementWithContext).__toggleGroupItemAttach = attach;

	// Click handler
	el.addEventListener("click", (ev: Event) => {
		const groupEl = el.closest("[data-slot=toggle-group]");
		if (!groupEl) return;
		const ctx = (groupEl as ElementWithContext).__toggleGroup;
		if (!ctx || ctx.disabled?.() || isOn(itemDisabled)) return;

		const current = ctx.value();
		if (ctx.type === "multiple") {
			const arr = Array.isArray(current) ? [...current] : [];
			const idx = arr.indexOf(itemValue);
			if (idx >= 0) arr.splice(idx, 1);
			else arr.push(itemValue);
			ctx.commit(arr);
		} else {
			ctx.commit(current === itemValue ? "" : itemValue);
		}
		(on as Record<string, (ev: Event) => void>)?.click?.(ev);
	});

	// Reactive state binding after mount
	deferOwned(el, () => {
		const groupEl = el.closest("[data-slot=toggle-group]");
		if (!groupEl) return;
		const ctx = (groupEl as ElementWithContext).__toggleGroup;
		if (!ctx) return;
		// An item inserted into an existing group attaches here.
		attach(ctx);

		ownedEffect(
			el,
			() => {
				const current = ctx.value();
				const isOn =
					ctx.type === "multiple"
						? Array.isArray(current) && current.includes(itemValue)
						: current === itemValue;
				el.setAttribute("data-state", isOn ? "on" : "off");
				el.setAttribute("aria-pressed", String(isOn));
			},
			{ server: true },
		);
	});

	return el;
}
