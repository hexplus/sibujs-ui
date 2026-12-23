// A policy like `style-src 'self'` blocks `style` attributes, not CSSOM. A
// style passed to a tag factory as text was written as an attribute (up to
// sibujs 5.3), so no component passes one, and none writes the attribute.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { Checkbox, RadioGroup, RadioGroupItem, Select, Switch } from "../../src/index";

const SRC = join(__dirname, "../../src");
const files = ["components", "lib"].flatMap((dir) =>
	readdirSync(join(SRC, dir)).map((name) => join(SRC, dir, name)),
);

describe("inline styles", () => {
	it("no source file passes style text or writes the style attribute", () => {
		const found = files.flatMap((file) =>
			[
				...readFileSync(file, "utf8").matchAll(
					/\bstyle:\s*["'`].*|setAttribute\(\s*["'`]style.*/g,
				),
			].map((m) => `${file}: ${m[0]}`),
		);
		expect(files.length).toBeGreaterThan(50);
		expect(found).toEqual([]);
	});

	it("the native inputs behind the form controls are hidden by CSSOM and by class", async () => {
		const form = document.createElement("form");
		form.append(
			Checkbox({ name: "a" }),
			Switch({ name: "b" }),
			RadioGroup({ name: "c" }, [RadioGroupItem({ value: "1" })]),
			RadioGroup({ required: true }, [RadioGroupItem({ value: "1" })]),
			Select({ name: "d" }),
		);
		document.body.append(form);
		await new Promise((r) => setTimeout(r, 0));
		const inputs = [
			...form.querySelectorAll<HTMLInputElement>("input[data-slot$=bridge]"),
		];
		expect(inputs).toHaveLength(5);
		for (const input of inputs) {
			expect(input.className).toContain("absolute");
			expect(input.className).toContain("opacity-0");
			expect(input.style.position).toBe("absolute");
			expect(input.style.width).toBe("1px");
			expect(input.style.opacity).toBe("0");
		}
		form.remove();
	});
});
