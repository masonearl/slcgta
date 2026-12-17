import * as T from 'three'
import type {GroundHeight} from '../terrain'
import {Elevation,Fabric,finish,granite,lead,lip,pale,stone} from './fabric'
import {arcade,buttress,ovalWindow,star} from './windows'
import {towers} from './towers'

// X and Z come from the OSM outline, measured to the east and south of
// the Capitol. For the historical elevations and 2026 roof see README.md.
const cx=-312,cz=777.17
const doorOffset=6.966,tread=.291,steps=16
const apron=.52,threshold=3.478
const sites=[[-1,-1],[-1,1],[1,-1],[1,1]] as const

function flights(ground:GroundHeight) {
  const base=ground(cx,cz)
  return sites.map(([end,side])=>{
    const z=side*doorOffset,landing=end>0?24.66:23.69
    const bottom=landing+apron+steps*tread
    const foot=ground(cx+end*bottom,cz+z)-base
    const rise=(threshold-foot)/steps
    return {end,z,foot,rise,landing,bottom}
  })
}

type FootHeight=(x:number,z:number,previousY:number)=>number
export function templeWalk(ground:GroundHeight,normal:FootHeight):FootHeight {
  const stairs=flights(ground),base=ground(cx,cz)
  return (x,z,previousY)=>{
    const dist=Math.abs(x-cx)
    if(dist>=23.5&&dist<=30){
      for(const flight of stairs){
        const {bottom,landing}=flight
        if(dist<landing||dist>bottom||(x-cx)*flight.end<0||Math.abs(z-cz-flight.z)>1.669)continue
        const i=Math.min(steps,Math.floor((bottom-dist)/tread)+1)
        const height=base+flight.foot+i*flight.rise
        if(height<=previousY+.47)return height
      }
    }
    return normal(x,z,previousY)
  }
}

function nave(shell:Fabric,relief:Fabric){
  const width=37.32,depth=29.77,parapet=29.49
  shell.stage(0,0,-3.3,28.045,width,depth,stone)
  for(const side of [-1,1]){
    const f=new Elevation(shell,relief,0,side*depth/2,0,side)
    f.block(0,28.042,width,parapet-28.042,0,stone,-.59,0)
    const pitch=(width-.721)/8
    for(let i=0;i<9;i++)buttress(f,(i-4)*pitch,30.467,1.038,(side===1?i:17-i)*Math.PI/4)
    for(const v of [3.16,15.56,27.98]){
      f.block(0,v-.201,width,.244,.187,pale)
      f.block(0,v-.37,width,.146,.129,lip)
    }
    for(let i=0;i<8;i++){
      const u=(i-3.5)*pitch
      arcade(f,u,-.72,2.49,.934,'cellar')
      for(let j=0;j<2;j++){
        const v=3.944+j*12.404
        arcade(f,u,v,v+5.231,.953)
        ovalWindow(f,u,v+8.896,1.036)
        f.flat(u,v+6.147,3.51,.131,.124,lip)
        f.flat(u,v+6.286,3.51,.067,.164,pale)
      }
      // A run of short merlons and relief stars spans each bay.
      f.block(u,parapet-.272,3.587,.235,.121,pale,-.132)
      for(const s of [-1,1]){
        const v=u+s*.894
        f.block(v,parapet-.067,.753,.537,.067,stone,-.416)
        f.block(v,parapet+.466,.865,.116,.117,pale,-.5,1,relief)
        star(f,u+s*1.28,28.706,.236,.057)
      }
      star(f,u,28.769,.481,.046)
    }
  }
  // A copper standing-seam roof rises about eight feet from eave to ridge.
  const copper=0xa66040,seam=0xc27d54
  for(const side of [-1,1]){
    const ridge=.678*side,eave=13.63*side
    const ceil=30.531
    const points=(x:number,start:boolean):[number,number,number]=>[x,start?ceil:28.092,start?ridge:eave]
    const face=[points(-19,true),points(-19,false),points(19,false),points(19,true)]
    shell.face(side>0?face:face.reverse(),copper,finish.copper)
    for(let i=-33;i<=33;i++){
      const x=i*.566
      relief.shaft(points(x,true),points(x,false),.046,seam,4,.046,finish.copper)
    }
    for(let i=-32;i<33;i++){
      // Offset transverse copper joints on adjoining strips.
      for(let k=0;k<3;k++){
        const t=(k+.27+(i%2===0?.41:0))/3
        const z=(13.63-12.952*t)*side,y=28.092+2.439*t
        relief.stage((i+.5)*.566,z,y+.002,y+.023,.565,.04,0x844632,finish.copper)
      }
    }
    for(let i=0;i<5;i++){
      const y=28.08+2.442*i/5,z=(13.63-12.952*i/5)*side
      relief.stage(0,z,y+.018,y+.047,37.68,.043,0x7d4a36,finish.copper)
    }
    // Keep the narrow maintenance walk below the crenellated stone parapet.
    shell.stage(0,side*13.99,27.98,28.131,37.39,1.676,lip,1)
  }
  shell.stage(0,0,29.31,31.18,37.62,1.42,copper,finish.copper)
  shell.stage(0,0,31.18,31.26,37.68,1.58,seam,finish.copper)
  for(const s of [-1,1])for(const x of [-11.2,0,11.2]){
    const f=new Elevation(shell,relief,x,s*.712,0,s)
    f.flat(0,30.586,2.156,.431,.016,0x342821)
    for(let k=0;k<5;k++)f.flat(0,30.59+k*.083,2.151,.029,.032,0x765141,1,relief)
  }
}

export function templeSpires(heightAt:GroundHeight,dusk={value:0}) {
  const group=new T.Group(),shell=new Fabric(),relief=new Fabric()
  group.name='Salt Lake Temple'
  group.position.set(cx,heightAt(cx,cz),cz)
  nave(shell,relief)
  for(const end of [-1,1])for(const side of [-1,0,1])towers(shell,relief,end,side)
  for(const {end,z,foot,rise,landing,bottom} of flights(heightAt)){
    const portal=new Elevation(shell,relief,end*landing,z,end,0)
    portal.block(0,-3.15,4.197,31.38,.012,stone,-6.2,0)
    for(const v of [3.16,15.56,27.98])portal.block(0,v-.17,4.149,.196,.311,pale)
    arcade(portal,0,threshold,threshold+5.07,1.211,'door')
    arcade(portal,0,16.44,21.091,.938)
    for(const v of [12.84,25.22])ovalWindow(portal,0,v,.966)
    portal.block(0,28.22,4.163,.39,.335,lip,-1.2)
    shell.stage(end*(landing+apron/2),z,foot-.47,threshold,apron,3.382,stone,1)
    for(let i=0;i<steps;i++){
      const top=foot+rise*(i+1),x=end*(bottom-tread*(i+.5))
      shell.stage(x,z,foot-.47,top,tread+.006,3.382,stone,1)
      relief.stage(x+end*(tread/2-.022),z,top-.048,top+.005,.052,3.39,pale,1)
    }
    for(const sign of [-1,1]){
      const r=z+sign*1.544
      // Turned lower guard posts, collars and a continuous lower return.
      const bottomX=end*(bottom-.057),topX=end*(landing+apron+.014)
      relief.shaft([bottomX,foot+rise+.45,r],[topX,threshold+.51,r],.027,lead,6)
      for(let j=0;j<4;j++){
        const i=j*5
        const h=foot+rise*(i+1)
        const x=end*(bottom-tread*(i+.5))
        relief.stage(x,r,h-.107,h+1,.062,.062,lead,1,8)
        relief.stage(x,r,h,h+.118,.143,.143,lead,1,8)
        relief.stage(x,r,h+.79,h+.862,.098,.098,lip,1,8)
        if(j===0)relief.sphere(x,h+1.025,r,.083,lead,1,8)
      }
      shell.shaft([end*(bottom-.057),foot+rise+.98,r],[end*(landing+apron+.014),threshold+1.04,r],.044,lead,6)
    }
  }
  const mat=granite(dusk)
  const mass=shell.mesh(mat,true),ornament=relief.mesh(mat,false)
  mass.name='Temple walls, six spires and copper roof'
  ornament.name='Stone reliefs and window tracery'
  const detail=new T.LOD()
  detail.addLevel(ornament,0)
  detail.addLevel(new T.Group(),258,.081)
  group.add(mass,detail)
  return group
}
