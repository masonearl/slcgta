import * as T from 'three'
import type { createGrade } from './grade'

type Grade=ReturnType<typeof createGrade>

// Separate from the texture loader so Node can verify actual rendered
// triangles against contact heights without a canvas or WebGL context.
export function createLand(grade:Grade,mat:T.Material) {
  const {xs,zs,heights,patch}=grade
  const nx=xs.length,nz=zs.length
  const positions = new Float32Array(3*nx*nz)
  const normals = new Float32Array(3*nx*nz)
  for (let j=0; j<nz; j++) for(let i=0; i<nx; i++) {
    const k = j*nx+i
    const l = Math.max(0,i-1), r = Math.min(nx-1,i+1)
    const t = Math.max(0,j-1), b = Math.min(nz-1,j+1)
    const dx = .1*(heights[j*nx+r]-heights[j*nx+l])/(xs[r]-xs[l])
    const dz = .1*(heights[b*nx+i]-heights[t*nx+i])/(zs[b]-zs[t])
    const inv = 1/Math.hypot(1,dx,dz)
    positions[3*k] = xs[i]
    positions[3*k+1] = heights[k] * .1
    positions[3*k+2] = zs[j]
    normals[3*k] = -dx*inv
    normals[3*k+1] = inv
    normals[3*k+2] = -dz*inv
  }
  const land = new T.Group()
  land.name = 'Salt Lake Valley · USGS 3DEP'
  const pos = new T.BufferAttribute(positions,3)
  const norm = new T.BufferAttribute(normals,3)
  // Share vertex attributes between independently culled patches.
  function split(grid:Grade['gridX'],size:number) {
    const points=[0]
    for(let p=grid.first;p<grid.last;p+=80)points.push(p)
    points.push(grid.last,size-1)
    return points
  }
  const splitX=split(grade.gridX,nx),splitZ=split(grade.gridZ,nz)
  for(let a=1; a<splitX.length; a++) for(let b=1; b<splitZ.length; b++) {
    const geom = new T.BufferGeometry()
    const loX = splitX[a-1], hiX = splitX[a], loZ = splitZ[b-1], hiZ = splitZ[b]
    const indices = new Uint32Array((hiX-loX)*(hiZ-loZ)*6)
    let n=0, low=Infinity, high=-Infinity
    for(let j=loZ; j<=hiZ; j++) for (let i=loX; i<=hiX; i++) {
      const k = j*nx+i
      low = Math.min(low, heights[k])
      high = Math.max(high, heights[k])
      if (i === hiX || j === hiZ) continue
      if(patch && xs[i]>=patch.west && xs[i]<patch.east && zs[j]>=patch.north && zs[j]<patch.south)continue
      indices[n++] = k; indices[n++] = k+nx; indices[n++] = k+1
      indices[n++] = k+1; indices[n++] = k+nx; indices[n++] = k+nx+1
    }
    if(!n)continue
    geom.setAttribute('position',pos)
    geom.setAttribute('normal',norm)
    geom.setIndex(new T.BufferAttribute(indices.subarray(0,n),1))
    geom.boundingBox = new T.Box3(new T.Vector3(xs[loX],low*.1,zs[loZ]),new T.Vector3(xs[hiX],high*.1,zs[hiZ]))
    geom.boundingSphere = geom.boundingBox.getBoundingSphere(new T.Sphere())
    const mesh = new T.Mesh(geom,mat)
    mesh.receiveShadow = true
    land.add(mesh)
  }
  if(patch)addPatch(land,mat,grade,normals)
  return land
}

// Build a shared fine grid once. Only the road corridors need all vertices.
// At each transition, a fan on the old diagonal connects the exact neighboring
// edge vertices, including where a tile boundary cuts across a road.
function addPatch(land:T.Group,mat:T.Material,grade:Grade,outerNormals:Float32Array) {
  const {nx,nz,step,west,north,values,coarse:s,fine}=grade.patch!
  const cols=(nx-1)/s,rows=(nz-1)/s
  const first=grade.xs.indexOf(west)+grade.xs.length*grade.zs.indexOf(north)
  const positions=new Float32Array(3*nx*nz)
  const normals=new Float32Array(3*nx*nz)
  for(let z=0;z<nz;z++)for(let x=0;x<nx;x++) {
    const i=z*nx+x
    positions[3*i]=west+x*step
    positions[3*i+1]=values[i]
    positions[3*i+2]=north+z*step
    if(!x||!z||x===nx-1||z===nz-1) {
      // The outermost coarse cells are unmodified in both meshes.
      if(x%s||z%s)continue
      const k=3*(first+x/s+z/s*grade.xs.length)
      normals[3*i]=outerNormals[k]
      normals[3*i+1]=outerNormals[k+1]
      normals[3*i+2]=outerNormals[k+2]
    } else {
      const dx=(values[i-1]-values[i+1])/(2*step)
      const dz=(values[i-nx]-values[i+nx])/(2*step)
      const inv=1/Math.sqrt(1+dx*dx+dz*dz)
      normals[3*i]=dx*inv
      normals[3*i+1]=inv
      normals[3*i+2]=dz*inv
    }
  }
  const pos=new T.BufferAttribute(positions,3),norm=new T.BufferAttribute(normals,3)
  const tile=20
  for(let z0=0;z0<rows;z0+=tile)for(let x0=0;x0<cols;x0+=tile) {
    const x1=Math.min(cols,x0+tile),z1=Math.min(rows,z0+tile)
    const ids:number[]=[]
    for(let z=z0;z<z1;z++)for(let x=x0;x<x1;x++) {
      const k=x+z*cols,i=(x+z*nx)*s
      if(fine[k]) {
        for(let b=0;b<s;b++)for(let a=0;a<s;a++) {
          const v=i+a+b*nx
          ids.push(v,v+nx,v+1,v+1,v+nx,v+nx+1)
        }
        continue
      }
      const left=x>0&&fine[k-1],right=x+1<cols&&fine[k+1]
      const top=z>0&&fine[k-cols],bottom=z+1<rows&&fine[k+cols]
      if(!left&&!top&&!right&&!bottom) {
        ids.push(i,i+s*nx,i+s,i+s,i+s*nx,i+s*nx+s)
        continue
      }
      const center=i+s/2*(nx+1)
      const edge=(start:number,stride:number,n:number)=>{
        for(let j=0;j<n;j++)ids.push(center,start+stride*j,start+stride*(j+1))
      }
      edge(i,left?nx:nx*s,left?s:1)
      edge(i+s*nx,bottom?1:s,bottom?s:1)
      edge(i+s*(nx+1),right?-nx:-nx*s,right?s:1)
      edge(i+s,top?-1:-s,top?s:1)
    }
    const bounds=new T.Box3()
    for(const i of ids) {
      bounds.min.y=Math.min(bounds.min.y,values[i])
      bounds.max.y=Math.max(bounds.max.y,values[i])
    }
    bounds.min.x=west+x0*16;bounds.max.x=west+x1*16
    bounds.min.z=north+z0*16;bounds.max.z=north+z1*16
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',pos)
    geometry.setAttribute('normal',norm)
    geometry.setIndex(new T.BufferAttribute(new Uint32Array(ids),1))
    geometry.boundingBox=bounds
    geometry.boundingSphere=bounds.getBoundingSphere(new T.Sphere())
    const mesh=new T.Mesh(geometry,mat)
    mesh.name='Capitol Hill · graded road terrain'
    mesh.receiveShadow=true
    land.add(mesh)
  }
}
