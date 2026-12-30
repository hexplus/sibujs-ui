import { div, type NodeChildren, signal, span } from "sibujs";
import { MinusIcon } from "../icons";
import { bindControlled } from "../lib/controlled";
import { type Flag, flagAttr, followFlag } from "../lib/flag";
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
} from "./types";

export interface InputOTPProps extends BaseProps {
	maxLength?: number;
	/**
	 * Controlled value: typing only calls `onValueChange`. A plain string is a
	 * fixed value, as it has always been here; a getter lets a parent signal
	 * drive it. Use `defaultValue` for an uncontrolled InputOTP.
	 */
	value?: string | (() => string);
	defaultValue?: string;
	onValueChange?: (value: string) => void;
	onComplete?: (value: string) => void;
	/** A boolean, or a getter the input follows reactively. */
	disabled?: Flag;
	pattern?: string;
}

export function InputOTP(
	first?: InputOTPProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<InputOTPProps>(first, second);
	const {
		class: className,
		maxLength = 6,
		value: controlledValue,
		defaultValue = "",
		onValueChange,
		onComplete,
		disabled,
		pattern,
		nodes,
		...rest
	} = props;

	const [currentValue, setCurrentValue, isControlled, stopControlled] =
		bindControlled<string>(controlledValue, defaultValue);
	const [focusedIndex, setFocusedIndex] = signal(-1);
	const [isFocused, setIsFocused] = signal(false);

	// Create hidden input for capturing keyboard events
	const hiddenInput = document.createElement("input");
	hiddenInput.type = "text";
	hiddenInput.setAttribute("data-slot", "input-otp-hidden");
	hiddenInput.setAttribute("inputmode", "numeric");
	hiddenInput.setAttribute("autocomplete", "one-time-code");
	if (pattern) hiddenInput.setAttribute("pattern", pattern);
	// The attribute, which `maxLength` reflects: a server DOM need not
	// implement every reflecting property, and server markup carries attributes.
	hiddenInput.setAttribute("maxlength", String(maxLength));
	hiddenInput.style.cssText =
		"position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;z-index:1;";

	hiddenInput.addEventListener("input", () => {
		const val = hiddenInput.value.slice(0, maxLength);
		hiddenInput.value = val;
		const before = currentValue();
		if (!isControlled) setCurrentValue(val);
		onValueChange?.(val);
		// Controlled: the owner has had its chance to accept, adjust or reject
		// the input, so everything below follows what it committed — a rejected
		// paste must neither complete the code nor move the caret.
		const committed = isControlled ? currentValue() : val;
		if (hiddenInput.value !== committed) hiddenInput.value = committed;
		setFocusedIndex(Math.min(committed.length, maxLength - 1));
		if (
			committed.length === maxLength &&
			(!isControlled || committed !== before)
		) {
			onComplete?.(committed);
		}
	});

	hiddenInput.addEventListener("focus", () => {
		setIsFocused(true);
		setFocusedIndex(Math.min(currentValue().length, maxLength - 1));
	});

	hiddenInput.addEventListener("blur", () => {
		setIsFocused(false);
		setFocusedIndex(-1);
	});

	const container = div(
		{
			"data-slot": "input-otp",
			"data-disabled": flagAttr(disabled, ""),
			class: cnReactive(
				"group/input-otp relative flex items-center gap-2 has-disabled:opacity-50",
				className,
			),
			style: { position: "relative" },
			...rest,
		},
		[
			hiddenInput as Node,
			...(Array.isArray(nodes)
				? (nodes as Node[])
				: nodes instanceof Node
					? [nodes]
					: nodes != null
						? [document.createTextNode(String(nodes))]
						: []),
		],
	) as HTMLElement;

	// The controlled-prop subscription dies with this element.
	nodeOwner(container).add(stopControlled);

	followFlag(container, disabled, (on) => {
		hiddenInput.toggleAttribute("disabled", on);
		hiddenInput.style.cursor = on ? "not-allowed" : "pointer";
	});

	// The hidden input is what the user types into; keep it on the value. A
	// server render writes the attribute, which is what its markup carries.
	const server = inServerRender();
	ownedEffect(
		container,
		() => {
			const val = currentValue();
			if (hiddenInput.value !== val) hiddenInput.value = val;
			if (server) hiddenInput.setAttribute("value", val);
		},
		{ server: true },
	);

	(container as ElementWithContext).__inputOtp = {
		value: currentValue,
		focusedIndex,
		isFocused,
		maxLength,
	};

	return container as HTMLElement;
}

export function InputOTPGroup(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;
	return div({
		"data-slot": "input-otp-group",
		class: cnReactive("flex items-center", className),
		nodes,
		...rest,
	}) as HTMLElement;
}

export interface InputOTPSlotProps extends BaseProps {
	index: number;
}

export function InputOTPSlot(
	first?: InputOTPSlotProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<InputOTPSlotProps>(first, second);
	const { class: className, index, ...rest } = props;

	const slotEl = div({
		"data-slot": "input-otp-slot",
		"data-index": String(index),
		class: cnReactive(
			"relative flex h-9 w-9 items-center justify-center border-y border-r border-input text-sm shadow-xs transition-all outline-none first:rounded-l-md first:border-l last:rounded-r-md aria-invalid:border-destructive data-[active=true]:z-10 data-[active=true]:border-ring data-[active=true]:ring-[3px] data-[active=true]:ring-ring data-[active=true]:aria-invalid:border-destructive data-[active=true]:aria-invalid:ring-destructive dark:bg-input/30",
			className,
		),
		...rest,
	}) as HTMLElement;

	const charDisplay = span({
		"data-slot": "input-otp-char",
		class: "pointer-events-none",
	}) as HTMLElement;

	const caret = div(
		{
			"data-slot": "input-otp-caret",
			class:
				"pointer-events-none absolute inset-0 flex items-center justify-center",
			style: { display: "none" },
		},
		[
			div({
				class: "h-4 w-px animate-caret-blink bg-foreground duration-1000",
			}) as HTMLElement as Node,
		],
	) as HTMLElement;

	slotEl.appendChild(charDisplay);
	slotEl.appendChild(caret);

	deferOwned(slotEl, () => {
		const otpEl = slotEl.closest("[data-slot=input-otp]");
		if (otpEl) {
			const ctx = (otpEl as ElementWithContext).__inputOtp;
			if (ctx) {
				ownedEffect(
					slotEl,
					() => {
						const val = ctx.value();
						const focused = ctx.focusedIndex();
						const hasFocus = ctx.isFocused();
						const char = val[index] ?? "";

						charDisplay.textContent = char;

						const isActive = hasFocus && focused === index;
						const isFilled = char !== "";

						slotEl.setAttribute("data-active", String(isActive));

						if (isActive && !isFilled) {
							caret.style.display = "";
						} else {
							caret.style.display = "none";
						}
					},
					{ server: true },
				);
			}
		}
	});

	return slotEl as HTMLElement;
}

export function InputOTPSeparator(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { ...rest } = props;
	return div(
		{
			"data-slot": "input-otp-separator",
			role: "separator",
			...rest,
		},
		[MinusIcon({ "aria-hidden": true }) as unknown as Node],
	) as HTMLElement;
}
