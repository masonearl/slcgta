export function pixelRatio(mode:string,width:number,height:number,dpr:number){
  const area=Math.max(1,width*height)
  if(mode==='high')return Math.min(dpr,2)
  // A Retina or 4K desktop should not have to shade 8–16 million pixels
  // per frame to drive. Budget by rendered area, not by DPR alone.
  const cap=mode==='low'?1_050_000:2_150_000
  const ratio=mode==='low'?.86:width<760?1.17:1.32
  return Math.min(ratio,dpr,Math.sqrt(cap/area))
}

export function adaptiveResolution(){
  let elapsed=0,frames=0,healthy=0
  function sample(seconds:number,current:number,ceiling:number){
    if(seconds<=0||seconds>.22)return current
    frames++
    elapsed+=seconds
    if(elapsed<.8)return current
    const fps=frames/elapsed
    elapsed=frames=0
    healthy=fps>56?healthy+1:0
    if(fps<42)return Math.max(ceiling*.58,current*(fps<28?.8:.91))
    // Avoid resolution flicker and reallocations in marginal conditions.
    if(healthy>=7){
      healthy=0
      return Math.min(ceiling,current*1.075)
    }
    return current
  }
  return {sample}
}
