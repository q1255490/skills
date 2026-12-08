# Design-system discovery and reuse

Use this reference for new screens, page families, substantial redesigns, and
any task that introduces repeated modules. The goal is an editable Proto2
design that fits the product's existing visual and interaction system, not a
collection of visually similar one-off nodes.

## Inspect before creating

Build a task-scoped inventory from the supplied tree and its reference closure:

| Need | Inspect first | Reuse mechanism |
| --- | --- | --- |
| Composite modules | Existing `wBasket` instances and their referenced `rResBunch/rbPage` source canvases | Reuse the source page through a new Basket instance when shared updates are intended |
| Native controls | Existing widgets of the required semantic type and state model | Preserve the native type; copy only when a complete create template is available |
| Colors, typography and effects | `rResStyle`, `refStyles`, sibling-page nodes and effective-style provenance | Reference an existing style when its semantic role matches; otherwise reuse the measured values consistently |
| Variables and state | `rResVar`, `refVars`, interaction targets and aliases | Reuse only when meaning and data type match; do not bind by visual similarity alone |
| Images and icons | Existing `rResExt/extImage`, `wIcon` data and normalized asset catalog | Reuse exact resources and glyphs; do not redraw or invent substitutes |
| Layout conventions | Representative sibling canvases for the same device/product | Reuse content width, margins, spacing rhythm, navigation placement and safe areas |

Do not conclude that a component, style, variable or asset is unavailable when
the input lacks the relevant resource closure. Report the unresolved root/key
and let the host collect it. Search by semantic role and visible behavior, not
only by node name.

## Evidence priority

When sources disagree, use this order:

1. explicit user instruction and supplied product requirements;
2. resolved reusable source (`wBasket`, native component, `rResStyle`,
   `rResVar`, exact image/icon resource);
3. a representative existing screen in the same product and device family;
4. supplied visual references and their measurable layout/style facts;
5. normalized common asset catalog;
6. clearly labeled design inference.

Higher-priority evidence controls semantics. A screenshot may establish visual
intent but cannot prove an interaction target, variable binding, component
source or hidden state. Raw local colors and coordinates are lower-level facts;
do not let one incidental value override an established semantic style.

## Componentization decision

Componentization is part of the initial plan when the result genuinely repeats
or shares behavior. Use this decision sequence:

1. If an existing native widget represents the behavior and required visual
   states, use that native type.
2. If a resolved shared Basket already represents the module, create another
   instance referencing the same source when shared updates are desired.
3. If a composite module repeats within this task or is explicitly intended as
   a reusable product component, create its source once and place Basket
   instances. Match the product's existing `bMuban`/`bDanli` convention; use
   `bMuban` for shared-source instances and `bDanli` for privately copied state.
4. If repeated items differ only in content and the available OWA contract can
   express those differences, override the instance fields. If the override
   contract is missing or lossy, do not pretend the instances are safely
   parameterized; use independent native nodes or report the limitation.
5. Keep one-off static surfaces as ordinary nodes. Do not introduce a Basket
   for a single decorative rectangle, label or divider.

For a newly authored Basket source, create in dependency order: source
`rResBunch/rbPage`, state `rResCanvas` items, each state's descendants, then
the `wBasket` instances. Every create still has `sub: []`; the host derives
links. Keep the source canvases in their resource page and never persist shadow
projection keys.

## Token and style policy

- Prefer a resolved semantic `rResStyle`/`rResVar` over duplicating hardcoded
  values when the existing resource is truly intended for that role.
- Do not create a new global token merely because the same number or color
  appears twice. A token needs stable product meaning such as primary action,
  body text, surface, spacing step or elevation.
- When no reusable resource exists, derive a small role-based token set in
  planning notes and apply it consistently. The response contract still emits
  ordinary Proto2 operations, not an undeclared token payload.
- Preserve existing references on updates unless the request intentionally
  changes ownership. A local appearance patch can be ineffective or unstable
  when an active referenced style continues to supply that field; resolve
  effective-style precedence before editing.

## Fidelity and editability

Use exact images and icon paths when supplied. A semantically named but visibly
different icon is not an exact match. Do not reconstruct icons with rotated
lines, text glyphs or primitive shapes when a matching `wIcon` or image resource
is available.

Prefer semantic/editable Proto2 nodes over a rasterized screenshot. A visual
reference is an acceptance target, not a replacement for structure. Rasterize
only when the user accepts that tradeoff or the required visual cannot be
represented by supported nodes; report the lost editability and behavior.

## Reuse report

Before emitting a substantial create plan, planning notes should be able to
answer:

- which existing components, styles, variables and assets were reused;
- which reusable modules were created and why;
- which parts remain one-off and why;
- which design values are inferred rather than sourced;
- which unresolved references prevent safe reuse.

Do not add this report as an extra top-level field in the update JSON. Use it to
drive operations and surface material gaps through `warnings`.
