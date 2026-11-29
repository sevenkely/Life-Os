import type {Entry} from './model'

export const zone = 'Indian/Antananarivo'
const dateFormat = new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'})
export const civil = (epoch:number) => dateFormat.format(epoch)
export const dateEpoch = (date:string) => Date.parse(date+'T00:00:00+03:00')
const dayMs=86400000

export function periodDates(date:string, period:'week'|'month', offset:number) {
  const utc = new Date(date+'T12:00:00Z')
  if(period==='week'){
    utc.setUTCDate(utc.getUTCDate()-(utc.getUTCDay()+6)%7+offset*7)
  }else{
    utc.setUTCDate(1)
    utc.setUTCMonth(utc.getUTCMonth()+offset)
  }
  const first=utc.getTime()
  const count=period==='week'?7:new Date(Date.UTC(utc.getUTCFullYear(),utc.getUTCMonth()+1,0)).getUTCDate()
  return Array.from({length:count},(_,i)=>civil(first+i*dayMs))
}

export function focusSegments(start:number,end:number, title:string,pillar:number):Entry[]{
  if(!Number.isFinite(start)||!Number.isFinite(end)||start<=0||end<=start)return []
  const result:Entry[]=[]
  let credited=0
  for(let t=start;t<end;){
    const date=civil(t)
    const stop=Math.min(end,dateEpoch(date)+dayMs)
    const total=Math.floor((stop-start)/1000)
    if(total>credited)result.push({
      id:crypto.randomUUID(),kind:'focus',title,body:'',pillar,date,
      time:new Intl.DateTimeFormat('fr-FR',{timeZone:zone,hour:'2-digit',minute:'2-digit'}).format(t),
      days:[],interval:total-credited,due:''
    })
    credited=total
    t=stop
  }
  return result
}
export function dailyMetrics(entries:Entry[],date:string) {
  const habits=entries.filter(e=>e.kind==='habit'&&e.date<=date)
  return {
    date,
    actions:entries.filter(e=>['task','routine'].includes(e.kind)&&e.days.includes(date)).length,
    habits:habits.filter(e=>e.days.includes(date)).length,
    seconds:entries.filter(e=>e.kind==='focus'&&e.date===date).reduce((sum,e)=>sum+e.interval,0)
  }
}
