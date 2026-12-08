# Product and visual design workflow

Use for page creation, page families, and substantial optimization. Scale it
down for a single field change. Keep planning notes separate from operations.

1. **Understand the task and evidence.** Identify audience, device/viewport,
   entry point, primary action, destination and success state. Distinguish user
   requirements, resolved Proto2 facts, visual-reference facts and design
   inference. Derive reasonable prototype assumptions from supplied context;
   ask only about material missing choices.
2. **Map flows and states.** Specify required normal/empty/loading/error states,
   actions and destinations. Separate prototype simulation from real business
   integration. An available checkbox does not by itself gate login or checkout.
   For a multi-screen app, prefer one non-folder rbPage containing multiple
   sibling canvases. Choose the entry canvas, set `defaultCanvasKey`, and link
   screen navigation/detail/back actions with the shared page key and each
   destination canvas key. Create extra page roots only for an explicit or
   structural need, including independent modules and Basket sources.
3. **Discover the existing design system.** Follow
   [design-system-reuse.md](design-system-reuse.md). Inventory matching native
   widgets, Basket sources, styles, variables, images, icons and representative
   sibling pages from the task's resolved reference closure. Do not start from
   hardcoded values when a semantic reusable source is available.
4. **Extract design tokens.** Record background/surface/text/accent/button
   colors, typography, spacing, radii and shadows from effective styles and
   visual references. Preserve semantic roles, not every incidental value or
   the source page's composition. Inspect inline text styles and image-based
   decoration; record provenance and unresolved values.
5. **Plan components and assets.** Reuse existing matching instances/templates
   before constructing new nodes. Componentize repeated composite modules on
   the first pass when shared behavior is intended. Choose native types for
   supported behavior; use `wBasket` for needed reuse or authored state
   transitions, not automatically for every visual mismatch. Select
   banner/product/avatar/icon assets by role. A baby lifestyle photo may suit a
   banner, not a paper-tissue SKU thumbnail.
6. **Lay out sections.** Define content width, padding, gap, row/column structure,
   text lengths, safe areas and scrolling before computing center coordinates.
   Separate canvas placement from child-local placement. Build containers before
   children. Measure text via host rendering when available.
7. **Emit operations by dependency-complete milestone.** Use the update
   contract, complete verified create templates, numeric color conversion and
   relation-based layers. Organize the canonical order as reusable resources,
   page skeleton, one section/module at a time, interactions, then cleanup.
   Do not clone an unrelated type and assume all required fields transfer.
8. **Accept through the host.** Follow
   [browser-acceptance.md](browser-acceptance.md). Validate structure after each
   milestone and rendered output after each major section. Inspect one
   representative component/section/page before propagating the same recipe to
   repeated instances or an entire page family.

## Contextual interaction planning

For new or optimized controls, infer the intended action from visible copy,
neighboring controls, existing interactions and the requested user flow. Add
supported prototype behavior when the intent and destination/state are clear;
do not leave actionable-looking controls inert merely because the user did not
enumerate every click. Preserve established behavior and limit changes to the
task's scope.

| Context | Suitable behavior |
| --- | --- |
| Navigation, back, product/detail entry | Link to an existing or planned page/canvas with a valid return path; set the current navigation state |
| Tabs, filters, expandable sections | Switch the corresponding content/state or expand/collapse the section, with a visible selected state |
| Dialog or drawer trigger | Open the matching overlay and provide close/cancel paths |
| Checkbox, switch, stepper, input | Use the native control's own state handling; add only the needed surrounding state/validation behavior |
| Carousel or button with hover/pressed states | Use supported widget behavior or an authored multi-state Basket with coherent transitions |
| Form submission or destructive action | Add relevant validation and prototype feedback/confirmation when supported; distinguish simulated success from a real service action |

Use declared interaction types, triggers, ordering and complete attribute
schemas from the type/renderer references. Create destinations or reusable
states before adding their consumers. Verify target existence, page/canvas
ownership, Basket shadow resolution, mutually exclusive states, and close/back
paths. Preserve unrelated existing interactions when replacing an array.
Each interaction must have a non-empty unique identity key; retain existing
keys during edits and generate a new collision-free key for new behavior.

Never invent a destination key, URL, variable or backend integration. Request
unloaded dependencies through the JSON read protocol. If the intended behavior
is ambiguous or unsupported, explain the unresolved action using its visible
label and omit the unsafe interaction. Validate behavior in preview when
available; a populated interaction array alone does not prove it works.

## Reusable module recipes

Recipes describe information and behavior, not universal pixel templates.
Configure their Proto2 defaults and visual states fully.

| Module | Required relationships |
| --- | --- |
| Product card | Appropriate artwork, name, variant/metadata, sample or real price, relevant CTA; artwork above surface and clear of labels |
| Cart row | Selection, product/variant, quantity, unit price and subtotal; consistent totals for selected items |
| Order card | Status, product, quantity, amount and status-appropriate action; unpaid orders use amount due, not paid/shipped claims |
| Account row | Label, optional icon/helper text and meaningful action; profile identity must not be invented as real user data |
| Navigation | Current-page state, stable destinations, consistent icon family and accessible text; shared source only when intended |
| Search | Editable input and optional icon; no duplicate floating placeholder over the actual input |

For sample commerce data, keep the same SKU name, image role, unit price and
quantity across pages. Derive totals arithmetically, including stated shipping
and discounts. Mark invented data as sample in warnings. Do not claim inventory,
payment, shipping or authentication integration without evidence.

## Regression acceptance cases

Use the actual host flow for representative scenarios: a tiled page with
local children; product artwork above its card; an RGBA warm button in all text
representations; a populated and empty cart; an unpaid order; a Basket with
multiple states; a partial resource closure; and a mid-plan execution failure.
Require both expected passes and intentionally invalid inputs to be detected.
Report which cases actually ran; do not treat this list as test evidence.
