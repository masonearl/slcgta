import {Elevation,pi,stone,pale,lip,reveal,warm,lead,glass,gold,finish} from './fabric'

export function star(f:Elevation,c:number,y:number,r:number,d:number,n=5,tint=pale) {
  const pt=(i:number)=>{
    const t=i*pi/n,l=i%2?r*(n>6?.68:.48):r
    return f.at(c+l*Math.sin(t),y+l*Math.cos(t),d)
  }
  for(let i=0;i<n*2;i++)f.relief.face([pt(i),pt(i+1),f.at(c,y,d+r*.46)],i%2?lip:tint)
}

// Multiple parallel mouldings around the sill, jambs and voussoirs.
// Each pane has its own surround in the local plane of its wall.
export function arcade(f:Elevation,c:number,base:number,high:number,r:number,
    variant:'hall'|'tower'|'great'|'door'|'blind'|'cellar'='hall'){
  const archY=high-r,extent=archY-base
  const door=variant==='door',great=variant==='great',blind=variant==='blind',low=variant==='cellar'
  const tint=door?0x49351f:blind?stone:glass
  const pane=door?finish.oak:blind?finish.trim:finish.pane
  const b=low?.125:.205
  f.flat(c,base,r*2,extent,.027,tint,pane)
  f.disk(c,archY,r,r,.027,tint,true,pane)
  f.oval(c,archY,r,r,b*.65,.035,.171,reveal,true)
  f.oval(c,archY,r+b*.65,r+b*.65,b,.171,.202,pale,true)
  f.oval(c,archY,r+b*1.65,r+b*1.65,.052,.202,.006,lip,true,1,f.relief)
  f.block(c,base-.16,r*2+b*3.56,.16,.292,lip)
  f.block(c,base-.25,r*2+b*2.9,.08,.165,stone,0,1,f.relief)
  for(const sign of [-1,1]){
    f.flat(c+sign*(r+b*.325),base,b*.65,extent,.038,reveal)
    f.block(c+sign*(r+b*1.15),base,b,extent,.173,pale)
    f.block(c+sign*(r+b),archY-.078,b*1.96,.133,.236,lip,0,1,f.relief)
    f.flat(c+sign*(r+b*1.42),base,.026,extent,.176,lip,1,f.relief)
  }
  for(let j=1;j<12;j++){
    const a=j*pi/12
    const x=c+Math.cos(a)*(r+b*.65),y=archY+Math.sin(a)*(r+b*.65)
    f.stroke(x,y,x+Math.cos(a)*b,y+Math.sin(a)*b,.015,.207,reveal)
  }
  if(blind)return
  if(door){
    // Ribbed bronze double doors, oak panels, medallions and a radial fanlight.
    for(const s of [-1,1]){
      const u=c+s*r*.5
      for(const dy of [.16,1.04,2.29]){
        const h=dy<1?.66:1.11
        f.flat(u,base+dy,r*.82,h,.055,0x966631,finish.oak)
        f.flat(u,base+dy+.065,r*.7,h-.13,.068,dy<1?0x56371f:glass,dy<1?5:2)
        if(dy>1){
          for(let k=-2;k<=2;k++)f.flat(u+k*.145,base+dy+.06,.025,h-.12,.087,0x654423,5,f.relief)
          f.disk(u,base+dy+h*.5,.181,.176,.101,gold,false,3,f.relief)
          for(let k=-2;k<=2;k++)f.flat(u,base+dy+h*.5+k*.053,.194-k*.013,.016,.11,0x734615,5,f.relief)
        }
      }
      f.disk(c+s*.13,base+1.28,.067,.096,.156,gold,false,3,f.relief)
      f.flat(c+s*.039,base,.078,extent,.105,0x674324,5)
    }
    f.disk(c,archY,r-.04,r-.04,.045,glass,true,2)
    for(let j=1;j<10;j++)f.stroke(c,archY,c+r*Math.cos(j*pi/10),archY+r*Math.sin(j*pi/10),.049,.078,warm)
  } else {
    const count=great?4:variant==='tower'?3:2
    const pitch=2*r/count
    const rise=great?r*.54:0
    const spring=archY-rise
    for(let j=1;j<count;j++){
      const u=c-r+pitch*j
      f.flat(u,base,great?.106:.079,spring-base,.063,warm)
      f.flat(u+.039,base,.025,spring-base,.078,lead,1,f.relief)
    }
    // Leaded tracery set into the head of each lancet.
    for(let j=0;j<count;j++){
      const u=c-r+pitch*(j+.5)
      const rad=pitch*.419
      f.oval(u,spring,rad,rad,.063,.067,.085,warm,true,1,f.relief,7)
    }
    f.flat(c,spring-.046,2*r,.092,.062,warm)
    if(!low){
      for(const t of great?[.2,.4,.6,.8]:[.35,.69])
        f.flat(c,base+t*(spring-base),r*2,.043,.059,lead,1,f.relief)
      const half=great?1.02:.42
      f.oval(c,archY+r*half*.51,r*.24,r*.24,.057,.073,.083,warm,false,1,f.relief,12)
      f.block(c,high+.059,.38,.427,.242,pale,.106,1,f.relief)
    }
  }
}

export function ovalWindow(f:Elevation,c:number,y:number,r=1.04){
  const h=r*1.31
  f.disk(c,y,r,h,.026,glass,false,finish.pane)
  f.oval(c,y,r,h,.138,.033,.164,reveal)
  f.oval(c,y,r+.138,h+.138,.17,.177,.162,warm)
  f.oval(c,y,r+.308,h+.308,.065,.16,.034,lip,false,1,f.relief)
  for(const i of [-1,0,1])f.flat(c+i*r*.463,y-h*(i?.866:1),.054,h*(i?1.732:2),.074,warm)
  for(const i of [-1,1])f.flat(c,y+h*i*.342,r*1.84,.043,.062,warm,1,f.relief)
  const v=y-h-.38
  f.block(c,v,r*2+.95,.118,.3,pale)
  for(let j=-4;j<=4;j++)f.block(c+r*j*.31,v-.147,.122,.146,.19,lip,0,1,f.relief)
}

export function buttress(f:Elevation,u:number,height:number,width:number,phase:number) {
  const {shell,relief}=f
  f.block(u,-3,width+.18,6.16,.672,lip,-.061,0)
  f.block(u,3.16,width,height-3.16,.526,stone,-.042,0)
  for(const side of [-1,1]){
    f.block(u+side*width*.413,3.28,.106,height-3.48,.613,pale,.42,0,relief)
  }
  for(const y of [3.13,15.56,27.97,height-.27]){
    if(y>height)continue
    f.block(u,y-.071,width+.271,.19,.783,pale,.412)
    f.block(u,y-.193,width+.163,.123,.692,lip,.409,1,relief)
  }
  // Earth at the pedestal, moon below the middle string course and
  // a rayed sun below the upper one. Vary the illuminated side of the moon.
  f.disk(u,1.818,.445,.445,.691,lip,false,1,relief)
  f.oval(u,1.818,0,0,.425,.864,.697,pale,false,1,relief)
  f.block(u,14.09,width+.04,1.307,.631,pale,.444)
  f.disk(u,14.69,.411,.411,.654,lip,false,1,relief)
  // Project a lit hemisphere, so waxing and waning moons have opposing
  // crescents instead of a scaled ellipse. The sequence is approximate.
  const limb=(i:number,k:number)=>{const a=pi*(i/16-.5)
    return f.at(u+.393*Math.cos(a)*k,14.69+.393*Math.sin(a),.677)}
  const side=Math.sin(phase)>=0?1:-1
  const dark=side*Math.cos(phase)
  for(let i=0;i<16;i++)relief.face([limb(i,side),limb(i+1,side),limb(i+1,dark),limb(i,dark)],pale)
  f.oval(u,14.69,.409,.409,.034,.69,.657,stone,false,1,relief)
  f.block(u,26.36,width+.053,1.35,.642,pale,.425)
  star(f,u,27,.539,.667,24)
  f.disk(u,27,.307,.307,.886,pale,false,1,relief)
  if(height<34){
    const [x,,z]=f.at(u,0,.276)
    shell.stage(x,z,height-.081,height+.215,1.19,1.22,pale,1)
    shell.stage(x,z,height+.214,height+.877,1.073,1.078,stone,1,8,.59)
    shell.stage(x,z,height+.875,height+.976,.63,.637,pale,1,8,.53)
  }
}

// Abbreviated dedication panel in simple cut lettering, vertically arranged
// to fit the narrow stone. The longer text is left off the game model.
const glyphs:Record<string,string>={
 A:'06103046 1343',D:'06003041453606',E:'40000646 0323',F:'060040 0323',H:'0006 4046 0343',
 I:'0040 2026 0646',L:'000646',N:'06004640',O:'103041453616050110',R:'06003041423303 2346',
 S:'40100102133344451606',T:'0040 2026',U:'000516364540',1:'012026 0646',8:'103041423313020110 1344453616050413',
 9:'461605 434130100102133343',3:'003041423313 3344453606'
}
export function dedication(f:Elevation){
  arcade(f,0,29,36.49,1.034,'blind')
  const rows=['HOLINESS','TO THE','LORD','','THE','HOUSE','OF THE','LORD','','1893']
  rows.forEach((word,i)=>{
    const pitch=1.78/Math.max(5,word.length)
    for(let j=0;j<word.length;j++){
      const text=glyphs[word[j]]
      if(!text)continue
      for(const path of text.split(' ')){
        const u=(j-word.length/2)*pitch+.11*pitch
        const point=(k:number)=>[u+Number(path[k])*pitch*.19,35.306-.617*i-Number(path[k+1])*.061]
        for(let k=2;k<path.length;k+=2){
          const [a,b]=point(k-2),[c,d]=point(k)
          if(a!==c||b!==d)f.stroke(a,b,c,d,.032,.072,0xa8752b)
        }
      }
    }
  })
}
