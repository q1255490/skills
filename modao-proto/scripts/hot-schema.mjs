// Portable validator for the TS-derived type snapshot. No SDK or TS required.
import { readFileSync } from 'node:fs'
const snapshot = JSON.parse(readFileSync(new URL('../references/hot-attr-schema.json', import.meta.url), 'utf8'))
const { nodes } = snapshot
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const rgba = value => Number.isInteger(value) && value >= 0 && value <= 0xffffffff
const duration = value => typeof value === 'string' && /^(?:\d+(?:\.\d+)?|\.\d+)s$/.test(value) && Number.isFinite(Number.parseFloat(value))
const interactionTimes = new Set(['timerDuration', 'iterationInterval', 'transitionDelay', 'transitionDuration', 'setVisibleTransitionDuration', 'setHiddenTransitionDuration'])
const jsonSafe = value => value === null || ['string', 'boolean'].includes(typeof value) || (typeof value === 'number' && Number.isFinite(value)) || (typeof value === 'object' && Object.values(value).every(jsonSafe))

// Root patches are shallow merges. A supplied nested object/array is complete.
export function validateHotAttr(attr, fields = null) {
  function visit(value, id, path, selected = null, depth = 0) {
    if (depth > 128) return [`${path}: excessive nesting`]
    const schema = nodes[id]
    const fail = expected => [`${path}: expected ${expected}`]
    switch (schema.kind) {
      case 'literal': return value === schema.value ? [] : fail(JSON.stringify(schema.value))
      case 'string': return typeof value === 'string' ? [] : fail('string')
      case 'number': return Number.isFinite(value) ? [] : fail('finite number')
      case 'boolean': return typeof value === 'boolean' ? [] : fail('boolean')
      case 'null': return value === null ? [] : fail('null')
      case 'undefined': return value === undefined ? [] : fail('undefined (omit in JSON)')
      case 'never': return fail('no value')
      case 'template': return typeof value === 'string' && new RegExp(schema.pattern).test(value) ? [] : fail(`string matching ${schema.pattern}`)
      case 'jsonObject': return value !== null && typeof value === 'object' && jsonSafe(value) ? [] : fail('JSON object/array')
      case 'opaque': return fail(`supported schema (unsupported TS type ${schema.label})`)
      case 'union': {
        // Narrow discriminated unions before selecting the closest error branch.
        const matches = schema.variants.filter(ref => {
          const variant = nodes[ref]
          if (variant.kind === 'undefined' && value !== undefined) return false
          if (variant.kind === 'null' && value !== null) return false
          if (variant.kind !== 'object' || !record(value)) return true
          return Object.entries(variant.properties).every(([key, prop]) => nodes[prop.schema].kind !== 'literal' || !Object.hasOwn(value, key) || value[key] === nodes[prop.schema].value)
        })
        let best
        for (const ref of matches.length ? matches : schema.variants) {
          const errors = visit(value, ref, path, selected, depth + 1)
          if (!errors.length) return []
          if (!best || errors.length < best.length) best = errors
        }
        return best ?? fail('union member')
      }
      case 'array':
        return Array.isArray(value) ? value.flatMap((entry, i) => visit(entry, schema.item, `${path}[${i}]`, null, depth + 1)) : fail('array')
      case 'tuple': {
        if (!Array.isArray(value)) return fail('tuple')
        const min = schema.flags.filter(flag => flag & 1).length
        if (value.length < min || value.length > schema.items.length) return fail(`tuple length ${min}..${schema.items.length}`)
        return value.flatMap((entry, i) => visit(entry, schema.items[i], `${path}[${i}]`, null, depth + 1))
      }
      case 'object': {
        if (!record(value)) return fail('object')
        const errors = []
        for (const [key, prop] of Object.entries(schema.properties)) {
          if (selected && !selected.has(key)) continue
          if (!Object.hasOwn(value, key) && prop.optional) continue
          // String-valued times require seconds, including zero. Expressions
          // keep their source syntax; inspect only a standalone string literal.
          const timeField = (path === 'hotAttr.animation' && ['aniDelay', 'aniDuration'].includes(key)) || (/^hotAttr\.interactions\[\d+\]$/.test(path) && interactionTimes.has(key))
          if (timeField) {
            if (!duration(value[key])) errors.push(`${path}.${key}: expected a non-negative duration string with s`)
          } else errors.push(...visit(value[key], prop.schema, `${path}.${key}`, null, depth + 1))
          if (/^hotAttr\.interactions\[\d+\]\.expression$/.test(path) && interactionTimes.has(key) && typeof value[key] === 'string') {
            let literal
            try { literal = JSON.parse(value[key]) } catch { /* Dynamic expressions require the host evaluator. */ }
            if (typeof literal === 'string' && !duration(literal)) errors.push(`${path}.${key}: time string literal must use s`)
          }
          if (prop.numeric === 'rgba' && value[key] !== undefined && !rgba(value[key])) errors.push(`${path}.${key}: expected unsigned 0xRRGGBBAA integer`)
        }
        for (const key of selected ?? Object.keys(value)) {
          if (Object.hasOwn(schema.properties, key)) continue
          const indexes = (schema.indexes ?? []).filter(index => !visit(nodes[index.key].kind === 'number' ? Number(key) : key, index.key, path, null, depth + 1).length)
          if (!indexes.length) errors.push(`${path}.${key}: field is not declared for this type`)
          for (const index of indexes) errors.push(...visit(value[key], index.value, `${path}.${key}`, null, depth + 1))
        }
        return errors
      }
      default: throw Error(`Unknown schema kind: ${schema.kind}`)
    }
  }
  const root = attr?.type === 'rResBunch' && attr.bunch === 'rbPage' ? snapshot.rbPage
    : attr?.type === 'rResStyle' && Object.hasOwn(snapshot.styles, attr.styleType) ? snapshot.styles[attr.styleType] : snapshot.hotAttr
  const branchChanged = fields && ((attr?.type === 'rResVar' && fields.includes('varDataType')) || (attr?.type === 'rResExt' && fields.includes('extType')) || (attr?.type === 'rResBunch' && fields.includes('bunch')) || (attr?.type === 'rResStyle' && fields.includes('styleType')))
  return visit(attr, root, 'hotAttr', fields && !branchChanged ? new Set(['type', ...fields]) : null)
}
