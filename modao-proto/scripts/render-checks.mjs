// Pure checks; no browser access, mutation, or external dependencies.
export function rgba(hex) {
  if (!/^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(hex)) throw Error('Expected #RRGGBB or #RRGGBBAA')
  return Number.parseInt(hex.slice(1) + (hex.length === 7 ? 'ff' : ''), 16)
}
function channels(value) {
  if (!Number.isInteger(value) || value < 0 || value > 0xffffffff) throw Error('Invalid RGBAn')
  return [value >>> 24, (value >>> 16) & 255, (value >>> 8) & 255, (value & 255) / 255]
}
function over(fg, bg) {
  return fg.slice(0, 3).map((v, i) => v * fg[3] + bg[i] * (1 - fg[3]))
}
function luminance(rgb) {
  const linear = rgb.map(c => {
    const s = c / 255
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722
}
export function contrast(text, background, backdrop) {
  const bg = channels(background)
  let solid = bg.slice(0, 3)
  if (bg[3] < 1) {
    const base = channels(backdrop)
    if (base[3] !== 1) throw Error('Opaque backdrop required')
    solid = over(bg, base)
  }
  const a = luminance(over(channels(text), solid)), b = luminance(solid)
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}
export function bounds({ x, y, w, h, r = 0 }) {
  if (![x, y, w, h, r].every(Number.isFinite) || w < 0 || h < 0) throw Error('Invalid geometry')
  const angle = r * Math.PI / 180
  const dx = (Math.abs(Math.cos(angle)) * w + Math.abs(Math.sin(angle)) * h) / 2
  const dy = (Math.abs(Math.sin(angle)) * w + Math.abs(Math.cos(angle)) * h) / 2
  return { left: x - dx, top: y - dy, right: x + dx, bottom: y + dy }
}
export function fitsCanvas(item, width, height) {
  if (![width, height].every(v => Number.isFinite(v) && v >= 0)) throw Error('Invalid canvas size')
  const b = bounds(item), epsilon = 1e-8
  return b.left >= -epsilon && b.top >= -epsilon &&
    b.right <= width + epsilon && b.bottom <= height + epsilon
}
export function overlaps(a, b) {
  const x = bounds(a), y = bounds(b)
  return x.left < y.right && x.right > y.left && x.top < y.bottom && x.bottom > y.top
}
