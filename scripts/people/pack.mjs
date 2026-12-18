import {NodeIO,Logger} from '@gltf-transform/core'
import {ALL_EXTENSIONS} from '@gltf-transform/extensions'
import {dedup,prune,resample,meshopt,textureCompress} from '@gltf-transform/functions'
import {MeshoptDecoder,MeshoptEncoder} from 'meshoptimizer'
import sharp from 'sharp'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import * as T from 'three'
import {readFile} from 'node:fs/promises'
import {groundGaits} from '../../../src/game/gait.ts'

const styles = {
  Piper: {step:.965, swing:.97, lean:.042, width:.088},
  Rowan: {step:1, swing:.92, lean:.021, width:.083},
  Miles: {step:.97, swing:1.12, lean:.042, width:.108},
  June: {step:.94, swing:.74, lean:.024, width:.067},
  Reed: {step:.86, swing:.76, lean:.091, width:.116},
  Avery: {step:1.01, swing:1.13, lean:.054, width:.078},
  Nico: {step:.99, swing:.87, lean:.068, width:.092}
}

await Promise.all([MeshoptDecoder.ready,MeshoptEncoder.ready])
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder
})
const loader=new GLTFLoader()
loader.register(()=>({name:'mock',loadMaterial:async()=>new T.MeshStandardMaterial()}))

// Keep the face at twice the old linear resolution without a second material
// or sampler. Find the scalp's connected UV island (it overlaps the arm and
// hand bounding boxes). Never split a triangle across the two atlas regions.
async function skinAtlas(part) {
  const ids=part.getIndices().getArray()
  const pos=part.getAttribute('POSITION').getArray()
  const uv=part.getAttribute('TEXCOORD_0').getArray()
  const roots=Int32Array.from({length:pos.length/3},(_,i)=>i)
  function root(i){return roots[i]===i?i:roots[i]=root(roots[i])}
  let crown=ids[0]
  for(let i=0;i<ids.length;i+=3){
    const a=ids[i],b=ids[i+1],c=ids[i+2]
    roots[root(a)]=root(b)
    roots[root(b)]=root(c)
    for(const v of [a,b,c])if(pos[v*3+1]>pos[crown*3+1])crown=v
  }
  const box={left:1304,top:364,width:744,height:1392}
  const texture=part.getMaterial().getBaseColorTexture()
  const image=sharp(texture.getImage())
  const {width,height}=await image.metadata()
  if(width!==2048||height!==2048)throw Error('Unexpected MakeHuman skin dimensions')
  const face=await image.clone().extract(box).resize(544,1024,{fit:'fill'}).png().toBuffer()
  const body=await image.resize(480,480).png().toBuffer()
  const atlas=await sharp({create:{width:1024,height:1024,channels:3,background:'#392921'}})
    .composite([{input:face,top:0,left:0},{input:body,top:0,left:544}])
    .webp({quality:90}).toBuffer()
  texture.setImage(atlas).setMimeType('image/webp')
  for(const v of new Set(ids)){
    const u=uv[2*v],t=uv[2*v+1]
    if(root(v)===root(crown)){
      const x=(u*width-box.left)/box.width,y=(t*height-box.top)/box.height
      if(Math.min(x,y,1-x,1-y)<0)throw Error('Head outside skin crop')
      uv[2*v]=x*544/1024
      uv[2*v+1]=y
    }else{
      uv[2*v]=(544+u*480)/1024
      uv[2*v+1]=t*480/1024
    }
  }
}

// The player solves both gaits in loadDriver. Keep the source animation
// tracks and omit stride so the crowds recognise this as the fallback.
if(process.argv.includes('Driver')){
  const doc=await io.read('Driver.glb')
  const skin=doc.getRoot().listMeshes()[0].listPrimitives().find(p=>p.getMaterial().getName()==='Skin')
  await skinAtlas(skin)
  await doc.transform(prune(),dedup(),resample(),
    textureCompress({encoder:sharp,formats:/^image\/(png|jpeg)$/,targetFormat:'webp',resize:[1024,1024],quality:91}),
    meshopt({encoder:MeshoptEncoder,level:'medium'}))
  await io.write('../../public/game/driver.glb',doc)
}

for (const [name,style] of Object.entries(styles)) {
  if (process.argv[2]&&!process.argv.includes(name)) continue
  const bytes=await readFile(name+'.glb')
  const {scene,animations}=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')
  const stride=groundGaits(scene,animations,style)
  const doc=await io.readBinary(bytes)
  doc.setLogger(new Logger(Logger.Verbosity.ERROR))
  const root=doc.getRoot()
  root.listScenes()[0].setExtras({stride})
  // Tuck the socks inside long trousers. The exported meshes share their
  // position buffer, so only touch vertices referenced by each primitive.
  for(const part of root.listMeshes()[0].listPrimitives()){
    const material=part.getMaterial().getName()
    // Facial stubble and the close cut are now shaded on the animated skin.
    if(material==='Skin details'||material==='Beard'){
      root.listMeshes()[0].removePrimitive(part)
      continue
    }
    if(material==='Skin')await skinAtlas(part)
    const pos=part.getAttribute('POSITION').getArray()
    const indices=part.getIndices(), ids=indices.getArray()
    if(material==='Shoes'&&!['Piper','June'].includes(name)){
      const keep=[]
      for(let i=0;i<ids.length;i+=3){
        if(Math.min(pos[ids[i]*3+1],pos[ids[i+1]*3+1],pos[ids[i+2]*3+1])<.139)
          keep.push(ids[i],ids[i+1],ids[i+2])
      }
      indices.setArray(new ids.constructor(keep))
    }
    if(name==='Avery'&&material==='Outfit'){
      // Add overlap at the waistband for the lateral shift on each stride.
      const hip=root.listNodes().find(n=>n.getName()==='Hips').getTranslation()[1]
      for(const id of new Set(ids)){
        const y=pos[id*3+1]-hip
        if(y>=.15)continue
        const band=T.MathUtils.smoothstep(y,-.045,.025)
        pos[id*3+1]+=.046*band
        pos[id*3]+=.002*band*Math.sign(pos[id*3])
        pos[id*3+2]+=.027*band*T.MathUtils.smoothstep(pos[id*3+2],.012,.104)
      }
    }
  }
  // Store IK tracks in the file so asset streaming never has to solve them.
  const clip=animations.find(c=>c.name==='Walk')
  const walk=root.listAnimations().find(a=>a.getName()==='Walk')
  const buffer=root.listBuffers()[0]
  for (const c of walk.listChannels()) {
    const bone=c.getTargetNode().getName()
    const position=c.getTargetPath()==='translation'
    const track=clip.tracks.find(t=>t.name===bone+(position?'.position':'.quaternion'))
    const input=doc.createAccessor().setType('SCALAR').setArray(track.times).setBuffer(buffer)
    const output=doc.createAccessor().setType(position?'VEC3':'VEC4').setArray(track.values).setBuffer(buffer)
    c.getSampler().setInput(input).setOutput(output)
  }
  await doc.transform(prune(),dedup(),resample(),
    textureCompress({encoder:sharp,formats:/^image\/(png|jpeg)$/,targetFormat:'webp',resize:[768,768],quality:83}),
    meshopt({encoder:MeshoptEncoder,level:'medium'}))
  await io.write('../../public/game/people/'+name+'.glb',doc)
  console.log(name,stride.toFixed(3))
}
