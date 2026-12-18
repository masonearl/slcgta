import * as T from 'three'
import type {Interior} from '../game'
import {items,type Product} from '../game/inventory'
import {stock,type Door} from './retail'

// Self-contained interiors keep the two retail floors independent of the
// building collision mesh. Only one fit-out is resident at a time.
export function boutique(door:Door):Interior{
  const {name,x:cx,y:base,z:cz}=door
  const {accent,goods}=stock(name)
  const scene=new T.Scene(),root=new T.Group()
  scene.background=new T.Color(0x302621)
  root.position.set(cx,base,cz)
  scene.add(root)
  const room:Interior={scene,name,products:goods,floor:()=>base,
    start:{x:cx,z:cz+3.25,yaw:0,cameraTilt:.025},obstacles:[],
    bounds:{minX:cx-6,maxX:cx+6,minZ:cz-7,maxZ:cz+7},
    dispose(){
      root.traverse(o=>{
        if(o instanceof T.Mesh){
          o.geometry.dispose()
          o.material.map?.dispose()
          o.material.dispose()
          if(o instanceof T.InstancedMesh)o.dispose()
        }
      })
    }}
  const wood=0xab7850,brass=0xc79b59,cream=0xe6d8bd,iron=0x302a29
  const mat=new T.MeshStandardMaterial({roughness:.6})
  const lit=new T.MeshBasicMaterial({toneMapped:false})
  const forms=[new T.BoxGeometry(),new T.CylinderGeometry(.5,.5,1,12),new T.BoxGeometry(),new T.TorusGeometry(.5,.055,6,22)]
  const batches=forms.map(()=>[] as [T.Matrix4,number][])
  const obj=new T.Object3D()
  function box(x:number,y:number,z:number,w:number,h:number,d:number,color:number,type=0){
    obj.position.set(x,y,z);obj.scale.set(w,h,d);obj.updateMatrix()
    batches[type].push([obj.matrix.clone(),color])
  }
  function fixture(x:number,z:number,w:number,d:number,h:number){
    room.obstacles.push({minX:cx+x-w/2,maxX:cx+x+w/2,minZ:cz+z-d/2,maxZ:cz+z+d/2,maxY:base+h})
  }
  function sign(text:string,x:number,y:number,z:number,w:number,h:number,back=false){
    const c=document.createElement('canvas')
    c.width=1024;c.height=192
    const ctx=c.getContext('2d')!
    ctx.fillStyle='#'+accent.toString(16).padStart(6,'0')
    ctx.fillRect(0,0,c.width,c.height)
    ctx.font=goods.includes('chain')?'italic 122px Georgia':'bold 113px Arial'
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fff5db'
    ctx.fillText(text,512,102,966)
    const map=new T.CanvasTexture(c)
    map.colorSpace=T.SRGBColorSpace
    const board=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,toneMapped:false}))
    board.position.set(x,y,z)
    if(back)board.rotation.y=Math.PI
    root.add(board)
  }
  const key=new T.DirectionalLight(0xfff1db,1.32)
  key.position.set(3,8,4)
  root.add(new T.HemisphereLight(0xfff6ea,0xd5b294,1.84),key,key.target)
  const lamp=new T.PointLight(0xffedd4,28,10)
  lamp.position.set(0,3.5,-3)
  root.add(lamp)
  box(0,4.86,0,12,.15,14,cream)
  const soda=name==='Rocket Fizz'
  for(let i=0;i<12;i++)for(let j=0;j<14;j++){
    const shade=soda?((i+j)%2?0x433638:0xf0e6cd):[0xc8ac8b,0xc5aa8d,0xd2b797][(i*31+j*7)%3]
    box(i-5.5,-.05,j-6.5,.997,.1,.997,shade)
  }
  for(const s of [-1,1]){
    box(6*s,2.4,0,.16,4.8,14,cream)
    box(0,2.4,7*s,12,4.8,.16,cream)
    box(2.85*s,4.74,0,.12,.15,13,iron)
    for(let j=-5;j<=5;j+=2){
      box(2.85*s,4.55,j,.28,.38,.28,brass,1)
      box(2.85*s,4.35,j,.25,.025,.25,0xfff1c5,2)
    }
    box(1.55*s,1.63,6.8,2.95,3.26,.14,0x2b4147)
    box(.17*s,1.29,6.69,.062,.71,.08,brass)
  }
  sign('CITY CREEK   /   EXIT',0,3.7,6.78,3.6,.68,true)
  box(0,2.38,-6.75,7.9,4.76,.42,accent)
  for(let k=-28;k<=28;k++)box(k*.135,2.38,-6.51,.071,4.76,.09,wood)
  sign(name,0,2.92,-6.43,6.7,1.23)
  box(0,1.05,-4.68,5,.11,1.23,cream)
  box(0,.5,-4.68,4.82,1,1.1,accent)
  box(0,.14,-4.1,4.83,.054,.055,brass)
  fixture(0,-4.68,5,1.23,1.2)
  box(1.29,1.25,-4.6,.114,.34,.11,iron)
  box(1.29,1.48,-4.6,.66,.43,.065,iron)
  box(1.29,1.48,-4.56,.6,.37,.023,0x315466)
  function display(item:Product,x:number,y:number,z:number,i:number){
    const tint=[items[item].tint,accent,0xefe7de,0x608c93,0xca7447][i%5]
    if(item==='soda'||item==='scent'||item==='cream'||item==='candle'){
      const drink=item==='soda'
      box(x,y+.145,z,.156,.29,.156,tint,1)
      box(x,y+.154,z,.158,.105,.158,cream,1)
      box(x,y+.33,z,.095,drink?.152:.08,.095,brass,1)
    }else if(item==='chain'||item==='hoops'||item==='clips'){
      const bg=i%2?0xffe4da:0x442439
      box(x,y+.17,z,.26,.34,.05,bg)
      box(x,y+.026,z,.27,.049,.16,brass)
      if(item==='clips'){
        for(let j=0;j<3;j++){
          box(x,y+.113+j*.076,z+.03,.177,.034,.024,j===1?brass:tint)
          box(x-.075,y+.113+j*.076,z+.049,.036,.039,.012,cream)
        }
      }else if(item==='hoops'){
        for(const s of [-1,1])box(x+s*.057,y+.195,z+.034,.083,.13,.09,0xffd16a,3)
      }else{
        box(x,y+.21,z+.034,.161,.223,.17,0xe2e6ec,3)
        box(x,y+.092,z+.04,.048,.058,.034,tint)
      }
    }else if(item==='trainers'||item==='boots'){
      box(x,y+.035,z,.175,.07,.39,cream)
      box(x,y+.108,z,.162,.108,.361,tint)
      box(x,y+.195,z-.074,.166,item==='boots'?.27:.09,.18,tint)
    }else{
      for(let j=0;j<4;j++)box(x,y+.047+j*.095,z,.324,.089,.362,j===2?cream:tint)
    }
  }
  for(const s of [-1,1]){
    for(let j=0;j<4;j++){
      const z=j*3.05-4.72,x=s*5.56
      box(x,1.55,z,.59,3.1,2.92,wood)
      box(x-s*.31,1.55,z,.06,3,2.77,accent)
      box(x,3.16,z,.95,.16,2.96,wood)
      fixture(x-s*.22,z,1.13,2.94,3.23)
      for(let r=0;r<5;r++){
        const y=.28+r*.565
        box(x-s*.45,y,z,.64,.07,2.86,cream)
        box(x-s*.72,y-.047,z,.058,.024,2.7,0xffe8bf,2)
        for(let i=0;i<6;i++)display(goods[(j+r)%goods.length],x-s*.56,y+.039,z+(i-2.5)*.456,i+r)
      }
    }
    for(const j of [0,1]){
      const x=s*2.64,z=-1.6+j*3.9,item=goods[(j*2+(s>0?1:0))%goods.length]
      fixture(x,z,1.45,2.1,1.23)
      box(x,.44,z,1.33,.84,2,accent)
      box(x,.91,z,1.45,.11,2.1,cream)
      for(let i=0;i<3;i++)for(const k of [-1,1])display(item,x+k*.31,.968,z+(i-1)*.58,i)
      sign(items[item].name+'   $'+items[item].price,x,.7,z+1.011,1.24,.25)
    }
  }
  batches.forEach((batch,i)=>{
    if(!batch.length)return
    const mesh=new T.InstancedMesh(forms[i],i===2?lit:mat,batch.length)
    batch.forEach(([m,c],j)=>{mesh.setMatrixAt(j,m);mesh.setColorAt(j,new T.Color(c))})
    root.add(mesh)
  })
  return room
}
