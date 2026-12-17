import * as T from 'three'
import {Panels} from './blocks/panels'
import type {GroundHeight} from './terrain'
import type {BuildingBounds} from './buildings'

// Original interpretation of the two former garages on 800 South. Parcel
// outlines from the local OSM extract. Parapets, patio and bay spacing use
// the public PLNPCM2021-00714 elevations, A2.01 (25 August 2021), and the
// photograph on p. 28. No scanned plans, photos or logo textures are used.
// https://www.slcdocs.com/Planning/AdminHearings/2021/Final%20Staff%20Report_%20Fisher%20Brewery%20Expansion.pdf
// https://rda.slc.gov/wp-content/uploads/2023/12/SLC-RDA-Digital-Annual-Report-Site.pdf#page=13
// The original parapet sits 14 ft 4 in above the sidewalk. The 320 door
// faces south at (-1038.72, 2809.9). The approach at (-1038.72, 2813.25)
// is clear on foot. Model covers the exterior, with illustrative tables,
// planting beds and equipment. The extension follows the proposed bays.
// Footprints © OpenStreetMap contributors, https://www.openstreetmap.org/copyright
const original=[[-1046.8,2809.9],[-1025.7,2809.9],[-1025.7,2801.9],[-1022.2,2801.9],
  [-1022.3,2792.9],[-1037,2792.8],[-1037,2788.2],[-1043.5,2788.2],[-1043.5,2794.3],[-1046.8,2794.3]]
const east=[[-1018.2,2809.7],[-1007,2809.8],[-1006.9,2806.1],[-988.7,2806.1],[-988.6,2798.2],[-1018.1,2797.9]]
const iron=0x343738,pine=0xae7140,grey=0x7e8898,cement=0xb2aaa0,glass=0x2b4753,rust=0x683e2b
const pi=Math.PI

// Widely tracked red capitals and cream outlines painted on the CMU wall.
function lettering(){
  const sheet=document.createElement('canvas')
  sheet.width=2048;sheet.height=128
  const ctx=sheet.getContext('2d')!
  ctx.font='bold 126px sans-serif'
  ctx.textAlign='center';ctx.textBaseline='middle'
  const text='A. FISHER BREWING CO.'
  const width=(s:string)=>s===' '?76:s==='.'?52:106
  let cursor=(sheet.width-Array.from(text).reduce((sum,c)=>sum+width(c),0))/2
  for(const c of text){
    const mid=cursor+width(c)/2
    ctx.lineWidth=7;ctx.strokeStyle='#f9edd4';ctx.strokeText(c,mid,68,79)
    ctx.fillStyle='#c22c26';ctx.fillText(c,mid,68,79)
    cursor+=width(c)
  }
  const texture=new T.CanvasTexture(sheet)
  texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=8
  return new T.Mesh(new T.PlaneGeometry(18.9,1.16),new T.MeshLambertMaterial({map:texture,alphaTest:.27}))
}

export function fisherBrewing(ground:GroundHeight,obstacles:BuildingBounds[],dusk:{value:number}){
  const group=new T.Group(),facades=new Panels()
  group.name='A. Fisher Brewing Co. · 320 West 800 South'
  const main=ground(-1036,2812),annex=ground(-1002,2812)
  const boxes:{matrix:T.Matrix4,color:number}[]=[]
  const temp=new T.Object3D()
  function box(x:number,y:number,z:number,w:number,h:number,d:number,color:number,yaw=0,roll=0){
    temp.rotation.set(0,yaw,roll)
    temp.scale.set(w,h,d);temp.position.set(x,y,z);temp.updateMatrix()
    boxes.push({matrix:temp.matrix.clone(),color})
  }
  function barrier(minX:number,maxX:number,minZ:number,maxZ:number,maxY:number){
    obstacles.push({minX,maxX,minZ,maxZ,maxY})
  }
  function shell(coords:number[][],base:number,height:number){
    const ring=coords.map(([x,z])=>new T.Vector2(x,z))
    const roof=base+height
    obstacles.push({minX:Math.min(...ring.map(p=>p.x)),maxX:Math.max(...ring.map(p=>p.x)),
      minZ:Math.min(...ring.map(p=>p.y)),maxZ:Math.max(...ring.map(p=>p.y)),maxY:roof,footprint:ring})
    for(let i=0;i<ring.length;i++){
      const side=facades.wall(ring[i],ring[(i+1)%ring.length],base)
      side.panel(0,side.length,-2.2,height,0,grey,2)
      side.band(0,side.length,height-.07,height+.035,.04,iron,-.15)
      side.panel(0,side.length,-1,.31,.009,0x656568)
    }
    const at=(i:number)=>[ring[i].x,roof-.04,ring[i].y]
    for(const [a,b,c] of T.ShapeUtils.triangulateShape(ring,[]))facades.face([at(a),at(c),at(b)],0xa7a69e)
    return ring.map((p,i)=>facades.wall(p,ring[(i+1)%ring.length],base))
  }
  const front=shell(original,main,4.37)
  const extension=shell(east,annex,4.55)
  type Wall=ReturnType<Panels['wall']>
  function opening(wall:Wall,x:number,w:number,bottom:number,top:number,nx=3,ny=5,trim=iron){
    const l=x-w*.5,r=x+w*.5
    wall.band(l-.065,r+.065,bottom-.07,top+.07,.055,0x20252b)
    wall.panel(l,r,bottom,top,.067,glass,1)
    const thick=trim===pine ? .091 : .03
    for(let i=0;i<=nx;i++){
      const mid=l+w*i/nx
      wall.band(mid-thick/2,mid+thick/2,bottom,top,.125,trim,.055)
    }
    for(let i=0;i<=ny;i++){
      const mid=bottom+(top-bottom)*i/ny
      wall.band(l,r,mid-thick/2,mid+thick/2,.12,trim,.055)
    }
    wall.band(l-.08,r+.08,bottom-.09,bottom-.033,.152,0x534b41)
    if(nx===1)wall.band(l+.08,l+.12,bottom+.62,bottom+1.05,.17,0xc6af88,.125)
  }
  const wall=front[0]
  for(const x of [1.62,6.08,14.15,16.38,19.98])opening(wall,x,x===14.15?1.13:1.51,.91,3.12)
  for(const x of [8.08,18.10])opening(wall,x,.91,.41,2.51,1,2)
  opening(wall,11.44,3.05,.42,3.23,3,4,pine)
  wall.band(9.35,13.55,3.28,3.36,.41,iron)
  wall.sign('320',8.09,2.72,.68,.20,.09,'#282727')
  for(const x of [4.3,9.8,13.5])opening(front[9],x,2.05,1.2,3.07,4,4)
  const letters=lettering()
  letters.position.set(-1036.25,main+3.817,2809.93)
  letters.receiveShadow=true
  group.add(letters)

  // Eastern taproom and glazed roll-up bays, fronting the extended patio.
  extension[0].band(.5,4.08,1.04,2.95,.041,rust)
  opening(extension[0],2.28,2.08,1.3,2.62,4,2)
  extension[0].band(4.25,5.4,2.74,2.8,.47,rust)
  opening(extension[0],4.86,1.02,.25,2.58,1,2)
  for(const [panel,center] of [[extension[0],8.48],[extension[2],3.31]] as const){
    opening(panel,center,3.18,.28,3.16,3,4)
    panel.band(center-1.82,center+1.82,3.27,3.34,.54,rust)
  }
  for(const center of [2.1,5.23])opening(extension[3],center,2.32,.95,2.49,4,2)
  for(const center of [3.38,7.56])opening(extension[5],center,3.45,.26,3.12,3,4)

  function patio(x1:number,x2:number,z:number,y:number){
    const edge=2813.45
    box((x1+x2)/2,y-.43,(edge+z)/2,x2-x1,.86,edge-z,cement)
    barrier(x1,x2,z,edge,y+1.08)
    const count=Math.ceil((x2-x1)/1.49)
    for(let i=0;i<=count;i++)
      box(x1+i*(x2-x1)/count,y+.515,edge,.047,1.03,.047,iron)
    for(let i=0;i<=8;i++){
      const wy=y+.11+i*.114,size=i===8?.063:.012
      box((x1+x2)/2,wy,edge,x2-x1,size,size,i===8?iron:0x515351)
      for(const x of [x1,x2])box(x,wy,(edge+z)/2,size,size,edge-z,iron)
    }
    for(const x of [x1,x2])box(x,y+.52,z,.047,1.04,.047,iron)
  }
  const deck=main+.35
  // Concrete bays follow the grade, with expansion joints and cutouts
  // around the two actual mapped trees lining the north side of 800 S.
  const paving=(x:number,z:number)=>[x,ground(x,z)+.037,z]
  for(let col=0;col<28;col++)for(let row=0;row<5;row++){
    const x=-1047.12+col*2.12,z=2809.63+row*1.71
    const gravel=(col===5||col===13)&&(row===3||row===4)
    const shade=[0xbcb6ac,0xbdb8b0,0xc3bdb4][(col+row*7)%3]
    facades.face([paving(x,z),paving(x,z+1.697),paving(x+2.105,z+1.697),paving(x+2.105,z)],gravel?0x76695a:shade)
  }
  for(const x of [-1035.3,-1017.6]){
    const y=ground(x,2816.1)
    for(const dx of [-.95,.95])box(x+dx,y+.064,2816.46,.075,.065,3.4,iron)
    for(const z of [2814.79,2818.13])box(x,y+.064,z,1.9,.065,.075,iron)
  }
  const hydrant=ground(-1021,2817.1)
  box(-1021,hydrant+.44,2817.1,.24,.8,.24,0xe2ab1c)
  box(-1021,hydrant+.58,2817.1,.50,.17,.17,0xefb823)
  box(-1021,hydrant+.76,2817.1,.32,.07,.32,0xb64531)
  barrier(-1021.16,-1020.84,2816.98,2817.22,hydrant+.86)
  patio(-1037.9,-1025.58,2809.88,deck)
  patio(-1011.23,-988.73,2809.65,annex+.23)
  box(-997.81,annex-.07,2807.92,18.16,.60,3.65,cement)
  barrier(-1006.9,-988.73,2806,2809.68,annex+.34)
  for(let n=0;n<3;n++)box(-1038.72,main-.075-n*.058,2810.68+n*.32,1.66,.86-n*.116,1.65+n*.62,cement)
  box(-1042.35,main+.09,2811.25,5.86,.20,1.43,cement,0,.056)
  for(const z of [2810.56,2811.92]){
    box(-1042.29,main+1.05,z,5.94,.046,.046,iron,0,.056)
    for(let i=0;i<5;i++)box(-1045.14+i*1.4,main+.43+i*.079,z,.043,1.03,.043,iron)
  }
  barrier(-1045.2,-1039.32,2810.52,2812,deck+1)

  function table(x:number,z:number,y:number,umbrella:boolean){
    box(x,y+.76,z,1.79,.074,.82,pine)
    for(const dx of [-.63,.63]){
      box(x+dx,y+.37,z,.074,.73,.075,iron)
      box(x+dx,y+.34,z,.07,.078,1.62,iron)
      for(const side of [-1,1])box(x+dx,y+.20,z+side*.74,.075,.39,.075,iron)
    }
    for(const side of [-1,1])box(x,y+.435,z+side*.74,1.79,.075,.31,pine)
    if(umbrella){
      box(x,y+1.28,z,.044,2.56,.044,iron)
      for(let j=0;j<8;j++){
        const angle=j*pi/4,next=angle+pi/4
        const tip=[x,y+2.55,z]
        const rim=(a:number)=>[x+1.32*Math.cos(a),y+2.19,z+1.32*Math.sin(a)]
        const a=rim(angle),b=rim(next)
        facades.face([tip,b,a],j%2?0xb63835:0xd94940)
        facades.face([tip,a,b],0x792728)
      }
    }
  }
  for(let i=0;i<4;i++)table(-1036.19+i*3.00,2811.84,deck,i!==1)
  for(let i=0;i<6;i++)table(-1009.0+i*3.65,2811.78,annex+.23,i%2===0)
  // Wood enclosure, corrugated steel grain silo, risers and ladder.
  for(let i=0;i<50;i++){
    const x=-1025.60+i*.149
    box(x,main+1.09,2810.03,.144,2.18,.11,[0xb98554,0xc58d59,0xc69b6b,0xcc9869][i%4])
  }
  barrier(-1025.7,-1018.2,2809.96,2810.14,main+2.18)
  const sx=-1024.23,sz=2808.10
  const profile=[new T.Vector2(.38,1.4),new T.Vector2(1.11,2.94)]
  for(let i=0;i<77;i++)profile.push(new T.Vector2(i%2?1.086:1.12,3+.047*i))
  profile.push(new T.Vector2(.365,7.13),new T.Vector2(.365,7.26),new T.Vector2(0,7.26))
  const corrugated=new T.LatheGeometry(profile,36)
  const colors=[]
  for(let i=0;i<corrugated.attributes.position.count;i++){
    const j=i%profile.length
    const tint=j<2||j>78 ? .75 : j%2 ? .32 : 1
    colors.push(.82*tint,.91*tint,tint)
  }
  corrugated.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const vat=new T.Mesh(corrugated,new T.MeshStandardMaterial({vertexColors:true,roughness:.35,metalness:.34}))
  vat.position.set(sx,main,sz)
  vat.castShadow=vat.receiveShadow=true
  group.add(vat)
  for(const s of [-1,1]){
    box(sx+s*.76,main+1.57,sz,.175,3.14,.17,iron)
    box(sx+.89+s*.13,main+4.29,sz+.77-s*.14,.035,5.37,.035,0x687278)
  }
  for(let i=0;i<20;i++)box(sx+.89,main+1.7+i*.272,sz+.77,.42,.033,.033,0x687278,.82)
  barrier(sx-1.2,sx+1.23,sz-1.12,sz+1.12,main+7.26)
  // Rooftop equipment, small wall lamps and the double bicycle racks.
  for(const [x,z,h] of [[-1038,2798,main+4.37],[-1032,2804,main+4.37],[-1004,2801,annex+4.55]]){
    box(x,h+.35,z,2.62,.79,1.42,0x9b9c98)
    box(x,h+.75,z,2.69,.06,1.49,0xbcc1bc)
    for(let i=0;i<5;i++)box(x,h+.20+i*.09,z+.72,2.10,.041,.04,0x515659)
  }
  for(let i=0;i<18;i++){
    const x=-1046.15+i*1.14
    box(x,main+3.34,2810.08,.023,.024,.40,iron)
    box(x,main+3.34,2810.28,.099,.076,.087,0xf2e5cb)
  }
  for(const x of [-1018,-1016.75,-1015.50,-1014.25]){
    const y=ground(x,2815)
    for(const z of [2814.4,2815.6])box(x,y+.41,z,.051,.82,.051,iron)
    box(x,y+.82,2815,.056,.052,1.26,iron)
    barrier(x-.05,x+.05,2814.39,2815.61,y+.82)
  }
  const parts=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),boxes.length)
  boxes.forEach((part,i)=>{parts.setMatrixAt(i,part.matrix);parts.setColorAt(i,new T.Color(part.color))})
  parts.castShadow=parts.receiveShadow=true
  group.add(parts,facades.build(dusk))
  return group
}
