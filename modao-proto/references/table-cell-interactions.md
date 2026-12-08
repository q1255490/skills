# Table cell interactions

Read this when creating or modifying new-version `wTable` (`!version: 3`) cell
actions, rows/columns or merged regions. These rules cover only this version;
do not migrate other versions as part of a cell edit.

## Storage and binding

Read `table[row][column]` to obtain the cell ID, then edit `cells[id].link`.
Preserve that cell's `data` and `style`.

Coordinates are zero-based; `table` uses row first, column second.
Hot `cells` uses raw IDs. The `c/<id>` prefix belongs to packed
storage and must not be added to hot cell keys. Cells are internal table data,
not standalone HotItems or entries in the table's `sub`.

A cell link is a comma-separated list of event-group keys matching non-empty
`subKey` values in the same table's `hotAttr.interactions`. It is not a page
key, URL, cell ID, or interaction `key`. For example, this fragment adds a
cell's action (retain all omitted cells/table fields and complete action fields):

```json
{
  "table": [["cellA"]],
  "cells": {"cellA": {"data": "查看详情", "style": "", "link": "groupDetail"}},
  "interactions": [{
    "key": "actionDetail", "subKey": "groupDetail", "interactionType": 1,
    "interactionTrigger": "tap", "order": 0, "!validVersion": 2,
    "triggerDisable": false, "actionDisable": false,
    "targetRBPageKey": "canvasGroup", "targetResCanvasKey": "detailPage",
    "transition": "none", "transitionDelay": "0s", "transitionDuration": "0s",
    "transitionEasing": "linear", "resetTargetCanvasScrollOffset": true,
    "resetTargetSubWidgetsState": true
  }]
}
```

Generate independent event-group and action keys. Several actions may share a
`subKey`, and several cells may intentionally reference a group. Preserve shared
groups. Row-specific destinations require separate actions/groups with the
appropriate target fields. A table-wide action without `subKey` does not assign
individual cell destinations. Keep selection/editing native and add only the
user-requested navigation, overlay or state behavior; do not overlay fake buttons
on cells to bypass the table event model.

## Atomic attribute replacement and structural changes

The host merges hot attributes shallowly. For a cell edit, send the complete
replacement `cells` map. If merge metadata changes, replace complete `tableData`.
When actions and links both change, replace their complete top-level values in
one table update. Preserve unrelated actions, cell content/styles, dimensions,
merges and version. Replacing only `interactions` must still preserve every
retained cell binding.

`tableData.mergeCells` maps `"column-row"` to `[columnSpan, rowSpan]`. The
top-left cell is the visible anchor; covered cells do not provide independent
click regions. Place the intended action on the anchor. Inspect all affected
cell actions before merging; resolve conflicts instead of silently selecting
one destination. When clearing covered-cell links, retain their group actions
if another cell or an interaction branch still uses them. When unmerging,
explicitly decide which new visible cells should have actions rather than
duplicating the anchor action automatically.

After row/column insertion, deletion or reordering, resolve the visible label
and current cell ID/coordinate again. Preserve identity-to-content binding and
realign `table`, dimensions and merge coordinates together.
Deleting a cell must not delete actions shared by surviving cells or branches.
Do not use an old visual coordinate as proof of the current destination.

## Acceptance

Check referenced cell IDs exist, non-empty link tokens resolve to same-table
`subKey` groups, tokens are not duplicated, and merge ranges are valid and do
not overlap. Covered cells should have empty links; unresolved existing links
must be reported before a structural edit. Empty cell links are valid.
Validate normal action targets, unique interaction keys, time units and
expression quoting separately. Missing target context requires a follow-up
read containing the table and targets.

The offline preflight checks bindings, matrices and merges on affected tables;
it does not prove action semantics or complete branch dependency closure.
Preview-test first/last rows, merged anchors, shared groups and row-specific
actions. Distinguish editor cell selection from preview action activation and
watch for unintended whole-table handlers. When preview is unavailable, report
the unverified behavior explicitly.
