import { writeFileSync, readFileSync } from 'node:fs';
import {buildHuman} from '../src/core/human';
import {DEFAULT_PARAMS} from '../src/core/params';
import {triangleCount} from '../src/core/mesh';
import {planExport,runExport} from '../src/export';
import {nodeLibrary} from './node-assets';
const lib=await nodeLibrary()
const cast=JSON.parse(readFileSync('../../../scripts/people/cast.json','utf8'))
if(process.argv.includes('Driver'))cast.push(JSON.parse(readFileSync('../../../public/game/driver.params.json','utf8')))
for(const p of cast){
  if(process.argv[2]&&!process.argv.includes(p.name))continue
  const ch=await buildHuman(lib,{...DEFAULT_PARAMS,faceBones:true,...p})
  const clips=['idle','walk','jump']
  if(p.name==='Driver')clips.push('run','drive_car')
  const plan=planExport(ch, {mode:'animated',format:'glb',clips,packaging:'embedded',clipMesh:false,rootMotion:false,loopSuffix:false,weaponFile:'held'})
  const {data}=await runExport(lib,ch,plan)
  writeFileSync('../'+p.name+'.glb',data)
  console.log(p.name, Math.round(ch.height*100),triangleCount(ch.mesh), ch.mesh.materials.map(m=>m.name).join(','))
}
