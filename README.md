# sibujs-ui

A complete UI component library for [SibuJS](https://github.com/hexplus/sibujs). 56 Tailwind-styled, signal-driven components with zero Virtual DOM dependencies.

## Features

- **56 components** — from buttons and inputs to dialogs, sidebars, and data tables
- **Tailwind CSS v4** — fully styled with utility classes, dark mode, and oklch color system
- **Signal-driven** — reactive state powered by SibuJS signals and effects
- **Zero VDOM** — direct DOM manipulation with fine-grained reactivity
- **TypeScript** — full type definitions for all components and props
- **Themeable** — 12 built-in color themes with CSS custom properties
- **Bundler-friendly** — ships ESM and CJS builds and declares `"sideEffects": false`, so bundlers can drop the components you never import
- **Package or copy-paste** — install the npm package, or copy individual components into your project with the CLI and own the code

## Installation

There are two ways to use sibujs-ui. Both are built from the same source in every release, and they can be mixed in one project.

| | [npm package](#npm-package) | [Copy-paste (CLI)](#copy-paste-cli) |
|---|---|---|
| Install | `npm install sibujs-ui sibujs` | `npx sibujs-ui add button` |
| Code lives in | `node_modules` | your project |
| Import from | `sibujs-ui` | `@/components/ui/button` |
| Updates | bump the version | `npx sibujs-ui diff`, then `add --overwrite` |
| Customise via | props, `class`, theme tokens | editing the file |

**Choose the package** when you use the components as they are: upgrades are a version bump, and it is the only way to get the CDN build and the full icon set. **Choose copy-paste** when you want to change a component's markup, variants or behaviour directly and keep it in your repository — you then merge upstream changes yourself. Using the package for most components and copying the few you need to modify works too.

### npm package

```bash
npm install sibujs-ui sibujs
```

`sibujs-ui` declares **`sibujs >=3.2.0 <6.0.0`** as a peer dependency. Earlier versions lack the `registerDisposer`, `createId`, `onMount`, and `tag(props, children)` APIs that the components rely on.

CI runs the full test suite, type-check and build against sibujs `3.2.0`, `3.4.1`, `4.0.1` and `4.15.6` (the floor of that range, a 3.x midpoint, and the first and last 4.x releases) in a dedicated compatibility matrix that installs each version and fails if the requested version is not the one actually resolved, and against the version pinned in the lockfile (currently `5.0.3`) on every Node version it tests. Those are the only versions this claim rests on; if a version is not listed here, it is not tested.

**Node:** `>=22.3.0` to *use* the package, matching the floor of SibuJS 4 and 5.

Building and testing the repository needs `>=22.12.0`, because the dev toolchain (Vite 7 / rolldown) ships a native binding that declares `^20.19.0 || >=22.12.0`. That is a contributor requirement only — rolldown is a devDependency and is never published. CI runs the full verification on Node 22.12, 22 and 24.

### Without a bundler (CDN)

One stylesheet and two script tags, **the runtime first**:

```html
<link rel="stylesheet" href="https://unpkg.com/sibujs-ui@latest/dist/sibujs-ui.css" />
<script src="https://unpkg.com/sibujs@latest/dist/cdn.global.js"></script>
<script src="https://unpkg.com/sibujs-ui@latest/dist/cdn.global.js"></script>
<script>
  const { Button, Card, Dialog } = window.SibuUI;
  document.body.appendChild(Button({ variant: "default" }, ["Click me"]));
</script>
```

That is the whole setup — no build step, and no separate theme import.

This is what makes the components usable from a SibuJS **island**: build them
inside a `registerIsland` setup and append them to the server-rendered markup.
Components create their signals through the same runtime the island uses, so a
click handler on a `Button` drives the island's own state with no wiring.

SibuJS is **not** bundled into `sibujs-ui`'s CDN file. It stays a peer
dependency there too: the build resolves `sibujs` to the `window.Sibu` that the
runtime tag installs, so a page never downloads the framework twice. That is
also why the order matters — loading `sibujs-ui` alone throws an error saying
exactly that, rather than failing later inside a component.

Use `cdn.dev.global.js` while developing to get the package's warnings; the
production file has them compiled out, not merely disabled. Both are also
reachable as `sibujs-ui/cdn` and `sibujs-ui/cdn-dev`.

The CDN build carries the whole package — every component **and** the full icon
set — because a `<script>` tag cannot tree-shake. Bundler users are unaffected
and still pay only for what they import.

**The stylesheet is not optional.** Every component carries Tailwind utility
classes — 29 of them on a single `Button` — and the theme files are custom
properties only. Without `sibujs-ui.css`, the components behave correctly and
render as raw browser defaults: nothing throws, so it looks like a styling bug
rather than a missing file.

It is 113.7 KB (17.7 KB gzip), contains the utilities the components actually
use plus the base and default themes, and is reachable as `sibujs-ui/cdn-css`.
It includes Tailwind's Preflight reset, exactly as the bundler setup below
does — so it will restyle the surrounding page. Dark mode works by putting
`class="dark"` on `<html>` or any ancestor.

Using a different theme? Link the stylesheet and then override the tokens with
one of `sibujs-ui/themes/*.css`, or your own values.

### Copy-paste (CLI)

Copy components into your own project instead of importing them from the
package. Requires a TypeScript project with Tailwind CSS v4.

```bash
npx sibujs-ui init                 # components.json, base styles, cn()
npx sibujs-ui add button dialog    # copies the files and what they depend on
```

```ts
import { Button } from "@/components/ui/button";
```

`add` writes the component to `src/components/ui/`, its helpers to `src/lib/`
and the theme CSS to `src/styles/sibujs-ui/`, adds the `@import` lines to your
stylesheet, and installs any npm dependencies you do not have yet. Files that
already exist and differ are skipped unless you pass `--overwrite`; `npx
sibujs-ui diff` shows what changed upstream. Copied files import each other
through the `@/` alias, which must be declared in your tsconfig `paths` and
bundler — `init` tells you if it is missing.

The registry behind the CLI is static JSON shipped in the package under
`dist/registry/` (`index.json` plus one `<name>.json` per item), so it is also
reachable at `https://unpkg.com/sibujs-ui@<version>/dist/registry/<name>.json`.
Commands, `components.json`, the item format and how the registry is generated
are documented in [docs/registry.md](docs/registry.md).

## Setup

For the npm package, add the theme CSS and the class names of the components
you use to your project's stylesheet (the copy-paste CLI does this for you):

```css
@import "tailwindcss";
@import "sibujs-ui/themes/base.css";
@import "sibujs-ui/themes/default.css";

/* One line per component module you import from sibujs-ui. */
@import "sibujs-ui/sources/button.css";
@import "sibujs-ui/sources/card.css";
@import "sibujs-ui/sources/dialog.css";
```

### Telling Tailwind where the classes are

Tailwind generates CSS only for class names it finds in the files it scans,
and it never scans `node_modules`. Importing a component from `sibujs-ui` in
your code does not change that: `@tailwindcss/vite` scans files, it does not
follow your imports into the package. Without a source for the component
classes, the components render unstyled.

Each `sibujs-ui/sources/<name>.css` holds one `@source inline("...")` with the
class names of one component module and of everything it imports (`dialog.css`
includes Button's, because the dialog uses it). The names are the registry
names, in kebab case: `card.css` covers `Card`, `CardHeader`, `CardTitle` and
the rest of the family, `alert-dialog.css` covers `AlertDialog…`,
`native-select.css` covers `NativeSelect…`. `npx sibujs-ui list` lists the
components. The files are generated from the components in every release, so they
stay in step with the version you install.

To include every component instead, point `@source` at the bundle. It is one
line, and the CSS carries the utilities of all 56 components:

```css
@source "../node_modules/sibujs-ui/dist/index.js"; /* relative to this stylesheet */
```

Pointing `@source` at a single file inside `node_modules` does not narrow it:
Tailwind then scans that file's whole folder, so
`@source ".../dist/registry/button.json"` costs as much as the whole registry.

Measured on a Vite 7 + `@tailwindcss/vite` 4.3 app that uses Button, Card,
Badge, Input and Dialog (production build, CSS asset only):

| Stylesheet setup | CSS | gzip |
|---|---|---|
| no source for the components (unstyled) | 6.8 KB | 2.1 KB |
| `@source "../node_modules/sibujs-ui/dist"` or `.../dist/index.js` | 133.7 KB | 20.8 KB |
| `@import "sibujs-ui/sources/<name>.css"` for the five modules | 29.5 KB | 5.9 KB |

## Usage

Every component accepts the sibujs `tag(props, children)` shorthand — props as the first argument, children as the second — so the tree reads top-down without `nodes:` keys:

```ts
import { Button, Card, CardHeader, CardTitle, CardContent } from "sibujs-ui";
import { mount } from "sibujs";

const app = Card([
  CardHeader([CardTitle("Hello World")]),
  CardContent([
    Button(
      { variant: "default", on: { click: () => alert("Clicked!") } },
      "Click me",
    ),
  ]),
]);

mount(app, document.getElementById("app"));
```

## Components

### Layout
Accordion, AspectRatio, Card, Carousel, Collapsible, Resizable, ScrollArea, Separator, Sidebar, Table, Tabs

### Forms
Button, ButtonGroup, Checkbox, Combobox, Field, Form, Input, InputGroup, InputOTP, Label, NativeSelect, RadioGroup, Select, Slider, Switch, Textarea, Toggle, ToggleGroup

### Feedback
Alert, AlertDialog, Badge, Dialog, Drawer, Empty, Progress, Sheet, Skeleton, Sonner (Toast), Spinner, Tooltip

### Navigation
Breadcrumb, Command, ContextMenu, DropdownMenu, HoverCard, Menubar, NavigationMenu, Pagination, Popover

### Data Display
Avatar, Calendar, Chart, Item, Kbd

### Utilities
Direction

## Themes

Import a color theme after the base CSS to override the primary accent color:

```css
@import "sibujs-ui/themes/base.css";
@import "sibujs-ui/themes/default.css";
@import "sibujs-ui/themes/blue.css"; /* optional */
```

Available color themes: `blue`, `red`, `rose`, `orange`, `amber`, `yellow`, `green`, `teal`, `purple`, `violet`.

For dark mode, add `class="dark"` to your `<html>` element.

`default.css` defines every color token in light and dark, including
`--success` and `--warning` (with their `-foreground` pairs) for the `success`
and `warning` variants of `Badge` and `Alert`, mapped to Tailwind colors in
`base.css` (`bg-success`, `text-warning-foreground`, ...). If you write your
own token file instead of `default.css`, define those four as well.

The shipped themes are checked for contrast in light and dark: every focus
ring, measured as the components draw it (color, the token's own alpha and
the utility's opacity), reaches 3:1 on
the surfaces it is drawn on (`--ring` on `--background`, `--card`,
`--popover`, `--muted` and `--sidebar`; `--sidebar-ring` on `--sidebar`), and
the success and warning text pairs 4.5:1. Run
`node scripts/check-contrast.mjs` in a clone of this repository to see the
table, or use it as a model for checking your own tokens.

## Component API

Every component is a plain function that returns an `HTMLElement`. Five calling conventions are accepted — pick whichever form reads best at the call site:

```ts
// 1. No args — just the default element
Separator();

// 2. Children only — string, array, node, or reactive getter
CardTitle("Hello World");
CardContent([child1, child2]);

// 3. Positional className + children (shorthand for purely structural wrappers)
//    NOTE: the string is a className ONLY when children follow it. A LONE
//    string is a text child — `Skeleton("h-6 w-48")` renders the class names
//    as text. For a childless styled element use `{ class }`:
//    Skeleton({ class: "h-6 w-48" }). Dev builds warn on class-like lone strings.
Card("p-6", [header, body]);

// 4. Props object only
Button({ variant: "default", nodes: "Click me", on: { click: handler } });

// 5. Props object + children (canonical sibujs form)
Button(
  { variant: "default", on: { click: handler } },
  "Click me",
);
```

Common props available on every component:

```ts
{
  class: "custom-classes",     // Tailwind classes (merged via cn())
  on: { click: handler },      // Event listeners
  style: { ... },              // Inline styles
  ref: { current: null },      // Element reference
  // …plus component-specific props (variant, size, disabled, etc.)
}
```

Stateful components (`Checkbox`, `Switch`, `Tabs`, `Select`, `Dialog`, `Tooltip`, `Accordion`, …) accept both literal values and reactive getters for their controlled props — passing a signal getter like `{ open: isOpen }` wires the state through automatically:

```ts
const [open, setOpen] = signal(false);

Dialog({ open }, [
  DialogContent([/* … */]),
]);
```

`Button`'s `disabled` takes the same values as the native `button()` factory —
a boolean or a getter:

```ts
const [saving, setSaving] = signal(false);
Button({ disabled: saving, on: { click: save } }, "Save");
```

### Dialog portal

While a `Dialog` is open, its overlay and content are rendered in a portal
appended to `document.body`, so no ancestor's `overflow`, `transform`,
`contain` or stacking context can clip or reposition the fixed overlay. The
most recently opened dialog is appended last and stacks on top. Once the close
animation ends the portal returns inside the `DialogContent`, which is where
server rendering and a never-opened dialog keep it. To find an open dialog's
content, query the document (`[role=dialog]`,
`[data-slot=dialog-content]`) rather than the `Dialog` element.

### Reactive children

Children may be reactive getters anywhere `NodeChildren` is accepted, including
inside arrays and nested arrays. The getter is bound by SibuJS, so it re-renders
when its dependencies change:

```ts
const [label, setLabel] = signal("Saving…");

DialogContent(() => label());              // whole child is reactive
DialogContent([icon, () => label()]);      // mixed static and reactive
```

Components that add their own internal nodes — the Dialog close button, the
Drawer drag handle, a menu's chevron, a Command group heading — keep those in
their documented position around your children.

`null`, `undefined` and booleans are ignored, matching SibuJS semantics. Nested
arrays are flattened in order, and neither arrays nor getters are ever
stringified.

Reactive children are disposed together with their component, so a getter stops
being read once its subtree is disposed.

> `toChildren()` is the exported helper for this. The older `toNodes()` keeps its
> `Node[]` return type for backward compatibility and therefore cannot represent
> a reactive child — prefer `toChildren()` in your own components.

### Form controls

`Checkbox`, `Switch` and `RadioGroup` render styled `button` elements but take
part in forms through a visually hidden native input, so `FormData`,
`checkValidity()` / `reportValidity()` and form reset behave natively:

```ts
const form = document.createElement("form");
form.append(
  Checkbox({ name: "terms", required: true }),
  Switch({ name: "notify", value: "email" }),
  RadioGroup({ name: "plan", defaultValue: "free", required: true }, [
    RadioGroupItem({ value: "free" }),
    RadioGroupItem({ value: "pro" }),
  ]),
);

new FormData(form); // → terms=on (only while checked), plan=free, …
```

- A control is submitted only while checked/selected, under its `name`.
- `value` defaults to `"on"` for `Checkbox` and `Switch`, as a native checkbox does.
- `disabled` controls are excluded from submission, per the HTML spec.
- `required` is enforced by real constraint validation, not a custom check.
- `form.reset()` restores `defaultChecked` / `defaultValue` and the visible control follows.
- Controlled and uncontrolled usage behave identically.

The bridge input is `aria-hidden` with `tabindex="-1"`, so it adds no duplicate
tab stop and no duplicate form entry — the styled control stays the only
focusable, announced element.

`RadioGroup` implements the native radio keyboard model: the group is a single
tab stop, and <kbd>↑</kbd>/<kbd>↓</kbd>/<kbd>←</kbd>/<kbd>→</kbd> move (wrapping)
while <kbd>Home</kbd>/<kbd>End</kbd> jump to the first/last item. Disabled items
are skipped.

A `name` (or `required`) is what opts a control into form participation; without
either, no hidden input is created.

### Server rendering

With sibujs 4.14 or later, every component renders on the server —
`renderToStringAsync`, `renderRoute` or the pre-renderer, on SibuJS's built-in
server DOM or under jsdom / happy-dom — and the markup carries the state the
browser starts from:

- `data-state`, `aria-selected`, `aria-expanded`, `aria-checked` and visibility
  match the first browser render: a closed `Select`, menu or `Popover` is
  hidden, an open `Dialog` is shown, the active `Tabs` panel is the only one
  visible. A controlled getter (`value: () => tab()`) decides it, not the
  default.
- Content the browser moves to `document.body` (`Dialog`, `DropdownMenu`,
  menubar submenus, a portaled `Tooltip`) stays in place in the server markup.
- `Checkbox`, `Switch`, `RadioGroup` and `Select` include their native form
  inputs, so a server-rendered form submits before any JavaScript
  runs.
- Generated ids come from `createId()`: the same on every request and the same
  the browser computes, so `hydrate(…, { strategy: "adopt" })` takes the markup
  over without a mismatch.

Not in the server markup: anything measured from layout (menu and popover
positions, an `Accordion` panel's height variable, `ScrollArea` thumbs), and a
chart's dark-mode colors, which arrive with its stylesheet in the browser (the
server markup carries the light colors inline). With an older sibujs, no effect
runs on the server, so the markup shows each component's construction-time
state only.

## Accessibility

Components ship ARIA roles, states and id wiring — `Dialog` and `AlertDialog`
generate per-instance ids so `aria-labelledby` / `aria-describedby` resolve to
their own title and description, and a reference is dropped rather than left
dangling when the element is absent. `Toaster` announces each toast, an error at
once and any other when the reader is idle. `Alert` announces nothing by
default: pass `role: "alert"` or `role: "status"` for one that should. This is
not a claim of full WCAG
conformance; audit your own application.

## Releasing

Releases are published manually by the package owner. This repository contains
no release automation: nothing here selects a version, parses a registry
response, commits, tags, pushes, retries a publication or rolls one back.

The order below matters. The version has to be set **before** the quality gates
run, because `npm pack` and the build describe whatever version is on disk at
the time — validating first and editing `package.json` afterwards would sign off
on a package that was never actually inspected.

**1. Start from a clean, up-to-date release branch.** `git status` should report
nothing outstanding, so the artifact is built from exactly what is committed.

**2. Install the canonical dependencies.**

```bash
npm ci
```

`npm ci` installs strictly from `package-lock.json`, so the gates run against the
same tree CI uses.

**3. Set the intended version.**

```bash
npm version <version> --no-git-tag-version
```

This writes the new version to **both** `package.json` and `package-lock.json`.
`--no-git-tag-version` is what keeps it inert: no commit and no tag are created,
so the version bump stays a reviewable working-tree change.

**4. Confirm both manifests agree.**

```bash
node -p "require('./package.json').version"
node -p "require('./package-lock.json').version"
```

Both must print the intended release version. A hand-edited `package.json` is
the usual way these drift apart, which then ships a tarball whose lockfile
disagrees with its manifest. At `lockfileVersion` 3 the root version is stored
twice, so it is worth checking the mirror as well:

```bash
node -p "require('./package-lock.json').packages[''].version"
```

**5. Run every quality gate, now that the version is set.**

```bash
npm test -- --run
npm run lint
npx tsc --noEmit
npm run build
npm run registry:verify
npm pack --dry-run --json
npm audit --omit=dev
```

**6. Inspect the package that would actually be published.** `npm pack
--dry-run --json` reports the tarball contents along with its `name`, `version`
and `filename`; confirm the reported version is the intended release version and
that the file list holds the built entry points (`dist/index.js`,
`dist/index.cjs`, `dist/index.d.ts`, `dist/index.d.cts`), the theme CSS under
`src/themes/`, the registry under `dist/registry/`, the CLI at
`bin/sibujs-ui.mjs`, and `README.md`.

**7. Publish — a manual owner action.** Only once every check above has passed:

```bash
npm login
npm publish --access public
```

`npm login` and `npm publish` are run by hand by the package owner. They are
never executed by CI, by any script in this repository, or by any test.
`prepublishOnly` rebuilds the package first, so a publish always ships a freshly
built `dist/`.

**8. Commit and tag afterwards, if you want to.** Creating a release commit and
a Git tag is a separate decision the owner makes after reviewing the version
diff, not a step this repository performs. There is deliberately no script for
it.

## Acknowledgements

The component design, styling, and variant system are inspired by [shadcn/ui](https://ui.shadcn.com/). This is an independent implementation for SibuJS built from scratch using SibuJS signals, tag factories, and direct DOM manipulation.

## License

MIT
