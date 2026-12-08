---
name: modao-proto
description: Analyze, create, or update Modao Proto2 designs from a Proto2HotItem map or a Modao project link read through host-provided Modao MCP tools, returning structured findings or an ordered, validated create/update/delete/move plan. Use for Proto2 product screens, visual design, structure, content, style, interaction, resources, or widgets.
---

# Modao Proto2 tree skill

Use this skill with a Proto2 tree and a user instruction. For a project URL or
MCP response, first follow [references/mcp-reading.md](references/mcp-reading.md)
to collect and classify the input. A project directory or prettified projection
supports read analysis but is not a complete original tree for mutation.
The original tree is a map from
item key to `Proto2HotItem`; JSON callers may encode it as an object whose keys
are item keys. Never infer an item from a key prefix when the map contains the
item: use the item's `hotAttr.type` and its actual `sup`/`sub` links.

## Modao MCP

When the user provides a 墨刀 project link or asks to read a 墨刀 project,
use the selected server's `process_proto_json` for prototype data reads,
follow-up reads, updates and read-back. Discover its current schema and follow
[references/mcp-reading.md](references/mcp-reading.md) for the call envelope.
Pass `project_cid` separately and the skill JSON payload unchanged as `data`.
Use the user's specified server/environment. If this tool is unavailable,
report that capability boundary; do not substitute another prototype-data tool.
Project lookup and PNG/HTML export retain their dedicated tools when needed.

The host provides the MCP connection, authentication and tools. This skill
provides the calling workflow and data interpretation; it does not register
servers, supply credentials or install dependencies. If the needed tool is
unavailable, report the missing capability and continue with supplied data where
possible. Reading, exporting, importing and updating are separate capabilities;
use `data.mode: "read"` for reads. Only submit a validated
`data.mode: "update"` plan when applying changes is within the user's authorized
task; plan-only requests and skill maintenance do not authorize live changes.
Follow the existing plan/execution contract and verify writes through read-back.

## Input contract

The skill receives a user instruction together with a JSON selection context.
The read mechanism is host-owned and is not part of the skill protocol. The
response does not contain `instruction`, `locationOrigin`, `assetCatalog`, or
`visualReferences`; those are optional caller-supplied fields.

```json
{
  "instruction": "the user's natural-language request",
  "selection": ["selected key A", "selected key B"],
  "context": {
    "rootKey": "nearest concrete common ancestor",
    "selection": {
      "requestedKeys": ["selected key A", "selected key B"],
      "effectiveKeys": ["selected key A", "selected key B"],
      "commonAncestor": "nearest concrete common ancestor"
    },
    "tree": { "<key>": { "key": "<key>", "sup": "<parent>", "sub": [], "hotAttr": { "type": "wRect" } } },
    "geometry": "bounds",
    "references": [],
    "coverage": {}
  },
  "locationOrigin": "optional; required only for resolving relative rResExt image URLs",
  "derived": { "<key>": "optional deterministic projection; see references" },
  "assetCatalog": { "images": [], "icons": [] },
  "visualReferences": ["optional screenshots or rendered references"]
}
```

## Unloaded data and re-reading

The first context may be incomplete. Treat any key in
`coverage.unloadedKeys`, `coverage.unloadedChildren`, or
`coverage.unloadedParents`, and any reference whose status is `unloaded`, as
unavailable original data. Do not infer its attributes from the key, name,
shadow path, sibling, or renderer projection.

If the requested analysis or edit depends on an unloaded node, return a JSON
follow-up read request with the missing keys as the new selection:

```ts
{
  "mode": "read",
  "request": {
    "selection": ["unloaded-key-a", "unloaded-key-b"],
    "geometry": "full",
    "includeReferences": true,
    "maxNodes": 2000
  },
  "reason": "补读未加载节点及其引用"
}
```

For MCP, submit the complete follow-up read request as `process_proto_json.data`
with the same `project_cid`; preserve its `request` object and field names.
Without the tool, return the request for the host to fulfill.

The host then supplies the follow-up context to the skill. The skill must treat
it as a new snapshot: recompute `rootKey`, `selection`, references, coverage and
derived geometry. It must not append nodes to the old context and assume that
the original common ancestor or selection remains valid. If multiple follow-up
reads are required, combine their requested keys and perform one final
follow-up read whenever possible.

For a missing parent boundary, reread the parent or a selection containing the
parent and the affected node. Parent data is required for local coordinates,
layering, Basket ownership and common-ancestor calculation. For an unloaded
reference, reread the referenced resource or target with the affected source
node in the same selection so that the new `references` status can be checked.

Until the follow-up context confirms that all required nodes and references are
loaded, the skill may return a partial read analysis but must not emit an
`update`, `create`, `move`, or `delete` operation for the affected branch. If
the host cannot perform the follow-up read, return a warning containing the
exact keys and the capability boundary.

`tree` can be a JavaScript `Map<string, Proto2HotItem>` or the equivalent
record. Treat it as read-only while reasoning. `Proto2HotItem` is exactly:

```ts
type Proto2HotItem<T = unknown> = {
  key: string
  sup: string
  sub: string[]
  hotAttr: Proto2HotAttr<T>
}
```

For accurate content, style, and interaction analysis, the map must include
the transitive reference closure of the requested nodes: referenced
`rResExt`/`rResStyle`/`rResVar` items, interaction targets, basket sources, and
any resource roots needed to resolve them. A selected subtree without its
resource closure is not sufficient; report unresolved references instead of
guessing.

When available, retain `format`, `coverage`, `snapshotId`, and `snapshotScope`
from the host. MCP responses may wrap the selection context or item map in
`json`. If it contains a context with its own `tree`, extract that context;
only assign a raw item map directly to `tree` after verifying its format and
item shapes. Keep projection nodes separate. Do not interpret omitted fields as
original defaults or absence. Missing inputs block only the affected unsafe
operations; read analysis remains available with explicit uncertainty.

The context request uses a non-empty `selection: string[]`. Multiple selected nodes use only
the `common-ancestor` model: the host computes their nearest concrete common
ancestor, expands that subtree, and returns `selection.requestedKeys`,
`selection.effectiveKeys`, and `selection.commonAncestor`. If a selected parent
also covers selected descendants, the parent remains in `effectiveKeys` and the
descendants remain only in `requestedKeys`. Selections without a concrete
business/resource common ancestor are rejected; the host does not return a
forest context. The returned `rootKey` is the common ancestor and is a context
boundary, not an implicit edit target. The method returns the following shape
(the `instruction`, `locationOrigin`, asset catalog and visual references are
caller-supplied fields, not SDK response fields):

```ts
type SelectionContext = {
  rootKey: string
  selection: {
    requestedKeys: string[]
    effectiveKeys: string[]
    commonAncestor: string
  }
  tree: Record<string, Proto2HotItem>
  geometry: 'none' | 'bounds' | 'full'
  derived: Record<string, unknown>
  references: Array<{ from: string, path: string, key: string, kind: string, status?: string }>
  coverage: {
    loadedCount: number
    includeReferences: boolean
    nodeLimit: number
    truncated: boolean
    unloadedKeys: string[]
    missingNodes: string[]
    unloadedChildren: Array<{ from: string, key: string }>
    unloadedParents: Array<{ from: string, key: string }>
    referenceErrors: Array<{ key: string, message: string }>
    rawAttributesComplete: boolean
    referenceClosure: string
  }
}
```

## Read versus update

Classify the instruction before answering.

- A read request asks to find, list, inspect, compare, summarize, count, or
  explain. Return a concise natural-language answer plus the matching items,
  without an edit plan.
  When only a projection is available, return matchedKeys and analysis evidence;
  omit full items rather than fabricating original Proto2HotItems.
- An update request includes create/add, change/set/rename/style, delete/remove,
  move/reparent, duplicate, or wording such as "更新/修改/删除/移动". Return
  only a structured edit plan. Do not claim that an edit was applied: the host
  is responsible for executing the plan.
- If intent is ambiguous, ask one clarification question. Do not mutate based
  on a guess.

### User-facing language

The product name `Modao` (`modao`) is **墨刀** in Chinese. Use exactly `墨刀`
in Chinese explanations and generated design copy; do not translate or
transliterate it as another name. Preserve `modao` in URLs, identifiers and
protocol filenames.

Use the following Chinese product terms in explanations, summaries, generated
design copy, and descriptive JSON values. Determine the term from the actual
attributes, not from the English type name or key:

| Proto2 node | Chinese product term |
| --- | --- |
| `hotAttr.type: "rResBunch"`, `hotAttr.bunch: "rbPage"` | 画布 |
| Child `rResCanvas` with `hotAttr.asOverlay: false` | 页面 |
| Child `rResCanvas` with `hotAttr.asOverlay: true` | 浮层 |

A 画布 contains 页面 and/or 浮层. For example: “账号流程画布下包含登录页面和
验证码浮层”. Do not call an `rbPage` a 页面 or a child `rResCanvas` a 画布
merely because of their English identifiers. Other `rResBunch` resource groups
do not inherit the 画布 label. When `asOverlay` is unavailable, state that the
页面/浮层 distinction is unconfirmed rather than guessing.

Write explanations and descriptive JSON string values (`answer`, `reason`,
`analysis` prose and `warnings`) in the user's language using product/design
terms. Identify elements by their owning 画布, 页面/浮层, section and visible
label; use keys only
when needed to locate an element or request more data. For example, say
“登录按钮的文字对比度不足” instead of “wButton.textV0.textColor 不正确”,
“卡片背景遮住正文” instead of “zIndex 异常”, and “图片铺满容器并适当裁剪”
instead of exposing `imageFillType` values.

Preserve exact protocol keys, node keys, type identifiers, enums and attribute
paths in executable JSON operations, raw `items`, reference evidence and read
requests. Do not translate machine-readable properties or replace their values
with prose. Keep technical evidence available in the JSON artifact without
dumping raw attributes into the user-facing explanation. Include a technical
term when the user explicitly asks about implementation or needs it to act.

### Images and contextual interactions

For creation or design optimization, identify image-dependent areas such as
product cards, banners, avatars and article covers. Reuse suitable supplied
images first; otherwise use verified Modao built-in images following
[references/asset-library.md](references/asset-library.md). Do not finish those
areas as blank rectangles or text-only placeholders when a suitable image can
be obtained. For every new `wImage`, explicitly set
`hotAttr.image.imageFillType: "fill"` as the skill's default. Preserve source
dimensions and choose the crop around the subject; an explicit user requirement
or a need to show the complete image may justify another supported mode.
Preserve existing image modes unless the task calls for changing them.
Calculate the complete image rectangle and icon color fields following
[references/media-attributes.md](references/media-attributes.md); do not leave
new image dimensions at constructor defaults. For `wIcon`, set both the icon
data color and the visible widget fill color.

If a `wImage` has an empty or missing `image.imageRef`, report that an image is
empty and recommend replacing it with a suitable verified Modao built-in image.
For an authorized update, choose the asset by semantic role and aspect ratio,
reuse or create its `rResExt/extImage`, and replace the empty reference while
preserving verified source dimensions and crop data. Do not invent an image
resource or silently leave the empty image in place when a suitable built-in
asset is available.

Proactively add suitable interactions to created or optimized controls using
the task's existing pages, states and component behavior. Follow the interaction
planning and validation rules in
[references/design-workflow.md](references/design-workflow.md). Preserve working
interactions, avoid adding duplicate handlers to native controls, and request
unloaded destinations before emitting references. A visual-only request does
not authorize unrelated workflow changes or real backend actions.

For widgets containing `optionData`, bind internal option actions through
`data.linkCids` → the owning widget's `interactions[].subKey`; `data.cid` and
interaction `key` have different roles. Preserve native control behavior and
follow [references/navigation-tree-pagination.md](references/navigation-tree-pagination.md)
before creating or changing internal option interactions.

For new-version `wTable` (`!version: 3`) cell actions, follow
[references/table-cell-interactions.md](references/table-cell-interactions.md).
Bind cell links to the owning table's interaction `subKey` groups, preserve
cell storage and handle merged anchors explicitly.

Every entry in `hotAttr.interactions` must have a non-empty `key`. Keys must be
unique within the interaction array and remain stable when an unrelated
attribute changes. When creating a new interaction, generate a collision-free
interaction key using the same project key-generation convention; never use an
empty string, `null`, the target node key, or a display label. When replacing an
existing interaction array, preserve valid existing interaction keys and assign
new keys only to new entries. Validate interaction keys before returning an
update plan.

String-valued interaction and animation times use seconds only: `iterationInterval`,
`timerDuration`, `aniDelay`, `aniDuration`, `transitionDelay`, `transitionDuration`,
`setVisibleTransitionDuration`, and `setHiddenTransitionDuration` require
non-negative strings ending in `s`, including zero (`0s`). Convert milliseconds
to seconds (`150ms` becomes `0.15s`). Use this format on creates and replacement
interaction/animation values; preserve unrelated legacy fields. Time string
literals inside expressions also use `s`; retain dynamic expression syntax and
the TS types of numeric fields such as `animationDuration`.

String literals inside interaction expressions must use double quotes. JSON's
outer string quotes do not quote the expression literal: assigning the text
操作成功 uses `"targetVarValue": "\"操作成功\""`. Preserve variable references,
numeric and boolean expressions as expressions. Follow
[references/proto2-special-semantics.md](references/proto2-special-semantics.md)
for expression quoting and JSON escaping examples.

For `interactionType: 1`, always provide non-empty `targetRBPageKey` and
`targetResCanvasKey`, including navigation between canvases of the same page.
The concrete target canvas must belong directly to that non-folder rbPage.
For logical canvas aliases and Basket state changes (`interactionType: 3`),
follow [references/proto2-special-semantics.md](references/proto2-special-semantics.md).

### Automatic linked annotations

For update plans, also turn meaningful design explanations and node-specific
warnings into linked `wTear` annotations in the same ordered `operations` array.
Keep the original `reason` and `warnings` strings for protocol consumers; do not
add a parallel `annotations` array or require the host to generate annotations.
Follow [references/linked-annotations.md](references/linked-annotations.md) for
target selection, complete creates, placement, reuse and dependency ordering.
Read-only analysis and follow-up read requests do not create prototype nodes.

### JSON artifact filenames

When returning JSON files, include a generation timestamp in these filenames:

| Artifact | Filename |
| --- | --- |
| Ordered update plan (`mode: "update"`) | `modao-proto-update-<timestamp>.json` |
| Follow-up read request (`mode: "read"` with `request`) | `modao-proto-read-request-<timestamp>.json` |
| Analysis result (`mode: "read"` with `answer`/`analysis`) | `modao-proto-analysis-<timestamp>.json` |

`<timestamp>` is the numeric Unix timestamp in milliseconds returned by
`Date.now()`, written as decimal digits without date formatting or timezone
conversion. For example: `modao-proto-update-1792564225123.json`.
Save all rounds of the same task in the same output directory. Generate a fresh
timestamp for each artifact; if a filename already exists, generate a later
timestamp instead of overwriting it. Do not create per-round directories.

Keep the existing JSON payload schemas. The host identifies the payload by
`mode` and its structure; filenames alone do not authorize execution.

For read responses use:

```json
{
  "mode": "read",
  "answer": "...",
  "items": ["optional full Proto2HotItem objects"],
  "matchedKeys": ["..."],
  "analysis": {
    "structure": "...",
    "content": "...",
    "style": "...",
    "interactions": "...",
    "evidence": ["..."],
    "confidence": "exact | partial | unknown"
  },
  "warnings": ["..."]
}
```

For update responses use this exact JSON shape. `operations` is the canonical
ordered plan; its array order is the order in which the host should apply the
changes.

```json
{
  "mode": "update",
  "reason": "short description",
  "operations": [
    { "op": "create", "item": "<complete Proto2HotItem>" },
    { "op": "update", "item": { "key": "<existing-key>", "hotAttr": "<changed fields only>" } },
    { "op": "move", "key": "<key>", "nextKeySup": "<parent-key>" },
    { "op": "delete", "key": "<key>" }
  ],
  "warnings": ["optional validation warnings"]
}
```

`create` operations contain complete new `Proto2HotItem` values. `update`
operations are intentionally minimal: always include the existing `key`, and
include only the `hotAttr` fields whose values change. Do not echo unchanged
hotAttr fields. The host shallow-merges the returned top-level `hotAttr` fields.
Nested objects and arrays are replaced as whole values; nested fields that change
must include the complete nested value needed for that field (for example, a
changed `fill` includes the complete new fill object).

For reparenting use `move`. If attributes also change, emit a separate
`update` for the same key; calculate coordinates in the destination frame.
`update.item` contains only `key` and `hotAttr`: the host ignores `sup/sub`
in an update. Do not emit child-order changes through `sub`; this adapter
does not support them. A delete operation only contains a key.
Shadow keys cannot be deleted or moved. A move target must already exist
and must not be a shadow key. Do not return a second, conflicting set of
categorized arrays: the host can partition `operations` if its mutation API
requires batches.

Every new create item key must use `createKey('llm')` semantics, including
resources, pages, canvases, widgets and annotations: the fixed `llm` prefix,
a sortable base-62 encoded current timestamp, and a base-62 random suffix.
Use the self-contained `node scripts/create-key.mjs <count>` helper when
generating JSON. Do not use the former random-only key convention, type-based
prefixes, semantic labels or shadow paths. Check uniqueness against the input
Map and all creates; regenerate collisions. Preserve existing keys in updates,
moves and deletes. If the host replaces a proposed key, it must use the same
generation rule and remap every associated parent and reference consistently.

For a multi-screen app, prefer multiple sibling `rResCanvas` nodes under one
appropriate non-folder `rResBunch/rbPage`. Reuse a suitable existing page root
or create one for the app; do not create a separate page root for every screen.
Set its `defaultCanvasKey` to the entry canvas, tile the canvases, and connect
navigation/detail/back actions to the appropriate canvases. Separate page roots
remain appropriate when explicitly requested or required for independently
organized modules or Basket sources. Preserve an existing organization unless
the task calls for restructuring it.

For `wRichText`, put content in `hotAttr.textV1.blocks` and entities in
`hotAttr.textV1.entityMap`. `hotAttr.richTextV1` holds typography and layout
settings only; never place `blocks` or `entityMap` there. See
[references/proto2-special-semantics.md](references/proto2-special-semantics.md)
for the canonical example.

Every `create.item.sub` MUST be `[]`. Child nodes are separate create
operations; the host/mutation layer adds each child key to its parent's `sub`
after the child is created. Never pre-populate a newly created parent's `sub`
with child keys, and never use a parent update merely to maintain those links.

When creating more than one sibling `rResCanvas`, tile their actual rectangles
using local center coordinates (`x/y`) and `w/h` so their transformed bounds do
not overlap. Preserve existing sibling canvas bounds, use a deterministic row,
column, or grid packing with a small gap, and validate the result after all
canvas creates. Overlap is allowed only when the instruction explicitly asks
for an overlay/stacked layout or the canvas is intentionally an overlay.

Choose the semantic Proto2 type for each new node; do not model every element
as `wRect` plus text. Read
[references/create-type-selection.md](references/create-type-selection.md)
for the required mapping, `wBasket` reuse/state scenarios, and escalation rules.
Type selection must follow this order: identify required behavior, verify a
native type covers it, verify the native renderer can match the source visual
language, then use that native type. If behavior matches but visual fidelity
does not, use an authored `wBasket`; use `wRect`/`wRichText` composition only
for truly static decorative content.

## Tree invariants and planning rules

For generation and optimization, first follow
[references/design-workflow.md](references/design-workflow.md).
For new screens, page families, substantial redesigns, or repeated modules,
also follow
[references/design-system-reuse.md](references/design-system-reuse.md) before
choosing types or emitting operations. Inspect existing Baskets, native
widgets, styles, variables, assets and sibling-screen conventions before
creating equivalents.
When an authorized host page is available, use
[references/browser-acceptance.md](references/browser-acceptance.md) to collect,
apply, read back, and inspect the rendered result. Otherwise return the plan
with an explicit unverified-render warning. The JSON response schema remains
unchanged; execution evidence belongs in a separate acceptance report.

1. `item.key` must equal its map key.
2. Every non-root item's `sup` must exist. Every `sub` key must exist and point
   back to the item through `sup`.
   Resource roots have fixed ownership: `rResExt.sup` is `B@ext`,
   `rResVar.sup` is `B@var`, and `rResDict.sup` is `B@dict`. This applies to
   creates, moves, and the final simulated tree; do not place these resources
   under `B@main`, a page, a canvas, or another resource item.
   A persistent `rResCanvas` has a stricter parent contract: its `sup` must
   resolve to an `rResBunch` whose `hotAttr.bunch` is `rbPage` and whose
   `asFolder` is not `true`. This applies to create and move.
   A Basket shadow canvas may appear under a `wBasket` in the
   expanded input tree, but it is derived and must never be created or moved as
   a persistent canvas.
3. Do not write `sub` in updates. For reparenting emit a move operation.
   Report unsupported explicit child-order requests instead of silently dropping them.
4. Never update packed storage fields (`T`, `N`, `xy`, `wh`, etc.) in
   `hotAttr`; this skill operates on the unpacked hot form (`type`, `name`,
   `x`, `y`, `w`, `h`, ...).
5. For an attribute change, start from the current item and return only the
   changed `hotAttr` fields. The host must preserve optional fields,
   interaction arrays, references, and type-specific data that are not in the
   change. Never use omission to mean deletion; use the field's explicit
   deletion representation when the type supports one.
6. Reject an unknown `hotAttr.type`, a missing required field, a dangling
   parent/child, or a request that would create a cycle. Put the reason in
   `warnings` and leave the relevant operation array empty.
7. Never invent resource references. Reuse a supplied resource or create a
   verified catalog resource before its consumer. Resolve missing external
   references through the host; report unresolved references when unavailable.
8. Apply the special-type and semantic-value rules in
   [references/proto2-special-semantics.md](references/proto2-special-semantics.md).

## Proto2 hot-attribute schema

Use the type catalog, common fields, legacy-type rules, and per-type defaults in
[references/proto2-type-semantics.md](references/proto2-type-semantics.md).
Preserve inherited and type-specific fields from the input item; never infer a
missing field as a default unless that reference explicitly defines it.

## Combined-style analysis

An LLM can analyze a combined style from a `Proto2HotItem` map, but exactness
depends on the input projection. Do not treat a raw tree dump or a natural-
language summary as the renderer's computed result. Separate deterministic
facts from interpretation:

1. Validate the `key`/`sup`/`sub` graph and select the requested item or
   subtree.
2. For each item, retain `hotAttr.type` and all style-bearing fields that are
   present in that type declaration: fill, border, shadow, text/rich text,
   opacity, visibility, animation, and type-specific appearance fields.
3. Keep `hotAttr.refStyles` and any referenced resource/style nodes in the
   projection. A presentation-only tree summary that drops these fields
   cannot prove an exact combined style.
4. Resolve basket/shadow items using the same merged semantics as
   this skill's shadow/OWA rules. A shadow item is not an independent source of truth: report
   the source item, the OWA overrides, and the resulting field value.
5. Emit field-level provenance. For every effective field, record whether it
   came from the item's local hot attribute, a ref-style value, an OWA override,
   an ancestor/container convention, or an inference. If the map lacks the
   source needed to resolve a value, return `unknown` instead of guessing.
6. Only after these facts are prepared should the LLM describe the visual
   style, compare items, or recommend an update.

Prefer a projection shaped like this over passing the entire map directly:

```json
{
  "key": "w0",
  "type": "wRect",
  "ancestors": ["rc0", "rb0"],
  "effective": {
    "fill": { "value": { "solidColor": "rgba(255,0,0,1)" }, "source": "local" },
    "border": { "value": { "bdrColor": "#000000" }, "source": "owa", "from": "basket0" }
  },
  "unresolved": [],
  "confidence": "exact"
}
```

Use `confidence: "exact"` only when all contributing values and merge rules
are present. Use `partial` when some fields are resolved and `unknown` when
the requested style depends on missing resources, unsupported type-specific
rules, or renderer/runtime state. In a read response, include both the
human-readable explanation and this evidence. In an update response, derive
the proposed `Proto2HotItem` from the original item, not from the summarized
style text.

For the full input projection and special resource/content normalization, read
[references/proto2-special-semantics.md](references/proto2-special-semantics.md)
before analyzing a tree containing `wImage`, `wCode`, `wWrap`, interactions, or
packed/enum-like values.

For `wCode` creates and updates, keep application HTML in an `rResExt/extCode`
resource referenced by the active `navOptions[].codeRef`. Include a complete
navigation option (`cid`, `codeRef`, `name`, `active`, `patch`, `children`) and
use a collision-free `cid`. Do not generate or modify `distCodeRefs` or
`srcCodeRefs` for this workflow.
`hotAttr.injection` is reserved for runtime injection/patch data and must not
contain the HTML document or an HTML fragment. If HTML is supplied directly,
materialize it as an `extCode` resource and reference it from `codeRef`.

For the complete per-type special-attribute coverage matrix (all 7 resource
types and 67 widget types in the current hot-attribute unions), read
[references/proto2-type-semantics.md](references/proto2-type-semantics.md).

For behavior that is only visible in the actual renderer, including
deployment-specific image URLs, iframe code rendering, runtime hit regions,
rich-text clipping, option state, and derived geometry, read
[references/proto2-renderer-semantics.md](references/proto2-renderer-semantics.md).

For the complete ordered mutation contract, read
[references/update-contract.md](references/update-contract.md).

For semantic type selection and non-overlapping canvas placement, read
[references/create-type-selection.md](references/create-type-selection.md).

For the remote common image/icon catalogs and their Proto2 mappings, read
[references/asset-library.md](references/asset-library.md).

When creating or changing any text-bearing widget or text style, read
[references/supported-fonts.md](references/supported-fonts.md). Use its exact
family identifiers and supported weight/italic combinations; do not infer a
font identifier from its display name. Existing cloud fonts and explicit font
resources remain valid when their references resolve in the input tree.

For creating `wChart` from ECharts concepts or an ECharts option, read
[references/wchart-echarts.md](references/wchart-echarts.md).

For `wNavigationMenu`, `wTree`, `wCollapse`, `wPaginationWeb`, and
`wPaginationMobile` usage and state modeling, read
[references/navigation-tree-pagination.md](references/navigation-tree-pagination.md).

For child-local geometry, z-index layering, and button color contrast checks,
read [references/create-render-validation.md](references/create-render-validation.md).

For visual-quality checks that prevent sparse placeholder pages, read
[references/visual-quality.md](references/visual-quality.md).

## Final safety check

Run the offline type and plan checks described in
[references/hot-attribute-validation.md](references/hot-attribute-validation.md).
Use the bundled TS-derived snapshot for complete creates and supplied update
fields, including nested replacement values and resource/interaction branches.

Before returning an update plan, validate JSON serializability, unique keys,
known types, parent existence, child back-links, no cycles, and that every
updated item retains its original `hotAttr.type`. Return the plan as JSON only;
the host is responsible for confirmation and execution.
