import * as T from 'three'

// Cosmetic deformation only. Use immutable rest positions to keep impact
// zones bounded. A reset restores the exact source mesh without a reload.
export function crumple(body:T.Group) {
  const original=new Map<T.BufferGeometry,Float32Array>()
  const dents=[0,0,0,0] // nose, tail, right door, left door
  function strike(right:number,forward:number,closing:number) {
    if(closing<6)return
    const zone=Math.abs(forward)>=Math.abs(right)?(forward>0?0:1):(right>0?2:3)
    const depth=Math.min(1,dents[zone]+Math.pow(Math.min(1,(closing-5)/28),1.36))
    if(dents[zone]===depth)return
    dents[zone]=depth
    for(const item of body.children){
      if(!(item instanceof T.Mesh))continue
      const geo:T.BufferGeometry=item.geometry
      const points=geo.getAttribute('position')
      if(!original.has(geo))original.set(geo,new Float32Array(points.array))
      const data=original.get(geo)!
      for(let i=0;i<points.count;i++){
        const x=data[3*i],y=data[3*i+1],z=data[3*i+2]
        const end=T.MathUtils.smoothstep(Math.abs(z),1.62,2.34)*dents[z>0?1:0]
        const side=T.MathUtils.smoothstep(Math.abs(x),.64,.976)*(1-T.MathUtils.smoothstep(Math.abs(z),.22,1.15))*
          (1-T.MathUtils.smoothstep(y,.66,1.08))*dents[x>0?2:3]
        const fold=Math.sin(x*13+y*7+z*21)
        points.setXYZ(i,
          x-Math.sign(x)*(.129+.019*fold)*side,
          y+end*(.032+.042*fold)+side*.017*fold,
          z-Math.sign(z)*(.261+.029*fold)*end)
      }
      points.needsUpdate=true
      geo.computeVertexNormals()
    }
  }
  function repair(){
    for(const [geo,data] of original){
      const points=geo.getAttribute('position')
      points.array.set(data)
      points.needsUpdate=true
      geo.computeVertexNormals()
    }
    original.clear()
    dents.fill(0)
  }
  return {strike,repair}
}
