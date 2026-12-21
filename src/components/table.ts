import {
	caption,
	div,
	type NodeChildren,
	table as tableTag,
	tbody,
	td,
	tfoot,
	th,
	thead,
	tr,
} from "sibujs";
import { cnReactive } from "../lib/utils";
import { type BaseProps, normalizeArgs } from "./types";

export function Table(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;

	return div(
		{
			"data-slot": "table-container",
			class: "relative w-full overflow-x-auto",
		},
		[
			tableTag({
				"data-slot": "table",
				class: cnReactive("w-full caption-bottom text-sm", className),
				nodes,
				...rest,
			}),
		],
	) as HTMLElement;
}

export function TableHeader(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;
	return thead({
		"data-slot": "table-header",
		class: cnReactive("[&_tr]:border-b", className),
		nodes,
		...rest,
	}) as HTMLElement;
}

export function TableBody(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;
	return tbody({
		"data-slot": "table-body",
		class: cnReactive("[&_tr:last-child]:border-0", className),
		nodes,
		...rest,
	}) as HTMLElement;
}

export function TableFooter(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;
	return tfoot({
		"data-slot": "table-footer",
		class: cnReactive(
			"border-t bg-muted/50 font-medium [&>tr]:last:border-b-0",
			className,
		),
		nodes,
		...rest,
	}) as HTMLElement;
}

export function TableRow(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;
	return tr({
		"data-slot": "table-row",
		class: cnReactive(
			"border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted",
			className,
		),
		nodes,
		...rest,
	}) as HTMLElement;
}

/**
 * A header cell. Its text stays on one line (`whitespace-nowrap`), as in
 * {@link TableCell}; pass `class: "whitespace-normal"` to let it wrap.
 */
export function TableHead(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;
	return th({
		"data-slot": "table-head",
		class: cnReactive(
			"h-10 px-2 text-left align-middle font-medium whitespace-nowrap text-foreground [&:has([role=checkbox])]:pr-0 [&>[role=checkbox]]:translate-y-[2px]",
			className,
		),
		nodes,
		...rest,
	}) as HTMLElement;
}

/**
 * A data cell. Its content stays on one line (`whitespace-nowrap`) and a wide
 * table scrolls. The cell decides this, not its content: a `break-all` or
 * `break-words` child still does not wrap. For long text, pass
 * `whitespace-normal` to the cell, whose `class` is merged over the default,
 * with a minimum width so the column is not squeezed:
 *
 * @example
 * TableCell({ class: "min-w-64 whitespace-normal" }, [
 *   span({ class: "break-all" }, url),
 * ]);
 */
export function TableCell(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;
	return td({
		"data-slot": "table-cell",
		class: cnReactive(
			"p-2 align-middle whitespace-nowrap [&:has([role=checkbox])]:pr-0 [&>[role=checkbox]]:translate-y-[2px]",
			className,
		),
		nodes,
		...rest,
	}) as HTMLElement;
}

export function TableCaption(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;
	return caption({
		"data-slot": "table-caption",
		class: cnReactive("mt-4 text-sm text-muted-foreground", className),
		nodes,
		...rest,
	}) as HTMLElement;
}
