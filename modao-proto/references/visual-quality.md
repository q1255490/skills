# Visual quality validation

Structural validity is not enough for a usable product prototype. Before
returning a multi-page creation plan, compare the generated composition with
the source page's visual language and run this quality pass.

## Why generated pages become sparse

The common failure mode is replacing unavailable content with a few `wRect`
placeholders. This loses the source page's information density, asset identity,
hierarchy, and interaction affordances. A page can be structurally valid and
still look like a wireframe.

Treat the source page as a design-token source, not only as a color
reference. Extract and reuse:

- background/foreground/accent colors;
- typography family, sizes, weights and text colors;
- border radii, border widths and shadow recipes;
- horizontal margins, vertical rhythm and button heights;
- image treatment, crop mode and decorative motifs.

Do not invent a new flat visual system when the source already provides a
stronger one.

Before creating replacements, inventory reusable components, styles, variables
and resources using [design-system-reuse.md](design-system-reuse.md). Visual
similarity alone does not prove that two nodes share semantics, but ignoring a
resolved shared source produces unnecessary one-off structures.

## Asset and content completeness

Prefer real resources already present in the input closure:

For existing imported content, a wRect may already contain legitimate text or
interaction data. Preserve and analyze it as supplied; the semantic preferences
below guide new construction and do not authorize bulk type migration.

- use `wImage` with an existing `rResExt/extImage` for product art, banners,
  avatars and brand imagery;
- use `wIcon` for icon/path assets;
- use `wRichText` for visible copy, prices, metadata and empty states;
- use `wButton`, `wMTextInput`, `wIosCB`/`wAndroidCB` and other semantic types
  for controls;
- use `wRect` only for surfaces, separators or decorative backgrounds.

Do not duplicate one empty rectangle to stand in for every product, image or
avatar. If the input contains no suitable asset, use a verified Modao built-in
image following [asset-library.md](asset-library.md); request catalog data when
needed. Leave an image area unresolved only when a suitable verified asset
cannot be obtained, and identify it in plain-language warnings. A blank card is
not a finished product UI. New `wImage` nodes default to `image.imageFillType:
"fill"`; verify the subject remains visible after cropping.

## Page composition minimums

When the user requests a product-page family, each page needs a page-specific
content structure, not only a title and one card:

| Page | Minimum meaningful composition |
| --- | --- |
| Home | header/search, hero/banner or featured asset, category/navigation area, at least 2 product/content modules with image or icon, price/metadata and CTA, bottom navigation |
| Cart | product image, product name/variant, quantity or selection control, price/subtotal, shipping/total summary, checkout button, empty state path, bottom navigation |
| Orders | status tabs, at least one order card with product image/name/price/status, order total, relevant action, empty state path, bottom navigation |
| Me | avatar or profile asset, identity/status, account summary, settings/service rows, logout/help affordance, bottom navigation |

These are commerce-specific starting recipes; adapt them to the requested
product and platform. These are not a demand to invent backend data. Use
clearly labeled sample content when the request is a prototype and mark it as
sample in `warnings`.

## Density and whitespace

Before returning creates, inspect the vertical layout for accidental empty
regions. A mobile page should expose its primary workflow in the first viewport:

- keep header, hero, primary content and first action visible without a large
  unexplained blank band;
- keep repeated cards aligned to a consistent grid and gap;
- reserve bottom space for fixed navigation and checkout actions;
- judge whitespace by hierarchy, grouping and balance rather than a fixed
  occupancy quota;
- do not overlap content in order to fill space; add a real module, image,
  status, metadata or action instead.

If the source page has a full-bleed illustration or background image, preserve
that visual signal in the new page family when the asset is available. A set of
plain cream rectangles is not an equivalent fallback.

## Interaction and state completeness

Visual controls should expose their expected state model:

- product cards should have a detail or add-to-cart target when a target is
  available;
- cart rows should expose selection and quantity semantics;
- order cards should expose status-specific actions;
- settings rows should be buttons or links, not decorative text;
- bottom navigation should mark the active page with a contrast-safe state.

For actionable controls, use the contextual interaction planning rules in
[design-workflow.md](design-workflow.md). Connect clear actions to verified
existing or newly planned destinations/states, and request unloaded targets
before generating the interaction. If required pages, URLs, variables or
business resources remain unavailable, describe the unresolved action in a
warning. Do not fabricate interactions solely to make a screenshot look
interactive.

## Quality gate

Evaluate structure and rendering separately. Structural validation covers
hierarchy, semantic node types, reference resolution, repeated-module reuse,
geometry, z-index and interaction targets. Visual validation covers typography,
image subject/crop, color, spacing, density, clipping, overlap and state
appearance. Passing either layer does not imply the other passed.

For a substantial page, inspect the whole canvas and each major section at a
legible scale. Full-page thumbnails can hide clipped text, unresolved images,
wrong fonts, placeholder copy and incorrect component states. Explicitly verify
that rendered text uses the intended product font rather than merely any
successfully available font. Apply targeted fixes to the latest state instead
of rebuilding the page.

Include full numeric labels (percent, currency and units) and agreement between
native chart series, automatic legends and manually authored legends. Report
observed clipping without asserting an unverified cause. Link findings to
candidate node keys and the actual screenshot region before planning fixes.

Record partial quality in warnings when any requested page has
(read responses may also use analysis.confidence):

- no real or explicitly labeled sample content;
- no meaningful asset where the page role calls for imagery;
- only `wRect`/text placeholders for a semantic control;
- an unexplained large blank region;
- missing page-specific state or action affordances;
- a visual token mismatch with the source page.

The final plan should include a short `warnings` entry identifying the exact
page and missing quality dimension. This makes the limitation visible instead
of silently shipping a wireframe-like result.

Follow [design-workflow.md](design-workflow.md) before generation and
[browser-acceptance.md](browser-acceptance.md) afterward. Node counts and
skill-format checks do not prove visual completion.
