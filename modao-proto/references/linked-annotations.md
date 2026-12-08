# Automatic linked annotations

Use in update mode after planning the requested design changes. The skill
generates the annotation operations itself. Preserve `mode/reason/operations/
warnings`; do not add an `annotations` payload or ask the host to convert text.
This behavior does not imply that the plan has been applied.

## Content and target selection

- Keep `reason` and `warnings` in the JSON. Express visible annotations in the
  user's language with page/element labels, the design decision and its purpose.
- Group related changes to the same target into one explanation. Do not create
  a note for each changed property or annotate the annotation operations.
- Bind a specific explanation or product warning to the actual affected widget
  or canvas through `hotAttr.refWCKey`. A global explanation belongs on the
  relevant canvas; for multiple canvases, write a concise relevant note on each
  rather than repeating the entire plan everywhere.
- Keep execution-capability, missing-host, network, serialization and other
  technical warnings only in JSON. An unresolved product issue may be annotated
  on its known surviving container, with wording that states the issue remains
  unresolved. A note must never imply that an omitted fix was completed.
- Bind only to a loaded, surviving renderable widget or canvas, or one created
  earlier in the plan. Do not bind to a missing key, a resource, another note,
  or a node that will be deleted. For deletions, use the nearest suitable
  surviving container/canvas and identify the removed element in the text.
- For a Basket-instance issue, use the loaded owning persistent Basket as the
  target by default and name the inner element in the note. For an intentional
  shared-source change, annotate its source canvas. Do not create persistent
  annotation nodes under shadow paths or invent source/instance bindings.
- If the target, owning page, existing annotation scope or placement information
  needed for a valid note is unavailable, use the JSON follow-up read protocol.
  If it cannot be supplied, omit that note and explain the limitation in JSON;
  do not block unrelated safe design operations or fabricate a target.

## Native annotation shape

A `wTear` is a numbered annotation marker with Draft text, not a standalone
text label. `refWCKey` holds its target key; `order` holds its visible number;
`textV1` holds its content; `stickyH` controls the expanded note height. The
editor may show only the numbered marker until its note is opened. Do not
promise that the text appears as ordinary page content in every render mode.

Place it directly under the target's owning persistent `rResBunch/rbPage`,
as a sibling of canvases, matching the editor's annotation ownership. `sup`
and `refWCKey` have different roles: do not parent the annotation under the
target widget merely to establish a link.

Complete create example (replace the example key, parent, target, position,
number and text using the actual context):

```json
{
  "op": "create",
  "item": {
    "key": "llmVYCYBJUAb3dE7f",
    "sup": "pageKey",
    "sub": [],
    "hotAttr": {
      "type": "wTear",
      "name": "设计说明：登录按钮",
      "zIndex": 1073741823,
      "x": 100,
      "y": 100,
      "r": 0,
      "w": 20,
      "h": 20,
      "opacity": 1,
      "isLock": false,
      "isVisible": true,
      "isLockAspect": false,
      "fixPosTo": "none",
      "stickyOffset": null,
      "interactions": [],
      "!liVersion": 1,
      "!haVersion": 1,
      "info": {
        "author": "",
        "showAuthor": false,
        "time": 0,
        "showTime": false,
        "authorCid": ""
      },
      "textV0": {
        "lineHeight": 20,
        "padding": 24,
        "horizontalAlign": "left"
      },
      "fill": {
        "fillIsVisible": true,
        "fill": "solid",
        "solidColor": 4258358271
      },
      "textV1": {
        "blocks": {
          "note01": {
            "text": "加深登录按钮背景，提高文字辨识度。",
            "type": "unstyled",
            "depth": 0,
            "inlineStyleRanges": [],
            "entityRanges": [],
            "data": {}
          }
        },
        "entityMap": {}
      },
      "order": 1,
      "refWCKey": "loginButtonKey",
      "stickyH": 120
    }
  }
}
```

Do not invent author identity or creation times. Preserve existing annotation
metadata when reusing a note; the host may supply actual author/time metadata.

## Placement, reuse and ordering

1. Simulate the design operations to obtain final target ownership and geometry.
   Transform a point near the target into its owning page's local coordinates.
   For nested/rotated widgets use the supplied transforms; do not copy widget
   local coordinates or editor view offsets into page-local `x/y`.
2. Position the marker near the target's edge without covering text, primary
   controls or other markers. Respect the 20 by 20 marker size and page-space
   center coordinates. Adjust `stickyH` to keep the expanded text legible.
3. Inspect existing annotations in that page and assign unused positive `order`
   values within the supported numeric range. Do not renumber user notes.
   Read the page's annotation scope if numbering cannot be verified.
4. Reuse a demonstrably skill-generated note for the same target and purpose;
   update only changed attributes. Otherwise create a new note with a unique
   key following the normal key-generation rule and `sub: []`. Similar wording
   alone does not establish ownership of a user-authored note.
5. Append new annotation creates after the design changes, target creates and
   moves/deletions have established the final state. Parents and bindings must
   already exist. If an existing note must move, use a separate move operation
   and recalculate its page-local position.

Validate bindings and annotation parentage as well as the ordinary graph. Do
not leave surviving notes bound to a deleted target: resolve known affected
bindings to an appropriate surviving container before deleting their target,
preserving user text, or report the unresolved dependency. Do not silently
delete user-authored annotations. Do not add any notes when no design operation
is safe and the response is only a follow-up request or a blocked plan.
