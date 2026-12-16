import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { readDirection, useDirection } from "../../src/index";

// Issues found while reviewing the documentation site.

const root = join(__dirname, "..", "..");

describe("enter/exit animation utilities", () => {
	// The components used fade-in, fade-out, fade-in-80, zoom-in-90 and
	// slide-in-from-bottom-full, which base.css did not define: they only
	// worked with the separate tw-animate-css package, which sibujs-ui does not
	// depend on.
	it("defines in base.css every animation utility the components use", () => {
		const css = readFileSync(join(root, "src", "themes", "base.css"), "utf8");
		const defined = new Set([...css.matchAll(/@utility ([\w-]+)/g)].map((m) => m[1]));
		const dir = join(root, "src", "components");
		const used = new Set<string>();
		for (const file of readdirSync(dir)) {
			if (!file.endsWith(".ts")) continue;
			const src = readFileSync(join(dir, file), "utf8");
			for (const m of src.matchAll(
				/(?:^|[\s":])((?:animate-(?:in|out))|(?:fade|zoom)-(?:in|out)(?:-\d+)?|slide-(?:in-from|out-to)-(?:top|bottom|left|right)(?:-[\w]+)?)(?=[\s"'`]|$)/gm,
			)) {
				used.add(m[1]);
			}
		}
		expect(used.size).toBeGreaterThan(5);
		const missing = [...used].filter((name) => !defined.has(name)).sort();
		expect(missing).toEqual([]);
	});
});

describe("readDirection", () => {
	it("reads the closest [dir] and falls back to ltr", () => {
		const outer = document.createElement("div");
		outer.setAttribute("dir", "rtl");
		const inner = document.createElement("span");
		outer.appendChild(inner);
		expect(readDirection(inner)).toBe("rtl");
		expect(readDirection(document.createElement("p"))).toBe("ltr");
	});

	it("keeps useDirection as a deprecated alias", () => {
		expect(useDirection).toBe(readDirection);
	});
});
