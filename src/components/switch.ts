import { button as buttonTag, type NodeChildren, span } from "sibujs";
import { bindControlled } from "../lib/controlled";
import { attachCheckboxBridge } from "../lib/form-control";
import { nodeOwner } from "../lib/lifecycle";
import { cn, cnReactive } from "../lib/utils";
import { type BaseProps, normalizeArgs } from "./types";

export interface SwitchProps extends BaseProps {
	checked?: boolean | (() => boolean);
	defaultChecked?: boolean;
	onCheckedChange?: (checked: boolean) => void;
	/** A boolean, or a getter the switch follows reactively. */
	disabled?: boolean | (() => boolean);
	size?: "sm" | "default";
	/** Form field name. Required for the switch to appear in FormData. */
	name?: string;
	/** Submitted value while checked. Defaults to `"on"`, like a native checkbox. */
	value?: string;
	/** Enforced through a real native control, so `checkValidity()` works. */
	required?: boolean;
}

/**
 * A toggle rendered as `<button role="switch">`, backed by a native checkbox
 * for forms.
 *
 * The track transitions only its colors, border and focus shadow, and the
 * thumb only its position; with `prefers-reduced-motion: reduce` neither
 * animates (`motion-reduce:transition-none`). A `class` such as
 * `transition-none` still overrides the track's transition.
 */
export function Switch(
	first?: SwitchProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<SwitchProps>(first, second);
	const {
		class: className,
		checked: controlledChecked,
		defaultChecked = false,
		onCheckedChange,
		disabled,
		size = "default",
		name,
		value,
		required,
		on,
		...rest
	} = props;

	const [isChecked, setIsChecked, isControlled, stopControlled] =
		bindControlled<boolean>(controlledChecked, defaultChecked);

	const el = buttonTag(
		{
			"data-slot": "switch",
			"data-size": size,
			type: "button",
			role: "switch",
			"aria-checked": () => String(isChecked()),
			"aria-required": required ? "true" : undefined,
			"data-state": () => (isChecked() ? "checked" : "unchecked"),
			disabled,
			class: cnReactive(
				"peer group/switch inline-flex shrink-0 items-center rounded-full border border-transparent shadow-xs transition-[color,background-color,border-color,box-shadow] outline-none motion-reduce:transition-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 data-[size=default]:h-[1.15rem] data-[size=default]:w-8 data-[size=sm]:h-3.5 data-[size=sm]:w-6 data-[state=checked]:bg-primary data-[state=unchecked]:bg-input dark:data-[state=unchecked]:bg-input/80",
				className,
			),
			on: {
				...on,
				click: (ev: Event) => {
					// The live control: `disabled` may be a getter.
					if ((ev.currentTarget as HTMLButtonElement).disabled) return;
					const next = !isChecked();
					if (!isControlled) setIsChecked(next);
					onCheckedChange?.(next);
					(on as Record<string, (ev: Event) => void>)?.click?.(ev);
				},
			},
			...rest,
		},
		[
			span({
				"data-slot": "switch-thumb",
				class: cn(
					"pointer-events-none block rounded-full bg-background ring-0 transition-transform motion-reduce:transition-none group-data-[size=default]/switch:size-4 group-data-[size=sm]/switch:size-3 data-[state=checked]:translate-x-[calc(100%-2px)] data-[state=unchecked]:translate-x-0 dark:data-[state=checked]:bg-primary-foreground dark:data-[state=unchecked]:bg-foreground",
				),
				"data-state": () => (isChecked() ? "checked" : "unchecked"),
			}),
		],
	) as HTMLElement;

	// The controlled-prop subscription dies with this element.
	nodeOwner(el).add(stopControlled);

	// Native bridge so the switch actually participates in its form.
	attachCheckboxBridge(el, {
		name,
		value,
		required,
		disabled,
		defaultChecked,
		checked: isChecked,
		onReset: (next) => {
			if (next === isChecked()) return;
			if (!isControlled) setIsChecked(next);
			onCheckedChange?.(next);
		},
	});

	return el;
}
