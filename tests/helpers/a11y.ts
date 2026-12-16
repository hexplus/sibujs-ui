// Accessibility-tree checks for the jsdom tests, with no extra dependency.
//
// jsdom has no accessibility tree, so these helpers compute the part of it the
// tests need, following the ARIA and HTML rules a browser applies:
//
// - A node is left out of the tree when it or an ancestor has
//   `aria-hidden="true"` or `hidden`, or is `display: none` /
//   `visibility: hidden` (computed style; jsdom applies inline styles only, so
//   Tailwind classes such as `hidden` are not seen). `aria-hidden="false"` on a
//   descendant does not bring it back (browsers ignore it), so it is not
//   honoured here either. `sr-only` hides content visually only: it stays in
//   the tree.
// - An `<svg>` is announced unless it is hidden. Without a name it is at best
//   noise ("image", "graphic") and at worst a duplicate of the control's own
//   name, so a decorative icon must be `aria-hidden`.
//
// `auditHiddenContent` reports the patterns that hide meaningful content or
// expose decorative content; a test renders a component and expects no issue.

/** True when `node` is in the accessibility tree. */
export function isExposed(node: Node): boolean {
	for (let el = node instanceof Element ? node : node.parentElement; el; el = el.parentElement) {
		if (el.getAttribute("aria-hidden") === "true" || el.hasAttribute("hidden")) return false;
		const style = el.ownerDocument.defaultView?.getComputedStyle(el);
		if (style && (style.display === "none" || style.visibility === "hidden")) return false;
	}
	return true;
}

/** The closest element, `el` included, with `aria-hidden="true"`, or null. */
export function ariaHiddenAncestor(el: Element): Element | null {
	return el.closest('[aria-hidden="true"]');
}

/** The text a screen reader reads inside `root`, one entry per exposed text node. */
export function exposedText(root: Node): string[] {
	const doc = root.ownerDocument ?? (root as Document);
	const out: string[] = [];
	const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT);
	for (let node = walker.nextNode(); node; node = walker.nextNode()) {
		const text = node.textContent?.trim();
		if (text && isExposed(node)) out.push(text);
	}
	return out;
}

const NATIVELY_FOCUSABLE = "a[href], area[href], button, input, select, textarea, iframe, summary, [contenteditable='true'], [contenteditable='']";

/**
 * True when Tab reaches `el`: natively focusable and not disabled, or with a
 * `tabindex` of 0 or more. `tabindex="-1"` takes it out of the Tab order.
 */
export function isTabbable(el: Element): boolean {
	const tabindex = el.getAttribute("tabindex");
	if (tabindex !== null && Number(tabindex) < 0) return false;
	if ((el as HTMLButtonElement).disabled) return false;
	if (el instanceof HTMLInputElement && el.type === "hidden") return false;
	return tabindex !== null || el.matches(NATIVELY_FOCUSABLE);
}

/** A name from `aria-label`, `aria-labelledby` or an SVG `<title>`. */
function hasOwnName(el: Element): boolean {
	const label = el.getAttribute("aria-label");
	if (label?.trim()) return true;
	const ids = el.getAttribute("aria-labelledby")?.split(/\s+/).filter(Boolean) ?? [];
	if (ids.some((id) => el.ownerDocument.getElementById(id)?.textContent?.trim())) return true;
	return [...el.children].some((c) => c.localName === "title" && c.textContent?.trim());
}

/** The name `aria-label` / `aria-labelledby` / an SVG `<title>` gives `el`, or "". */
export function ownName(el: Element): string {
	const label = el.getAttribute("aria-label");
	if (label?.trim()) return label.trim();
	const ids = el.getAttribute("aria-labelledby")?.split(/\s+/).filter(Boolean) ?? [];
	const byId = ids.map((id) => el.ownerDocument.getElementById(id)?.textContent?.trim() ?? "").join(" ").trim();
	if (byId) return byId;
	return [...el.children].find((c) => c.localName === "title")?.textContent?.trim() ?? "";
}

/**
 * The accessible name of a control, in the order browsers compute it (the
 * parts of the accessible-name algorithm these tests need): `aria-labelledby`
 * (the referenced elements' text), then `aria-label`, then its exposed content
 * (text, and the names of exposed descendants with `aria-label`), then
 * `title`. Whitespace is collapsed; "" means unnamed.
 */
export function accessibleName(el: Element): string {
	const clean = (s: string) => s.replace(/\s+/g, " ").trim();
	const ids = el.getAttribute("aria-labelledby")?.split(/\s+/).filter(Boolean) ?? [];
	const byId = clean(ids.map((id) => el.ownerDocument.getElementById(id)?.textContent ?? "").join(" "));
	if (byId) return byId;
	const label = clean(el.getAttribute("aria-label") ?? "");
	if (label) return label;
	const parts: string[] = [];
	const walk = (node: Node) => {
		if (!isExposed(node)) return;
		if (node.nodeType === Node.TEXT_NODE) {
			parts.push(node.textContent ?? "");
			return;
		}
		if (node !== el && node instanceof Element && node.getAttribute("aria-label")?.trim()) {
			parts.push(node.getAttribute("aria-label") as string);
			return;
		}
		for (const child of node.childNodes) walk(child);
	};
	walk(el);
	const fromContent = clean(parts.join(" "));
	if (fromContent) return fromContent;
	return clean(el.getAttribute("title") ?? "");
}

/**
 * WCAG 2.5.3 Label in Name: the visible text of a control is part of its
 * accessible name (case-insensitive), so a speech user can say what they see.
 */
export function labelInName(visible: string, name: string): boolean {
	return name.toLowerCase().includes(visible.replace(/\s+/g, " ").trim().toLowerCase());
}

/**
 * The elements under `root` (itself included) that are in the accessibility
 * tree with an explicit `role`, as `{ role, name }`: what a screen reader
 * finds when it lists the page's status regions, images, and so on.
 */
export function exposedRoles(root: Element): Array<{ role: string; name: string }> {
	return [root, ...root.querySelectorAll("[role]")]
		.filter((el) => el.hasAttribute("role") && isExposed(el))
		.map((el) => ({ role: el.getAttribute("role") as string, name: ownName(el) }));
}

export interface A11yIssue {
	rule:
		| "sr-only-hidden"
		| "focusable-hidden"
		| "named-hidden"
		| "live-region-hidden"
		| "aria-hidden-false"
		| "icon-exposed";
	/** The offending element, shortened. */
	element: string;
	/** `data-slot` of the closest component element, to say whose markup it is. */
	slot: string | null;
}

const describe = (el: Element) => el.outerHTML.replace(/\s+/g, " ").slice(0, 160);
const slotOf = (el: Element) => el.closest("[data-slot]")?.getAttribute("data-slot") ?? null;

/**
 * Every element under `root` (and `root` itself) that breaks one of the rules:
 *
 * - `sr-only-hidden`: visually hidden text meant for screen readers is inside
 *   an `aria-hidden="true"` subtree, so nobody gets it.
 * - `focusable-hidden`: Tab reaches an element that is `aria-hidden` or inside
 *   an `aria-hidden` subtree: a screen reader user lands on nothing.
 * - `named-hidden`: an element with an `aria-label` / `aria-labelledby` name
 *   is inside an `aria-hidden` subtree.
 * - `live-region-hidden`: a `role="status"` / `"alert"` / `"log"` or
 *   `aria-live` region is inside an `aria-hidden` subtree.
 * - `aria-hidden-false`: `aria-hidden="false"` under an `aria-hidden="true"`
 *   ancestor, which does not expose anything.
 * - `icon-exposed`: an `<svg>` in the tree with no name of its own: a
 *   decorative icon a screen reader may announce.
 */
export function auditHiddenContent(root: Element | Document): A11yIssue[] {
	const issues: A11yIssue[] = [];
	const scope = root instanceof Document ? root.documentElement : root;
	const all = [scope, ...scope.querySelectorAll("*")];
	const report = (rule: A11yIssue["rule"], el: Element) =>
		issues.push({ rule, element: describe(el), slot: slotOf(el) });

	for (const el of all) {
		const hiddenBy = ariaHiddenAncestor(el);
		if (hiddenBy) {
			if (el.classList.contains("sr-only")) report("sr-only-hidden", el);
			if (isTabbable(el)) report("focusable-hidden", el);
			if (el !== hiddenBy && hasOwnName(el)) report("named-hidden", el);
			const role = el.getAttribute("role");
			if (role === "status" || role === "alert" || role === "log" || el.hasAttribute("aria-live"))
				report("live-region-hidden", el);
			if (el.getAttribute("aria-hidden") === "false") report("aria-hidden-false", el);
		} else if (el.localName === "svg" && isExposed(el) && !hasOwnName(el)) {
			report("icon-exposed", el);
		}
	}
	return issues;
}
