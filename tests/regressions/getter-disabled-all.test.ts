// ============================================================================
// A getter `disabled` on every component that takes `disabled`
// ============================================================================
//
// Follow-up to form-disabled-announce.test.ts: the menus, Command, Slider,
// Collapsible, InputOTP, Accordion, ToggleGroup, RadioGroup, Select, Combobox
// and ResizableHandle typed `disabled` as a boolean and tested the prop as
// given, so a getter returning `false` disabled them for good. Each now follows
// the getter: its attributes change and its handlers read the current value.

import { dispose, signal } from "sibujs";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
	Accordion,
	AccordionContent,
	AccordionItem,
	AccordionTrigger,
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
	Combobox,
	ComboboxContent,
	ComboboxInput,
	ComboboxItem,
	ComboboxList,
	CommandItem,
	ContextMenuCheckboxItem,
	ContextMenuItem,
	ContextMenuRadioItem,
	DropdownMenuCheckboxItem,
	DropdownMenuItem,
	DropdownMenuRadioItem,
	Input,
	InputOTP,
	MenubarCheckboxItem,
	MenubarItem,
	MenubarRadioItem,
	RadioGroup,
	RadioGroupItem,
	ResizableHandle,
	ResizablePanel,
	ResizablePanelGroup,
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
	Slider,
	ToggleGroup,
	ToggleGroupItem,
} from "../../src/index";

function mount<T extends Node>(el: T): T {
	document.body.append(el);
	return el;
}

afterEach(() => {
	for (const el of [...document.body.children]) {
		dispose(el);
		el.remove();
	}
});

const tick = () => new Promise((r) => setTimeout(r));
/** A click that reaches the listener even on a disabled button. */
const forceClick = (el: Element) => el.dispatchEvent(new Event("click", { bubbles: true }));
const key = (el: Element, k: string) => el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true }));
const $ = <T extends Element = HTMLElement>(root: ParentNode, slot: string) =>
	root.querySelector(`[data-slot=${slot}]`) as T;

describe("menu items", () => {
	const plain = { DropdownMenuItem, ContextMenuItem, MenubarItem };
	for (const [name, Item] of Object.entries(plain)) {
		it(`${name} follows a getter disabled`, () => {
			const [off, setOff] = signal(false);
			const onSelect = vi.fn();
			const el = mount(Item({ disabled: () => off(), onSelect }, "Copy"));
			expect(el.hasAttribute("data-disabled")).toBe(false);
			expect(el.getAttribute("tabindex")).toBe("0");
			el.click();
			expect(onSelect).toHaveBeenCalledTimes(1);

			setOff(true);
			expect(el.hasAttribute("data-disabled")).toBe(true);
			expect(el.hasAttribute("tabindex")).toBe(false);
			el.click();
			expect(onSelect).toHaveBeenCalledTimes(1);

			setOff(false);
			el.click();
			expect(onSelect).toHaveBeenCalledTimes(2);
		});
	}

	const checkboxes = { DropdownMenuCheckboxItem, ContextMenuCheckboxItem, MenubarCheckboxItem };
	for (const [name, Item] of Object.entries(checkboxes)) {
		it(`${name} follows a getter disabled`, () => {
			const [off, setOff] = signal(true);
			const onCheckedChange = vi.fn();
			const el = mount(Item({ disabled: () => off(), onCheckedChange }, "Bold"));
			el.click();
			expect(onCheckedChange).not.toHaveBeenCalled();
			setOff(false);
			expect(el.hasAttribute("data-disabled")).toBe(false);
			el.click();
			expect(onCheckedChange).toHaveBeenCalledWith(true);
		});
	}

	const radios = { DropdownMenuRadioItem, ContextMenuRadioItem, MenubarRadioItem };
	for (const [name, Item] of Object.entries(radios)) {
		it(`${name} follows a getter disabled`, () => {
			const [off, setOff] = signal(false);
			const el = mount(Item({ value: "a", disabled: () => off() }, "A"));
			expect(el.hasAttribute("data-disabled")).toBe(false);
			setOff(true);
			expect(el.hasAttribute("data-disabled")).toBe(true);
			expect(el.hasAttribute("tabindex")).toBe(false);
		});
	}

	it("a plain disabled renders as before", () => {
		const el = mount(DropdownMenuItem({ disabled: true }, "Copy"));
		expect(el.getAttribute("data-disabled")).toBe("");
		expect(el.hasAttribute("tabindex")).toBe(false);
		expect(mount(DropdownMenuItem("Paste")).getAttribute("tabindex")).toBe("0");
	});
});

it("CommandItem follows a getter disabled", () => {
	const [off, setOff] = signal(true);
	const onSelect = vi.fn();
	const el = mount(CommandItem({ value: "a", disabled: () => off(), onSelect }, "A"));
	expect(el.getAttribute("data-disabled")).toBe("true");
	el.click();
	expect(onSelect).not.toHaveBeenCalled();
	setOff(false);
	expect(el.hasAttribute("data-disabled")).toBe(false);
	el.click();
	expect(onSelect).toHaveBeenCalledWith("a");
});

it("Slider follows a getter disabled", () => {
	const [off, setOff] = signal(true);
	const onValueChange = vi.fn();
	const el = mount(Slider({ defaultValue: [50], disabled: () => off(), onValueChange }));
	const thumb = $(el, "slider-thumb");
	expect(thumb.getAttribute("aria-disabled")).toBe("true");
	expect(el.hasAttribute("data-disabled")).toBe(true);
	key(thumb, "ArrowRight");
	expect(onValueChange).not.toHaveBeenCalled();
	setOff(false);
	expect(thumb.hasAttribute("aria-disabled")).toBe(false);
	expect(thumb.getAttribute("tabindex")).toBe("0");
	expect(el.hasAttribute("data-disabled")).toBe(false);
	key(thumb, "ArrowRight");
	expect(onValueChange).toHaveBeenCalledWith([51]);
});

it("Collapsible follows a getter disabled", () => {
	const [off, setOff] = signal(true);
	const onOpenChange = vi.fn();
	const el = mount(
		Collapsible({ disabled: () => off(), onOpenChange }, [CollapsibleTrigger("More"), CollapsibleContent("x")]),
	);
	$(el, "collapsible-trigger").click();
	expect(onOpenChange).not.toHaveBeenCalled();
	expect(el.getAttribute("data-disabled")).toBe("true");
	setOff(false);
	expect(el.hasAttribute("data-disabled")).toBe(false);
	$(el, "collapsible-trigger").click();
	expect(onOpenChange).toHaveBeenCalledWith(true);
});

it("InputOTP follows a getter disabled", () => {
	const [off, setOff] = signal(false);
	const el = mount(InputOTP({ maxLength: 4, disabled: () => off() }));
	const hidden = $<HTMLInputElement>(el, "input-otp-hidden");
	expect(hidden.disabled).toBe(false);
	setOff(true);
	expect(hidden.disabled).toBe(true);
	expect(el.hasAttribute("data-disabled")).toBe(true);
	expect(hidden.style.cursor).toBe("not-allowed");
	setOff(false);
	expect(hidden.disabled).toBe(false);
});

it("AccordionItem follows a getter disabled", async () => {
	const [off, setOff] = signal(true);
	const onValueChange = vi.fn();
	const el = mount(
		Accordion({ type: "single", onValueChange }, [
			AccordionItem({ value: "a", disabled: () => off() }, [AccordionTrigger("A"), AccordionContent("x")]),
		]),
	);
	await tick();
	const trigger = $<HTMLButtonElement>(el, "accordion-trigger");
	const item = $(el, "accordion-item");
	expect(trigger.disabled).toBe(true);
	expect(item.hasAttribute("data-disabled")).toBe(true);
	forceClick(trigger);
	expect(onValueChange).not.toHaveBeenCalled();
	setOff(false);
	expect(trigger.disabled).toBe(false);
	expect(item.hasAttribute("data-disabled")).toBe(false);
	trigger.click();
	expect(onValueChange).toHaveBeenCalledWith("a");
});

describe("ToggleGroup", () => {
	it("follows a getter disabled on the group", async () => {
		const [off, setOff] = signal(true);
		const onValueChange = vi.fn();
		const el = mount(
			ToggleGroup({ type: "single", disabled: () => off(), onValueChange }, [ToggleGroupItem({ value: "a" }, "A")]),
		);
		await tick();
		const item = $<HTMLButtonElement>(el, "toggle-group-item");
		expect(item.disabled).toBe(true);
		forceClick(item);
		expect(onValueChange).not.toHaveBeenCalled();
		setOff(false);
		expect(item.disabled).toBe(false);
		expect(el.hasAttribute("data-disabled")).toBe(false);
		item.click();
		expect(onValueChange).toHaveBeenCalledWith("a");
	});

	it("follows a getter disabled on an item, under an enabled group", async () => {
		const [off, setOff] = signal(false);
		const el = mount(ToggleGroup({ type: "single" }, [ToggleGroupItem({ value: "a", disabled: () => off() }, "A")]));
		await tick();
		const item = $<HTMLButtonElement>(el, "toggle-group-item");
		expect(item.disabled).toBe(false);
		setOff(true);
		expect(item.disabled).toBe(true);
	});

	it("a plain disabled group still disables its items", async () => {
		const el = mount(ToggleGroup({ type: "single", disabled: true }, [ToggleGroupItem({ value: "a" }, "A")]));
		expect($<HTMLButtonElement>(el, "toggle-group-item").disabled).toBe(true);
	});
});

describe("RadioGroup", () => {
	it("follows a getter disabled on the group, its native radios too", async () => {
		const [off, setOff] = signal(true);
		const onValueChange = vi.fn();
		const form = mount(document.createElement("form"));
		const el = RadioGroup({ name: "size", disabled: () => off(), defaultValue: "a", onValueChange }, [
			RadioGroupItem({ value: "a" }),
			RadioGroupItem({ value: "b" }),
		]);
		form.append(el);
		await tick();
		const [, b] = el.querySelectorAll<HTMLElement>("[data-slot=radio-group-item]");
		expect(el.getAttribute("data-disabled")).toBe("true");
		b.click();
		expect(onValueChange).not.toHaveBeenCalled();
		expect(new FormData(form).has("size")).toBe(false);

		setOff(false);
		expect(el.hasAttribute("data-disabled")).toBe(false);
		expect(new FormData(form).get("size")).toBe("a");
		b.click();
		expect(onValueChange).toHaveBeenCalledWith("b");
	});

	it("follows a getter disabled on an item", async () => {
		const [off, setOff] = signal(false);
		const onValueChange = vi.fn();
		const el = mount(RadioGroup({ onValueChange }, [RadioGroupItem({ value: "a", disabled: () => off() })]));
		await tick();
		const item = $<HTMLButtonElement>(el, "radio-group-item");
		setOff(true);
		expect(item.disabled).toBe(true);
		forceClick(item);
		expect(onValueChange).not.toHaveBeenCalled();
		setOff(false);
		item.click();
		expect(onValueChange).toHaveBeenCalledWith("a");
	});
});

describe("Select", () => {
	it("follows a getter disabled on the root", async () => {
		const [off, setOff] = signal(true);
		const el = mount(
			Select({ name: "fruit", disabled: () => off() }, [
				SelectTrigger([SelectValue({ placeholder: "Pick" })]),
				SelectContent([SelectItem({ value: "a" }, "A")]),
			]),
		);
		await tick();
		const trigger = $<HTMLButtonElement>(el, "select-trigger");
		const bridge = $<HTMLInputElement>(document, "select-form-bridge");
		expect(trigger.disabled).toBe(true);
		expect(bridge.disabled).toBe(true);
		setOff(false);
		expect(trigger.disabled).toBe(false);
		expect(trigger.hasAttribute("data-disabled")).toBe(false);
		expect(el.hasAttribute("data-disabled")).toBe(false);
		expect(bridge.disabled).toBe(false);
		setOff(true);
		expect(trigger.disabled).toBe(true);
	});

	it("follows a getter disabled on an item", async () => {
		const [off, setOff] = signal(true);
		const onValueChange = vi.fn();
		const el = mount(
			Select({ onValueChange }, [
				SelectTrigger([SelectValue()]),
				SelectContent([SelectItem({ value: "a", disabled: () => off() }, "A")]),
			]),
		);
		await tick();
		const item = $(el, "select-item");
		expect(item.hasAttribute("data-disabled")).toBe(true);
		item.click();
		expect(onValueChange).not.toHaveBeenCalled();
		setOff(false);
		expect(item.hasAttribute("data-disabled")).toBe(false);
		item.click();
		expect(onValueChange).toHaveBeenCalledWith("a");
	});
});

describe("Combobox", () => {
	it("follows a getter disabled on the root", async () => {
		const [off, setOff] = signal(true);
		const onValueChange = vi.fn();
		const el = mount(
			Combobox({ disabled: () => off(), onValueChange }, [
				ComboboxInput(),
				ComboboxContent([ComboboxList([ComboboxItem({ value: "a" }, "A")])]),
			]),
		);
		await tick();
		const input = $<HTMLInputElement>(el, "combobox-input");
		const item = $(el, "combobox-item");
		expect(input.disabled).toBe(true);
		expect(item.getAttribute("aria-disabled")).toBe("true");
		expect(el.hasAttribute("data-disabled")).toBe(true);
		item.click();
		expect(onValueChange).not.toHaveBeenCalled();

		setOff(false);
		expect(input.disabled).toBe(false);
		expect(input.hasAttribute("aria-disabled")).toBe(false);
		expect(item.hasAttribute("aria-disabled")).toBe(false);
		expect(el.hasAttribute("data-disabled")).toBe(false);
		item.click();
		expect(onValueChange).toHaveBeenCalledWith("a");
	});

	it("enabling the root leaves a control disabled by its own prop", async () => {
		const [off, setOff] = signal(true);
		const el = mount(
			Combobox({ disabled: () => off() }, [ComboboxInput({ disabled: true }), ComboboxContent([ComboboxList([])])]),
		);
		await tick();
		setOff(false);
		expect($<HTMLInputElement>(el, "combobox-input").disabled).toBe(true);
	});

	it("its clear button follows it", async () => {
		const [off, setOff] = signal(true);
		const el = mount(
			Combobox({ disabled: () => off(), defaultValue: "a" }, [
				ComboboxInput({ showClear: true }),
				ComboboxContent([ComboboxList([ComboboxItem({ value: "a" }, "A")])]),
			]),
		);
		await tick();
		const clear = $<HTMLButtonElement>(el, "combobox-clear");
		expect(clear.disabled).toBe(true);
		setOff(false);
		expect(clear.disabled).toBe(false);
	});
});

it("ResizableHandle follows a getter disabled", async () => {
	const [off, setOff] = signal(true);
	const el = mount(
		ResizablePanelGroup({ direction: "horizontal" }, [
			ResizablePanel({ defaultSize: 50 }, "L"),
			ResizableHandle({ disabled: () => off() }),
			ResizablePanel({ defaultSize: 50 }, "R"),
		]),
	);
	await tick();
	const handle = $(el, "resizable-handle");
	const left = $(el, "resizable-panel");
	const before = left.style.flexGrow;
	expect(handle.hasAttribute("tabindex")).toBe(false);
	key(handle, "ArrowRight");
	expect(left.style.flexGrow).toBe(before);
	setOff(false);
	expect(handle.getAttribute("tabindex")).toBe("0");
	key(handle, "ArrowRight");
	expect(left.style.flexGrow).not.toBe(before);
});

it("the number Input's step buttons leave a read-only input alone", () => {
	const el = mount(Input({ type: "number", readonly: true, value: "1" }));
	(el.querySelector("button") as HTMLButtonElement).click();
	expect($<HTMLInputElement>(el, "input").value).toBe("1");
});
