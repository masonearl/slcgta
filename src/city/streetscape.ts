import * as T from 'three'
import { layout, type Avoid, type Fixture } from './streetscape/layout'
import { createSignals } from './streetscape/signals'
import { signAtlas, bus, signal, parking, stop, width, type Rect } from './streetscape/signs'

import type {Obstacle} from '../game/collision'
import type {Breakable} from '../game/breakables'
type Span={target:Breakable,first:number,end:number,kind:'boxes'|'rods'|'faces'}
type MatrixColor = { matrix: T.Matrix4, tint: number }
type Cell = {
  x: number, z: number, boxes: MatrixColor[], rods: MatrixColor[],
  spans:Span[]
  positions: number[], uv: number[], phase: number[], index: number[], paint: number[],
}
const cellSize = 360
const metal = 0x989c9a
const footing = 0x898983
const black = 0x222727
const dark = 0x434745
const yellow = 0xd59b34

export function createStreetscape(roads: number[][][], names: string[], radii: number[],
  heightAt: (x: number, z: number) => number, avoid?: Avoid) {
  const objects = layout(roads, names, radii, avoid)
  const group = new T.Group()
  group.name = 'Downtown intersections and street furniture'
  const obstacles: Obstacle[] = []
  const signals = createSignals(objects.flatMap(f => f.approach ? [f.approach] : []))
  const atlas = signAtlas(signals.aspects, new Set(objects.map(f => f.label)).size)
  const cells = new Map<number, Cell>()
  const matrix = new T.Object3D()
  const cuboid = new T.BoxGeometry()
  const shaft = new T.CylinderGeometry(0.46, 0.5, 1, 8, 1, false, Math.PI / 8)
  const body = new T.MeshLambertMaterial()
  const stripe = new T.MeshLambertMaterial({ color: 0xd1cfc3, polygonOffset: true,
    polygonOffsetFactor: -1, polygonOffsetUnits: -2 })

  const posts=new Map<string,Breakable>()
  function place(f: Fixture) {
    const { x, z, yaw } = f
    const ix = Math.floor(x / cellSize), iz = Math.floor(z / cellSize)
    const id = ix * 100 + iz
    if (!cells.has(id)) cells.set(id, {
      x: (ix + 0.5) * cellSize, z: (iz + 0.5) * cellSize,
      spans:[], boxes: [], rods: [], positions: [], uv: [], phase: [], index: [], paint: [],
    })
    const cell = cells.get(id)!
    const firstBox=cell.boxes.length,firstRod=cell.rods.length,firstFace=cell.positions.length/3
    const key=x+','+z
    let target:Breakable|undefined
    if(f.type==='blade'){
      target=posts.get(key)??{kind:'fixture'}
      posts.set(key,target)
    }
    const cx = x - cell.x, cz = z - cell.z
    const base = heightAt(x, z)
    const c = Math.cos(yaw), s = Math.sin(yaw)

    function box(u: number, y: number, v: number, w: number, h: number, d: number,
      tint: number, roll = 0, round = false, pitch = 0) {
      matrix.position.set(cx + u * c + v * s, base + y, cz - u * s + v * c)
      matrix.scale.set(w, h, d)
      matrix.rotation.set(pitch, yaw, roll, 'YXZ')
      matrix.updateMatrix()
      const list = round ? cell.rods : cell.boxes
      list.push({ matrix: matrix.matrix.clone(), tint })
    }
    function rod(u: number, y: number, v: number, diameter: number, length: number,
      tint: number, roll = 0) {
      box(u, y, v, diameter, length, diameter, tint, roll, true)
    }
    function panel(rect: Rect, u: number, y: number, v: number, w: number, h: number, phase = 0, back = false) {
      const [a, b, p, q] = rect
      const index = cell.positions.length / 3
      for (let i = 0; i < 4; i++) {
        const right = i === 1 || i === 2, top = i >= 2
        const offset = u + (right !== back ? 0.5 : -0.5) * w
        cell.positions.push(cx + offset * c + v * s, base + y + (top ? 0.5 : -0.5) * h,
          cz - offset * s + v * c)
        cell.uv.push((a + (right ? p : 0)) / width, 1 - (b + (top ? 0 : q)) / atlas.height)
        cell.phase.push(phase)
      }
      cell.index.push(index, index + 1, index + 2, index + 2, index + 3, index)
    }
    function block(w: number, h: number, d = w, u=0, v=0) {
      const halfX = (Math.abs(w * c) + Math.abs(d * s)) / 2
      const halfZ = (Math.abs(w * s) + Math.abs(d * c)) / 2
      target??={kind:'fixture'}
      const px=x+u*c+v*s,pz=z-u*s+v*c
      const obstacle={target,minX:px-halfX,minZ:pz-halfZ,maxX:px+halfX,maxZ:pz+halfZ,maxY:base+h}
      obstacles.push(obstacle)
      target.members?.push(obstacle)
    }
    switch (f.type) {
      case 'blade': {
        const w = Math.max(1.66, Math.min(3.12, f.label!.length * 0.255 + 0.35))
        const y = f.upper ? 3.42 : 2.91
        if (!f.upper) {
          rod(0, 1.48, 0, 0.095, 3.28, metal)
          rod(0, 0.08, 0, 0.21, 0.23, dark)
          rod(0, 3.17, 0, 0.13, 0.19, metal)
          block(0.16, 3.65)
        }
        box(0, y, 0, w + 0.025, 0.472, 0.072, dark)
        const face = atlas.street(f.label!)
        panel(face, 0, y, 0.044, w, 0.45)
        panel(face, 0, y, -0.044, w, 0.45, 0, true)
        break
      }
      case 'paint': {
        const w = f.span! / 2, d = w > 1 ? 0.19 : 1.46
        for (const [u, v] of [[-w, d], [w, d], [w, -d], [-w, d], [w, -d], [-w, -d]]) {
          const dx = u * c + v * s, dz = v * c - u * s
          cell.paint.push(cx + dx, heightAt(x + dx, z + dz) + 0.025, cz + dz)
        }
        break
      }
      case 'hydrant': {
        const red = 0xbe3622
        rod(0, 0.16, 0, 0.37, 0.37, dark)
        rod(0, 0.53, 0, 0.31, 0.61, red)
        rod(0, 0.31, 0, 0.41, 0.084, red)
        rod(0, 0.83, 0, 0.38, 0.13, red)
        rod(0, 0.92, 0, 0.28, 0.09, red)
        rod(0, 0.98, 0, 0.105, 0.074, metal)
        rod(0, 0.62, 0, 0.16, 0.57, red, Math.PI / 2)
        box(0, 0.59, 0.18, 0.23, 0.17, 0.23, dark, 0, true, Math.PI / 2)
        box(0, 0.59, 0.28, 0.11, 0.06, 0.11, red, 0, true, Math.PI / 2)
        block(0.51, 1.02, 0.46)
        break
      }
      case 'curb': {
        const half = f.span! / 2
        const a = heightAt(x - half * s, z - half * c)
        const b = heightAt(x + half * s, z + half * c)
        const pitch = -Math.atan2(b - a, 2 * half)
        box(0, (a + b) / 2 - base - 0.045, 0, 0.29, 0.27, Math.hypot(2 * half, b - a),
          0xb9b4aa, 0, false, pitch)
        break
      }
      case 'signal': {
        const span = f.span!
        const rise = Math.max(0, heightAt(x - span * c, z + span * s) - base)
        const y = rise + 6.75
        const phase = f.approach!.phase
        rod(0, 0.11, 0, 0.68, 0.43, footing)
        rod(0, y / 2 + 0.16, 0, 0.29, y + 0.34, metal)
        rod(0, 0.47, 0, 0.4, 0.44, dark)
        rod(0, y + 0.37, 0, 0.33, 0.12, metal)
        rod(-span / 2, y, 0, 0.21, span, metal, Math.PI / 2)
        const brace = Math.min(3.7, span * 0.55)
        rod(-brace / 2, y - 0.48, 0, 0.085, Math.hypot(brace, 0.96), metal,
          Math.PI / 2 - Math.atan2(0.96, brace))
        // Opposing approaches share a green phase. The orthogonal approaches
        // get an all-red pause before they turn green.
        const heads = span > 12.5 ? 3 : 2
        for (let i = 0; i < heads; i++) {
          const u = -span + 0.33 + i * Math.min(3.6, (span - 2) / (heads - 1))
          box(u, y - 0.19, 0.19, 0.67, 1.58, 0.14, yellow)
          box(u, y - 0.19, 0.28, 0.59, 1.48, 0.17, black)
          panel(signal, u, y - 0.19, 0.38, 0.48, 1.32, phase)
          for (let lamp = 0; lamp < 3; lamp++) {
            box(u, y + 0.43 - lamp * 0.43, 0.47, 0.41, 0.055, 0.25, black)
          }
        }
        if (f.label !== undefined) {
          const w = f.label ? Math.min(4.4, Math.max(2.8, f.label.length * 0.34)) : 0.94
          const h = f.label ? 0.78 : 0.94
          const u = -w / 2 - 0.55
          box(u, y + 0.31, -0.09, 0.07, 1.24, 0.08, metal)
          box(u, y + 0.75, 0.05, w + 0.035, h + 0.035, 0.115, dark)
          panel(atlas.street(f.label), u, y + 0.75, 0.122, w, h)
        }
        // Pedestrian call box and push button, on the sidewalk face.
        box(0, 1.28, 0.19, 0.22, 0.34, 0.13, yellow)
        box(0, 1.25, 0.27, 0.12, 0.12, 0.05, black)
        block(0.53, y + 1.3)
        break
      }
      case 'stop': {
        rod(0, 1.37, 0, 0.082, 2.94, metal)
        // The backing is an octagon seen from either side.
        box(0, 2.55, 0.04, 0.97, 0.06, 0.97, 0x939898, 0, true, Math.PI / 2)
        panel(stop, 0, 2.55, 0.105, 0.93, 0.93)
        if (f.label) {
          box(0, 3.28, 0.02, 1.84, 0.41, 0.1, dark)
          box(0, 3, 0, 0.066, 0.41, 0.07, metal)
          panel(atlas.street(f.label), 0, 3.28, 0.087, 1.8, 0.37)
        }
        block(0.14, 3.45)
        break
      }
      case 'bollard': {
        rod(0,.43,0,.18,1.03,dark)
        rod(0,.86,0,.19,.06,metal)
        rod(0,.975,0,.14,.047,black)
        block(.19,1)
        break
      }
      case 'bin':
      case 'recycle': {
        const shell=f.type==='bin'?0x344139:0x205882
        rod(0,.41,0,.61,.87,shell)
        for(const y of [.09,.78,.99])rod(0,y,0,.65,.068,black)
        for(const u of [-.26,.26])rod(u,.89,0,.054,.19,black)
        rod(0,1.05,0,.53,.082,shell)
        block(.62,1.09)
        break
      }
      case 'sculpture': {
        // Abstract bronze reeds on the mapped plaza plinth. The artwork
        // itself is not included in the open geography dataset.
        box(0,.22,0,1.62,.51,1.6,0x9b8e7a)
        box(0,.48,0,1.74,.13,1.72,0xc0ac8b)
        for(let j=0;j<7;j++){
          const a=j*2.4,h=3.5-.33*j
          const u=.46*Math.sin(a),v=.42*Math.cos(a)
          rod(u,.51+h/2,v,.16,h,0x504033,.11*Math.sin(a))
          box(u,.48+h,v,.32,.55,.13,0x796246,.54*Math.sin(a))
        }
        block(1.72,4.24)
        break
      }
      case 'directory': {
        box(0,1.03,0,.91,2.12,.19,dark)
        for(const side of [-1,1]){
          box(0,1.28,side*.104,.81,1.39,.026,0xc8c6b6)
          for(let i=0;i<4;i++){
            box(-.18,.91+i*.24,side*.124,.27,.18,.02,0x7b8f93)
            box(.18,.91+i*.24,side*.124,.29,.18,.02,0xb99a72)
          }
          box(0,1.86,side*.124,.76,.13,.02,0x28545c)
        }
        block(.91,2.09,.19)
        break
      }
      case 'dock': {
        // Rental station. The marker locates the payment kiosk.
        box(0,1,0,.44,2.06,.28,0x45733a)
        box(0,1.44,.15,.34,.4,.04,black)
        box(0,.15,0,2.66,.14,.33,metal)
        for(const u of [-1.14,-.64,.64,1.14])box(u,.43,0,.12,.7,.23,0x74a342)
        block(2.66,2.03,.34)
        break
      }
      case 'mailbox': {
        for(const u of [-.26,.26])box(u,.26,0,.086,.65,.49,0x193e62)
        box(0,.72,0,.65,.76,.54,0x224c73)
        box(0,1.09,0,.565,.66,.565,0x224c73,Math.PI/2,true)
        box(0,1.06,.287,.5,.065,.072,black)
        box(0,.85,.278,.32,.193,.022,0xdadcd5)
        block(.65,1.39,.57)
        break
      }
      case 'charger': {
        box(0,.82,0,.45,1.87,.36,metal)
        box(0,1.31,.182,.33,.49,.04,black)
        box(0,1.39,.214,.24,.17,.03,0x739bae)
        for(const side of [-1,1]){
          box(side*.246,1,0,.09,.33,.14,0x356746)
          rod(side*.279,.6,0,.047,.49,black)
          rod(side*.227,.34,0,.04,.155,black,.76*side)
        }
        block(.57,1.79,.39)
        break
      }
      case 'basin': {
        // Historic Bennett Plaza fountain, simplified low jets across
        // a shallow dark pool. The centre follows the OSM fountain node.
        box(0,.11,0,3.8,.46,6.9,0xb7aea0)
        box(0,.35,0,3.46,.024,6.55,0x3d7575)
        for(const side of [-1,1]){
          box(0,.35,side*3.34,3.78,.15,.21,0xc7beac)
          box(side*1.79,.35,0,.21,.15,6.6,0xc7beac)
        }
        for(let i=0;i<8;i++){
          const v=i*.72-2.52
          for(let j=0;j<8;j++){
            const t=(j+.5)/8
            const slope=.85*(1-2*t)
            rod(-1.41+2.82*t,.365+2.39*t*(1-t),v,.036,.37*Math.hypot(1,slope),
              0x9bc7c8,Math.atan(slope)-Math.PI/2)
          }
        }
        block(3.78,.38,6.89)
        break
      }
      case 'fountain': {
        rod(0,.47,0,.25,1.03,dark)
        rod(0,.95,0,.49,.12,metal)
        rod(.16,1.04,0,.05,.1,dark)
        block(.49,1.04)
        break
      }
      case 'marker': {
        box(0,.57,0,.86,1.29,.47,0xa89b81)
        box(0,1.24,0,1.02,.13,.61,0xccbea3)
        box(0,.76,.248,.72,.74,.045,0x554634)
        for(let i=0;i<9;i++)box(0,1.02-i*.061,.275,i===0?.39:.6,i===0?.032:.012,.012,0xb6a27b)
        block(.91,1.31,.52)
        break
      }
      case 'rack': {
        const regent=f.source&&x> -141&&x< -122&&z>1150&&z<1363
        const rack=regent?0x9b2425:dark
        const count=Math.max(1,Math.ceil((f.capacity??2)/2))
        for(let i=0;i<count;i++){
          const u=(i-(count-1)/2)*.79
          for(const v of [-.32,.32]){
            rod(u,.34,v,regent?.082:.054,.87,rack)
            rod(u,.04,v,.12,.076,metal)
          }
          box(u,.77,0,regent?.081:.052,.695,regent?.081:.052,rack,0,true,Math.PI/2)
        }
        block(.13+(count-1)*.79,.79,.72)
        break
      }
      case 'bench': {
        for(const u of [-.69,.69]){
          box(u,.2,0,.085,.58,.46,black)
          box(u,.61,-.21,.069,.78,.07,black)
        }
        for(let i=0;i<4;i++){
          box(0,.46,.21-i*.128,1.89,.077,.11,0x875638)
          box(0,.56+i*.114,-.18,1.89,.094,.061,0x996645)
        }
        block(1.88,.99,.52)
        break
      }
      case 'news':
        box(0,.66,0,.59,1.28,.46,0x354046)
        box(0,.88,.24,.49,.53,.042,0xc5ccc9)
        box(0,.68,.267,.44,.069,.021,0x676e6a)
        box(0,1.22,.248,.51,.1,.046,0xa73321)
        block(.6,1.32,.49)
        break
      case 'bags':
        rod(0,.6,0,.076,1.27,dark)
        box(0,1.2,0,.31,.43,.18,0x345343)
        box(0,1.09,.094,.21,.053,.02,black)
        block(.22,1.42,.16)
        break
      case 'shelter':
      case 'bus': {
        if(f.type==='shelter'&&f.span){
          const w=f.span
          target={kind:'fixture',members:[]}
          box(0,2.91,0,w,.21,2.07,0xaeb2ae)
          box(0,2.81,.99,w,.14,.08,0x184774)
          box(0,2.77,.82,w-.29,.045,.066,0xffe3b2)
          for(let j=0;j<4;j++){
            const u=(w-.98)*(j/3-.5)
            box(u,1.39,-.69,.13,2.93,.15,dark)
            box(u,2.73,0,.14,.21,1.98,metal)
            block(.16,2.84,.16,u,-.69)
          }
          for(const sign of [-1,1]){
            const u=sign*w*.29
            for(let j=0;j<4;j++)box(u,.49,-.61+j*.129,2.28,.095,.118,0x7d8077)
            for(const offset of [-.92,.92])box(u+offset,.18,-.39,.13,.64,.39,dark)
            block(2.28,.55,.56,u,-.42)
          }
          break
        }
        const pole = f.shelter || f.seat ? -1.52 : 0
        if(f.type==='bus'){
          rod(pole, 1.18, 0, 0.086, 2.62, metal)
          box(pole, 2.14, 0.057, 0.55, 0.8, 0.076, dark)
          panel(bus, pole, 2.14, 0.11, 0.53, 0.78)
        }
        if (f.shelter) {
          for (const side of [-1, 1]) {
            box(side * 1.57, 1.31, -0.47, 0.09, 2.92, 0.1, dark)
            box(side * 1.57, 2.64, 0, 0.08, 0.12, 1.49, dark)
          }
          box(0, 2.8, -0.08, 3.76, 0.17, 1.58, 0x56696f, 0, false, -0.06)
          box(0, 2.69, 0.7, 3.76, 0.12, 0.1, 0x1e4972)
          box(0, 1.62, -0.5, 3.24, 0.12, 0.09, 0x536b75)
        }
        if (f.seat) {
          for (const side of [-1, 1]) box(side * 1.04, 0.21, 0, 0.14, 0.56, 0.48, dark)
          for (let i = 0; i < 3; i++) {
            box(0, 0.47, -0.15 + i * 0.17, 2.58, 0.084, 0.145, 0x765b40)
            box(0, 0.64 + i * 0.15, -0.27, 2.58, 0.113, 0.085, 0x765b40)
          }
        }
        block(f.shelter || f.seat ? 3.26 : 0.15, 2.9, f.shelter || f.seat ? 0.71 : 0.15)
        break
      }
      case 'pole':
        rod(0, 5.13, 0, 0.32, 10.6, 0x805841)
        box(0, 9.6, 0, 2.58, 0.18, 0.15, 0x765239)
        for (const step of [-1, 0, 1]) {
          rod(step, 9.9, 0, 0.19, 0.48, 0xa8a89f)
        }
        box(0.41, 7.97, 0, 0.64, 1.14, 0.7, 0x999b91)
        block(0.31, 10.4)
        break
      case 'meter':
        box(0, 0.68, 0, 0.44, 1.51, 0.31, 0x3e474b)
        box(0, 1.45, 0, 0.5, 0.46, 0.39, dark)
        box(0, 1.45, 0.2, 0.36, 0.24, 0.034, 0x15262e)
        box(0, 1.45, 0.221, 0.27, 0.14, 0.019, 0x8db6b8)
        rod(0, 1.92, -0.1, 0.065, 0.68, metal)
        box(0, 2.24, -0.08, 0.42, 0.59, 0.05, dark)
        panel(parking, 0, 2.24, -0.045, 0.405, 0.57)
        block(0.46, 2.56, 0.38)
        break
    }
    if(!target)return
    if(cell.boxes.length>firstBox)cell.spans.push({target,kind:'boxes',first:firstBox,end:cell.boxes.length})
    if(cell.rods.length>firstRod)cell.spans.push({target,kind:'rods',first:firstRod,end:cell.rods.length})
    if(cell.positions.length>firstFace*3)cell.spans.push({target,kind:'faces',first:firstFace,end:cell.positions.length/3})
  }

  objects.forEach(place)
  const color = new T.Color()
  for (const cell of cells.values()) {
    const patch = new T.Group()
    const add = (items: MatrixColor[], geometry: T.BufferGeometry) => {
      if (!items.length) return
      const mesh = new T.InstancedMesh(geometry, body, items.length)
      items.forEach(({ matrix, tint }, i) => {
        mesh.setMatrixAt(i, matrix)
        mesh.setColorAt(i, color.setHex(tint))
      })
      mesh.castShadow = mesh.receiveShadow = true
      mesh.computeBoundingSphere()
      patch.add(mesh)
      return mesh
    }
    const batches:{boxes?:T.Mesh,rods?:T.Mesh,faces?:T.Mesh}={
      boxes:add(cell.boxes,cuboid),rods:add(cell.rods,shaft)
    }
    if (cell.paint.length) {
      const markings = new T.BufferGeometry()
      markings.setAttribute('position', new T.Float32BufferAttribute(cell.paint, 3))
      markings.computeVertexNormals()
      const mesh = new T.Mesh(markings, stripe)
      mesh.receiveShadow = true
      patch.add(mesh)
    }
    if (cell.index.length) {
      const faces = new T.BufferGeometry()
      faces.setAttribute('position', new T.Float32BufferAttribute(cell.positions, 3))
      faces.setAttribute('uv', new T.Float32BufferAttribute(cell.uv, 2))
      faces.setAttribute('phase', new T.Float32BufferAttribute(cell.phase, 1))
      faces.setIndex(cell.index)
      batches.faces=new T.Mesh(faces, atlas.material)
      patch.add(batches.faces)
    }
    for(const {target,kind,first,end} of cell.spans){
      const pieces=target.pieces??=[]
      pieces.push({mesh:batches[kind]!,first,end})
    }
    const lod = new T.LOD()
    lod.position.set(cell.x, 0, cell.z)
    lod.addLevel(patch, 0)
    lod.addLevel(new T.Group(), 565, 0.09)
    group.add(lod)
  }
  return { group, obstacles, signals, update: signals.update }
}
