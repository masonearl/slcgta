import square from '../blocks/washington-street.json'
import exchange from '../blocks/exchange-street.json'
import centre from '../blocks/city-centre-street.json'
import gallivan from '../blocks/gallivan-street.json'
import edison from '../blocks/edison-street.json'
import regent from '../blocks/regent-street.json'
import bennett from '../blocks/bennett-street.json'
import east from '../blocks/city-creek-street.json'
import social from '../blocks/social-street.json'
import controls from './controls.json'
import { signalPhase, type Approach } from './signals'
import { avenueCorners, compactStreet } from './avenues'

export type Avoid = { lamps: number[], trees: number[], streetTrees: number[] }
export type Fixture = {
  x: number, z: number, yaw: number,
  type: 'signal' | 'stop' | 'pole' | 'bus' | 'meter' | 'curb' | 'paint' | 'hydrant' | 'blade' |
        'news' | 'bags' | 'basin' | 'mailbox' | 'charger' | 'rack' | 'bench' | 'bollard' | 'bin' | 'recycle' | 'marker' | 'fountain' | 'dock' | 'directory' | 'sculpture' | 'shelter',
  source?: number, capacity?: number,
  upper?: boolean,
  label?: string, span?: number, shelter?: boolean, seat?: boolean, approach?: Approach,
}
type Segment = {
  x: number, z: number, dx: number, dz: number, length: number,
  radius: number, oneWay: boolean, name: string, road: number, end: number,
}

const key = (x: number, z: number) => x * 8192 + z
const halfPi = Math.PI / 2

// Use a spatial index for both the 2,500+ polylines and the existing trees
// and lamps. Distances are from the actual tapered street edges used in game.
export function layout(roads: number[][][], names: string[], radii: number[], avoid?: Avoid) {
  const cells = new Map<number, Segment[]>()
  const segments: Segment[] = []
  const fixtures: Fixture[] = []
  const occupied = new Set<number>()
  const treesAndLamps = new Set<number>()
  function clear(x: number, z: number) {
    const px = Math.floor(x), pz = Math.floor(z)
    if (occupied.has(key(px, pz))) return false
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      if (treesAndLamps.has(key(px + i, pz + j))) return false
    }
    return true
  }
  function occupy(x: number, z: number, range: number) {
    for (let i = Math.floor(x - range); i <= x + range; i++) {
      for (let j = Math.floor(z - range); j <= z + range; j++) occupied.add(key(i, j))
    }
  }
  if (avoid) {
    for (const a of [avoid.trees, avoid.streetTrees, avoid.lamps]) {
      for (let i = 0; i < a.length; i += a === avoid.lamps ? 4 : 2) {
        if ((a[i + 1] > 1930 && a[i] > -11000 && a[i] < 21200) || (a[i] > -200 && a[i + 1] < 9250))
          treesAndLamps.add(key(Math.floor(a[i] / 10), Math.floor(a[i + 1] / 10)))
      }
    }
  }
  roads.forEach((line, i) => {
    if (!radii[i]) return
    for (let j = 1; j < line.length; j++) {
      const [x, z] = line[j - 1], [x2, z2] = line[j]
      const length = Math.hypot(x2 - x, z2 - z)
      if (length < 0.01 || (Math.max(z, z2) < 130 && Math.max(x, x2) < -30)) continue
      const seg = { x, z, dx: (x2 - x) / length, dz: (z2 - z) / length, length,
        radius: Math.abs(radii[i]), oneWay: radii[i] < 0, name: names[i], road: i, end: j }
      segments.push(seg)
      for (let a = Math.floor((Math.min(x, x2) - 24) / 64); a <= (Math.max(x, x2) + 24) / 64; a++) {
        for (let b = Math.floor((Math.min(z, z2) - 24) / 64); b <= (Math.max(z, z2) + 24) / 64; b++) {
          const id = key(a, b)
          if (!cells.has(id)) cells.set(id, [])
          cells.get(id)!.push(seg)
        }
      }
    }
  })

  function nearby(x: number, z: number) {
    return cells.get(key(Math.floor(x / 64), Math.floor(z / 64))) ?? []
  }
  function distance(s: Segment, x: number, z: number) {
    const t = Math.max(0, Math.min(s.length, (x - s.x) * s.dx + (z - s.z) * s.dz))
    return Math.sqrt((x - s.x - t * s.dx) ** 2 + (z - s.z - t * s.dz) ** 2)
  }
  function setback(x: number, z: number) {
    let clearance = Infinity
    for (const s of nearby(x, z)) clearance = Math.min(clearance, distance(s, x, z) - s.radius)
    return clearance
  }
  // Both garden drive crossings need clear pavement. Move only the
  // support, keeping the signal phase and the 200 East stop line intact.
  const gardenDrive=(x:number,z:number)=>x>218&&x<240.4&&
    (Math.abs(z-1975.1)<6||Math.abs(z-1992.2)<6)
  function free(x: number, z: number, min = 0.78) {
    return z > 205 && z < 4200 && clear(x, z) && setback(x, z) >= min
  }
  function add(f: Fixture, space = 1.8) {
    occupy(f.x, f.z, space)
    fixtures.push(f)
  }

  const crossings: { x: number, z: number, rx: number, rz: number, reach: number }[] = []
  const junctions: { x: number, z: number }[] = []
  // OSM signal points mark approaches. Move the mast to the far corner,
  // clear of the opposite carriageway on divided roads. Stop signs instead
  // belong on the near side. Local +Z always faces the approaching driver.
  for (const rows of [controls.signals, controls.stops]) {
    const signal = rows === controls.signals
    for (const [x10, z10, bearing, pedestrian] of rows) {
      const x = x10 / 10, z = z10 / 10
      const a = bearing * Math.PI / 180, dx = Math.sin(a), dz = -Math.cos(a)
      let approach: Segment | undefined, best = 4
      for (const s of nearby(x, z)) {
        const alignment = dx * s.dx + dz * s.dz
        if (Math.abs(alignment) < 0.84 || (s.oneWay && alignment < 0)) continue
        const t = (x - s.x) * s.dx + (z - s.z) * s.dz
        // Prefer the incoming edge when the node lies on a shared endpoint.
        const entering = (alignment < 0 ? s.length - t : t) < 0.08
        const score = distance(s, x, z) + 3 * (1 - Math.abs(alignment)) + (entering ? 0.15 : 0)
        if (score < best) { best = score; approach = s }
      }
      if (!approach) continue
      const sign = (dx * approach.dx + dz * approach.dz) < 0 ? -1 : 1
      const fx = approach.dx * sign, fz = approach.dz * sign
      const rx = -fz, rz = fx
      let label = '', nearest = 43, far = 0, nearRadius = 0
      if (!pedestrian) {
        for (const s of nearby(x + fx * 19, z + fz * 19)) {
          if (!s.name || s.name === approach.name) continue
          const dot = s.dx * rx + s.dz * rz
          if (Math.abs(dot) < 0.64) continue
          const along = ((x - s.x) * rx + (z - s.z) * rz) / dot
          if (along < -2 || along > s.length + 2) continue
          const t = (s.x + along * s.dx - x) * fx + (s.z + along * s.dz - z) * fz
          if (t < -4 || t >= 43) continue
          if (t < nearest) { nearest = t; label = s.name; nearRadius = s.radius }
          far = Math.max(far, t + s.radius)
        }
      }
      const start = signal ? (far ? far + 2.15 : 7.5) : -1.5
      const yaw = Math.atan2(-fx, -fz)
      // Preserve the directed segment and painted line location for traffic.
      // Some undivided crossings use a single node at the junction center.
      const along = (x - approach.x) * approach.dx + (z - approach.z) * approach.dz
      const setbackToLine = nearest <= 6 ? nearRadius - nearest + 3 : 2.3
      // The two ends of a mid-block crossing can straddle a grid boundary.
      // Resolve all approaches to a shared center before selecting a wave.
      const ahead = far ? (nearest + far - nearRadius) / 2 : 12
      const cx = x + fx * ahead, cz = z + fz * ahead
      const junction = junctions.find(p => (cx - p.x) ** 2 + (cz - p.z) ** 2 < 28 ** 2)
      if (signal && !junction) junctions.push({ x: cx, z: cz })
      const control = signal ? {
        road: approach.road, end: approach.end, direction: sign < 0 ? 1 : 0,
        stopAt: (sign < 0 ? approach.length - along : along) - setbackToLine,
        phase: signalPhase(junction?.z ?? cz, Math.abs(fz) > 0.7),
      } : undefined
      // The base street texture omits the lane field on one-way roads. Use
      // their approach point to position a striped crossing on this carriageway.
      if (signal && approach.oneWay && approach.radius > 3.5 && (pedestrian || nearest > 6)) {
        let left = approach.radius
        for (const s of nearby(x, z)) {
          if (!s.oneWay || s.name !== approach.name || fx * s.dx + fz * s.dz > -0.95) continue
          const d = distance(s, x, z)
          if (d < approach.radius + s.radius + 0.7) left = Math.max(left, d + s.radius)
        }
        const mid = (approach.radius - left) / 2
        const mx = x + rx * mid, mz = z + rz * mid
        if (!crossings.some(c => Math.hypot(mx - c.x, mz - c.z) < 3.8)) {
          crossings.push({ x: mx, z: mz, rx, rz, reach: (approach.radius + left) / 2 })
          for (let u = approach.radius - 0.95; u > -left + 0.92; u -= 1.13) {
            const px = x + rx * u, pz = z + rz * u
            if (setback(px, pz) < -0.35) {
              fixtures.push({ type: 'paint', x: px, z: pz, yaw, span: 0.45 })
            }
          }
        }
        fixtures.push({ type: 'paint', x: x - fx * 2.3, z: z - fz * 2.3, yaw,
          span: approach.radius * 2 - 1.44 })
      }
      outer: for (let n = 0; n <= 12; n += 1.5) {
        const d = start + (signal ? n : -n)
        for (const extra of [1.18, 1.93, 2.8, 3.8]) {
          const offset = approach.radius + extra
          const px = x + fx * d + rx * offset
          const pz = z + fz * d + rz * offset
          if (gardenDrive(px,pz) || !free(px, pz) || setback(px, pz) > 4.7) continue
          const span = offset + (approach.oneWay ? approach.radius * 0.57 : -0.8)
          add({ type: signal ? 'signal' : 'stop', x: px, z: pz, yaw, label: pedestrian ? '' : label || undefined,
            span: Math.max(4.7, Math.min(17.8, span)), approach: control }, 3)
          break outer
        }
      }
    }
  }

  // Surveyed curb furniture takes precedence over inferred placements.
  // Keep the GTFS boarding point separate from the physical shelter centre.
  const hasSocial=segments.some(s=>s.name==='Social Hall Avenue'&&s.z>1000&&s.z<1040)
  const onBennett=(x:number,z:number)=>x>7&&x<236&&z>1146&&z<1374
  const onEdison=(x:number,z:number)=>x>6&&x<235&&z>1381&&z<1614
  const onSquare=(x:number,z:number)=>x>5.6&&x<240.4&&z>1875&&z<2105.5
  const onExchange=(x:number,z:number)=>x> -235&&x< -8&&z>1630&&z<1853
  const onCentre=(x:number,z:number)=>x>6&&x<236&&z>1630&&z<1853
  const onGallivan=(x:number,z:number)=>x> -235&&x< -8&&z>1380&&z<1615
  const surveyed=(x:number,z:number)=>hasSocial&&(onSquare(x,z)||onExchange(x,z)||onCentre(x,z)||onGallivan(x,z)||onEdison(x,z)||onBennett(x,z)||
    (x> -237&&x< -8&&z>1146&&z<1374)||
    (z>901&&z<1129&&((x>7&&x<236)||(x> -236&&x< -9))))
  function curbPoint(x:number,z:number){
    // The game reserves extra width for driving. Project racks and
    // bollards back to the sidewalk where they overlap that extra lane.
    for(let pass=0;pass<3&&setback(x,z)<.56;pass++)for(const s of nearby(x,z)){
      const d=distance(s,x,z)
      if(d>=s.radius+.57||d<.001)continue
      const t=Math.max(0,Math.min(s.length,(x-s.x)*s.dx+(z-s.z)*s.dz))
      const push=(s.radius+.57-d)/d
      x+=(x-s.x-t*s.dx)*push
      z+=(z-s.z-t*s.dz)*push
    }
    return {x,z}
  }
  if(hasSocial)for(const item of [...square.fixtures,...exchange.fixtures,...centre.fixtures,...gallivan.fixtures]){
    const {x,z}=curbPoint(item.x,item.z)
    const yaw=Math.atan2(item.dir[0],item.dir[1])
    const shelter=item.id===6363829023
    add({x,z,yaw,type:item.type as Fixture['type'],source:item.id,capacity:item.capacity,shelter,seat:shelter||item.id===8542944596},.38)
  }
  if(hasSocial)for(const item of edison.fixtures){
    const {x,z}=curbPoint(item.x,item.z)
    const yaw=z<1401?Math.PI:z>1601?0:x>215||x<139&&x>88?halfPi:-halfPi
    add({x,z,yaw,type:item.type as Fixture['type'],source:item.id,capacity:item.capacity},.39)
  }
  // Boarding signs and long platforms have independent mapped locations.
  if(hasSocial)for(const [a,b,c,d] of edison.shelters){
    const {x,z}=curbPoint((a[0]+c[0])/2,(a[1]+c[1])/2)
    const span=Math.hypot(c[0]-b[0],c[1]-b[1])
    add({type:'shelter',x,z,yaw:Math.PI-Math.atan2(c[1]-b[1],c[0]-b[0]),
      span,shelter:true,seat:true},1.2)
  }
  if(hasSocial)for(const item of regent.fixtures){
    const {x,z}=curbPoint(item.x,item.z)
    const yaw=z<1155?Math.PI:z>1361?0:x< -222||x> -132&&x< -100?-halfPi:halfPi
    add({x,z,yaw,source:item.id,type:item.type as Fixture['type'],capacity:item.capacity},.38)
  }
  if(hasSocial)for(const item of bennett.fixtures){
    let {x,z}=item
    const shelter=item.type==='bus'&&item.code==='126631'
    if(shelter){
      const [a,,b]=bennett.shelter
      x=(a[0]+b[0])/2
      z=(a[1]+b[1])/2
    }
    // The game's northbound State Street is wider north of the plaza.
    // Nudge only fixtures which would be on the asphalt or curb lip.
    if(x<15)x=Math.max(x,z<1198?13.48:z>1300?12.47:12.25)
    if(item.type==='bin')z-=1.49
    const yaw=z<1156&&x>=16?Math.PI:z>1362?0:x<40?-halfPi:halfPi
    add({x,z,yaw,source:item.id,type:item.type as Fixture['type'],
      shelter,seat:shelter,capacity:item.capacity},.65)
  }
  if(hasSocial)for(const item of east.fixtures){
    let {x,z}=item
    const yaw=z<921?Math.PI:z>1120?0:x< -222?-halfPi:x> -25?halfPi:0
    // Clear the game road shoulders and adjacent tree pits.
    if(item.id===5002013106)x-=.75
    if(item.id===11196672912)x+=1.22
    if(item.id===12264588320||item.id===12264593602)z+=1.45
    if(item.id===12885064636||item.id===12885064658)x-=2.65
    if(item.id===13885873749||item.id===13885873750)x+=1.65
    add({x,z,yaw,source:item.id,type:item.type as Fixture['type'],
      shelter:item.type==='shelter',seat:item.type==='shelter',capacity:item.capacity},.65)
  }
  if(hasSocial)for(const item of social.fixtures){
    let {x,z}=item
    if(item.shelter){
      const shelter=social.ways['1525349227']
      x=(shelter[0][0]+shelter[2][0])/2
      z=(shelter[0][1]+shelter[2][1])/2
    }
    const yaw=x<18?-halfPi:x>220?halfPi:z<930?Math.PI:0
    // Sub-metre adjustments clear the rendered curb, signal mast and trunk.
    if(item.id===13911274902)x+=.24
    if(item.id===13885863226)x+=.24
    if(item.id===11198491682)x-=.33
    if(item.id===12256369456)x+=.85
    if(item.id===13911092000)z-=.34
    if(item.id===11198517551)z-=.34
    add({x,z,yaw,source:item.id,type:item.type as Fixture['type'],
      shelter:item.shelter,seat:item.seat,capacity:item.capacity},.65)
  }

  // Keep bus facilities on the mapped side. Move in towards the sidewalk
  // where a stop lies outside the rendered right of way.
  for (const [x10, z10, shelter, seat] of controls.bus) {
    const x = x10 / 10, z = z10 / 10
    if(surveyed(x,z))continue
    let road: Segment | undefined, best = 12
    for (const s of nearby(x, z)) {
      const d = Math.abs(distance(s, x, z) - s.radius)
      if (d < best) { best = d; road = s }
    }
    if (!road) continue
    const lateral = (x - road.x) * -road.dz + (z - road.z) * road.dx
    const sign = lateral < 0 ? -1 : 1
    const dx = road.dx * sign, dz = road.dz * sign
    const shift = road.radius + 1.66 - Math.abs(lateral)
    const px = x - dz * shift, pz = z + dx * shift
    if (free(px, pz, 1.2) && free(px + dx * 2, pz + dz * 2, 1.1) && free(px - dx * 2, pz - dz * 2, 1.1)) {
      add({ type: 'bus', x: px, z: pz, yaw: Math.atan2(dz, -dx), shelter: !!shelter, seat: !!seat }, 3)
    }
  }
  for (const [x10, z10] of controls.poles) {
    const x = x10 / 10, z = z10 / 10
    if (free(x, z) && setback(x, z) < 6) add({ type: 'pole', x, z, yaw: 0 })
  }
  for (const [x10, z10] of controls.hydrants) {
    const x = x10 / 10, z = z10 / 10
    if (surveyed(x,z) || !free(x, z, 0.45) || setback(x, z) > 7) continue
    const road = nearby(x, z).reduce((a, b) =>
      distance(a, x, z) - a.radius < distance(b, x, z) - b.radius ? a : b)
    const sign = (x - road.x) * road.dz > (z - road.z) * road.dx ? -1 : 1
    add({ type: 'hydrant', x, z, yaw: Math.atan2(road.dz * sign, -road.dx * sign) })
  }

  // Crossed double-sided blades on diagonal corners. Intersect the two
  // offset road edges so that curved and oblique streets keep their angles.
  for (const {x, z, a, b} of avenueCorners(roads, names, radii)) {
    const det = a.dx * b.dz - a.dz * b.dx
    let posts = 0
    for (const [sa, sb] of [[1, 1], [-1, -1], [1, -1], [-1, 1]]) {
      if (posts === 2) break
      for (const extra of [1.48, 2.05, 2.7]) {
        const u = sa * (a.radius + extra), v = sb * (b.radius + extra)
        const px = x + (u * b.dx - v * a.dx) / det
        const pz = z + (u * b.dz - v * a.dz) / det
        if (px > 5200 || !clear(px, pz) || setback(px, pz) < 1.1) continue
        for (const arm of [a, b]) {
          fixtures.push({ type: 'blade', x: px, z: pz, yaw: Math.atan2(-arm.dz, arm.dx),
            label: compactStreet(arm.name), upper: arm === b })
        }
        occupy(px, pz, 2.8)
        posts++
        break
      }
    }
  }

  // Inferred pay kiosks and curb stones. Skip junctions and leave short
  // breaks between pieces for driveway approaches and terrain changes.
  for (const s of segments) {
    if (!s.name || s.length < 18 || s.z > 4200 || Math.abs(s.x) > (s.z>2400?2100:1020)) continue
    if (s.z < 610 && s.name !== 'State Street') continue
    for (const sign of s.oneWay ? [1] : [-1, 1]) {
      const dx = s.dx * sign, dz = s.dz * sign
      const yaw = Math.atan2(-dx, -dz)
      for (let t = 9; t < s.length - 7; t += 5) {
        const cx = s.x + t * s.dx, cz = s.z + t * s.dz
        if (s.oneWay && cz > 560 && s.radius >= 4.48 && (t - 9) % 10 === 0) {
          const lanes = Math.round((s.radius - 1.12) / 1.68)
          const junction = nearby(cx, cz).some(other =>
            Math.abs(other.dx * dz - other.dz * dx) > 0.4 && distance(other, cx, cz) < other.radius + 10)
          const crossing = crossings.some(c => {
            const a = cx - c.x, b = cz - c.z
            return Math.abs(a * c.rz - b * c.rx) < 5 && Math.abs(a * c.rx + b * c.rz) < c.reach + s.radius
          })
          if (!junction && !crossing) {
            for (let i = 1; i < lanes; i++) {
              const u = (i - lanes / 2) * 3.36
              fixtures.push({ type: 'paint', x: cx - dz * u, z: cz + dx * u, yaw, span: 0.14 })
            }
          }
        }
        const x = cx - dz * (s.radius + 0.2), z = cz + dx * (s.radius + 0.2)
        if (z < 210 || z > 4200 || setback(x, z) < 0.09 ||
            setback(x + dx * 2.45, z + dz * 2.45) < 0.09 ||
            setback(x - dx * 2.45, z - dz * 2.45) < 0.09) continue
        // Clear the State Street parking ramps, 200 East driveways and loading aprons.
        if(x> -22&&x< -10&&(Math.abs(z-952.7)<5.6||Math.abs(z-1038.2)<5.6))continue
        if (z<1134 && surveyed(x,z) && ((x>225 && (Math.abs(z-937)<9 || Math.abs(z-959)<5)) ||
          (z>1123 && (Math.abs(x-58.3)<5 || Math.abs(x-136)<5)) ||
          (z>1023 && z<1030 && [89.8,123.8,139.3].some(u=>Math.abs(x-u)<5)))) continue
        if(gardenDrive(x,z))continue
        if(onExchange(x,z)&&((z<1641&&Math.abs(x+174.5)<5.3)||(z>1840&&Math.abs(x+163)<5.4)||
          (x> -22&&Math.abs(z-1711)<5.1)||(z>1767&&z<1777&&Math.abs(x+86.7)<5.3)))continue
        if(onCentre(x,z)&&((z<1641&&[54.7,66.1].some(u=>Math.abs(x-u)<5.7))||
          (x<16&&[1674.7,1685,1689.4,1762.1].some(v=>Math.abs(z-v)<5.7))||
          (x>221&&[1689,1717.4,1787.9,1799.8].some(v=>Math.abs(z-v)<5.6))||
          (z>1840&&[99.6,134.9].some(u=>Math.abs(x-u)<6))))continue
        if(onGallivan(x,z)&&((z<1398&&x> -154&&x< -89)||
          (z>1601&&[-131.7,-76.6].some(u=>Math.abs(x-u)<5.2))||
          (x< -224&&Math.abs(z-1484)<12)||(z>1516&&z<1528&&x> -72&&x< -28)))continue
        if(onEdison(x,z)&&((z<1399&&[79,104].some(u=>Math.abs(u-x)<5.9))||
          (z>1601&&Math.abs(x-106.1)<7.3)||(x>221&&[1444,1556].some(v=>Math.abs(v-z)<6.6))||
          (Math.abs(x-139)<5.7&&[1438,1444,1456,1477,1501,1513].some(v=>Math.abs(v-z)<5.4))))continue
        if(onBennett(x,z)&&((z>1365&&[71.6,99.1].some(u=>Math.abs(x-u)<5.96))||
          (x>227&&[1233.2,1265,1296.4].some(v=>Math.abs(z-v)<5.56))||
          (x<15&&Math.abs(z-1227)<5.54)||(z<1156&&Math.abs(x-150.4)<5.42)))continue
        fixtures.push({ type: 'curb', x, z, yaw, span: 4.97 })
        if (z > 830 && z < 2100 && x > -960 && x < 540 && (t - 34) % 65 === 0) {
          const px = x - dz, pz = z + dx
          if (!surveyed(px,pz) && free(px, pz, 1)) add({ type: 'meter', x: px, z: pz, yaw: yaw - halfPi })
        }
      }
    }
  }
  return fixtures
}
