// The base DEM is sampled every 16 m in the playable district. A quarter
// spacing patch resolves mountain streets around Memory Grove and Wasatch Boulevard.
// All numbers in the runtime grid are metres, including the road radii.
export type RoadMap={roads:number[][],roadRadii:number[]}
type Node={x:number,z:number,y:number,neighbors:Link[],next:number,corner:number}
type Link={a:Node,b:Node,len:number,radius:number,limit:number}
const unit=(x:number)=>Math.min(1,Math.max(0,x))
const ease=(x:number)=>{const t=unit(x);return t*t*(3-2*t)}
const capitol={west:-1216,east:1280,north:-1792,south:832}
const foothills={west:5760,east:8160,north:10240,south:14464}
const step=4
const coarse=16/step

// Triangles run from the northeast vertex to the southwest vertex everywhere,
// including across the patch. No bilinear approximation on steep slopes.
function sample(h:Float32Array,width:number,height:number,u:number,v:number) {
  const x=Math.min(width-2,Math.floor(u)),z=Math.min(height-2,Math.floor(v))
  const i=x+z*width,dx=u-x,dz=v-z
  const a=h[i],b=h[i+1],c=h[i+width],d=h[i+width+1]
  return dx+dz<=1?a+(b-a)*dx+(c-a)*dz:d+(c-d)*(1-dx)+(b-d)*(1-dz)
}

function profiles(map:RoadMap,base:(x:number,z:number)=>number,{west,east,north,south}:typeof capitol) {
  const nodes:Node[]=[],links:Link[]=[]
  const junctions=new Map<number,Node>()
  function point(x:number,z:number):Node {
    const y=base(x,z)
    const p={x,z,y,neighbors:[],next:y,corner:Infinity}
    nodes.push(p)
    return p
  }
  function vertex(x:number,z:number) {
    // Input coordinates are integer decimetres. Reuse nodes at every shared
    // OSM junction, even across roads with different names or carriageways.
    const key=x*1000000+z
    let p=junctions.get(key)
    if(!p) {p=point(x*.1,z*.1);junctions.set(key,p)}
    return p
  }
  for(let i=0;i<map.roads.length;i++) {
    const line=map.roads[i],radius=Math.abs(map.roadRadii[i])
    for(let j=2;j<line.length;j+=2) {
      const x=line[j-2],z=line[j-1],u=line[j],v=line[j+1]
      if(Math.max(x,u)<(west-80)*10 || Math.min(x,u)>(east+80)*10 ||
         Math.max(z,v)<(north-80)*10 || Math.min(z,v)>(south+80)*10) continue
      const len=Math.hypot(u-x,v-z)*.1
      if(len<.05)continue
      const n=Math.ceil(len/4)
      let a=vertex(x,z)
      for(let k=1;k<=n;k++) {
        const b=k===n?vertex(u,v):point((x+(u-x)*k/n)*.1,(z+(v-z)*k/n)*.1)
        const link={a,b,len:len/n,radius,limit:0}
        a.neighbors.push(link);b.neighbors.push(link);links.push(link)
        a=b
      }
    }
  }
  // A road is nearly level at a crossing. Spread that constraint gradually
  // into its approaches so no slope discontinuity appears at the stop line.
  for(const p of nodes)if(p.neighbors.length>=3)p.corner=0
  for(let pass=0;pass<8;pass++) for(const {a,b,len} of links) {
    a.corner=Math.min(a.corner,b.corner+len)
    b.corner=Math.min(b.corner,a.corner+len)
  }
  // Diffuse along the street network, never between vertically separated
  // switchbacks. Inverse link length preserves a constant uphill gradient.
  for(let pass=0;pass<14;pass++) {
    for(const p of nodes) {
      if(p.neighbors.length<2)continue
      let sum=0,weight=0
      for(const link of p.neighbors) {
        const q=link.a===p?link.b:link.a
        sum+=q.y/link.len
        weight+=1/link.len
      }
      p.next=p.y+.72*(sum/weight-p.y)
    }
    for(const p of nodes)p.y=p.next
  }
  // Project overly steep links onto a grade limit. Applying the correction
  // to both ends conserves average elevation through the cut or fill.
  for(const link of links)
    link.limit=link.len*(.016+.145*ease((link.a.corner+link.b.corner)/42))
  for(let pass=0;pass<70;pass++) {
    for(let i=0;i<links.length;i++) {
      const {a,b,limit}=links[pass%2?links.length-i-1:i]
      const delta=b.y-a.y
      if(Math.abs(delta)<=limit)continue
      const shift=.5*(delta-Math.sign(delta)*limit)
      a.y+=shift;b.y-=shift
    }
  }
  return links
}

function innerGrid(axis:Float32Array) {
  const origin=Math.floor(axis.length/2)
  let first=origin,last=origin
  while(first>0 && axis[first]-axis[first-1]===16)first--
  while(last<axis.length-1 && axis[last+1]-axis[last]===16)last++
  return {first,last,count:last-first+1,min:axis[first],max:axis[last]}
}

export function createGrade(data:ArrayBuffer,map:RoadMap) {
  const [cols,rows]=new Uint16Array(data,0,2)
  const xs=new Float32Array(data,4,cols),zs=new Float32Array(data,4+4*cols,rows)
  const heights=new Int16Array(data,4+4*(cols+rows)).slice()
  if(heights.length!==cols*rows) throw Error('Unexpected terrain dimensions')
  const gridX=innerGrid(xs),gridZ=innerGrid(zs)
  // Don't let the DEM smoothing bleed the steep east concourse onto the
  // playing field. All these samples lie under the stadium or its turf.
  if(gridZ.min<=1872 && gridZ.max>=2016 && gridX.max>=3400) {
    const field=heights[xs.indexOf(3328)+cols*zs.indexOf(1936)]
    for(let j=zs.indexOf(1872);j<=zs.indexOf(2016);j++)
      for(let i=xs.indexOf(3280);i<=xs.indexOf(3360);i++)heights[j*cols+i]=field
  }
  const base=new Float32Array(gridX.count*gridZ.count)
  for(let z=0;z<gridZ.count;z++)for(let x=0;x<gridX.count;x++)
    base[z*gridX.count+x]=heights[(z+gridZ.first)*cols+x+gridX.first]*.1
  const rawHeightAt=(x:number,z:number)=>sample(base,gridX.count,gridZ.count,
    Math.min(gridX.count-1,Math.max(0,(x-gridX.min)/16)),
    Math.min(gridZ.count-1,Math.max(0,(z-gridZ.min)/16)))
  const region=gridZ.min===foothills.north && gridX.max>=foothills.east ? foothills : capitol
  const {west,east,north,south}=region
  if(gridZ.min>north || gridZ.max<south || gridX.min>west || gridX.max<east){
    return {heightAt:rawHeightAt,rawHeightAt,xs,zs,heights,gridX,gridZ,patch:null}
  }
  const nx=(east-west)/step+1,nz=(south-north)/step+1
  const links=profiles(map,rawHeightAt,region)
  const values=new Float32Array(nx*nz),weights=new Float32Array(nx*nz)
  const coverage=new Float32Array(nx*nz)
  // Rasterize the center elevations on normals to each segment. Short
  // overlapping Gaussian kernels keep turns and junctions continuous.
  for(const {a,b,len,radius} of links) {
    const margin=radius+18
    const x0=Math.max(0,Math.ceil((Math.min(a.x,b.x)-margin-west)/step))
    const x1=Math.min(nx-1,Math.floor((Math.max(a.x,b.x)+margin-west)/step))
    const z0=Math.max(0,Math.ceil((Math.min(a.z,b.z)-margin-north)/step))
    const z1=Math.min(nz-1,Math.floor((Math.max(a.z,b.z)+margin-north)/step))
    const dx=b.x-a.x,dz=b.z-a.z
    for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++) {
      const x=west+i*step-a.x,z=north+j*step-a.z
      const f=unit((x*dx+z*dz)/(len*len))
      const d2=(x-f*dx)**2+(z-f*dz)**2
      if(d2>=margin*margin)continue
      const q=j*nx+i
      const w=Math.exp(-d2/66)*len
      values[q]+=w*(a.y+f*(b.y-a.y))
      weights[q]+=w
      coverage[q]=Math.max(coverage[q],ease((margin-Math.sqrt(d2))/14))
    }
  }
  const fine=new Uint8Array((nx-1)*(nz-1)/(coarse*coarse))
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++) {
    const x=west+i*step,z=north+j*step,q=j*nx+i
    const y=rawHeightAt(x,z)
    if(weights[q]<=0) {values[q]=y;continue}
    const edge=Math.min(x-west,east-x,z-north,south-z)
    const campus=Math.max(Math.hypot(x,Math.max(0,z))-157,-z-167)
    const t=coverage[q]*ease((edge-16)/48)*ease(campus/18)
    values[q]=y+(values[q]/weights[q]-y)*t
    if(t===0)continue
    // Mark both neighbors when a modified vertex is on a coarse boundary.
    const cols=(nx-1)/coarse
    for(let b=Math.floor((j-1)/coarse);b<=Math.floor(j/coarse);b++)
      for(let a=Math.floor((i-1)/coarse);a<=Math.floor(i/coarse);a++)fine[b*cols+a]=1
  }
  const heightAt=(x:number,z:number)=>x<west||x>east||z<north||z>south
    ? rawHeightAt(x,z):sample(values,nx,nz,(x-west)/step,(z-north)/step)
  return {heightAt,rawHeightAt,xs,zs,heights,gridX,gridZ,
    patch:{west,east,north,south,step,nx,nz,values,coarse,fine}}
}
