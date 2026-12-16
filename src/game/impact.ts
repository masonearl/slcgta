// A planar oriented-box manifold. (fx,fz) is the forward unit vector.
// Each center is at the midpoint of the bumper-to-bumper span.
export type Hull = {
  x:number; z:number; fx:number; fz:number; halfLength:number; halfWidth:number
}

export function contact(a:Hull,b:Hull) {
  const x=a.x-b.x,z=a.z-b.z
  let nx=0,nz=0,depth=Infinity
  for(const body of [a,b])for(const side of [false,true]){
    const u=side?-body.fz:body.fx, v=side?body.fx:body.fz
    const project=(h:Hull)=>h.halfLength*Math.abs(u*h.fx+v*h.fz)+h.halfWidth*Math.abs(u*h.fz-v*h.fx)
    const offset=x*u+z*v
    const overlap=project(a)+project(b)-Math.abs(offset)
    if(overlap<=0)return
    if(overlap<depth){
      const sign=offset<0?-1:1
      depth=overlap;nx=sign*u;nz=sign*v
    }
  }
  return {nx,nz,depth}
}

export function impulse(hit:{nx:number,nz:number},vx:number,vz:number,massRatio:number) {
  const {nx,nz}=hit
  const closing=Math.max(0,-(vx*nx+vz*nz))
  const normal=1.16*closing/(1+massRatio)
  const slide=Math.max(-.24*normal,Math.min(.24*normal,(vx*nz-vz*nx)*.27))
  return {x:normal*nx-slide*nz,z:normal*nz+slide*nx,closing}
}
