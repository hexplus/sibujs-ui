import { cva, type VariantProps } from "class-variance-authority";
import { div, type NodeChildren } from "sibujs";
import {
	cnReactive,
	type ReactiveVariantProps,
	variantClass,
} from "../lib/utils";
import { type BaseProps, normalizeArgs } from "./types";

export const alertVariants = cva(
	"relative grid w-full grid-cols-[0_1fr] items-start gap-y-0.5 rounded-lg border px-4 py-3 text-sm has-[>svg]:grid-cols-[calc(var(--spacing)*4)_1fr] has-[>svg]:gap-x-3 [&>svg]:size-4 [&>svg]:translate-y-0.5 [&>svg]:text-current",
	{
		variants: {
			variant: {
				default:
					"bg-card text-card-foreground [--alert-description:var(--muted-foreground)]",
				destructive:
					"bg-card text-destructive [--alert-description:color-mix(in_oklab,var(--destructive)_90%,transparent)] [&>svg]:text-current",
				success:
					"bg-card text-success [--alert-description:color-mix(in_oklab,var(--success)_90%,transparent)] [&>svg]:text-current",
				warning:
					"bg-card text-warning [--alert-description:color-mix(in_oklab,var(--warning)_90%,transparent)] [&>svg]:text-current",
			},
		},
		defaultVariants: {
			variant: "default",
		},
	},
);

/** A value of `Alert`'s `variant` prop. */
export type AlertVariant = NonNullable<
	VariantProps<typeof alertVariants>["variant"]
>;

/**
 * Props for {@link Alert}.
 *
 * `variant` is `"default"`, `"destructive"`, `"success"` or `"warning"`.
 * `success` and `warning` color the text with the `--success` / `--warning`
 * tokens from `default.css` (light and dark); a theme of your own must define
 * them.
 *
 * `variant` also takes a getter: the Alert restyles itself when it changes
 * (a status verdict going success, warning, destructive while it is mounted).
 */
export interface AlertProps
	extends BaseProps,
		ReactiveVariantProps<typeof alertVariants> {
	/**
	 * ARIA role of the root. None by default: a note rendered with the page is
	 * read in its place, and not announced.
	 *
	 * Pass `role: "alert"` for an error the user must act on now, shown while
	 * they work: an assertive live region, which screen readers interrupt to
	 * announce. Pass `role: "status"` for a message that updates meanwhile (a
	 * sync or polling status, a saved notice): a polite one, announced when the
	 * reader is idle. `aria-live` and `aria-atomic` can be passed the same way.
	 *
	 * A `status` region announces changes to content already in the page:
	 * render the Alert first (it may start empty) and update its text. A
	 * `status` Alert inserted together with its message may not be announced.
	 */
	role?: string | (() => string);
}

/**
 * A callout for a message. It is not announced unless you opt into a live
 * region with `role: "alert"` or `role: "status"` (see {@link AlertProps.role}).
 *
 * @example
 * Alert({ variant: "success", role: "status" }, [
 *   AlertTitle("Saved"),
 *   AlertDescription("Your changes are synced."),
 * ]);
 */
export function Alert(
	first?: AlertProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<AlertProps>(first, second);
	const { class: className, variant, nodes, ...rest } = props;

	return div({
		"data-slot": "alert",
		class: variantClass(alertVariants, { variant }, className),
		nodes,
		...rest,
	}) as HTMLElement;
}

export function AlertTitle(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;

	return div({
		"data-slot": "alert-title",
		class: cnReactive(
			"col-start-2 line-clamp-1 min-h-4 font-medium tracking-tight",
			className,
		),
		nodes,
		...rest,
	}) as HTMLElement;
}

/**
 * The message of an {@link Alert}, in the color of its variant. A text color in
 * `class` replaces that color.
 */
export function AlertDescription(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;

	return div({
		"data-slot": "alert-description",
		class: cnReactive(
			"col-start-2 grid justify-items-start gap-1 text-sm text-[color:var(--alert-description,var(--muted-foreground))] [&_p]:leading-relaxed",
			className,
		),
		nodes,
		...rest,
	}) as HTMLElement;
}
