import { ownedEffect } from "./lifecycle";

/**
 * A boolean prop that also takes a getter (`disabled`, `invalid`): the
 * component follows the getter while it lives.
 */
export type Flag = boolean | (() => boolean);

/** The flag's current value. Read inside an effect, a getter is tracked. */
export function isOn(flag: Flag | undefined): boolean {
	return typeof flag === "function" ? flag() : !!flag;
}

/**
 * An attribute value for a flag: `on` while it is set, `off` otherwise
 * (`undefined` leaves the attribute out). A getter flag gives a getter, which
 * the tag binds reactively; a plain one gives a plain value, so static markup
 * is unchanged.
 *
 * The getter answers `false` for "no attribute": SibuJS 3 writes a bound
 * `undefined` as the text "undefined", while `false` removes the attribute in
 * every supported release. Not for `aria-*` attributes, which SibuJS 5 writes
 * as `"false"`.
 */
export function flagAttr(
	flag: Flag | undefined,
	on: string | undefined,
	off?: string,
): string | undefined | (() => string | false) {
	if (typeof flag === "function") return () => (flag() ? on : off) ?? false;
	return flag ? on : off;
}

/**
 * Run `apply` with the flag's value: once for a plain flag, and again on every
 * change of a getter, in an effect owned by `owner` (also run on the server,
 * so the markup carries the state).
 */
export function followFlag(
	owner: Node,
	flag: Flag | undefined,
	apply: (on: boolean) => void,
): void {
	if (typeof flag === "function") {
		ownedEffect(owner, () => apply(flag()), { server: true });
	} else apply(!!flag);
}
