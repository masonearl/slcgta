import * as T from 'three'
import {material,type Parts} from '../../game/geometry'
import type {Panels} from './panels'

// Original channel lettering. The live frontage is green painted brick,
// a white reader board, individually propped yellow canvas shades and
// wood siding. The neighbouring bar has a much narrower fluted sign.
const letters:Record<string,string[]>={
  B:['0,0 0,1 .69,1 .9,.94 1,.84 1,.65 .85,.52 .98,.44 1,.35 1,.15 .91,.05 .73,0',
     '.27,.13 .65,.13 .73,.19 .73,.37 .63,.44 .27,.44',
     '.27,.57 .61,.57 .72,.64 .72,.8 .61,.87 .27,.87'],
  E:['0,0 0,1 1,1 1,.87 .29,.87 .29,.58 .89,.58 .89,.45 .29,.45 .29,.13 1,.13 1,0'],
  R:['0,0 0,1 .67,1 .88,.95 .99,.85 .99,.65 .91,.55 .73,.49 1,0 .7,0 .44,.45 .28,.45 .28,0',
     '.28,.59 .6,.59 .72,.65 .72,.81 .61,.87 .28,.87'],
  A:['0,0 .32,1 .68,1 1,0 .73,0 .66,.26 .34,.26 .26,0',
     '.37,.39 .63,.39 .5,.82'],
  X:['0,0 .34,.51 0,1 .3,1 .5,.7 .71,1 1,1 .66,.5 1,0 .71,0 .49,.3 .29,0']
}
const shade=material(0xfcc21f),shadeAlt=material(0xe9a922)
const ochre=material(0xd88a27),amber=material(0xffb631),red=material(0xb84a27)
const cream=0xe2ddcc,wood=0x9a6943,dark=0x302d2c,chrome=0x93999a
export function bars(f:ReturnType<Panels['wall']>,beer:boolean,a:T.Vector2,b:T.Vector2,y:number,details:Parts){
  const {length:w,panel,band,sign}=f
  const l=beer?.07:w-12.44,r=w-.09,c=(l+r)/2
  const yaw=Math.atan2(a.y-b.y,b.x-a.x),dx=Math.cos(yaw),dz=-Math.sin(yaw)
  function add(g:T.BufferGeometry,mat:T.Material,u:number,v:number,d:number){
    details.add(g.rotateY(yaw),mat,a.x+dx*u-dz*d,y+v,a.y+dz*u+dx*d)
  }
  function lettering(text:string,mid:number,v:number,pitch:number,h:number){
    for(let i=0;i<text.length;i++){
      if(text[i]===' ')continue
      const u=mid+pitch*(i-(text.length-1)/2)
      const contours=letters[text[i]].map(loop=>loop.split(' ').map(q=>{
        const [x,y]=q.split(',').map(Number)
        return new T.Vector2((x-.5)*pitch*(beer?.63:.89),(y-.5)*h)
      }))
      const shape=new T.Shape(contours[0])
      for(const hole of contours.slice(1))shape.holes.push(new T.Path(hole))
      const metal=new T.ExtrudeGeometry(shape,{depth:.136,bevelEnabled:true,bevelSize:.018,
        bevelThickness:.024,bevelSegments:1})
      add(metal,beer?ochre:red,u,v,.441)
      add(new T.ShapeGeometry(shape),amber,u,v,.607)
      // Bulbs follow the letter contours on Bar-X.
      if(!beer){
        for(const p of shape.getSpacedPoints(37).slice(0,-1))
          panel(u+p.x-.019,u+p.x+.019,v+p.y-.019,v+p.y+.019,.637,0xffebb1)
      }
    }
  }
  const height=beer?5.82:5.08
  band(l,r,-.7,height,.157,beer?0x467653:0x723e30)
  panel(l,r,3.3,height,.16,beer?0x467653:0x794535,3)
  band(l,r,height-.126,height+.011,.297,beer?chrome:0xc3b69b)
  const gl=beer?l+2.56:l+.34,gr=beer?r-2:r-.29
  panel(gl,gr,.03,3.12,.176,0x241a13,1)
  const n=beer?7:8
  for(let i=0;i<=n;i++){
    const u=gl+(gr-gl)*i/n
    band(u-.043,u+.043,-.32,3.22,.246,beer?wood:dark)
    if(i<n){
      const x=u+(gr-gl)/(2*n)
      // Individual warm pendant lights behind transom glazing.
      panel(x-.014,x+.014,2.31,2.87,.201,dark)
      panel(x-.14,x+.14,2.32,2.45,.214,0xdd9c57)
      panel(x-.117,x+.117,2.29,2.32,.218,0xffe3a7)
    }
  }
  const door=beer?r-1.11:c
  for(const x of [door-.491,door+.491]){
    band(x-.48,x+.48,-.51,2.46,.282,beer?wood:dark)
    panel(x-.408,x+.408,.48,2.26,.302,0x202124,1)
    const handle=x<door?x+.31:x-.31
    band(handle-.027,handle+.027,.85,1.52,.411,chrome,.29)
  }
  if(beer){
    // Chevron siding ends at the first glass bay.
    const plank=material(wood),blonde=material(0xcc9b62)
    for(let i=-7;i<7;i++){
      const q=i*.42
      const from=Math.max(0,-q),to=Math.min(2.51,3.15-q)
      if(to<=from)continue
      add(new T.BoxGeometry((to-from)*1.414,.291,.046).rotateZ(Math.PI/4),
        i%3?plank:blonde,l+(from+to)*.5,(from+to)*.5+q,.21)
    }
    for(const x of [l+.12,l+2.53,r-.058])band(x-.093,x+.093,-.45,3.26,.312,dark)
    sign('BEERS ON DRAFT',gl+2.05,1.42,2.32,.338,.308,'#32271f','#e59c3a')
    sign('SAUSAGES',gl+6.94,1.42,1.85,.344,.309,'#32271f','#e7af5f')
    for(const u of [gl+1.89,gr-2.13]){
      for(const v of [.49,.81,1.04])band(u-1.56,u+1.56,v,v+.113,.56,0x366949,.28)
      for(const t of [-1.34,1.34])band(u+t-.051,u+t+.051,-.23,1.08,.41,dark,.25)
    }
    const left=l+1.63,right=r-1.33,pitch=(right-left)/11
    for(let i=0;i<11;i++){
      const x=left+i*pitch
      const cloth=i%2?shade:shadeAlt
      add(new T.BoxGeometry(pitch-.047,.075,1.28).rotateX(.39),cloth,x+pitch/2,2.976,.795)
      band(x+.03,x+pitch-.02,2.58,2.79,1.39,0xe5a41b,1.32)
      band(x-.013,x+.013,2.713,2.769,1.407,dark,.19)
    }
    band(l-.11,r+.074,3.28,3.76,.938,chrome)
    sign('B E E R    B A R      •      S A L T   L A K E   C I T Y',c,3.52,r-l-.24,.322,.956,'#e5e3dd','#26262b')
    lettering('BEER BAR',c,4.78,.94,1.18)
  }else{
    for(const x of [l,r]){
      band(x-.17,x+.17,-.32,5.27,.39,0x4e3933)
      band(x-.226,x+.226,5.26,5.36,.451,cream)
    }
    panel(l+.24,r-.24,2.47,3.22,.27,0x6d787a,1)
    for(let i=0;i<27;i++)panel(l+.27+i*.444,l+.291+i*.444,2.47,3.22,.34,dark)
    band(l+.223,r-.221,2.36,2.49,.844,chrome)
    band(c-3.12,c+3.12,3.64,4.87,.342,0x355a34)
    for(let i=0;i<38;i++)panel(c-3.11+i*.164,c-3.07+i*.164,3.64,4.87,.386,0x61934a)
    lettering('BAR X',c,4.26,1.111,1.48)
    add(new T.CylinderGeometry(.162,.162,.151,16).rotateX(Math.PI/2),amber,c+1.111,4.26,.51)
    sign('COCKTAILS',l+2.47,1.61,1.9,.42,.312,'#322c27','#e8dcc6')
    sign('EST. 1933',r-2.42,1.61,1.73,.42,.312,'#322c27','#e8dcc6')
  }
}
