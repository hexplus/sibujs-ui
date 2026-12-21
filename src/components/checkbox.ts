import { button as buttonTag, type NodeChildren, span } from "sibujs";
import { CheckIcon } from "../icons";
import { bindControlled } from "../lib/controlled";
import { attachCheckboxBridge } from "../lib/form-control";
import { nodeOwner, ownedEffect } from "../lib/lifecycle";
import { cnReactive } from "../lib/utils";
import { type BaseProps, normalizeArgs } from "./types";

export interface CheckboxProps extends BaseProps {
	checked?: boolean | (() => boolean);
	defaultChecked?: boolean;
	onCheckedChange?: (checked: boolean) => void;
	/** A boolean, or a getter the checkbox follows reactively. */
	disabled?: boolean | (() => boolean);
	/** Form field name. Required for the checkbox to appear in FormData. */
	name?: string;
	/** Submitted value while checked. Defaults to `"on"`, like a native checkbox. */
	value?: string;
	/** Enforced through a real native control, so `checkValidity()` works. */
	required?: boolean;
}

export function Checkbox(
	first?: CheckboxProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<CheckboxProps>(first, second);
	const {
		class: className,
		checked: controlledChecked,
		defaultChecked = false,
		onCheckedChange,
		disabled,
		name,
		value,
		required,
		on,
		...rest
	} = props;

	const [isChecked, setIsChecked, isControlled, stopControlled] =
		bindControlled<boolean>(controlledChecked, defaultChecked);

	const indicator = span({
		"data-slot": "checkbox-indicator",
		class: "grid place-content-center text-current transition-none",
	});

	const el = buttonTag(
		{
			"data-slot": "checkbox",
			type: "button",
			role: "checkbox",
			"aria-checked": () => String(isChecked()),
			"data-state": () => (isChecked() ? "checked" : "unchecked"),
			disabled,
			"aria-required": required ? "true" : undefined,
			class: cnReactive(
				"peer size-4 shrink-0 rounded-[4px] border border-input shadow-xs transition-shadow outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground dark:bg-input/30 dark:data-[state=checked]:bg-primary",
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
		[indicator],
	) as HTMLElement;

	// The controlled-prop subscription dies with this element.
	nodeOwner(el).add(stopControlled);

	// Update indicator content reactively — owned, so it stops on dispose
	// instead of mutating detached DOM forever.
	ownedEffect(
		el,
		() => {
			// One replaceChildren() with the icon already built, rather than a
			// clear and an append: during an adopting hydration the icon claims
			// the server's, which must still be in place when the swap happens.
			indicator.replaceChildren(
				...(isChecked()
					? [CheckIcon({ class: "size-3.5", "aria-hidden": true }) as Node]
					: []),
			);
		},
		{ server: true },
	);

	// Native bridge so the checkbox actually participates in its form.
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
