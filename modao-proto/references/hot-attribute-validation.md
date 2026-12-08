# Hot-attribute validation

Before delivering an update plan, run the offline preflight with the original
context and ordered plan:

```sh
node scripts/validate-plan.mjs context.json plan.json
```

Paths above are relative to the skill directory. The script never applies the
plan. Resolve errors before delivery. A successful `structuralValid` result
does not establish visual or runtime acceptance; preserve the `unverified`
entries in the acceptance report.

## Type checks

The machine-readable [hot-attr-schema.json](hot-attr-schema.json) snapshot is
generated from the repository's `Proto2HotAttr` TS union, covering 7 resource
types and 67 widget types. It is input to the script; do not load the entire
snapshot as model instructions. The validator needs only Node and this skill's
files, not the SDK or TypeScript at execution time.

- A new item has exactly `key`, `sup`, `sub`, and complete `hotAttr`. The map key
  and item key agree, and children are strings. Unknown hot types, packed fields
  and attributes absent from the selected type are rejected.
- Creates require the selected type's mandatory common and special fields.
  Optional or `undefined`-valued fields may be omitted in JSON. `null` is valid
  only where the declaration allows it, such as `stickyOffset`; it is not a
  replacement for an omitted optional field.
- Updates reconstruct the shallow-merged attributes, validate submitted fields
  in that type, and fully validate each supplied nested object/array. They do
  not require unrelated legacy attributes to be rewritten. Changing a resource
  discriminator (`bunch`, `extType`, `varDataType`, `styleType`) checks the full
  reconstructed branch, including dependent values.
- Enum values, arrays, tuples, recursive option records and union branches must
  match the declaration. For example, canvas `alignH/alignV` are number arrays,
  not `"left"`/`"top"`; fill modes are `solid`, `linearGradient`, or
  `radialGradient`; variable data must match `varDataType`.
- `RGBAn` properties are unsigned integer `0xRRGGBBAA` values, serialized as
  JSON numbers. CSS strings are valid only in CSS-valued fields, such as
  `iconData.iconColor` and `richTextV1.textColor`. Keep opacity in `[0, 1]`,
  `zIndex` in the unsigned U5 integer range, and dimensions non-negative.
- `textV1` contains content maps, while `richTextV1` contains typography. A
  partial `animation`, `border`, `image`, `fill`, or interaction object cannot
  rely on a shallow merge to restore omitted nested members.
- Every interaction uses its actual action/trigger union. Include trigger
  fields such as timer duration and `triggerTiming` (`onLoad` or `loaded`),
  key sequence, listener target, input event, or scroll direction when required.
  A menu/drawer transition requires numeric `menuOrDrawerOffset`; other
  transitions omit it. Preserve stable non-empty identity keys. Target ownership
  rules are in [proto2-special-semantics.md](proto2-special-semantics.md).
- Interaction `iterationInterval`, `timerDuration`, `transitionDelay`,
  `transitionDuration`, `setVisibleTransitionDuration`, and
  `setHiddenTransitionDuration`, and widget animation `aniDelay`/`aniDuration`,
  require non-negative time strings with the `s` unit only (`0s`, `0.15s`, `1.5s`).
  Convert milliseconds to seconds; reject `ms`, bare numbers, unitless strings
  including `"0"`, empty strings, and other units. This overrides legacy
  unitless/empty defaults, even when the transition or animation is disabled.
  Numeric TS fields such as `animationDuration` retain their numeric type.
  Expression strings in `interaction.expression` remain expressions; standalone
  string literals for these time fields must also end in `s`. Dynamic expression
  evaluation and its result units require host validation.
  Creates and replacement interaction/animation objects follow this rule;
  unrelated updates preserve untouched legacy time values.
- String literals within interaction expressions use double quotes, escaped
  inside their JSON string values: `"targetVarValue": "\"操作成功\""` assigns
  text, while `"targetVarValue": "true"` evaluates the boolean expression.
  Apply the rule to variable assignments, condition operands, and values in
  `interaction.expression`; preserve variable and numeric/boolean syntax.
  See [proto2-special-semantics.md](proto2-special-semantics.md#string-literals-in-expressions)
  for examples. The offline schema checks expression field types; it does not
  parse their source or prove correct literal quoting and evaluation. Check
  this rule during generation and use the host expression parser for execution
  validation when available.

TS contains broad base branches for resource pages and styles. The serializer
dispatches more narrowly: an `rbPage` must satisfy `ResBunchPageAttr`, and
`rResStyle.styleType` must have its color/text/appearance payload. The preflight
enforces these concrete branches even if the broad TS union would accept less.

## Semantic and reference checks

For affected new-version `wTable` (`!version: 3`) cell data or interactions,
preflight checks
matrix dimensions, cell references, same-table `subKey` bindings, malformed
link lists and merged anchor/covered-cell rules. See
[table-cell-interactions.md](table-cell-interactions.md) for update and preview
acceptance requirements; complete branch dependency validation remains host-owned.

For `optionData` widgets, preflight recursively resolves non-empty `linkCids`
tokens against the same widget's interaction `subKey` groups, checks optional
CID uniqueness and versioned state references, and rejects empty/duplicate
group tokens. Replacing only `interactions` also rechecks retained option links.
Shared `subKey` groups are valid. This does not establish preview behavior or
complete branch dependency validation; follow
[navigation-tree-pagination.md](navigation-tree-pagination.md).

Type checks supplement the graph, geometry, image/icon, and interaction rules.
The preflight also checks direct image/map/carousel and code resource types,
Basket/Mind source references, page default-canvas ownership, and linked-note
targets against the simulated final tree. Changing a page into a folder must
not leave persistent canvases beneath it. A `fill` image crop must cover the
widget after its center offset; rotated crops require renderer verification.
It also enforces fixed resource roots: `rResExt` under `B@ext`, `rResVar` under
`B@var`, and `rResDict` under `B@dict`.

The script checks these direct references, not the complete SDK reference
closure. Expression references, OWA resolution, interaction-local references,
all runtime aliases and references outside the snapshot still need host
validation. It does not inspect image bytes, resolve effective styles, validate
arbitrary opaque JSON content, or execute interaction behavior. Keep those
limits explicit rather than treating schema success as complete acceptance.

## Snapshot compatibility

Use the snapshot bundled with this skill. If the host supplies a newer type or
field that the snapshot does not support, report the affected operation as
unsupported and require a compatible skill version. Do not edit the snapshot
or depend on repository source files or external maintenance scripts when
executing this skill. JSON key formats and runtime rules remain separate from
structural TS checks.
