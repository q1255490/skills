# Proto2 renderer semantics

This reference records observed renderer behavior. It supplements type
declarations with behavior that a raw
`Proto2HotItem` value does not make obvious. These are analysis rules, not
permission to mutate runtime-only state.

## General render projection

The renderer selects a component by `hotAttr.type`; design and preview are not
identical. For visual analysis, include:

```json
{
  "render": {
    "mode": "design | preview | snapshot",
    "component": "renderer component name",
    "cssBounds": { "x": 0, "y": 0, "r": 0, "w": 0, "h": 0 },
    "visible": true,
    "opacity": 1,
    "pointerEvents": "auto | none",
    "unresolved": []
  }
}
```

The preview style uses CSS-facing bounds, not raw local `x/y/w/h`, and applies
`zIndex`, `opacity`, visibility, fill, border, radius, shadow, animation and
interaction cursor. `fixPosTo: top/bottom` becomes CSS `position: fixed` only
when the parent is a canvas; `sticky` uses additional sticky metadata. Hidden
items can be `display:none`, `visibility:hidden`, opacity `0`, or have
`pointer-events:none` depending on the render path. Report the raw field and
the effective render consequence separately.

When an element appears invisible, check the stored visibility gates before
assuming a geometry or layering problem: `isVisible: false` hides the element,
`opacity: 0` makes it fully transparent, and `fill.fillIsVisible: false` hides
its fill/background. The fill flag alone does not necessarily hide text,
borders, or other content rendered by the widget.

`wWrap` normally has `pointer-events:none`; when it owns runtime interactions,
the renderer creates a derived hit-area overlay using its CSS bounds. Shadow
items cannot be treated as independent DOM sources for this purpose.

Basket-rendered content follows the same rule: the visible shadow subtree is a
projection of the referenced source page/canvas. A renderer snapshot may show
the shadow item even when the source is outside the selected Map, but an edit
plan cannot safely persist a shadow-only change. Require the source closure or
return `unresolved: "missing-basket-source"`.

## Coordinate conversion invariant

Every renderer widget is positioned from its center coordinate. Given a desired
CSS left/top placement, the Proto2 item must store the center:

```text
hotAttr.x = left + hotAttr.w / 2
hotAttr.y = top + hotAttr.h / 2
```

For example, a 238px-wide consent label whose desired left edge is 72px must
use `x: 191`, not `x: 72`. A 18px checkbox whose desired left edge is 42px
must use `x: 51`. The renderer then computes `left = x - w/2` and
`top = y - h/2`; parent transforms and rotation are applied afterward.

For rotated items, validate the transformed AABB rather than comparing raw
`x/y` values. For auto-size wraps, use the derived local/CSS bounds described
below and never write those bounds back as raw child coordinates.

## Image and map URL behavior

Image, carousel and map renderers use a shared external-image resolver. The
effective URL is obtained from the referenced `rResExt.extData`. When the
HTMLZIP runtime flag is active, the renderer prefixes the path with `.`;
otherwise it uses the resource value as-is. Therefore a portable projection
must expose all of:

```json
{
  "rawExtData": "/public/upload/a.png",
  "resolvedUrl": "<deployment-specific URL>",
  "resolution": "direct | htmlzip-relative | origin-relative | unknown"
}
```

Do not claim that `new URL(extData, locationOrigin)` is always the renderer's
exact result. The host must provide the deployment mode/origin or mark the URL
as unresolved. Failed image loads render a placeholder/background, not a blank
transparent image. GIF sources are re-requested through the same image helper.
`imageRectWidth/Height/CenterX/CenterY/R` are applied as an inner image
transform; they are distinct from widget bounds. `imageClipType: circular`
adds a circular clip, while border radius and border visibility still apply to
the wrapper.

Carousel slide `asset` refs use the same resolver. `displayIndex` selects the
initial slide; preview mode can autoplay and persist the current index, and a
single slide is duplicated internally to satisfy the slider implementation.
`linkCids` attach interactions to an individual slide rather than to the whole
carousel.

## Code widget behavior

The code-widget renderer applies this order:

1. Determine the active `navOptions` item by recursively finding the first
   `active` item; a selected navigation CID overrides it.
2. For a normal code widget, read the active `rResExt/extCode.extData` and
   apply `navOption.patch` with diff-match-patch. If no nav HTML exists, try
   decompressing `injection`; a raw HTML injection is accepted only for legacy
   input. New or updated `wCode` items must keep HTML in `rResExt/extCode`
   files and use `injection` only for runtime patch data.
3. For an app-prototyping widget (`distCodeRefs` is non-empty), build runtime
   HTML from the code bundle and app metadata. The content type is inferred as
   React or Vue from ext-code metadata/path hints.
4. Inject preview styles and a navigation bridge. Normal preview uses iframe
   `srcdoc`; app-prototyping uses a Blob URL with the active route in its hash.

The LLM projection should therefore include `activeNavCid`, recursive nav
path, source HTML, patch, patched HTML, injection fallback, app-prototyping
kind, route path, and whether the final HTML is exact or only source-level.
Never describe `distCodeRefs` as HTML content by itself, and never treat
`srcCodeRefs` as rendered output. Do not execute scripts during analysis.

## Text and rich text

`TextViewV2` and `RichText` render the decoded text/rich-text data, not the
widget name. Empty DraftJS blocks can render no DOM at all. For rich text:

- `richTextV1.sizeType === 0` or a parent auto-size flag makes the text wrapper
  auto-size.
- Overflow is visible for auto-size, or when fixed-size text has
  `isClipText === false`; otherwise it is hidden.
- `horizontalAlign`, `verticalAlign`, `fontDirection`, padding, line height,
  letter spacing, decoration, inline links and list version affect the actual
  output. Renderer link styles may force underline even when the base text
  decoration is `none`.
- `wMindNode` temporarily overlays theme-derived text style during rendering;
  that derived style is not necessarily stored in the node's raw hotAttr.

For analysis return both raw text data and a normalized plain-text/HTML
summary, with `emptyRender: true` when the renderer would return no content.

## Webpage and graph

`wWebpage` behaves differently by mode. Design and snapshot render a browser-
like placeholder showing the URL. Preview only creates an iframe when the URL
matches the renderer's HTTPS validation; HTML entities such as `&amp;` are
decoded first. Non-HTTPS/invalid values remain placeholders, and WeChat's
embedded browser suppresses the iframe. The iframe starts hidden and is shown
after load. Static analysis must report the URL and eligibility; it must not
claim that remote content loaded successfully.

`wGraph.xmlData` is used directly as an `<img src>` by the current renderer.
When empty, a size-dependent placeholder is shown. Do not parse or rewrite it
as XML merely because the field is named `xmlData`.

## Canvas, wrap and geometry

The canvas renderer uses `isClipContent` for child clipping. `asOverlay` adds a
border overlay and changes container semantics; in design mode a clipped
rounded overlay may use a mask, while preview intentionally differs. Layout
grid, row layout and column layout are design-time visual aids and should be
reported separately from persisted child coordinates.

For `wWrap` auto-size, the renderer's local bound is recomputed from rendered
children, then CSS bounds may re-center the child coordinates. Use host-derived
`cssBounds` when available. Do not write CSS bounds into raw `x/y/w/h` in an
update plan.

## Option-data controls

The option-data renderer treats these states differently:

- `selected` is the legacy per-option runtime/design state.
- `expanded` is runtime expansion; `designExpanded` affects design rendering.
- Navigation menu version 2 uses `optionDataSelected` and
  `optionDataDesignUnExpanded`; older versions read values from each option's
  `selected`/`designExpanded` fields.
- Drop menu multiple selection uses `checked` as well as `selected`; in single
  selection the first selected option is used for echo text.
- Tabs, segmented controls, mobile tab bars, collapse, tree and navigation
  menu render nested option order and `linkCids`; preserve recursive children
  when changing one option.

## Table, chart and stateful widgets

- `wTable` with `!version === 3` uses the newer Jexcel renderer; older versions
  use the legacy table renderer. Cell content, merge cells, row/column sizes,
  borders and cell interactions are rendered from the table data, not merely
  from the widget rectangle.
- `wChart` renders chart-library defaults for missing optional config. Separate
  explicit values from library defaults and do not report defaults as stored
  Proto2 values.
- Switches, checkboxes, radios, video and audio have runtime state. Static
  `isChecked`, media source and autoplay/loop flags describe initial behavior,
  not necessarily the current preview state.
- `wButton` has a renderer-maintained minimum size computed from rendered rich
  text, padding, visible borders and optional icon/gap. When too small it grows;
  the center can move after rotation-aware coordinate conversion. If aspect is
  locked, width/height remain constrained by the existing aspect ratio.
- Slider and iOS/Android switch preview state can be backed by `refVars`. User
  interaction then updates the variable instead of directly persisting the
  visual position/checked field. In design mode, manually changing the field
  can clear that specific variable binding.
- Markdown rendering can change widget height from measured content. The
  renderer increases `h` and shifts `y` by half the height delta; editing is
  limited to 100,000 characters. Treat measured height as derived runtime
  state, not as Markdown content.

## Interaction rendering

The renderer filters invalid or disabled runtime interactions before creating
hit areas. A tap/click interaction changes cursor/pointer behavior; interactive
carousel slides and option nodes get their own hit regions. Interaction markers
are design overlays and are not part of the persisted widget style. Report:

```json
{
  "interaction": {
    "declared": true,
    "runtimeEligible": true,
    "hitRegion": "widget | slide | option | derived-wrap-overlay",
    "targets": ["..."],
    "reasonExcluded": null
  }
}
```

If runtime context is not supplied, keep `runtimeEligible` as `unknown`; do
not infer it solely from the presence of an interaction object.
