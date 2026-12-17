import type {Obstacle} from '../game/collision'
import {gap} from '../game/breakables'
import * as T from 'three'
import type {GroundHeight} from './terrain'

// Georeferenced public businesses. Edges and street-facing normals are fitted
// offline to the corresponding OSM building. Names are drawn as plain text.
export type Front=[string,number,number,number,number,number]
const colors=['#234c45','#752e25','#1d2229','#214259','#255561','#7e4932','#39383c','#46364e']
export function shopfronts(fronts:Front[],ground:GroundHeight,buildings:Obstacle[]=[]){
  const board=document.createElement('canvas')
  const cols=8,rows=Math.ceil(fronts.length/cols),width=256,rowHeight=32
  board.width=cols*width;board.height=rows*rowHeight
  const c=board.getContext('2d')!
  c.textAlign='center';c.textBaseline='middle'
  const signs:number[]=[],uv:number[]=[],position:number[]=[],color:number[]=[]
  const ranges:number[]=[]
  const tint=new T.Color()
  for(const [i,[name,x,z,nx,nz,w]] of fronts.entries()){
    ranges.push(position.length/3)
    const seed=(Math.abs(Math.round(x*101+z*19))+name.length)%colors.length
    const b=colors[seed]
    const col=i%cols,row=Math.floor(i/cols)
    const px=col*width,py=row*rowHeight
    c.fillStyle=b;c.fillRect(px,py,width,rowHeight)
    c.fillStyle=seed%2?'#fff3cf':'#fafafa'
    c.font=seed%3===1?'bold 21px Georgia':'bold 20px sans-serif'
    c.fillText(seed%3===0?name.toUpperCase():name,px+128,py+17,231)
    const y=ground(x,z),half=w/2
    // Horizontal basis is the right vector of the façade facing the road.
    function quad(left:number,right:number,lo:number,hi:number,depth:number,paint?:string,top=depth){
      if(paint)tint.set(paint)
      for(const k of [0,1,2,0,2,3]){
        const high=k>1,dx=(k===1||k===2)?right:left,d=high?top:depth
        const dest=paint?position:signs
        dest.push(x+nz*dx+nx*d,y+(high?hi:lo),z-nx*dx+nz*d)
        if(paint)color.push(tint.r,tint.g,tint.b)
        else uv.push((px+(dx===left?2:width-2))/board.width,1-(py+(high?1:rowHeight-1))/board.height)
      }
    }
    const cornice=seed%2===0?1.02:.32
    const height=3.26+seed*.049
    const bays=Math.max(3,Math.round(w/1.5))
    quad(-half,half,-.47,height,.075,'#242527')
    for(let bay=0;bay<bays;bay++){
      const l=-half+bay*w/bays,r=l+w/bays,door=bay===1
      quad(l+.047,r-.047,door?.1:.43,height-.13,.086,bay%2?'#364650':'#435461')
      quad(l+.047,r-.047,height-.64,height-.58,.093,'#202327')
      quad(l+.047,r-.047,height-.17,height-.13,.094,'#908774')
      if(door){
        quad(r-.23,r-.175,.77,1.42,.117,'#e2d4b7')
        quad(l+.052,r-.047,0,.23,.102,'#72787a')
      }else{
        quad(l+.04,r-.04,.35,.46,.13,'#928d85')
        quad(l+.05,r-.05,.54,.86,.103,seed%2?'#68523e':'#515451')
      }
    }
    quad(-half-.06,half+.06,height-.26,height+.09,cornice,b,.12)
    quad(-half-.06,half+.06,height-.41,height-.26,cornice,b)
    quad(-half,half,height+.05,height+.88,.14)
    quad(-half,half,height+.88,height+.99,.15,'#333336')
  }
  const atlas=new T.CanvasTexture(board)
  atlas.colorSpace=T.SRGBColorSpace
  atlas.anisotropy=4
  const letters=new T.BufferGeometry(),bays=new T.BufferGeometry()
  letters.setAttribute('position',new T.Float32BufferAttribute(signs,3))
  letters.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  bays.setAttribute('position',new T.Float32BufferAttribute(position,3))
  bays.setAttribute('color',new T.Float32BufferAttribute(color,3))
  bays.computeVertexNormals()
  const shop=new T.Mesh(bays,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
  shop.receiveShadow=true
  const group=new T.Group()
  group.name='Mapped shop and restaurant fronts'
  const text=new T.Mesh(letters,new T.MeshBasicMaterial({map:atlas,toneMapped:false}))
  group.add(shop,text)
  // Associate the whole shop (including the projected awning) with its
  // nearest wall. Index by cell to avoid scanning every building per sign.
  const cells=new Map<number,Obstacle[]>()
  for(const b of buildings){
    if(!b.target)continue
    for(let i=Math.floor((b.minX-2)/128);i<=Math.floor((b.maxX+2)/128);i++)
      for(let j=Math.floor((b.minZ-2)/128);j<=Math.floor((b.maxZ+2)/128);j++){
        const key=i*4096+j
        if(!cells.has(key))cells.set(key,[])
        cells.get(key)!.push(b)
      }
  }
  for(const [i,[,x,z]] of fronts.entries()){
    let best=2,wall:Obstacle|undefined
    for(const b of cells.get(Math.floor(x/128)*4096+Math.floor(z/128))??[]){
      const d=gap(b,x,z)
      if(d<best){wall=b;best=d}
    }
    if(!wall?.target)continue
    const pieces=wall.target.pieces??=[]
    pieces.push({mesh:shop,first:ranges[i],end:ranges[i+1]??position.length/3},
      {mesh:text,first:i*6,end:i*6+6})
  }
  return group
}
