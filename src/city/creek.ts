import network from './network.json'
import * as T from 'three'
import type { GroundHeight } from './terrain'

export type Store = [name:string,x:number,z:number,level:number]
type Point = [number,number]

const center = 1033.9
const halfWidth = 3.7
function bridgeProfile(ground:GroundHeight) {
  const deck=ground(-243,center)+6.45
  const west=ground(-296,center)+.085, east=ground(-190,center)+.085
  return (x:number) => x< -270.3 ? T.MathUtils.lerp(west,deck,(x+296)/25.7)
    : x> -215.1 ? T.MathUtils.lerp(deck,east,(x+215.1)/25.1) : deck
}

export function mallLayer(ground:GroundHeight, shops:Store[]) {
  const group = new T.Group()
  group.name='City Creek Center'
  const bridge=bridgeProfile(ground)
  function walkHeightAt(x:number,z:number,previousY:number) {
    if(group.parent?.visible && group.visible && x>=-296 && x<=-190 && Math.abs(z-center)<=halfWidth) {
      const deck=bridge(x)
      // Crossing Main on foot below the span must leave the player at grade.
      if(previousY>deck-.57) return deck
    }
    if(Math.abs(x+244.7)<2.53&&z>1021.75&&z<1109.25)return ground(x,z)+.38
    return ground(x,z)
  }
  const signs: {name:string,x:number,z:number,level:number}[]=[]
  const masonry=new T.MeshStandardMaterial({roughness:.76})
  const metal=new T.MeshStandardMaterial({roughness:.34,metalness:.42})
  const displayGlass=new T.MeshStandardMaterial({roughness:.16,metalness:.56})
  const glazing=new T.MeshStandardMaterial({roughness:.13,metalness:.36,transparent:true,opacity:.31,
    depthWrite:false,side:T.DoubleSide})
  glazing.forceSinglePass=true
  const illuminated=new T.MeshLambertMaterial({emissive:0xffda95,emissiveIntensity:.58})
  type Batch={shape:T.BufferGeometry,material:T.Material,poses:T.Matrix4[],colors:T.Color[]}
  const batches:Batch[]=[]
  function pool(material:T.Material,shape:T.BufferGeometry=new T.BoxGeometry()) {
    const b={shape,material,poses:[],colors:[]}
    batches.push(b)
    return b as Batch
  }
  const stone=pool(masonry), steel=pool(metal), pane=pool(displayGlass)
  const clear=pool(glazing), glow=pool(illuminated)
  const basin=pool(masonry,new T.CylinderGeometry(1,1,1,36))
  const water=pool(new T.MeshStandardMaterial({roughness:.12,metalness:.44}),new T.CylinderGeometry(1,1,1,36))
  const shrub=pool(new T.MeshLambertMaterial(),new T.IcosahedronGeometry(1,1))
  const object=new T.Object3D()
  let seed=242781
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)

  function block(batch:Batch,color:number,x:number,y:number,z:number,
                 width:number,height:number,depth:number,yaw=0,pitch=0) {
    object.position.set(x,y,z)
    object.scale.set(width,height,depth)
    object.rotation.set(0,yaw,pitch,'YXZ')
    object.updateMatrix()
    batch.poses.push(object.matrix.clone())
    batch.colors.push(new T.Color(color))
  }
  function beam(batch:Batch,color:number,a:Point,b:Point,ya:number,yb:number,h:number,w:number) {
    const dx=b[0]-a[0],dz=b[1]-a[1]
    block(batch,color,(a[0]+b[0])*.5,(ya+yb)*.5,(a[1]+b[1])*.5,
      Math.hypot(dx,dz,yb-ya)+.022,h,w,-Math.atan2(dz,dx),Math.atan2(yb-ya,Math.hypot(dx,dz)))
  }

  // One text atlas for the whole mall. Labels follow the nearest mapped
  // tenant on each level. These are deliberately plain typographic signs.
  const atlas=document.createElement('canvas')
  atlas.width=2048; atlas.height=2048
  const ctx=atlas.getContext('2d')!
  ctx.fillStyle='#191e20';ctx.fillRect(0,0,2048,2048)
  ctx.textAlign='center';ctx.textBaseline='middle'
  const labelPos:number[]=[],labelUV:number[]=[],labelIndex:number[]=[]
  let count=0
  function label(name:string,x:number,y:number,z:number,yaw:number,width:number,height:number) {
    if(count>=128) return
    const col=count%4,row=Math.floor(count/4),k=4*count
    const text=name.toUpperCase()
    ctx.fillStyle=name.startsWith('C I T Y')?'#796347':'#282828';ctx.fillRect(512*col,64*row,512,64)
    ctx.fillStyle='#fff2d5'
    ctx.font='600 40px Arial, sans-serif'
    ctx.fillText(text,col*512+256,row*64+34,467)
    const dx=width*Math.cos(yaw)/2,dz=-width*Math.sin(yaw)/2
    labelPos.push(x-dx,y-height/2,z-dz,x+dx,y-height/2,z+dz,x+dx,y+height/2,z+dz,x-dx,y+height/2,z-dz)
    const u=(col+.004)/4,v=1-(row+.96)/32, u1=(col+.996)/4,v1=1-(row+.04)/32
    labelUV.push(u,v,u1,v,u1,v1,u,v1)
    labelIndex.push(k,k+1,k+2,k,k+2,k+3)
    count++
  }

  // Light limestone tile courses and dark glass mullions at pavement level.
  // Ground sampling is dense enough to track the terrain mesh around the creek.
  const plazaPos:number[]=[],plazaUV:number[]=[],plazaIndex:number[]=[]
  function path(points:Point[],width:number) {
    for(let j=1;j<points.length;j++) {
      const [a,b]=points[j-1],[c,d]=points[j]
      const len=Math.hypot(c-a,d-b)
      const across=Math.ceil(width/2), along=Math.ceil(len/2)
      const nx=(d-b)/len, nz=(a-c)/len
      for(let i=0;i<=along;i++) for(let k=0;k<=across;k++) {
        const offset=(k/across-.5)*width
        const x=T.MathUtils.lerp(a,c,i/along)+nx*offset,z=T.MathUtils.lerp(b,d,i/along)+nz*offset
        const v=plazaPos.length/3
        plazaPos.push(x,ground(x,z)+.045,z);plazaUV.push(x/3.2,z/3.2)
        if(i<along && k<across) {
          const t=v+across+1
          plazaIndex.push(v,t,v+1,t,t+1,v+1)
        }
      }
    }
  }
  path([[-401,1016],[-350,1016]],53)
  path([[-358,1022],[-311,1030],[-258,1035]],24)
  path([[-365,911],[-365,1000]],20)
  path([[-363,1030],[-360,1124]],19)
  path([[-231,1034],[-180,1034],[-140,1040],[-102,1048]],23)
  path([[-178,1001],[-178,1037]],22)
  path([[-110,912],[-110,968],[-118,991],[-114,1054]],26)
  path([[-128,979],[-18,979]],22)
  path([[-116,1050],[-64,1037],[-17,1037]],16)
  const stoneTile=document.createElement('canvas')
  stoneTile.width=stoneTile.height=256
  const tile=stoneTile.getContext('2d')!
  tile.fillStyle='#928674';tile.fillRect(0,0,256,256)
  for(let i=0;i<4;i++) for(let j=0;j<8;j++) {
    const tone=177+Math.floor(random()*26)
    tile.fillStyle='rgb('+tone+','+(tone-9)+','+(tone-25)+')'
    tile.fillRect(64*i+1,32*j+1,63,31)
  }
  const pavingMap=new T.CanvasTexture(stoneTile)
  pavingMap.wrapS=pavingMap.wrapT=T.RepeatWrapping
  pavingMap.colorSpace=T.SRGBColorSpace;pavingMap.anisotropy=4
  const paving=new T.BufferGeometry()
  paving.setAttribute('position',new T.Float32BufferAttribute(plazaPos,3))
  paving.setAttribute('uv',new T.Float32BufferAttribute(plazaUV,2))
  paving.setIndex(plazaIndex)
  paving.computeVertexNormals()
  const pavers=new T.Mesh(paving,new T.MeshLambertMaterial({map:pavingMap,side:T.DoubleSide}))
  pavers.receiveShadow=true
  group.add(pavers)

  // The Main Street crossing follows OSM way 425370854. Inclined approaches
  // make both ends reachable on foot without a simulated elevator.
  const spans=[-296,-270.3,-215.1,-190]
  for(let i=1;i<spans.length;i++) {
    const a=spans[i-1],b=spans[i],ya=bridge(a),yb=bridge(b)
    const width=2*halfWidth
    beam(stone,0xbeb3a0,[a,center],[b,center],ya-.19,yb-.19,.38,width)
    // Narrow anti-slip joints and brass guide strips along both approaches.
    for(let x=a+.63;x<b-.12;x+=i===2?1.8:.63) {
      block(stone,0x887b68,x,bridge(x)+.015,center,.043,.021,width-.36)
    }
    for(const s of [-1,1]) {
      const z=center+s*(halfWidth-.075)
      beam(steel,0xb8a586,[a,z-s*.38],[b,z-s*.38],ya+.013,yb+.013,.018,.145)
      beam(steel,0x384348,[a,z],[b,z],ya-.32,yb-.32,.62,.23)
      beam(clear,0x8faeae,[a,z],[b,z],ya+.61,yb+.61,1.19,.08)
      beam(steel,0x546368,[a,z],[b,z],ya+1.20,yb+1.20,.09,.1)
      for(let x=a;x<b;x+=1.86) block(steel,0x525c60,x,bridge(x)+.59,z,.065,1.25,.065)
    }
  }
  for(const x of [-262,-224]) {
    for(const s of [-1,1]) {
      const z=center+s*3.54,y=ground(x,z)
      block(stone,0xcac1b2,x,y+3.1,z,.65,6.25,.65)
    }
  }
  // Slender ribs support the two arched glass gallerias.
  function canopy(x0:number,z0:number,x1:number,z1:number,radius:number,sill:number,rise:number,spacing:number) {
    const steps=Math.ceil((x1-x0)/spacing)
    const midX=(x0+x1)*.5,midZ=(z0+z1)*.5
    const y0=ground(midX,midZ)+sill
    const arch=(i:number)=>{
      const t=i/8
      return {offset:(t*2-1)*radius,y:y0+4*t*(1-t)*rise}
    }
    for(let k=0;k<=steps;k++) {
      const x=T.MathUtils.lerp(x0,x1,k/steps),z=T.MathUtils.lerp(z0,z1,k/steps)
      for(let j=0;j<8;j++) {
        const a=arch(j),b=arch(j+1)
        beam(steel,0x66777a,[x,z+a.offset],[x,z+b.offset],a.y,b.y,.185,.2)
      }
      for(const s of [-1,1]) {
        const at=z+radius*s,base=radius>5 ? ground(x,at)+5.68 : bridge(x)
        const t=radius>5 ? .31 : .135
        block(steel,0x627173,x,(base+y0)*.5,at,t,y0-base,t)
      }
      if(k===steps) continue
      const a=T.MathUtils.lerp(x0,x1,(k+1)/steps)
      const b=T.MathUtils.lerp(z0,z1,(k+1)/steps)
      for(let j=0;j<=8;j++) {
        const lo=arch(j),hi=arch(j+1)
        beam(steel,0x58686d,[x,z+lo.offset],[a,b+lo.offset],lo.y,lo.y,.09,.09)
        if(j===8) continue
        block(clear,0x73adc2,(x+a)*.5,(lo.y+hi.y)*.5,(z+b+lo.offset+hi.offset)*.5,
          Math.hypot(hi.offset-lo.offset,hi.y-lo.y),.048,a-x,-Math.PI/2,Math.atan2(hi.y-lo.y,hi.offset-lo.offset))
      }
    }
  }
  canopy(-338,1024,-269,1034,8.56,11.7,3.35,5.2)
  canopy(-217,1034,-146,1040,8.55,11.7,3.35,5.2)
  // The gallery vaults stop before the Main Street crossing. The bridge
  // itself has straight curtain walls and a raised projecting glass lantern.
  const deck=bridge(-243),mid=-242.7
  const frame=0x4d443d, brass=0x946f47
  for(let i=0;i<30;i++){
    const x=mid+(i-14.5)*1.84
    const high=i>=12&&i<18
    const top=deck+(high?5.37:4.07)
    const radius=high?4.14:3.71
    block(clear,high?0x4798bb:0x91abbb,x,top,center,1.84,.071,2*radius)
    block(steel,frame,x-.92,top,center,.098,.19,2*radius)
    block(stone,i%2?0xbd9d7e:0xb8946f,x,deck-.414,center,1.83,.085,7.49)
    if(i%2===0)block(glow,0xffdda2,x,top-.098,center,1.06,.079,3.23)
    if(i===12||i===17){
      const end=x+(i===12?-.92:.92)
      block(clear,0x539cb6,end,deck+4.72,center,.073,1.3,8.23)
      block(steel,frame,end,top,center,.15,.2,8.4)
    }
    for(const side of [-1,1]){
      const z=center+radius*side,height=top-deck
      block(clear,high?0x5196ae:0x7aabb8,x,deck+.5*height,z,1.815,height,.053)
      block(steel,frame,x-.9,deck+.5*height,z+.029*side,.064,height,.106)
      block(steel,brass,x,top-.081,z,1.84,.17,.176)
      for(const y of [1.36,3.49])block(steel,frame,x,deck+y,z,1.84,.043,.09)
      if(high){
        block(clear,0x4a92aa,x-.83,deck+2.66,z-side*.52,.097,5.21,1.11)
        block(steel,brass,x-.83,deck+2.7,z-side*.89,.087,5.4,.087)
      }
    }
  }
  for(const s of [-1,1]){
    block(steel,0x7d684d,mid,deck-.32,center+s*3.78,55.23,.71,.2)
    block(glow,0xffd498,mid,deck-.012,center+s*3.89,55.23,.034,.032)
    for(const side of [-1,1])block(steel,frame,mid+side*5.53,deck+2.67,center+s*3.94,.13,5.43,.56)
    label('C I T Y   C R E E K',mid,deck-.33,center+s*3.91,s===1?0:Math.PI,12.24,.65)
  }

  // Each run follows a real street or galleria frontage. OSM shop nodes
  // are points inside units, so project their order to a visible wall instead
  // of dropping free-standing signs at those interior coordinates.
  const palette=[0x967660,0x9b9383,0xc3b5a0,0x5a676d,0x776e63,0xaa8972]
  const tenants=new Set(shops.map(s=>s[0]))
  function run(a:Point,b:Point,side:1|-1,lower:string[],upper:string[]=[],court=false) {
    const length=Math.hypot(b[0]-a[0],b[1]-a[1])
    const yaw=-Math.atan2(b[1]-a[1],b[0]-a[0])+(side<0?Math.PI:0)
    const nx=Math.sin(yaw),nz=Math.cos(yaw),tx=nz,tz=-nx
    const x0=(a[0]+b[0])/2,z0=(a[1]+b[1])/2
    for(let level=0;level<2;level++) {
      const names=level===0?lower:upper
      if(!names.length) continue
      const w=length/names.length
      const tall=court?4.45:5.68
      for(const [i,tenant] of names.entries()) {
        const x=T.MathUtils.lerp(a[0],b[0],(i+.5)/names.length)
        const z=T.MathUtils.lerp(a[1],b[1],(i+.5)/names.length)
        const y=ground(x,z)+.03+level*tall
        const tone=palette[Math.floor(random()*palette.length)]
        const strong=0x302f2c
        function box(batch:Batch,color:number,u:number,v:number,d:number,width:number,h:number,depth:number) {
          block(batch,color,x+tx*u+nx*d,y+v,z+tz*u+nz*d,width,h,depth,yaw)
        }
        box(stone,tone,0,tall*.5,.16,w+.055,tall+.17,.65)
        const entryW=Math.min(2.45,w*.31)
        const wing=(w-entryW-.45)/2
        const top=tall-1.25
        box(pane,0x28404b,0,top*.5,.55,entryW,top,.14)
        for(const s of [-1,1]) {
          const u=s*(entryW*.5+wing*.5)
          box(pane,court?0x584b3c:0x355261,u,top*.5,.55,wing-.09,top,.14)
          box(steel,0x353b3c,s*entryW*.5,top*.5,.666,.092,top,.087)
          box(steel,0xb7a784,s*.095,1.13,.73,.034,.69,.056)
          box(stone,tone,s*(w*.5-.13),tall*.5,.55,.27,tall,.4)
          box(glow,0xf0d69e,s*(w*.5-.14),2.91,.83,.095,.83,.126)
          // Recessed display bays. Keep separate panes, merchandising shelves,
          // objects and fitted lights so parallax survives at walking distance.
          if(!court && wing>1.1) {
            const finish= [0xaf9474,0xb4a189,0x796659,0xc8bda3][(i+level)%4]
            const zoneW=wing*.94
            const showcase=wing>2.1 && level===0 && !/Cafe|Ebar|Cheesecake|Brio|Subway|Dawgs|Bowls/.test(tenant)
            box(stone,finish,u,.20,.809,zoneW,.34,.38)
            box(stone,0x7d6758,u,2.82,.65,zoneW,.11,.28)
            box(clear,0x6294aa,u,1.59,1.0,zoneW,2.96,.04)
            if(showcase) {
              const merchandise=[0xbb6948,0x647e92,0x3e424c,0xefe6cb,0x71605b,0x9f937c,0xc69c58,0xb2b8bd]
              const stock=Math.max(2,Math.min(5,Math.round(wing/.7)))
              for(let j=0;j<stock;j++) {
                const center=u+((j+.5)/stock-.5)*zoneW
                const col=merchandise[Math.floor(random()*merchandise.length)]
                if((i+count)%3===1 || /Store|House|Gap|LOFT|Cotton/i.test(tenant)) {
                  const tag=tenant==='Apple Store'
                  box(stone,tag ? 0xe7e3d9 : finish,center,.61,.829,.45,.58,.28)
                  if(tag) {
                    box(steel,0xd8d6ce,center,1.1,.81,.42,.31,.04)
                    box(pane,0x236a86,center,1.1,.84,.39,.27,.025)
                    box(steel,0xb1b6bd,center,.96,.81,.04,.16,.065)
                  } else {
                    box(stone,col,center,1.35,.814,.403,.69,.206)
                    box(stone,col,center,1.62,.817,.58,.21,.213)
                    box(stone,0xd1b898,center,1.78,.812,.146,.18,.148)
                  }
                } else {
                  for(let row=0;row<3;row++) {
                    const y=.58+row*.52
                    const shade=merchandise[(j+row+i)%merchandise.length]
                    box(stone,finish,center,y,.82,zoneW/stock,.049,.32)
                    box(stone,shade,center,y+.17,.822,.32,.278,.193)
                    box(steel,0xbaa484,center,y+.34,.83,.16,.088,.036)
                  }
                }
              }
            } else {
              box(stone,finish,u,.79,.76,zoneW,.105,.32)
              for(let j=-1;j<=1;j++) box(glow,0xd9a567,u+j*wing*.28,2.22,.81,.21,.16,.17)
            }
          }
          const columns=Math.max(1,Math.round(wing/1.52))
          for(let k=0;k<columns;k++) {
            const center=u+((k+.5)/columns-.5)*wing
            box(steel,0x384349,center+wing/columns*.5,top*.5,.642,.055,top,.058)
            box(pane,0x7b9baa,center,top*.815,.643,wing/columns-.105,top*.21,.019)
            box(glow,0xead4a9,center,top*.95,.671,wing/columns*.68,.035,.04)
          }
        }
        box(steel,0x494641,0,top*.695,.691,w-.3,.11,.078)
        box(steel,0x77786f,0,top+.05,.661,w-.12,.103,.35)
        box(steel,strong,0,top+.583,.681,w-.24,1.04,.21)
        box(steel,0xbeb29d,0,tall-.065,.77,w+.025,.16,.57)
        if(!level && !court) {
          box(steel,0x6a635b,0,top-.4,1.092,w-.46,.125,1.28)
          box(glow,0xf8e8c9,0,top-.51,1.36,w-.96,.047,.075)
        }
        if(court) {
          box(stone,0xa0927f,0,.52,.82,w-.65,1.0,.87)
          box(stone,0x383330,0,1.066,.84,w-.43,.13,1.05)
          const cuisines=[0xac4e37,0x5f803e,0x9a7355,0xbF8842,0x913e38]
          for(let k=-1;k<=1;k++) {
            const dx=k*w*.292
            box(steel,0x141c1e,dx,2.51,.71,w*.285,.88,.079)
            box(stone,cuisines[(i+count+1+k)%5],dx,2.84,.767,w*.27,.135,.043)
            for(let line=0;line<4;line++) {
              box(glow,0xe2cfab,dx-w*.042,2.66-line*.145,.768,w*(.121+random()*.05),.031,.027)
              box(glow,0xecdaba,dx+w*.098,2.66-line*.145,.768,.19,.036,.027)
            }
            box(steel,0x7b8384,dx,1.17,1.06,.55,.132,.55)
            box(stone,cuisines[(i+1+k)%5],dx,1.27,1.06,.39,.084,.31)
          }
        }
        if(tenants.has(tenant)) {
          const size=Math.min(w-.65,Math.max(3.85,tenant.length*.47))
          label(tenant,x+nx*.796,y+top+.58,z+nz*.796,yaw,size,.826)
          signs.push({name:tenant,x:x+nx*2.45,z:z+nz*2.45,level})
        }
      }
    }
    // The projecting upper gallery doubles as weather cover at street level.
    if(upper.length) {
      const y=ground(x0,z0)
      const deck=5.73
      block(stone,0xbeb2a0,x0+nx*1.42,y+deck-.15,z0+nz*1.42,length,.33,2.6,yaw)
      block(steel,0x455156,x0+nx*2.71,y+deck+1.08,z0+nz*2.71,length,.084,.089,yaw)
      block(clear,0x5899ae,x0+nx*2.7,y+deck+.52,z0+nz*2.7,length,1.05,.047,yaw)
      for(let t=-length/2;t<=length/2;t+=1.68) {
        block(steel,0x596160,x0+nx*2.69+t*tx,y+deck+.55,z0+nz*2.69+t*tz,.042,1.1,.047,yaw)
      }
    }
  }

  run([-338,1015.5],[-296,1023.2],1,['Albion','Apple Store','Athleta'],['State & Liberty','Madewell','J.Crew'])
  run([-296,1023.2],[-263,1025.4],1,['Sephora','Restoration Hardware'],['H&M','Anthropologie'])
  run([-343,1032.1],[-299,1039.9],-1,['Mineral and Matter','American Eagle Outfitters','Gap Kids','Gap'],['Lululemon','Fabletics','Boda Bridal','Banana Republic'])
  run([-299,1039.9],[-263,1043.7],-1,['Tecovas','Walgreens'],['Vuori','Coach','böhme'])
  run([-397.4,1000],[-397.4,1022],-1,['Nordstrom'],['Nordstrom'])
  run([-383.9,1023],[-371,1038],-1,['Nordstrom Ebar','Loft'],['Pandora','Free People'])
  run([-381,999],[-373,990],1,['Louis Vuitton','Tiffany & Company'])
  run([-357,972],[-357,990],1,['LensCrafters','Swarovski'],['Hugo Boss'])
  run([-357,990],[-345,1005],1,['Sunglass Hut','Tumi'],["Arc'teryx",'Psycho Bunny'])
  run([-263,972],[-263,1025],-1,['H&M','FORM Spa Face and Body'])
  run([-223.2,1026.1],[-188,1026.1],1,['Foreign Rider Co.','Stance','Bylt','Freebird'],['Journeys','Bronxton'])
  run([-186.1,1003.3],[-166.2,1004.9],1,["Macy's"],["Macy's"])
  run([-168.1,1027.5],[-139,1032.5],1,['Rocket Fizz','Cotton On Body',"claire's",'T-Mobile'],['Morgan Jewellers','Vans','Cotton On Kids'])
  run([-223.3,1043.0],[-183,1045.0],-1,['Lush','Lovisa','Express'],['Foot Locker','Lids'])
  run([-183,1045.0],[-129.3,1051.1],-1,['Luxor Fragrances','Cotton On','Copper Pearl','Cafe Rio'],['Zumiez','Downeast','Toys R Us'])
  run([-222.7,993.8],[-222.5,1008.5],1,['Häagen-Dazs'])
  run([-223.6,1009],[-223.5,1025.8],1,['Alex and Ani'])
  run([-224,1052],[-224,1078],1,['west elm','DWR'])
  run([-134,966],[-134,1028],-1,['Red Balloon Toy Store','Éclair','Vitality Bowls'])
  run([-138.9,1081],[-138.9,1115],-1,['Brio'])
  run([-121.8,1074],[-121.8,1114],1,['The Cheesecake Factory'])
  run([-97.8,972],[-23.2,972],1,['Costa Vida','Chick-fil-A','Kneaders Bakery & Cafe','Osaka Japan',"Jeeva's",'Popeyes',"McDonald's"],[],true)
  run([-95,987.5],[-24,987.5],-1,['Johnny Rockets','Subway','Shake Shack','Sbarro','Zimbu','Sal Y Limón'],[],true)
  run([-92,1039.3],[-72,1033.8],1,['Vitality Bowls'])
  run([-67.5,1029],[-42,1029],1,['Subway'])
  for(let x=-95;x< -20;x+=5.5) {
    const floor=ground(x,980)
    block(steel,0x696562,x,floor+5.1,979.76,.16,.21,17.3)
    block(clear,0x7e97a2,x+2.7,floor+5.16,979.76,5.4,.08,17.3)
    for(const z of [976.2,983.3]) {
      block(glow,0xf9ebda,x,floor+4.78,z,1.33,.094,.26)
      block(basin,0x584438,x,floor+.43,z,.11,.8,.11)
      block(basin,0xc9ab78,x,floor+.84,z,.65,.077,.65)
      for(const dx of [-.96,.96]) block(basin,0x514c46,x+dx,floor+.33,z,.33,.52,.33)
    }
  }

  // OSM City Creek channels, pools and Richards Street fountain. Frequent
  // low footbridges let visitors cross between the two sides of each arcade.
  const channel=pool(new T.MeshStandardMaterial({roughness:.17,metalness:.46}))
  const pebbles=pool(masonry,new T.IcosahedronGeometry(1,0))
  function bushes(x:number,z:number,d:number) {
    const y=ground(x,z)
    block(basin,0x948372,x,y+.21,z,d,.44,d)
    for(let i=0;i<9;i++) {
      const a=i*Math.PI*.25
      const xx=x+.56*d*Math.cos(a),zz=z+.5*d*Math.sin(a)
      const pick=random()
      block(shrub,pick<.4?0x567042:pick<.7?0x7a8947:0x476338,xx,y+.48,zz,
        d*(.32+random()*.26),.27+random()*.28,d*.43)
      if(i%3===0) block(shrub,0xb27a72,xx,y+.8,zz,.14,.1,.13)
    }
  }
  function brook(points:Point[],width:number) {
    const curve=new T.CatmullRomCurve3(points.map(([x,z])=>new T.Vector3(x,ground(x,z),z)))
    const n=Math.ceil(curve.getLength()/.96)
    const pieces=curve.getSpacedPoints(n)
    for(let i=0;i<n;i++) {
      const a=pieces[i],b=pieces[i+1]
      const dx=b.x-a.x,dz=b.z-a.z
      const inv=1/Math.hypot(dx,dz)
      const x=(a.x+b.x)/2,z=(a.z+b.z)/2
      beam(channel,0x338c91,[a.x-dx*.063,a.z-dz*.063],[b.x+dx*.063,b.z+dz*.063],a.y+.12,b.y+.12,.10,width)
      for(const s of [-1,1]) {
        const edge=width*.5+random()*.13
        const u=x+dz*inv*edge*s,v=z-dx*inv*edge*s
        const stoneTone=random()<.4 ? 0x908777 : random()<.5 ? 0xaf9d86 : 0x84796d
        block(pebbles,stoneTone,u,ground(u,v)+.16,v,.61+random()*.23,.18+random()*.16,
          .3+random()*.14,-Math.atan2(dz,dx))
        if((i+(s===1?1:0))%5===1) {
          block(shrub,0x627a36,u,ground(u,v)+.31,v,.36,.25,.42)
        }
      }
    }
  }
  brook([[-366,1022],[-357,1021],[-346,1024],[-333,1026],[-323,1029],[-311,1028],[-299,1032],[-281,1032],[-266,1035]],2.45)
  brook([[-367,921],[-366,941],[-366,962],[-366,986],[-365,999]],2.1)
  brook([[-365,1029],[-359,1049],[-359,1070],[-357,1094]],1.94)
  brook([[-177,1008],[-182,1013],[-182,1020],[-180,1028],[-182,1036]],2.35)
  for(const [x,z] of [[-329,1027],[-313,1029],[-293,1032],[-181,1025]]) {
    const y=ground(x,z)
    const yaw=x> -200 ? Math.PI*.5 : -.12
    for(let i=-7;i<=7;i++) {
      const d=i*.33
      block(stone,0x937351,x+d*Math.sin(yaw),y+.22+.09*Math.cos(i*.22),z+d*Math.cos(yaw),2.2,.125,.31,yaw)
    }
  }

  function fountain(x:number,z:number,r:number,n:number) {
    const y=ground(x,z)
    block(basin,0x8a8072,x,y+.21,z,r,.41,r)
    block(basin,0xd5c8af,x,y+.41,z,r+.12,.12,r+.12)
    block(water,0x34898e,x,y+.48,z,r-.32,.054,r-.32)
    for(let i=0;i<n;i++) {
      const angle=i*2*Math.PI/n
      const radius=(r-.7)*.75
      const dx=Math.cos(angle),dz=Math.sin(angle)
      const h=.67+1.1*(i%3===0?1:.51)
      for(let j=0;j<6;j++) {
        const q=j/6,v=(j+1)/6
        beam(glow,0x96cddb,[x+dx*radius*(1-q),z+dz*radius*(1-q)],
          [x+dx*radius*(1-v),z+dz*radius*(1-v)],y+.52+4*h*q*(1-q),y+.52+4*h*v*(1-v),.045,.045)
      }
    }
  }
  fountain(-366,1022,6.9,21)
  fountain(-357.8,1006.1,3.45,10)
  fountain(-364.5,966.8,3.12,9)
  for(const [x,z] of [[-377,1020],[-373,1008],[-357,1029],[-352,1018],
    [-344,1021],[-342,1027],[-313,1022],[-305,1036],[-278,1029],
    [-198,1040],[-188,1032],[-171,1038],[-165,1035],[-154,1041],[-143,1039],
    [-122,1031],[-113,1012],[-112,967],[-76,1036],[-45,1034],[-37,1041]]) bushes(x,z,.68+random()*.4)

  // The rolling stock and rail meshes share the same OSM centerlines.
  for(const track of Object.values(network.ways)){
    for(let j=1;j<track.length;j++) {
      const [x0,z0]=track[j-1],[x1,z1]=track[j]
      const len=Math.hypot(x1-x0,z1-z0),segments=Math.ceil(len/4)
      for(let i=0;i<segments;i++) for(const off of [0,-.718,.718]) {
        const at=(step:number):Point=>[x0+(x1-x0)*step/segments+(z1-z0)*off/len,z0+(z1-z0)*step/segments-(x1-x0)*off/len]
        const a=at(i),b=at(i+1)
        const y=off ? .103 : .042
        beam(off?steel:stone,off?0x3a3836:0x857f77,a,b,ground(...a)+y,ground(...b)+y,.066,off?.12:2.78)
      }
    }
  }
  for(let z=1023;z<1108;z+=2.5) {
    const y=ground(-244.7,z)
    block(stone,0xb9b2a9,-244.7,y+.18,z,5.06,.38,2.51)
    for(const s of [-1,1]) block(stone,0xd99932,-244.7+s*2.24,y+.38,z,.31,.042,2.5)
  }
  for(const z of [1058,1093]) {
    const y=ground(-244.7,z)
    for(const s of [-1,1]) {
      block(steel,0x344247,-244.7,y+1.82,z+s*4.2,.16,2.98,.17)
      label('City Center',-244.7+s*1.86,y+2.92,z,s*Math.PI/2,3.41,.39)
    }
    block(steel,0x536265,-244.7,y+3.25,z,3.72,.18,12)
    block(steel,0x414849,-244.7,y+.75,z,.79,.13,4.2)
  }

  for(const batch of batches) {
    if(!batch.poses.length) continue
    const mesh=new T.InstancedMesh(batch.shape,batch.material,batch.poses.length)
    for(let i=0;i<batch.poses.length;i++) {
      mesh.setMatrixAt(i,batch.poses[i])
      mesh.setColorAt(i,batch.colors[i])
    }
    mesh.castShadow=batch===steel||batch===stone||batch===shrub
    mesh.receiveShadow=true
    group.add(mesh)
  }
  const labels=new T.BufferGeometry()
  labels.setAttribute('position',new T.Float32BufferAttribute(labelPos,3))
  labels.setAttribute('uv',new T.Float32BufferAttribute(labelUV,2))
  labels.setIndex(labelIndex)
  const letters=new T.CanvasTexture(atlas)
  letters.colorSpace=T.SRGBColorSpace
  letters.anisotropy=4
  group.add(new T.Mesh(labels,new T.MeshBasicMaterial({map:letters,toneMapped:false})))
  return {group,walkHeightAt,signs}
}
