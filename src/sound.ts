// Synthesized engine harmonics, road noise, and dual-tone horn. No sampled audio.
export function audio() {
  let ctx:AudioContext, master:GainNode, engine:GainNode, wind:GainNode, horn:GainNode
  let siren:GainNode | undefined
  const pistons:OscillatorNode[]=[]
  let enabled=false
  function start() {
    ctx=new AudioContext()
    master=ctx.createGain()
    master.gain.value=0
    master.connect(ctx.destination)
    const gain=()=>{
      const node=ctx.createGain()
      node.gain.value=0
      node.connect(master)
      return node
    }
    engine=gain(); wind=gain(); horn=gain()
    const filter=ctx.createBiquadFilter()
    filter.type='lowpass'
    filter.frequency.value=370
    filter.connect(engine)
    for(const f of [345,429]){
      const h=ctx.createOscillator()
      h.frequency.value=f
      h.type='triangle'
      h.connect(horn)
      h.start()
    }
    for(const detune of [0,-12,9]){
      const osc=ctx.createOscillator()
      osc.type=detune===0?'triangle':'sawtooth'
      osc.detune.value=detune
      osc.connect(filter)
      osc.start()
      pistons.push(osc)
    }
    const noise=ctx.createBufferSource()
    const buf=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate)
    const data=buf.getChannelData(0)
    for(let i=0;i<data.length;i++) data[i]=Math.random()*2-1
    noise.buffer=buf
    noise.loop=true
    const low=ctx.createBiquadFilter()
    low.frequency.value=680
    noise.connect(low).connect(wind)
    noise.start()
  }
  function toggle(){
    if(!ctx) start()
    enabled=!enabled
    if(enabled) void ctx.resume()
    master.gain.setTargetAtTime(enabled?.54:0,ctx.currentTime,.02)
    return enabled
  }
  // One quiet, smoothly sweeping tone follows the nearest active cruiser.
  // Start the synth only if a pursuit comes within earshot.
  function patrol(distance:number, now:number) {
    if (!siren && distance < 155) {
      siren=ctx.createGain()
      siren.gain.value=0
      siren.connect(master)
      const tone=ctx.createOscillator(), sweep=ctx.createOscillator(), depth=ctx.createGain()
      tone.type='triangle'
      tone.frequency.value=835
      sweep.frequency.value=.279
      depth.gain.value=329
      sweep.connect(depth).connect(tone.frequency)
      tone.connect(siren)
      tone.start()
      sweep.start()
    }
    if (!siren) return
    const level=distance<155 ? .124*(1-distance/155)**2/(1+distance/42) : 0
    siren.gain.setTargetAtTime(level,now,level>0?.105:.036)
  }
  function update(mode:string,speed:number,drive:number,beep:boolean,paused:boolean,slide:boolean,electric=false,patrolDistance=Infinity) {
    if(!enabled) return
    const now=ctx.currentTime
    const car=mode==='drive'
    const rpm=electric?88+speed*6:32+speed*1.8+(speed%14)*4+Math.abs(drive)*16
    pistons.forEach((p,i)=>p.frequency.setTargetAtTime(rpm*(i+1)*.82,now,.105))
    engine.gain.setTargetAtTime(paused||!car?0:electric?.011*Math.min(1,speed*.4)+Math.abs(drive)*.012:.055+Math.abs(drive)*.065,now,.1)
    wind.gain.setTargetAtTime(paused?0:.018+speed*.002+(slide?.19:0),now,.09)
    horn.gain.setTargetAtTime(!paused&&beep&&car?.194:0,now,.016)
    patrol(paused?Infinity:Math.max(0,patrolDistance),now)
  }
  let lastImpact=-1
  function crash(strength:number) {
    if(!enabled||ctx.currentTime-lastImpact<.18)return
    lastImpact=ctx.currentTime
    const gain=ctx.createGain()
    gain.gain.setValueAtTime(Math.min(.82,strength*.04),lastImpact)
    gain.gain.exponentialRampToValueAtTime(.001,lastImpact+.4)
    gain.connect(master)
    const thump=ctx.createOscillator()
    thump.frequency.setValueAtTime(140,lastImpact)
    thump.frequency.exponentialRampToValueAtTime(31,lastImpact+.19)
    thump.connect(gain);thump.start();thump.stop(lastImpact+.4)
    const data=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.29),ctx.sampleRate)
    const samples=data.getChannelData(0)
    for(let i=0;i<samples.length;i++)samples[i]=(Math.random()*2-1)*.75
    const noise=ctx.createBufferSource();noise.buffer=data
    noise.connect(gain);noise.start()
  }
  function crowd(cheer:number) {
    if(!enabled)return
    wind.gain.setTargetAtTime(.075+.36*cheer+.012*Math.sin(ctx.currentTime*2.13),ctx.currentTime,.11)
  }
  function trafficHorn(distance:number) {
    if(!enabled)return
    const at=ctx.currentTime
    const gain=ctx.createGain()
    gain.connect(master)
    gain.gain.setValueAtTime(0,at)
    for(const t of [at,at+.25]){
      gain.gain.linearRampToValueAtTime(.145/(1+distance/14),t+.025)
      gain.gain.setValueAtTime(.135/(1+distance/14),t+.13)
      gain.gain.linearRampToValueAtTime(0,t+.18)
    }
    for(const hz of [411,516]){
      const note=ctx.createOscillator()
      note.type='triangle'
      note.frequency.value=hz
      note.connect(gain)
      note.start(at)
      note.stop(at+.46)
    }
  }
  return {toggle,update,crash,crowd,trafficHorn}
}
