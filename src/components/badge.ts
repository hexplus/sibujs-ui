import { cva, type VariantProps } from "class-variance-authority";
import { type NodeChildren, span } from "sibujs";
import { cnReactive } from "../lib/utils";
import { type BaseProps, normalizeArgs } from "./types";

export const badgeVariants = cva(
	"inline-flex w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-full border border-transparent px-2 py-0.5 text-xs font-medium whitespace-nowrap transition-[color,box-shadow] focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&>svg]:pointer-events-none [&>svg]:size-3",
	{
		variants: {
			variant: {
				default: "bg-primary text-primary-foreground [a&]:hover:bg-primary/90",
				secondary:
					"bg-secondary text-secondary-foreground [a&]:hover:bg-secondary/90",
				destructive:
					"bg-destructive text-white focus-visible:ring-destructive/20 dark:bg-destructive/60 dark:focus-visible:ring-destructive/40 [a&]:hover:bg-destructive/90",
				success:
					"bg-success text-success-foreground focus-visible:ring-success/20 dark:focus-visible:ring-success/40 [a&]:hover:bg-success/90",
				warning:
					"bg-warning text-warning-foreground focus-visible:ring-warning/20 dark:focus-visible:ring-warning/40 [a&]:hover:bg-warning/90",
				outline:
					"border-border text-foreground [a&]:hover:bg-accent [a&]:hover:text-accent-foreground",
				ghost: "[a&]:hover:bg-accent [a&]:hover:text-accent-foreground",
				link: "text-primary underline-offset-4 [a&]:hover:underline",
			},
		},
		defaultVariants: {
			variant: "default",
		},
	},
);

export type BadgeVariant = NonNullable<
	VariantProps<typeof badgeVariants>["variant"]
>;

export interface BadgeProps extends BaseProps {
	/**
	 * Visual style. Defaults to `"default"`. A getter switches it reactively.
	 *
	 * `"success"` and `"warning"` paint `--success` / `--warning` with
	 * their `-foreground` text; both tokens ship in `default.css`, light and
	 * dark. A theme of your own must define all four
	 * (`--success`, `--success-foreground`, `--warning`, `--warning-foreground`).
	 */
	variant?: BadgeVariant | (() => BadgeVariant);
}

export function Badge(
	first?: BadgeProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BadgeProps>(first, second);
	const { class: className, variant = "default", nodes, ...rest } = props;

	if (typeof variant === "function") {
		return span({
			"data-slot": "badge",
			"data-variant": variant,
			class: cnReactive(() => badgeVariants({ variant: variant() }), className),
			nodes,
			...rest,
		}) as HTMLElement;
	}

	return span({
		"data-slot": "badge",
		"data-variant": variant,
		class: cnReactive(badgeVariants({ variant }), className),
		nodes,
		...rest,
	}) as HTMLElement;
}
