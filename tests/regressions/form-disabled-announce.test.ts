// ============================================================================
// Getter `disabled` on form controls, Input({ type: "number" }) root, Toaster
// live regions
// ============================================================================
//
// Downstream reports:
//
//   - Input({ type: "number" }) returns its wrapper, so a helper that sets
//     aria-* on "the input" set it on a div. `steppers: false` returns the
//     input; the wrapper form is documented and `ref` reaches the input.
//   - The step buttons tested the `disabled` prop as given, so a getter
//     returning false disabled them. Checkbox and Switch had the same guard.
//   - Native selects typed `disabled` as a plain boolean.
//   - No toast was announced: the stack had no live region.
//
// The server side is in form-disabled-announce.server.test.ts.

import { dispose, signal } from "sibujs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	Checkbox,
	Field,
	FieldLabel,
	Input,
	NativeSelect,
	NativeSelectOptGroup,
	NativeSelectOption,
	Switch,
	TabsTrigger,
	Textarea,
	Toaster,
	Toggle,
	toast,
} from "../../src/index";

function mount<T extends HTMLElement>(el: T): T {
	document.body.append(el);
	return el;
}

afterEach(() => {
	for (const el of [...document.body.children]) {
		dispose(el);
		el.remove();
	}
});

const inputOf = (el: Element) => el.querySelector("[data-slot=input]") as HTMLInputElement;
const stepsOf = (el: Element) => [...el.querySelectorAll("button")] as HTMLButtonElement[];
/** A click that reaches the listener even on a disabled button. */
const forceClick = (el: Element) => el.dispatchEvent(new Event("click", { bubbles: true }));

describe('Input({ type: "number" })', () => {
	it("returns the wrapper, with the props and ref on the input", () => {
		const ref: { current: Element | null } = { current: null };
		const el = mount(Input({ type: "number", id: "max", "aria-describedby": "help", ref }));
		expect(el.getAttribute("data-slot")).toBe("input-number");
		expect(el.id).toBe("");
		expect(inputOf(el).id).toBe("max");
		expect(inputOf(el).getAttribute("aria-describedby")).toBe("help");
		expect(ref.current).toBe(inputOf(el));
	});

	it("steppers: false returns the input itself", () => {
		const el = mount(Input({ type: "number", steppers: false, id: "max", min: "1", class: "w-20" }));
		expect(el).toBeInstanceOf(HTMLInputElement);
		expect((el as HTMLInputElement).type).toBe("number");
		expect(el.id).toBe("max");
		expect(el.getAttribute("min")).toBe("1");
		expect(el.hasAttribute("steppers")).toBe(false);
		expect(el.classList.contains("w-20")).toBe(true);
		expect(el.classList.contains("w-full")).toBe(false);
		expect(document.querySelectorAll("button")).toHaveLength(0);
	});

	it("a getter disabled drives the input and both step buttons", () => {
		const [off, setOff] = signal(false);
		const onInput = vi.fn();
		const el = mount(Input({ type: "number", disabled: () => off(), value: "1", on: { input: onInput } }));
		const [up, down] = stepsOf(el);
		expect([inputOf(el), up, down].map((c) => c.disabled)).toEqual([false, false, false]);
		up.click();
		expect(inputOf(el).value).toBe("2");
		down.click();
		expect(inputOf(el).value).toBe("1");
		expect(onInput).toHaveBeenCalledTimes(2);

		setOff(true);
		expect([inputOf(el), up, down].map((c) => c.disabled)).toEqual([true, true, true]);
		forceClick(up);
		expect(inputOf(el).value).toBe("1");

		setOff(false);
		up.click();
		expect(inputOf(el).value).toBe("2");
	});

	it("a boolean disabled still blocks the step buttons", () => {
		const el = mount(Input({ type: "number", disabled: true, value: "1" }));
		forceClick(stepsOf(el)[0]);
		expect(inputOf(el).value).toBe("1");
	});
});

describe("a getter disabled on the other controls", () => {
	const natives = {
		Input: (disabled: () => boolean) => Input({ disabled }),
		Textarea: (disabled: () => boolean) => Textarea({ disabled }),
		Toggle: (disabled: () => boolean) => Toggle({ disabled }, "Bold"),
		TabsTrigger: (disabled: () => boolean) => TabsTrigger({ value: "a", disabled }, "A"),
		NativeSelectOption: (disabled: () => boolean) => NativeSelectOption({ value: "a", disabled }, "A"),
		NativeSelectOptGroup: (disabled: () => boolean) => NativeSelectOptGroup({ label: "G", disabled }, []),
	};
	for (const [name, build] of Object.entries(natives)) {
		it(`${name} follows it`, () => {
			const [off, setOff] = signal(false);
			const el = mount(build(() => off())) as HTMLElement & { disabled: boolean };
			expect(el.disabled).toBe(false);
			setOff(true);
			expect(el.disabled).toBe(true);
			setOff(false);
			expect(el.disabled).toBe(false);
		});
	}

	it("NativeSelect follows it on its select", () => {
		const [off, setOff] = signal(false);
		const root = mount(NativeSelect({ disabled: () => off() }, [NativeSelectOption({ value: "a" }, "A")]));
		const select = root.querySelector("select") as HTMLSelectElement;
		expect(select.disabled).toBe(false);
		setOff(true);
		expect(select.disabled).toBe(true);
	});

	for (const [name, Control] of Object.entries({ Checkbox, Switch })) {
		it(`${name} toggles while enabled, and its form input follows`, async () => {
			const [off, setOff] = signal(false);
			const onCheckedChange = vi.fn();
			const form = document.createElement("form");
			const el = Control({ name: "ok", disabled: () => off(), onCheckedChange }) as HTMLButtonElement;
			form.append(el);
			mount(form);
			await new Promise((r) => setTimeout(r));
			el.click();
			expect(onCheckedChange).toHaveBeenCalledTimes(1);
			expect(new FormData(form).get("ok")).toBe("on");

			setOff(true);
			expect(el.disabled).toBe(true);
			forceClick(el);
			expect(onCheckedChange).toHaveBeenCalledTimes(1);
			expect(new FormData(form).has("ok")).toBe(false);

			setOff(false);
			expect(new FormData(form).get("ok")).toBe("on");
		});
	}

	it("Field follows getter disabled and invalid", () => {
		const [on, setOn] = signal(false);
		const el = mount(Field({ disabled: () => on(), invalid: () => on() }, [FieldLabel("Name")]));
		expect(el.hasAttribute("data-disabled")).toBe(false);
		expect(el.hasAttribute("data-invalid")).toBe(false);
		setOn(true);
		expect(el.getAttribute("data-disabled")).toBe("true");
		expect(el.getAttribute("data-invalid")).toBe("true");
		setOn(false);
		expect(el.hasAttribute("data-disabled")).toBe(false);
	});
});

describe("Toaster announces its toasts", () => {
	beforeEach(() => {
		vi.useFakeTimers();
		toast.dismiss();
	});
	afterEach(() => {
		toast.dismiss();
		vi.useRealTimers();
	});

	const region = (el: Element, politeness: string) => el.querySelector(`[aria-live=${politeness}]`) as HTMLElement;
	const lines = (el: Element) => [...el.querySelectorAll("p")].map((line) => line.textContent);

	it("renders both regions empty, before any toast", () => {
		const el = mount(Toaster());
		for (const politeness of ["polite", "assertive"]) {
			expect(region(el, politeness).textContent).toBe("");
			expect(region(el, politeness).getAttribute("aria-atomic")).toBe("false");
			expect(region(el, politeness).className).toBe("sr-only");
		}
	});

	it("an error is assertive, every other variant polite", () => {
		const el = mount(Toaster());
		toast("plain");
		toast.success("saved");
		toast.warning("careful");
		toast.info("fyi");
		toast.loading("loading");
		expect(lines(region(el, "polite"))).toEqual(["plain", "saved", "careful", "fyi", "loading"]);
		expect(lines(region(el, "assertive"))).toEqual([]);
		toast.error("failed");
		expect(lines(region(el, "assertive"))).toEqual(["failed"]);
	});

	it("reads the title and description, not the buttons", () => {
		const el = mount(Toaster({ closeButton: true, closeLabel: "Close" }));
		toast({ title: "Deleted", description: "One file", action: { label: "Undo", onClick() {} } });
		expect(lines(region(el, "polite"))).toEqual(["Deleted", "One file"]);
		expect(region(el, "polite").querySelector("button")).toBeNull();
	});

	it("adds a node per toast, so the same text twice is announced twice", () => {
		const el = mount(Toaster());
		toast("Copied");
		const first = region(el, "polite").firstElementChild;
		toast("Copied");
		expect(region(el, "polite").children).toHaveLength(2);
		expect(region(el, "polite").firstElementChild).toBe(first);
	});

	it("empties the regions once announced, and leaves the toasts", () => {
		const el = mount(Toaster());
		toast({ description: "stays", duration: 0 });
		vi.advanceTimersByTime(1000);
		expect(region(el, "polite").childNodes).toHaveLength(0);
		expect(el.querySelectorAll("[data-slot=toast]")).toHaveLength(1);
		// Another toast does not announce this one again.
		toast("next");
		expect(lines(region(el, "polite"))).toEqual(["next"]);
	});

	it("keeps the regions after the toasts as they come and go", () => {
		const el = mount(Toaster({ visibleToasts: 2 }));
		const slots = () => [...el.children].map((c) => c.getAttribute("data-slot"));
		const a = toast("a");
		toast("b");
		toast("c");
		expect(slots()).toEqual(["toast", "toast", "toaster-announcer", "toaster-announcer"]);
		toast.dismiss(a);
		toast.dismiss();
		expect(slots()).toEqual(["toaster-announcer", "toaster-announcer"]);
	});

	it("a second Toaster does not announce the toasts of the first again", () => {
		const first = mount(Toaster());
		toast("once");
		dispose(first);
		first.remove();
		const second = mount(Toaster());
		expect(second.querySelectorAll("[data-slot=toast]")).toHaveLength(1);
		expect(lines(region(second, "polite"))).toEqual([]);
	});

	it("a role or aria-live of your own replaces the regions", () => {
		const status = mount(Toaster({ role: "status" }));
		toast("x");
		expect(status.getAttribute("role")).toBe("status");
		expect(status.querySelector("[aria-live]")).toBeNull();
		expect(status.querySelectorAll("[data-slot=toast]")).toHaveLength(1);

		const off = mount(Toaster({ "aria-live": "off" }));
		expect(off.querySelector("[data-slot=toaster-announcer]")).toBeNull();
	});

	it("leaves no timer when disposed", () => {
		const el = mount(Toaster());
		toast({ description: "x", duration: 0 });
		expect(vi.getTimerCount()).toBe(1);
		dispose(el);
		expect(vi.getTimerCount()).toBe(0);
	});
});
