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
        if(y<.15)pos[id*3+1]+=.046*T.MathUtils.smoothstep(y,-.06,.054)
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
    textureCompress({encoder:sharp,targetFormat:'webp',resize:[768,768],quality:83}),
    meshopt({encoder:MeshoptEncoder,level:'medium'}))
  await io.write('../../public/game/people/'+name+'.glb',doc)
  console.log(name,stride.toFixed(3))
}
