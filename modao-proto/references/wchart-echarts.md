# `wChart` and ECharts conversion

`wChart` is the native Proto2 chart widget rendered through the ECharts library.
Use it when the requested result is a semantic/editable chart,
rather than a screenshot of a chart.

The renderer lazily loads ECharts and renders `chartData` plus `chartConfig` in
design, preview and snapshot modes. Proto2 does not have a field that stores an
arbitrary ECharts option verbatim.

## When to use it

Use `wChart` for bar, line, area, pie, ring, radar, scatter, funnel, gauge,
map, Sankey, sunburst, boxplot and supported bar/line mixed visualizations.
Prefer `wChart` when the chart data, labels, legend and basic configuration must
remain editable.

Use a rasterized `wImage` only when visual fidelity of an unsupported ECharts
feature is more important than editable chart semantics. Do not silently
rasterize or silently discard unsupported behavior; report the tradeoff.

## Native structure

Create a complete `wChart` with normal `APBase` fields plus:

```ts
{
  type: 'wChart',
  chartData: {
    xAxis: string[],
    yAxis: string[],
    series: Array<{
      name: string,
      data: Array<string | number>,
      color?: number,
      targetColor?: number,
      rotation?: number,
      type?: 'bar' | 'line'
    }>,
    textStyle: { fontSize: number, color: number }
  },
  chartConfig: { chartType: string, /* type-specific native fields */ },
  textV0: { /* common chart text defaults */ },
  animation: { /* widget animation */ }
}
```

Start from `newWChart(chartType)` defaults, then replace only the fields proven
by the ECharts option or user request. For updates, return only changed
`hotAttr.chartData`, `chartConfig`, or other changed fields according to the
skill's minimal-update contract.

## Chart-type inference

Infer the native `chartConfig.chartType` from ECharts `series`:

| ECharts input | Proto2 chart type |
| --- | --- |
| bar | `bar_chart` |
| bar with category `yAxis` | `horizontal_bar_chart` |
| line | `line_chart` |
| line with `areaStyle` | `line_area_chart` |
| both bar and line series | `mixed_bar_line_chart` |
| pie | `pie_chart` |
| pie with a positive inner `radius[0]` | `ring_chart` |
| pie with `roseType` | `nightingale_chart` |
| radar | `radar_chart` |
| scatter or effectScatter | `scatter_chart` |
| funnel | `funnel_chart` |
| gauge | `gauge_chart` |
| map or lines | `map_chart` |
| sankey | `sankey_chart` |
| sunburst | `sunburst_chart` |
| boxplot | `boxplot_chart` |

An unknown ECharts series type must not be described as losslessly supported.
The converter reference falls back to `bar_chart`; the skill should instead
add a warning naming the unsupported type and use that fallback only when the
user accepts an approximation.

Proto2 also declares other native chart types such as progress, waterfall,
liquid-fill gauge, bubble, radial-polar and word cloud. These can be created
from explicit Proto2 intent, but the referenced generic ECharts conversion does
not infer all of them automatically.

## Axis and series conversion

- For ordinary Cartesian charts, take category labels from `xAxis.data`; if it
  is absent, use category `yAxis.data` for a horizontal chart.
- For pie/ring/Nightingale charts, use each first-series data item's `name` as
  the native `xAxis` category label.
- For radar charts with `radar.indicator`, write indicator names to
  `chartData.xAxis` in configured order. Do not transpose radar values.
- Convert each ECharts series to `{ name, data }`. A data object contributes its
  `value`; for an array value, use the first string/number the native shape can
  represent.
- Preserve per-series `type` only for `bar` and `line`, enabling native mixed
  charts.
- When data items inside one original series have `name`, group values by that
  name and emit a native series for each name. Preserve their original order.
- Use a stable fallback series name such as `Series 1` only when the source has
  no name.

Before returning the item, require a non-empty category axis and series list.
Every native series `data.length` must equal `chartData.xAxis.length`.
`checkWChart` rejects mismatches unless fix mode pads missing values with zero
or truncates extras; the skill should prefer reporting the mismatch rather than
silently changing business data.

## Config conversion

The reference conversion maps these common option semantics:

- `legend`: visibility from presence and `show !== false`; text style where
  representable;
- `tooltip`: visibility from presence and `show !== false`;
- `series[].smooth`: native smooth line when any series enables it;
- `option.animation !== false`: native chart animation;
- common `textStyle.fontSize` and color;
- category-axis label color/font size where supported by native axis style;
- ring/Nightingale inner radius;
- bar/line type information for mixed series.

For `series.radius[0]`, percentage strings map directly to a 0-100
`chartInnerRadius`. Numeric pixel radius is divided by half of the chart's
shorter side and converted to a clamped 0-100 percentage.

Keep native defaults for configuration not proven by the source. Do not infer
min/max/interval, map administrative code, label visibility, prefix/suffix,
colors or themes merely because ECharts would choose a runtime default.

## Unsupported or lossy options

Proto2 cannot losslessly express arbitrary ECharts features. In particular,
do not invent temporary fields for:

- `graphic`;
- `visualMap`;
- `dataset` transforms;
- custom render functions;
- callbacks or formatter functions;
- arbitrary component/plugin configuration;
- multi-axis/coordinate-system details outside the native schema;
- data objects whose full multidimensional value cannot fit a native scalar.

When these are material to the result, return `partial` confidence and list the
exact unsupported option paths. Offer either a native semantic approximation
or rasterized `wImage`; do not claim a lossless `wChart` conversion.

## ECharts-instance capture boundary

When converting rendered HTML, treat an element as an ECharts container only
when the runtime exposes `window.echarts` and an instance can be found from its
ECharts instance id or DOM node. Read `instance.getOption()` and convert the
container as one `wChart`; do not also convert its internal Canvas/SVG children.

If no instance exists, `getOption()` fails, or the option is not JSON
serializable, report an ECharts warning and fall back to ordinary DOM handling.
The skill itself does not execute a page or call ECharts; the host must supply
the captured option when runtime inspection is required.
