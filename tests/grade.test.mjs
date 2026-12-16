import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { MeshBasicMaterial, Raycaster, Vector3 } from 'three'
import { createGrade } from '../src/city/grade.ts'
import { createLand } from '../src/city/land.ts'

const source=name=>readFileSync(new URL('../public/geo/'+name,import.meta.url))
const bytes=source('terrain.bin')
const roads=JSON.parse(source('slc.json'))
const grade=createGrade(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),roads)

test('Capitol and Memory Grove streets are level across each travel lane',()=>{
  const names=['East Capitol Boulevard','East Capitol Street','Canyon Road',
    'Canyon Side Road','Canyon Side Lane','Hillside Avenue','Bonneville Boulevard']
  for(const name of names) {
    let original=0,graded=0,steepest=0,bump=0,change=0,count=0
    for(const [i,line] of roads.roads.entries()) {
      if(roads.roadNames[i]!==name)continue
      const radius=Math.abs(roads.roadRadii[i])
      for(let j=2;j<line.length;j+=2) {
        const x=line[j-2]*.1,z=line[j-1]*.1,dx=line[j]*.1-x,dz=line[j+1]*.1-z
        const length=Math.hypot(dx,dz),steps=Math.ceil(length/1.95)
        for(let k=0;k<steps;k++) {
          const a=x+dx*(k+.5)/steps,b=z+dz*(k+.5)/steps
          const sx=dx/length,sz=dz/length
          const h=grade.heightAt(a,b)
          const along=d=>grade.heightAt(a+sx*d,b+sz*d)
          steepest=Math.max(steepest,Math.abs(along(1.38)-along(-1.38))/2.76)
          bump=Math.max(bump,Math.abs(along(2.71)+along(-2.71)-2*h)/2.71)
          change=Math.max(change,Math.abs(h-grade.rawHeightAt(a,b)))
          for(const offset of [-radius*.58,0,radius*.58]) {
            const across=(fn,d)=>fn(a+sz*(offset+d),b-sx*(offset+d))
            const tilt=fn=>Math.abs(across(fn,1)-across(fn,-1))*.5
            original=Math.max(original,tilt(grade.rawHeightAt))
            graded=Math.max(graded,tilt(grade.heightAt))
            count++
          }
        }
      }
    }
    assert.ok(count>80,name)
    assert.ok(graded<.06&&graded<original,name+' cross-slope '+original+' to '+graded)
    assert.ok(steepest<.205&&bump<.06,name+' slope '+steepest+' change '+bump)
    assert.ok(change<2.4,name+' center elevation change '+change)
  }
})

test('fine terrain has shared edges and the collision height of every rendered triangle',()=>{
  const land=createLand(grade,new MeshBasicMaterial())
  const {nx,nz,coarse,west,east,north,south}=grade.patch
  const edges=new Set()
  let area=0,maxError=0
  function edge(i,j) {
    const key=Math.min(i,j)*(nx*nz)+Math.max(i,j)
    if(!edges.delete(key))edges.add(key)
  }
  for(const mesh of land.children) {
    const p=mesh.geometry.attributes.position
    if(p.count!==nx*nz)continue
    const ids=mesh.geometry.index.array
    for(let k=0;k<ids.length;k+=3) {
      const a=ids[k],b=ids[k+1],c=ids[k+2]
      const dx=p.getX(b)-p.getX(a),dz=p.getZ(b)-p.getZ(a)
      const ux=p.getX(c)-p.getX(a),uz=p.getZ(c)-p.getZ(a)
      const projected=ux*dz-dx*uz
      if(projected<=0)assert.fail('Invalid or inverted terrain triangle')
      area+=projected/2
      const y=(p.getY(a)+p.getY(b)+p.getY(c))/3
      const actual=grade.heightAt(p.getX(a)+(dx+ux)/3,p.getZ(a)+(dz+uz)/3)
      maxError=Math.max(maxError,Math.abs(y-actual))
      edge(a,b);edge(b,c);edge(c,a)
    }
  }
  assert.equal(area,(east-west)*(south-north))
  for(let x=0;x<nx-1;x+=coarse) {
    edge(x,x+coarse)
    edge(x+nx*(nz-1),x+nx*(nz-1)+coarse)
  }
  for(let z=0;z<nz-1;z+=coarse) {
    edge(z*nx,(z+coarse)*nx)
    edge(z*nx+nx-1,(z+coarse)*nx+nx-1)
  }
  assert.equal(edges.size,0,'unpaired edges at a tile or resolution change')
  assert.ok(maxError<.00004,'maximum mesh offset '+maxError)
  const {gridX,gridZ}=grade
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0))
  for(const [x,z] of [[0,0],[206.2,-558.1],[219.1,145.5],[597.7,-1058.2],
      [west-.1,52.4],[west+.2,53.5],[98.8,south-.7],[98.8,south+.7],
      [gridX.max-11.3,gridZ.max-19.2],[gridX.min+8.2,gridZ.min+4.3]]) {
    ray.ray.origin.set(x,1500,z)
    const hit=ray.intersectObject(land)[0]
    assert.ok(hit&&Math.abs(hit.point.y-grade.heightAt(x,z))<.00004,[x,z].join(','))
  }
  for(const [x,z] of [[0,0],[138,35],[0,149],[-141,-48],[0,-157]])assert.equal(grade.heightAt(x,z),0)
})
