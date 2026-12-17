import {Vector3} from 'three'
import type {Destination} from './directory'
import type {createGame,World} from './game'

// The map source contains building centroids and indoor businesses. Keep
// those roof anchors for labels, but route to a clear point outside the wall.
export function approach(place:Destination, game:ReturnType<typeof createGame>, world:World) {
  const doors:Record<string,[number,number]>={
    'Utah State Capitol Building':[0,33],
    'Delta Center':[-1026,956],
    'City Creek Center':[-21,1038],
    'Eccles Theater':[-228,1223],
  }
  const [x,z]=Object.hasOwn(doors,place.name)?doors[place.name]:[place.x,place.z]
  const point=new Vector3(),velocity=new Vector3()
  function clear(x:number,z:number) {
    point.set(x,world.heightAt(x,z),z)
    for(const radius of [.68,.303]){
      game.pushOut(point,velocity,radius)
      if(Math.abs(point.x-x)+Math.abs(point.z-z)>.0001)return false
    }
    return true
  }
  if(clear(x,z))return {...place,x,z}
  const start=game.state.position
  let best=Infinity,goal=place
  const angle=Math.atan2(start.z-z,start.x-x)
  for(let radius=1;radius<165&&radius<best;radius+=radius<10?1:2){
    for(let ray=0;ray<32;ray++){
      const a=angle+ray*Math.PI/16
      const xx=x+radius*Math.cos(a),zz=z+radius*Math.sin(a)
      if(!clear(xx,zz))continue
      const score=radius*(1.25-.25*Math.cos(a-angle))
      if(score<best){best=score;goal={...place,x:xx,z:zz}}
    }
  }
  return goal
}
