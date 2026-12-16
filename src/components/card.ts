import { div, h1, h2, h3, h4, h5, h6, type NodeChildren } from "sibujs";
import { cnReactive } from "../lib/utils";
import { type BaseProps, type HeadingLevel, normalizeArgs } from "./types";

export function Card(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;
	return div({
		"data-slot": "card",
		class: cnReactive(
			"flex flex-col gap-6 rounded-xl border bg-card py-6 text-card-foreground shadow-sm",
			className,
		),
		nodes,
		...rest,
	}) as HTMLElement;
}

export function CardHeader(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;
	return div({
		"data-slot": "card-header",
		class: cnReactive(
			"@container/card-header grid auto-rows-min grid-rows-[auto_auto] items-start gap-2 px-6 has-data-[slot=card-action]:grid-cols-[1fr_auto] [.border-b]:pb-6",
			className,
		),
		nodes,
		...rest,
	}) as HTMLElement;
}

export interface CardTitleProps extends BaseProps {
	/**
	 * Render the title as a heading, `<h1>` to `<h6>`, so it appears in the
	 * document outline. Without it the title is a `<div>`, as before. The
	 * classes are the same either way.
	 */
	level?: HeadingLevel;
}

export function CardTitle(
	first?: CardTitleProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<CardTitleProps>(first, second);
	const { class: className, level, nodes, ...rest } = props;
	// A `div` unless a heading level is asked for.
	const tag = (level && [h1, h2, h3, h4, h5, h6][level - 1]) || div;
	return tag({
		"data-slot": "card-title",
		class: cnReactive("leading-none font-semibold", className),
		nodes,
		...rest,
	}) as HTMLElement;
}

export function CardDescription(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;
	return div({
		"data-slot": "card-description",
		class: cnReactive("text-sm text-muted-foreground", className),
		nodes,
		...rest,
	}) as HTMLElement;
}

export function CardAction(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;
	return div({
		"data-slot": "card-action",
		class: cnReactive(
			"col-start-2 row-span-2 row-start-1 self-start justify-self-end",
			className,
		),
		nodes,
		...rest,
	}) as HTMLElement;
}

export function CardContent(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;
	return div({
		"data-slot": "card-content",
		class: cnReactive("px-6", className),
		nodes,
		...rest,
	}) as HTMLElement;
}

export function CardFooter(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;
	return div({
		"data-slot": "card-footer",
		class: cnReactive("flex items-center px-6 [.border-t]:pt-6", className),
		nodes,
		...rest,
	}) as HTMLElement;
}
