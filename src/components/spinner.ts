import type { NodeChildren } from "sibujs";
import { Loader2Icon } from "../icons";
import { cnReactive } from "../lib/utils";
import { type BaseProps, normalizeArgs } from "./types";

export interface SpinnerProps extends BaseProps {
	/**
	 * Accessible name of the spinner (its `aria-label`). Defaults to
	 * `"Loading"`. A getter (a translated label) stays reactive. An explicit
	 * `"aria-label"` prop wins over it.
	 */
	label?: string | (() => string);
}

/**
 * An animated loading indicator (`role="status"`). Other props (`id`,
 * `data-*`, `aria-*`, `style`, `on`, ...) are applied to the `<svg>`.
 */
export function Spinner(
	first?: SpinnerProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<SpinnerProps>(first, second);
	const {
		class: className,
		label = "Loading",
		nodes: _nodes,
		ref,
		"aria-label": ariaLabel,
		...rest
	} = props;

	const svg = Loader2Icon({
		role: "status",
		...rest,
		"aria-label": (ariaLabel ?? label) as string | (() => string),
		class: cnReactive("size-4 animate-spin", className),
	});
	if (ref) ref.current = svg;

	return svg as unknown as HTMLElement;
}
