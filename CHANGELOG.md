# Changelog

All notable changes to sibujs-ui will be documented in this file.

This project follows [Semantic Versioning](https://semver.org/).

---

## [1.15.0] - 2026-12-29

### Added

- `Calendar` takes `locale` (`"es"`, or a getter): the caption, the weekday
  headers and the month names in one language, the same on the server and in the
  browser. Before, the `"label"` caption followed the browser's locale beside
  English weekdays, and a server render used the server's.
  - A malformed tag, or a language the runtime does not know, gives English.
    `"es_ES"` is read as `"es-ES"`.
  - Where the short weekday names do not fit a column (Arabic, Hebrew, Thai),
    the header shows one letter and screen readers get the full name.
  - The spelling comes from each runtime's locale data, so two versions can
    abbreviate a name differently. Pass `weekdayLabels` / `monthLabels`, which
    win over `locale`, for exact text.
  - Without `locale` nothing changes.

### Fixed

- `Calendar` lost its weekday header when the page adopted server markup
  (`hydrate()` with `strategy: "adopt"`).
- Icons with a getter prop (`class`, `aria-label`, `style`, `data-*`, ...)
  never released it: the signal kept the icon, and the page it had been on, in
  memory after `unmount()`, and went on writing to it. The bindings now end
  with the icon.
- Components rendered wrong under a Content-Security-Policy without
  `'unsafe-inline'` for styles (`style-src 'self'`): closed dialogs, sheets and
  drawers showed, popovers and menus lost their positioning context, and the
  native inputs behind `Checkbox`, `Switch`, `RadioGroup` and `Select` appeared
  next to them. Components now set their styles through CSSOM, which that policy
  allows. A `style` passed to an icon, or passed as text to any component, also
  needs SibuJS 5.3.1 or later.
  - `ChartContainer` no longer renders a `<style>` element, which that policy
    blocks too: its `--color-<key>` properties are inline on the container,
    light and dark values both, in server markup as well. A `style` of your own
    still wins. A rule in your stylesheet that sets one of them now needs
    `!important`.
  - `ChartStyle`, for a container of your own, is still a `<style>` element
    and still blocked, as are inline styles in server-rendered HTML until the
    page hydrates.
- `Table`: a table too wide for its box could not be scrolled with the
  keyboard. The box is now a tab stop while it scrolls, and a region with the
  table's name when the table has one (`aria-label`, `aria-labelledby` or a
  `TableCaption`). A box whose `overflow-x` your CSS sets to `visible` is left
  alone.
- `AlertDescription`: a text color in `class` had no effect inside a
  destructive, success or warning `Alert`. It now replaces the variant's color.
  Without one the colors are as before.

## [1.14.0] - 2026-12-20

### Upgrade notes

- `Alert` has no `role` by default; it was `role="alert"`, an assertive live
  region, also around a static note. Where screen readers should announce one,
  pass `role: "alert"` (an error the user must act on now) or
  `role: "status"` (a notice that can wait), and look at your `destructive`
  Alerts first. A test that finds an Alert by `role="alert"` needs the role
  passed, or another query.
- Toasts are announced to screen readers (see Added). Remove a live region of
  your own that repeats them, or they are announced twice; to keep yours, pass
  `"aria-live": "off"` to `Toaster`. For a second the announced text is in the
  page twice, so a test that finds a toast by its text should look inside
  `[data-slot=toast]`.

### Added

- `Toaster` announces each toast's title and description, once, through two
  visually hidden live regions it renders with the stack: `assertive` for the
  `error` variant, `polite` for the others. The close and action buttons are
  not read out, and the same text twice is announced twice. Passing `role` or
  `aria-live` to `Toaster` replaces the regions, so `Toaster({ role: "status" })`
  behaves as before.
- `Input({ type: "number", steppers: false })` leaves out the step buttons and
  returns the `<input>`, as every other `type` does.
- `disabled` takes a getter on every component that has the prop, as it does
  on `Button`: `Input`, `Textarea`, `Checkbox`, `Switch`, `Toggle`,
  `TabsTrigger`, `NativeSelect`, `NativeSelectOption`, `NativeSelectOptGroup`,
  `Field` (also its `invalid`), `RadioGroup` and `RadioGroupItem`, `Select` and
  `SelectItem`, `Combobox`, `ComboboxInput` and `ComboboxItem`, `ToggleGroup`
  and `ToggleGroupItem`, `Slider`, `InputOTP`, `Collapsible`, `AccordionItem`,
  `CommandInput` and `CommandItem`, `ResizableHandle`, and the plain, checkbox
  and radio items of `DropdownMenu`, `ContextMenu` and `Menubar`. The
  attributes (`disabled`, `data-disabled`, `aria-disabled`, `tabindex`), the
  hidden form inputs and the click and key handlers follow it. Enabling a
  `Combobox` again leaves a part disabled by its own prop disabled.

### Fixed

- A getter `disabled` returning `false` left the step buttons of
  `Input({ type: "number" })`, and `Checkbox` and `Switch`, doing nothing when
  clicked: they tested the prop instead of its current value.
- The step buttons of `Input({ type: "number", readonly: true })` changed the
  value; a read-only input is no longer stepped, as with the browser's own
  spin buttons.

### Documentation

- `Input({ type: "number" })` returns a wrapper (`div[data-slot=input-number]`):
  the JSDoc says which props reach the input and how to get at it.
- `TableCell` and `TableHead` keep their content on one line
  (`whitespace-nowrap`): the JSDoc shows how a cell wraps long text
  (`class: "whitespace-normal"`).

## [1.13.0] - 2026-12-16

### Upgrade notes

- No API removals. Some fixes change what you see:
  - Text on the primary color reaches 4.5:1 contrast in every theme (see
    Fixed). In dark mode, the amber, blue, green, orange, purple, red, rose,
    teal and violet themes put dark text on a light primary, as the yellow
    theme already did; in light mode, amber, green, orange, red, rose and teal
    darken the primary. A dark checked `Switch` thumb takes the new
    `--primary-foreground`. The neutral light `--muted-foreground` and
    `--destructive` are slightly darker. The `--sidebar-primary` pair (no
    component of this package draws it; sidebar blocks of your own may) moves
    with `--primary` in the themes above, except blue and green dark, where
    `--sidebar-primary` is darker and keeps its light text, and yellow, where
    the light `--sidebar-primary` is darker and the dark
    `--sidebar-primary-foreground` is dark. A theme file of your own keeps its
    values. The old values are in the `src/themes/*.css` of 1.12.0.
  - A `Badge` with the destructive variant, rendered as a link, keeps a 70%
    fill on hover in dark mode instead of 90%, where white text measured
    below 4.5:1.

### Added

- The variant props of `Alert` (`variant`), `Button` (`variant`, `size`),
  `Toggle` (`variant`, `size`), `TabsList` (`variant`), `Item` (`variant`,
  `size`), `ItemMedia` (`variant`), `EmptyMedia` (`variant`),
  `InputGroupAddon` (`align`), `InputGroupButton` (`size`) and
  `SidebarMenuButton` (`variant`, `size`) take a getter, as `Badge`'s
  `variant` already did: the classes follow it, also after adopt hydration,
  and a server render writes its current value. A plain value renders the
  same classes as before.
- `variantClass(variants, props, ...extra)` and the `ReactiveVariantProps<T>`
  type, for components of your own built on `cva`: any variant prop may be a
  getter, and the result is a static class string when none is. The
  `AlertVariant`, `ButtonVariant` and `ButtonSize` types are exported.
- `scripts/check-contrast.mjs` measures the text every component draws, on the
  fill it draws it on: translucent fills composited over the surface under
  them, `/90` hovers, `dark:` classes in dark mode only, and icon-only
  controls at 3:1. A theme text color (with its opacity) that a component uses
  and no pair measures fails the test suite.

### Fixed

- A getter `class` was dropped by `AlertDialogContent`, `AlertDialogMedia`,
  `ButtonGroupText`, `ComboboxTrigger`,
  `ComboboxContent`, `ComboboxList`, `ComboboxItem`, `ComboboxChip`,
  `CommandItem`, `ContextMenuContent`, `ContextMenuItem`,
  `ContextMenuCheckboxItem`, `ContextMenuRadioItem`, `ContextMenuSubTrigger`,
  `ContextMenuSubContent`, `DialogContent`, `DropdownMenuContent`,
  `DropdownMenuItem`, `DropdownMenuCheckboxItem`, `DropdownMenuRadioItem`,
  `DropdownMenuSubTrigger`, `InputGroupText`, `Kbd`, `NavigationMenuTrigger`,
  `NavigationMenuLink` and `TabsTrigger`: the element rendered without it.
  It is merged with the component's classes and stays reactive.
- Text contrast below 4.5:1 (WCAG 2, 1.4.3): 108 of the 1,104 text rows the
  check measures (theme file, mode, pair and surface) failed, among them `--primary-foreground` on `--primary` in violet dark (4.06:1,
  now 5.39:1), amber dark (2.05:1, now 5.45:1) and amber light (3.06:1, now
  5.40:1), the link variant in blue dark (2.90:1, now 5.96:1),
  `--muted-foreground` on `--muted` (`Kbd`, `TabsList`; 4.34:1, now 4.51:1),
  and a destructive menu item's focus fill (3.99:1, now 4.51:1). The yellow
  theme's link variant (`--primary` as text on white, 1.32:1) is still below:
  a yellow that reaches 4.5:1 on white is no longer yellow, so the check lists
  it as a known failure; use another variant for links in that theme.

## [1.12.0] - 2026-12-16

### Upgrade notes

- No API removals. Some fixes change what you see:
  - Focus rings are solid instead of half transparent, and darker in light
    mode and lighter in dark mode: the components draw them with the full
    `--ring` color (`ring-ring`, was `ring-ring/50`), invalid controls and the
    destructive, success and warning variants with the full status color (was
    20%, 40% in dark), and `--ring` and `--sidebar-ring` move to the smallest
    lightness that gives 3:1 contrast (see Fixed). A theme file of your own
    keeps its values. Copy-paste users get the classes with
    `npx sibujs-ui add <name> --overwrite`.
  - `NativeSelect`'s open option list uses the theme's popover colors in dark
    mode instead of the system's light list.
  - The README's Tailwind setup changed: add the component class sources (see
    Added) or an `@source` for the package, or the components render
    unstyled.

### Added

- Translatable built-in text. Every English string a component wrote on its
  own now has a prop that takes a string or a getter; a getter (a
  `translated()` label) stays reactive, also after adopt hydration, and the
  server markup carries its current value. The English defaults are unchanged.
  - `Spinner`: `label` (its `aria-label`, `"Loading"`).
  - `Sidebar`: `mobileTitle` (`"Sidebar"`) and `mobileDescription`
    (`"Displays the mobile sidebar."`), the hidden title and description of
    the mobile sheet.
  - `SidebarTrigger`: `label` (hidden text, `"Toggle Sidebar"`).
  - `SidebarRail`: `label` (its `aria-label` and `title`, `"Toggle Sidebar"`).
  - `BreadcrumbEllipsis`: `label` (`"More"`). `PaginationEllipsis`: `label`
    (`"More pages"`).
  - `PaginationPrevious` / `PaginationNext`: `label`, the visible text
    (`"Previous"` / `"Next"`). A given `label` also names the link (and
    follows a getter), so the name matches what it shows; an explicit
    `"aria-label"` still wins, and without either the name stays
    `"Go to previous page"` / `"Go to next page"`.
  - `CarouselPrevious` / `CarouselNext`: `label` (hidden text,
    `"Previous slide"` / `"Next slide"`).
  - `DialogContent` and `SheetContent`: `closeLabel`, the name of the X button
    (`"Close"`). `DialogFooter`: `closeLabel`, the text of the button
    `showCloseButton` adds (`"Close"`). `CommandDialog`: `closeLabel`, passed
    to its content.
  - `Input` with `type: "number"`: `increaseLabel` / `decreaseLabel`, the names
    of the stepper buttons (`"Increase"` / `"Decrease"`).
  - `Calendar`: `weekdayLabels` (`["Su", …, "Sa"]`) and `monthLabels`
    (`["Jan", …, "Dec"]`, the dropdown month picker), as an array or a getter
    of one; a missing entry falls back to the English one. A getter's new
    names are written in place, so a focused day keeps keyboard focus, an
    open month or year list keeps its scroll position, and the selection and
    shown month stay as they are.
- Names for icon-only controls that had none, opt-in so their markup is
  unchanged without them: `Calendar` `previousMonthLabel` / `nextMonthLabel`,
  `ComboboxInput` `triggerLabel` / `clearLabel`, `ComboboxChip` `removeLabel`,
  and `Toaster` `closeLabel` (read when each toast is shown). Each sets the
  button's `aria-label`.
- `SidebarProvider` options `cookieName` and `keyboardShortcut`. `cookieName`
  renames the cookie the provider writes when the sidebar opens or closes
  (default `"sidebar_state"`), and `false` (or `""`) writes none. `keyboardShortcut` is
  the key that toggles the sidebar with Ctrl/⌘ (default `"b"`), and `false`
  installs no keyboard listener at all. The defaults are unchanged, and the
  `window` and media-query listeners are still removed when the provider is
  disposed.
- `SidebarMenuButton` link mode: with `href` it renders an `<a href>` (no
  `type`) with the same classes, data attributes and tooltip, as
  `SidebarMenuSubButton` already did. An empty `href` (`""`, the current
  page) is a link too. Without `href` (or with `null`) it is the same
  `<button type="button">` as before.
- `sidebarMenuButtonVariants` is exported (from the package entry and the
  sidebar module), to style another element, such as a router link, like a
  sidebar menu button.
- `CardTitle` and `EmptyTitle` take `level: 1 | 2 | 3 | 4 | 5 | 6` and then
  render `<h1>` to `<h6>`, with the same classes and attributes, so a title can
  appear in the document outline. Without `level` they are still a `<div>`.
  New `HeadingLevel` type.
- `SidebarStatic`: the non-collapsing sidebar `Sidebar({ collapsible: "none" })`
  renders, as its own function, with the same markup. `Sidebar` has to keep the
  mobile `Sheet` in a bundle even when it is not collapsible (the choice is made
  at run time); `SidebarStatic` does not reference it, so an app whose sidebar
  never collapses can drop the Sheet: about 2.6 kB less gzipped for a minimal
  `SidebarProvider` + sidebar entry (13.4 kB to 10.8 kB, sibujs excluded).
- New exported prop types: `SpinnerProps`, `SidebarTriggerProps`,
  `SidebarRailProps`, `BreadcrumbEllipsisProps`, `PaginationPreviousProps`,
  `PaginationNextProps`, `PaginationEllipsisProps`, `CarouselNavProps`,
  `DialogFooterProps`, `CardTitleProps`, `EmptyTitleProps`.

- `Badge` and `Alert` have `success` and `warning` variants. They use four new
  tokens, `--success`, `--success-foreground`, `--warning` and
  `--warning-foreground`, defined in `default.css` for light and dark and
  mapped in `base.css`, so `bg-success`, `text-warning`,
  `text-success-foreground` and the rest work in your own markup too. A theme
  file of your own (instead of `default.css`) needs to define the four tokens;
  copy-paste users get them with `npx sibujs-ui add base --overwrite`.
- `sibujs-ui/sources/<name>.css`: one file per component module (`button.css`,
  `card.css`, `alert-dialog.css`, ...), each an `@source inline("...")` with
  the class names that component and what it imports use. Import the ones you
  use after the themes and Tailwind generates CSS for those components only.
  In a Vite app with five components the CSS went from 133.7 KB (20.8 KB gzip)
  with `@source "../node_modules/sibujs-ui/dist"` to 29.5 KB (5.9 KB gzip).
  `@source` on the package still works and includes every component.
- `AlertProps.role` is typed and documented. The default stays `role="alert"`;
  pass `role: "status"` for a polite live region (a status line that polls or a
  saved notice). Passing `role` already replaced the default before this
  release; it is now part of the documented API, and a getter stays reactive.
- `readDirection(el)`, which reads the closest `[dir]` (or `"ltr"`).

### Fixed

- `IconProps.class` (and `"aria-label"`) accept a getter in the type, as the
  icons have bound one reactively since 1.11.1: `ChevronDownIcon({ class: () =>
  (open() ? "rotate-180" : "") })` no longer needs a cast. The change is in the
  icon generator (`scripts/gen-icons.mjs`), which also writes the Lucide
  license header the published file carries.
- `Spinner` accepts a getter `class` (it was read once as a string).
- `Spinner` applies its other props (`id`, `data-*`, `aria-*`, `style`, `on`,
  `ref`) to the `<svg>`; they were dropped. An explicit `"aria-label"` wins over
  `label`.
- `Spinner({ "aria-hidden": true })` (or `"true"`) is decorative: hidden from
  assistive tech, with no `status` role and no default name, for a control
  that already says it is loading. It stayed a status named "Loading",
  because the icon factory ignored `aria-hidden` on a labelled icon. In the
  icons, an explicit `aria-hidden: true` / `"true"` now wins over a label (the
  icon is hidden and gets no `role="img"`); a labelled icon that is not hidden
  is still an image, and an icon with neither is unchanged.
- `PaginationLink` and `Calendar` follow a getter `class`; it was dropped.
- `SidebarMenuSubButton({ href: "" })` renders a link. An empty `href` was
  read as "no href", so it rendered a `<button type="button">` without link
  semantics or navigation; only an omitted (or `null`) `href` gives a button
  now.
- `PaginationEllipsis` and `BreadcrumbEllipsis` labels reach screen readers.
  The root span had `aria-hidden="true"` (and, on `BreadcrumbEllipsis`,
  `role="presentation"`), which hid the visually hidden label inside it (the
  defaults "More pages" / "More" and any translated `label`); now only the
  ellipsis icon is hidden. The markup is otherwise the same.
- Decorative icons are `aria-hidden`. The icons the components draw next to
  text or inside a control named another way (chevrons, check and radio marks,
  close X, arrows, the search glass, the toast type icons, the resize grip,
  ...) were left in the accessibility tree with no name, so a screen reader
  could announce an unnamed image. Accordion, Calendar, Carousel, Checkbox,
  Combobox, Command, ContextMenu, Dialog, DropdownMenu, Input (number
  steppers), InputOTP, Menubar, Pagination, RadioGroup, Resizable, Select,
  Sheet, SidebarTrigger and Toaster now mark them `aria-hidden="true"`, as
  NativeSelect and NavigationMenu already did. The Spinner, whose icon is the
  content, keeps its `role="status"` and name. A test renders every component
  family, overlays open, and fails on visually hidden text, a focusable
  control, a name or a live region inside an `aria-hidden` subtree, or an
  unnamed icon left exposed.
- `CommandDialog` `title` / `description` and `ComboboxInput` `placeholder` are
  typed to accept a getter, which they already followed at run time.
- `ComboboxChipsInput` with a getter `placeholder` shows its value and follows
  it, and still hides it while there are chips; before, the function's source
  text was written as the placeholder.

- Focus rings meet 3:1 contrast as drawn, in every shipped theme, light and
  dark. The components drew the ring at 50% opacity (`ring-ring/50`), and the
  ring of an invalid control and of the destructive, success and warning
  variants at 20% (40% in dark), so the light ring measured about 1.64:1 on
  white even where its color alone reached 3:1. The components now draw every
  focus ring at full opacity (Accordion, Badge, Button, Calendar, Checkbox,
  Combobox, Input, InputGroup, InputOTP, Item, NativeSelect, NavigationMenu,
  RadioGroup, ScrollArea, Select, Slider, Switch, Tabs, Textarea, Toggle), and
  the default outline color in `base.css` is `--ring` instead of `--ring` at
  50%. The neutral light `--ring` (`oklch(0.708 0 0)`, 2.59:1 on white) is now
  `oklch(0.647 0 0)`, which also reaches 3:1 on `--muted` (a TabsList) and on
  `--sidebar`, and `--sidebar-ring` changes in `default.css` and all 10 accent
  themes (the darkest case, violet dark, went from 1.17:1 to 3:1). Each value
  moved by the smallest lightness step that passes, with the same chroma and
  hue. `scripts/check-contrast.mjs` reads the ring colors and their opacity
  from the components and `base.css`, composites them over each surface they
  are drawn on (at the token's own alpha times the utility's opacity, so
  `oklch(0 0 0 / 10%)` counts as the 1.25:1 it renders, not 21:1) and fails on
  anything under 3:1; a test runs it on every theme file.
- `Switch` no longer uses `transition-all`: the track transitions only its
  colors, border and focus shadow, the thumb only its position, and neither
  animates when the user asks for reduced motion
  (`prefers-reduced-motion: reduce`).
- `NativeSelect`'s open option list follows the theme in dark mode: the select
  sets `color-scheme: dark` inside `.dark`, and options and groups use the
  `--popover` colors. On Windows the list used to show light system colors, or
  light text on a light list. The closed control looks the same as before.
- README: the Setup section names the component classes' source. Tailwind does
  not scan `node_modules`, and importing from `sibujs-ui` does not add the
  package's classes (`@tailwindcss/vite` scans files, not your imports), so the
  previous setup rendered the components unstyled unless you had added an
  `@source` yourself. It now shows `@import "sibujs-ui/sources/<name>.css"`,
  the one-line `@source` alternative and their measured sizes.
- `base.css` defines every enter/exit utility the components use. `fade-in`,
  `fade-out`, `fade-in-80`, `zoom-in-90` and `slide-in-from-bottom-full` were
  missing, so the navigation menu viewport and indicator and the toast enter
  animation only worked with the separate `tw-animate-css` package, which
  sibujs-ui does not depend on. The README setup no longer imports
  `tw-animate-css`: `base.css` is all the components need.

### Deprecated

- `useDirection` is now an alias of `readDirection`, and will be removed in the
  next major version.

---

## [1.11.3] - 2026-12-04

### Changed: built and tested against sibujs 5.0.3

The development dependency and lockfile move to sibujs 5.0.3, so the suite,
type-check and build run against it. The components are unchanged, and so is
the peer range (`sibujs >=3.2.0 <6.0.0`); no component needs 5.0.3.

---

## [1.11.2] - 2026-12-03

### Changed: built and tested against sibujs 5.0.2

The development dependency and lockfile move to sibujs 5.0.2, so the suite,
type-check and build run against it. The components are unchanged, and so is
the peer range (`sibujs >=3.2.0 <6.0.0`); no component needs 5.0.2.

---

## [1.11.1] - 2026-12-01

### Changed: built and tested against sibujs 5.0.1

The development dependency and lockfile move to sibujs 5.0.1, so the suite,
type-check and build run against it. The peer range is unchanged
(`sibujs >=3.2.0 <6.0.0`); no component needs 5.0.1.

### Upgrade notes

- No API removals; new optional props only (Combobox item `label`,
  ChartTooltipContent data props, CommandDialog `defaultOpen`). Behavior
  changes worth knowing:
  - Carousel scrolls natively on `[data-slot=carousel-content]` with scroll
    snapping, instead of translating an inner track.
  - With `showClear`, the Combobox clear button exists only while there is a
    value.
  - ToggleGroupItem is styled when created: no extra animation frame.
- The registry's `icons` item now depends on `sibujs` (its icons write
  attributes through the framework).

### Fixed: components A to I

- Combobox: `disabled` also blocks selecting from an open list, typing, the
  clear button and chip removal; the input (or chips input) is natively
  disabled, shown through `data-disabled`, `aria-disabled` and disabled
  buttons, already in the markup of a synchronous server render.
- Combobox: with `showClear`, the clear button appears only while there is a
  value, and the chevron comes back once the value is cleared.
- Combobox: the label shown in the input and in `ComboboxValue` is the item's
  new `label` prop (an empty one included), or else its first text part, so
  extra item content no longer leaks into the input.
- ChartTooltipContent: new `payload`, `label`, `labelFormatter`, `labelClass`,
  `formatter`, `color` and `config` props render rows as shadcn does, so
  `hideLabel`, `hideIndicator`, `indicator`, `nameKey` and `labelKey` take
  effect and are no longer written as HTML attributes. A numeric `label`
  (`2027`, `0`) is shown, and the label row follows the first visible series,
  never a hidden (`type: "none"`) one. A series named `0` (or `""`) still
  goes through `formatter`, and `0` is shown and keys its config entry. New
  `ChartTooltipItem` type.
- Carousel: native scrolling with snap points, so touch and trackpad swipes
  work; the prev/next disabled state follows the real scroll position and is
  rechecked when slides are added or removed; rapid prev/next clicks advance
  one slide each; `opts.align` and `opts.loop` take effect.
- ContextMenu: a sub-menu stays open while the pointer moves from its trigger
  into it.
- DropdownMenu: pressing an item in a sub-menu no longer closes the whole menu
  before the item is selected.
- Drawer: a getter `class` on DrawerContent stays reactive, and DrawerClose
  works anywhere inside the Drawer.
- CommandDialog: `defaultOpen` is supported and no longer ends up as an
  attribute on the inner Command.
- Item: items inside an ItemGroup get `role="listitem"`.
- InputGroupAddon: your `click` handler runs even when the click lands on a
  button inside the addon.
- `BadgeVariant` is exported from the package entry.

### Fixed: components K to Z and icons

- Icons apply every other SVG attribute (`stroke-width`, `color`, `style`,
  `id`, `data-*`, ...) and `on` listeners; getters stay reactive and `on*`
  handler attributes are refused. An icon with `aria-label` is announced as an
  image and is no longer hidden.
- PopoverContent and HoverCardContent: `align` no longer overrides
  `side: "left" | "right"`; `side` picks the edge and `align` positions along
  it.
- Menubar: full keyboard support (Enter/Space, arrow keys, Home/End, Escape,
  sub-menus); MenubarSubTrigger and MenubarItem forward all `on` handlers.
- SidebarProvider treats a 768px-wide viewport as desktop, matching the `md`
  breakpoint.
- Select: `disabled` disables the trigger button.
- TooltipProvider: `delayDuration` sets the default open delay for tooltips
  inside it and is no longer written to the DOM.
- Toasts: one auto-dismiss timer per toast, cleared on dismiss; existing toasts
  are no longer rebuilt or re-animated when another is added or removed.
- ScrollArea: a dragged thumb stays under the pointer, and a track click
  centers the thumb on the pointer.
- Resizable: a double-click reset fires `onCollapse` / `onExpand` when it
  changes a panel's collapsed state.
- TableHead, TableCell, Sidebar, HoverCardContent, the menubar items,
  SelectTrigger, SelectItem and ToggleGroup accept a reactive getter `class`.
- SheetClose forwards all `on` handlers and closes the Sheet from anywhere
  inside it.
- Slider: a disabled slider sets `aria-disabled` and `data-disabled`.
- ToggleGroupItem gets the group's variant and size when created (no flash, and
  correct in server markup).

### Fixed: registry

- The `icons` item keeps the helpers and the import its `createSvg` uses and
  declares `sibujs` as a dependency, so copied icons type-check and run.

---

## [1.11.0] - 2026-12-01

### Added: sibujs 5 support

The peer range widens to `sibujs >=3.2.0 <6.0.0`. The components use no API
that sibujs 5.0 moved or removed, so nothing in them changes, and 3.x and 4.x
stay supported: upgrading sibujs-ui does not force a framework upgrade.

- The development dependency moves to `sibujs ^5.0.0`; the full suite,
  type-check, build and registry end-to-end check pass on it.
- The CI compatibility matrix adds sibujs `4.15.6`, the last 4.x release,
  now that the lockfile is on 5.x.
- The `Form*` components' documentation no longer points to the framework's
  `form()` utility, which sibujs 5.0 removed. Validation and form state are
  up to the application (signals and `derived()`, or any validation library).

---

## [1.10.4] — 2026-11-30

### Changed — built and tested against sibujs 4.15.6

The development dependency moves to `sibujs ^4.15.6`, and the full suite,
type-check and build pass on it. The supported range (`sibujs >=3.2.0 <5.0.0`)
and the published components are unchanged.

---

## [1.10.3] — 2026-11-29

### Changed — built and tested against sibujs 4.15.5

The development dependency moves to `sibujs ^4.15.5`, and the full suite,
type-check and build pass on it. The supported range (`sibujs >=3.2.0 <5.0.0`)
and the published components are unchanged.

---

## [1.10.2] — 2026-11-28

### Changed — built and tested against sibujs 4.15.4

The development dependency moves to `sibujs ^4.15.4`, and the full suite,
type-check and build pass on it. The supported range (`sibujs >=3.2.0 <5.0.0`)
and the published components are unchanged.

---

## [1.10.1] — 2026-11-19

### Changed — built and tested against sibujs 4.15.3

The development dependency moves to `sibujs ^4.15.3`, and the full suite,
type-check and build pass on it. The supported range (`sibujs >=3.2.0 <5.0.0`)
and the published components are unchanged. On sibujs 4.15.3, server markup
also carries the state of native form controls an application renders beside
these components: checked inputs, selected options and field values.

---

## [1.10.0] — 2026-10-30

### Changed — server markup matches the first browser render

Rendered on a server (sibujs 4.14+), components used to emit the markup they
had at construction: their state is wired after insertion, from effects, and a
server render runs no ordinary effect. A closed `Select`, `Combobox`, menu or
`Popover` rendered visible, an open `Dialog` hidden, `Tabs` and `Accordion`
carried no `data-state`, check indicators and `Slider` thumbs were missing, and
an adopting hydration rebuilt what it could not claim. Now:

- The effects that only reflect state — `data-state`, `aria-*`, visibility,
  indicators, labels, `Slider` thumbs — also run in a server render.
  Listeners, timers, focus, measuring and scroll locks stay in the browser.
  In the `lifecycle` registry item, `ownedEffect()` / `scopedEffect()` take
  `{ server: true }` for this, and `inServerRender()` tells a component it is
  being rendered on the server.
- A controlled getter (`value: () => tab()`) decides the server markup, not
  the default.
- `Dialog`, `DropdownMenu` and its submenus, menubar submenus and a portaled
  `Tooltip` keep their content in place on the server instead of moving it to
  `<body>`, which is not part of the server output. The browser still moves it.
- `Checkbox`, `Switch`, `RadioGroup` and `Select` render their native form
  inputs in the server markup, with `name`, `value`, `checked` and
  `required` as attributes, so a server-rendered form submits before
  JavaScript runs. `InputOTP` carries its `maxlength` and value.
- Ids come from `createId()` instead of counters shared by the whole process
  (`Tabs`, `Accordion`, `Dialog`, `ChartContainer`) or `Math.random()`
  (`NavigationMenu`): a server numbered them across requests, so a second
  request's ids no longer matched the browser's. `SidebarMenuSkeleton`'s width
  is derived the same way instead of being random.
- `ScrollArea` hides the WebKit scrollbar with a utility class rather than a
  generated `<style>` element, which a server render never emits.
  `ChartContainer` puts its light colors inline in server markup for the same
  reason; the browser uses its stylesheet, dark mode included.
- On the server, `SidebarProvider` no longer reads `matchMedia` or listens for
  its keyboard shortcut, even under jsdom or happy-dom.

### Fixed — adopting hydration

- A `Checkbox`, radio item, `Select` / `Combobox` item or menu radio item
  rebuilds its indicator with a single `replaceChildren()` call, with the icon
  built first. Clearing and then appending threw during an adopting hydration
  ("The child can not be found in the parent"): the icon claimed the server's
  node after the clearing had removed it.
- `DropdownMenu` and `Slider` are taken over with no mismatch.
- `RadioGroup`'s membership observer ignores attribute records outside its
  filter (`disabled`, `data-value`). SibuJS's 4.14 server DOM reports every
  attribute change, and the group's own `tabindex` writes made each
  reconciliation trigger the next, so a server render never finished.

### Tests

`tests/regressions/server-markup.test.ts` renders on the built-in server DOM
and checks the markup of each component above; against 1.9.2 every case
fails. `tests/regressions/server-adoption.test.ts` takes server markup over
with `hydrate(…, { strategy: "adopt" })` and expects no mismatch. Both are
skipped against a sibujs without `renderToStringAsync` (before 4.14).

---

## [1.9.2] — 2026-10-30

### Fixed — server rendering without a browser DOM

Rendered on a server with no jsdom or happy-dom registered — SibuJS's built-in
server DOM, which has no `window`, no HTML parser and no animation frames —
six components threw while being built:

- `Calendar` cleared its day grid with `innerHTML = ""`. It now uses
  `replaceChildren()`.
- `Checkbox`, `Switch` and `RadioGroup` set `defaultChecked` on their hidden
  form input, and `NativeSelect` set `defaultSelected` on its default option.
  They now set the `checked` / `selected` attribute those properties reflect,
  which is the same thing in a browser; the server markup of a `NativeSelect`
  now marks its default option `selected`. `RadioGroup` did this in a
  microtask, so the error escaped the render as an uncaught exception.
- `ToggleGroupItem` applied the group's `variant`, `size` and `spacing` in a
  `requestAnimationFrame`. Where there is none, that work now runs in a
  microtask, so the server markup carries them.

Browser behaviour is unchanged. In the registry, `calendar`, `native-select`
and the `lifecycle` and `form-control` library items changed.

### Changed — built and tested against `sibujs@4.14.1`

- The `sibujs` dev dependency (used to build and test the package) moves from
  `^4.10.0` to `^4.14.1`. The peer dependency range is unchanged
  (`sibujs >=3.2.0 <5.0.0`). On 4.14.0, whose server DOM has no
  `defaultChecked` / `defaultSelected` setters, the fixes above are what keep
  these components rendering on the server.
- `tests/regressions/server-render.test.ts` server-renders the components
  above on the built-in server DOM. It is skipped against a SibuJS without
  `renderToStringAsync` (before 4.14).

## [1.9.1] — 2026-09-28

### Fixed — one Escape closes exactly one overlay

Every dismissable overlay attached its own `document` `keydown` listener while
open, so with overlays nested — a `DropdownMenu` in a `Popover` in a `Dialog`,
or two dialogs — a single Escape closed all of them. Most also closed without
`preventDefault()`, so the rest of the page could not tell the key had been
consumed.

- `Dialog`, `Sheet`, `Drawer`, `DropdownMenu`, `Popover`, `Select`,
  `ContextMenu`, `Menubar` and `NavigationMenu` now share one Escape stack
  (`src/lib/dismissable-layer.ts`) with a single `document` listener, attached
  while at least one overlay is open.
- Each Escape closes only the most recently opened overlay and calls
  `preventDefault()`. Nested overlays close one layer per press, innermost
  first. With nothing open, Escape is left untouched.
- An Escape already handled closer to the focus — `Select`'s trigger,
  `Combobox`'s input — closes only that component, not the overlay around it.
- The registry has a new library item, `dismissable-layer`, installed with the
  overlays that use it.

## [1.9.0] — 2026-09-28

### Changed — `Dialog` renders into a body-level portal while open

`DialogContent` built a `data-slot="dialog-portal"` container but left it in
the caller's tree, so an open dialog was clipped by an ancestor's `overflow`,
trapped in its stacking context, and — under a `transform`, `filter` or
`contain` ancestor — its `fixed` overlay was positioned against that ancestor
instead of the viewport.

- While open, and while its close animation plays, the portal (overlay +
  content) is a child of `document.body`. Each open appends it again, so the
  most recently opened dialog — a nested one included — stacks on top.
- Closed, the portal is back inside the element `DialogContent` returns, which
  is also what server rendering and a never-opened dialog show. Nothing touches
  `document.body` before the first open or under SSR.
- `DialogContent` now returns an in-tree `data-slot="dialog-anchor"` element
  (`display: contents`) wrapping the portal. It never moves, so disposing it —
  directly, or through a route change or any ancestor — removes the portal from
  `<body>` and releases the keydown listener, the scroll lock and the content's
  bindings, even while the dialog is open.
- The dialog context is resolved once from the anchor and carried from there:
  the close button, the overlay, `DialogClose` and `DialogFooter`'s close
  button inside the portal close their own dialog, with several dialogs open.
  `aria-labelledby` / `aria-describedby` keep resolving to the portaled title
  and description.

**Upgrade note:** an open dialog's content is no longer a descendant of the
`Dialog` element. Code that finds it with `dialogEl.querySelector(...)` while
the dialog is open should query the document instead (`[role=dialog]`,
`[data-slot=dialog-content]`). `AlertDialog`, `Sheet` and `Drawer` are
unchanged.

### Changed — `Button`'s `disabled` accepts a getter

`ButtonProps.disabled` was typed `boolean`, narrower than the native SibuJS
`button()` factory it is passed to, so a reactive disabled state needed a cast.
It is now the native prop type (`ButtonProps["disabled"]` from `sibujs`:
`boolean | (() => boolean)`). A getter updates both the `disabled` property and
the attribute; `false` removes the attribute; server rendering writes the
current value. Static booleans behave as before.

## [1.8.1] — 2026-09-28

### Changed — built and tested against `sibujs@4.8.0`

- The `sibujs` dev dependency (used to build and test the package) moves from
  `^4.7.0` to `^4.8.0`.
- The peer dependency range is unchanged (`sibujs >=3.2.0 <5.0.0`), and no
  component source changed. The CDN bundle still reads the runtime from
  `window.Sibu` rather than bundling it, so its contents do not depend on the
  installed `sibujs`.
- The test suite is type-checked (`npm run typecheck:tests`, also run in CI).
  Vitest strips types rather than checking them, so a test calling a component
  with props its signature rejects used to pass.

## [1.8.0] — 2026-09-26

### Fixed — controlled values now reach the DOM

Several components accepted a value but did not show later changes to it, or
changed on their own while their owner was in charge.

Every component listed below accepts a getter, and a getter always makes it
controlled: it shows what the getter returns, and a user action only reports
the proposed value through its callback, so a change the owner does not
commit is reverted. What a plain (non-getter) value means is unchanged from
1.7.x, and it is not the same for every component:

- **Initial value** — the user can change it, as before:
  `DropdownMenuCheckboxItem`, `ContextMenuCheckboxItem`,
  `MenubarCheckboxItem` (`checked`), `DropdownMenuRadioGroup`,
  `ContextMenuRadioGroup`, `ToggleGroup`, `NativeSelect`, `CommandInput`
  (`value`) and `Calendar` (`selected`).
- **Fixed value** — a user action only calls the callback, as before:
  `Select`, `Combobox`, `Slider`, `InputOTP` and `MenubarRadioGroup`
  (`value`). Use `defaultValue` for uncontrolled use. The `Select` label,
  the `InputOTP` hidden input and `InputOTP`'s `onComplete` no longer
  follow a click or keystroke away from that fixed value.

- **`Select` label follows the value.** The trigger label lived in separate
  state. Only a click wrote it, and the selected item filled it once. After
  that, changing the value from code (A → B) moved the checkmark but not the
  label, clearing it or setting an unknown value left the old label in place,
  and a click that a controlled owner rejected still showed the rejected item.
  Items now register their label with the `Select`, and the trigger and
  `SelectValue` render the item that matches the current value. With no match
  they show the placeholder. The label is right on first render without
  opening the menu, and it updates when a matching item mounts later or when
  the selected item's own content changes (a translated label switching
  locale while its value stays selected). Mounting many items does not
  re-render the label once per item: only the selected item's label is
  watched.
  `SelectValue` inside a `SelectTrigger` no longer has its placeholder
  overwritten by the trigger. With no placeholder, it clears when the value
  clears.
- **`Select` takes part in forms.** `name` and `required` used to land on the
  wrapper `div`. A visually hidden native input now submits the value under
  `name`, enforces `required` through `checkValidity()`, and returns the
  control to `defaultValue` on form reset. That input cannot be edited:
  focus that lands on it (the browser reporting a failed `required` check)
  moves to the trigger, and any edit is reverted to the `Select` value.
- **`Combobox` accepts a getter `value`.** The value was copied into local
  state, so a getter was stored as the value itself (the input showed its
  source text, and a multiple `ComboboxValue` threw). It is now bound like
  `open`, and the input text, `ComboboxValue` and the checkmarks follow it.
  Those labels also follow changes to an item's own content. Label lookup no
  longer builds a selector from the item value or scans every item, and
  mounting many items does not re-render the labels once per item.
- **`DropdownMenuRadioGroup`, `ContextMenuRadioGroup`** accept a getter
  `value`: the group then shows what the getter returns, follows external
  changes, and a click only calls `onValueChange`. A plain `value` is still
  the initial value, and the new `defaultValue` is its explicit form.
- **`MenubarRadioGroup`** accepts a getter `value` and follows external
  changes. A plain `value` stays fixed, as before; the new `defaultValue`
  covers uncontrolled use.
- **`DropdownMenuCheckboxItem`, `ContextMenuCheckboxItem`,
  `MenubarCheckboxItem`** accept a getter `checked`: the item then shows what
  the getter returns, follows external changes, and a click only calls
  `onCheckedChange`. A plain `checked` is still the initial state and keeps
  toggling on click; the new `defaultChecked` is its explicit form.
- **`Slider` follows a value whose length changes.** The number of thumbs was
  fixed by the initial array. Thumbs are now added and removed to match the
  value. A range with several thumbs fills between the lowest and highest one.
- **`NativeSelect` keeps its initial `value`.** The value was applied before
  the options existed, so the first option always won. A plain `value` is
  the initial value, exactly like `defaultValue` (and wins when both are
  given): it is selected, the user can change it, and a form reset returns to
  it. The initial option is marked as the form-reset default, including an
  option rendered later (a reactive list), until the user picks something
  else. `value` now also accepts a getter, which makes the select
  controlled: external changes update the selection, a user change only calls
  `onChange`, and a select the owner does not update reverts to the getter
  right away. A controlled value whose option is rendered later is selected
  when that option mounts.
- **`ToggleGroup`** accepts a getter `value`: the group then shows what the
  getter returns, and a click only calls `onValueChange`. A plain `value` is
  still the initial value, like `defaultValue`.
- **`InputOTP`** accepts a getter `value`. The hidden input stays in step with
  it, including when the owner rejects typed input. `onComplete` and the
  active slot follow the value the owner committed, so a rejected paste
  neither completes the code nor moves the caret.
- **`Calendar`** accepts a getter `selected` (single or range). With a getter
  the Calendar shows what it returns, and a click only calls `onSelect`.
  Changes are rendered right away, once each. It opens on the selected month
  when there is no `defaultMonth`. When the selection is changed from outside
  and none of it is visible, the view moves to show it; a selection made by
  clicking in the Calendar never moves the view, and browsing to other months
  afterwards is not undone. Building a Calendar inside a reactive scope does
  not subscribe that scope to the selection. A plain `selected` is still the
  initial selection.
- **`CommandInput`** `value` now filters the items as well as filling the
  input, and it accepts a getter; getter changes apply right away, filtering
  once each. The input shows `value` from construction on, also outside a
  `Command`. A plain `value` is the initial text. A getter is
  authoritative: a user edit is proposed once through the `Command`'s
  `onValueChange`, the getter is read again right after, and the input and
  the filter settle on what it returns. An edit the owner rejects is
  reverted and never filtered; an accepted or transformed one is filtered
  once. `CommandDialog`'s `open` is typed to accept a getter, which
  `Dialog` already supported.

---

## [1.7.1] — 2026-09-18

### Changed — built and tested against `sibujs@4.6.0`

- The `sibujs` dev dependency (used to build and test the package) moves from
  `^4.4.0` to `^4.6.0`, and `esbuild` from `^0.27.7` to `^0.28.2`.
- The peer dependency range is unchanged (`sibujs >=3.2.0 <5.0.0`), and no
  component source changed. The CDN bundle still reads the runtime from
  `window.Sibu` rather than bundling it, so its contents do not depend on the
  installed `sibujs`.

## [1.7.0] — 2026-09-12

### Added — a copy-paste registry and CLI

Components can now be copied into a project as source instead of imported from
the package. The npm package is unchanged; this is a second way to consume the
same components, and the two can be mixed.

```bash
npx sibujs-ui init
npx sibujs-ui add button dialog
```

- **`sibujs-ui` CLI** (`bin/sibujs-ui.mjs`, no dependencies): `init`, `add`
  (with `--all`, `--overwrite`, `--dry-run`, `--no-install`), `list` and
  `diff`. `add` resolves registry dependencies, rewrites imports to the aliases
  in `components.json`, adds `@import` lines for styles and themes to the
  project stylesheet, and installs missing npm dependencies with the project's
  package manager — found from `packageManager` or a lockfile, searching up to
  the repository root so workspace packages use the workspace's tool. A failed
  install exits with status 1. Files that exist and differ are never
  overwritten without `--overwrite`.
- **Registry** in `dist/registry/`: `index.json` and one `<name>.json` per
  item — 56 components, 8 library items (`utils`, `types`, `lifecycle`,
  `controlled`, `aria`, `form-control`, `scroll-lock`, `icons`), the `base`
  style and 10 themes — with JSON Schemas under `dist/registry/schema/`. Also
  exported as `sibujs-ui/registry/*`.
- **Generated from `src/` by `npm run build`** (`build:registry`), so the
  registry and the npm build always come from the same sources. Copied files
  differ from `src/` only in their import specifiers. `lib/icons.ts` carries
  just the icons the components use.
- `npm run registry:verify` installs every component into a scratch project
  with a strict browser tsconfig, type-checks it, compiles its CSS with Tailwind
  and renders components in jsdom. CI runs it.

See [docs/registry.md](docs/registry.md).

### Fixed

- `components/types.ts` type-checks without `@types/node` (it declares the
  `process` it reads), and `Toaster` no longer declares an unused local. Both
  broke strict consumer projects that copy the source.

---

## [1.6.0] — 2026-09-07

### Added — a CDN build

`sibujs-ui` had no no-build story: the package shipped ESM and CJS only, so a
page without a bundler could use the SibuJS runtime from a `<script>` tag but
none of these components. It now ships its own IIFE pair, installing `SibuUI`:

```html
<script src="https://unpkg.com/sibujs@latest/dist/cdn.global.js"></script>
<script src="https://unpkg.com/sibujs-ui@latest/dist/cdn.global.js"></script>
<script>
  const { Button, Card, Dialog } = window.SibuUI;
</script>
```

New export paths: `sibujs-ui/cdn`, `sibujs-ui/cdn-dev` and `sibujs-ui/cdn-css`.
`npm run build` produces all three; `npm run build:cdn` and `npm run build:css`
build them separately.

**A compiled stylesheet ships with it, and it is not optional.** Every component
carries Tailwind utility classes — 29 on a single `Button` — and the theme files
are custom properties only, so a page that loaded just the script tag got
correct behaviour and raw browser defaults: `display: inline-block`,
`background: rgb(240,240,240)`, `padding: 6px`, no radius. Nothing threw, which
makes that harder to diagnose, not easier. A no-build consumer has no build step
by definition, so `dist/sibujs-ui.css` is now compiled from the components'
actual class usage plus the base and default themes — 113.7 KB, 17.7 KB gzip.
With it linked, the same `Button` renders `inline-flex`, `oklch(0.205 0 0)`,
16px padding, 8px radius, 36px tall, and dark mode inverts correctly.

It includes Tailwind's Preflight, matching what bundler consumers get from
`@import "tailwindcss"` — the components are designed against that reset, and
without it buttons keep their native chrome. It therefore restyles the host
page, which the README states plainly.

**SibuJS is not bundled in.** It stays a peer dependency in this artifact too:
the build resolves `sibujs` to the `window.Sibu` that the runtime tag installs,
so a page that already loaded the framework does not download it again. Loading
`sibujs-ui`'s tag without the runtime throws a message naming the problem and
the fix, rather than surfacing later as an undefined property inside whichever
component ran first.

| bundle | size |
| --- | --- |
| `cdn.global.js` | 573.5 KB raw / 132.2 KB gzip |
| `cdn.dev.global.js` | 574.1 KB raw / 132.4 KB gzip |

The CDN build carries the whole package — every component and the full icon
set — because a `<script>` tag cannot tree-shake, and the icons are roughly
79 KB gzip of that total. Bundler users are unaffected: the ESM/CJS entry
points are untouched and still tree-shake per import.

`tests/cdn-artifacts.test.ts` runs the published bundles against the installed
runtime and pins the properties that source cannot show: SibuJS absent from the
bytes, the ordering guard firing, `SibuUI` registered without disturbing
`Sibu`, and diagnostics compiled out of the production file.

### Fixed — the dev gate is now foldable

`components/types.ts` tested `globalThis.__SIBU_DEV__` first. A member
expression is not a `define` target, so no bundler could replace it: the branch
stayed live and its warning text rode along into builds that could never print
it. It now leads with a bare `__SIBU_DEV__`, mirroring the framework's own
convention, so `define: { __SIBU_DEV__: "false" }` folds it away. Behaviour is
unchanged everywhere the flag was already correct — the fallbacks it used
before are still consulted in the same order after it.

---

## [1.5.3] — 2026-09-07

Verified against `sibujs@4.3.0`. No component, styling or API change — the
published package is byte-identical in behaviour to 1.5.2.

### Changed

- Development dependency `sibujs` → `^4.3.0`, so the suite and the type
  declarations build against the release that consumers will actually install
  alongside this package. It is a devDependency, so nothing changes for
  consumers: the peer range `>=3.2.0 <5.0.0` already admitted 4.3.0.

4.3.0 tightens two runtime behaviours — `enhance()` now throws when a setup
returns a thenable, and `Suspense` recognises async work by shape rather than by
`instanceof Promise`. Neither affects this library: the full suite (420 tests
across 18 files), the lint pass and the declaration build are green against it.

---

## [1.5.2] — 2026-09-03

Recorded retrospectively from the release commit; this entry was missing.

### Changed

- Development dependency `sibujs` → `^4.1.0`. No component or API change.

---

## [1.5.1] — 2026-08-31

Recorded retrospectively from the release commit; this entry was missing.

A version bump with no other change in the diff — published to refresh the
registry entry, not to ship anything.

---

## [1.5.0] — 2026-08-28

### Changed — Supports sibujs 4.x

The peer range was `^3.2.0`, so installing sibujs-ui alongside the sibujs 4.0.0 release produced an unsatisfied peer dependency: npm reported an invalid tree and could resolve two copies of the framework, which the runtime warns about because duplicated reactive instances do not share state.

The range is now `>=3.2.0 <5.0.0`. sibujs-ui uses none of the APIs 4.0 changed — it does not call `loadWasmModule()`, define custom elements, or use the reactive attribute binders — so 3.x support is retained rather than dropped, and existing users are not forced to upgrade the framework to take this release.

Verified against both ends of the range: 102 tests, lint and the ESM/CJS/declaration build all pass on sibujs 3.3.0 and on 4.0.0. No component changed.

Note that sibujs 4.0 raises its own floors — Node >= 22.3.0, and Chrome/Edge >= 93, Firefox >= 92, Safari >= 15.4. Those apply to the framework, not to sibujs-ui, but they reach any project that upgrades.

- The `sibujs` devDependency is now `^4.0.0`, so the suite runs against the newest core release.

---

## [1.4.2] — 2026-06-05

### Changed

- Bumped the `sibujs` dependency to 3.2.2. No component changes — sibujs-ui does not use the router, so this is a maintenance bump to track the latest core release.

---

## [1.4.1] — 2026-06-01

### Fixed — Portaled content leaked on unmount (dropdown-menu, menubar, tooltip)

Components that teleport their content to `document.body` to escape overflow clipping registered their cleanup on the **portaled** node. Because `dispose()` only traverses the owner's subtree, a disposer on a node that has been moved to `<body>` never runs on unmount — so the portaled DOM node was orphaned in `<body>` indefinitely, and any `document` `mousedown`/`keydown` listeners and `effect()` subscriptions leaked with it.

Cleanup is now anchored on the in-tree root element (which `dispose()` does reach), so on unmount the positioning effect is torn down, global listeners are removed, and the portaled node is removed:

- **`DropdownMenuContent`** — was leaking the node and (when open) the outside-click/keydown listeners; the positioning effect was also never disposed.
- **`DropdownMenuSubContent`** and **`MenubarSubContent`** — had no disposer at all; the portaled node and the open-state effect leaked on every unmount.
- **`TooltipContent`** (with `portal: true`) — already removed the node, but its hover timer and display effect leaked when portaled; both are now torn down too.

No API or behavior changes for mounted components — this only affects teardown. Verified against `sibujs@3.2.0`.

---

## [1.4.0] — 2026-05-29

### Added

- **Dev warning for a misplaced lone class string** — a lone string passed to a component (`Skeleton("h-6 w-48")`) still renders as a text child (unchanged behavior), but development builds now warn when that string looks like a CSS class list, hinting the `{ class: "…" }` form. This matches the core `tag()` behavior and prevents class names from silently rendering as visible text in styled wrappers. Prose strings (`Badge("New")`, `Empty("No results")`) never trigger the warning.

---

## [1.3.2] — 2026-04-19

### Changed — peer range widened to `sibujs ^3.0.0`

`peerDependencies.sibujs` bumped from `^2.0.0` to `^3.0.0` so the package installs cleanly alongside sibujs 3.x. sibujs-ui does not use `ErrorBoundary` (the only public API that changed in sibujs 3.0.0) — every component relies exclusively on `signal`, `derived`, `effect`, tag factories, and `cnReactive`, all of which are unchanged. No source changes, no behavior changes.

---

## [1.3.1] — 2026-04-18

### Changed — peer range widened to `sibujs ^2.0.0`

`peerDependencies.sibujs` relaxed from `>=2.2.0` to `^2.0.0`. The package only uses the stable public API (`signal`, `derived`, `effect`, tag factories, `cnReactive`) — none of which has changed since 2.0.0 — so the previous floor unnecessarily excluded consumers on sibujs 2.0.x and 2.1.x. No source changes, no behavior changes. Install compatibility gained, nothing lost.

---

## [1.3.0] — 2026-04-16

### Added — `TooltipContent.portal`

`TooltipContent` now accepts a `portal?: boolean` prop. When set, the content element is teleported to `document.body` on mount and switched from `position: absolute` (anchored to the tooltip parent) to `position: fixed` with coordinates recomputed from the trigger's `getBoundingClientRect()` every time the tooltip opens. Use this whenever the tooltip's nearest scrolling ancestor has `overflow: hidden` and would otherwise clip the content. Cleanup is wired through `registerDisposer` so the teleported node is removed when the owning tooltip is disposed.

### Fixed — Sidebar tooltip race in expanded mode

`SidebarMenuButton` previously tried to suppress the icon-mode tooltip when the sidebar was expanded by toggling `display` on the content element from a one-shot effect. `TooltipContent`'s own display effect re-asserted `display = ""` on every hover, so the suppression effect was overwritten and the tooltip became visible in expanded mode (and could also leak into the collapsed-without-hover state). The suppression has been replaced with an `open()` interceptor that wraps the tooltip context so the tooltip simply does not open while the sidebar is expanded or in mobile mode — no more inline-style tug-of-war with `TooltipContent`.

### Fixed — Sidebar tooltip clipped in icon-collapsed mode

`SidebarContent` carries `overflow: hidden` in `group-data-[collapsible=icon]` to prevent horizontal scrollbars in icon mode. That clipping also hid the menu-button tooltip, which renders to the right of the (≈48px-wide) icon column. `SidebarMenuButton` now passes `portal: true` to its `TooltipContent`, so the label escapes the sidebar's overflow box and renders correctly next to the icon.

---

## [1.1.0] — 2026-04-11

### Changed — shorthand-only authoring internally

Every component in `sibujs-ui` has been migrated to the positional shorthand form (`tag(children)`, `tag("className", children)`, `tag({ props }, children)`). The previous `{ class, nodes: [...] }` object form is gone from the package source — 132 call sites across 34 component files were rewritten in a single AST-driven pass so the internal style is uniform. This is purely an internal refactor: every public component API, prop name, className contract, and DOM output is unchanged, and no runtime behavior is affected.

Why the minor bump: while consumers see no API change, the shorthand is now the canonical authoring style across the SibuJS ecosystem (documented that way in the framework docs and reference site), and aligning the UI package with that canonical form is the kind of cross-cutting source change that deserves a visible version marker rather than a silent patch.

`normalizeArgs` continues to accept the legacy `{ nodes: ... }` prop form from user code, so existing consumer call sites keep working exactly as before — the change is in how the package's own components are *written*, not in what shapes they *accept*.

---

## [1.0.12] — 2026-04-11

### Fixed — reactive controlled props

Previously every stateful component inlined `signal(controlled ?? default)` to seed its internal state. When the caller passed a reactive getter (`() => T`), the function itself was stored as the signal value, so every read returned the function rather than the unwrapped value — `data-state`, `aria-*`, and change callbacks all broke silently. A new shared `bindControlled<T>()` helper handles all three shapes (`undefined` / literal / getter) in one place, and every stateful component has been migrated to use it:

- `Toggle.pressed` — now reactive.
- `Tooltip.open` — now accepts `boolean | (() => boolean)` (type signature widened + runtime fix).
- `HoverCard.open` — same fix as Tooltip.
- `Checkbox.checked`, `Switch.checked`, `Tabs.value`, `RadioGroup.value`, `Slider.value`, `Collapsible.open` — migrated off the inline pattern onto `bindControlled`.
- `Select.value`, `Dialog.open`, `AlertDialog.open`, `Accordion.value` — the inline fixes shipped earlier have been replaced with the shared helper for consistency.

### Fixed — unmount leaks

Many overlay/menu components attached `document`/`window` listeners, `ResizeObserver`s, and `setTimeout` callbacks inside `queueMicrotask` or `effect()` without cleanup paths for the unmount-while-open case. Every confirmed leak is now tied to `registerDisposer`:

- **Dialog / AlertDialog / Drawer / Sheet** — detaches `document` keydown listeners, clears pending close timers, and restores `document.body.style.overflow` if the overlay is disposed while still open.
- **Popover / DropdownMenu / ContextMenu / Menubar / Select / NavigationMenu / Calendar** — detaches `document` `mousedown`/`keydown` outside-click-and-escape listeners on dispose.
- **Combobox** — the outside-click listener was previously leaked on every `effect()` re-run because `effect()` does not honor return-value cleanups. The handler is now hoisted and attach/detach is driven by `isOpen()` state, with a final `registerDisposer` safety net.
- **Sidebar** — `window.matchMedia('change')` and `window keydown` (Ctrl/Cmd+B shortcut) listeners are now detached on dispose.
- **Accordion** — content `ResizeObserver`, close-fallback `setTimeout`, and the state `effect()` share a single disposer.
- **ScrollArea** — viewport `ResizeObserver` is disconnected on dispose.
- **Tooltip / HoverCard** — pending open/close `setTimeout`s and the content `effect()` are cleaned up on dispose.

### Fixed — miscellaneous

- **`Label.htmlFor` alias** — `Label` and `FieldLabel` now accept both `for` and `htmlFor` as the associated-element id. Previously only `for` was honored; `htmlFor` call sites silently dropped the prop.
- **`normalizeArgs` props-plus-children shorthand** — `Component({ ...props }, children)` (sibujs 1.3.0's canonical form) is now recognised alongside the positional `Component("className", children)` form. The two are disambiguated by the type of the first argument; when a props object is passed, the positional second argument wins over any `nodes` key already on the object.

### Added

- **`bindControlled<T>()` helper** — shared controlled-prop utility exported from `src/lib/controlled.ts`.
- **`aria-describedby` for Tooltip and HoverCard** — triggers expose a stable `aria-describedby` resolving to the content id so screen readers can associate the content with the focusable trigger.
- **Keyboard dismissal for Tooltip and HoverCard** — pressing `Escape` while the trigger is focused closes the overlay.
- **Touch support for Tooltip and HoverCard** — `pointerenter`/`pointerleave` replace the previous mouse-only wiring, so tap devices can surface both overlays.
- **FOUC prevention for Tooltip and HoverCard** — content elements seed `data-state="closed"` and `display: none` at creation, so closed-state CSS applies on the first paint.

### Security

- **Sidebar cookie hardening** — the sidebar persistence cookie now emits `SameSite=Lax` (CSRF hardening) and `Secure` when the page is served over HTTPS. The stored value is non-sensitive (just open/closed), but defense-in-depth.

### Dependencies

- **`sibujs` peer and dev dependency bumped to `^1.3.0`** — the new `bindControlled` helper and disposer-tied resource cleanup depend on `createId`, `registerDisposer`, and the `tag(props, children)` shorthand introduced in sibujs 1.3.0. Consumers must upgrade `sibujs` alongside `sibujs-ui` 1.0.12.

### Tests

- **New test infrastructure** — `vitest.config.ts` (jsdom environment) plus three test files:
  - `tests/smoke.test.ts` — 64 tests; every exported component constructs without throwing.
  - `tests/bindControlled.test.ts` — 5 unit tests for the helper.
  - `tests/regressions.test.ts` — 23 historical-regression tests covering Checkbox/Switch/Tabs/Toggle reactive controlled props, Label/FieldLabel `for`/`htmlFor` compat, Tooltip/HoverCard reactive `open` + `aria-describedby` + Escape + initial `data-state="closed"`, and Accordion/ScrollArea `ResizeObserver` cleanup on dispose (via a mocked observer).
- **92 tests total**, all passing under `jsdom`.

---

## [1.0.11] — 2026-04-04

### Fixed

- **Slider `value` prop is reactive** — The implementation now handles the `() => number[]` getter that the type signature already accepted. Passing a signal getter reactively syncs the slider values via `effect()`, aligning with the pattern used in Select.

---

## [1.0.10] — 2026-04-03

### Fixed

- **Dialog/AlertDialog `__dialog`/`__alertDialog` available during `onElement`** — The imperative API is now assigned inside an internal `onElement` callback before the user's fires, so `el.__dialog.open()` works immediately without `setTimeout` workarounds.
- **Dialog/AlertDialog `open` prop is reactive** — `open` now accepts `boolean | (() => boolean)`. Passing a signal getter reactively syncs the internal state via `effect()`, enabling controlled dialog state without imperative hacks.
- **Select `value` prop is reactive** — The implementation now handles the `() => string` getter that the type signature already accepted. Passing a signal getter reactively syncs the selected value via `effect()`.
- **DropdownMenuContent no longer clipped by ancestor `overflow`** — Content is now portaled to `document.body` with `position: fixed` and positioned via `getBoundingClientRect()`, avoiding all stacking context and overflow clipping issues. `DropdownMenuItem` and `DropdownMenuRadioItem` updated to resolve the root menu via `__dropdownRoot` when inside portaled content.

### Changed

- **Enforce LF line endings** — Added `.gitattributes` with `* text=auto eol=lf` to prevent CRLF formatting drift on Windows.

---

## [1.0.9] — 2026-04-03

### Fixed

- **`SelectValue` renders full node tree** — Previously, selecting a `SelectItem` with complex children (multiple spans, icons, nested markup) flattened everything to `.textContent`, losing structure and styling. `SelectValue` now clones the selected item's DOM subtree via `cloneNode(true)` and renders it in the trigger, preserving formatting. Falls back to plain text for simple items.

### Changed

- **`Input` accepts reactive `value`** — `InputProps.value` now accepts `string | (() => string)`. The runtime already handled reactive getters via `bindAttribute`; this fixes the TypeScript type to match.
- **`Textarea` accepts reactive `value`** — Same fix as Input: `TextareaProps.value` now accepts `string | (() => string)`.
- **`Badge` accepts reactive `variant`** — `BadgeProps.variant` now accepts `BadgeVariant | (() => BadgeVariant)`. When a getter is passed, the CVA class computation is wrapped in a reactive function so the badge re-styles when the variant changes. A new `BadgeVariant` type is exported.
- **Reactive controlled props across all stateful components** — The following props now accept `T | (() => T)` reactive getters in addition to plain values:
  - `Select.value` — `string | (() => string)`
  - `Tabs.value` — `string | (() => string)`
  - `RadioGroup.value` — `string | (() => string)`
  - `Accordion.value` — `string | string[] | (() => string | string[])`
  - `Slider.value` — `number[] | (() => number[])`
  - `Toggle.pressed` — `boolean | (() => boolean)`
  - `Switch.checked` — `boolean | (() => boolean)`
  - `Checkbox.checked` — `boolean | (() => boolean)`
  - `Collapsible.open` — `boolean | (() => boolean)`
