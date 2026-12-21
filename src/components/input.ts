import {
	button as buttonTag,
	div,
	input as inputTag,
	type NodeChildren,
} from "sibujs";
import { ChevronDownIcon, ChevronUpIcon } from "../icons";
import { cnReactive } from "../lib/utils";
import { type BaseProps, normalizeArgs } from "./types";

export interface InputProps extends BaseProps {
	type?: string;
	placeholder?: string;
	/** A boolean, or a getter the input (and its step buttons) follow reactively. */
	disabled?: boolean | (() => boolean);
	value?: string | (() => string);
	name?: string;
	id?: string;
	required?: boolean;
	readonly?: boolean;
	min?: string;
	max?: string;
	step?: string;
	/**
	 * `type: "number"` only: `false` leaves out the step buttons and returns the
	 * `<input>` itself, as every other type does, instead of a wrapper. The
	 * arrow keys still step the value. Defaults to `true`.
	 */
	steppers?: boolean;
	/**
	 * `type: "number"` only: accessible name of the step-up button. Defaults
	 * to `"Increase"`. A getter (a translated label) stays reactive.
	 */
	increaseLabel?: string | (() => string);
	/**
	 * `type: "number"` only: accessible name of the step-down button. Defaults
	 * to `"Decrease"`. A getter (a translated label) stays reactive.
	 */
	decreaseLabel?: string | (() => string);
}

const BASE_INPUT_CLASS =
	"h-9 w-full min-w-0 rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-xs transition-[color,box-shadow] outline-none selection:bg-primary selection:text-primary-foreground file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm dark:bg-input/30";

const FOCUS_CLASS =
	"focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring";

const INVALID_CLASS =
	"aria-invalid:border-destructive aria-invalid:ring-destructive";

/** Hides the browser's own spin buttons. */
const NO_SPINNER_CLASS =
	"[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none";

/**
 * A styled native `<input>`, which is what it returns.
 *
 * `type: "number"` is the exception: it returns a wrapper
 * (`div[data-slot=input-number]`) holding the input and two step buttons.
 * `class` goes to the wrapper; every other prop (`id`, `name`, `aria-*`, `on`,
 * `ref`) goes to the input. Code that needs the control itself (to focus it, or
 * to add `aria-describedby`) takes it from `ref`, or from the wrapper with
 * `querySelector("[data-slot=input]")`. With `steppers: false` there is no
 * wrapper and the input is returned, so a helper can treat every type alike.
 *
 * @example
 * const max = Input({ type: "number", steppers: false, min: "1" });
 * max.setAttribute("aria-describedby", "max-help");
 */
export function Input(
	first?: InputProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<InputProps>(first, second);
	const {
		class: className,
		type,
		disabled,
		steppers = true,
		increaseLabel = "Increase",
		decreaseLabel = "Decrease",
		...rest
	} = props;

	if (type !== "number" || !steppers) {
		return inputTag({
			type,
			disabled,
			"data-slot": "input",
			class: cnReactive(
				BASE_INPUT_CLASS,
				FOCUS_CLASS,
				INVALID_CLASS,
				type === "number" && NO_SPINNER_CLASS,
				className,
			),
			...rest,
		}) as HTMLElement;
	}

	// Number input: wrapper with stepper buttons
	const inputEl = inputTag({
		type: "number",
		disabled,
		"data-slot": "input",
		class: cnReactive(
			"h-full w-full min-w-0 bg-transparent px-3 py-1 text-base outline-none selection:bg-primary selection:text-primary-foreground placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
			NO_SPINNER_CLASS,
		),
		...rest,
	}) as HTMLInputElement;

	function step(direction: number) {
		// The live control: `disabled` may be a getter, or set on the input later.
		// A read-only input is not stepped, as its own spin buttons would not.
		if (inputEl.disabled || inputEl.readOnly) return;
		if (direction > 0) inputEl.stepUp();
		else inputEl.stepDown();
		inputEl.dispatchEvent(new Event("input", { bubbles: true }));
		inputEl.dispatchEvent(new Event("change", { bubbles: true }));
	}

	const stepBtnClass =
		"flex h-1/2 items-center justify-center text-muted-foreground/80 hover:text-foreground hover:bg-accent/50 transition-colors cursor-pointer disabled:pointer-events-none disabled:opacity-50";

	return div(
		{
			"data-slot": "input-number",
			class: cnReactive(
				"flex h-9 w-full min-w-0 items-center rounded-md border border-input bg-transparent shadow-xs transition-[color,box-shadow] has-[input:focus-visible]:border-ring has-[input:focus-visible]:ring-[3px] has-[input:focus-visible]:ring-ring has-[input:disabled]:cursor-not-allowed has-[input:disabled]:opacity-50 dark:bg-input/30",
				"has-[input[aria-invalid=true]]:border-destructive has-[input[aria-invalid=true]]:ring-destructive",
				className,
			),
		},
		[
			inputEl,
			div(
				{
					class: "flex h-full shrink-0 flex-col border-l border-input",
				},
				[
					buttonTag(
						{
							type: "button",
							tabindex: "-1",
							disabled,
							"aria-label": increaseLabel,
							class: `${stepBtnClass} w-6 rounded-tr-[calc(var(--radius)-1px)] border-b border-input`,
							on: { click: () => step(1) },
						},
						[
							ChevronUpIcon({
								class: "size-3",
								"aria-hidden": true,
							}) as unknown as Node,
						],
					),
					buttonTag(
						{
							type: "button",
							tabindex: "-1",
							disabled,
							"aria-label": decreaseLabel,
							class: `${stepBtnClass} w-6 rounded-br-[calc(var(--radius)-1px)]`,
							on: { click: () => step(-1) },
						},
						[
							ChevronDownIcon({
								class: "size-3",
								"aria-hidden": true,
							}) as unknown as Node,
						],
					),
				],
			),
		],
	) as HTMLElement;
}
