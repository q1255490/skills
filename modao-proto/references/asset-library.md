# Common asset library

Use the common asset catalogs when a requested update or create needs imagery
or icons and the input Map does not already contain a suitable resource. The
host should fetch and normalize these catalogs into `assetCatalog` before the
LLM plans mutations; the LLM must not invent paths or SVG data.

For image-dependent content, actively resolve an appropriate image rather than
silently omitting it. First reuse suitable supplied imagery, including an exact
user-provided asset. If none fits, default to Modao's built-in image catalog
below; request its normalized data from the host when it is not available.
Select subjects that match the content and intended crop. Do not substitute an
unrelated photo just to fill a slot or add decorative images to areas that do
not call for them. If no suitable verified image is available, identify the
affected area in plain language and report the remaining asset dependency.

## Image catalog

Source:

`https://modao.cc/res-img/meta.json`

The response is an array of groups. A group has the shape:

```json
{
  "tab": "ppl",
  "name": ["人物", "People"],
  "imgs": [
    [
      "2506/chl10.jpg",
      [1280, 1280],
      [200, 200],
      ["婴儿", "户外", "自然", "探索", "可爱"]
    ]
  ]
}
```

For each selected image, the first string in the `imgs` tuple is the source
path. Set the Proto2 `rResExt/extImage.extData` exactly to:

```text
/res-img/org/<first-string-path>
```

Use the original dimensions (the second tuple element) for `wImage.image`
crop/aspect defaults; the third tuple element is a thumbnail size and should
not be used as the source dimensions. Select by semantic tags and intended
aspect ratio, not by arbitrary array position. For a mother-and-baby product
app, prefer tags such as `婴儿`, `儿童`, `亲子`, `可爱`, `温馨`, `玩具` and avoid
unrelated stock categories.

Before creating a new `rResExt`, search existing `rResExt` items by exact
`extData` and reuse a match. Otherwise create one under the resource extension
root (normally the `rResExt`/`B@ext` root) with a collision-free
`createKey('llm')` key, `type: 'rResExt'`, `extType: 'extImage'`, semantic
`name`, and the catalog-derived `extData`. The resource create must precede the
`wImage` create that references it.

`extData` is a deployment-relative resource path. Do not replace it with the
full catalog URL or with a guessed `https://` URL. The renderer/deployment
resolver handles the final URL. Preserve the source path in provenance.

## Icon catalog

Source:

`https://modao.cc/mb-proto2/mk_2512/json/hot_icons.json`

The response has an `icon_groups` array. Each icon tuple is:

```text
[libraryKey, libraryName, iconName, reserved, viewBox, svgPath, tags]
```

Map it to `wIcon.hotAttr.iconData` as follows:

```text
iconName = tuple[2]
viewBox  = tuple[4]
path     = tuple[5]
iconSize = requested size
iconColor = chosen semantic glyph color string
svgAttr.fill/stroke = undefined unless the requested icon explicitly needs it
isMultiColorIcon = false unless the catalog/rendering data proves otherwise
```

Choose by tags and semantic role (`搜索`, `购物车`, `订单`, `用户`, `收藏`,
`客服`, `地址`, `婴儿`, etc.). Preserve `libraryKey` and the catalog tuple in
provenance/name metadata when useful, but do not create an `rResExt` for SVG
icons. Use `wIcon`, not a text glyph or a blank rectangle, for navigation and
functional icon affordances.

For a normal monochrome icon, set both `iconData.iconColor` and
`hotAttr.fill.solidColor` to the intended semantic color in their respective
schema formats, and set `hotAttr.fill.fillIsVisible` to `true`. The renderer's
final SVG color is determined by the visible `fill.solidColor`; `iconColor`
alone is insufficient. Keep `iconData.svgAttr.fill` and `stroke` undefined for
catalog monochrome icons. Preserve explicit SVG colors only for a verified
multicolor or stroke-authored asset; in that case also preserve the catalog's
`isMultiColorIcon` value instead of recoloring it as monochrome.

For complete `wIcon` and `wImage` creation rules, read
[media-attributes.md](media-attributes.md).

## Input normalization

The preferred host-provided `assetCatalog` shape is:

```json
{
  "images": [
    { "path": "2506/chl10.jpg", "originalSize": [1280,1280], "thumbnailSize": [200,200], "tags": ["婴儿","亲子"] }
  ],
  "icons": [
    { "libraryKey": "igkszmzkoc8bv5fq", "libraryName": "IconPark", "iconName": "iconPark-baby", "viewBox": "0 0 48 48", "path": "<path ...>", "tags": ["宝宝","婴儿"] }
  ]
}
```

If the catalogs cannot be fetched or the normalized catalog is absent, return
a warning and `partial` confidence for asset-dependent work. Do not fabricate
an image path, SVG path, resource key, or icon name. If a requested asset is
not found, ask for a suitable asset or leave the asset operation out.

## Asset quality checks

- Reuse the same `rResExt` for the same exact `extData`; do not create duplicate
  resources for repeated product cards.
- For every new `wImage`, explicitly set `image.imageFillType` to `"fill"`
  by default. This is a skill generation preference, not a change to the SDK's
  constructor default. Retain the source dimensions and aspect ratio; choose
  and verify the crop so faces, products and other subjects remain visible.
  Use another supported mode when explicitly requested or needed to keep the
  complete artwork visible. Preserve existing modes on unrelated updates.
- Do not use a generic human/landscape image as a baby product image merely to
  fill whitespace; mark the semantic mismatch in `warnings`.
- Use icons consistently in size, color and visual family across bottom nav,
  settings rows and action buttons.
- Reuse an exact existing/catalog glyph when available. Do not approximate an
  icon with rotated `wLine`, `wRect`, `wOval`, a text character or a similarly
  named but visibly different glyph.
- A common asset selection is not a substitute for product data: still provide
  product name, price, status and action as `wRichText`/semantic controls.
