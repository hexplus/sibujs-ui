import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * The variant props a `cva` function takes (its props minus `class` and
 * `className`), read from its signature so this file needs no cva import.
 */
// biome-ignore lint/suspicious/noExplicitAny: matches cva's own `VariantProps` constraint
type VariantsOf<T extends (...args: any) => any> = Omit<
	NonNullable<Parameters<T>[0]>,
	"class" | "className"
>;

/**
 * The variant props of a `cva` function, each also accepted as a getter: a
 * component restyles itself when the getter's value changes (an Alert whose
 * tone follows a status, a Button whose size follows the layout). A getter
 * returns a variant name; leave the prop out for the default.
 */
// biome-ignore lint/suspicious/noExplicitAny: matches cva's own `VariantProps` constraint
export type ReactiveVariantProps<T extends (...args: any) => any> = {
	[K in keyof VariantsOf<T>]?:
		| VariantsOf<T>[K]
		| (() => NonNullable<VariantsOf<T>[K]>);
};

/**
 * The class of an element styled by the `cva` function `variants`, merged
 * (tailwind-merge) with `extra`, normally the user's `class`.
 *
 * With every prop and every `extra` static it returns the same string
 * `cnReactive(variants(props), ...extra)` does, so a component used without
 * getters renders and hydrates exactly as before, with no binding. A getter
 * among `props` or `extra` gives one class getter that reads them all.
 */
export function variantClass<P extends object>(
	variants: (props?: P) => string,
	props: { [K in keyof P]?: P[K] | (() => P[K]) },
	...extra: (ClassValue | (() => string))[]
): string | (() => string) {
	const keys = Object.keys(props) as (keyof P)[];
	if (!keys.some((key) => typeof props[key] === "function")) {
		return cnReactive(variants(props as P), ...extra);
	}
	return cnReactive(
		() => {
			const resolved = {} as P;
			for (const key of keys) {
				const value = props[key];
				resolved[key] = (
					typeof value === "function" ? (value as () => P[keyof P])() : value
				) as P[keyof P];
			}
			return variants(resolved);
		},
		...extra,
	);
}

export function cn(...inputs: ClassValue[]): string {
	return twMerge(clsx(inputs));
}

/**
 * Like cn() but supports reactive class functions.
 * If any input is a function, returns a function that re-evaluates on each call.
 * Used by components when user-provided className may be reactive.
 */
export function cnReactive(
	...inputs: (ClassValue | (() => string))[]
): string | (() => string) {
	const hasFn = inputs.some((i) => typeof i === "function");
	if (hasFn) {
		return () =>
			twMerge(
				clsx(
					inputs.map((i) =>
						typeof i === "function" ? (i as () => string)() : i,
					),
				),
			);
	}
	return twMerge(clsx(inputs as ClassValue[]));
}
