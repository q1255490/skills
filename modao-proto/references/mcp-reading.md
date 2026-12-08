# MCP reading and input readiness

Use `process_proto_json` on the selected Modao MCP server for prototype data
reads, follow-up reads, updates and read-back. Discover its current schema before
calling it. Project lookup and visual export use their dedicated tools; do not
switch servers or environments implicitly.

## Tool discovery and host prerequisites

Discover the host-exposed Modao MCP tool inventory before the first call and
locate `process_proto_json`. It is the prototype-data entrypoint for this skill;
do not use `get_proto_details` as a replacement. Auxiliary lookup/export tools
are usable only when exposed by the same server. Do not invent a tool, endpoint,
parameter or connection URL from a historical example.

Honor the user's chosen server/environment throughout project lookup, reads,
exports and follow-up calls. If several servers are exposed and none was
specified, use an already established task binding or an unambiguous host
default; clarify when the choice would change the project or environment.
Keep project IDs, target keys and results bound to that server. A failure does
not authorize switching to another environment.

The host must already configure the MCP service, expose callable tools and
provide any required authentication. Distinguish a missing tool from an
authentication error or a service failure. Report the actual failing boundary;
continue with user-supplied JSON or images when they support the task. Do not
change host configuration or install a service as part of reading a project.

Some hosts support MCP dependency metadata in `agents/openai.yaml`. Such
metadata is a host-specific declaration, not proof of installation, connection
or authorization. Add it only with the selected host's supported format and
verified server configuration; this skill's calling workflow must not depend
on a fabricated endpoint or a particular metadata consumer.

## Capabilities and execution boundaries

Resolve the project link or look up the project, fetch its 画布/页面 directory,
then read only the relevant 页面/浮层 and resources. Check the response format
and coverage before analysis or plan generation. Export PNGs when the task
needs visual evidence and a corresponding export tool is available.

Treat project listing, raw-data reading, PNG/HTML export, HTML import and
existing-project updates as separate capabilities. Successful reading does not
prove a mutation API exists. `import_to_proto`, when exposed as an HTML import
tool, creates a new project; it is not an alternative way to apply a plan to an
existing project and must not be called as a fallback for a failed read/update.

Return analysis or the canonical ordered update plan according to the user
request. When the user authorizes applying changes, submit the validated plan
through `process_proto_json` with `data.mode: "update"`, then read back through
the same tool. The host service owns persistence. Follow the acceptance checks
in [browser-acceptance.md](browser-acceptance.md); browser interaction tests need
an additional browser capability. If the tool is unavailable, return the plan
and state that it was not applied. Analysis, plan-only requests and updates to
the skill itself do not authorize live prototype mutations.

## `process_proto_json` call contract

The MCP arguments are:

```ts
{
  project_cid: string,
  data: Record<string, unknown>,
  client?: string
}
```

`project_cid` identifies the current prototype project; it is not a generation
task ID or a node key. `data` is a JSON object, not a JSON-encoded string or a
file path. Set optional `client` to the calling client's actual name when the
server supports it. Do not put connection settings or credentials in `data`.

Initial read of a known selection (replace example keys with actual keys):

```json
{
  "project_cid": "<project-cid>",
  "data": {
    "mode": "read",
    "selection": ["<node-key>"]
  }
}
```

When no node key is known, start with `data: {"mode": "read"}` and inspect the
returned structure; an index is not a complete editable snapshot. Follow-up
reads use the skill's complete `mode/request/reason` payload as `data` unchanged,
as shown below. Keep `selection` arrays and camelCase fields inside `request`;
do not flatten or rename the skill payload into another tool's arguments.

For an authorized update, use `data = plan`, where `plan` is the full validated
`mode/reason/operations/warnings` object. Preserve operation order and complete
nested replacement values; do not stringify the plan or replace it with an
`operations`-only array. This call updates the existing project. Read back the
affected nodes, parents and resources with `data.mode: "read"` on that same
project before claiming success. Keep execution evidence separate from the
canonical plan.

MCP may wrap the service response in a `json` field. When `json` contains a
selection context with its own `tree`, extract that context before normalizing;
do not treat the whole context object as a map of HotItems. When it contains
an index or a projection, classify it as read-only input. An update response
is execution evidence, not a replacement read snapshot. Inspect errors and
partial results even if the transport reports success.

## Read flow

1. Resolve an explicit project URL directly. Otherwise use
   `list_created_prototypes` and match the task to a project. Present project
   name, team/space, update time and link. The tool's limit is not pagination or
   proof that the returned items are all projects.
2. Use `process_proto_json` with `data.mode: "read"` to locate the relevant
   画布/页面/浮层. Resolve a concrete `rResCanvas` key before exporting images.
   If the response contains
   only resource buckets, read `B@main` once and retain just its business
   page/canvas directory outside the model context. Do not interpret empty
   resource-bucket canvas lists as an empty project. Stop if the payload exceeds
   available limits; do not repeatedly request the same full tree.
3. Read task-relevant nodes through `process_proto_json` using a
   `data.selection` array, or the skill follow-up `data.request` payload. Use
   `request.includeReferences`, `request.maxNodes` and `request.geometry` only
   when supported by the host protocol. Use `geometry: "none"` for pure
   content/resource analysis and `geometry: "full"` for matrices or complex
   Wrap coordinate conversion. Inspect returned rawness and coverage; do not
   infer mutation readiness merely from the tool name.
4. Deduplicate visible reference keys and collect needed resources. Track missing,
   unloaded, trashed and runtime targets separately. A concrete missing node is
   different from an alias such as CURRENT_WIDGET. Do not infer closure from
   fields that a projection may have omitted.
5. Once the canvas key is resolved, canvas detail and
   `export_proto_to_png(project_cid, canvas_key)` are independent reads. Inspect
   the returned image when possible, retaining project/canvas identity, size,
   collection time and expiry. A link alone proves export, not visual inspection.

If a tool fails, preserve its exact error and obey its retry policy. Do not
automatically retry, call `continue_task`, switch prototype-data tools, or
invoke generation/import tools as a fallback. Retry only after the user's
explicit request. An ambiguous update failure also requires inspecting current
state before considering a new plan; never assume rollback or replay creates.

## Input formats and permitted uses

| Input | Permitted inference | Mutation prerequisite |
| --- | --- | --- |
| `project-index` | Find business pages, folders and canvas placement | Load original affected nodes before planning edits |
| `projection` | Explain visible content, declared hierarchy/style and reference hints | Obtain original nodes; projection cannot be losslessly reversed |
| `hot-item-map` | Use original key/sup/sub/hotAttr and supplied coverage | Reconstruct affected attributes and validate the plan against this baseline |
| PNG | Assess rendered composition, crop, clipping, color and typography | Locate relevant original nodes; image pixels do not establish editable fields |

Legacy projections use `{key: attr, "key SUB": descendants}`. They can omit
refStyles, refVars, injection, version flags, defaults and empty values, and can
convert numeric colors to CSS strings. Keep its normalized nodes in a separate
analysis structure; never fabricate a writable HotItem Map from it. Prefer the
structured JSON over display_text when the two disagree.

Translate directory labels using the
[Chinese product terms](../SKILL.md#user-facing-language): an `rbPage` entry is
画布, while a child `rResCanvas` is 页面 or 浮层 according to `asOverlay`.
Keep response keys such as `pages`, `canvases`, and `canvas_key` unchanged.
A directory without `asOverlay` does not establish the 页面/浮层 distinction;
read the original node when that distinction matters to the task.

Use [../scripts/proto-context.mjs](../scripts/proto-context.mjs) to normalize
captured JSON responses and obtain a conservative readiness assessment. It does
not validate a mutation plan or prove resource/renderer completeness.

For offline operation graph preflight, run
`node scripts/validate-plan.mjs context.json plan.json` from the skill folder.
It simulates ordered operations on a detached map and reports structural errors
and unverified checks. `structuralValid: true` is not permission to apply and is
not full schema/reference/render validation. Continue with the host's native
type validators and current reference extraction before execution.

## Coverage and snapshots

The selection-context JSON response is already a raw context object: its
`rootKey` is the nearest concrete common ancestor, and `selection` records
`requestedKeys`, `effectiveKeys`, and `commonAncestor`. The keys of `tree` are
the loaded original HotItems. It does
not include `format`, `schemaVersion`, `snapshotId`, `locationOrigin`, or
`instruction` unless a host adapter adds those fields. `references` contains each reference edge and its status once;
filter it for missing/unloaded/trashed/runtime targets. Coverage retains node
counts, truncation, missing nodes, unloaded boundaries,
reference extraction errors and collection limits. It does not duplicate
loadedKeys, loadedRoots or unresolvedRefs. Legacy schemaVersion 1 may provide
unresolvedRefs in coverage; the normalizer accepts both forms.

Identify derived shadow keys by their `/` prefix and follow
[update-contract.md](update-contract.md). No separate shadow-key list is needed
in the response; preflight checks this prefix for both operation keys and parents.

A parent can list children outside
the collected scope: this is not automatically a corrupt graph. Validate links
that are in scope and retain explicit unloaded boundaries.

## Re-reading unloaded scope

An unloaded boundary is a read boundary, not a default value. When the task
depends on a key in `coverage.unloadedKeys`, `unloadedChildren`,
`unloadedParents`, or on a reference with `status: "unloaded"`, submit this
complete skill payload as `process_proto_json.data` with the same project ID
(or return it for the host when MCP is unavailable):

```ts
{
  "mode": "read",
  "request": {
    "selection": ["missing-child-key", "missing-reference-key"],
    "geometry": "full",
    "includeReferences": true,
    "maxNodes": 2000
  },
  "reason": "补读未加载节点及其引用"
}
```

Use the returned context as a new snapshot. Recompute its `rootKey`,
`selection`, `references`, `coverage` and `derived` values; do not merge nodes
into the old context while retaining the old selection metadata. Include the
affected node and its unloaded parent when local coordinates, z-index,
Basket/OWA behavior or common ancestry matters. Include the source node and
the referenced resource/target together when resolving an unloaded reference.

If the host cannot reread, keep the result at `partial` read confidence and
report the exact unloaded keys. Do not create an update, create, move or delete
operation that depends on those keys. A node cap that still leaves the target
unloaded requires another narrower selection or a larger budget; it is not
evidence that the node is absent.

Raw JSON preserves original serializable fields and color types. A node cap
must omit whole nodes and report the remaining scope; it must not silently
truncate an attribute object. An incomplete target or replacement nested value
cannot support a safe shallow-merge update.

A snapshot hash scoped to the returned tree detects changes only in that
scope. It is not a project revision, and separate reads may observe different
versions. Re-read affected originals before execution. Missing read-only source
keys or unsupported effective styles remain unresolved even if raw node fields
are complete.

## Geometry and existing imported nodes

The top-level `geometry` reports the selected mode. `none` returns an empty
derived map. `bounds` returns only each renderable node's worldAABB. `full` adds
worldMatrix, localBound and cssBound. Bound objects contain only x/y/r/w/h;
they never repeat hotAttr content. Geometry failures appear as a node error.
worldAABB is an SDK world AABB, worldMatrix maps the local center to SDK world,
localBound is an SDK local bound, and cssBound uses SDK CSS-bound conventions.
These semantics apply to the whole response instead of repeated per-node labels.

SDK matrices/AABBs and auto-size bounds are derived analysis evidence. They do
not prove DOM text metrics, font loading,
effective style precedence, clipping or runtime state. Do not write world/CSS
coordinates back as raw local x/y without an inverse transform.

Existing imported wRect nodes may contain real text. Analyze their text and
behavior rather than declaring the design poor from type counts. Semantic type
selection primarily governs new nodes. Converting existing types requires a
separate reason and validation of references, interaction and visual fidelity.
An auto-size Wrap with raw w/h=0 is not by itself a layout error.

## Visual evidence and repair

Record each observed discrepancy with canvas key, candidate node keys, image
region, intended data, observed rendering and uncertainty. Inspect complete
percent/currency/unit labels and chart-to-manual-legend category/color mapping.
A clipped label does not identify its cause without checking original text,
font, dimensions, line height and clipping settings.

Export success, actual visual inspection and preview interaction verification
are separate results. Never assert preview hover, navigation, font-face identity
or hidden-state correctness from a single PNG. Use returned expiry rather than
assuming a fixed lifetime. A new export without a shared snapshot/revision is
not proof it matches the JSON read.

`process_proto_json` with `mode: "update"` applies authorized edit plans to the
existing project. `import_to_proto` creates a new project from HTML and is not
an update substitute. Retain mode/reason/operations/warnings for edit plans;
execution evidence and visual/interaction checks remain separate.
