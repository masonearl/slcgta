import * as T from 'three'
import {Backpack,Book,BrickWall,Cable,CarFront,Coins,createElement,Image,Layers,Logs,Map,Mountain,Package,Pin,Ticket,X} from 'lucide'
import type {createGame} from '../game'
import {district} from '../regions'
import {balance,buy,refund,type Product,capacity,items,keys,leaveScrap,limits,restore,salvage,sites,storageKey,take,transfer,weight,
  type Container,type Item,type Stack} from './inventory'
import './cargo.css'

type Parcel=Stack & {x:number,y:number,z:number,id?:string}
// A mission may reserve a single temporary slot. It never changes the
// player's permanent stacks or prevents a transfer when the trunk is full.
export type CargoTask={
  name:string
  readonly slot:Container|null
  prompt():string
  action():void
}
const icons:Partial<Record<Item,typeof Package>>={pin:Pin,pass:Coins,ticket:Ticket,book:Book,map:Map,postcard:Image,patch:Mountain,brick:BrickWall,planks:Logs,wire:Cable,metal:Layers}
const maxScrap=20
const kg=(n:number)=>(n/10).toFixed(1)+' kg'
const distance=(d:number)=>d<1000?Math.round(d)+' m':(d/1000).toFixed(1)+' km'
const direction=(x:number,z:number)=>['N','NE','E','SE','S','SW','W','NW'][(Math.round(Math.atan2(x,-z)*4/Math.PI)+8)%8]
function element<K extends keyof HTMLElementTagNameMap>(tag:K,text='',style=''){
  const el=document.createElement(tag)
  if(text)el.textContent=text
  if(style)el.className=style
  return el
}

export function createCargo(game:ReturnType<typeof createGame>,ground:(x:number,z:number)=>number,say:(msg:string)=>void){
  const {state}=game
  const group=new T.Group()
  group.name='Souvenirs and building salvage'
  let stored=true,raw=null
  try{raw=localStorage.getItem(storageKey)}catch{stored=false}
  const inventory=restore(raw)
  const pickups:Parcel[]=[]
  let task:CargoTask|undefined,pad=false
  function setPad(connected:boolean){pad=connected}
  function assign(next?:CargoTask){
    task=next
    if(dialog.open&&!dialog.classList.contains('retail'))render()
  }
  const accessible=()=>group.visible&&(state.mode==='drive'||state.nearCar)
  const foot=()=>group.visible&&state.mode==='walk'
  const point=new T.Vector3(),velocity=new T.Vector3()
  function parcel(x:number,z:number,item:Item,count:number,id?:string){
    // Resolve against the actual city mesh, including doors and trees.
    point.set(x,ground(x,z),z)
    game.pushOut(point,velocity,.50)
    if(!Number.isFinite(point.x+point.z))return
    pickups.push({item,count,id,x:point.x,z:point.z,y:ground(point.x,point.z)})
  }
  const local=sites.filter(s=>s.area===district.key)
  for(const s of local)if(!inventory.found.includes(s.id))parcel(s.x,s.z,s.item,1,s.id)

  function save(){
    try{localStorage.setItem(storageKey,JSON.stringify(inventory));stored=true}
    catch{stored=false}
  }

  // Keep impacts bounded even during a slide along a continuous facade.
  let cooldown=0
  function scrap(x:number,z:number,item:Item,count:number){
    const same=pickups.find(p=>p.item===item&&Math.hypot(p.x-x,p.z-z)<3&&p.count+count<=12)
    if(same){same.count+=count;return}
    const loose=pickups.filter(p=>!p.id)
    if(loose.length>=maxScrap)pickups.splice(pickups.indexOf(loose[0]),1)
    parcel(x,z,item,count)
  }
  function drop(x:number,z:number,strength:number){
    if(!group.visible||!Number.isFinite(x+z+strength)||strength<=0||cooldown>0)return
    cooldown=.85
    const {carPosition:car}=state
    const angle=Math.atan2(car.z-z,car.x-x)
    const item=salvage[Math.abs(Math.floor(x*13+z*29))%salvage.length]
    // Keep debris on the street side of the contact and off the bumper.
    scrap(x+Math.cos(angle)-1.7*Math.sin(angle),z+Math.sin(angle)+1.7*Math.cos(angle),item,Math.min(5,1+Math.floor(strength/10)))
  }

  const dialog=element('dialog')
  dialog.id='inventory'
  dialog.setAttribute('aria-labelledby','inventoryTitle')
  const heading=element('div','','panel-title'),title=element('h2','Inventory')
  title.id='inventoryTitle'
  const dismiss=element('button')
  dismiss.setAttribute('aria-label','Close inventory')
  dismiss.append(createElement(X))
  dismiss.onclick=close
  heading.append(title,dismiss)
  const contents=element('div','','cargo-content')
  const status=element('p','','cargo-status')
  status.setAttribute('role','status')
  dialog.append(heading,contents,status)
  dialog.oncancel=e=>{e.preventDefault();close()}
  dialog.onclose=()=>{if(!document.querySelector('dialog[open]'))document.querySelector<HTMLElement>('#world')?.focus({preventScroll:true})}
  document.body.append(dialog)

  const settings=document.querySelector<HTMLDialogElement>('#settings')!
  const menu=element('button')
  menu.id='openInventory'
  menu.setAttribute('aria-haspopup','dialog')
  menu.setAttribute('aria-keyshortcuts','I')
  menu.append(createElement(Backpack),'Inventory',element('kbd','I'))
  menu.onclick=()=>{settings.close();toggle()}
  const row=element('div','','row cargo-actions')
  row.append(menu)
  settings.querySelector('.journeys')!.after(row)

  const prompt=element('button')
  prompt.id='cargoPrompt'
  prompt.hidden=true
  const key=element('kbd','X'),label=element('span'),hint=element('small')
  prompt.append(key,label,hint)
  prompt.onclick=()=>{if(!action())toggle()}
  document.querySelector('#hud')!.append(prompt)

  function close(){if(dialog.open)dialog.close()}
  function shop(name:string,goods:Product[],leave:()=>void){
    if(dialog.open)return
    document.dispatchEvent(new Event('cargoopen'))
    dialog.classList.add('retail')
    title.textContent=name
    function show(note='',focus?:Product){
      const header=element('div','','cargo-header')
      header.append(element('h3','Game cash  $'+balance(inventory)),element('small','Bag '+kg(weight(inventory,'bag'))+' / 12 kg'))
      contents.replaceChildren(header)
      for(const item of goods){
        const {price,name:label,weight:unit,tint}=items[item]
        const row=element('div','','cargo-item'),text=element('span'),count=inventory.bag[item]??0
        const icon=createElement(Package)
        icon.style.color='#'+tint.toString(16)
        text.append(element('b',label),element('small',kg(unit)+' · '+count+' in bag'))
        row.append(icon,text)
        const fits=capacity(inventory,'bag',item)>0,afford=balance(inventory)>=price
        const add=element('button',!fits?'Bag full':!afford?'Need $'+(price-balance(inventory)):'Buy $'+price)
        add.disabled=!fits||!afford
        add.dataset.product=item
        add.setAttribute('aria-label','Buy '+label+' for $'+price)
        add.onclick=()=>{
          if(!buy(inventory,item))return
          save()
          show(label+' added to your backpack',item)
        }
        row.append(add)
        if(count){
          const back=element('button','Return')
          back.setAttribute('aria-label','Return '+label+' for $'+price)
          back.onclick=()=>{
            if(!refund(inventory,item))return
            save()
            show(label+' returned · +$'+price,item)
          }
          row.append(back)
        }
        contents.append(row)
      }
      const actions=element('div','','row')
      const browse=element('button','Keep browsing'),exit=element('button','Exit store')
      browse.onclick=close
      exit.onclick=()=>{close();leave()}
      actions.append(browse,exit)
      contents.append(actions)
      status.textContent=(!stored?'Session only · ':'')+(note||'Prices and products are fictional. Purchases go in your backpack.')
      if(focus)(contents.querySelector<HTMLButtonElement>('[data-product="'+focus+'"]:enabled')??browse).focus()
    }
    show()
    dialog.showModal()
  }
  function toggle(){
    if(dialog.open){close();return}
    document.dispatchEvent(new Event('cargoopen'))
    dialog.classList.remove('retail')
    title.textContent='Inventory'
    render()
    dialog.showModal()
  }
  function render(note=''){
    const near=accessible()
    const prior=contents.querySelector('details')?.open
    const previousScroll=contents.scrollTop
    const focused=(document.activeElement as HTMLElement)?.dataset?.action
    const columns=element('div','','cargo-columns')
    contents.replaceChildren(columns)
    for(const side of ['bag','trunk'] as const){
      const bag=side==='bag',to=bag?'trunk':'bag'
      const total=weight(inventory,side)
      const panel=element('section'),header=element('div','','cargo-header')
      const meter=element('div','','cargo-meter'),bar=element('div')
      bar.style.width=total/limits[side]*100+'%'
      meter.append(bar)
      header.append(createElement(bag?Backpack:CarFront),element('h3',bag?'Backpack':'Trunk'),element('small',(total/10).toFixed(1)+' / '+limits[side]/10+' kg'))
      panel.append(header,meter)
      if(task?.slot===side){
        const row=element('div','','cargo-item cargo-task')
        const text=element('span')
        text.append(element('b',task.name),element('small','Mission item · Reserved'))
        row.append(createElement(Package),text)
        const action=task.prompt()
        if(action){
          const button=element('button',bag?'Store':'Deliver')
          button.setAttribute('aria-label',action)
          button.onclick=()=>{close();task?.action()}
          row.append(button)
        }
        panel.append(row)
      }else if(!total)panel.append(element('p',bag?'Walk to a gold diamond to collect an item.':'Store items here to make room in your backpack.','cargo-empty'))
      for(const item of keys){
        const count=inventory[side][item]??0
        if(!count)continue
        const {name,tint,weight:unit}=items[item],row=element('div','','cargo-item')
        const text=element('span'),icon=createElement(icons[item]??Package)
        icon.style.color='#'+tint.toString(16)
        text.append(element('b',name),element('small','×'+count+' · '+kg(unit*count)))
        row.append(icon,text)
        if(near){
          const room=capacity(inventory,to,item)
          for(const all of [false,true]){
            if(all&&(count===1||room<2))continue
            const verb=bag?'Store':'Take'
            const n=all?Math.min(room,count):1
            const button=element('button',all?(room>=count?'All':'×'+n):verb)
            button.disabled=!room
            button.dataset.action=side+'-'+item+(all?'-all':'')
            button.setAttribute('aria-label',verb+' '+n+' '+name)
            button.onclick=()=>{
              if(!accessible())return
              const moved=transfer(inventory,side,item,all)
              save()
              render((bag?'Stored ':'Retrieved ')+name+' ×'+moved)
            }
            row.append(button)
          }
        }
        if(bag&&salvage.includes(item)&&foot()&&!state.interior){
          const button=element('button','Drop')
          button.dataset.action='drop-'+item
          button.setAttribute('aria-label','Drop 1 '+name)
          button.title='Leave one here until you leave the area'
          button.onclick=()=>{
            if(!foot()||!leaveScrap(inventory,item))return
            const p=state.position
            scrap(p.x+Math.sin(state.yaw),p.z-Math.cos(state.yaw),item,1)
            save()
            render('Dropped '+name+' nearby for this visit')
          }
          row.append(button)
        }
        panel.append(row)
      }
      columns.append(panel)
    }
    const details=element('details')
    details.open=!!prior
    const summary=element('summary','City souvenirs · '+inventory.found.length+' / '+sites.length)
    const list=element('ul')
    const p=state.position
    const nearest=(s:typeof sites[number])=>Math.hypot(s.x-p.x,s.z-p.z)
    for(const s of [...local].sort((a,b)=>nearest(a)-nearest(b))){
      const found=inventory.found.includes(s.id)
      const row=element('li',s.name)
      row.append(element('small',found?'✓ Collected':distance(nearest(s))+' '+direction(s.x-p.x,s.z-p.z)))
      list.append(row)
    }
    details.append(summary,list)
    contents.append(details)
    contents.scrollTop=previousScroll
    status.textContent=(!stored?'Session only · ':'')+(note||(near?'Transfer items beside your car or while driving.':'Return to your car to transfer items.'))
    if(dialog.open){
      const next=Array.from(contents.querySelectorAll<HTMLButtonElement>('button:enabled'))
      ;(next.find(b=>b.dataset.action===focused)??next[0]??dismiss).focus({preventScroll:true})
    }
  }

  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const gold=new T.MeshBasicMaterial({color:0xffd54d,toneMapped:false})
  const size=local.length+maxScrap+1
  function batch(geometry:T.BufferGeometry,material:T.Material,limit=size){
    const mesh=new T.InstancedMesh(geometry,material,limit)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled=false
    mesh.count=0
    group.add(mesh)
    return mesh
  }
  const blocks=batch(new T.BoxGeometry(),new T.MeshLambertMaterial(),size*6)
  const diamonds=batch(new T.OctahedronGeometry(),gold)
  const rings=batch(new T.RingGeometry(.34,.37,32).rotateX(-Math.PI/2),gold)
  const batches=[blocks,diamonds,rings],pose=new T.Object3D(),color=new T.Color()
  let elapsed=0
  function instance(mesh:T.InstancedMesh,x:number,y:number,z:number,w:number,h:number,d:number,yaw:number,tint?:number){
    pose.position.set(x,y,z)
    pose.scale.set(w,h,d)
    pose.rotation.y=yaw
    pose.updateMatrix()
    if(tint!==undefined)mesh.setColorAt(mesh.count,color.setHex(tint))
    mesh.setMatrixAt(mesh.count++,pose.matrix)
  }
  function marker(p:Parcel){
    const {x,y,z,id}=p
    const t=reduced?0:elapsed
    const tint=items[p.item].tint
    if(id){
      // A small two-tone tin, brass latch and wrapped paper sleeve.
      instance(blocks,x,y+.13,z,.39,.17,.29,0,0x29313c)
      instance(blocks,x,y+.223,z,.405,.055,.305,0,tint)
      instance(blocks,x,y+.15,z,.09,.212,.312,0,0xf6e3af)
      instance(blocks,x,y+.18,z+.16,.06,.05,.018,0xb8803d)
    }else{
      for(let i=0;i<3;i++)instance(blocks,x,y+.095+i*.083,z,.46-i*.06,.082,.24,(i-1)*.48,tint)
      instance(blocks,x,y+.175,z,.075,.26,.415,0,0x424851)
    }
    instance(rings,x,y+.088,z,1,1,1,0)
    instance(diamonds,x,y+.86+Math.sin(t*2)*.055,z,.115,.184,.115,t*1.7)
  }
  function nearest(){
    let d=Infinity,item:Parcel|undefined
    const a=state.position
    for(const p of pickups){
      const r=(a.x-p.x)**2+(a.z-p.z)**2+(a.y-p.y)**2
      if(r<d){d=r;item=p}
    }
    return {item,d:Math.sqrt(d)}
  }
  function action(){
    if(dialog.open||!group.visible)return false
    if(task?.prompt()){task.action();update(0);return true}
    if(!foot())return false
    const {item,d}=nearest()
    if(item&&d<2.5){
      const n=take(inventory,item)
      if(!n){
        toggle()
        status.textContent=accessible()?'Backpack full · Move items to the trunk or drop scrap.':'Backpack full · Drop scrap or return to your car.'
        return true
      }
      if(!item.count)pickups.splice(pickups.indexOf(item),1)
      save()
      say(items[item.item].name+' ×'+n+(stored?' · Backpack':' · Session only'))
      update(0)
      return true
    }
    if(accessible()){toggle();return true}
    return false
  }
  function update(dt:number){
    cooldown=Math.max(0,cooldown-dt)
    elapsed+=dt
    for(const mesh of batches)mesh.count=0
    if(group.visible&&state.mode!=='drone')for(const p of pickups){
      const d=(state.position.x-p.x)**2+(state.position.z-p.z)**2
      if(d<70**2&&(foot()||d>12**2))marker(p)
    }
    for(const mesh of batches){
      mesh.visible=mesh.count>0
      if(!mesh.visible)continue
      mesh.instanceMatrix.needsUpdate=true
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
    }
    const job=group.visible?task?.prompt():''
    if(!foot()&&!job){
      if(!prompt.hidden)prompt.hidden=true
      return
    }
    const {item,d}=nearest()
    const ready=item&&d<2.5,car=accessible()
    const text=job||(ready?'Pick up '+items[item.item].name+(item.count>1?' ×'+item.count:''):car?'Open trunk':'Inventory')
    const clue=item&&!task&&!ready&&d<55?'◆ '+distance(d)+' '+direction(item.x-state.position.x,item.z-state.position.z):''
    const code=job||ready||car?(pad?'→':'X'):(pad?'Menu':'I')
    if(!!job!==prompt.classList.contains('cargo-task'))prompt.classList.toggle('cargo-task',!!job)
    if(prompt.hidden)prompt.hidden=false
    if(key.textContent!==code)key.textContent=code
    if(label.textContent!==text)label.textContent=text
    if(hint.textContent!==clue)hint.textContent=clue
  }
  return {group,ground,shop,area:district.key,assign,setPad,update,action,drop,toggle,close,get opened(){return dialog.open}}
}
