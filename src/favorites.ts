import type {Destination} from './directory'
const publicTypes=new Set(['Dining','Cafés','Bars','Shops','Parks','Landmarks'])
export const canSave=(p:Destination)=>publicTypes.has(p.category)
export const venueKey=(p:Destination)=>p.name+'|'+p.x+'|'+p.z
const norm=(s:string)=>s.normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g,'')

// Read only the title column from Takeout CSV. Never persist notes, addresses,
// links or coordinates. Quotes can contain escaped quotes or line breaks.
function titles(csv:string){
  const result:string[]=[]
  let quoted=false,col=0,title=-1,header=true,field=''
  for(let i=0;i<=csv.length;i++){
    const c=csv[i]??'\n'
    if(c==='"'){
      if(quoted&&csv[i+1]==='"'){field+='"';i++}
      else quoted=!quoted
    }else if(!quoted&&(c===','||c==='\n')){
      if(header&&/^(title|name|place)$/i.test(field.trim()))title=col
      if(!header&&col===title)result.push(field)
      col++;field=''
      if(c==='\n'){header=false;col=0}
    }else field+=c
  }
  return result
}
export function matchSaved(text:string,venues:Destination[]){
  const clean=text.trim()
  const names:unknown[] = clean.startsWith('{')
    ? JSON.parse(clean).features.map((f:{properties?:{Title?:string,location?:{name?:string}}})=>
      f?.properties?.location?.name??f?.properties?.Title) : titles(clean)
  const eligible=new Map<string,Destination|null>()
  for(const p of venues){
    if(!canSave(p))continue
    const key=norm(p.name)
    eligible.set(key,eligible.has(key)?null:p)
  }
  const found=new Set<Destination>()
  for(const name of names){
    if(typeof name!=='string'||/^(home|house|work|office|my home|my house|private|\d+\s)/i.test(name.trim()))continue
    const venue=eligible.get(norm(name))
    if(venue)found.add(venue)
  }
  return [...found]
}

const storage='slcgta.venues.v1'
export function privateList(){
  const ids=new Set<string>()
  try{
    const list=JSON.parse(localStorage.getItem(storage)??'[]')
    if(Array.isArray(list))for(const item of list)if(typeof item==='string')ids.add(item)
  }catch{}
  function persist(){
    try{localStorage.setItem(storage,JSON.stringify([...ids]));return true}catch{return false}
  }
  const has=(p:Destination)=>ids.has(venueKey(p))
  return {has,toggle(p:Destination){
    if(!canSave(p))return
    if(has(p))ids.delete(venueKey(p));else ids.add(venueKey(p))
    return persist()
  },add(rows:Destination[]){
    for(const row of rows)if(canSave(row))ids.add(venueKey(row))
    return persist()
  }}
}
