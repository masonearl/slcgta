import * as T from 'three'
import { Parts, material, type Point } from './geometry'

type XY=[number,number]

// A folded surround with a dark backplate and a separate lip catches light
// from the side. All positions are in body space so the parts dent together.
function surround(p:Parts,outline:XY[],z:number,rise:number,edge:T.Material,inside:T.Material){
  const center=new T.Vector2()
  for(const [x,y] of outline){center.x+=x;center.y+=y}
  center.divideScalar(outline.length)
  const rows=outline.map(([x,y]):Point[]=>{
    const u=x-center.x,v=y-center.y
    return [[x,y,z],[x-u*.035,y-v*.09,z+rise],[x-u*.065,y-v*.16,z+.13*rise]]
  })
  p.surface(edge,[...rows,rows[0]])
  const face=new T.Shape(outline.map(([x,y])=>new T.Vector2(x,y)))
  p.add(new T.ShapeGeometry(face),inside,0,0,z+.1*rise)
}

export function fascias(p:Parts,paint:T.Material,trim:T.Material,lamp:T.Material,tails:T.Material,reverse:T.Material,tag:T.Material){
  const satin=material(0x6e7781,.34,.47)
  const bright=material(0xcdd5db,.25,.65)
  const well=material(0x14171c,.65)
  satin.side=well.side=bright.side=T.DoubleSide

  // The central inlet tapers into the painted nose. Inset intersecting
  // vanes and the deeper second course remain visible in diffuse light.
  surround(p,[[-.526,.236],[-.432,.406],[-.377,.431],[.377,.431],[.432,.406],[.526,.236],
    [.49,.189],[-.49,.189]],-2.263,-.043,trim,well)
  for(let row=0;row<5;row++){
    const n=10-Math.floor(row/2)
    for(let i=-n;i<=n;i++){
      const a=(row+i)%2===0?.52:-.52
      p.box(trim,.014,.045,.012,i*.044,.232+row*.037,-2.278,0,a)
      p.box(satin,.005,.043,.004,i*.044,.234+row*.037,-2.285,0,a)
    }
  }
  p.box(trim,1.024,.036,.121,0,.165,-2.262,.011)
  p.box(satin,1.049,.009,.051,0,.153,-2.307)
  // Lid, reverse strip and continuous dark rear light panel.
  surround(p,[[-.896,.776],[-.846,.821],[.846,.821],[.896,.776],[.859,.669],
    [.787,.647],[-.787,.647],[-.859,.669]],2.268,.024,trim,well)
  p.box(trim,1.787,.061,.152,0,.935,2.216,.018)
  p.box(paint,1.829,.028,.175,0,.967,2.225,.012)
  p.box(trim,.565,.25,.091,0,.51,2.243,.036)
  p.box(satin,.419,.217,.025,0,.51,2.289,.011)
  p.box(tag,.391,.194,.012,0,.51,2.303)
  p.box(trim,1.172,.195,.37,0,.294,2.12,.05)
  p.box(trim,1.127,.048,.281,0,.184,2.165,.02)
  for(let i=-2;i<=2;i++){
    const x=i*.115
    const fin:Point[]=[[x,.212,2.112],[x,.121,2.153],[x,.126,2.313],[x,.221,2.349]]
    p.surface(trim,[...fin,fin[0]].map(([x,y,z])=>[[x-.012,y,z],[x+.012,y,z]]))
    for(const s of [-1,1])p.surface(trim,[fin.slice(0,2),fin.slice(2).reverse()].map(row=>row.map(([x,y,z])=>[x+s*.012,y,z])))
    p.line(satin,.004,[[x,.13,2.312],[x,.217,2.349]],1)
  }

  for(const s of [-1,1]){
    const mirror=(pts:XY[]):XY[]=>pts.map(([x,y])=>[x*s,y])
    // Swept splitter and louvred brake duct with an outer cheek.
    p.surface(trim,[[.492,-2.328],[.639,-2.33],[.795,-2.301],[.9,-2.195],[.935,-1.963]].map(
      ([x,z]):Point[]=>[[s*x,.142,z+.189],[s*x,.141,z],[s*x,.176,z],[s*x,.201,z+.186]]))
    p.line(satin,.005,[[s*.52,.149,-2.329],[s*.773,.148,-2.313],[s*.895,.15,-2.201],[s*.936,.159,-1.98]],9)
    surround(p,mirror([[.493,.427],[.725,.443],[.803,.396],[.786,.222],[.57,.206],[.535,.255]]),-2.26,-.039,trim,well)
    for(let i=0;i<3;i++){
      const x=s*(.667-.009*i)
      p.box(trim,.19+i*.012,.028,.039,x,.26+i*.054,-2.279,.008,s*.07)
      p.box(satin,.177+i*.012,.006,.01,x,.27+i*.054,-2.299,0,s*.07)
    }
    // Tapered smoked lamp cassettes, two concentric projectors and
    // a thin return around the front fender.
    surround(p,mirror([[.406,.584],[.437,.517],[.485,.476],[.696,.485],[.817,.544],
      [.821,.639],[.63,.623]]),-2.26,-.027,satin,well)
    for(const x of [.518,.646]){
      const y=.535+(x-.518)*.131
      p.add(new T.CylinderGeometry(.047,.047,.022,20).rotateX(Math.PI/2),trim,s*x,y,-2.278)
      p.add(new T.TorusGeometry(.035,.005,5,20),bright,s*x,y,-2.291)
      p.add(new T.SphereGeometry(.026,12,6).scale(1,1,.43),lamp,s*x,y,-2.29)
    }
    p.line(lamp,.009,[[s*.437,.567,-2.29],[s*.576,.59,-2.292],[s*.77,.612,-2.288],
      [s*.84,.616,-2.251],[s*.916,.673,-2.081]],15)
    p.line(lamp,.006,[[s*.774,.61,-2.289],[s*.751,.548,-2.287],[s*.699,.52,-2.288]],5)

    // Wrap the tail and lift the spoiler tips out of the deck.
    p.line(bright,.008,[[0,.719,2.294],[s*.035,.749,2.294],[s*.071,.775,2.294]],3)
    p.box(tails,.758,.021,.012,s*.466,.778,2.295,.005)
    p.box(tails,.341,.015,.012,s*.672,.686,2.295,.005)
    for(let i=0;i<6;i++){
      const x=s*(.54+.054*i)
      p.box(trim,.042,.081,.017,x,.731,2.284,0,-s*.397)
      p.box(tails,.023,.057,.013,x,.731,2.296,0,-s*.397)
    }
    p.box(reverse,.213,.014,.012,s*.353,.706,2.286)
    p.line(trim,.048,[[s*.834,.752,2.241],[s*.918,.759,2.155],[s*.956,.798,1.98]])
    p.line(tails,.011,[[s*.834,.778,2.296],[s*.948,.789,2.158],[s*.995,.811,1.978]])
    p.line(paint,.017,[[s*.897,.968,2.286],[s*.923,.964,2.199],[s*.934,.947,2.106]],6)
    p.line(trim,.003,[[s*.278,.603,2.263],[s*.599,.596,2.263],[s*.822,.563,2.26],[s*.909,.556,2.188]])
    p.box(bright,.03,.013,.024,s*.12,.613,2.294)
    p.add(new T.CylinderGeometry(.008,.008,.012,6).rotateX(Math.PI/2),trim,s*.15,.58,2.31)

    // Vented valance, reflector and twin rolled stainless tips per side.
    p.surface(trim,[[.53,.179,2.305],[.608,.236,2.302],[.767,.26,2.266],[.874,.314,2.222]].map(
      ([x,y,z]):Point[]=>[[s*x,y,z],[s*x,.394,z],[s*x,.411,z-.35],[s*x,y,z-.38]]))
    p.surface(paint,[[.179,.36,2.27],[.298,.342,2.307],[.69,.352,2.309],[.839,.377,2.269],[.914,.417,2.152],[.953,.451,1.999]].map(
      ([x,y,z]):Point[]=>[[s*x,y,z],[s*x,y+.033,z+.012],[s*x,y+.114,z-.016],[s*x,y+.171,z-.079]]))
    p.line(trim,.014,[[s*.29,.345,2.316],[s*.68,.359,2.321],[s*.852,.39,2.275],[s*.914,.417,2.149]])
    p.box(trim,.241,.071,.064,s*.665,.435,2.299,.021)
    p.box(tails,.192,.014,.014,s*.667,.448,2.332,.005)
    p.box(satin,.18,.006,.014,s*.667,.42,2.332)
    for(const x of [.36,.511]){
      p.add(new T.CylinderGeometry(.071,.07,.154,28,1,true).rotateX(Math.PI/2),satin,s*x,.26,2.264)
      p.add(new T.TorusGeometry(.065,.007,6,28),bright,s*x,.26,2.34)
      p.add(new T.CylinderGeometry(.059,.05,.05,24).rotateX(-Math.PI/2),well,s*x,.26,2.31)
      p.add(new T.TorusGeometry(.051,.003,4,24),trim,s*x,.26,2.335)
    }
  }
}
