import * as T from 'three'
import { Parts, material, type Point, contactShadow } from '../game/geometry'
import { artwork, band, circle, feet, label, type Layout, ribbon, ring, rng } from './shared'

function floor(scene: T.Scene, l: Layout) {
  const { x, z, hockey, ink, goal } = l
  const { map, ctx: c } = artwork(3072, 1536)
  const random = rng(710)
  const W = hockey ? x * 2 + .4 : 36
  const H = hockey ? z * 2 + .4 : 20
  c.translate(1536, 768)
  c.scale(3072 / W, 1536 / H)
  const line = (color: string, w: number, ...pts: [number, number][]) => {
    c.beginPath()
    for (const [a, b] of pts) c.lineTo(a, b)
    c.lineWidth = w
    c.strokeStyle = color
    c.stroke()
  }
  const arc = (color: string, w: number, a: number, b: number, r: number, start = 0, end = circle) => {
    c.beginPath()
    c.arc(a, b, r, start, end)
    if (w === 0) {
      c.fillStyle = color
      c.fill()
    } else {
      c.lineWidth = w
      c.strokeStyle = color
      c.stroke()
    }
  }
  if (hockey) {
    const red = '#d84254', blue = '#245197'
    c.beginPath()
    c.roundRect(-x - .08, -z - .08, x * 2 + .16, z * 2 + .16, feet * 28)
    c.clip()
    c.fillStyle = '#e3f3ff'
    c.fillRect(-W / 2, -H / 2, W, H)
    line(red, feet, [0, -z], [0, z])
    c.setLineDash([.16, .17])
    line('#fafeff', .14, [0, -z], [0, z])
    c.setLineDash([])
    arc(blue, .071, 0, 0, feet * 15)
    for (const s of [-1, 1]) {
      c.save()
      c.rotate(s < 0 ? Math.PI : 0)
      line(blue, feet, [25 * feet, -z], [25 * feet, z])
      line(red, .066, [goal, -z], [goal, z])
      for (const t of [-1, 1]) {
        line(red, .065, [goal, 11 * feet * t], [x, 14 * feet * t])
        const a = goal - 20 * feet, b = t * 22 * feet
        arc(red, .065, a, b, feet * 15)
        arc(red, 0, a, b, .305)
        arc(red, 0, 20 * feet, b, .305)
        for (const i of [-1, 1]) for (const j of [-1, 1]) {
          line(red, .057, [a + .6 * i, b + 1.13 * j], [a + .6 * i, b + .47 * j], [a + 1.71 * i, b + .47 * j])
          line(red, .057, [a + .78 * i, b + 4.515 * j], [a + .78 * i, b + 5.1 * j])
        }
      }
      c.beginPath()
      c.moveTo(goal, -1.22)
      c.lineTo(goal - 1.37, -1.22)
      c.quadraticCurveTo(goal - 2.27, 0, goal - 1.37, 1.22)
      c.lineTo(goal, 1.22)
      c.fillStyle = '#84cbef'
      c.fill()
      c.strokeStyle = red
      c.lineWidth = .065
      c.stroke()
      label(c, 'DELTA CENTER', '#627fa0', .81, 3.74, 10.4, 5.6)
      c.restore()
    }
    // Cross-cut skate marks and the cool white reflections of the overhead lamps.
    for (let i = 0; i < 10000; i++) {
      const a = random() * W - W / 2, b = random() * H - H / 2
      line(i % 3 ? '#ffffff68' : '#638bbb1f', .017, [a, b], [a + random() * 4 - 2, b + random() * 3 - 1.5])
    }
  } else {
    c.fillStyle = '#16102f'
    c.fillRect(-18, -10, 36, 20)
    c.save()
    c.beginPath()
    c.rect(-x, -z, 2 * x, 2 * z)
    c.clip()
    for (let b = -z; b < z; b += .088) {
      for (let a = -x - random(); a < x;) {
        const w = .9 + random() * 1.7
        const tone = 66 + random() * 14
        c.fillStyle = 'hsl(' + (32 + random() * 4) + ' 67% ' + tone + '%)'
        c.fillRect(a, b, w + .004, .092)
        c.fillStyle = '#572c0f29'
        c.fillRect(a, b, w, .008)
        c.fillRect(a, b, .009, .087)
        for (let j = 0; j < 4; j++) c.fillRect(a + random() * .3, b + random() * .085, w * random(), .003)
        a += w
      }
    }
    c.restore()
    const stripe = '#2c174c'
    c.strokeStyle = '#ffffff'
    c.lineWidth = .057
    c.strokeRect(-x, -z, x * 2, z * 2)
    line(stripe, .057, [0, -z], [0, z])
    for (const s of [-1, 1]) {
      c.save()
      c.rotate(s < 0 ? Math.PI : 0)
      const lane = 8 * feet, ft = x - 19 * feet, corner = 22 * feet, radius = 23.75 * feet
      const theta = Math.asin(corner / radius)
      const dx = goal - Math.cos(theta) * radius
      arc(stripe, .056, goal, 0, radius, Math.PI - theta, Math.PI + theta)
      for (const i of [-1, 1]) {
        line(stripe, .056, [dx, i * corner], [x, i * corner])
        line(stripe, .056, [x - 28 * feet, i * z], [x - 28 * feet, i * (z - .92)])
        for (const v of [7, 8, 11, 14]) line(stripe, .058, [x - v * feet, i * lane], [x - v * feet, i * (lane + .23)])
      }
      arc(stripe, .055, ft, 0, feet * 6)
      c.fillStyle = ink
      c.fillRect(ft, -lane, x - ft, lane * 2)
      c.strokeStyle = '#ffffff'
      c.lineWidth = .057
      c.strokeRect(ft, -lane, x - ft, lane * 2)
      c.setLineDash([.29, .25])
      arc('#ffffff', .055, ft, 0, feet * 6, -Math.PI / 2, Math.PI / 2)
      c.setLineDash([])
      arc('#ffffff', .055, goal, 0, feet * 4, Math.PI / 2, Math.PI * 1.5)
      line('#ffffff', .056, [goal + .38, -.91], [goal + .38, .91])
      label(c, 'DELTA CENTER', stripe, .46, 3.4, 6.83, 4.35)
      label(c, 'S A L T    L A K E    C I T Y', '#efedff', .41, 3.52, 8.23, 8.1)
      c.rotate(-Math.PI / 2)
      for (const j of [-1, 1]) label(c, j === 1 ? 'UTAH' : 'JAZZ', '#fcfaff', .92, j * 4.11, x + .78, 5)
      c.restore()
    }
  }
  // A neutral centre medallion with our own polygonal Wasatch silhouette.
  const r = hockey ? 3.74 : feet * 6
  arc(ink, 0, 0, 0, r)
  arc('#ffffff', .049, 0, 0, r * .94)
  c.save()
  c.scale(r, r)
  c.beginPath()
  for (const [a, b] of [[-.82, -.05], [-.39, -.44], [-.24, -.34], [.06, -.69], [.48, -.22], [.58, -.3], [.8, -.05], [.34, -.14], [.11, -.39], [-.06, -.19], [-.39, -.31]]) c.lineTo(a, b)
  c.fillStyle = l.accent
  c.fill()
  label(c, 'UTAH', '#ffffff', .51, 0, .215, 1.38)
  label(c, hockey ? 'M A M M O T H' : 'J A Z Z', l.accent, .173, 0, .546, 1.18)
  c.restore()
  // Broken highlights along the polish under the light banks.
  for (const i of [-1, 1]) for (let j = -4; j <= 4; j++) {
    const a = j * W * .091
    const b = i * H * .3
    const gradient = c.createRadialGradient(a, b, 0, a, b, W * .06)
    gradient.addColorStop(0, '#fffef953')
    gradient.addColorStop(1, '#fffef900')
    c.fillStyle = gradient
    c.fillRect(a - 4, b - 4, 8, 8)
  }
  const floor = new T.Mesh(new T.PlaneGeometry(W, H).rotateX(-Math.PI / 2),
    new T.MeshStandardMaterial({ map, roughness: hockey ? .36 : .43, alphaTest: .5 }))
  floor.receiveShadow = true
  scene.add(floor)
}

function rink(scene: T.Scene, l: Layout, p: Parts, net: number[]) {
  const { x, z, goal } = l
  const path = ring(x, z, feet * 28)
  const { ctx, map } = artwork(2048, 128)
  ctx.fillStyle = '#f3f6fa'
  ctx.fillRect(0, 0, 2048, 128)
  for (const [i, ad] of ['DELTA CENTER', 'UTAH MAMMOTH', 'SALT LAKE CITY', 'WASATCH'].entries()) {
    label(ctx, ad, ['#384466', '#1478a5', '#33466a', '#ae3746'][i], 61, i * 512 + 256, 63, 440)
  }
  ribbon(scene, path, .155, .89, map, 21)
  band(scene, ring(x + .04, z + .04, feet * 28 + .04), .151, .892, material(0xd4e2ea))
  band(scene, path, -.05, .208, material(0xffc32d))
  band(scene, path, 1.04, .033, material(0x162233))
  const glass = new T.MeshPhongMaterial({ color: 0xa8def6, transparent: true, opacity: .109, depthWrite: false })
  band(scene, path, 1.07, 1.99, glass)
  const trim = material(0xa6b9c9, .4, .31)
  const frame = material(0xe32723, .4)
  const white = material(0xf4f6fa)
  const black = material(0x151722)
  const n = Math.ceil(path.length / 2.06)
  for (let i = 0; i < n; i++) {
    const [a, b] = path.point(i * path.length / n)
    p.box(trim, .022, 2, .022, a, 2.07, b)
  }
  for (const s of [-1, 1]) {
    const a = s * goal
    for (const i of [-1, 1]) {
      p.line(frame, .035, [[a, .024, .914 * i], [a, 1.22, .914 * i]], 1)
      p.line(white, .033, [[a, .03, i * .914], [a + s * .758, .03, i * .836], [a + s * 1.01, .03, 0]])
      p.line(frame, .025, [[a, 1.22, i * .914], [a + s * .46, 1.22, i * .781], [a + s * .61, 1.22, 0]])
      for (let j = 0; j < 20; j++) {
        const t = j / 20
        const h = .035 + t * 1.18
        const b = a + s * (1 - .4 * t)
        net.push(a, h, i * .914, b, h, i * .81, b, h, i * .81, b, h, 0)
        net.push(a + s * t, .035, i * (.914 - t * .104), a + s * t * .6, 1.22, i * (.914 - t * .104))
        net.push(a + s, .035, i * t * .81, a + s * .6, 1.22, i * t * .81)
      }
    }
    p.line(frame, .035, [[a, 1.22, -.92], [a, 1.22, .92]], 1)
    p.line(white, .028, [[a + s, .028, 0], [a + s * .61, 1.22, 0]], 1)
    p.box(black, .095, .079, .14, a + s * .52, 1.15, 0)
  }
}

function hoops(scene: T.Scene, l: Layout, p: Parts, net: number[]) {
  const frame = material(0x171626)
  const pad = material(0x2c185f)
  const white = material(0xffffff)
  const hoop = material(0xf45114, .37, .26)
  const glass = new T.MeshPhongMaterial({ color: 0xc4e4ff, transparent: true, opacity: .17, depthWrite: false })
  const { ctx, map } = artwork(128, 96)
  const digits = new T.MeshBasicMaterial({ map, toneMapped: false })
  for (const s of [-1, 1]) {
    const g = s * l.goal, a = g + s * .38, b = s * 16.84
    const shadow = contactShadow(4.8, 2.28, 3.4, .78)
    shadow.position.x = b
    scene.add(shadow)
    p.box(frame, 2.22, .74, 1.121, b, .38, 0, .045)
    p.box(pad, .124, .91, 1.22, b - s * 1.109, .471, 0, .06)
    p.box(pad, .67, 2.531, 1.023, b - s * .622, 1.322, 0, .042, -s * .226)
    p.box(frame, .224, 1.699, .328, b + s * .32, 1.655, 0, .016, s * .56)
    p.box(frame, 3.482, .247, .336, a + s * 1.689, 2.968, 0, .026, -s * .318)
    p.box(pad, 2.66, .195, .404, a + s * 1.338, 2.751, 0, .05, -s * .318)
    p.box(frame, .142, 1.37, .128, a + s * .315, 3.75, 0)
    p.box(frame, .421, .437, .543, a + s * .315, 4.332, 0, .022)
    for (const face of [-1, 1]) {
      p.add(new T.PlaneGeometry(.48, .389).rotateY(face * Math.PI / 2), digits, a + s * .315 + face * .216, 4.332, 0)
      p.add(new T.PlaneGeometry(.393, .347).rotateY(face === 1 ? 0 : Math.PI), digits, a + s * .315, 4.332, face * .279)
    }
    p.box(glass, .025, 1.067, 1.829, a, 3.431, 0)
    for (const side of [-1, 1]) {
      p.box(white, .046, 1.083, .039, a, 3.431, side * .899)
      p.box(white, .046, .456, .042, a, 3.278, side * .297)
      p.box(white, .046, .04, .62, a, 3.278 + side * .206, 0)
      p.box(white, .046, .043, 1.83, a, 3.43 + side * .516, 0)
      p.line(frame, .023, [[a + s * .089, 3.19, side * .727], [a + s * .81, 3.31, 0]], 1)
    }
    p.box(frame, .102, .081, 1.87, a, 2.892, 0, .025)
    p.add(new T.TorusGeometry(.238, .011, 6, 40).rotateX(Math.PI / 2), hoop, g, 3.05, 0)
    p.box(hoop, .16, .05, .16, g + s * .307, 3.048, 0)
    function knot(r: number, i: number, y: number): Point {
      return [g + r * Math.cos(i * circle / 14), y, r * Math.sin(i * circle / 14)]
    }
    for (let i = 0; i < 14; i++) {
      for (let j = 0; j < 6; j++) {
        const r = [ .231, .218, .185, .151, .136, .139, .144 ]
        const k = i + (j % 2) * .5
        const a = knot(r[j], k, 3.05 - j * .076)
        for (const sign of [-1, 1]) net.push(...a, ...knot(r[j + 1], k + sign * .5, 3.05 - (j + 1) * .076))
      }
    }
  }
  let drawn = -1
  return (remaining: number) => {
    if (drawn === remaining) return
    drawn = remaining
    ctx.fillStyle = '#080a15'
    ctx.fillRect(0, 0, 128, 96)
    label(ctx, String(remaining), '#ff552e', 94, 64, 55, 127)
    map.needsUpdate = true
  }
}

export function buildSurface(scene: T.Scene, l: Layout) {
  floor(scene, l)
  const p = new Parts()
  const net: number[] = []
  const countdown = l.hockey ? rink(scene, l, p, net) : hoops(scene, l, p, net)
  scene.add(p.build())
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(net, 3))
  scene.add(new T.LineSegments(geometry, new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: l.hockey ? .58 : .96 })))
  return countdown
}
