// ============================================================================
// Alert role, success/warning variants, Switch motion, NativeSelect dark list
// ============================================================================
//
// Downstream reports:
//
//   - Alert always used role="alert", an assertive live region, which is wrong
//     for a status line that polls and for a static note. It now has no role
//     unless one is passed; this pins that down, including on the server and
//     through adopt hydration.
//   - Badge and Alert had no success or warning variants. They paint the new
//     `--success` / `--warning` tokens (default.css, light and dark; see
//     tests/theme-contrast.test.ts for their contrast).
//   - Switch animated with `transition-all` and ignored
//     `prefers-reduced-motion`. It now transitions only the color, border and
//     shadow properties that change (the thumb: `transform`), and neither
//     animates under `motion-reduce`.
//   - NativeSelect's native option list took light system colors in Windows
//     dark mode. The select sets `color-scheme: dark` under `.dark`, and its
//     options use the popover tokens.
//
// Each is checked in the browser DOM (jsdom) and through adopt hydration; the
// built-in server DOM is covered by status-variants-motion.server.test.ts.

import { signal } from "sibujs";
import * as ssr from "sibujs/ssr";
import * as testing from "sibujs/testing";
import { afterEach, describe, expect, it } from "vitest";
import {
	Alert,
	AlertDescription,
	AlertTitle,
	Badge,
	type BadgeVariant,
	NativeSelect,
	NativeSelectOptGroup,
	NativeSelectOption,
	Switch,
} from "../../src/index";

afterEach(() => {
	document.body.replaceChildren();
});

const classesOf = (el: Element) => (el.getAttribute("class") ?? "").split(/\s+/);

describe("Alert role", () => {
	it("has no role by default, so a static note is not announced", () => {
		const el = Alert([AlertTitle("Note")]);
		expect(el.hasAttribute("role")).toBe(false);
		expect(Alert({ variant: "destructive" }, "x").hasAttribute("role")).toBe(false);
	});

	it("opts into an assertive alert or a polite status region", () => {
		expect(Alert({ role: "alert" }, "Failed").getAttribute("role")).toBe("alert");
		const el = Alert({ role: "status" }, [AlertDescription("Synced 1 min ago")]);
		expect(el.getAttribute("role")).toBe("status");
		expect(el.getAttribute("data-slot")).toBe("alert");
	});

	it("aria-live and aria-atomic pass through", () => {
		const el = Alert({ role: "status", "aria-live": "polite", "aria-atomic": "true" }, "Saved");
		expect(el.getAttribute("aria-live")).toBe("polite");
		expect(el.getAttribute("aria-atomic")).toBe("true");
	});

	it("a getter role stays reactive", () => {
		const [urgent, setUrgent] = signal(false);
		const el = Alert({ role: () => (urgent() ? "alert" : "status") }, "Sync");
		document.body.append(el);
		expect(el.getAttribute("role")).toBe("status");
		setUrgent(true);
		expect(el.getAttribute("role")).toBe("alert");
	});
});

describe("success and warning variants", () => {
	it("Badge paints the success and warning tokens", () => {
		const success = Badge({ variant: "success" }, "Active");
		const warning = Badge({ variant: "warning" }, "Expiring");
		expect(classesOf(success)).toEqual(expect.arrayContaining(["bg-success", "text-success-foreground"]));
		expect(success.getAttribute("data-variant")).toBe("success");
		expect(classesOf(warning)).toEqual(expect.arrayContaining(["bg-warning", "text-warning-foreground"]));
		expect(warning.getAttribute("data-variant")).toBe("warning");
	});

	it("BadgeVariant includes them, and a getter switches to them", () => {
		const [variant, setVariant] = signal<BadgeVariant>("default");
		const el = Badge({ variant }, "Status");
		document.body.append(el);
		expect(classesOf(el)).toContain("bg-primary");
		setVariant("warning");
		expect(classesOf(el)).toContain("bg-warning");
		expect(classesOf(el)).not.toContain("bg-primary");
		setVariant("success");
		expect(classesOf(el)).toContain("bg-success");
	});

	it("Alert colors its text with the token, its description at 90%", () => {
		const success = Alert({ variant: "success" }, [AlertTitle("Saved")]);
		const warning = Alert({ variant: "warning" }, [AlertTitle("Careful")]);
		expect(classesOf(success)).toEqual(
			expect.arrayContaining(["bg-card", "text-success", "[--alert-description:color-mix(in_oklab,var(--success)_90%,transparent)]"]),
		);
		expect(classesOf(warning)).toEqual(
			expect.arrayContaining(["bg-card", "text-warning", "[--alert-description:color-mix(in_oklab,var(--warning)_90%,transparent)]"]),
		);
		// The variant sets no role.
		expect(success.hasAttribute("role")).toBe(false);
	});

	it("the existing variants are unchanged", () => {
		expect(classesOf(Badge("x"))).toContain("bg-primary");
		expect(classesOf(Badge({ variant: "destructive" }, "x"))).toContain("bg-destructive");
		expect(classesOf(Alert("x"))).toContain("text-card-foreground");
		expect(classesOf(Alert({ variant: "destructive" }, "x"))).toContain("text-destructive");
	});
});

describe("Switch motion", () => {
	it("transitions only what changes, and not at all under prefers-reduced-motion", () => {
		const el = Switch();
		const thumb = el.querySelector('[data-slot="switch-thumb"]') as Element;
		expect(classesOf(el)).not.toContain("transition-all");
		expect(classesOf(el)).toEqual(
			expect.arrayContaining(["transition-[color,background-color,border-color,box-shadow]", "motion-reduce:transition-none"]),
		);
		expect(classesOf(thumb)).toEqual(expect.arrayContaining(["transition-transform", "motion-reduce:transition-none"]));
	});

	it("a class override still wins", () => {
		const el = Switch({ class: "transition-none" });
		expect(classesOf(el)).toContain("transition-none");
		expect(classesOf(el)).not.toContain("transition-[color,background-color,border-color,box-shadow]");
	});
});

describe("NativeSelect option list", () => {
	it("uses the dark color scheme under .dark and token colors for options", () => {
		const wrapper = NativeSelect({ name: "size" }, [
			NativeSelectOption({ value: "a" }, "A"),
			NativeSelectOptGroup({ label: "More" }, [NativeSelectOption({ value: "b" }, "B")]),
		]);
		const select = wrapper.querySelector("select") as HTMLSelectElement;
		expect(classesOf(select)).toEqual(
			expect.arrayContaining([
				"dark:[color-scheme:dark]",
				"[&_option]:bg-popover",
				"[&_option]:text-popover-foreground",
				"[&_optgroup]:bg-popover",
				"[&_optgroup]:text-popover-foreground",
			]),
		);
		// The closed control keeps its look.
		expect(classesOf(select)).toEqual(expect.arrayContaining(["bg-transparent", "dark:bg-input/30"]));
	});
});

// ---------------------------------------------------------------------------
// Adopt hydration: the server markup is taken over with no mismatch
// ---------------------------------------------------------------------------

type HydrateInTest = (
	html: string,
	app: () => Node,
	options: { strategy: "adopt" },
) => Promise<{ mismatches: unknown[]; cleanup(): void }>;

const hydrateInTest = (testing as unknown as { hydrateInTest?: HydrateInTest }).hydrateInTest;
const supported = typeof ssr.renderToStringAsync === "function" && typeof hydrateInTest === "function";

describe.skipIf(!supported)("adopt hydration", () => {
	const cases: Record<string, () => Node> = {
		"Alert role=status success": () =>
			Alert({ variant: "success", role: "status" }, [AlertTitle("Saved"), AlertDescription("Synced")]),
		"Alert warning": () => Alert({ variant: "warning" }, [AlertTitle("Careful")]),
		"Badge success": () => Badge({ variant: "success" }, "Active"),
		"Badge warning": () => Badge({ variant: "warning" }, "Expiring"),
		Switch: () => Switch({ defaultChecked: true, name: "notify" }),
		NativeSelect: () =>
			NativeSelect({ defaultValue: "b", name: "size" }, [
				NativeSelectOption({ value: "a" }, "A"),
				NativeSelectOption({ value: "b" }, "B"),
			]),
	};

	for (const [name, build] of Object.entries(cases)) {
		it(`${name} is taken over with no mismatch`, async () => {
			const { html } = await ssr.renderToStringAsync(build, { hydration: "adopt" });
			const report = await (hydrateInTest as HydrateInTest)(html, build, { strategy: "adopt" });
			try {
				expect(report.mismatches).toEqual([]);
			} finally {
				report.cleanup();
			}
		});
	}

	it("the adopted Alert keeps role=status", async () => {
		const build = () => Alert({ role: "status" }, "Synced");
		const { html } = await ssr.renderToStringAsync(build, { hydration: "adopt" });
		expect(html).toContain('role="status"');
		expect(html).not.toContain('role="alert"');
	});
});
