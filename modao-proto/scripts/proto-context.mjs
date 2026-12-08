// Normalize MCP responses for analysis. Never reconstruct writable HotItems
// from a presentation projection or silently convert its color values.
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

export function normalizeProtoResponse(input) {
  let response = input.structuredContent ?? input.structured_content ?? input
  if (input.isError) throw Error('MCP read failed')
  if (response === input && Array.isArray(input.content)) {
    const block = input.content.find(c => c.type === 'text')
    if (!block) throw Error('MCP response contains no structured JSON')
    response = JSON.parse(block.text)
  }
  if (response.success === false) throw Error(response.message || 'MCP read failed')
  const data = response.tree ?? response.json ?? response
  const looksLikeHotItemMap = response.tree && typeof response.tree === 'object' &&
    Object.values(response.tree).every(item => item && item.key && typeof item.sup === 'string' && Array.isArray(item.sub) && item.hotAttr?.type)
  const format = response.format ?? (looksLikeHotItemMap ? 'hot-item-map' : 'projection')
  const metadata = { schemaVersion: response.schemaVersion ?? null, geometry: response.geometry ?? null, projectCid: response.project_cid ?? null, rootKey: response.rootKey ?? response.target_key ?? null, locationOrigin: response.locationOrigin ?? null, capturedAt: response.capturedAt ?? null }
  if (format === 'project-index' || Array.isArray(data)) {
    if (!Array.isArray(data)) throw Error('Project index must be an array')
    return { ...metadata, format: 'project-index', index: data, coverage: response.coverage ?? { referenceClosure: 'unknown' } }
  }
  if (!data || typeof data !== 'object') throw Error('Expected an object response')
  if (format === 'hot-item-map') {
    const hotTree = response.tree ?? data
    for (const [key, item] of Object.entries(hotTree)) {
      if (!item || item.key !== key || typeof item.sup !== 'string' || !Array.isArray(item.sub) || !item.hotAttr?.type) throw Error(`Invalid HotItem: ${key}`)
    }
    return { ...metadata, format, tree: hotTree, selection: response.selection ?? null, derived: response.derived ?? {}, references: response.references ?? null, coverage: response.coverage ?? null, snapshotId: response.snapshotId ?? null, snapshotScope: response.snapshotScope ?? 'unknown' }
  }
  const nodes = {}, conflicts = []
  function visit(map, parentKey = null, depth = 0) {
    if (depth > 255) throw Error('Excessive projection depth')
    for (const [key, attr] of Object.entries(map)) {
      if (key.endsWith(' SUB') || !attr || typeof attr !== 'object' || typeof attr.type !== 'string') continue
      if (Object.hasOwn(nodes, key)) {
        if (nodes[key].parentKey !== parentKey && parentKey !== null) conflicts.push({ key, parents: [nodes[key].parentKey, parentKey] })
        continue
      }
      const children = map[`${key} SUB`]
      Object.defineProperty(nodes, key, { enumerable: true, value: { key, parentKey, attr, children: children ? Object.keys(children).filter(k => !k.endsWith(' SUB') && typeof children[k]?.type === 'string') : [], readOnly: true } })
      if (children && typeof children === 'object') visit(children, key, depth + 1)
    }
  }
  visit(data)
  return { ...metadata, format: 'projection', nodes, conflicts, coverage: response.coverage ?? { referenceClosure: 'unknown', rawAttributesComplete: false }, snapshotId: response.snapshotId ?? null }
}

export function assessContext(context) {
  const reasons = [], c = context.coverage
  if (context.format !== 'hot-item-map') reasons.push('Full original HotItems are required for mutation planning')
  if (!c) reasons.push('Coverage is not supplied')
  else {
    if (c.rawAttributesComplete !== true) reasons.push('Raw attribute completeness is not confirmed')
    const references = Array.isArray(context.references) ? context.references : context.schemaVersion === 2 ? undefined : c.unresolvedRefs
    if (!Array.isArray(references) || !Array.isArray(c.referenceErrors)) reasons.push('Reference coverage is unknown')
    if (c.truncated) reasons.push('Node collection was truncated')
    if (c.omittedFields?.length || c.truncatedFields?.length) reasons.push('Raw fields are missing or truncated')
    if (c.missingNodes?.length || c.referenceErrors?.length) reasons.push('Node/reference resolution failed')
    if (Array.isArray(references) && references.some(r => !['loaded', 'runtime'].includes(r?.status))) reasons.push('References are unresolved')
  }
  if (context.format === 'hot-item-map' && Object.keys(context.tree).length === 0) reasons.push('No original nodes were returned')
  if (context.format === 'hot-item-map' && !context.snapshotId) reasons.push('Baseline snapshot identifier is absent')
  return { canAnalyze: true, canPlanMutation: reasons.length === 0, reasons, interactionVerified: false, visuallyVerified: false }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const context = normalizeProtoResponse(JSON.parse(readFileSync(process.argv[2], 'utf8')))
  process.stdout.write(JSON.stringify({ context, readiness: assessContext(context) }, null, 2) + '\n')
}
