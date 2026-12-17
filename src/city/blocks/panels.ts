import * as T from 'three'
import type {Breakable} from '../../game/breakables'

// A strip is measured along one edge of the actual projected footprint.
// Clockwise rings have outward normals (-dz,0,dx). Keep the same basis for
// doors, reveals and signs on diagonal streets and curved curtain walls.
export class Panels {
  constructor(private font?:string){}
  private vertices:number[]=[]
  private colors:number[]=[]
  private finish:number[]=[]
  private index:number[]=[]
  private tint=new T.Color()
  private signs:{x:number,y:number,z:number,angle:number,w:number,h:number,name:string,bg:string,ink:string}[]=[]

  // Remember ownership at authoring time so an overhang, or a garage
  // supported by several collision rings, can break as a single structure.
  private ranges:{target:Breakable,first:number,end:number,sign:number,last:number}[]=[]
  capture(target:Breakable,draw:()=>void){
    const first=this.vertices.length/3,sign=this.signs.length*6
    draw()
    this.ranges.push({target,first,end:this.vertices.length/3,sign,last:this.signs.length*6})
  }
  wall(a:T.Vector2,b:T.Vector2,base:number){
    const length=a.distanceTo(b),dx=(b.x-a.x)/length,dz=(b.y-a.y)/length
    const point=(u:number,h:number,depth:number):[number,number,number]=>[
      a.x+dx*u-dz*depth,base+h,a.y+dz*u+dx*depth]
    const panel=(l:number,r:number,lo:number,hi:number,d:number,paint:number,finish=0)=>{
      if(r-l<.001||hi-lo<.001)return
      this.face([point(l,lo,d),point(r,lo,d),point(r,hi,d),point(l,hi,d)],paint,finish)
    }
    const band=(l:number,r:number,lo:number,hi:number,d:number,paint:number,back=0)=>{
      panel(l,r,lo,hi,d,paint)
      this.face([point(l,hi,d),point(r,hi,d),point(r,hi,back),point(l,hi,back)],paint)
      this.face([point(l,lo,back),point(r,lo,back),point(r,lo,d),point(l,lo,d)],paint)
      for(const x of [l,r]){
        const f=x===l?d:back,t=x===l?back:d
        this.face([point(x,lo,t),point(x,lo,f),point(x,hi,f),point(x,hi,t)],paint)
      }
    }
    const arch=(center:number,y:number,r:number,border:number,d:number,paint:number,glass:number)=>{
      const arc=(k:number,size:number,depth:number)=>point(center+size*Math.cos(k*Math.PI/16),y+size*Math.sin(k*Math.PI/16),depth)
      for(let k=0;k<16;k++){
        this.face([point(center,y,d),arc(k,r,d),arc(k+1,r,d)],glass,1)
        this.face([arc(k,r,d+.1),arc(k,r+border,d+.1),arc(k+1,r+border,d+.1),arc(k+1,r,d+.1)],paint)
      }
    }
    const sign=(name:string,u:number,h:number,w:number,height:number,d:number,bg='#242626',ink='#fff3dc')=>{
      const [x,y,z]=point(u,h,d)
      this.signs.push({x,y,z,angle:Math.atan2(-dz,dx),name,w,h:height,bg,ink})
    }
    return {length,panel,band,arch,sign}
  }
  face(points:number[][],color:number,surface=0){
    const start=this.vertices.length/3
    const {r,g,b}=this.tint.setHex(color)
    for(let i=0;i<points.length;i++){
      this.vertices.push(...points[i])
      this.colors.push(r,g,b)
      this.finish.push(surface)
      if(i>1)this.index.push(start,start+i-1,start+i)
    }
  }
  build(dusk:{value:number}){
    const group=new T.Group()
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(this.vertices,3))
    geometry.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
    geometry.setAttribute('surface',new T.Float32BufferAttribute(this.finish,1))
    geometry.setIndex(this.index)
    geometry.computeVertexNormals()
    const mat=new T.MeshLambertMaterial({vertexColors:true})
    mat.onBeforeCompile=s=>{
      s.uniforms.dusk=dusk
      s.vertexShader='attribute float surface; varying float finish; varying vec3 world; varying vec3 panelNormal;\n'+s.vertexShader
        .replace('#include <begin_vertex>','#include <begin_vertex>\nworld=position;finish=surface;panelNormal=normal;')
      s.fragmentShader='varying vec3 world; varying vec3 panelNormal; varying float finish; uniform float dusk;\n'+s.fragmentShader
        .replace('#include <color_fragment>',`#include <color_fragment>
        // Use the panel normal. Differencing world positions at this scale
        // makes the window grid shimmer as the camera moves at twilight.
        vec3 n=normalize(panelNormal);
        vec2 uv=vec2(dot(world,vec3(n.z,0.,-n.x)),world.y);
        // Finish 6 is low-transmission bronze glass on City Centre.
        if((finish>.5&&finish<1.5)||finish>5.5){
          vec3 eye=normalize(world-cameraPosition);
          vec3 r=reflect(eye,n);
          vec2 cell=uv/vec2(2.84,3.65);
          float seed=fract(sin(dot(floor(cell),vec2(5.83,3.69)))*3175.71);
          vec2 pane=abs(fract(cell)-.5);
          vec2 edge=smoothstep(vec2(.41,.34),vec2(.48,.46),pane);
          float light=(1.-max(edge.x,edge.y))*(.56+.44*seed);
          float towers=step(r.y,.12+.13*sin(3.*floor(12.*(r.x+r.z))));
          vec3 sky=mix(vec3(.10,.17,.22),vec3(.26,.49,.73),smoothstep(.0,.75,r.y));
          sky*=1.-.52*towers;
          float rim=pow(1.-abs(dot(n,eye)),3.);
          if(finish>5.5)sky*=vec3(.54,.335,.212);
          totalEmissiveRadiance+=sky*(.36+.47*rim)*(1.-.91*dusk);
          totalEmissiveRadiance+=dusk*light*step(.73,seed)*vec3(.65,.38,.16);
          diffuseColor.rgb*=.8+.22*seed;
        }else if(finish>4.5){
          // The back wall of the display window is several metres behind
          // the glass. Project onto it along the eye ray so the illuminated
          // cases and ceiling lights move behind the fixed exterior trim.
          vec3 eye=normalize(world-cameraPosition);
          float facing=max(.21,abs(dot(n,eye)));
          vec2 ray=vec2(dot(eye,vec3(n.z,0.,-n.x)),eye.y)/facing;
          vec2 room=uv+ray*2.8;
          vec2 tile=abs(fract(room/vec2(2.12,3.58))-.5);
          vec2 fine=max(fwidth(room),vec2(.01));
          float frame=smoothstep(.37,.41,tile.x);
          float shelf=1.-smoothstep(.01,.052+fine.y,abs(fract(room.y*1.52)-.5));
          float lamps=1.-smoothstep(.04,.12+fine.x,length(tile*vec2(.85,2.9)));
          vec3 warm=mix(vec3(.19,.109,.045),vec3(.72,.48,.19),dusk);
          float glow=(.23+shelf*.19+lamps*2.2)*(1.-frame*.68);
          totalEmissiveRadiance+=warm*glow*(1.-smoothstep(.16,.64,fine.x));
          totalEmissiveRadiance+=vec3(.16,.22,.29)*(.23+.6*pow(1.-facing,2.))*(1.-dusk);
        }else if(finish>3.5){
          totalEmissiveRadiance+=diffuseColor.rgb*(.46+1.7*dusk);
        }else if(finish>1.5){
          vec2 course=uv*(finish>2.5?vec2(4.5,12.):vec2(1.,2.4));
          course.x+=.5*mod(floor(course.y),2.);
          vec2 aa=max(fwidth(course),vec2(.001));
          vec2 joint=1.-smoothstep(vec2(.0),vec2(.025)+aa,abs(fract(course)-.5));
          diffuseColor.rgb*=1.-.24*max(joint.x,joint.y)*(1.-smoothstep(.15,.6,aa.y));
        }`)
    }
    const skin=new T.Mesh(geometry,mat)
    skin.castShadow=skin.receiveShadow=true
    group.add(skin)
    // The sign atlas is shared by all addresses on the block.
    if(this.signs.length){
      const board=document.createElement('canvas')
      // Keep long shopping streets legible on small GPUs. Balance the
      // columns so the final column wastes at most a few sign slots.
      const columns=Math.min(4,Math.ceil(this.signs.length/25))
      const rows=Math.ceil(this.signs.length/columns)
      board.width=512*columns;board.height=80*rows
      const c=board.getContext('2d')!
      c.textAlign='center';c.textBaseline='middle'
      const vertices:number[]=[],uv:number[]=[]
      this.signs.forEach(({x,y,z,w,h,angle,name,bg,ink},i)=>{
        const col=Math.floor(i/rows),row=i%rows
        c.fillStyle=bg;c.fillRect(col*512,row*80,512,80)
        c.font=this.font??(name==='harmons'?'bold 65px sans-serif':'bold 49px Georgia')
        c.fillStyle=ink
        const stretch=this.font?Math.min(8,Math.max(1,420/c.measureText(name).width)):1
        c.save()
        c.translate(col*512+256,row*80+41)
        c.scale(stretch,1)
        c.fillText(name,0,0,474/stretch)
        c.restore()
        for(const k of [0,1,2,0,2,3]){
          const u=k===1||k===2?1:0,v=k>1?1:0
          vertices.push(x+(u-.5)*w*Math.cos(angle),y+(v-.5)*h,z-(u-.5)*w*Math.sin(angle))
          uv.push((col+.006+.988*u)/columns,1-(row+.97-.94*v)/rows)
        }
      })
      const atlas=new T.CanvasTexture(board)
      atlas.colorSpace=T.SRGBColorSpace;atlas.anisotropy=4
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
      group.add(new T.Mesh(g,new T.MeshBasicMaterial({map:atlas,toneMapped:false})))
    }
    for(const {target,first,end,sign,last} of this.ranges){
      const pieces=target.pieces??=[]
      if(end>first)pieces.push({mesh:skin,first,end})
      if(last>sign)pieces.push({mesh:group.children[1] as T.Mesh,first:sign,end:last})
    }
    return group
  }
}
