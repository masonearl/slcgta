import * as THREE from 'three'
import { bronze, gold, Masonry, shade, stone, trim } from './masonry'

type Draw = CanvasRenderingContext2D

function graphic(width: number, height: number, draw: (ctx: Draw) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  draw(canvas.getContext('2d')!)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

function star(ctx: Draw, x: number, y: number, r: number) {
  ctx.fillStyle = '#fff'
  ctx.beginPath()
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5
    const radius = i % 2 ? r * 0.4 : r
    ctx.lineTo(x + radius * Math.sin(a), y - radius * Math.cos(a))
  }
  ctx.fill()
}

function starsAndStripes(ctx: Draw) {
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, 512, 300)
  ctx.fillStyle = '#b3223d'
  for (let i = 0; i < 13; i += 2) ctx.fillRect(0, i * 300 / 13, 512, 300 / 13)
  ctx.fillStyle = '#293665'
  ctx.fillRect(0, 0, 210, 162)
  for (let j = 0; j < 9; j++) {
    for (let i = 0; i < 6 - j % 2; i++) star(ctx, (i + 0.5 + j % 2 / 2) * 35, j * 16 + 16, 9)
  }
}

function beehiveFlag(ctx: Draw) {
  const navy = '#071f45'
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, 512, 300)
  ctx.fillStyle = navy
  ctx.fill(new Path2D('M0 0H512V138L447 72L389 121L340 75L256 142L169 75L123 121L65 72L0 138Z'))
  ctx.fillStyle = '#ce3037'
  ctx.fill(new Path2D('M0 191H183L256 220L328 191H512V300H0Z'))
  ctx.fillStyle = navy
  ctx.lineWidth = 8
  ctx.strokeStyle = '#f3b844'
  const hex = new Path2D('M256 44L345 96V198L256 250L167 198V96Z')
  ctx.fill(hex)
  ctx.stroke(hex)
  ctx.fillStyle = '#f3b844'
  for (let i = 0; i < 7; i++) {
    const w = 48 + 60 * Math.sqrt(i / 6)
    ctx.beginPath()
    ctx.roundRect(256 - w / 2, 90 + i * 14, w, 12, 6)
    ctx.fill()
  }
  ctx.fillStyle = navy
  ctx.beginPath()
  ctx.arc(256, 172, 10, Math.PI, 2 * Math.PI)
  ctx.fill()
  ctx.fillRect(246, 171, 20, 15)
  star(ctx, 256, 208, 18)
}

function plaza(m: Masonry) {
  const hive = m.lathe([
    [0.84, 0], [0.84, 0.18], [0.75, 0.24], [0.86, 0.32], [0.82, 0.52],
    [0.74, 0.58], [0.82, 0.66], [0.76, 0.85], [0.65, 0.88], [0.69, 0.98],
    [0.57, 1.17], [0.48, 1.19], [0.49, 1.28], [0.33, 1.44], [0, 1.52],
  ], 24)
  for (const x of [-7, 7]) {
    m.box(x, 0.21, 60, 2.46, 0.48, 2.46, shade)
    m.box(x, 1.06, 60, 2.24, 1.32, 2.24, stone)
    m.box(x, 1.78, 60, 2.38, 0.22, 2.38, trim)
    m.box(x, 1.2, 61.13, 1.17, 0.85, 0.07, bronze)
    m.box(x, 1.2, 61.17, 1.09, 0.77, 0.02, 0x625647)
    m.mesh(hive, 0x45403a, x, 1.87, 60)
    m.orb(x, 2.08, 60.79, 0.18, 0.27, 0.12, 0x171717)
  }
  const base = m.lathe([[0.91, 0], [0.91, 0.38], [0.78, 0.42], [0.78, 0.81], [0, 0.81]])
  const staff = m.lathe([[0.34, 0.79], [0.34, 1.11], [0.17, 1.21], [0.09, 24.8]], 12)
  m.mesh(base, stone, 0, 0, 60)
  m.mesh(staff, bronze, 0, 0, 60)
  m.orb(0, 24.82, 60, 0.17, 0.17, 0.17, gold)
}

export function addOrnament(m: Masonry) {
  plaza(m)
  if (typeof document === 'undefined') return
  const text = graphic(1024, 80, ctx => {
    ctx.font = '64px Georgia, serif'
    ctx.textAlign = 'center'
    ctx.fillStyle = '#fffdf3'
    ctx.fillText('·  S T A T E   O F   U T A H  ·', 512, 66)
    ctx.fillStyle = '#736f66'
    ctx.fillText('·  S T A T E   O F   U T A H  ·', 512, 63)
  })
  const inscription = new THREE.Mesh(new THREE.PlaneGeometry(12.2, 0.9),
    new THREE.MeshStandardMaterial({ map: text, transparent: true, depthWrite: false }))
  inscription.position.set(0, 21.55, 32.13)
  m.group.add(inscription)
  for (const side of [-1, 1]) {
    const copy = inscription.clone()
    copy.rotation.y = side * Math.PI / 2
    copy.position.set(side * 62.65, 21.55, 0)
    m.group.add(copy)
  }

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const usa = graphic(512, 300, starsAndStripes)
  const utah = graphic(512, 300, beehiveFlag)
  function flag(x: number, y: number, z: number, size: number, map: THREE.Texture) {
    const cloth = new THREE.PlaneGeometry(4.2, 2.4, 24, 3)
    const mesh = new THREE.Mesh(cloth, new THREE.MeshStandardMaterial({
      map, side: THREE.DoubleSide, roughness: 0.85,
    }))
    mesh.position.set(x + 2.1 * size, y, z)
    mesh.scale.setScalar(size)
    cloth.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 3)
    const { position, uv } = cloth.attributes
    const ripple = (t: number) => {
      for (let i = 0; i < position.count; i++) {
        const u = uv.getX(i)
        const v = uv.getY(i)
        const phase = x + y + 9 * u - 4 * t + v
        position.setZ(i, u * (0.5 * Math.sin(phase) + 0.1 * Math.cos(phase * 2.5)))
        position.setY(i, 2.4 * (v - 0.5) + u * (0.14 * Math.sin(phase) - 0.3))
      }
      position.needsUpdate = true
      cloth.computeVertexNormals()
    }
    ripple(0)
    if (!reducedMotion) mesh.onBeforeRender = () => ripple(performance.now() / 1000)
    m.group.add(mesh)
  }
  for (const x of [-51, 51]) {
    m.box(x, 28.25, 17, 0.12, 10.5, 0.12, bronze)
    m.orb(x, 33.55, 17, 0.16, 0.16, 0.16, gold)
    flag(x, 32, 17, 1, x < 0 ? usa : utah)
  }
  flag(0, 22.71, 60, 1.43, usa)
  flag(0, 19.17, 60, 1.12, utah)
}
