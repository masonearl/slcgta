import * as T from 'three'
import type {Interior, World} from '../game'
import {bodywork} from '../game/bodywork'

// Independent collision layers keep the surface streets, pedestrians and
// trains out of these playable spaces. Only construct them on a first visit.
export type RoomId='parking'|'stars'|'eccles'
export const roomNames={parking:'City Creek East · P1',stars:'The Star Vault',eccles:'Eccles Theater · Lobby'}
const silver=0xb3b5b6,stone=0xc9c1ae,slate=0x252f3b,bronze=0xaa7539,white=0xf2ede5,gold=0xffce72,blue=0x1167a0
export function makeRoom(id:RoomId,ground:World['heightAt'],reward:()=>void):Interior{
  const parking=id==='parking',vault=id==='stars'
  const [cx,cz,w,d,h]=parking?[-106,1038,96,58,5.6]:vault?[-312,777,26,32,10]:[-211,1223,22,40,17]
  const base=ground(cx,cz)-(parking?10:vault?14:0)
  const scene=new T.Scene()
  scene.name=roomNames[id]
  scene.background=new T.Color(vault?0x101624:0x292b30)
  const root=new T.Group()
  root.position.set(cx,base,cz)
  scene.add(root)
  const entry=parking?[37,0,-Math.PI/2]:vault?[0,12,0]:[-4.8,-11,Math.PI-.32]
  const room:Interior={name:scene.name,scene,
    bounds:{minX:cx-w/2,minZ:cz-d/2,maxX:cx+w/2,maxZ:cz+d/2},obstacles:[],
    floor:(x,z)=>base+(parking&&Math.abs(z-cz)<=4.75?Math.max(0,x-cx-24)*.114:0),
    start:{x:cx+entry[0],z:cz+entry[1],yaw:entry[2],cameraTilt:parking?0:vault?-.10:-.35}}
  const warm=vault?0xa2b5ff:parking?0xe2edff:0xfff2e2
  root.add(new T.HemisphereLight(warm,0x9e988c,vault?1.35:1.82))
  const sun=new T.DirectionalLight(0xffefd8,1.44)
  sun.position.set(-3,7,4)
  root.add(sun,sun.target)
  const prop=new T.Object3D()
  const batches=[new Map<number,T.Matrix4[]>(),new Map<number,T.Matrix4[]>()]
  function box(x:number,y:number,z:number,sx:number,sy:number,sz:number,color:number,glow=false,yaw=0,roll=0){
    prop.position.set(x,y,z)
    prop.scale.set(sx,sy,sz)
    prop.rotation.set(0,yaw,roll,'YXZ')
    prop.updateMatrix()
    const batch=batches[Number(glow)]
    if(!batch.has(color))batch.set(color,[])
    batch.get(color)!.push(prop.matrix.clone())
  }
  function solid(x:number,z:number,sx:number,sz:number,height=h){
    room.obstacles.push({minX:cx+x-sx/2,maxX:cx+x+sx/2,minZ:cz+z-sz/2,maxZ:cz+z+sz/2,maxY:base+height})
  }
  function sign(text:string,x:number,y:number,z:number,width:number,height:number,yaw:number,bg='#182333',ink='#fff3c9'){
    const page=document.createElement('canvas')
    page.width=768;page.height=192
    const c=page.getContext('2d')!
    c.fillStyle=bg;c.fillRect(0,0,768,192)
    c.textAlign='center';c.textBaseline='middle'
    c.font='bold 106px Arial';c.fillStyle=ink;c.fillText(text,384,100,707)
    const tex=new T.CanvasTexture(page)
    tex.colorSpace=T.SRGBColorSpace
    const board=new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({map:tex}))
    board.position.set(x,y,z);board.rotation.y=yaw
    root.add(board)
  }
  function lamp(x:number,y:number,z:number,tint:number,intensity:number){
    const light=new T.PointLight(tint,intensity,17,2)
    light.position.set(x,y,z)
    root.add(light)
  }
  const finish=parking?0x858583:vault?0x273446:0xe2d8cb
  if(parking||vault)box(0,-.16,0,w,.32,d,parking?0x676966:0x222b38)
  else root.add(lobbyFloor())
  box(0,h+.15,0,w,.3,d,finish)
  for(const s of [-1,1]){
    box(0,h/2,s*d/2,w,h,.18,finish)
    box(s*w/2,h/2,0,.18,h,d,finish)
    box(0,.34,s*(d/2-.12),w,.64,.08,slate)
    box(s*(w/2-.12),.34,0,.08,.64,d,slate)
  }
  if(parking||vault){
    for(let x=-w/2;x<w/2;x+=parking?6:1.4)box(x,.003,0,.016,.006,d,slate)
    for(let z=-d/2;z<d/2;z+=parking?6:1.4)box(0,.003,z,w,.006,.016,slate)
  }

  if(parking){
    // The public State Street portal leads to a playable interpretation of
    // one parking level. The internal layout and stall counts are estimates.
    box(36,1.368-.13,0,24.21,.26,9,0x707170,false,0,Math.atan(.114))
    for(const s of [-1,1]){
      box(36,1.95,4.62*s,24.25,1.25,.28,stone,false,0,Math.atan(.114))
      box(36,2.56,4.62*s,24.25,.09,.31,0xf1ac22,false,0,Math.atan(.114))
      solid(36,4.62*s,24,.31,4)
      box(0,1.4,28.85*s,96,1.12,.12,blue)
      box(47.78,2.89,13*s,.21,5.65,16,0x333c44)
    }
    sign('STATE ST   ↑',47.65,4.5,0,6.3,1.11,-Math.PI/2,'#186644')
    sign('P1   •   CITY CREEK EAST',21,4.21,0,9.38,1.18,Math.PI/2,'#145787')
    sign('EXIT   ↑',20.92,4.21,0,9.38,1.18,-Math.PI/2,'#126040')
    // Crosswalk and a striped landing at the lift core.
    for(let i=0;i<11;i++)box(-44,.027,i*.93-4.65,2.45,.012,.46,white)
    for(const s of [-1,1])for(let i=0;i<4;i++){
      box(-44,.57,s*(5.2+i*1.63),.18,1.14,.18,0xffbe32)
      box(-44,.84,s*(5.2+i*1.63),.19,.16,.19,slate)
    }
    const cars=[bodywork(0),bodywork(1),bodywork(2)]
    const colors=[0xa7b4bc,0x5b6573,0x694138,0xe1dad2,0x2f4263]
    let serial=0
    for(let i=-4;i<=4;i++){
      const x=i*9-6
      box(x,5.29,0,.56,.68,58,0xa19e95)
      for(const z of [-24,-15,-6,6,15,24]){
        if(x>23&&Math.abs(z)===6)continue
        solid(x,z,.78,.78)
        box(x,2.68,z,.78,5.36,.78,0xc8c7bd)
        box(x,1.72,z,.795,1.55,.795,blue)
        box(x,.38,z,.812,.76,.812,slate)
        box(x,.79,z,.813,.12,.813,0xfcb928)
        for(const s of [-1,1])sign('P1',x+.402*s,1.89,z,.72,.62,s*Math.PI/2,'#125789')
      }
      for(const z of [-19.5,0,19.5]){
        box(x+2,5.04,z,3.52,.13,.41,0x353c48)
        box(x+2,4.96,z,3.41,.056,.31,0xf5fbff,true)
      }
    }
    for(const z of [-25.8,-9.1,9.1,25.8]){
      for(let i=0;i<21;i++){
        const x=-42+3*i
        box(x,.013,z,.086,.018,5.36,white)
        if(i===20||((i*13+Math.round(z*4))%7+7)%7>2)continue
        const car=cars[serial%3],yaw=z<0?Math.PI:0
        for(const [j,part] of car.entries()){
          const mesh=part.clone()
          if(!j&&part.material instanceof T.MeshStandardMaterial){const paint=part.material.clone();paint.color.setHex(colors[serial%5]);mesh.material=paint}
          mesh.rotation.y=yaw
          mesh.position.set(x+1.5,.02,z)
          root.add(mesh)
        }
        solid(x+1.5,z,2,4.9,1.96)
        box(x+1.5,.017,z,2.22,.02,5,0x363a3c)
        serial++
      }
    }
    for(const [x,number] of [[-32,3],[-7,2],[12,1]]){
      for(const side of [-1,1]){
        sign('EAST   '+number,x,3.22,5.57*side,2.08,.75,side>0?Math.PI:0,'#155681')
        box(x,4.23,5.59*side,.059,1.35,.059,slate)
      }
    }
    for(const z of [-16.5,16.5]){
      box(-2,4.91,z,91,.17,.17,0xb04131)
      box(-2,4.87,z+.4,91,.09,.09,0x555559)
    }
    for(const x of [-35,-16,5,17]){
      box(x,.017,0,2,.02,.18,white)
      for(const s of [-1,1])box(x-.68,.017,.3*s,1,.02,.18,white,false,-s*.68)
    }
    box(-47.76,1.75,0,.34,3.5,9,blue)
    for(const z of [-2,2]){
      box(-47.55,1.31,z,.14,2.62,2.1,0x9ca3a5)
      box(-47.47,1.31,z,.04,2.62,.04,slate)
    }
    sign('EAST ELEVATORS',-47.37,3.12,0,7.4,.78,Math.PI/2)
    lamp(29,4.6,0,0xffe3af,61)
    lamp(0,4.8,0,0xbad8ff,78)
  }else if(vault){
    // A fantasy observatory with no relationship to the building's real interior.
    for(let i=-2;i<=2;i++){
      const z=i*6
      for(const s of [-1,1]){
        box(s*10.38,4.44,z,1.17,8.88,1.17,stone)
        solid(s*10.38,z,1.17,1.17)
        for(const y of [.3,.85,7.6,8.2])box(s*10.38,y,z,1.53,.31,1.53,bronze)
        box(s*10.38,3.64,z+.6,.12,5.17,.05,gold,true)
        box(6*s,8.21,z,10.15,.68,.78,0x9b876d,false,0,-.17*s)
      }
      box(0,9.14,z,.4,.56,.89,gold,true)
    }
    const gems:T.Mesh[]=[]
    const colors=[0x83e5ff,0xfed574,0xc8aaff]
    for(const [i,[x,z]] of [[-6,4],[6,4],[0,-6]].entries()){
      const geo=new T.OctahedronGeometry(.69)
      const crystal=new T.Mesh(geo,new T.MeshStandardMaterial({color:colors[i],emissive:colors[i],emissiveIntensity:.8,flatShading:true}))
      crystal.position.set(x,1.76,z)
      root.add(crystal)
      gems.push(crystal)
      box(x,.036,z,2.18,.07,2.18,bronze,false,Math.PI/4)
      box(x,.08,z,1.89,.02,1.89,slate,false,Math.PI/4)
      lamp(x,2.9,z,colors[i],24)
    }
    const dial=new T.Group()
    root.add(dial)
    dial.position.set(0,4.85,-15.42)
    for(const r of [1.4,2.64,3.23]){
      const hoop=new T.Mesh(new T.TorusGeometry(r,.043,6,64),new T.MeshBasicMaterial({color:gold}))
      dial.add(hoop)
    }
    for(let i=0;i<12;i++){
      const tip=new T.Mesh(new T.OctahedronGeometry(.25),new T.MeshBasicMaterial({color:colors[i%3]}))
      tip.position.set(Math.sin(i*Math.PI/6)*2.63,Math.cos(i*Math.PI/6)*2.63,.12)
      dial.add(tip)
    }
    sign('THE STAR VAULT',0,8.89,-15.62,9.4,1.18,0)
    let time=0,found=0
    room.update=(dt,x,z)=>{
      time+=dt
      dial.rotation.z=time*(found===3?.43:.024)
      for(const [i,gem] of gems.entries()){
        gem.rotation.y+=dt*1.52
        gem.rotation.x=.3+Math.sin(time*1.35+i)*.3
        gem.position.y=1.75+.23*Math.sin(time*2+i)
        if(gem.visible&&Math.hypot(x-cx-gem.position.x,z-cz-gem.position.z)<1.66){
          gem.visible=false
          found++
          room.name=roomNames.stars+' · '+found+'/3'
          if(found===3)reward()
        }
      }
    }
  }else{
    // A long view south along Main, using Pelli Clarke's atrium photograph.
    // The pale window bays sit opposite a stack of bow-front galleries.
    const porcelain=0xeae6df
    for(let i=-4;i<=4;i++){
      const z=4.4*i
      box(-10.82,8.46,z,.2,16.9,4.34,0x526077)
      box(-10.42,8.46,z-2.17,.62,16.95,.55,porcelain)
      for(let j=-1;j<=1;j++)box(-10.57,8.46,z+j*1.07,.15,16.91,.069,white)
      for(const y of [3.5,4.1,5,6.7,8.4,10.1,11.8,13.5,15.2])
        box(-10.59,y,z,.16,y===5?.45:.08,4.36,porcelain)
      for(const s of [-1,1]){
        box(-10.34,1.73,z+s*.94,.1,3.46,1.81,0x384650)
        box(-10.22,1.2,z+s*.13,.06,.96,.047,stone)
      }
      box(10.37,8.5,z,.64,17,.6,porcelain)
      for(const x of [-9.6,-7.9,-6.2])for(const dz of [-1,1]){
        box(x,16.86,z+dz,.21,.06,.21,0xfffaf2,true)
      }
    }
    box(-8,16.95,0,6,.17,40,porcelain)
    for(let i=0;i<101;i++)box(1,16.89,-19.96+i*.398,11.9,.23,.29,0xae7646)
    const post=new T.CylinderGeometry(.32,.32,16.96,18)
    const plaster=new T.MeshStandardMaterial({color:porcelain})
    for(const z of [-16,-9,0,9,16]){
      const column=new T.Mesh(post,plaster)
      column.position.set(5.9,8.48,z)
      root.add(column)
      solid(5.9,z,.62,.62)
    }
    // Translucent panels, brightly colored glass skirts, white soffits
    // and stainless fittings follow a continuous arc in plan.
    const bow=(z:number)=>2.1+3.4*(z/19.8)**2
    const sheet=new T.BoxGeometry()
    for(const [level,y] of [5.3,9.85,14.3].entries()){
      const tint=[0x0759bd,0xc0572c,0xf0a046][level]
      const balustrade=new T.InstancedMesh(sheet,new T.MeshStandardMaterial({
        color:tint,roughness:.21,metalness:.16,transparent:true,opacity:.48,depthWrite:false
      }),36)
      for(let j=0;j<36;j++){
        const z=(j-17.5)*1.1
        const x=bow(z),angle=Math.atan2(bow(z+.55)-bow(z-.55),1.1)
        const length=1.1/Math.cos(angle)
        box((x+11)/2,y,z,11-x,.45,1.11,porcelain)
        box(x,y,z,.39,.46,length+.01,porcelain,false,angle)
        box(x-.21,y+.19,z,.07,.78,length,tint,false,angle)
        box(x-.26,y+1.43,z,.066,.042,length,silver,false,angle)
        box(x-.26,y+.63,z,.033,1.58,.037,silver)
        for(const dy of [.02,.21])box(x-.29,y+dy,z,.04,.04,.04,white,true)
        if(j%2===0)box(x+.64,y-.244,z,.178,.033,.178,0xfffaf2,true)
        prop.position.set(x-.23,y+.98,z)
        prop.scale.set(.045,.87,length-.015)
        prop.rotation.set(0,angle,0)
        prop.updateMatrix()
        balustrade.setMatrixAt(j,prop.matrix)
      }
      root.add(balustrade)
    }
    // A light cove over the stained wood doors.
    box(9.93,4.97,0,1.53,.22,22,porcelain)
    box(9.17,4.85,0,.11,.075,21.81,0xffdfb8,true)
    for(let i=0;i<5;i++){
      const z=(i-2)*4.23
      box(10.26,1.91,z,.7,3.82,3.68,slate)
      for(const side of [-1,1]){
        box(9.81,1.61,z+side*.81,.31,3.21,1.57,0x774331)
        box(9.6,1.31,z+side*.18,.15,.72,.048,gold)
        box(9.62,1.88,z+side*.81,.07,.66,.27,0x352f2a)
        box(9.61,.16,z+side*.81,.07,.24,1.51,bronze)
      }
    }
    for(let j=-42;j<=42;j++)box(9.72,10.95,j*.45,.27,11.44,.096,0x855335)
    sign('DELTA PERFORMANCE HALL',9.58,4.26,0,13.51,1.02,-Math.PI/2)
    // Each suspended globe has a fine shell of individual warm bulbs.
    // All spheres and all bulbs share two draw calls.
    const lights=24,points=104
    const globe=new T.InstancedMesh(new T.SphereGeometry(1,16,12),
      new T.MeshBasicMaterial({color:0xffe5ba,transparent:true,opacity:.13,depthWrite:false}),lights)
    const lamps=new T.InstancedMesh(new T.OctahedronGeometry(1),
      new T.MeshBasicMaterial({color:0xfff5e7,toneMapped:false}),lights*points)
    const matrix=new T.Matrix4()
    for(let i=0;i<lights;i++){
      const a=2.4*i,z=i*1.44-16.56,x=-2.65+1.96*Math.cos(a)
      const y=8.44+3.3*Math.sin(i*1.29)+1.32*Math.cos(a)
      const r=.39+.23*(1+Math.sin(7.91*i))
      box(x,(y+16.78)*.5,z,.016,16.78-y,.016,silver)
      globe.setMatrixAt(i,matrix.makeScale(r,r,r).setPosition(x,y,z))
      const bulb=.044*r
      for(let j=0;j<points;j++){
        const v=1-2*(j+.5)/points,t=j*2.399963,b=r*Math.sqrt(1-v*v)
        lamps.setMatrixAt(i*points+j,matrix.makeScale(bulb,bulb,bulb).setPosition(x+b*Math.sin(t),y+v*r,z+b*Math.cos(t)))
      }
    }
    root.add(globe,lamps)
    for(const s of [-1,1]){
      const z=19.81*s
      box(-4.18,10.06,z,11.69,13.7,.18,0x8194ad,true)
      for(let j=0;j<=9;j++)box(-10.04+j*1.3,10.06,z-.14*s,.08,13.7,.08,porcelain)
      for(let j=0;j<=8;j++)box(-4.18,3.35+j*1.68,z-.14*s,11.76,.083,.08,porcelain)
      box(-2,.62,s*15.4,5,1.24,1.3,0x514b43)
      box(-2,1.27,s*15.4,5.13,.09,1.42,porcelain)
      solid(-2,s*15.4,5,1.3,1.32)
      sign(s>0?'BOX OFFICE':'ECCLES THEATER',-3,3.93,19.59*s,8.55,1.07,s>0?Math.PI:0)
      lamp(-1,6,s*7,0xffe6c9,184)
    }
    // A switchback stair at the south end, outside the playable lobby floor.
    for(let i=0;i<31;i++){
      const x=7.8-i*.32,y=(i+1)*5.52/31
      box(x,y/2,17.75,.323,y,2.86,porcelain)
      box(x-.153,y,17.75,.033,.03,2.86,bronze)
    }
    box(2.95,3.22,16.28,11.4,.82,.18,porcelain,false,0,-.51)
    solid(2.95,17.75,10,3,5.52)
  }
  for(const [i,batch] of batches.entries()){
    const total=[...batch.values()].reduce((count,array)=>count+array.length,0)
    const mesh=new T.InstancedMesh(new T.BoxGeometry(),i?new T.MeshBasicMaterial():new T.MeshStandardMaterial({roughness:.71}),total)
    let k=0
    for(const [color,matrices] of batch)for(const m of matrices){
      mesh.setMatrixAt(k,m);mesh.setColorAt(k++,new T.Color(color))
    }
    root.add(mesh)
  }
  return room
}

// Bake the tile seams, pools of light under the gallery and contact shade
// into one floor texture. No real-time reflection camera or shadow pass.
function lobbyFloor(){
  const canvas=document.createElement('canvas')
  canvas.width=1024;canvas.height=2048
  const c=canvas.getContext('2d')!
  c.scale(canvas.width/22,canvas.height/40)
  c.translate(11,20)
  c.fillStyle='#b9ada2'
  c.fillRect(-11,-20,22,40)
  for(let col=0;col<16;col++)for(let row=0;row<30;row++){
    const v=(17*col+37*row+col*row)%7
    c.fillStyle='rgb('+(219+v)+','+(211+v)+','+(201+v)+')'
    c.fillRect(col*1.375-11,4*row/3-20,1.36,1.318)
  }
  function shade(x:number,z:number,w:number,h:number,color:string){
    c.save()
    c.translate(x,z)
    c.scale(w,h)
    const g=c.createRadialGradient(0,0,.09,0,0,1)
    g.addColorStop(0,color)
    g.addColorStop(1,'transparent')
    c.fillStyle=g
    c.fillRect(-1,-1,2,2)
    c.restore()
  }
  shade(10,0,10,31,'#3b2b217d')
  shade(-10.9,0,2,29,'#2d39505c')
  for(const z of [-16,-9,0,9,16])shade(5.9,z,1.29,1.29,'#211a13aa')
  for(let j=-4;j<=4;j++){
    shade(-8.4,j*4.4,3.5,1.51,'#f1f8ffb4')
    shade(7,j*4.4,2.46,1.48,'#fff3da80')
    shade(-2,j*4.4,1.45,2.1,'#fff9e274')
  }
  for(const z of [-15.4,15.4])shade(-2,z,4.6,1.76,'#433934b2')
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return new T.Mesh(new T.PlaneGeometry(22,40).rotateX(-Math.PI/2),
    new T.MeshStandardMaterial({map,roughness:.31,metalness:.09}))
}
