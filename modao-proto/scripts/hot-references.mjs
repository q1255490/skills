// Direct typed references only. Expressions, OWA and runtime aliases need the host.
export function directHotReferences(attr) {
  const refs = []
  const array = value => Array.isArray(value) ? value : []
  const add = (field, key, type, subtype, owner) => {
    if (typeof key === 'string' && key) refs.push({ field, key, type, subtype, owner })
  }
  if (attr.type === 'wImage') add('image', attr.image?.imageRef, 'rResExt', 'extImage')
  if (attr.type === 'wMapView') add('map', attr.map?.mapImageSrc, 'rResExt', 'extImage')
  if (attr.type === 'wCarousel') for (const slide of array(attr.carousel?.slides)) add('carousel', slide?.asset, 'rResExt', 'extImage')
  if (attr.type === 'rResBunch' && attr.bunch === 'rbPage') add('defaultCanvasKey', attr.defaultCanvasKey, 'rResCanvas')
  if (['wBasket', 'wMind'].includes(attr.type)) {
    add('refRBPageKey', attr.refRBPageKey, 'rResBunch', 'rbPage')
    add('refContentKey', attr.refContentKey, 'rResCanvas', undefined, attr.refRBPageKey)
  }
  if (['wTear', 'wSticky'].includes(attr.type)) add('refWCKey', attr.refWCKey, 'widget-or-canvas')
  if (attr.type === 'wCode') {
    for (const field of ['distCodeRefs', 'srcCodeRefs']) for (const key of array(attr[field])) add(field, key, 'rResExt', 'extCode')
    const visit = list => {
      for (const option of array(list)) {
        add('navOptions', option?.codeRef, 'rResExt', 'extCode')
        visit(option?.children)
      }
    }
    visit(attr.navOptions)
  }
  return refs
}
