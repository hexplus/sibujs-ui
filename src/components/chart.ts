import { createId, dispose, div, type NodeChildren, span } from "sibujs";
import { deferOwned, inServerRender } from "../lib/lifecycle";
import { cn, cnReactive } from "../lib/utils";
import {
	type BaseProps,
	type ElementWithContext,
	normalizeArgs,
	toChildren,
} from "./types";

/**
 * Chart components provide the styling container for chart libraries.
 *
 * This provides framework-agnostic containers — use any charting library
 * and mount it inside ChartContainer.
 */

export type ChartConfig = Record<
	string,
	{
		label?: string;
		color?: string;
		theme?: Record<"light" | "dark", string>;
	}
>;

export interface ChartContainerProps extends BaseProps {
	config: ChartConfig;
}

export function ChartContainer(
	first?: ChartContainerProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<ChartContainerProps>(first, second);
	const { class: className, config, nodes, ...rest } = props;

	const chartId = createId("chart");

	// Inject ChartStyle as first child (like shadcn)
	const styleEl = ChartStyle({ id: chartId, config });
	const childNodes = [
		styleEl as Node,
		...((Array.isArray(nodes)
			? nodes
			: nodes != null
				? [nodes]
				: []) as Node[]),
	];

	const el = div(
		{
			"data-slot": "chart",
			"data-chart": chartId,
			class: cnReactive(
				"flex aspect-video justify-center text-xs [&_.recharts-cartesian-axis-tick_text]:fill-muted-foreground [&_.recharts-cartesian-grid_line[stroke='#ccc']]:stroke-border/50 [&_.recharts-curve.recharts-tooltip-cursor]:stroke-border [&_.recharts-dot[stroke='#fff']]:stroke-transparent [&_.recharts-layer]:outline-hidden [&_.recharts-polar-grid_[stroke='#ccc']]:stroke-border [&_.recharts-radial-bar-background-sector]:fill-muted [&_.recharts-rectangle.recharts-tooltip-cursor]:fill-muted [&_.recharts-reference-line_[stroke='#ccc']]:stroke-border [&_.recharts-sector]:outline-hidden [&_.recharts-sector[stroke='#fff']]:stroke-transparent [&_.recharts-surface]:outline-hidden",
				className,
			),
			...rest,
		},
		childNodes,
	) as HTMLElement;

	// A ChartTooltipContent rendered inside the container reads its config here.
	(el as ElementWithContext).__chartConfig = config;

	// A server render never emits the <style> element ChartStyle builds, so
	// the server markup carries the light colors inline instead; the browser
	// uses the stylesheet (with its dark-mode rules) once it takes over. The
	// color is the one that stylesheet resolves: it writes `color` first and a
	// nonempty `theme.light` after it under the same selector, so a nonempty
	// `theme.light` wins — hence `||`, not `??`.
	if (inServerRender()) {
		for (const [key, value] of Object.entries(config)) {
			const color = value.theme?.light || value.color;
			if (color) el.style.setProperty(`--color-${key}`, color);
		}
	}

	return el;
}

/**
 * One series entry of a tooltip, in the shape chart libraries hand to their
 * tooltip renderers: `name`, `dataKey`, `value`, `color`, and the hovered
 * data row as `payload`.
 */
export interface ChartTooltipItem {
	name?: string | number;
	dataKey?: string | number;
	value?: unknown;
	color?: string;
	/** `"none"` hides the entry, as chart libraries mark hidden series. */
	type?: string;
	/** The data row under the pointer. */
	payload?: Record<string, unknown>;
	[key: string]: unknown;
}

export interface ChartTooltipContentProps extends BaseProps {
	/**
	 * The series under the pointer. When given, the tooltip renders a label
	 * row and one row per entry (indicator, config label, value), followed by
	 * any children. Without it, the children are the whole tooltip.
	 */
	payload?: ChartTooltipItem[];
	/** The label of the hovered point (an x-axis value, say). */
	label?: string | number;
	/** Formats the label row; receives the resolved label and the payload. */
	labelFormatter?: (
		label: unknown,
		payload: ChartTooltipItem[],
	) => NodeChildren;
	/** Additional classes for the label row. */
	labelClass?: string;
	/** Renders a whole row in place of the indicator, name and value. */
	formatter?: (
		value: unknown,
		name: string | number,
		item: ChartTooltipItem,
		index: number,
		row: Record<string, unknown> | undefined,
	) => NodeChildren;
	/** Overrides the indicator color of every row. */
	color?: string;
	/**
	 * Labels per series key. Defaults to the config of the ChartContainer the
	 * tooltip is rendered in.
	 */
	config?: ChartConfig;
	/** Hide the label row. Applies to a `payload` tooltip. */
	hideLabel?: boolean;
	/** Hide the color indicator of each row. Applies to a `payload` tooltip. */
	hideIndicator?: boolean;
	/** Indicator shape of each row. Defaults to `"dot"`. */
	indicator?: "line" | "dot" | "dashed";
	/**
	 * Key that names a row's config entry, read from the entry and then from
	 * its data row. Defaults to the entry's `name`, then its `dataKey`.
	 */
	nameKey?: string;
	/**
	 * Key that names the label row's config entry. Defaults to the first
	 * entry's `dataKey`, then its `name`.
	 */
	labelKey?: string;
}

/**
 * The config entry of a tooltip entry: a string found under `key` on the
 * entry, or else on its data row, names the config key; otherwise `key`
 * itself does.
 */
function payloadConfig(
	config: ChartConfig,
	item: ChartTooltipItem,
	key: string,
): ChartConfig[string] | undefined {
	const row = item.payload;
	let configKey = key;
	if (typeof item[key] === "string") configKey = item[key] as string;
	else if (row && typeof row[key] === "string") configKey = row[key] as string;
	return configKey in config ? config[configKey] : config[key];
}

/**
 * The first of `keys` that names something: a series name or data key may be
 * `0`, so only `undefined`, `null` and `""` are skipped.
 */
function firstKey(...keys: (string | number | undefined)[]): string {
	for (const k of keys) if (k != null && k !== "") return `${k}`;
	return "value";
}

export function ChartTooltipContent(
	first?: ChartTooltipContentProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<ChartTooltipContentProps>(first, second);
	const {
		class: className,
		payload,
		label,
		labelFormatter,
		labelClass,
		formatter,
		color,
		config: configProp,
		hideLabel = false,
		hideIndicator = false,
		indicator = "dot",
		nameKey,
		labelKey,
		nodes,
		...rest
	} = props;

	const children = toChildren(nodes);
	const el = div(
		{
			"data-slot": "chart-tooltip-content",
			class: cnReactive(
				"grid min-w-[8rem] items-start gap-1.5 rounded-lg border border-border/50 bg-background px-2.5 py-1.5 text-xs shadow-xl",
				className,
			),
			...rest,
		},
		payload ? [] : children,
	) as HTMLElement;

	// No data: the children are the whole tooltip.
	if (!payload) return el;

	const extra = children.length
		? (div({ class: "contents" }, children) as HTMLElement)
		: null;
	const items = payload.filter((item) => item.type !== "none");
	// A single row with a line or dashed indicator carries the label inside.
	const nestLabel = items.length === 1 && indicator !== "dot";

	const labelRow = (config: ChartConfig): HTMLElement | null => {
		// The first visible series names the row; a hidden one never does.
		if (hideLabel || !items.length) return null;
		const [item] = items;
		const key = firstKey(labelKey, item.dataKey, item.name);
		const itemConfig = payloadConfig(config, item, key);
		// A numeric label (a year, or 0) is as valid as a string one.
		const value =
			!labelKey && label != null
				? config[String(label)]?.label || label
				: itemConfig?.label;
		const content = labelFormatter
			? labelFormatter(value, payload)
			: value != null && value !== ""
				? String(value)
				: null;
		if (content == null) return null;
		return div(
			{
				"data-slot": "chart-tooltip-label",
				class: cnReactive("font-medium", labelClass),
			},
			content,
		) as HTMLElement;
	};

	const row = (
		config: ChartConfig,
		item: ChartTooltipItem,
		index: number,
	): Node => {
		const rowClass = cn(
			"flex w-full flex-wrap items-stretch gap-2 [&>svg]:h-2.5 [&>svg]:w-2.5 [&>svg]:text-muted-foreground",
			indicator === "dot" && "items-center",
		);
		if (formatter && item.value !== undefined && item.name != null) {
			return div(
				{ "data-slot": "chart-tooltip-item", class: rowClass },
				formatter(item.value, item.name, item, index, item.payload),
			) as Node;
		}

		const key = firstKey(nameKey, item.name, item.dataKey);
		const itemConfig = payloadConfig(config, item, key);
		const parts: Node[] = [];

		if (!hideIndicator) {
			const mark = div({
				"data-slot": "chart-tooltip-indicator",
				"data-indicator": indicator,
				class: cn(
					"shrink-0 rounded-[2px] border-(--color-border) bg-(--color-bg)",
					indicator === "dot" && "h-2.5 w-2.5",
					indicator === "line" && "w-1",
					indicator === "dashed" &&
						"w-0 border-[1.5px] border-dashed bg-transparent",
					nestLabel && indicator === "dashed" && "my-0.5",
				),
			}) as HTMLElement;
			const markColor =
				color || (item.payload?.fill as string | undefined) || item.color;
			if (markColor) {
				mark.style.setProperty("--color-bg", markColor);
				mark.style.setProperty("--color-border", markColor);
			}
			parts.push(mark);
		}

		const nested = nestLabel ? labelRow(config) : null;
		const nameCell = div({ class: "grid gap-1.5" }, [
			...(nested ? [nested] : []),
			span(
				{ class: "text-muted-foreground" },
				String(itemConfig?.label || (item.name ?? "")),
			) as Node,
		]) as Node;
		const value = item.value;
		const valueCell =
			value != null && value !== "" && value !== false
				? (span(
						{ class: "font-mono font-medium text-foreground tabular-nums" },
						typeof value === "number" ? value.toLocaleString() : String(value),
					) as Node)
				: null;
		parts.push(
			div(
				{
					class: cn(
						"flex flex-1 justify-between leading-none",
						nestLabel ? "items-end" : "items-center",
					),
				},
				[nameCell, ...(valueCell ? [valueCell] : [])],
			) as Node,
		);

		return div(
			{ "data-slot": "chart-tooltip-item", class: rowClass },
			parts,
		) as Node;
	};

	const render = (config: ChartConfig) => {
		const top = nestLabel ? null : labelRow(config);
		// Release the bindings of a previous render (formatter output).
		for (const child of Array.from(el.childNodes))
			if (child !== extra) dispose(child);
		el.replaceChildren(
			...(top ? [top] : []),
			div(
				{ class: "grid gap-1.5" },
				items.map((item, i) => row(config, item, i)),
			) as Node,
			...(extra ? [extra] : []),
		);
	};

	render(configProp ?? {});

	// Without a `config` prop, labels come from the enclosing ChartContainer,
	// which is known once the tooltip is mounted.
	if (!configProp) {
		deferOwned(el, () => {
			const chart = el.closest(
				"[data-slot=chart]",
			) as ElementWithContext | null;
			const config = chart?.__chartConfig as ChartConfig | undefined;
			if (config) render(config);
		});
	}

	return el;
}

export interface ChartLegendContentProps extends BaseProps {
	verticalAlign?: "top" | "bottom";
}

export function ChartLegendContent(
	first?: ChartLegendContentProps | NodeChildren,
	second?: NodeChildren,
): HTMLElement {
	const props = normalizeArgs<ChartLegendContentProps>(first, second);
	const { class: className, verticalAlign = "bottom", nodes, ...rest } = props;

	return div({
		"data-slot": "chart-legend-content",
		class: cnReactive(
			"flex items-center justify-center gap-4",
			verticalAlign === "top" ? "pb-3" : "pt-3",
			className,
		),
		nodes,
		...rest,
	}) as HTMLElement;
}

export interface ChartStyleProps {
	id: string;
	config: ChartConfig;
}

export function ChartStyle(props: ChartStyleProps): HTMLElement {
	const { id, config } = props;

	let css = "";
	for (const [key, value] of Object.entries(config)) {
		if (value.color) {
			css += `[data-chart="${id}"] { --color-${key}: ${value.color}; }\n`;
		}
		if (value.theme) {
			if (value.theme.light) {
				css += `[data-chart="${id}"] { --color-${key}: ${value.theme.light}; }\n`;
			}
			if (value.theme.dark) {
				css += `.dark [data-chart="${id}"] { --color-${key}: ${value.theme.dark}; }\n`;
			}
		}
	}

	const style = document.createElement("style");
	style.textContent = css;
	return style as unknown as HTMLElement;
}
