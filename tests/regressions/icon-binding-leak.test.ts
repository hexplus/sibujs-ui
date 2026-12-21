// Icons bind getter props with sibujs's `bindDynamic`, whose teardown belongs
// to the caller, and dropped it: the signal kept the icon, and the page it had
// been on, in memory after unmount, and went on writing to it.
import { dispose, div, mount, signal, when } from "sibujs";
import { getSubscriberCount } from "sibujs/devtools";
import { afterEach, describe, expect, it } from "vitest";
import { CheckIcon, Spinner } from "../../src/index";

const settle = async () => {
	for (let i = 0; i < 8; i++) await Promise.resolve();
};

const host = () => {
	const el = document.createElement("div");
	document.body.appendChild(el);
	return el;
};
afterEach(() => document.body.replaceChildren());

describe("an icon's getter props end with it", () => {
	const props: Array<[string, string, string]> = [
		["class", "size-4", "size-6"],
		["aria-label", "Open", "Closed"],
		["style", "color: red", "color: blue"],
		["data-state", "open", "closed"],
	];

	it.each(props)("%s: unmount() releases the signal", async (name, a, b) => {
		const [value, setValue] = signal(a);
		const icon = CheckIcon({ [name]: () => value() });
		const { unmount } = mount(() => div([icon]), host());
		expect(getSubscriberCount(value)).toBe(1);
		setValue(b);
		await settle();
		expect(icon.getAttribute(name)).toContain(b);

		unmount();
		expect(getSubscriberCount(value)).toBe(0);
		const last = icon.getAttribute(name);
		setValue(a);
		await settle();
		expect(icon.getAttribute(name)).toBe(last);
	});

	it("dispose() of the icon and a leaving branch release it too", async () => {
		const [label] = signal("Open");
		const icon = CheckIcon({ "aria-label": () => label() });
		dispose(icon);
		expect(getSubscriberCount(label)).toBe(0);

		const [show, setShow] = signal(true);
		mount(
			() => div([when(show, () => CheckIcon({ "aria-label": () => label() }))]),
			host(),
		);
		await settle();
		expect(getSubscriberCount(label)).toBe(1);
		setShow(false);
		await settle();
		expect(getSubscriberCount(label)).toBe(0);
	});

	it("showing and hiding an icon many times leaves one binding at most", async () => {
		const [label] = signal("Open");
		const [show, setShow] = signal(false);
		const { unmount } = mount(
			() => div([when(show, () => CheckIcon({ "aria-label": () => label() }))]),
			host(),
		);
		await settle();
		for (let i = 0; i < 50; i++) {
			setShow(true);
			await settle();
			expect(getSubscriberCount(label)).toBe(1);
			setShow(false);
			await settle();
			expect(getSubscriberCount(label)).toBe(0);
		}
		unmount();
	});

	it("Spinner, which is an icon, releases its getters", () => {
		const [label] = signal("Loading");
		const { unmount } = mount(
			() => div([Spinner({ "aria-label": () => label() })]),
			host(),
		);
		expect(getSubscriberCount(label)).toBeGreaterThan(0);
		unmount();
		expect(getSubscriberCount(label)).toBe(0);
	});

	it("disposing an icon leaves its static attributes", () => {
		const icon = CheckIcon({ class: "size-4", "data-x": "1" });
		dispose(icon);
		expect(icon.getAttribute("class")).toBe("size-4");
		expect(icon.getAttribute("data-x")).toBe("1");
	});
});
