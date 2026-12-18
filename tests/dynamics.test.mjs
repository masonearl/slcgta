import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector2, Vector3} from 'three'
import {drivetrain, gripLimit, tireSlip} from '../src/game/dynamics.ts'
import {collisionGrid} from '../src/game/collision.ts'

const bounds={minX:-100,maxX:100,minZ:-100,maxZ:100}
test('grade changes coast speed in the correct direction, and hill hold works',()=>{
  const coast=g=>drivetrain(10,0,false,g,.01).next
  assert.ok(coast(.09)<coast(0)&&coast(0)<coast(-.09))
  assert.ok(coast(-.09)>10)
  assert.equal(drivetrain(0,0,false,-.18,.01).next,0)
})
for(const [key,throttle,handbrake] of [['S',-1,false],['Space',0,true],['W+Space',1,true]])
test(key+' stops the car from 60 mph in under 29 m on level ground',()=>{
  for(const hz of [90,120,240]){
    let v=26.8224,x=0
    for(let j=0;j<hz*5&&v>0;j++){
      x+=v/hz
      v=drivetrain(v,throttle,handbrake,0,1/hz).next
    }
    assert.equal(v,0)
    assert.ok(x>27&&x<29,x+' metres')
  }
})
test('tire grip is finite and shared with the brakes',()=>{
  const drift=(a,loose=false)=>tireSlip(4,a,loose,.01)
  assert.ok(drift(0)>=4-gripLimit*.01)
  assert.ok(drift(0)<drift(8)&&drift(0)<drift(0,true))
})
test('the player and camera clear an open corner and contact a diagonal wall',()=>{
  const obstacle={minX:0,maxX:10,minZ:0,maxZ:10,footprint:[[0,0],[10,0],[0,10]].map(([x,z])=>new Vector2(x,z))}
  const grid=collisionGrid([obstacle],bounds)
  const p=new Vector3(9,0,9),v=new Vector3(-12,0,-12)
  assert.equal(grid.pushOut(p,v,1),0)
  assert.ok(Math.abs(grid.cameraDistance(p,-1,0,12,1.5)-7.84)<.01)
  p.set(5.2,0,5.2)
  assert.ok(grid.pushOut(p,v,1,0,0,.12)>16)
  assert.ok(v.x>0&&v.z>0&&p.x+p.z>=11.41)
})
test('a thin post arrests a 63 m/s bumper without tunnelling at 90 Hz',()=>{
  const {pushOut}=collisionGrid([{minX:-.09,maxX:.09,minZ:-.09,maxZ:.09}],bounds)
  const p=new Vector3(0,0,9),v=new Vector3(0,0,-63)
  let collision=0
  for(let i=0;i<30;i++){
    p.addScaledVector(v,1/90)
    collision=Math.max(collision,pushOut(p,v,.99,0,-1.335,.12))
  }
  assert.equal(collision,63)
  assert.ok(p.z>2.4&&v.z>0)
})

import {BufferGeometry, Float32BufferAttribute, Group, Mesh} from 'three'
import {crumple} from '../src/game/damage.ts'
test('cosmetic damage follows the direction of the hit and repairs exactly',()=>{
  const panel=new BufferGeometry()
  const pos=new Float32BufferAttribute([0,.6,-2.3, 0,.7,2.3, .95,.48,.22],3)
  panel.setAttribute('position',pos)
  const smooth=new Float32BufferAttribute([0,0,-1, 0,0,1, 1,0,0],3)
  panel.setAttribute('normal',smooth)
  const normals=smooth.array.slice()
  const body=new Group()
  body.add(new Mesh(panel))
  const mesh=crumple(body),before=pos.array.slice()
  mesh.strike(0,1,2)
  assert.deepEqual(pos.array,before,'a nudge should not crush the bumper')
  mesh.strike(0,1,20)
  assert.ok(pos.getZ(0)>before[2])
  assert.equal(pos.getZ(1),before[5])
  assert.equal(pos.getX(2),before[6])
  mesh.strike(1,0,18)
  assert.ok(pos.getX(2)<before[6])
  assert.notDeepEqual(panel.getAttribute('normal').array,normals)
  mesh.repair()
  assert.deepEqual(pos.array,before)
  assert.deepEqual(panel.getAttribute('normal').array,normals)
})

import {steeringRate} from '../src/game/dynamics.ts'
import {pixelRatio,adaptiveResolution} from '../src/performance.ts'
test('steering reserves enough grip to recover slip under full throttle',()=>{
  for(const v of [10,14,22,31,40]){
    const force=drivetrain(v,1,false,0,.01).acceleration
    const lateral=Math.abs(steeringRate(.55,v,force,false))*v
    assert.ok(Math.hypot(force,lateral)<gripLimit)
    assert.ok(tireSlip(1,force,false,.01)<1)
  }
})
test('adaptive graphics cap high-density displays and lower resolution on slow devices',()=>{
  const high=pixelRatio('high',1920,1080,2),auto=pixelRatio('auto',1920,1080,2)
  assert.ok(auto<high&&auto>pixelRatio('low',1920,1080,2))
  const samples=adaptiveResolution()
  let scale=auto
  for(let i=0;i<24;i++)scale=samples.sample(.04,scale,auto)
  assert.ok(scale<auto)
})
