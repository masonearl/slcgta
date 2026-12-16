import * as T from 'three'
import tracks from './track.json'
import {Parts,material} from '../game/geometry'
import {contact,impulse,type Hull} from '../game/impact'
import type {createGame, World} from '../game'

type State=ReturnType<typeof createGame>['state']
export const stops=[
  {name:'Gallivan Plaza',x:-244,z:1550},
  {name:'City Center',x:-245,z:1066},
  {name:'Temple Square',x:-558,z:898},
  {name:'Arena',x:-1046,z:898}
]

// Curvilinear distance along each mapped rail centerline, in metres.
export function alignment(path:number[][]){
  let total=0
  const marks=path.map(([x,z],i)=>{
    if(i)total+=Math.hypot(x-path[i-1][0],z-path[i-1][1])
    return total
  })
  function at(s:number){
    const i=Math.max(1,marks.findIndex(m=>m>=Math.min(s,total)))
    const t=Math.max(0,Math.min(1,(s-marks[i-1])/(marks[i]-marks[i-1])))
    return {x:T.MathUtils.lerp(path[i-1][0],path[i][0],t),z:T.MathUtils.lerp(path[i-1][1],path[i][1],t)}
  }
  const platforms=stops.map(p=>{
    let best=Infinity,along=0
    for(let i=1;i<marks.length;i++){
      const [x,z]=path[i-1],dx=path[i][0]-x,dz=path[i][1]-z
      const t=T.MathUtils.clamp(((p.x-x)*dx+(p.z-z)*dz)/(dx*dx+dz*dz),0,1)
      const gap=Math.hypot(p.x-x-t*dx,p.z-z-t*dz)
      if(gap<best){best=gap;along=marks[i-1]+t*(marks[i]-marks[i-1])}
    }
    return along
  })
  return {platforms,at}
}

function coach(cab:boolean){
  const p=new Parts()
  const white=material(0xd9dce0), glass=material(0x1b3445), dark=material(0x24272c)
  const red=material(0xb62d29),blue=material(0x284d76),metal=material(0x737982)
  const lamp=material(0xffe8b8)
  p.box(white,2.62,2.88,8.83,0,1.91,0,.17)
  p.box(dark,2.51,.33,8.66,0,.47,0)
  p.box(metal,2.27,.31,6.5,0,3.44,.1,.079)
  for(let i=-2;i<=2;i++)p.box(dark,1.86,.047,.78,0,3.613,i*1.14)
  for(const side of [-1,1]){
    p.box(glass,.045,1.36,8.55,side*1.31,2.29,0)
    p.box(red,.05,.17,8.59,side*1.314,3.048,0)
    p.box(blue,.052,.21,8.57,side*1.312,.78,0)
    for(let i=-3;i<=3;i++){
      const x=side*1.349,z=i*1.14
      p.box(dark,.045,1.36,.057,x,2.29,z+.5)
      p.box(metal,.043,.043,1.073,x,2.69,z-.039)
      if(i===-1||i===2){
        p.box(dark,.053,2.41,1.26,x,1.739,z)
        for(const h of [-1,1]){
          p.box(blue,.058,2.34,.556,x+side*.032,1.74,z+h*.303)
          p.box(glass,.064,1.42,.445,x+side*.05,2.08,z+h*.303)
          p.box(lamp,.069,.083,.078,x+side*.057,1.44,z+h*.109)
        }
      }
    }
    for(const z of [-2.84,-1.65,1.65,2.84]){
      p.add(new T.CylinderGeometry(.335,.335,.32,14).rotateZ(Math.PI/2),dark,side*.784,.47,z)
      p.box(metal,.39,.32,.46,side*1.05,.42,z)
    }
    if(cab){
      p.box(lamp,.42,.175,.073,side*.851,1.066,-4.46)
      p.box(red,.169,.155,.07,side*1.054,1.33,-4.45)
    }
  }
  if(cab){
    p.box(glass,2.45,1.59,.113,0,2.45,-4.387,.042)
    p.box(dark,2.52,.34,.14,0,.65,-4.43)
    p.box(blue,2.47,.155,.09,0,1.52,-4.44)
    p.box(dark,.054,1.26,.048,0,2.33,-4.458)
    p.box(dark,1.68,.325,.074,0,3.025,-4.466)
  }else{
    for(const s of [-1,1]){
      p.box(dark,2.45,2.67,.71,0,1.97,s*4.46)
      p.line(metal,.038,[[s*.55,3.62,-1.43],[s*.55,4.38,.49],[s*.55,5.14,-1.28]],3)
    }
    p.box(dark,1.89,.069,.126,0,5.14,-1.28)
  }
  return p.fabric(new T.MeshStandardMaterial({vertexColors:true,metalness:.24,roughness:.41}))
}

export function createRail(world:World){
  const group=new T.Group()
  group.name='Downtown rail shuttle'
  const nose=coach(true),middle=coach(false)
  const trains=tracks.map((path,index)=>{
    const {platforms,at}=alignment(path)
    let stop=index===0?1:3,direction=index===0?1:-1
    let distance=platforms[stop],speed=0,dwell=index===0?13:8
    const board=typeof document==='undefined'?undefined:document.createElement('canvas')
    if(board){board.width=512;board.height=96}
    const ctx=board?.getContext('2d')
    const map=board?new T.CanvasTexture(board):new T.Texture()
    map.colorSpace=T.SRGBColorSpace
    const display=new T.MeshBasicMaterial({map,toneMapped:false})
    function show(){
      if(!ctx)return
      ctx.fillStyle='#121619';ctx.fillRect(0,0,512,96)
      ctx.fillStyle='#ffbb51';ctx.font='bold 68px monospace';ctx.textAlign='center'
      ctx.fillText(stops[stop].name.toUpperCase(),256,73,476)
      map.needsUpdate=true
    }
    show()
    const sections=[-1,0,1].map(end=>{
      const car=(end?nose:middle).clone()
      if(end){
        const sign=new T.Mesh(new T.PlaneGeometry(1.59,.295),display)
        sign.position.set(0,3.023,-4.51);sign.rotation.y=Math.PI
        car.add(sign)
      }
      group.add(car)
      const hull:Hull={x:0,z:0,fx:0,fz:1,halfWidth:1.38,halfLength:4.58}
      return {end,car,hull}
    })
    function update(dt:number){
      if(dwell>0){
        dwell-=dt
        if(dwell<=0){
          if(stop===0)direction=1
          if(stop===3)direction=-1
          stop+=direction;show()
        }
      }else{
        const gap=Math.abs(platforms[stop]-distance)
        const q=at(distance)
        const curve=q.x>-348&&q.z<997
        const target=Math.min(curve?6.4:13.4,Math.sqrt(2*1.23*gap))
        speed=T.MathUtils.clamp(target,speed-dt*1.53,speed+dt*1.12)
        distance+=direction*Math.min(gap,dt*speed)
        if(gap<.08){speed=0;distance=platforms[stop];dwell=12}
      }
      for(const {end,car,hull} of sections){
        const m=distance+end*9.16,a=at(m-4.58),b=at(m+4.58)
        const l=Math.hypot(b.x-a.x,b.z-a.z)
        const ay=world.heightAt(a.x,a.z),by=world.heightAt(b.x,b.z)
        hull.x=(a.x+b.x)/2;hull.z=(a.z+b.z)/2
        hull.fx=(b.x-a.x)/l;hull.fz=(b.z-a.z)/l
        car.position.set(hull.x,(ay+by)*.5,hull.z)
        car.rotation.set((end||1)*Math.atan2(by-ay,l),Math.atan2(-hull.fx,-hull.fz)+(end<0?Math.PI:0),0,'YXZ')
      }
    }
    update(0)
    return {update,sections,get speed(){return speed*direction}}
  })
  const occupied=trains.flatMap(t=>t.sections.map(s=>s.hull))
  function update(dt:number,state:State) {
    if(!group.visible)return
    for(const train of trains)train.update(dt)
    if(state.mode==='drone')return
    const foot=state.mode==='walk'
    const p=foot?state.walkerPosition:state.carPosition,v=foot?state.walkerVelocity:state.carVelocity
    for(const train of trains)for(const {hull,car} of train.sections){
      if(Math.abs(p.x-hull.x)>8||Math.abs(p.z-hull.z)>8||p.y>car.position.y+3.66)continue
      const hit=contact({x:p.x,z:p.z,fx:Math.sin(state.yaw),fz:-Math.cos(state.yaw),
        halfLength:foot?.3:2.32,halfWidth:foot?.3:.999},hull)
      if(!hit)continue
      const {nx,nz,depth}=hit
      p.x+=nx*(depth+.01);p.z+=nz*(depth+.01)
      const dv=impulse(hit,v.x-train.speed*hull.fx,v.z-train.speed*hull.fz,.032)
      if(foot){v.x=0;v.z=0;return}
      v.x+=dv.x;v.z+=dv.z
      return {strength:dv.closing,nx,nz,spin:0}
    }
  }
  return {group,update,occupied}
}
