# Create render validation

Apply these checks after constructing create operations and before returning the
plan. They catch failures that type validation alone cannot detect.

Also verify that each semantic type passed both behavior coverage and visual
coverage. A structurally valid native component that introduces mismatched
default styling or an unrepresentable state fails this render validation and
should be replaced by a suitable `wBasket` or reported as unresolved.

## Canvas-local child geometry

`rResCanvas.x/y` positions the canvas in its parent. Its descendants use local
coordinates inside the canvas. Moving a canvas to tile sibling pages MUST NOT
translate its children by the canvas world offset.

For an unrotated child, calculate:

```text
left = child.x - child.w / 2
top = child.y - child.h / 2
right = left + child.w
bottom = top + child.h
```

Require the bounds to fit the containing canvas unless the design explicitly
requests bleed/overflow. For rotated items, compare the transformed AABB. For
nested `wWrap`, validate against the immediate parent and use derived bounds for
auto-size wraps rather than copying world coordinates into the child.

## Layering

Within each sibling set, assign layers deliberately:

1. page backgrounds;
2. card/panel surfaces;
3. product images above those surfaces;
4. labels, icons and controls in their intended visual ownership;
5. explicit overlays.

The background of a card must have a lower `zIndex` than its text and controls.
Do not copy a high `zIndex` from a source decorative rectangle into a new
background. When a background and its content overlap, validate
`background.zIndex < content.zIndex`; do not force all images below all
rectangles, or all controls above unrelated content. Inspect hit regions and
nested stacking contexts as well as numeric values. The page uses its own renderer
layer, so child z-indexes are compared among siblings, not against the canvas
z-index.

## Button contrast and synchronized text

For every `wButton`, derive the effective background from `fill` and the
effective text color from `textV0`, `richTextV1`, and inline `textV1` styles.
RGBAn fields (fill colors, textV0.textColor) store unsigned 0xRRGGBBAA
integers. CSS strings belong only in CSS-valued fields such as
richTextV1.textColor and inline color styles. Opaque coral #FF8F5B is
0xFF8F5BFF, not 0xFFFF8F5B. Reject wrong types and out-of-range values.

Calculate contrast after alpha compositing against the actual background.
Use a conservative design target of 4.5:1 for ordinary text. Color names
do not prove readability: #FF8F5B with white is about 2.25:1.
Choose a darker background or sufficiently dark text and recompute.
Gradients/images require sampling or an opaque text surface; otherwise mark
contrast unverified. Use the pure helpers in
[../scripts/render-checks.mjs](../scripts/render-checks.mjs).

For patches, reconstruct the full attributes before checking. Rectangle
containment alone does not verify auto-size wraps, scrolling content or DOM
text size. Browser screenshots remain necessary for visual acceptance.

When changing a button color, keep `textV0`, `richTextV1.textColor`, and the
relevant inline `textV1` color styles consistent. A change to only one of these
representations can render differently in design, preview, and snapshot modes.
Use a warning with the button key when exact contrast cannot be calculated from
the supplied color format.

## Semantic visual ownership

Use `wRect` for a background/decorative surface only. Its `zIndex` should be
below the semantic nodes it contains. Use `wButton` for actions, `wMTextInput`
for fields, `wIosCB`/`wAndroidCB` for checkboxes, and `wRichText` for text so
the renderer owns their layout, state and interaction behavior.
