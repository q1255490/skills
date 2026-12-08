# Ordered update contract

The LLM returns one `operations` array. Every operation is one of:

```ts
type Operation =
  | { op: 'create', item: Proto2HotItem }
  | { op: 'update', item: { key: string, hotAttr: Partial<Proto2HotAttr> } }
  | { op: 'move', key: string, nextKeySup: string }
  | { op: 'delete', key: string }
```

## Ordering

Preserve the user's requested order where it does not violate dependencies.
When dependencies matter, use this deterministic order:

1. Create missing resource/root/parent items before items that reference them.
2. Create new child items in parent-before-child order.
3. Apply minimal top-level hotAttr patches; replace supplied nested values.
4. Apply pure moves after both source and destination nodes exist.
5. Delete descendants before ancestors. A delete is only a key operation.
6. Append automatically generated linked annotations after their targets reach
   their final state; follow [linked-annotations.md](linked-annotations.md).
   Resolve existing note bindings affected by deletion before deleting targets.

Within each phase preserve the order in which the request names items. If the
request does not specify an order, use the tree's `sub` order, then stable map
insertion order.

## Operation rules

- `create.item` must be a complete item with a unique `createKey('llm')` key,
  existing parent (or a parent created earlier in the same plan), valid type,
  complete hot attributes for that type, and `sub: []`. The host adds child
  links when later child create operations are applied.
- A persistent `rResCanvas` create must use an `rResBunch/rbPage` as `sup`.
  The parent must satisfy `hotAttr.type === "rResBunch"`,
  `hotAttr.bunch === "rbPage"`, and `hotAttr.asFolder !== true`. The parent may
  be an existing item or an earlier create operation. Do not place a persistent
  canvas directly under a resource root, another canvas, a widget, or a Basket.
- Resource creates and moves use fixed roots: `rResExt` must have `sup: "B@ext"`,
  `rResVar` must have `sup: "B@var"`, and `rResDict` must have `sup: "B@dict"`.
  Validate the final simulated parent after every operation; these resources
  cannot be children of a page, canvas, widget, or another resource.
- `update.item` must contain the existing key and a non-empty `hotAttr` object
  containing only changed fields. Do not echo unchanged fields. The host merges
  this partial hotAttr onto the current item and therefore preserves omitted
  optional fields, references, interactions, and type-specific data.
- The merge is shallow: each supplied nested object or array replaces the old
  value. Copy the existing nested value, change the intended fields, and return
  it completely. Omission preserves a field; null is a value, not a generic
  deletion instruction. Validate the reconstructed full hotAttr, not the patch
  alone. Reject update.item.sup/sub because this host does not apply them.
- If `hotAttr.interactions` is created or replaced, every interaction must have
  a non-empty unique `key`; preserve existing keys and generate keys for new
  entries. Reject the entire interaction-array change when any key is empty,
  duplicated or reused for two different new interactions.
- For `optionData` widgets, keep `data.linkCids` bound to the owning widget's
  `interactions[].subKey` groups. If both option links and actions change,
  replace their complete top-level values in one update; preserve unaffected
  nested options and shared groups. Follow
  [navigation-tree-pagination.md](navigation-tree-pagination.md).
- A key beginning with `/` is a derived shadow key. Do not emit `create`,
  `move`, `delete`, or ordinary persistent updates for it. Resolve the shadow
  path to its source item and update that source instead. If the source page or
  content key is absent from the input closure, leave the operation out and
  report the unresolved source. The only exception is an explicitly supported
  OWA edit for a master-template basket; that requires the basket type and OWA
  source to be present.
- For every `create` or geometry-changing `update`, validate that `x/y` are
  center coordinates. For an unrotated item in a parent with local bounds
  `[0, parentWidth] x [0, parentHeight]`, compute
  `left = x - w/2`, `top = y - h/2` and require
  `left >= 0`, `top >= 0`, `left + w <= parentWidth`, and
  `top + h <= parentHeight`, unless the instruction explicitly requests
  overflow. For a rotated item, validate the transformed AABB instead of the
  raw rectangle.
- `move` is only for changing the parent of an existing item without changing
  its attributes. `nextKeySup` must exist or be created earlier.
- A move that changes an `rResCanvas.sup` must validate the same
  `rResBunch/rbPage` parent contract before it is emitted.
- `delete` must not be emitted for a missing key, a shadow key, or a key that
  is also updated/moved in the same plan.
- Do not manually edit parent `sub` arrays for create, move, or delete. The host
  mutation layer derives link changes from the operation.
- A plan that cannot satisfy these rules must contain no unsafe operation and
  must explain the missing prerequisite in `warnings`.

## Canvas placement

For sibling `rResCanvas` creates under the same parent, calculate each local
rectangle as `[x - w/2, y - h/2, x + w/2, y + h/2]` and reject overlap unless
the request explicitly asks for overlay/stacking. Pack new canvases in stable
operation order, preserving existing siblings and using a deterministic gap.
For rotated canvases, test transformed AABBs. A canvas create whose `sub` is
anything other than `[]` is invalid.

Basket state canvases follow the same persistent rule: the real source canvas
is stored under the `rResBunch/rbPage` identified by the Basket's
`refRBPageKey`, and `refContentKey` must resolve to an `rResCanvas` whose `sup`
equals that page key. A derived key such as `/basketKey/canvasKey` is only a
runtime shadow projection. It must not be accepted as a persistent canvas,
parent, create target, or move target.

For every newly created page/canvas child, validate its coordinates in the
canvas-local coordinate system. Do not add the canvas world `x/y` to child
coordinates. For an unrotated child in a `w x h` canvas, its bounds should be
`left = child.x - child.w/2`, `top = child.y - child.h/2` and normally satisfy
`0 <= left`, `left + child.w <= w`, `0 <= top`, `top + child.h <= h`. Explicit
overflow must be called out in `warnings`; it must not happen accidentally when
the parent canvas is tiled.

## Minimal update example

Changing only a rectangle fill and opacity returns:

```json
{
  "op": "update",
  "item": {
    "key": "w0",
    "hotAttr": {
      "fill": { "fillIsVisible": true, "fill": "solid", "solidColor": 4294902015 },
      "opacity": 0.8
    }
  }
}
```

The unchanged `name`, geometry, border, shadow, interactions, `sub`, and other
hot attributes are deliberately omitted.

## Response validation

For new-version table cell changes (`wTable`, `!version: 3`), preserve complete
`cells` maps and replace changed interaction arrays together with their cell
links. Resolve merges through their visible anchors; follow
[table-cell-interactions.md](table-cell-interactions.md).

Run [hot-attribute-validation.md](hot-attribute-validation.md) for TS-derived
field, enum, nested-value and resource-branch checks before graph acceptance.

Update plans automatically include `wTear` operations for meaningful design
explanations and element-specific product warnings, as specified in
[linked-annotations.md](linked-annotations.md). Keep `reason` and `warnings` in
the response. No separate annotation array or host-side generation is required.
Validate that each note's owning page and surviving `refWCKey` target exist,
its marker has a usable page-local position, and its number does not collide
with known notes in that page. Read-only responses never create annotations.

Reject duplicate creates, repeated/conflicting same-kind operations, a create
referencing a later parent, an update changing type, a move creating a cycle,
or deleting a resource still referenced by surviving nodes. One update plus
one move for the same key is valid. Simulate operations in order and validate
the final graph; do not globally regroup operations into batches.

The actual page adapter and read-back acceptance are described in
[browser-acceptance.md](browser-acceptance.md).
For authorized MCP execution, submit this complete plan unchanged as
`process_proto_json.data`, alongside `project_cid`, then read back with
`data.mode: "read"`. See [mcp-reading.md](mcp-reading.md) for the transport
contract. Generating a plan alone does not mean it has been applied.
