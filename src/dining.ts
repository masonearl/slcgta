import type {createGame} from './game'
import type {Destination} from './directory'
import {insideTulie} from './city/tulie'
import {central} from './regions'

export function dining(game:ReturnType<typeof createGame>,points:Destination[],release:()=>void){
  const box=document.querySelector<HTMLDialogElement>('#dining')!
  const prompt=document.querySelector<HTMLButtonElement>('#shopPrompt')!
  const link=document.querySelector<HTMLAnchorElement>('#menuLink')!
  const menus=points.filter(p=>['Dining','Bars','Cafés'].includes(p.category))
  const shop=points.find(p=>p.name==='Tulie Bakery')
  let nearby:Destination|undefined,inside=false
  function open(place=nearby){
    if(!place||box.open)return
    release()
    document.getElementById('diningTitle')!.textContent=place.name
    document.getElementById('diningAddress')!.textContent=place.address??place.category
    document.getElementById('tulieList')!.hidden=place.name!=='Tulie Bakery'
    const official=place.menu||place.site
    link.textContent=place.menu?'View menu ↗':place.site?'Restaurant website ↗':'Search for menu ↗'
    link.href=official?.startsWith('https://')?official:'https://www.google.com/search?q='+encodeURIComponent(place.name+' '+(place.address??'')+' Utah menu')
    box.showModal()
  }
  function refresh(hasPad:boolean){
    const {position:p,mode}=game.state
    const inShop=central&&insideTulie(p.x,p.z)&&mode==='walk'
    let candidate:Destination|undefined
    if(mode==='walk'&&!game.state.interior){
      let best=19*19
      for(const venue of menus){
        const dist=(p.x-venue.x)**2+(p.z-venue.z)**2
        if(dist<best){best=dist;candidate=venue}
      }
      if(inShop)candidate=shop
    }
    if(candidate!==nearby){
      nearby=candidate
      prompt.hidden=!nearby
      if(nearby)prompt.textContent=(hasPad?'→':'E')+' · '+nearby.name+' · Menu'
    }
    if(inShop&&!inside&&shop)open(shop)
    inside=inShop
  }
  box.onclose=release
  prompt.onclick=()=>open()
  return {open,refresh,get active(){return box.open},get nearby(){return nearby}}
}
