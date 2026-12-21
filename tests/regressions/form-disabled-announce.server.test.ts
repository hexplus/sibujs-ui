// @vitest-environment node
// ============================================================================
// Getter `disabled`, number input and Toaster live regions on the built-in
// server DOM. The browser side is in form-disabled-announce.test.ts.
// ============================================================================

import * as ssr from "sibujs/ssr";
import { describe, expect, it } from "vitest";
import {
	Checkbox,
	Combobox,
	ComboboxContent,
	ComboboxInput,
	ComboboxList,
	DropdownMenuItem,
	Field,
	Input,
	InputOTP,
	NativeSelect,
	NativeSelectOption,
	RadioGroup,
	RadioGroupItem,
	Select,
	SelectTrigger,
	SelectValue,
	Slider,
	Toaster,
	ToggleGroup,
	ToggleGroupItem,
} from "../../src/index";

const hasServerDom = typeof ssr.renderToStringAsync === "function";

async function serverRender(build: () => Node): Promise<string> {
	const { html } = await ssr.renderToStringAsync(build, { marker: "none" });
	return html;
}

/** Opening tags of the elements `name` in `html`. */
const tags = (html: string, name: string) => html.match(new RegExp(`<${name}\\b[^>]*>`, "g")) ?? [];
const isDisabled = (tag = "") => /\sdisabled(=|\s|>|\/)/.test(tag);

describe.skipIf(!hasServerDom)("server render on the server DOM", () => {
	for (const off of [true, false]) {
		it(`writes a getter disabled returning ${off}`, async () => {
			const disabled = () => off;
			const number = await serverRender(() => Input({ type: "number", disabled }));
			const controls = [...tags(number, "input"), ...tags(number, "button")];
			expect(controls).toHaveLength(3);
			expect(controls.map(isDisabled)).toEqual([off, off, off]);

			const select = await serverRender(() =>
				NativeSelect({ disabled }, [NativeSelectOption({ value: "a", disabled }, "A")]),
			);
			expect(isDisabled(tags(select, "select")[0])).toBe(off);
			expect(isDisabled(tags(select, "option")[0])).toBe(off);

			const field = await serverRender(() =>
				Field({ disabled }, [Checkbox({ name: "ok", disabled })]),
			);
			expect(field.includes('data-disabled="true"')).toBe(off);
			expect(isDisabled(tags(field, "button")[0])).toBe(off);
			expect(isDisabled(tags(field, "input")[0])).toBe(off);
		});
	}

	for (const off of [true, false]) {
		it(`writes a getter disabled returning ${off} on the composite controls`, async () => {
			const disabled = () => off;
			const item = await serverRender(() => DropdownMenuItem({ disabled }, "Copy"));
			expect(item.includes("data-disabled")).toBe(off);
			expect(item.includes('tabindex="0"')).toBe(!off);

			const slider = await serverRender(() => Slider({ defaultValue: [5], disabled }));
			expect(slider.includes('aria-disabled="true"')).toBe(off);

			const otp = await serverRender(() => InputOTP({ maxLength: 4, disabled }));
			expect(isDisabled(tags(otp, "input")[0])).toBe(off);

			const group = await serverRender(() =>
				ToggleGroup({ type: "single", disabled }, [ToggleGroupItem({ value: "a" }, "A")]),
			);
			expect(isDisabled(tags(group, "button")[0])).toBe(off);

			const radios = await serverRender(() => RadioGroup({ disabled }, [RadioGroupItem({ value: "a" })]));
			expect(radios.includes('data-disabled="true"')).toBe(off);

			const select = await serverRender(() => Select({ disabled }, [SelectTrigger([SelectValue()])]));
			expect(isDisabled(tags(select, "button")[0])).toBe(off);

			const combo = await serverRender(() =>
				Combobox({ disabled }, [ComboboxInput({ showTrigger: false }), ComboboxContent([ComboboxList([])])]),
			);
			expect(isDisabled(tags(combo, "input")[0])).toBe(off);
		});
	}

	it("steppers: false renders a lone input", async () => {
		const html = await serverRender(() => Input({ type: "number", steppers: false, id: "max" }));
		expect(html).toMatch(/^<input\b/);
		expect(tags(html, "button")).toHaveLength(0);
	});

	it("Toaster renders its empty live regions", async () => {
		const html = await serverRender(() => Toaster());
		expect(html).toContain('aria-live="polite"');
		expect(html).toContain('aria-live="assertive"');
	});
});
