import * as T from 'three'

// Atlas regions are in pixels, measured from the upper left. All three body
// styles share a trim material, even when they have different instance colors.
export const patches = {
  wheel: [5, 5, 502, 502],
  window: [520, 5, 496, 231],
  front: [520, 245, 496, 208],
  head: [5, 525, 483, 142],
  tail: [5, 681, 483, 146],
  grille: [520, 470, 496, 256],
  bed: [520, 741, 496, 273],
  plate: [6, 845, 332, 167],
  mirror: [351, 845, 137, 85],
  blank: [380, 978, 4, 4],
} as const

let shared: T.MeshStandardMaterial | undefined

export function trimMaterial() {
  if (shared) return shared
  const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .355, metalness: .203, side: T.DoubleSide })
  if (typeof document === 'undefined') return mat
  const context = () => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 1024
    return canvas.getContext('2d')!
  }
  const c = context(), lit = context()
  c.fillStyle = '#17191c'
  c.fillRect(0, 0, 1024, 1024)
  c.fillStyle = '#ffffff'
  c.fillRect(350, 946, 151, 76)
  lit.fillStyle = '#000000'
  lit.fillRect(0, 0, 1024, 1024)

  function rect(color: string | CanvasGradient, x: number, y: number, w: number, h: number) {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  function disk(color: string | CanvasGradient, r: number, x = 0, y = 0) {
    c.fillStyle = color
    c.beginPath()
    c.arc(x, y, r, 0, 2 * Math.PI)
    c.fill()
  }
  function line(color: string | CanvasGradient, width: number, ...points: [number, number][]) {
    c.beginPath()
    for (const [x, y] of points) c.lineTo(x, y)
    c.lineWidth = width
    c.strokeStyle = color
    c.stroke()
  }
  function shine(x: number, y: number, w: number, h: number, ...stops: string[]) {
    const gradient = c.createLinearGradient(x, y, x + w, y + h)
    stops.forEach((tone, i) => gradient.addColorStop(i / (stops.length - 1), tone))
    return gradient
  }
  // Deep-dish split spokes, vented rotors, bolts and a beveled rubber sidewall.
  c.save()
  c.translate(256, 256)
  const rubber = c.createRadialGradient(0, 0, 157, 0, 0, 253)
  for (const [i, tone] of ['#101012', '#38393c', '#28282a', '#202124', '#111214'].entries()) rubber.addColorStop(i / 4, tone)
  disk(rubber, 254)
  for (let i = 0; i < 124; i++) {
    line('#3f3f42', 2, [226, 0], [248, 4])
    c.rotate(Math.PI * 2 / 124)
  }
  c.fillStyle = '#535459'
  c.font = 'bold 18px Arial,sans-serif'
  for (let i = 0; i < 4; i++) {
    c.save()
    c.rotate(-.291)
    for (const letter of ['T', 'O', 'U', 'R', 'I', 'N', 'G']) {
      c.fillText(letter, 0, -201)
      c.rotate(.079)
    }
    c.restore()
    c.rotate(Math.PI / 2)
  }
  const alloy = shine(-161, -161, 316, 323, '#6b7176', '#faf9f5', '#60636a', '#323741', '#c5c7c6', '#71777f')
  disk(alloy, 171)
  disk('#474a54', 159)
  disk('#0d1219', 154)
  disk(shine(-125, -126, 256, 252, '#3b4047', '#7b7d80', '#34353b'), 132)
  for (let i = 0; i < 37; i++) {
    disk('#272a30', 3.8, 121, 0)
    disk('#303840', 3, 103, 5)
    c.rotate(Math.PI * 2 / 37)
  }
  disk('#2b3035', 74)
  // A balancing mark moves with the rim. A static brake caliper baked
  // into this rotating texture would orbit with the spokes.
  rect('#ecdcb3', -27, -176, 54, 8)
  rect('#d9c393', -27, -189, 22, 6)
  for (let i = 0; i < 5; i++) {
    for (const s of [-1, 1]) {
      line('#3d4249', 21, [s * 15, -21], [s * 18, -82], [s * 44, -155])
      line(alloy, 12, [s * 13, -22], [s * 15, -83], [s * 43, -158])
    }
    c.rotate(Math.PI * 2 / 5)
  }
  disk(alloy, 43)
  disk('#252b31', 22)
  disk('#a5a6a7', 15)
  for (let i = 0; i < 5; i++) {
    disk('#222528', 6, 32, 0)
    disk('#b1b3b9', 3.5, 32, 1)
    c.rotate(Math.PI * 2 / 5)
  }
  c.restore()
  // The opaque, tinted panes have a subtle interior silhouette and sky gradient.
  for (const [x, y, w, h] of [patches.window, patches.front]) {
    c.save()
    c.translate(x, y)
    c.beginPath()
    c.rect(0, 0, w, h)
    c.clip()
    rect(shine(0, 0, 0, h, '#1c2936', '#596e80', '#3e4d5f', '#16212e', '#212833'), 0, 0, w, h)
    const seats = patches.window[1] === y ? [0] : [-1, 1]
    for (const s of seats) {
      c.fillStyle = '#101b2887'
      c.beginPath()
      c.roundRect(213 + 128 * s, 83, 73, 61, 13)
      c.fill()
      c.beginPath()
      c.roundRect(179 + 130 * s, 148, 136, 91, 32)
      c.fill()
    }
    line('#a2bdd415', 46, [89, h], [286, -11])
    line('#bacee11a', 8, [135, h], [333, -11])
    line('#aec9df1f', 13, [0, h * .49], [w * .53, h * .417], [w, h * .44])
    c.strokeStyle = '#161919'
    c.lineWidth = 13
    c.strokeRect(0, 0, w, h)
    c.restore()
  }
  rect(shine(355, 855, 104, 73, '#a2c2d8', '#5c778d', '#36424c'), ...patches.mirror)

  // Only the narrow LED ribbons are emissive. Lens and reflector remain lit
  // by the city so they pick up changes in the daylight.
  for (const rear of [false, true]) {
    const [x, y, w, h] = rear ? patches.tail : patches.head
    const light = rear ? '#ff371f' : '#efffff'
    const reflect = rear ? '#ed351f' : '#d9e7f1'
    rect(shine(x, y, 0, h, '#2f3139', rear ? '#81100d' : '#3b444d', '#11131c'), x, y, w, h)
    for (let i = 0; i < 5; i++) {
      const a = x + 59 + i * 82, b = y + h * .536
      disk('#10151b', 37, a, b)
      disk(shine(a, b - 27, 0, 57, '#262328', reflect, '#303240'), 29, a, b)
      disk(light, 13, a, b)
    }
    line(light, 16, [x + 16, y + 24], [x + w - 16, y + 24], [x + w - 16, y + 97], [x + w - 103, y + 116])
    line(reflect, 5, [x + 16, y + 114], [x + w - 114, y + 114])
    lit.strokeStyle = rear ? '#f20500' : '#bdedff'
    lit.lineWidth = 15
    lit.beginPath()
    lit.moveTo(x + 16, y + 24)
    lit.lineTo(x + w - 16, y + 24)
    lit.lineTo(x + w - 16, y + 97)
    lit.lineTo(x + w - 103, y + 116)
    lit.stroke()
    rect(rear ? '#f64615' : '#fea53d', x + w - 65, y + 39, 32, 53)
  }
  rect('#131822', ...patches.grille)
  for (let i = 0; i < 23; i++) for (let j = 0; j < 11; j++) {
    const x = 533 + 21 * i + 9 * (j % 2), y = 483 + 23 * j
    line('#42484d', 3, [x - 8, y - 5], [x, y + 4], [x + 9, y - 5])
  }
  for (let i = 0; i < 5; i++) rect(shine(0, 505 + i * 46, 0, 8, '#a1aab2', '#303238'), 521, 505 + i * 46, 491, 9)
  rect('#24272d', ...patches.bed)
  for (let i = 0; i < 22; i++) rect(shine(531 + i * 22, 0, 12, 0, '#11141a', '#41454b', '#1a1c21'), 531 + i * 22, 749, 12, 253)
  rect('#f7eddd', ...patches.plate)
  line('#db7e42', 20, [8, 929], [54, 883], [96, 914], [217, 950], [284, 885], [333, 922])
  c.textAlign = 'center'
  c.fillStyle = '#8e3727'
  c.font = 'bold 35px Georgia,serif'
  c.fillText('UTAH', 172, 884)
  c.fillStyle = '#173250'
  c.font = '900 83px Arial,sans-serif'
  c.fillText('SLC 801', 172, 971, 313)
  c.font = 'bold 18px Arial,sans-serif'
  c.fillText('S A L T   L A K E   C I T Y', 172, 1000)

  function map(ctx: CanvasRenderingContext2D) {
    const tex = new T.CanvasTexture(ctx.canvas)
    tex.colorSpace = T.SRGBColorSpace
    tex.anisotropy = 4
    return tex
  }
  mat.map = map(c)
  mat.emissiveMap = map(lit)
  mat.emissive.setHex(0xffffff)
  mat.emissiveIntensity = 1.37
  // A low-resolution scalar map keeps rubber matte and windows glossy without
  // adding draw calls or carrying another full-size texture.
  const surface = document.createElement('canvas')
  surface.width = surface.height = 64
  const roughness = surface.getContext('2d')!
  roughness.scale(1 / 16, 1 / 16)
  roughness.fillStyle = '#818181'
  roughness.fillRect(0, 0, 1024, 1024)
  roughness.fillStyle = '#262626'
  roughness.fillRect(...patches.window)
  roughness.fillRect(...patches.front)
  roughness.fillStyle = '#343434'
  roughness.fillRect(...patches.head)
  roughness.fillRect(...patches.tail)
  roughness.fillStyle = '#c1c1c1'
  roughness.fillRect(...patches.wheel)
  roughness.fillStyle = '#545454'
  roughness.beginPath()
  roughness.arc(256, 256, 182, 0, Math.PI * 2)
  roughness.fill()
  mat.roughness = .94
  mat.roughnessMap = new T.CanvasTexture(surface)
  return shared = mat
}
