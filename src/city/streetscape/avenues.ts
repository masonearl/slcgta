// Classify by the names in the extract. A clipped road, irregular hillside
// street or missing number must never turn into a synthetic grid line.
export const avenueGrid = /^(?:[A-Z] Street|\d+(?:st|nd|rd|th) Avenue)$/
export const compactStreet = (name: string) =>
  name.replace(/ Street$/, ' St').replace(/ Avenue$/, ' Ave')
    .replace(/ Boulevard$/, ' Blvd').replace(/ Drive$/, ' Dr').replace(/ Road$/, ' Rd')

type Arm = { name: string, dx: number, dz: number, radius: number }
type Node = { x: number, z: number, arms: Arm[] }

export function avenueCorners(roads: number[][][], names: string[], radii: number[]) {
  const nodes = new Map<string, Node>()
  roads.forEach((line, i) => {
    const name = names[i]
    if (!name) return
    line.forEach(([x, z], j) => {
      if (x < 0 || z > 905) return
      const id = x + ',' + z
      if (!nodes.has(id)) nodes.set(id, { x, z, arms: [] })
      for (const p of [line[j - 1], line[j + 1]]) {
        if (!p) continue
        const length = Math.hypot(p[0] - x, p[1] - z)
        if (length < 0.1) continue
        nodes.get(id)!.arms.push({name, dx: (p[0] - x) / length, dz: (p[1] - z) / length,
          radius: Math.abs(radii[i])})
      }
    })
  })
  const corners: { x: number, z: number, a: Arm, b: Arm }[] = []
  for (const { x, z, arms } of nodes.values()) {
    let pair: { a: Arm, b: Arm } | undefined, best = 0
    for (const a of arms) {
      if (!avenueGrid.test(a.name)) continue
      for (const b of arms) {
        if (a.name === b.name) continue
        const cross = Math.abs(a.dx * b.dz - a.dz * b.dx)
        if (cross < 0.48) continue
        const score = cross + (avenueGrid.test(b.name) ? 1 : 0)
        if (score > best) { pair = { a, b }; best = score }
      }
    }
    if (pair) corners.push({ x, z, ...pair })
  }
  return corners
}
