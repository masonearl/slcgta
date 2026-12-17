import type {Panels} from './panels'

type Wall=ReturnType<Panels['wall']>
const ink=0x26282b,glass=0x274050,silver=0xaeb8b9

export function shop(f:Wall,l:number,r:number,name='',color=ink,bg='#282829',text='#f7eee0',awning=0){
  const w=r-l,u=(l+r)/2
  f.panel(l,r,-.45,4.48,.095,color)
  f.panel(l+.24,r-.24,.31,3.79,.12,glass,5)
  const n=Math.max(2,Math.round(w/1.67))
  for(let i=1;i<n;i++){
    const x=l+w*i/n
    f.panel(x-.056,x+.056,.26,3.85,.16,color)
  }
  f.panel(l,r,2.77,2.89,.17,color)
  f.panel(u-1.13,u+1.13,-.12,2.82,.181,color)
  for(const s of [-1,1]){
    const c=u+s*.545
    f.panel(c-.48,c+.48,.16,2.64,.19,0x122535,1)
    f.band(u+s*.125-.023,u+s*.125+.023,.93,1.68,.27,silver,.19)
  }
  if(awning)f.band(l-.07,r+.07,3.04,3.36,awning,color)
  if(name)f.sign(name,u,4.01,Math.min(w-.21,Math.max(3.6,name.length*.56)),.94,.23,bg,text)
}

export function windows(f:Wall,bottom:number,top:number,rows:number,cols:number,trim:number,paired=false){
  const pitch=f.length/cols,dy=(top-bottom)/rows
  for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
    const c=(i+.5)*pitch,r=pitch*(paired?.36:.278),y=bottom+j*dy
    f.panel(c-r-.1,c+r+.1,y+.2,y+dy-.42,.04,trim)
    f.panel(c-r,c+r,y+.32,y+dy-.53,.065,glass,1)
    f.panel(c-r,c+r,y+dy*.69,y+dy*.69+.09,.073,ink)
    if(paired)f.panel(c-.066,c+.066,y+.27,y+dy-.48,.09,trim)
    f.band(c-r-.14,c+r+.14,y+.11,y+.31,.18,trim)
  }
}
