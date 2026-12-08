# Semantic create type selection

When creating a node, select the narrowest current `Proto2HotItem` type that
matches its meaning and renderer behavior. `wRect` is a visual rectangle, not a
generic replacement for every UI control.

## Decision order

Apply this sequence before selecting a type:

1. **Identify behavior.** Determine the required action, state model,
   interaction targets, content structure and platform context.
2. **Check native semantic coverage.** Select a native type only when it can
   represent the required behavior without fabricating fields or losing
   important state.
3. **Check visual coverage.** Verify the native renderer can reproduce the
   source page's layout, typography, spacing, shape, color and all visible
   states. Semantic correctness alone is insufficient.
4. **Use the native type** only when both behavior and visual coverage pass.
   Configure every visible state rather than relying on unrelated defaults.
5. **Use `wBasket`** when the desired behavior is stateful/reusable but the
   native type cannot match the authored visual result. Model each custom state
   as a referenced canvas and switch it explicitly.
6. **Use `wRect`/`wRichText` composition** only for static decorative content
   with no independent control semantics or state behavior.
7. **Return a warning or clarification request** when neither a native type nor
   a valid Basket source can faithfully represent the request.

Do not optimize type selection for schema elegance at the expense of the
visible result. Preserve the source visual language unless the user explicitly
asks for a redesign.

## Required mappings

| Requested meaning | Preferred type | Notes |
| --- | --- | --- |
| Plain label, heading, price, description, link text | `wRichText` | Content goes in `textV1.blocks`/`textV1.entityMap`; typography/layout go in `richTextV1`, never content blocks. Preserve metrics and center-coordinate geometry. |
| Filled/card/background panel without independent behavior | `wRect` | Use for decoration or a container surface only. Do not use it to impersonate a button or input. |
| Primary action with button semantics | `wButton` | Use button info, text/rich-text, fill, border, radius and interaction data. If the exact button schema is unavailable, ask or mark the type-specific fields unresolved rather than silently downgrading to `wRect`. |
| Text entry, phone, password, search or email field | `wMTextInput` | Set `textInput.inputTypes` and prefill fields; do not represent an input as a rectangle plus placeholder text. |
| Multiline entry | `wMTextarea` | Preserve text-input and text mixins. |
| Checkbox | `wIosCB` or `wAndroidCB` | Use `isChecked`; platform choice must follow the requested target/device. |
| Radio control | `wAndroidRadio` | Preserve checked state and group behavior references. |
| Toggle switch | `wIosSwitch` or `wAndroidSwitch` | Preserve checked/disabled state and optional variable binding. |
| Select/dropdown | `wMSelect` or `wDropMenu` | Use the type matching native input versus option-data menu semantics. Preserve recursive `optionData`. |
| Image or product artwork | `wImage` | Require an `rResExt/extImage` reference in the input closure; never invent a URL/key. |
| Icon or logo path | `wIcon` | Preserve icon payload; use `wImage` only for bitmap/resource artwork. |
| Horizontal/vertical product or banner carousel | `wCarousel` | Use slide assets and link CIDs; do not flatten it into unrelated rectangles. |
| Group/card with independent children | `wWrap` | Use children under the wrap; choose auto-size deliberately and keep geometry in center coordinates. |
| Reusable composite content or a multi-state component | `wBasket` | Use only when the content is backed by an `rResBunch/rbPage` and one or more referenced `rResCanvas` states. See the scenarios below. |
| Page/screen (页面) | `rResCanvas` with `asOverlay: false` | For a multi-screen app, prefer sibling pages under one non-folder rbPage (画布); tile them and wire navigation/back paths. Do not default to a separate rbPage per screen. |
| Overlay (浮层) | `rResCanvas` with `asOverlay: true` | Store under its owning non-folder rbPage (画布); preserve overlay behavior and interaction targets. |
| Canvas (画布) / resource root | `rResBunch` | Only `bunch: rbPage` has the Chinese product name 画布; other resource groups retain their own role. Use only when the corresponding group is needed. |
| Video/audio/QR/map | `wVideo`, `wAudio`, `wQRCode`, `wMapView` | Preserve their declared source/content fields and special resource references. |
| Data visualization backed by ECharts concepts | `wChart` | Convert the supported ECharts option subset into native `chartData` and `chartConfig`; never store or invent an opaque ECharts option field. Read `wchart-echarts.md`. |
| Hierarchical site/app navigation | `wNavigationMenu` | Use for nested navigation with active/expanded state and optional icons. For a simple bottom tab bar prefer `wMobileTabBars` or a deliberately shared Basket. |
| Hierarchical data browser | `wTree` | Use for expandable data trees, optional checkboxes and selected-node styling; do not use it merely to imitate a navigation menu. |
| FAQ or collapsible content groups | `wCollapse` | Use title/content option pairs with controlled expansion; use `wBasket` when each state needs an arbitrary authored subtree. |
| Numbered desktop pagination | `wPaginationWeb` | Use for explicit page count/current page with selected border/background state. |
| Compact mobile pagination | `wPaginationMobile` | Use for compact page count/current page display without the Web selected-border model. |

## Anti-patterns

- Do not use legacy `wText` or `wRef` for new nodes.
- Do not create a `wRect` background and a decorative `wRichText` label when
  the requested object is an actionable button, input, checkbox, or switch.
- Do not create a page with child keys already in `sub`; create the page first
  with `sub: []`, then create children.
- Do not place sibling canvases at the same center as a shortcut. Compute their
  bounds and tile them.
- Do not choose a semantic type whose required resource/reference is missing;
  return a warning and leave that create operation out if it cannot be made
  valid.

## When to use `wBasket`

Use `wBasket` for composite content whose source subtree must be referenced as
a reusable or stateful unit.

### Reused content

Suitable examples include:

- navigation menus and bottom navigation reused across several pages;
- compound button/input groups reused in several places;
- keypad or keyboard input panels;
- repeated headers, toolbars, cards, dialogs or other multi-node components.

Prefer `basket: "bMuban"` when multiple Basket instances should keep a shared
source page. Updating the source then affects every instance, while OWA can
override supported attributes for one instance. The source belongs under the
master reference root and the Basket references it through `refRBPageKey` and
`refContentKey`.

Do not wrap an ordinary single button or single input in a Basket merely because
it appears once. Use `wButton` or `wMTextInput` directly unless the reusable
unit is genuinely composite or needs multiple visual states.

### State-switching content

Suitable examples include:

- button default, hover, pressed/clicked, loading and disabled visuals when the
  background, border, icon or text differs by state;
- input default, focused, filled, error and disabled states;
- carousel-like or rotating content whose states are authored as canvases;
- tabs, dynamic panels, step indicators and other components that switch among
  authored visual states.

Model each authored state as an `rResCanvas` under the same referenced
`rResBunch/rbPage`. Set `refContentKey` to the initial canvas and use a
`SetBasketCanvas` interaction (`interactionType: 3`) with `targetBasketKey` and
`targetResCanvasKey` to switch state. Use the transition fields only when the
requested behavior needs animation.

Prefer `basket: "bDanli"` when the component and its state are private to one
instance and should be copied independently. Prefer `bMuban` when several
instances share the same state definitions and instance-level OWA is needed.

A native semantic widget may already implement the required runtime behavior.
For example, use `wCarousel` for an ordinary image carousel and native
`wButton`/`wMTextInput` when their built-in state model is sufficient. Use a
Basket carousel/state machine only when each state is a custom authored
subtree that cannot be represented faithfully by the native type.

## Choosing between reasonable types

If multiple types are plausible, prefer the one whose renderer supplies the
requested behavior, accessibility/state model, and interaction semantics. A
visual-only mock may use `wRect` only when the user explicitly requests a
static decorative mock. For a production-like prototype, ask one clarification
question when choosing between materially different behavior types would
change the resulting data contract.

For every chosen native component, validate all visible states relevant to the
request: default, selected/active, hover/pressed where supported, expanded,
disabled, loading, checked and error. If any required state cannot match the
source visual design, reconsider the choice and prefer `wBasket` rather than
shipping an inconsistent native default.
