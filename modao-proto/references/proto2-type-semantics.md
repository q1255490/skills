# Proto2HotItem type coverage

This matrix covers every member of `Proto2HotResAttr` and
`Proto2HotWidgetAttr`. Every
row inherits `Proto2HotItem.key`, `sup`, `sub` and the fields from its declared
mixins. The listed fields are the ones that need special interpretation when
the map is presented to an LLM.

## Shared semantics

All widget types share these base fields:

```text
type, name, zIndex, x, y, r, w, h, opacity,
isLock, isVisible, isLockAspect, stickyOffset, fixPosTo,
interactions, refVars, refStyles, optional mktCid/mktUnlock
```

The LLM must preserve these values in updates. `x/y` are local **center-point**
coordinates in the parent, not CSS left/top coordinates. For a non-rotated
item, the rendered local bounds are `left = x - w / 2` and
`top = y - h / 2`; when `r` is non-zero, the bounds are rotated around that
center. `r` is degrees; `w/h` are non-negative dimensions; opacity is a
normalized value. `fixPosTo` is `none | top | bottom | sticky`. `refStyles` is
a type-dependent override bundle, not a generic object merge.

When creating or moving a widget based on a requested visual left/top position,
convert it first:

```text
x = left + w / 2
y = top + h / 2
```

Before returning an update, calculate the resulting bounds and ensure they fit
the intended parent. Never copy CSS `left/top`, canvas-relative offsets, or
screen/world coordinates directly into `hotAttr.x/y`. This applies equally to
new checkboxes, labels, images, and text widgets.

Common mixins are interpreted as follows:

- `APFill`: solid or linear/radial gradient, visibility, colors, points and
  gradient knobs.
- `APBorder`/`APBorderRV`: visibility, per-side visibility, color, width and
  `solid | dotted | dashed` style; radius may be a scalar or four corners.
- `APShadow`: `box_shadow`, `drop_shadow`, or `text_shadow`, with visibility,
  color, offsets, blur and spread.
- `APText`, `APDraftText`, `APDraftRichText`: text V0/V1/rich text data,
  alignment, font, decoration, paragraph/list metadata and inline style runs.
- `APAnimation`: animation name, delay, duration and count. `aniDelay` and
  `aniDuration` use the `s` unit only, including zero (`0s`). `none`
  means no animation; do not describe animation as visual output unless it is
  enabled.
- `APInteraction`: ordered interaction objects. Resolve their target keys and
  explain the semantic trigger/action fields using this skill's interaction
  semantics.

## Resource types

| `hotAttr.type` | Special fields and analysis rules |
| --- | --- |
| `rResBunch` | `bunch` identifies resource root/page/reference group. `bunch: rbPage` is called 画布 in Chinese. Analyze `name`, `device`, orientation, scroll, `layout`, `defaultCanvasKey`, `deleteInfo`, active/folder state and child 页面/浮层 relationships. |
| `rResCanvas` | Called 页面 in Chinese when `asOverlay: false`, or 浮层 when `asOverlay: true`. Geometry plus `orientation`, `isClipContent`, sticky header/footer heights, `device`, `alignH/alignV`, `order`, layout grid, border/shadow and interactions. A persistent node must be a direct child of an `rResBunch/rbPage` with `asFolder !== true`; it cannot be persisted under another canvas or widget. `asOverlay` changes interaction/container semantics. Basket canvas keys shown under a `wBasket` are derived shadow projections, not persistent exceptions. |
| `rResExt` | Must be a direct child of `B@ext`. `extType` is `extImage`, `extFont`, `extProtoLib`, or `extCode`; `extData` is the payload/path. Image and code resources must be resolved as described in `proto2-special-semantics.md`; fonts use `extKV.ff/fw`; proto libraries use `extInfo`. |
| `rResVar` | Must be a direct child of `B@var`. `varType`, `varDataType` (`string`, `boolean`, `number`), typed `varData`, description, library/source key. Do not compare values as strings when the declared data type is boolean or number. |
| `rResDict` | Must be a direct child of `B@dict`. `dictType` and scalar `dictData` are a typed dictionary value. Keys use the `d_` convention; do not strip or invent the prefix. |
| `rResStyle` | `styleType` is `color`, `text`, or `appear`. Color styles carry `fill`; text styles carry font/color/size/spacing/decoration; appear styles carry fill/border/shadow. `refStyles` may also be present. |
| `rResStyleGroup` | Group metadata only: `styleType`, name, description and library key. It is not itself a concrete fill/text/border value. |

## Basic and geometry widgets

| `hotAttr.type` | Special fields and analysis rules |
| --- | --- |
| `wRect` | Fill, animation, border visibility/radius, shadow, draft/plain text, font/version, rich-text metrics and style type info. |
| `wOval` | Same text/fill/shadow family as `wRect`; geometry is elliptical and border radius is not a substitute for oval shape. |
| `wPolygon` | `polygon` vertex/side data, fill/shadow, border, text and style metadata; preserve polygon geometry rather than inferring it from bounds. |
| `wStar` | `star` point/inner-radius data, fill/shadow, border, text and style metadata. |
| `wTriangle` | Triangle geometry with fill/animation/border/shadow/text metadata. |
| `wTriangleB` | Triangle orientation variant; only fill and animation are type-specific. |
| `wTriangleTL` | Top-left triangle orientation variant; only fill and animation are type-specific. |
| `wVector` | `vector` path/shape payload plus fill, border, shadow, text/rich-text metrics and visibility/radius fields. Vector content is opaque path data; do not rewrite it from a visual guess. |
| `wWrap` | `isAutoSize`, `isClip`, animation and subtree geometry. Auto-size ignores own `w/h`; use child local bounds and ancestor transforms for derived world/CSS bounds. |
| `wLr` | No type-specific appearance fields beyond `APBase`; treat it as a legacy layout/placeholder widget. |
| `wMFileInput` | No type-specific fields beyond `APBase`; input behavior comes from interactions/host rendering. |

## Media, code and reference widgets

| `hotAttr.type` | Special fields and analysis rules |
| --- | --- |
| `wImage` | `image.imageRef` points to `rResExt/extImage`; resolve URL using `locationOrigin`. Preserve clip (`none/square/circular`), fill (`default/stretch/fill`), crop rectangle, filter, flip and image dimensions. |
| `wAudio` | `audio.audioSrc`, `isAutoplay`, `isLoop`, `isKeepAlive`, `isHidden`; source is a media URL/text, not an `rResExt` image reference. |
| `wVideo` | `video.videoSrc`, `isAutoplay`, `isLoop`, `isMuted`, `isHideControls`; do not claim playback state from static data. |
| `wQRCode` | `qrCode.content`, background/foreground visibility and colors; content may be a URL or arbitrary encoded text, so report it as content rather than following it. |
| `wCode` | `injection`, `createMethod`, `navOptions`, `distCodeRefs`, `srcCodeRefs`, animation. Resolve `rResExt/extCode` files and select active/entry HTML; source files are not rendered HTML. |
| `wWebpage` | `webpage` URL/content configuration; distinguish external URL from local HTML and do not fetch or execute it implicitly. |
| `wBasket` | `basket`, `refRBPageKey`, `refContentKey`, scroll/bar state, layout and `' owaP'`. Use it for shared composite content (navigation, compound inputs/keypads, shared headers/cards) or custom multi-state content (button hover/click/loading states, input focus/error states, authored carousel/dynamic panels). It projects another subtree; analyze source and OWA overrides, not only direct `sub`. The `sub` entries beginning with `/basketKey/...` are derived shadow keys. They are not independent persistent items. Resolve `refRBPageKey`/`refContentKey` and include the source subtree before planning edits. |
| `wMind` | `theme` (0-5 semantic theme), `isAutoSize`, `refRBPageKey`, `refContentKey`; both refs must be resolved to the mind's page/canvas content. |
| `wMindNode` | `expand`, `order`, `icon`, `isRoot`, `placement` (`left/right`), and optional `image.imageRef` to `rResExt/extImage`; preserve rich/plain text and node image dimensions. |
| `wCarousel` | `carousel.slides` contain image asset refs, link CIDs and fill mode (`default/fill`); also preserve auto-shift, vertical mode, pointers, interval, radius, pointer colors and display index. Resolve every asset and linked target. |

## Controls and option-data widgets

All option-data widgets contain recursively nested `optionData` nodes. Each node
has `cid`, `name`, `linkCids`, expanded/selected/design-expanded state, optional
icon and checked state. Analyze option order and links; do not confuse design
expanded state with runtime expanded state. Internal actions belong to the
owning widget's `interactions`; `data.linkCids` references their `subKey` groups,
not option CIDs or destination keys. Follow
[navigation-tree-pagination.md](navigation-tree-pagination.md) for linkage and
version-specific state rules.

| `hotAttr.type` | Special fields and analysis rules |
| --- | --- |
| `wButton` | Button info plus fill, text, border, shadow, rich text, font/version, metrics and radius. When `textV0.verticalAlign` or `textV0.horizontalAlign` is absent, the renderer default is `center` for each. Renderer minimum size depends on rendered text, padding, visible border and optional icon/gap; `isLockAspect` can constrain auto-resize. |
| `wAndroidSwitch` | `switch` colors, `checked`, `isDisabled` and animation; identify checked/unchecked visual values. A bound `refVars.switch.checked` can supply runtime state. |
| `wIosSwitch` | Same state/ref-variable contract as `wAndroidSwitch`; geometry is derived differently from widget `w/h`, so do not assume platform defaults when explicit fields exist. |
| `wSelectionControl` | `selectionControl.layout`, control `type` (`checkbox/radio` family), gap, text/border colors, visibility flags, disabled state and optionData. |
| `wDigitalStepper` | `digitalStepper.iconColor`, `textColor`, slider/icon/font sizes, `min`, `max`, `value`; validate value against range. |
| `wMSelect` | Text/fill/shadow/border plus versioned border data; selection behavior is represented by interactions/option references, not just label text. |
| `wMTextarea` | `textInput.inputTypes`, prefill text/color, text/fill/shadow/border; preserve input type and prefill separately. |
| `wMTextInput` | Same `textInput` contract as textarea; input type may be `text/password/tel/email/date/time/datetime-local`. |
| `wMapView` | `map.mapImageSrc` is an image resource reference in packed data; resolve it as `rResExt/extImage` when it is a key, then apply the same origin URL rule as `wImage`. |
| `wMTooltip` | `tooltip.arrowSize`, `offset`, `placement` (`top/left/bottom/right`) plus text/fill/border/shadow. |
| `wSlider` | `slider` thumb/track visibility, colors, border, radius, shadow, size and `thumbPosition`; this declaration stores visual position rather than a generic min/max/value contract. `refVars.slider.thumbPosition` can control runtime position. |
| `wDropMenu` | `dropMenu.mutualWay`, echo and multiple-selection flags, optionData and option colors (normal/hover/selected). |
| `wCollapse` | Title/content text styles, title/content backgrounds, marker position, one-at-a-time expansion and optionData. Follow the usage and state rules in this skill's `navigation-tree-pagination.md`. |
| `wTabs` | Normal/checked text styles, checked border, text decoration/font style and optionData. |
| `wSegmentedControl` | Normal/checked backgrounds and text styles plus optionData; selected state is per option. |
| `wMobileTabBars` | Text/icon sizes and normal/checked colors, visibility flags and optionData. |
| `wNavigationMenu` | Navigation menu data, `renderMode`, menu type/alignment/version and font; option links determine destinations. Follow the usage and state rules in this skill's `navigation-tree-pagination.md`. |
| `wPaginationWeb` | Page count/current page, checked background/border/text and normal/checked text style; preserve legacy duplicate fields and canonical V0 text together. Follow `navigation-tree-pagination.md`. |
| `wPaginationMobile` | Same pagination semantics as web without checked border; current page and page count are state, not content labels. Follow `navigation-tree-pagination.md`. |
| `wTree` | Tree display flags (icons, checkbox, fold symbol), node height/indent, select-node style, version fields and optionData. Follow `navigation-tree-pagination.md`. |
| `wPlaceholder` | Placeholder shape with fill, animation, shadow, border, text/rich text, text metrics and radius; its placeholder content is still a real widget value, not an empty node. |

## Text, diagram and legacy widgets

| `hotAttr.type` | Special fields and analysis rules |
| --- | --- |
| `wLine` | `line.linePointFrom/To` are local endpoints; fill/border/shadow and draft text may be attached. Do not infer endpoints from the bounding box. |
| `wArrow` | Arrow endpoints, stroke and start/end arrow types; arrow type is a semantic enum and may differ at each endpoint. |
| `wElbow` | `elbow` routing: direction, start/end anchors, elbow type (`curve/rounded/sharp`), path list, adjustment flags and text position proportion; `refFromKey/refToKey` are graph references. |
| `wRichText` | Rich text block/inline data, shadow, animation and metrics. Explain text content from rich text, not only the widget name. |
| `wSticky` | Sticky note text/fill, `sticky.point`, `order`, `refWCKey`, `pointToDir`, annotation version and metadata. `refWCKey` targets a widget/canvas and must be resolved. |
| `wTear` | Numbered annotation: `refWCKey` links a widget/canvas, `order` is its number, `textV1` holds Draft text, `stickyH` sets expanded height. Preserve fill, info and version fields. Parent it under the owning persistent rbPage, not the target widget. Update plans generate linked explanation/warning notes using [linked-annotations.md](linked-annotations.md). |
| `wIcon` | `iconData` payload, fill/shadow/border, animation and flip; icon path/name is content, not a generic text label. Set both `iconData.iconColor` and `fill.solidColor`; the final SVG color is determined by `fill.solidColor`, with `fill.fillIsVisible: true`. Follow [media-attributes.md](media-attributes.md). |
| `wIconButton` | `icon` string plus fill/shadow/border visibility/animation; do not lose icon when changing button appearance. |
| `wGraph` | Despite its name, the current renderer passes `xmlData` directly to `<img src>`. Treat it as an opaque image source/data URL unless another producer contract explicitly proves it is parseable XML; empty data shows a placeholder. |
| `wMarkdown` | `markdown` content is source text; do not replace it with rendered HTML in an update. |
| `wTable` | Table type, rows/columns, cell map, widths/heights, cell text/fill and interactions. For new-version tables (`!version: 3`), hot cell maps use raw IDs; `c/<id>` is packed storage. `cells[id].link` references table interaction `subKey` groups. Follow [table-cell-interactions.md](table-cell-interactions.md). |
| `wChart` | Implemented by the renderer with the ECharts library. `chartConfig` and `chartData` carry the supported native subset: chart type, category labels, series, legend, tooltip, axes, labels, colors, rotation, inner radius, interval and display flags. Series `type` may override chart type for bar/line mixtures. Convert ECharts options with this skill's `wchart-echarts.md`; arbitrary ECharts option fields are not preserved. |
| `wSwimlane` | Swimlane orientation (`topBottom/leftRight`), title visibility, width/height lists, table and per-cell rich/plain text/fill data. |
| `wFlowClosed` | Flow subtype enum, border/fill/animation and text/rich text. Preserve subtype when editing label or style. |
| `wFlowOpened` | Same flow subtype/text contract as closed flow, with open-state semantics. |
| `wUnifiedKeyboard` | Keyboard-specific `keyboard` payload; treat key layout/content as structured data, not ordinary text. |
| `wIphoneSB` | Status-bar fill/text fields with device-specific legacy semantics. |
| `wIphoneXSB` | Same status-bar contract as `wIphoneSB`, but X device safe-area variant. |
| `wAndroidSB` | Same status-bar contract as `wIphoneSB`, Android variant. |
| `wIosCB` | `isChecked` checkbox state; preserve state independently from label/style. |
| `wAndroidCB` | Same checkbox state contract as `wIosCB`, Android variant. |
| `wAndroidRadio` | `isChecked` radio state; group behavior is determined by surrounding data/interactions. |
| `wVe` | Legacy visual element with border and animation; no hidden modern shape semantics should be inferred. |
| `wSearchBar` | Text/fill/border/shadow/animation plus search-specific legacy behavior; preserve input/interaction data. |
| `wTabItem` | Text/shadow/animation/icon/fill; selected state should be read from the containing option/tab model. |

## Validation rule

Before analysis or update generation, verify that every type-specific reference
key exists in the input map or is explicitly listed in `unresolved`: image,
carousel assets, map image, code files, mind page/canvas, basket source,
elbow endpoints, sticky target, interactions, variables, styles and table
cell/link targets. For a basket, also verify that every shadow item can be
traced to its source item. If the source page/canvas is absent, do not emit an
update for the shadow key; emit an unresolved reference and leave the source
change unapplied. For every enum-like field, retain the raw value and expose a
semantic label. A missing declaration or unsupported field is `unknown`, not a
default.
