// @vitest-environment node
// ============================================================================
// Alert role, success/warning variants, Switch motion, NativeSelect dark list
// on the built-in server DOM (no jsdom, no `window`)
// ============================================================================
//
// The browser and adopt-hydration side is in status-variants-motion.test.ts.
// `renderToStringAsync` and the server DOM arrived in SibuJS 4.14, so the CI
// compatibility jobs that install an older SibuJS skip this file.

import * as ssr from "sibujs/ssr";
import { describe, expect, it } from "vitest";
import {
	Alert,
	AlertDescription,
	AlertTitle,
	Badge,
	NativeSelect,
	NativeSelectOption,
	Switch,
} from "../../src/index";

const hasServerDom = typeof ssr.renderToStringAsync === "function";

async function serverRender(build: () => Node): Promise<string> {
	const { html } = await ssr.renderToStringAsync(build, { marker: "none" });
	return html;
}

/** The class attribute of the first element carrying `data-slot="<slot>"`. */
function classOf(html: string, slot: string): string[] {
	const tag = new RegExp(`<[a-z]+[^>]*data-slot="${slot.replace(/[-]/g, "\\-")}"[^>]*>`).exec(html)?.[0] ?? "";
	return (/class="([^"]*)"/.exec(tag)?.[1] ?? "").replace(/&amp;/g, "&").split(/\s+/);
}

describe.skipIf(!hasServerDom)("server render on the server DOM", () => {
	it("runs without a browser DOM", () => {
		expect(typeof window).toBe("undefined");
	});

	it("Alert renders role=alert by default and the role passed otherwise", async () => {
		expect(await serverRender(() => Alert([AlertTitle("Error")]))).toContain('role="alert"');
		const html = await serverRender(() =>
			Alert({ role: "status", "aria-live": "polite" }, [AlertDescription("Synced")]),
		);
		expect(html).toContain('role="status"');
		expect(html).toContain('aria-live="polite"');
		expect(html).not.toContain('role="alert"');
	});

	it("Badge and Alert render the success and warning variants", async () => {
		const badge = await serverRender(() => Badge({ variant: "success" }, "Active"));
		expect(classOf(badge, "badge")).toEqual(expect.arrayContaining(["bg-success", "text-success-foreground"]));
		expect(badge).toContain('data-variant="success"');
		const warningBadge = await serverRender(() => Badge({ variant: "warning" }, "Expiring"));
		expect(classOf(warningBadge, "badge")).toEqual(expect.arrayContaining(["bg-warning", "text-warning-foreground"]));
		const alert = await serverRender(() => Alert({ variant: "warning" }, [AlertTitle("Careful")]));
		expect(classOf(alert, "alert")).toEqual(expect.arrayContaining(["text-warning"]));
		const successAlert = await serverRender(() => Alert({ variant: "success" }, [AlertTitle("Saved")]));
		expect(classOf(successAlert, "alert")).toEqual(expect.arrayContaining(["text-success"]));
	});

	it("Switch renders the limited, reduced-motion-aware transitions", async () => {
		const html = await serverRender(() => Switch({ defaultChecked: true, name: "notify" }));
		const root = classOf(html, "switch");
		expect(root).not.toContain("transition-all");
		expect(root).toEqual(
			expect.arrayContaining(["transition-[color,background-color,border-color,box-shadow]", "motion-reduce:transition-none"]),
		);
		expect(classOf(html, "switch-thumb")).toEqual(
			expect.arrayContaining(["transition-transform", "motion-reduce:transition-none"]),
		);
	});

	it("NativeSelect renders the dark color scheme and option token classes", async () => {
		const html = await serverRender(() =>
			NativeSelect({ defaultValue: "b", name: "size" }, [
				NativeSelectOption({ value: "a" }, "A"),
				NativeSelectOption({ value: "b" }, "B"),
			]),
		);
		expect(classOf(html, "native-select")).toEqual(
			expect.arrayContaining(["dark:[color-scheme:dark]", "[&_option]:bg-popover", "[&_option]:text-popover-foreground"]),
		);
	});
});
