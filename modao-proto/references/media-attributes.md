# Image and icon attributes

Use these rules when a plan creates a `wImage` or `wIcon`, changes an image
source/crop, or recolors an icon. Preserve untouched existing media data.

## `wImage` rectangle

An empty or missing `image.imageRef` means the image content is empty. In a
read response, warn that the image is empty and recommend a suitable verified
Modao built-in image. In an authorized update, replace the reference through
the asset-library workflow, reusing or creating the corresponding
`rResExt/extImage` and retaining verified source dimensions and crop geometry.
Never fabricate an `imageRef` or silently treat an empty reference as a valid
image.

The `image` object must contain finite, internally consistent geometry. Let the
decoded source dimensions be `sourceW` and `sourceH`, and widget dimensions be
`w` and `h`. Source dimensions must come from asset metadata or another verified
input; do not guess them from the widget rectangle.

For the normal centered `imageFillType: "fill"` crop, calculate:

```text
scale = max(w / sourceW, h / sourceH)
imageRectOriginalWidth  = sourceW
imageRectOriginalHeight = sourceH
imageRectAspectRatio    = sourceW / sourceH
imageRectWidth          = sourceW * scale
imageRectHeight         = sourceH * scale
imageRectCenterX        = w / 2
imageRectCenterY        = h / 2
imageRectR              = 0
```

This is a cover rectangle: it fully covers the widget and crops only the
overflow. Move `imageRectCenterX/Y` only to keep a known subject in view. Set
`imageRectR` to the image's rotation relative to the widget; it is normally
zero, even when the widget itself has a nonzero `hotAttr.r`.

For an explicit stretch request, use widget `w/h` for `imageRectWidth/Height`
and center it, but still preserve verified original dimensions and their aspect
ratio. For a complete-image/contain request, scale with `min` instead of `max`
and accept the resulting uncovered area. Keep all eight fields present on a new
image. Values must be finite; dimensions and aspect ratio must be positive.
Rounding for serialization is allowed, but preserve the source aspect ratio
within normal numeric tolerance.

## `wIcon` color

For a monochrome icon, set the intended semantic color in both
`hotAttr.iconData.iconColor` and `hotAttr.fill.solidColor`, using the value
format required by each field: a CSS string for `iconColor`, and an unsigned
numeric `0xRRGGBBAA` value for `solidColor` (a decimal number in JSON).
The renderer's final SVG color is determined by
`fill.solidColor`, and it is applied only when `fill.fillIsVisible` is `true`.
Therefore every new or recolored `wIcon` must supply a complete `fill` object
with `fillIsVisible: true`, `fill: "solid"`, and a valid `solidColor` in addition
to a non-empty `iconData.iconColor`.

Leave `iconData.svgAttr.fill` and `stroke` undefined unless the source icon
explicitly uses fixed SVG paint. Fixed SVG paint can override semantic
recoloring, so preserve it only for a verified multicolor or stroke-authored
asset and keep `isMultiColorIcon` consistent with that source.
