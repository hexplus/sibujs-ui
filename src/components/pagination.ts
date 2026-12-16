import { a, li, type NodeChildren, nav, span, ul } from "sibujs";
import {
	ChevronLeftIcon,
	ChevronRightIcon,
	MoreHorizontalIcon,
} from "../icons";
import { cnReactive } from "../lib/utils";
import { buttonVariants } from "./button";
import { type BaseProps, normalizeArgs } from "./types";

/**
 * The pagination `nav`. Its accessible name defaults to `"pagination"`; pass
 * `"aria-label"` (a string, or a getter for a translated label) to change it.
 */
export function Pagination(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;
	return nav({
		role: "navigation",
		"aria-label": "pagination",
		"data-slot": "pagination",
		class: cnReactive("mx-auto flex w-full justify-center", className),
		nodes,
		...rest,
	}) as HTMLElement;
}

export function PaginationContent(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;
	return ul({
		"data-slot": "pagination-content",
		class: cnReactive("flex flex-row items-center gap-1", className),
		nodes,
		...rest,
	}) as HTMLElement;
}

export function PaginationItem(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { nodes, ...rest } = props;
	return li({
		"data-slot": "pagination-item",
		nodes,
		...rest,
	}) as HTMLElement;
}

export interface PaginationLinkProps extends BaseProps {
	isActive?: boolean;
	size?: "default" | "sm" | "lg" | "icon";
	href?: string;
}

export function PaginationLink(
	first?: PaginationLinkProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<PaginationLinkProps>(first, second);
	const {
		class: className,
		isActive,
		size = "icon",
		href,
		nodes,
		...rest
	} = props;
	return a({
		"aria-current": isActive ? "page" : undefined,
		"data-slot": "pagination-link",
		"data-active": isActive,
		href,
		class: cnReactive(
			buttonVariants({ variant: isActive ? "outline" : "ghost", size }),
			className,
		),
		nodes,
		...rest,
	}) as HTMLElement;
}

/**
 * The accessible name of a previous/next link: the caller's `label` when one
 * is given (so a translated link is named by the words it shows, and keeps a
 * name below `sm`, where the text is hidden), else the English description.
 * An empty label falls back too, so the link is never left unnamed. An
 * explicit `"aria-label"` is spread after this and wins.
 */
function stepLinkName(
	label: string | (() => string) | undefined,
	fallback: string,
): string | (() => string) {
	if (label === undefined) return fallback;
	return typeof label === "function"
		? () => label() || fallback
		: label || fallback;
}

export interface PaginationPreviousProps extends PaginationLinkProps {
	/**
	 * Visible text next to the arrow (hidden below the `sm` breakpoint).
	 * Defaults to `"Previous"`; a getter (a translated label) stays reactive.
	 * The link's accessible name is, in order: an explicit `"aria-label"`
	 * (string or getter), this `label` when you give one (it follows a
	 * getter), or `"Go to previous page"`.
	 * Ignored when children are given: they replace the arrow and the text,
	 * and the name is then `"aria-label"` or the English default.
	 */
	label?: string | (() => string);
}

export function PaginationPrevious(
	first?: PaginationPreviousProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<PaginationPreviousProps>(first, second);
	const { class: className, label, nodes, ...rest } = props;
	return PaginationLink(
		{
			"aria-label": stepLinkName(
				nodes == null ? label : undefined,
				"Go to previous page",
			),
			size: "default",
			class: cnReactive("gap-1 px-2.5 sm:pl-2.5", className),
			...rest,
		},
		nodes ?? [
			ChevronLeftIcon({ "aria-hidden": true }),
			span(
				{
					class: "hidden sm:block",
				},
				label ?? "Previous",
			),
		],
	);
}

export interface PaginationNextProps extends PaginationLinkProps {
	/**
	 * Visible text next to the arrow (hidden below the `sm` breakpoint).
	 * Defaults to `"Next"`; a getter (a translated label) stays reactive. The
	 * link's accessible name is, in order: an explicit `"aria-label"` (string
	 * or getter), this `label` when you give one (it follows a getter), or
	 * `"Go to next page"`.
	 * Ignored when children are given: they replace the arrow and the text,
	 * and the name is then `"aria-label"` or the English default.
	 */
	label?: string | (() => string);
}

export function PaginationNext(
	first?: PaginationNextProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<PaginationNextProps>(first, second);
	const { class: className, label, nodes, ...rest } = props;
	return PaginationLink(
		{
			"aria-label": stepLinkName(
				nodes == null ? label : undefined,
				"Go to next page",
			),
			size: "default",
			class: cnReactive("gap-1 px-2.5 sm:pr-2.5", className),
			...rest,
		},
		nodes ?? [
			span(
				{
					class: "hidden sm:block",
				},
				label ?? "Next",
			),
			ChevronRightIcon({ "aria-hidden": true }),
		],
	);
}

export interface PaginationEllipsisProps extends BaseProps {
	/**
	 * Visually hidden text after the ellipsis icon, read by screen readers
	 * (the icon itself is hidden from them). Defaults to `"More pages"`. A
	 * getter (a translated label) stays reactive.
	 */
	label?: string | (() => string);
}

export function PaginationEllipsis(
	first?: PaginationEllipsisProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<PaginationEllipsisProps>(first, second);
	const { class: className, label = "More pages", ...rest } = props;
	return span(
		{
			"data-slot": "pagination-ellipsis",
			class: cnReactive("flex size-9 items-center justify-center", className),
			...rest,
		},
		[
			MoreHorizontalIcon({ class: "size-4", "aria-hidden": true }),
			span(
				{
					class: "sr-only",
				},
				label,
			),
		],
	) as HTMLElement;
}
