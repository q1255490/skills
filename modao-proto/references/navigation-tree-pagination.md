# Navigation, tree, collapse, and pagination

These components model related but distinct interaction patterns. Select by
meaning and state behavior, not by visual similarity.

Before using one, also verify that its native visual states can match the source
design. If the component has the right behavior but its fixed layout/default
states cannot reproduce the intended result, use a custom stateful `wBasket`
instead. Do not force a native component merely because its name is close to
the requested feature.

## Shared `optionData` rules

These rules apply to every widget with `optionData`, including navigation,
tree, collapse, tabs, segmented controls, mobile tab bars, dropdown menus and
selection controls. Option nodes share this recursive structure:

```ts
type OptionDataNode = {
  data: {
    cid?: string
    name: string
    linkCids: string
    expanded: boolean
    selected: boolean
    designExpanded?: boolean
    icon?: { path: string, viewBox: string } | null
    checked?: boolean
  }
  children: OptionDataNode[]
}
```

Apply these rules:

- preserve array order because it controls visible order;
- give every new option a stable collision-free `cid` when the component
  version uses option identities;
- use `name` as visible content, not the item key;
- treat `linkCids` as interaction linkage, not display text;
- `expanded` and `designExpanded` are distinct: the former is used by option
  editing panels, while renderers can use `designExpanded` or the versioned
  `optionDataDesignUnExpanded` collection for visible expansion; inspect the
  component's active version rather than assuming a runtime mapping;
- `selected` identifies legacy selected state;
- `checked` is checkbox state where the component supports it;
- preserve recursive children when updating one option;
- do not return a truncated option node as a nested patch: return the complete
  intended `optionData` value when changing the option tree.

For versioned navigation/tree components, prefer the current version and keep
selection/design-expansion collections consistent with option `cid` values.
Do not mix legacy per-node selection state with current external selection
arrays without an explicit migration.

## Internal option interactions

Actions belong to `hotAttr.interactions` on the owning widget. Bind a specific
option using `option.data.linkCids`, a comma-separated list of interaction
`subKey` values. Each entry must match a non-empty `subKey` in that same
widget's interaction array. It is not an interaction `key`, option `cid`, URL,
or destination node key. `data.cid` identifies an option for component state;
legacy serializers may omit it. Never substitute it for an event binding.

Multiple actions/triggers can share a `subKey`, and several options can reuse
a group intentionally. Preserve such sharing; use separate groups when options
need different behavior. Each interaction still has its own unique non-empty
`key`. For a new option action, generate an independent group key, put it in
the interaction's `subKey`, and include it in the option's `linkCids`.

For example, the following fragment binds a tab to a page (merge with complete
existing option and interaction values; replace example IDs with actual IDs):

```json
{
  "optionData": [{
    "data": {"name": "成长", "linkCids": "groupGrowth", "expanded": false, "selected": false},
    "children": []
  }],
  "interactions": [{
    "key": "actionGrowth", "subKey": "groupGrowth", "interactionType": 1,
    "interactionTrigger": "tap", "order": 0, "!validVersion": 2,
    "triggerDisable": false, "actionDisable": false,
    "targetRBPageKey": "canvasGroup", "targetResCanvasKey": "growthPage",
    "transition": "none", "transitionDelay": "0s", "transitionDuration": "0s",
    "transitionEasing": "linear", "resetTargetCanvasScrollOffset": true,
    "resetTargetSubWidgetsState": true
  }]
}
```

Keep the destination in the action's target fields. Do not put option IDs or
group keys in page/widget target fields. A widget-wide interaction with no
`subKey` does not assign separate destinations to individual options.

Preserve native selection, checking and expansion behavior. Add only the
surrounding navigation/content changes required by the user flow: a tab highlight
alone does not switch a separate content panel. Use verified target actions
when needed; do not duplicate native toggles or assume fold and label clicks
have separate event handling unless the renderer provides it. Configure selected
state on each destination's navigation instance and keep independent options
independent. Do not force navigation onto a checkbox or an accordion title.

Update `optionData` as a complete recursive value, preserving unaffected order,
children, icons, state, CIDs and link groups. When bindings change, submit the
complete replacement `interactions` in the same widget update as `optionData`
where both change. Changing only interactions must retain all option bindings.
When removing an option, remove group actions only after checking other options
and internal branch dependencies; report uncertain dependencies instead of
deleting shared actions. Option nodes are not standalone HotItems and must not
be created, moved or deleted through item `sub` operations.

Before delivery, recursively check non-empty group tokens, duplicate tokens in
one `linkCids` list, same-widget group resolution, optional CID uniqueness, and
versioned state references. A blank `linkCids` is valid for a native-only option.
Every action still follows ordinary target, time-unit and expression rules.
Check first, last and nested options in preview when available, including native
selection/expansion and unintended whole-widget handlers. Static linkage checks
do not prove renderer event eligibility or correct runtime action ordering.

## `wNavigationMenu`

Use for app/site navigation whose items can be nested and have active or
expanded state. Suitable examples:

- a desktop sidebar with sections and submenus;
- a horizontal top navigation bar;
- a vertical product-category menu;
- a documentation or admin navigation tree where items lead to destinations.

Important semantics:

- `navigationMenuType`: `0` normal, `1` vertical, `2` horizontal;
- `align`: `flex-start` or `space-between`;
- `canExpandOneMenu`: whether opening a branch closes peer branches;
- normal, submenu, and active-item backgrounds/text styles are independent;
- `isShowIcon` controls option icons;
- `renderMode` selects the current layout behavior; prefer the current mode for
  newly created menus;
- `optionDataSelected` and `optionDataDesignUnExpanded` should reference valid
  option CIDs in the current version.

Each navigable option should have a real interaction/link target when supplied
by the input. If the target is missing, keep `linkCids` empty and warn instead
of inventing a destination.

Do not use `wNavigationMenu` for a simple four-item mobile bottom bar when
`wMobileTabBars` already matches the design. Use a shared `wBasket` only when
the bottom navigation is a reusable custom-authored subtree or requires custom
multi-state canvases.

## `wTree`

Use for hierarchical data browsing rather than primary page navigation.
Suitable examples:

- file/folder structures;
- organization and category trees;
- permission/resource selection;
- nested data with expand/collapse and optional checkbox selection.

Important semantics:

- `isShowNodeIcon`, `isShowCheckbox`, and `isShowFoldSymbol` independently
  control affordances;
- `foldSymbol` defines the expansion marker;
- `nodeHeight` and `nodeIndent` control density and hierarchy depth;
- checkbox normal/selected colors are distinct;
- `selectNode` controls the selected-row background and text appearance;
- node selection, checkbox state, and expansion are different states and must
  not be collapsed into one boolean.

Keep indentation sufficient for the deepest level and ensure node height can
contain the configured text/icon/checkbox sizes. Do not use `wTree` merely to
draw indented text or to replace a navigation menu whose primary purpose is
page routing.

## `wCollapse`

Use for collapsible title/content sections. Suitable examples:

- FAQ lists;
- filter or settings sections;
- product specifications;
- optional explanatory content that should not occupy permanent space.

Model each top-level option as a title and its child node(s) as the associated
content. Important semantics:

- `canExpandOneMenu` controls accordion-like single-open behavior;
- `markerPosition` is `left` or `right`;
- title and content background visibility/colors are independent;
- title and content text styles are independent;
- `expanded` and `designExpanded` must remain distinct.

Use `wCollapse` for text-oriented sections supported by its option model. If an
expanded state needs arbitrary widgets, media, controls, or a custom authored
layout, use a multi-state `wBasket` instead of forcing the subtree into option
text.

## `wPaginationWeb`

Use for desktop/Web-style numbered pagination where the current page needs a
selected background, border, and text treatment.

Rules:

- `pagesNumber` must be at least 1;
- `curPage` must be clamped to `1..pagesNumber`;
- normal and selected text styles are separate;
- selected background visibility/color and selected border are Web-specific;
- preserve both canonical normal/checked text values and compatibility
  size/color fields when updating the component;
- keep fill, outer border and animation consistent with the surrounding UI.

Pagination represents UI state; it does not load data by itself. Add or retain
an interaction/business binding only when the host supplies the target or page
change behavior.

## `wPaginationMobile`

Use for compact mobile pagination where page count/current page are shown with
normal and selected text styles but a Web-style selected border is unnecessary.

Rules:

- `pagesNumber >= 1`;
- `1 <= curPage <= pagesNumber`;
- normal and selected text styles must remain contrast-safe;
- preserve canonical normal/checked text values and compatibility size/color
  fields together;
- do not add Web-only checked-border semantics.

For swipe-first carousels with dots, use `wCarousel`. For a simple progress
indicator without discrete page selection, use the relevant chart/progress
component. Do not use pagination solely as decorative dots.

## Update checks

Before returning an update or create involving these components:

1. validate option CID uniqueness and recursive child structure;
2. validate `linkCids` targets when present;
3. validate selected/expanded/checked state consistency;
4. validate text/background contrast for normal and selected states;
5. validate pagination bounds;
6. preserve version fields and all unchanged option nodes;
7. use `sub: []` for a newly created Proto2 item—the component's logical
   options belong in `hotAttr.optionData`, not in `Proto2HotItem.sub`.
