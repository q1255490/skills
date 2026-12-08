# Supported fonts

Use this catalog when creating or changing Proto2 text, rich text, text styles,
or any widget field that carries a font family or font weight.

## Selection and encoding rules

- Write the exact `family` value to `fontFamily`; the display label is only for
  understanding a user's natural-language request. For example, use
  `SourceHanSansSC`, not `思源黑体`.
- Choose only a style listed for that family. If the requested style is absent,
  prefer `regular`, then the nearest available weight, and add a warning when
  the substitution materially changes the design.
- Valid Proto2 `fontWeight` values are `thin`, `extraLight`, `light`, `regular`,
  `medium`, `semiBold`, `bold`, `extraBold`, and `black`.
- A catalog style ending in `Italic` means that exact italic face is available.
  Encode it as `italic: true` with its base weight: for example,
  `boldItalic` becomes `fontWeight: "bold"` plus `italic: true`. Never write
  `boldItalic` or `regularItalic` into `fontWeight`.
- `Arial`, `Courier New`, and `Times New Roman` are system-font entries without
  bundled files. They may vary by browser or operating system. Prefer a bundled
  family when consistent rendering matters, and report live font loading as
  unverified until browser acceptance confirms it.
- These built-in family identifiers do not require an invented `rResExt`
  reference. Preserve an existing cloud-font key or explicit `rResExt/extFont`
  reference when editing supplied content; do not replace it merely because it
  is absent from this built-in catalog.
- Apply the selected family consistently to every active representation the
  widget actually renders (`richTextV1`, `textV0`, rich-text inline runs, or a
  text-style resource). Do not update an obsolete parallel field while leaving
  the rendered representation unchanged.

## Catalog

`Styles` lists the available resource faces. A dash means the entry depends on
the system-installed font and has no bundled face list.

| Family | Display label | Styles |
| --- | --- | --- |
| `PingFangSC` | PingFang SC | extraLight, light, medium, regular, semiBold, thin |
| `SourceHanSansSC` | 思源黑体 | black, bold, extraLight, light, medium, regular |
| `SFUIText` | SF UI Text | bold, regular |
| `Roboto` | Roboto | black, bold, boldItalic, light, medium, regular, regularItalic, thin |
| `AlibabaPuHui` | 阿里巴巴普惠体 | black, bold, light, medium, regular |
| `OPPOSans` | OPPO Sans | black, bold, light, medium, regular |
| `HarmonyOS_Sans_Condensed` | Harmony Sans Condensed | black, blackItalic, bold, boldItalic, light, lightItalic, medium, mediumItalic, regular, regularItalic, thin, thinItalic |
| `HarmonyOS_Sans_SC` | Harmony Sans SC | black, bold, light, medium, regular, thin |
| `HarmonyOS_Sans_TC` | Harmony Sans TC | black, bold, light, medium, regular, thin |
| `PMZDBiaoTi` | 庞门正道标题体 | regular |
| `PMZDCuShuSong` | 庞门正道粗书体 | regular |
| `PMZDQingSong` | 庞门正道轻松体 | regular |
| `SourceHanSerif` | 思源宋体 | black, bold, extraLight, light, medium, regular, semiBold |
| `TaipeiHei` | 台北黑体 | bold, light, regular |
| `YSBiaoTiHei` | 优设标题黑 | regular |
| `YSHaoShenTi` | 优设好身体 | regular |
| `ZKGaoDuanHei` | 站酷高端黑 | regular |
| `ZKKuHei` | 站酷酷黑 | regular |
| `ZKKuaiLeTi` | 站酷快乐体 | regular |
| `ZKQingKeHuangYou` | 站酷庆科黄油体 | regular |
| `ZKWenYi` | 站酷文艺体 | regular |
| `ZKXiaoWeiLogo` | 站酷小薇 LOGO 体 | regular |
| `AlibabaSans` | Alibaba Sans | black, bold, light, medium, regular |
| `Inter` | Inter | black, bold, extraBold, extraLight, light, medium, regular, semiBold, thin |
| `Lato` | Lato | black, bold, light, regular, thin |
| `Lobster` | Lobster | regular |
| `Lora` | Lora | bold, medium, regular, semiBold |
| `Montserrat` | Montserrat | black, bold, extraBold, extraLight, light, medium, regular, semiBold, thin |
| `MontserratAlternates` | Montserrat Alternates | black, bold, extraBold, extraLight, light, medium, regular, semiBold, thin |
| `NotoSans` | Noto Sans | bold, regular |
| `OpenSans` | Open Sans | bold, extraBold, light, regular, semiBold |
| `Oswald` | Oswald | bold, extraLight, light, medium, regular, semiBold |
| `Playfair Display` | Playfair Display | black, bold, extraBold, medium, regular, semiBold |
| `Poppins` | Poppins | black, bold, extraBold, extraLight, light, medium, regular, semiBold, thin |
| `Raleway` | Raleway | black, bold, extraBold, extraLight, light, medium, regular, semiBold, thin |
| `SF Pro Display` | SF Pro Display | black, bold, extraBold, extraLight, light, medium, regular, semiBold, thin |
| `SF Pro Text` | SF Pro Text | black, bold, extraBold, extraLight, light, medium, regular, semiBold, thin |
| `SourceSans Pro` | Source Sans Pro | black, bold, extraLight, light, regular, semiBold |
| `Spartan` | Spartan | black, bold, extraBold, extraLight, light, medium, regular, semiBold, thin |
| `Ubuntu` | Ubuntu | bold, light, medium, regular |
| `Arial` | Arial | — |
| `Courier New` | Courier New | — |
| `Helvetica` | Helvetica | bold, boldItalic, light, lightItalic, regular, regularItalic |
| `Helvetica Neue` | Helvetica Neue | bold, boldItalic, extraLight, extraLightItalic, light, lightItalic, medium, mediumItalic, regular, regularItalic, thin, thinItalic |
| `Times New Roman` | Times New Roman | — |

## Practical choices

- General Simplified Chinese UI: `PingFangSC`, `SourceHanSansSC`,
  `HarmonyOS_Sans_SC`, `AlibabaPuHui`, or `OPPOSans`.
- Traditional Chinese UI: `HarmonyOS_Sans_TC` or `TaipeiHei`.
- Dense dashboards and data: `Inter`, `Roboto`, `AlibabaSans`, or
  `HarmonyOS_Sans_Condensed`; verify Chinese fallback when the copy is mixed.
- Editorial or premium headings: `SourceHanSerif`, `Lora`, or
  `Playfair Display` where the language coverage is suitable.
- Display-only Chinese headings may use the PMZD, YS, or ZK families. Avoid
  them for body copy, dense controls, or long numeric tables.

Font choice does not prove that a face loaded. During browser acceptance, wait
for fonts, then inspect line wrapping, clipping, button sizing, table alignment,
and any fallback-induced layout shift.
