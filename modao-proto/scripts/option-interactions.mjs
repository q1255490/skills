// Internal linkage validation; destinations are validated by the plan/host.
export function validateOptionInteractions(attr) {
  const errors = [], cids = new Set()
  if (!Array.isArray(attr.optionData)) return errors
  const groups = new Set((attr.interactions ?? []).map(i => i.subKey).filter(v => typeof v === 'string' && v.trim()))
  function walk(nodes, path) {
    for (const [index, node] of nodes.entries()) {
      const at = `${path}[${index}]`, data = node?.data
      if (!data || !Array.isArray(node.children)) { errors.push(`${at}: incomplete option node`); continue }
      if (data.cid !== undefined) {
        if (typeof data.cid !== 'string' || !data.cid.trim()) errors.push(`${at}: option cid must be non-empty when supplied`)
        else if (cids.has(data.cid)) errors.push(`${at}: duplicate option cid ${data.cid}`)
        else cids.add(data.cid)
      }
      if (typeof data.linkCids !== 'string') errors.push(`${at}: linkCids must be a string`)
      else if (data.linkCids !== '') {
        const seen = new Set()
        for (const group of data.linkCids.split(',')) {
          if (!group.trim() || group !== group.trim()) errors.push(`${at}: empty or padded linkCids group`)
          else if (seen.has(group)) errors.push(`${at}: duplicate linkCids group ${group}`)
          else if (!groups.has(group)) errors.push(`${at}: linkCids group ${group} has no matching interaction subKey`)
          seen.add(group)
        }
      }
      walk(node.children, `${at}.children`)
    }
  }
  walk(attr.optionData, 'optionData')
  for (const field of ['optionDataSelected', 'optionDataDesignUnExpanded']) {
    if (Array.isArray(attr[field])) for (const cid of attr[field]) if (!cids.has(cid)) errors.push(`${field}: unknown option cid ${cid}`)
  }
  return errors
}
