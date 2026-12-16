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
 * An animated loading indicator (`role="status"`, named by `label`). Other
 * props (`id`, `data-*`, `aria-*`, `style`, `on`, ...) are applied to the
 * `<svg>`.
 *
 * `"aria-hidden": true` (or `"true"`) makes it decorative, for a control that
 * already says it is loading (`Button([Spinner({ "aria-hidden": true }),
 * "Saving"])`): it is hidden from assistive tech and gets neither the
 * `status` role nor the default name. `false` keeps the default.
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
		"aria-hidden": ariaHidden,
		...rest
	} = props;
	const hidden = ariaHidden === true || ariaHidden === "true";

	const svg = Loader2Icon({
		...(hidden ? {} : { role: "status" }),
		...rest,
		...(ariaHidden === undefined
			? {}
			: { "aria-hidden": ariaHidden as string | boolean }),
		// A hidden spinner gets no default name; an explicit one is kept.
		...(hidden && ariaLabel == null
			? {}
			: { "aria-label": (ariaLabel ?? label) as string | (() => string) }),
		class: cnReactive("size-4 animate-spin", className),
	});
	if (ref) ref.current = svg;

	return svg as unknown as HTMLElement;
}
