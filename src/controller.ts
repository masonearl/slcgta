import type {Mode} from './game'

export function remapStick(x:number,y:number) {
  const length=Math.hypot(x,y)
  if(length<.16)return [0,0]
  const scale=Math.min(1,(length-.16)/.84)/length
  return [x*scale,y*scale]
}

export function controller(actions:Record<string,()=>void>,notice:(s:string)=>void){
  let index=-1,last:number[]=[],connected=false,dualSense=false
  let current:Gamepad|null=null
  const input={forward:0,right:0,lookX:0,lookY:0,up:0,sprint:false,brake:false,jump:false,horn:false}
  function poll(dt:number,mode:Mode){
    let pads:(Gamepad|null)[]=[]
    try {pads=Array.from(navigator.getGamepads?.()??[])} catch {return}
    const active=pads.find(p=>p?.connected&&p.mapping==='standard'&&p.buttons.some(b=>b.pressed))
    const pad=active||pads[index]||pads.find(p=>p?.connected&&p.mapping==='standard')
    if(!pad||!pad.connected||pad.mapping!=='standard'){
      if(connected)notice('Controller disconnected')
      index=-1;connected=false;current=null;last=[]
      Object.assign(input,{forward:0,right:0,lookX:0,lookY:0,up:0,sprint:false,brake:false,jump:false,horn:false})
      return
    }
    current=pad
    if(index!==pad.index){
      connected=true;index=pad.index;last=[]
      dualSense=/dualsense|playstation|054c|wireless controller/i.test(pad.id)
      notice((dualSense?'PlayStation':'Gamepad')+' connected')
    }
    const buttons=pad.buttons.map(b=>b.pressed?1:0)
    const pressed=(i:number)=>buttons[i]&&!last[i]
    const [lx,ly]=remapStick(pad.axes[0]??0,pad.axes[1]??0)
    const [rx,ry]=remapStick(pad.axes[2]??0,pad.axes[3]??0)
    const trigger=(i:number)=>pad.buttons[i]?.value??0
    const car=mode==='drive'
    input.forward=car?trigger(7)-trigger(6):-ly
    input.right=lx
    input.lookX=rx*dt*795;input.lookY=ry*dt*585
    input.up=trigger(7)-trigger(6)+buttons[5]-buttons[4]
    input.brake=!!(buttons[5]||buttons[2])
    input.jump=!!buttons[2];input.sprint=!!buttons[0];input.horn=!!buttons[10]
    const popup=document.querySelector<HTMLDialogElement>('dialog[open]')
    if(popup){
      const all=Array.from(popup.querySelectorAll<HTMLElement>('button:not(:disabled),select,a,summary')).filter(b=>b.offsetWidth)
      const i=all.indexOf(document.activeElement as HTMLElement)
      const delta=(pressed(12)||pressed(14))?-1:(pressed(13)||pressed(15))?1:0
      const focus=all[i]
      if(popup.id==='arenaHud'&&(pressed(15)||pressed(3)))actions.seat()
      else if(pressed(1)||pressed(9)||pressed(8))popup.dispatchEvent(new Event('cancel',{cancelable:true}))
      else if(delta&&all.length)all[(i+delta+all.length)%all.length].focus()
      else if(pressed(0)&&focus){
        if(focus instanceof HTMLSelectElement){
          focus.selectedIndex=(focus.selectedIndex+1)%focus.options.length
          focus.dispatchEvent(new Event('change'))
        }else focus.click()
      }
    }else{
      if(pressed(9))actions.menu()
      else if(pressed(8))actions.map()
      else if(pressed(3))actions.use()
      else if(pressed(11))actions.center()
      else if(pressed(12))actions.fly()
      else if(pressed(13))actions.reset()
      else if(pressed(14))actions.lights()
      else if(pressed(15))actions.action()
      if(pressed(10))actions.horn()
    }
    last=buttons
  }
  function rumble(speed:number){
    const motor=current?.vibrationActuator
    if(!motor?.playEffect)return
    try {void motor.playEffect('dual-rumble',{duration:180,strongMagnitude:Math.min(1,speed/16),weakMagnitude:.5}).catch(()=>{})}catch{}
  }
  return {poll,input,rumble,get connected(){return connected},get dualSense(){return dualSense}}
}
