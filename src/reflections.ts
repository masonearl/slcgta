import * as T from 'three'
import type {createGame} from './game'

// Capture the actual buildings, trees, horizon and road surrounding the coupe.
// Restrict the extra six passes to infrequent position / lighting changes.
export function carReflections(renderer:T.WebGLRenderer,scene:T.Scene,game:ReturnType<typeof createGame>){
  const target=new T.WebGLCubeRenderTarget(128,{type:T.HalfFloatType})
  const eye=new T.CubeCamera(.34,48500,target)
  const car=game.carRoot
  const previous=new T.Vector3(Infinity,0,0)
  let last=-Infinity,active=false
  const materials=new Set<T.MeshStandardMaterial>([game.carPaint])
  car.traverse(o=>{
    if(o instanceof T.Mesh&&o.material.name==='Window')materials.add(o.material)
  })
  function update(now:number,quality:string){
    // The six offscreen passes of a local capture are opt-in. Adaptive
    // and Performance share the sky probe baked when the scene loads.
    const available=quality==='high'&&game.state.mode!=='drone'
    if(!available) {
      if(active)for(const m of materials){m.envMap=null;m.needsUpdate=true}
      active=false
      return
    }
    const delta=previous.distanceToSquared(car.position)
    if(active&&(now-last<1050||delta<(quality==='high'?28:60)**2))return
    last=now
    previous.copy(car.position)
    eye.position.copy(car.position)
    eye.position.y+=1.28
    const auto=renderer.shadowMap.autoUpdate
    const dirty=renderer.shadowMap.needsUpdate
    // The capture must not include the car itself, or change the shadow map
    // while the car is hidden.
    renderer.shadowMap.autoUpdate=renderer.shadowMap.needsUpdate=false
    car.visible=false
    try {eye.update(renderer,scene)}
    finally {
      car.visible=true
      renderer.shadowMap.autoUpdate=auto
      renderer.shadowMap.needsUpdate=dirty
    }
    for(const m of materials){
      m.envMap=target.texture
      m.envMapIntensity=m===game.carPaint?1.1:1.45
      if(!active)m.needsUpdate=true
    }
    active=true
  }
  return {update,invalidate(){last=-Infinity;previous.x=Infinity}}
}
