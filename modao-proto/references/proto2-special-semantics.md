# Proto2 special semantics

This reference defines the minimum normalized information needed for accurate
analysis. The LLM may explain and plan from this information, but it must not
invent a missing resource or reconstruct packed values by guesswork.

## Recommended input envelope

The raw `tree` remains authoritative. The host should additionally provide a
`derived` section when it can calculate deterministic values:

```json
{
  "locationOrigin": "https://example.test",
  "derived": {
    "<key>": {
      "ancestors": ["<sup>", "<root>"],
      "worldBounds": { "x": 0, "y": 0, "r": 0, "w": 100, "h": 40 },
      "resolved": { "...": "type-aware effective values" },
      "provenance": { "...": "source key and field" },
      "unresolved": []
    }
  }
}
```

If `derived` is absent, calculate only facts directly provable from the raw
hot attributes and mark runtime-dependent values as `partial` or `unknown`.

## `wImage` and `rResExt`

`wImage.hotAttr.image.imageRef` is a key referring to an `rResExt` item, not an
image URL. Resolve that key and require `extType: "extImage"`. The resource's
`extData` is the path/data value.

Expose both the original value and a normalized URL:

```json
{
  "imageRef": "ext0",
  "imageResource": { "key": "ext0", "extType": "extImage", "extData": "/public/upload/a.png" },
  "imageUrl": "https://example.test/public/upload/a.png"
}
```

Resolve with URL semantics equivalent to `new URL(extData, locationOrigin)`.
Do not concatenate strings manually. Absolute `http:`, `https:`, `data:`, and
`blob:` values remain unchanged. A missing `locationOrigin`, missing ref, or
non-image `rResExt` is unresolved and must be reported. Preserve image
presentation fields: `imageClipType`, `imageFillType`, `imageFilter`, crop
rectangle values, and `flip`.

The same reference rule applies to image-bearing `wMindNode` and other types
whose declaration says `imageRef` refers to `rResExt`.

## `wCode` and code resources

`wCode` does not contain the final application HTML in one field. Resolve its
`navOptions` against `rResExt` items with `extType: "extCode"`:

- `navOptions[].codeRef` identifies the code resource for a navigation option.
- An active navigation option takes precedence when selecting a page.
- Otherwise select the `dist` HTML entry whose path is the application entry,
  normally `index.html`; if there is no unique HTML entry, mark the content
  unresolved.

When creating or updating a `wCode`, store each generated application file as
a complete `rResExt` resource with `extType: "extCode"`. Add a navigation
option for the entry and set its `codeRef` to that resource key, for example
`{ "cid": "<unique-cid>", "codeRef": "<ext-code-key>", "name": "index", "active": true, "patch": "", "children": [] }`.
Do not generate, modify, or otherwise process `distCodeRefs` or `srcCodeRefs`
for this workflow. Keep `hotAttr.injection` for runtime injection/patch data only;
never put an HTML document or fragment in `injection`. If HTML is supplied
directly, create or update the corresponding `rResExt/extCode` item and wire
its key into the relevant navigation option's `codeRef`.

Return a normalized code view without replacing the raw item:

```json
{
  "codeRefs": { "dist": ["extHtml", "extJs"], "src": ["extSrc"] },
  "html": "<html>...</html>",
  "files": [
    { "key": "extHtml", "path": "dist/index.html", "contentType": "html", "content": "..." }
  ],
  "unresolved": []
}
```

Only treat `extData` as HTML when the resource content type/path supports it.
Do not claim that JavaScript/CSS has been executed. If HTML references files
whose contents are absent, report the file keys and use `partial` confidence.
For an update, preserve `distCodeRefs`, `srcCodeRefs`, `navOptions`, and
`injection` unless the instruction explicitly changes them.

## `wRichText` content and styling

Text content and style are separate sibling fields. Use this shape inside
`hotAttr` (fragment only; retain other complete widget attributes on creates):

```json
{
  "type": "wRichText",
  "textV1": {
    "blocks": {
      "block01": {
        "text": "附近好店",
        "type": "unstyled",
        "depth": 0,
        "inlineStyleRanges": [],
        "entityRanges": [],
        "data": {}
      }
    },
    "entityMap": {}
  },
  "richTextV1": {
    "fontFamily": "PingFangSC",
    "fontSize": 18,
    "textColor": "rgb(32, 32, 32)",
    "horizontalAlign": "left"
  }
}
```

Never emit `richTextV1.blocks` or `richTextV1.entityMap`. Before delivery inspect
text creates/updates for this mistake and put the content into `textV1` while
retaining all required existing fields. Updates replace each supplied top-level
field in full; preserve the other blocks, entities and style settings.

## `wWrap` geometry

`wWrap` is a render-sup/group node. Its geometry is not always its literal
`x/y/w/h`:

- If `isAutoSize` is `false`, use its own `x`, `y`, `r`, `w`, and `h`; if
  `isClip` is true, it clips overflow content.
- If `isAutoSize` is `true`, the renderer ignores the wrap's own `w/h` and
  computes a local bound from descendants. An empty auto-size wrap has zero
  width/height. The resulting bound can recenter around the children while
  preserving the wrap rotation.
- Child coordinates are local to the parent. World coordinates require the
  ancestor render-sup transforms, including rotation and auto-size offsets.
- For CSS-facing bounds, an auto-size parent can change the child's `x/y` when
  the local bound is recentered. Do not compare raw child coordinates to world
  coordinates.
- `derived.worldBounds`/`derived.cssBounds` are analysis-only projections. An
  update must use the raw Proto2 hot coordinates (`x/y/w/h/r`) unless the host
  explicitly supplies a deterministic inverse coordinate conversion. Never
  copy CSS-facing bounds into `Proto2HotItem.hotAttr` by intuition.

Prefer host-provided `derived.worldBounds` and `derived.cssBounds`. If they are
absent, describe raw local geometry and state that auto-size/world geometry is
not exact. Do not mutate an auto-size wrap's `w/h` merely to make a visual
summary look rectangular.

## Semantic enum values

Hot attributes normally contain semantic strings, but callers may provide
packed/legacy numeric values. Normalize them before LLM analysis and preserve
the raw value for updates. At minimum explain these fields:

| Field | Semantic values |
| --- | --- |
| `fixPosTo` | `none`, `top`, `bottom`, `sticky` |
| `fill.fill` | `solid`, `linearGradient`, `radialGradient` |
| `border.bdrStyle` | `solid`, `dotted`, `dashed` |
| `shadow.type` | `box_shadow`, `drop_shadow`, `text_shadow` |
| `animation.aniName` | `none`, `bounce`, `fadeIn`, `fadeOut`, `pulse`, `shake`, `spinning`, and the declared animation names |
| `image.imageClipType` | `none`, `square`, `circular` |
| `image.imageFillType` | `default`, `stretch`, `fill` |
| `rResExt.extType` | `extImage`, `extFont`, `extProtoLib`, `extCode` |
| `rResStyle.styleType` | `color`, `text`, `appear` |
| `interactionTrigger` | `tap`, mouse events, `timer`, `keydown`, `inputEvent`, `scroll`, and the declared trigger names |
| `createMethod` | `default`, `code-widget` |

For interactions, explain `interactionType`, trigger, target keys, transition,
conditions, variable references, disabled flags, and ordering. Resolve target
keys against the map and identify missing/deleted targets. Never interpret a
numeric enum without the corresponding declaration mapping.

Every interaction object must carry a non-empty, unique `key` within its
containing `interactions` array. This identity is separate from the widget key
and target keys. Preserve existing keys when editing an interaction and generate
a fresh collision-free key for each new interaction. An empty or duplicated
interaction key makes the replacement array unsafe and must be reported before
the plan is returned.

Interaction `iterationInterval`, `timerDuration`, `transitionDelay`,
`transitionDuration`, `setVisibleTransitionDuration`, and
`setHiddenTransitionDuration`, and widget animation `animation.aniDelay` and
`animation.aniDuration`, use the `s` unit only. Emit non-negative time strings
such as `0s`, `0.15s`, or `1.5s`; convert milliseconds to seconds and reject
`ms`, numbers, unitless strings (`"0"`, `"500"`), and empty strings. Even disabled
transitions use `0s`. Numeric TS fields such as `animationDuration` stay numeric.
Time string literals inside expressions also use `s`; dynamic expressions need
host validation of their result units. Apply the rule
to new and replacement interaction/animation objects. An unrelated update
does not rewrite legacy values. Fields inside `interaction.expression` are
expression source strings and retain their expression syntax.

The declared interaction type numbers have these meanings: `1` link to canvas,
`2` link to source canvas, `3` set basket canvas, `4` open external URL,
`5` scroll to widget, `6` set visibility, `7` open overlay, `8` close overlay,
`9` swap overlay, `10` trigger placeholder, `11` set variable value,
`12` conditional branches, `13` transform, `14` set animation,
`15` set input focus, `16` layer order, and `17` control media. Preserve the
raw interaction object in update operations.

### String literals in expressions

In interaction expressions, use double quotes around string literals, including
the empty string. This applies to `targetVarValue`, string literals in
`branches[].condition`, and expression-valued members of `interaction.expression`.
Use the actual loaded variable references, operators, numbers and booleans as
expression syntax; do not wrap an entire formula in quotes when it should be
evaluated. Single quotes are not the skill's string-literal format.

Expression fields themselves are JSON strings. Their outer JSON quotes do not
quote the string literal inside the expression. Escape the literal's quotes
when serializing the expression into JSON. These are hotAttr fragments only:

```json
{
  "interactions": [
    {
      "targetVarValue": "\"操作成功\"",
      "expression": {
        "iterationInterval": "\"0.15s\""
      }
    }
  ]
}
```

The first expression evaluates to the text 操作成功. The second evaluates to a
duration string, retaining the required unit. An empty-string assignment is
`"targetVarValue": "\"\""`; numeric and boolean assignments use expression
source such as `"targetVarValue": "42"` or `"targetVarValue": "true"`.
For comparisons, quote only the string operand, for example expression source
`<loaded-variable-key> == "已提交"`; replace the placeholder with the real
variable reference. Quotes or backslashes inside literal text must be escaped
at the expression layer and again by JSON serialization; serialize the finished
expression string rather than concatenating JSON by hand.

Direct literal-valued fields retain their declared format: a direct
`iterationInterval` is `"0.15s"` in JSON, while
`expression.iterationInterval` representing that string literal is `"\"0.15s\""`.
Do not add expression quotes to ordinary widget labels or raw string attributes.

### Canvas navigation targets

For `interactionType: 1` (link to canvas), both `targetRBPageKey` and
`targetResCanvasKey` must be non-empty strings. Same-page navigation still
requires the page key; never assume the host infers it from the canvas key.
Resolve `targetRBPageKey` to a loaded `rResBunch` with `bunch: "rbPage"` and
`asFolder !== true`. A concrete target must be an `rResCanvas` whose `sup`
equals that page key. Re-read missing targets before emitting the interaction.
The constructor's empty target defaults represent an unconfigured action.

`FIRST_CANVAS`, `PREV_CANVAS`, `NEXT_CANVAS`, and `LAST_CANVAS` are logical
canvas aliases, not node keys. Preserve their navigation semantics and still
provide the owning target page for type 1; do not resolve them as literal nodes.
Their runtime destination requires preview verification.

For `interactionType: 3` (set Basket canvas), use `targetBasketKey` and
`targetResCanvasKey`. This type has no `targetRBPageKey` requirement; do not
apply the type-1 page rule to Basket state changes.

## Style and interaction provenance

For every normalized field, include its source (`local`, `refStyles`, `rResStyle`,
`OWA`, `resource`, `derived`, or `unknown`) and source key where applicable.
Do not silently merge unrelated type-specific fields. A field unsupported by
the current type declaration is not a default value; it is invalid or unknown.
