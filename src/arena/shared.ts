import * as T from 'three'

export type Sport = 'basketball' | 'hockey'
export type Score = { home: number, away: number, seconds: number }
export const feet = .3048
export const circle = Math.PI * 2

export function layout(sport: Sport) {
  const hockey = sport === 'hockey'
  return {
    hockey, home: hockey ? 'UTAH MAMMOTH' : 'UTAH JAZZ',
    accent: hockey ? '#80cff9' : '#b3a1ff', ink: hockey ? '#11263e' : '#47239a',
    x: (hockey ? 100 : 47) * feet, z: (hockey ? 42.5 : 25) * feet,
    goal: (hockey ? 89 : 41.75) * feet,
    period: hockey ? 1200 : 720,
  }
}
export type Layout = ReturnType<typeof layout>

export function rng(seed: number) {
  return () => ((seed = Math.imul(1664525, seed) + 1013904223 | 0) >>> 0) / 4294967296
}

export function artwork(w: number, h: number) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return { ctx, map }
}

export function label(ctx: CanvasRenderingContext2D, text: string, color: string, size: number, x: number, y: number, width: number) {
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = color
  // Paint in a larger local coordinate system for crisp text on a metre-scaled canvas.
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(size / 100, size / 100)
  ctx.font = '900 100px "Arial Black",Arial,sans-serif'
  ctx.fillText(text, 0, 0, width * 100 / size)
  ctx.restore()
}

export function clock(seconds: number) {
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
}

// A perimeter parameterized by distance keeps risers, seats and LED strips aligned.
export function ring(x: number, z: number, r: number) {
  const a = x - r, b = z - r, arc = r * Math.PI / 2
  const half = (a + b) * 2 + arc * 2
  const point = (d: number): [number, number] => {
    d %= 2 * half
    const s = d >= half ? -1 : 1
    let u = d % half
    if (u < 2 * a) return [(u - a) * s, -z * s]
    u -= 2 * a
    if (u < arc) return [(a + r * Math.sin(u / r)) * s, (-b - r * Math.cos(u / r)) * s]
    u -= arc
    if (u < b * 2) return [x * s, (u - b) * s]
    u -= 2 * b
    return [(a + r * Math.cos(u / r)) * s, (b + r * Math.sin(u / r)) * s]
  }
  return { length: half * 2, point }
}

export function band(scene: T.Scene, path: ReturnType<typeof ring>, y: number, h: number, mat: T.Material, n = 192) {
  const geometry = new T.PlaneGeometry(1, h, n, 1)
  const p = geometry.getAttribute('position')
  for (let i = 0; i <= n; i++) {
    const [x, z] = path.point(i * path.length / n)
    p.setXYZ(i, x, y + h, z)
    p.setXYZ(i + n + 1, x, y, z)
  }
  geometry.computeVertexNormals()
  mat.side = T.DoubleSide
  scene.add(new T.Mesh(geometry, mat))
}

export function ribbon(scene: T.Scene, path: ReturnType<typeof ring>, y: number, h: number, map: T.Texture, unitWidth: number) {
  map.wrapS = T.RepeatWrapping
  map.repeat.x = Math.round(path.length / unitWidth)
  const mat = new T.MeshBasicMaterial({ map, toneMapped: false })
  band(scene, path, y, h, mat)
  mat.side = T.FrontSide
}
