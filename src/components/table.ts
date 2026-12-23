import {
	caption,
	createId,
	div,
	type NodeChildren,
	signal,
	table as tableTag,
	tbody,
	td,
	tfoot,
	th,
	thead,
	tr,
} from "sibujs";
import { nodeOwner, ownedEffect } from "../lib/lifecycle";
import { cnReactive } from "../lib/utils";
import { type BaseProps, normalizeArgs } from "./types";

/** Set `name` on `el`, or remove it when there is no value. */
function writeAttr(el: Element, name: string, value: unknown): void {
	if (value == null || value === false || value === "")
		el.removeAttribute(name);
	else el.setAttribute(name, String(value));
}

/**
 * A table inside a box that scrolls sideways when the columns do not fit.
 * Props go to the `<table>`.
 *
 * While it scrolls, the box is a tab stop, so the arrow keys can scroll it. Name
 * the table (`aria-label`, `aria-labelledby` or a {@link TableCaption}) and the
 * box is then also a region with that name, which is what a screen reader reads
 * when it takes focus.
 *
 * @example
 * Table({ "aria-label": "Orders" }, [TableHeader([...]), TableBody([...])]);
 */
export function Table(
	first?: BaseProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<BaseProps>(first, second);
	const { class: className, nodes, ...rest } = props;
	const captionId = createId("table-caption");

	const table = tableTag({
		"data-slot": "table",
		class: cnReactive("w-full caption-bottom text-sm", className),
		nodes,
		...rest,
	}) as HTMLTableElement;
	const container = div(
		{
			"data-slot": "table-container",
			// The outline is drawn inside the box: a wrapper with rounded corners
			// and `overflow-hidden` would clip one drawn around it.
			class:
				"relative w-full overflow-x-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
		},
		[table],
	) as HTMLElement;

	const [scrolls, setScrolls] = signal(false);
	if (typeof ResizeObserver !== "undefined") {
		// Reports once on insertion, then when the box or the content resizes.
		const ro = new ResizeObserver(() => {
			setScrolls(
				// One pixel of slack: both widths are rounded.
				container.scrollWidth > container.clientWidth + 1 &&
					// An app may move the scrolling to a wrapper of its own.
					getComputedStyle(container).overflowX !== "visible",
			);
		});
		ro.observe(container);
		ro.observe(table);
		nodeOwner(container).observer(ro);
	}

	ownedEffect(container, () => {
		const on = scrolls();
		const read = (name: string): unknown => {
			const value = rest[name];
			return typeof value === "function" ? value() : value;
		};
		const label = on && read("aria-label");
		let labelledby = on && read("aria-labelledby");
		if (on && !label && !labelledby && table.caption) {
			table.caption.id ||= captionId;
			labelledby = table.caption.id;
		}
		writeAttr(container, "tabindex", on && "0");
		// A region needs a name; without one the box is only a tab stop.
		writeAttr(container, "role", (label || labelledby) && "region");
		writeAttr(container, "aria-label", label);
		writeAttr(container, "aria-labelledby", labelledby);
	});

	return container;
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
