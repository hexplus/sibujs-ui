// @vitest-environment node
// ============================================================================
// Spinner and icon ARIA attributes on the server DOM match the browser's
// ============================================================================
//
// The icon factory runs unchanged on the server DOM, so each case below must
// produce the same ARIA attributes the browser test (spinner-aria-hidden.test.ts)
// expects. The values are listed here, not computed, so a drift on either side
// shows up.

import * as ssr from "sibujs/ssr";
import { describe, expect, it } from "vitest";
import { CheckIcon, Spinner } from "../../src/index";

const hasServerDom = typeof ssr.renderToStringAsync === "function";

async function svgAria(build: () => Node): Promise<Record<string, string>> {
	const { html } = await ssr.renderToStringAsync(build, { marker: "none" });
	const tag = /^<svg[^>]*>/.exec(html)?.[0] ?? "";
	const out: Record<string, string> = {};
	for (const [, name, value] of tag.matchAll(/\s(role|aria-hidden|aria-label)="([^"]*)"/g)) out[name] = value;
	return out;
}

describe.skipIf(!hasServerDom)("Spinner and icon ARIA on the server DOM", () => {
	const cases: Array<[string, () => Node, Record<string, string>]> = [
		["Spinner()", () => Spinner(), { role: "status", "aria-label": "Loading" }],
		["Spinner custom label", () => Spinner({ "aria-label": "Cargando" }), { role: "status", "aria-label": "Cargando" }],
		["Spinner aria-hidden=true", () => Spinner({ "aria-hidden": true }), { "aria-hidden": "true" }],
		["Spinner aria-hidden=\"true\"", () => Spinner({ "aria-hidden": "true" }), { "aria-hidden": "true" }],
		["Spinner aria-hidden=false", () => Spinner({ "aria-hidden": false }), { role: "status", "aria-label": "Loading" }],
		[
			"Spinner aria-hidden=\"false\"",
			() => Spinner({ "aria-hidden": "false" }),
			{ role: "status", "aria-hidden": "false", "aria-label": "Loading" },
		],
		[
			"Spinner custom label, hidden",
			() => Spinner({ "aria-label": "Cargando", "aria-hidden": true }),
			{ "aria-hidden": "true", "aria-label": "Cargando" },
		],
		["CheckIcon()", () => CheckIcon(), {}],
		["CheckIcon labelled", () => CheckIcon({ "aria-label": "Done" }), { role: "img", "aria-label": "Done" }],
		[
			"CheckIcon labelled, hidden",
			() => CheckIcon({ "aria-label": "Done", "aria-hidden": true }),
			{ "aria-hidden": "true", "aria-label": "Done" },
		],
	];

	for (const [name, build, expected] of cases) {
		it(`${name}: ${JSON.stringify(expected)}`, async () => {
			expect(await svgAria(build)).toEqual(expected);
		});
	}
});
