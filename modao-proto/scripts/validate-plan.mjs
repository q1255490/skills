// Offline graph preflight only; never accesses the editor or persists a plan.
import { readFileSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { pathToFileURL } from 'node:url'
import { normalizeProtoResponse, assessContext } from './proto-context.mjs'
import { fitsCanvas, overlaps } from './render-checks.mjs'
import { validateHotAttr } from './hot-schema.mjs'
import { directHotReferences } from './hot-references.mjs'
import { validateOptionInteractions } from './option-interactions.mjs'
import { validateTableInteractions } from './table-interactions.mjs'

const physical = new Set(['', '@@M', '@@R'])
const canvasAliases = new Set(['FIRST_CANVAS', 'PREV_CANVAS', 'NEXT_CANVAS', 'LAST_CANVAS'])
const finitePositive = value => Number.isFinite(value) && value > 0
// Packed F52 values round to hundredths, including the saved aspect ratio.
const closeRatio = (actual, expected) => Math.abs(actual - expected) <= 0.0051 + Math.abs(expected) * 1e-3
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value)
export function validatePlan(context, plan) {
  const errors = [], changed = new Set(), geometryChanged = new Set(), supplied = new Map()
  const unverified = ['reference-closure-after-edits', 'inbound-references-outside-snapshot', 'effective-rendering', 'preview-interactions']
  if (!record(context) || (context.format === 'hot-item-map' && (!record(context.tree) || Object.entries(context.tree).some(([key, item]) => !record(item) || item.key !== key || typeof item.sup !== 'string' || !Array.isArray(item.sub) || item.sub.some(child => typeof child !== 'string') || !record(item.hotAttr) || typeof item.hotAttr.type !== 'string')))) return { structuralValid: false, errors: [{ index: null, message: 'Invalid Proto2HotItem map shape' }], unverified }
  const readiness = assessContext(context)
  const error = (index, key, message) => errors.push({ index, key, message })
  if (!readiness.canPlanMutation) return { structuralValid: false, errors: readiness.reasons.map(message => ({ index: null, message })), unverified }
  if (!plan || plan.mode !== 'update' || !Array.isArray(plan.operations)) return { structuralValid: false, errors: [{ index: null, message: 'Expected mode=update and operations' }], unverified }
  const tree = structuredClone(context.tree), seenOps = new Map()
  const pageParent = key => { const a = tree[key]?.hotAttr; return a?.type === 'rResBunch' && a.bunch === 'rbPage' && a.asFolder !== true }
  const resourceParent = (type, key) => {
    const expected = { rResExt: 'B@ext', rResVar: 'B@var', rResDict: 'B@dict' }[type]
    return !expected || key === expected
  }
  const checkCanvasLink = (key, interaction) => {
    const pageKey = interaction.targetRBPageKey, canvasKey = interaction.targetResCanvasKey
    if (typeof pageKey !== 'string' || !pageKey.trim() || typeof canvasKey !== 'string' || !canvasKey.trim()) error(null, key, 'LinkToCanvas requires non-empty targetRBPageKey and targetResCanvasKey')
    else if (!pageParent(pageKey)) error(null, key, 'LinkToCanvas target page must be a loaded non-folder rbPage')
    else if (canvasAliases.has(canvasKey)) unverified.push(`logical-canvas-destination:${key}:${canvasKey}`)
    else if (tree[canvasKey]?.hotAttr.type !== 'rResCanvas' || tree[canvasKey].sup !== pageKey) error(null, key, 'LinkToCanvas target canvas must belong to targetRBPageKey')
  }
  const cycle = (key, sup) => {
    const seen = new Set([key])
    while (!physical.has(sup)) {
      if (seen.has(sup)) return true
      seen.add(sup)
      if (!tree[sup]) break
      sup = tree[sup].sup
    }
    return false
  }
  for (const [key, item] of Object.entries(tree)) {
    if (new Set(item.sub).size !== item.sub.length) error(null, key, 'Baseline has duplicate child links')
    for (const child of item.sub) if (Object.hasOwn(tree, child) && tree[child].sup !== key) error(null, key, `Baseline child ${child} has a different parent`)
    if (Object.hasOwn(tree, item.sup) && !tree[item.sup].sub.includes(key)) error(null, key, 'Baseline parent link is missing')
    if (cycle(key, item.sup)) error(null, key, 'Baseline graph has a cycle')
  }
  if (errors.length) return { structuralValid: false, errors, affectedKeys: [], unverified, snapshotId: context.snapshotId }
  for (const [index, op] of plan.operations.entries()) {
    const operationFields = { create: ['op', 'item'], update: ['op', 'item'], move: ['op', 'key', 'nextKeySup'], delete: ['op', 'key'] }
    if (!record(op) || !Object.hasOwn(operationFields, op.op) || Object.keys(op).some(field => !operationFields[op.op].includes(field)) || (['create', 'update'].includes(op.op) && !record(op.item))) { error(index, undefined, 'Invalid operation shape'); continue }
    const key = op?.item?.key ?? op?.key
    if (typeof key !== 'string' || !key || key.startsWith('/')) { error(index, key, 'Missing or read-only key'); continue }
    const seen = seenOps.get(key) ?? new Set()
    if (seen.has(op.op) || (seen.size && (op.op === 'delete' || seen.has('delete') || op.op === 'create'))) { error(index, key, 'Repeated or conflicting operation'); continue }
    seen.add(op.op); seenOps.set(key, seen)
    if (!['create', 'update', 'move', 'delete'].includes(op.op)) { error(index, key, 'Unknown operation'); continue }
    if (op.op === 'create') {
      const item = op.item
      if (!record(item) || Object.keys(item).some(field => !['key', 'sup', 'sub', 'hotAttr'].includes(field)) || !record(item.hotAttr)) { error(index, key, 'Create accepts only a complete Proto2HotItem'); continue }
      if (Object.hasOwn(tree, key) || !/^[\w@-]{2,48}$/.test(key)) { error(index, key, 'Create key exists or is invalid'); continue }
      if (typeof item.hotAttr?.type !== 'string' || typeof item.sup !== 'string' || !Object.hasOwn(tree, item.sup) || item.sup.startsWith('/') || !Array.isArray(item.sub) || item.sub.length) { error(index, key, 'Create needs attributes, a loaded persistent parent and empty sub'); continue }
      if (item.hotAttr.type === 'rResCanvas' && !pageParent(item.sup)) { error(index, key, 'Canvas parent must be a non-folder rbPage'); continue }
      if (!resourceParent(item.hotAttr.type, item.sup)) { error(index, key, `${item.hotAttr.type} must be a direct child of its required resource root`); continue }
      const schemaErrors = validateHotAttr(item.hotAttr)
      if (schemaErrors.length) { schemaErrors.forEach(message => error(index, key, message)); continue }
      Object.defineProperty(tree, key, { value: structuredClone(item), writable: true, configurable: true, enumerable: true })
      tree[item.sup].sub.push(key); geometryChanged.add(key); supplied.set(key, null)
    } else {
      const current = Object.hasOwn(tree, key) ? tree[key] : undefined
      if (!current) { error(index, key, 'Original node is not loaded'); continue }
      if (op.op === 'update') {
        if (Object.keys(op.item).some(k => !['key', 'hotAttr'].includes(k)) || !op.item.hotAttr || typeof op.item.hotAttr !== 'object' || Array.isArray(op.item.hotAttr) || !Object.keys(op.item.hotAttr).length) { error(index, key, 'Update accepts only key and non-empty hotAttr'); continue }
        if ('type' in op.item.hotAttr && op.item.hotAttr.type !== current.hotAttr.type) { error(index, key, 'Update cannot change type'); continue }
        const unchanged = Object.keys(op.item.hotAttr).filter(k => isDeepStrictEqual(current.hotAttr[k], op.item.hotAttr[k]))
        if (unchanged.length) { error(index, key, `Unchanged fields echoed: ${unchanged.join(', ')}`); continue }
        const merged = { ...current.hotAttr, ...structuredClone(op.item.hotAttr) }
        const schemaErrors = validateHotAttr(merged, Object.keys(op.item.hotAttr))
        if (schemaErrors.length) { schemaErrors.forEach(message => error(index, key, message)); continue }
        current.hotAttr = merged
        if (!supplied.has(key) || supplied.get(key) !== null) supplied.set(key, new Set([...(supplied.get(key) ?? []), ...Object.keys(op.item.hotAttr)]))
        if (['x', 'y', 'w', 'h', 'r', 'isAutoSize'].some(k => k in op.item.hotAttr)) geometryChanged.add(key)
      } else if (op.op === 'move') {
        const sup = op.nextKeySup
        if (typeof sup !== 'string' || sup.startsWith('/') || !Object.hasOwn(tree, sup) || cycle(key, sup)) { error(index, key, 'Move parent is missing, derived, or cyclic'); continue }
        if (current.hotAttr.type === 'rResCanvas' && !pageParent(sup)) { error(index, key, 'Invalid canvas parent'); continue }
        if (!resourceParent(current.hotAttr.type, sup)) { error(index, key, `${current.hotAttr.type} must be a direct child of its required resource root`); continue }
        if (!tree[current.sup]) { error(index, key, 'Original parent must be loaded to move'); continue }
        tree[current.sup].sub = tree[current.sup].sub.filter(k => k !== key)
        tree[sup].sub.push(key); current.sup = sup; geometryChanged.add(key)
      } else {
        if (current.sub.length) { error(index, key, 'Delete descendants before the parent'); continue }
        if (!tree[current.sup]) { error(index, key, 'Original parent must be loaded to delete'); continue }
        if ((context.references ?? []).some(r => r.key === key && tree[r.from] && r.from !== key)) { error(index, key, 'A surviving original node references this key'); continue }
        tree[current.sup].sub = tree[current.sup].sub.filter(k => k !== key); delete tree[key]
      }
    }
    changed.add(key)
  }
  for (const key of changed) {
    const item = tree[key]
    if (!item) continue
    if (cycle(key, item.sup)) error(null, key, 'Final graph has a cycle')
    if (tree[item.sup] && !tree[item.sup].sub.includes(key)) error(null, key, 'Final parent link is inconsistent')
    const a = item.hotAttr
    const validates = field => supplied.has(key) && (supplied.get(key) === null || supplied.get(key).has(field))
    if (['cells', 'table', 'tableData', 'widthList', 'heightList', 'interactions', '!version'].some(validates)) {
      for (const message of validateTableInteractions(a)) error(null, key, message)
    }
    if (['optionData', 'interactions', 'optionDataSelected', 'optionDataDesignUnExpanded'].some(validates)) {
      for (const message of validateOptionInteractions(a)) error(null, key, message)
    }
    if (validates('opacity') && Object.hasOwn(a, 'opacity') && (!Number.isFinite(a.opacity) || a.opacity < 0 || a.opacity > 1)) error(null, key, 'Opacity must be between 0 and 1')
    if (validates('zIndex') && (!Number.isInteger(a.zIndex) || a.zIndex < 0 || a.zIndex > 4704270175)) error(null, key, 'zIndex must be an unsigned U5 integer')
    if (validates('interactions') && Array.isArray(a.interactions)) {
      const interactionKeys = new Set()
      for (const interaction of a.interactions) {
        const interactionKey = interaction?.key
        if (typeof interactionKey !== 'string' || !interactionKey.trim()) error(null, key, 'Interaction key must be non-empty')
        else if (interactionKeys.has(interactionKey)) error(null, key, `Duplicate interaction key: ${interactionKey}`)
        else interactionKeys.add(interactionKey)
        if (interaction?.interactionType === 1) checkCanvasLink(key, interaction)
      }
    }
    if (a.type === 'wIcon' && (validates('iconData') || validates('fill'))) {
      const icon = a.iconData
      if (!icon || typeof icon.iconColor !== 'string' || !icon.iconColor.trim()) error(null, key, 'wIcon iconData.iconColor must be non-empty')
      if (icon && (!icon.svgAttr || typeof icon.svgAttr !== 'object' || Array.isArray(icon.svgAttr))) error(null, key, 'wIcon iconData.svgAttr must be an object')
      if (!a.fill || a.fill.fillIsVisible !== true || a.fill.fill !== 'solid' || !Number.isInteger(a.fill.solidColor) || a.fill.solidColor < 0 || a.fill.solidColor > 0xffffffff) error(null, key, 'wIcon requires visible solid fill.solidColor as unsigned RGBA integer')
    }
    if (a.type === 'wImage' && (validates('image') || validates('w') || validates('h'))) {
      const image = a.image
      const fields = ['imageRectAspectRatio', 'imageRectWidth', 'imageRectHeight', 'imageRectOriginalWidth', 'imageRectOriginalHeight']
      if (!image || fields.some(field => !finitePositive(image[field])) || !Number.isFinite(image?.imageRectR) || !Number.isFinite(image?.imageRectCenterX) || !Number.isFinite(image?.imageRectCenterY)) {
        error(null, key, 'wImage requires finite image rectangle values and positive dimensions')
      } else {
        const originalRatio = image.imageRectOriginalWidth / image.imageRectOriginalHeight
        const rectRatio = image.imageRectWidth / image.imageRectHeight
        if (!closeRatio(image.imageRectAspectRatio, originalRatio) || (image.imageFillType !== 'stretch' && !closeRatio(rectRatio, originalRatio))) error(null, key, 'wImage rectangle aspect ratio is inconsistent with source dimensions')
        if (image.imageFillType === 'fill' && image.imageRectR === 0) {
          const left = image.imageRectCenterX - image.imageRectWidth / 2, top = image.imageRectCenterY - image.imageRectHeight / 2
          if (left > 0.01 || top > 0.01 || left + image.imageRectWidth < a.w - 0.01 || top + image.imageRectHeight < a.h - 0.01) error(null, key, 'wImage fill rectangle must cover widget bounds including crop offset')
        } else if (image.imageFillType === 'fill') unverified.push(`rotated-image-crop:${key}`)
      }
    }
    if (!geometryChanged.has(key)) continue
    const parent = tree[item.sup]?.hotAttr
    if (!a.type.startsWith('w') && a.type !== 'rResCanvas') continue
    if (!['x', 'y', 'w', 'h', 'r'].every(k => Number.isFinite(a[k])) || a.w < 0 || a.h < 0) { error(null, key, 'Invalid geometry'); continue }
    if (a.type === 'wWrap' && a.isAutoSize) unverified.push(`auto-wrap-derived-geometry:${key}`)
    else if (parent?.type === 'rResCanvas' && !fitsCanvas(a, parent.w, parent.h)) error(null, key, 'Geometry exceeds canvas; explicit overflow needs host review')
    else if (parent?.type === 'wWrap') unverified.push(`nested-wrap-geometry:${key}`)
    if (a.type === 'rResCanvas') for (const sibling of tree[item.sup].sub) {
      if (sibling === key) continue
      const other = tree[sibling]?.hotAttr
      if (!other) { error(null, key, 'Sibling bounds are unloaded'); continue }
      if (other.type === 'rResCanvas' && overlaps(a, other) && !a.asOverlay && !other.asOverlay) error(null, key, `Canvas overlaps sibling ${sibling}`)
    }
  }
  // Recheck loaded canvases when their owning page changes (for example asFolder).
  for (const [key, item] of Object.entries(tree)) {
    if (!key.startsWith('/') && item.hotAttr.type === 'rResCanvas' && changed.has(item.sup) && !pageParent(item.sup)) error(null, key, 'Final canvas parent must remain a non-folder rbPage')
    const a = item.hotAttr, fields = supplied.get(key)
    if (!key.startsWith('/') && !resourceParent(a.type, item.sup)) error(null, key, `${a.type} must be a direct child of its required resource root`)
    const touches = field => supplied.has(key) && (fields === null || fields.has(field))
    if (!touches('interactions') && Array.isArray(a.interactions)) for (const interaction of a.interactions) {
      if (interaction?.interactionType === 1 && (changed.has(interaction.targetRBPageKey) || changed.has(interaction.targetResCanvasKey))) checkCanvasLink(key, interaction)
    }
    for (const ref of directHotReferences(a)) {
      if (!touches(ref.field) && !changed.has(ref.key) && !changed.has(ref.owner)) continue
      const target = tree[ref.key], t = target?.hotAttr
      const correctType = ref.type === 'widget-or-canvas' ? t && (t.type.startsWith('w') || t.type === 'rResCanvas') : t?.type === ref.type
      if (!correctType || (ref.subtype && t.extType !== ref.subtype && t.bunch !== ref.subtype)) error(null, key, `Invalid ${ref.field} reference: ${ref.key} must resolve to ${ref.subtype ?? ref.type}`)
      if (target && ref.owner && target.sup !== ref.owner) error(null, key, `${ref.field} canvas does not belong to refRBPageKey`)
      if (ref.field === 'defaultCanvasKey' && target && target.sup !== key) error(null, key, 'defaultCanvasKey must belong to its page')
    }
    if (a.type === 'wImage' && touches('image') && !a.image?.imageRef?.trim()) error(null, key, 'wImage imageRef must reference an image resource')
  }
  return { structuralValid: errors.length === 0, errors, affectedKeys: [...changed], unverified: [...new Set(unverified)], snapshotId: context.snapshotId }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const context = normalizeProtoResponse(JSON.parse(readFileSync(process.argv[2], 'utf8')))
  const result = validatePlan(context, JSON.parse(readFileSync(process.argv[3], 'utf8')))
  process.stdout.write(JSON.stringify(result, null, 2) + '\n')
  process.exitCode = result.structuralValid ? 0 : 1
}
