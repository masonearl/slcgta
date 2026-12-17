import {Fabric,Elevation,pi,stone,pale,warm,lip,reveal,lead,gold,finish,type Point} from './fabric'
import {arcade,dedication,ovalWindow,star} from './windows'

// Small sculptural silhouette on the highest eastern capstone. Forward
// points east (+X). The robe is a series of fluted elliptical sections.
function herald(f:Fabric,x:number,base:number,z:number) {
  const mat=finish.metal
  const p=(u:number,v:number,w:number):Point=>[x+u,base+v,z+w]
  let last:Point[]=[]
  const skirt=[[-.19,.11,.617,.511],[-.098,.79,.473,.416],[-.082,1.74,.321,.344],
    [-.083,2.13,.33,.307],[.036,2.71,.379,.473],[.057,2.98,.302,.498],[.065,3.186,.162,.201]]
  for(const [u,v,r,s] of skirt){
    const ring:Point[]=[]
    for(let j=0;j<24;j++){
      const theta=j*pi/12
      const flute=1+.072*Math.sin(theta*9+v)
      ring.push(p(u+flute*r*Math.sin(theta),v,flute*s*Math.cos(theta)))
    }
    if(last.length)f.strip(last,ring,gold,mat)
    else f.face([...ring].reverse(),gold,mat)
    last=ring
  }
  f.stage(x,z,base-.089,base+.137,.839,.84,gold,mat,12)
  f.sphere(x+.091,base+3.434,z,.262,gold,mat,12,.357)
  f.sphere(x+.139,base+3.687,z,.206,gold,mat,10,.111)
  const pipe=(a:Point,b:Point,r:number,t=r)=>f.shaft(a,b,r,gold,9,t,mat)
  pipe(p(.31,3.39,0),p(.425,3.362,0),.069,.022)
  pipe(p(.038,2.943,.385),p(.329,2.422,.48),.16,.117)
  pipe(p(.329,2.422,.48),p(.695,3.36,.115),.109,.081)
  pipe(p(-.028,2.91,-.39),p(-.19,2.264,-.454),.147,.097)
  pipe(p(-.19,2.264,-.454),p(.198,1.76,-.35),.103,.078)
  f.sphere(x+.209,base+1.75,z-.361,.107,gold,mat)
  f.sphere(x+.705,base+3.37,z+.064,.113,gold,mat)
  pipe(p(.271,3.325,.01),p(1.541,3.541,.01),.033,.066)
  pipe(p(1.521,3.538,.01),p(2.12,3.638,.01),.061,.286)
  pipe(p(2.11,3.638,.01),p(2.16,3.646,.01),.292)
  f.shaft(p(2.153,3.642,.01),p(2.172,3.646,.01),.251,0x946724,10)
}

function pinnacle(g:Fabric,x:number,z:number,y:number,r:number,height:number,cap:boolean) {
  const block=(lo:number,hi:number,s:number,c:number,t=1)=>
    g.stage(x,z,y+lo,y+hi,r*s,r*s,c,1,8,t)
  const t=height*.53
  block(0,t,1.7,stone,.91)
  block(t-.06,t+.087,1.99,pale)
  block(t+.07,t+.23,1.73,lip)
  block(t+.214,t+.304,1.82,pale)
  if(cap){
    block(t+.304,height,1.76,stone,.14)
    block(height-.06,height+.14,.41,warm,.48)
  }else block(t+.304,height,1.58,stone,.39)
}

function crenels(f:Elevation,w:number,h:number,count:number,step:number){
  const spacing=w/count
  for(let k=0;k<count;k++){
    const u=spacing*(k+.5)-w/2
    f.block(u,h,spacing*.51,step,.05,stone,-.37)
    f.block(u,h+step-.044,spacing*.56,.109,.106,pale,-.414,1,f.relief)
    f.flat(u,h+.06,spacing*.247,step*.49,.063,lip,1,f.relief)
    if(k)f.block(u-spacing*.5,h-.44,.173,.343,.21,lip,-.14,1,f.relief)
  }
}

function crown(shell:Fabric,relief:Fabric,x:number,z:number,y:number,top:number,w:number,main:boolean,east:boolean){
  const first=w-.96,second=w-2.27,r=second*.426
  const t=y+3.09,belfry=y+(main?7.54:6.31)
  shell.stage(x,z,y-.05,t,first,first,stone)
  shell.stage(x,z,t-.02,belfry,second,second,stone)
  const level=(v:number,width:number)=>{
    shell.stage(x,z,v-.256,v,width+.58,width+.58,pale,1)
    shell.stage(x,z,v-.55,v-.257,width+.29,width+.29,lip,1)
  }
  level(y,w);level(t,first);level(belfry,second)
  for(const a of [-1,1])for(const b of [-1,1]){
    pinnacle(shell,x+a*(w/2-.317),z+b*(w/2-.317),y-2.53,.61,5.37,true)
    pinnacle(shell,x+a*(first/2-.369),z+b*(first/2-.369),t-2.23,.45,4.97,true)
    pinnacle(shell,x+a*(second/2-.286),z+b*(second/2-.286),belfry-1.85,.36,4.41,true)
  }
  for(const [nx,nz] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const face=(width:number)=>new Elevation(shell,relief,x+nx*width/2,z+nz*width/2,nx,nz)
    const body=face(w)
    crenels(body,w-1.18,y,main?6:5,.68)
    const mid=face(first),upper=face(second)
    crenels(mid,first-1,t,6,.52)
    crenels(upper,second-.88,belfry,6,.39)
    for(let i=0;i<(main?4:3);i++){
      const u=((i+.5)/(main?4:3)-.5)*(w-1.8)
      star(body,u,y-1.23,.399,.063,5,pale)
    }
    for(let i=-2;i<=2;i++){
      const u=i*first*.149
      mid.block(u,t-1.34,first*.108,.72,.076,lip,.023,1,relief)
      mid.flat(u,t-1.25,first*.069,.54,.084,stone,1,relief)
      // Recessed narrow panels between vertical ribs.
      const y0=t+.71,h=belfry-y0-.72
      const v=i*second*.143
      upper.block(v,y0,second*.131,h,.108,pale,0,1,relief)
      upper.flat(v,y0+.12,second*.095,h-.231,.122,lip,1,relief)
      upper.flat(v,y0+.166,second*.083,h-.31,.133,stone,1,relief)
      upper.oval(v,y0+h-.47,second*.039,second*.04,.048,.14,.17,pale,true,1,relief,7)
      for(const d of [-1,1])upper.flat(v+d*second*.044,y0+.15,.038,h-.61,.156,pale,1,relief)
      mid.flat(u,t-1.33,first*.115,.072,.094,reveal,1,relief)
      upper.block(v,t+.02,second*.145,.104,.192,lip,.06,1,relief)
    }
    if(main&&east&&nx===1)dedication(body)
    if(main&&!east&&nx===-1){
      // Ursa Major above the west windows.
      for(const [u,v] of [[-2.17,2.44],[-1.34,2.69],[-.526,2.33],[.224,2.19],
        [.815,.839],[2.08,1.26],[1.82,2.61]])star(body,u,y-5.59+v,.28,.065,5,warm)
    }
  }
  // Square stone spires with raised arrises and paired horizontal courses.
  const y1=top-(main?.707:.555)
  shell.stage(x,z,belfry-.014,y1,2*r,2*r,stone,0,4,.067)
  for(const a of [-1,1])for(const b of [-1,1]){
    const start:Point=[x+a*r,belfry,z+b*r]
    const end:Point=[x+a*r*.067,y1,z+b*r*.067]
    shell.shaft(start,end,.167,lip,5,.067)
  }
  const n=Math.floor((y1-belfry)/.6096)
  for(let i=1;i<n;i++){
    const q=i/n,width=r*2*(1-q*.933)+.026,v=belfry+q*(y1-belfry)
    relief.stage(x,z,v,v+.026,width,width,lip,1,4,1-.011/width)
  }
  const globe=main?.555:.457
  shell.stage(x,z,y1-.1,y1+.37,.743,.743,pale,1,8,.71)
  shell.sphere(x,top-globe*.36,z,globe,pale,1,12)
  if(main&&east)herald(shell,x,top+.248,z)
  else {
    shell.stage(x,z,top,top+1.971,.084,.084,lead,1,6,.5)
    for(const [dy,rad] of [[.483,.171],[.877,.123],[1.344,.084]]){
      shell.sphere(x,top+dy,z,rad,warm,1,6)
    }
  }
}

export function towers(shell:Fabric,relief:Fabric,sign:number,side:number){
  const east=sign>0,main=side===0
  const x=sign*(main?23.13:23.016),z=side*13.498,w=main?9.76:8.966
  const y=(main?39.56:34.423)-(east?0:1.83)
  const top=(main?64.008:55.41)-(east?0:1.829)
  shell.stage(x,z,-3.3,y,w,w,stone)
  for(const [nx,nz] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const f=new Elevation(shell,relief,x+w/2*nx,z+w/2*nz,nx,nz)
    for(const v of [3.16,15.56,27.98]){
      f.block(0,v-.189,w+.094,.285,.22,pale)
      f.block(0,v-.298,w+.056,.106,.122,lip)
    }
    // Only dress exposed surfaces below the roof. The reveals between
    // towers retain their string courses but have no false window bays.
    const front=nx===sign
    const outer=nz===side&&!main
    if(front||outer){
      for(const s of [-1,1]){
        const u=s*(w/2-.855)
        f.block(u,-2.9,1.08,y+2.01,.452,stone,-.05,0)
        f.block(u,3.2,.52,y-4.44,.502,pale,.44,0,relief)
        for(const v of [3.16,15.56,27.98])f.block(u,v-.17,1.31,.224,.547,pale)
        for(const v of [14.72,27.074]){
          f.block(u,v-.69,1.063,1.29,.591,lip,.439)
          f.disk(u,v,.433,.427,.613,pale,false,1,relief)
          if(v>26)star(f,u,v,.49,.63,22)
        }
      }
      arcade(f,0,-.51,2.488,.988,'cellar')
      if(main){
        for(const v of [4.16,16.52])arcade(f,0,v,v+9.726,1.294,'great')
      } else {
        for(let j=0;j<(east?5:4);j++){
          const v=4.003+j*6.169
          arcade(f,0,v,v+4.522,.996,'tower')
        }
        if(!east)ovalWindow(f,0,30.11,.789)
      }
    } else {
      for(const u of [-1,1])f.block(u*(w/2-.573),-.2,.981,y-.704,.268,stone,-.05,0)
      if(main&&nz!==0)ovalWindow(f,0,33.18,.786)
    }
  }
  crown(shell,relief,x,z,y,top,w,main,east)
}
