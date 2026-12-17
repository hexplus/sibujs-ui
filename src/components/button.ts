import { cva, type VariantProps } from "class-variance-authority";
import {
	button as buttonTag,
	type ButtonProps as NativeButtonProps,
	type NodeChildren,
} from "sibujs";
import { type ReactiveVariantProps, variantClass } from "../lib/utils";
import { type BaseProps, normalizeArgs } from "./types";

export const buttonVariants = cva(
	"inline-flex shrink-0 items-center justify-center gap-2 rounded-md text-sm font-medium whitespace-nowrap transition-all outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
	{
		variants: {
			variant: {
				default: "bg-primary text-primary-foreground hover:bg-primary/90",
				destructive:
					"bg-destructive text-white hover:bg-destructive/90 focus-visible:ring-destructive dark:bg-destructive/60",
				outline:
					"border bg-background shadow-xs hover:bg-accent hover:text-accent-foreground dark:border-input dark:bg-input/30 dark:hover:bg-input/50",
				secondary:
					"bg-secondary text-secondary-foreground hover:bg-secondary/80",
				ghost:
					"hover:bg-accent hover:text-accent-foreground dark:hover:bg-accent/50",
				link: "text-primary underline-offset-4 hover:underline",
			},
			size: {
				default: "h-9 px-4 py-2 has-[>svg]:px-3",
				xs: "h-6 gap-1 rounded-md px-2 text-xs has-[>svg]:px-1.5 [&_svg:not([class*='size-'])]:size-3",
				sm: "h-8 gap-1.5 rounded-md px-3 has-[>svg]:px-2.5",
				lg: "h-10 rounded-md px-6 has-[>svg]:px-4",
				icon: "size-9",
				"icon-xs": "size-6 rounded-md [&_svg:not([class*='size-'])]:size-3",
				"icon-sm": "size-8",
				"icon-lg": "size-10",
			},
		},
		defaultVariants: {
			variant: "default",
			size: "default",
		},
	},
);

/** A value of `Button`'s `variant` prop. */
export type ButtonVariant = NonNullable<
	VariantProps<typeof buttonVariants>["variant"]
>;
/** A value of `Button`'s `size` prop. */
export type ButtonSize = NonNullable<
	VariantProps<typeof buttonVariants>["size"]
>;

/**
 * Props for {@link Button}. `variant` and `size` also take a getter: the
 * button restyles itself (and updates `data-variant` / `data-size`) when it
 * changes.
 */
export interface ButtonProps
	extends BaseProps,
		ReactiveVariantProps<typeof buttonVariants> {
	/**
	 * A boolean, or a getter the button follows reactively — the same value
	 * the native `button()` factory accepts. `false` removes the attribute.
	 */
	disabled?: NativeButtonProps["disabled"];
	type?: "button" | "submit" | "reset";
}

export function Button(
	first?: ButtonProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<ButtonProps>(first, second);
	const {
		class: className,
		variant = "default",
		size = "default",
		nodes,
		...rest
	} = props;

	return buttonTag({
		"data-slot": "button",
		"data-variant": variant,
		"data-size": size,
		class: variantClass(buttonVariants, { variant, size }, className),
		nodes,
		...rest,
	}) as HTMLElement;
}
