import * as T from 'three'
import { Parts, material } from '../game/geometry'
import { artwork, label, type Layout, rng } from './shared'

// Team benches and the court officials are part of the static interior. Their
// clothes are baked to vertex colors so the sideline only costs one lit draw.
export function sidelines(scene: T.Scene, l: Layout) {
  const p = new Parts()
  const random = rng(1457)
  const black = material(0x151725), slacks = material(0x2a3449)
  const white = material(0xeeeeee), navy = material(0x1f2042), red = material(0xcb2525)
  const silver = material(0x8d929a), tan = material(0xc0936d)
  const skins = [0x8e5431, 0xeab890, 0xa66f4e, 0x5d3f2c, 0xecac80].map(c => material(c))
  const hair = [0x251e26, 0x58453a, 0x26232a, 0x936c46].map(c => material(c))
  const purple = material(l.hockey ? 0x182538 : 0x452092)
  const accent = material(l.hockey ? 0x88d5fa : 0xa593dc)
  const z = -l.z - (l.hockey ? .84 : 1.927)
  const width = l.hockey ? 9.09 : 6.517
  function seated(x: number, jersey: T.Material, piping: T.Material, coach = false) {
    const skin = skins[Math.floor(random() * skins.length)]
    const cut = hair[Math.floor(random() * hair.length)]
    const h = (random() - .48) * .091 + (l.hockey ? .19 : 0)
    const lean = random() * .105
    const a = .492 + h
    p.box(black, .492, .481, .451, x, a - .263, z)
    p.box(navy, .472, .452, .051, x, a + .213, z - .195)
    p.add(new T.CylinderGeometry(.246, .211, .551, 9).scale(1, 1, .721).rotateX(lean), jersey, x, a + .274, z + .065)
    p.add(new T.CylinderGeometry(.225, .22, .071, 9).scale(1, 1, .78), piping, x, a + .118, z + .064)
    p.add(new T.SphereGeometry(.127, 9, 7).scale(.91, 1.226, 1), skin, x, a + .69, z + .103 + lean)
    p.add(new T.SphereGeometry(l.hockey && !coach ? .139 : .12, 9, 6).scale(1, .862, 1.069), l.hockey && !coach ? jersey : cut, x, a + .769, z + .078 + lean)
    for (const side of [-1, 1]) {
      const u = x + .196 * side
      const front = z + .315 + lean
      p.line(jersey, .073, [[u, a + .493, z + .082], [u + side * .038, a + .22, front]], 1)
      p.line(piping, .063, [[u + side * .038, a + .22, front], [u - .068 * side, a + .167, z + .522]], 1)
      p.add(new T.SphereGeometry(.068, 7, 5), l.hockey ? black : skin, u - .068 * side, a + .157, z + .522)
      p.line(coach ? slacks : jersey, .094, [[x + .121 * side, a + .046, z + .111], [u, a + .075, z + .457]], 1)
      p.line(coach ? slacks : skin, .071, [[u, a + .088, z + .446], [u, .091, z + .486]], 1)
      p.box(coach ? black : white, .116, .103, .253, u, .056, z + .566)
    }
  }
  for (const s of [-1, 1]) {
    const center = s * (l.hockey ? 7.14 : 8.639)
    const count = l.hockey ? 13 : 9
    for (let j = 0; j < count; j++) {
      const coach = j < 2
      const x = center + s * (j - count / 2) * .657
      seated(x, coach ? black : s === 1 ? white : purple, coach ? slacks : s === 1 ? red : accent, coach)
      if (l.hockey && j >= 2) p.line(black, .019, [[x - .238, .206, z + .439], [x + .32, 1.971, z + .399]], 1)
    }
    if (l.hockey) {
      p.box(navy, width, 1.454, .112, center, .727, z - .48)
      p.box(silver, width, .056, .128, center, 2.124, z - .48)
      for (const side of [-1, 1]) p.box(silver, .063, 2.145, .056, center + side * width / 2, 1.069, z - .48)
    }
  }
  if (!l.hockey) {
    p.box(black, 8.64, .806, .584, 0, .407, z + .653)
    for (let i = -4; i <= 4; i++) {
      seated(i * .86, i % 2 === 0 ? slacks : navy, i % 2 === 0 ? navy : slacks, true)
      p.box(black, .326, .216, .035, i * .86, .966, z + .695)
      p.box(silver, .082, .149, .117, i * .86, .839, z + .695)
      p.add(new T.CylinderGeometry(.038, .033, .143, 7), i % 2 ? white : tan, i * .86 + .229, .882, z + .633)
    }
    const { ctx: c, map } = artwork(1024, 96)
    c.fillStyle = l.ink
    c.fillRect(0, 0, 1024, 96)
    c.fillStyle = '#afc6fd'
    c.fillRect(0, 0, 1024, 4)
    label(c, 'UTAH JAZZ', '#fafbff', 66, 225, 52, 362)
    label(c, 'SALT LAKE CITY', '#c2d1ff', 60, 753, 52, 478)
    const sign = new T.Mesh(new T.PlaneGeometry(8.56, .749), new T.MeshBasicMaterial({ map, toneMapped: false }))
    sign.position.set(0, .402, z + .963)
    scene.add(sign)
  }
  const group = p.fabric(new T.MeshStandardMaterial({ vertexColors: true, roughness: .82 }))
  scene.add(group)
}
