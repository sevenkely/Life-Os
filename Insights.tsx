import React,{useEffect,useState} from 'react'
import {BarChart,Bar,XAxis,YAxis,Tooltip,ResponsiveContainer,CartesianGrid} from 'recharts'
import type {Entry,State} from './model'
import {dailyMetrics, dateEpoch, focusSegments, periodDates,zone} from './metrics'
import './insights.css'
import {askCoach} from './cloud'

type Props={page:string,state:State,update:(fn:(s:State)=>State)=>void,day:string}
const pillars=['Relation avec Dieu','Trading et finances','Santé physique et mentale','Développement intellectuel et professionnel','Relations humaines']
const shortDate=(d:string)=>new Intl.DateTimeFormat('fr-FR',{timeZone:zone,day:'numeric',month:'short',year:'numeric'}).format(dateEpoch(d))
function duration(s:number){return s<60?s+' s':s<3600?Math.floor(s/60)+' min':Math.floor(s/3600)+' h '+String(Math.floor(s%3600/60)).padStart(2,'0')}

function Focus({state,update}:Props){
  const [now,setNow]=useState(Date.now)
  const [name,setName]=useState(()=>sessionStorage.getItem('life-os.focus.title')||'')
  const [pillar,setPillar]=useState(()=>Number(sessionStorage.getItem('life-os.focus.pillar')??3))
  useEffect(()=>{sessionStorage.setItem('life-os.focus.title',name);sessionStorage.setItem('life-os.focus.pillar',String(pillar))},[name,pillar])
  useEffect(()=>{
    if(!state.start)return
    const timer=setInterval(()=>setNow(Date.now()),250)
    return ()=>clearInterval(timer)
  },[state.start])
  const elapsed=state.start?Math.max(0,Math.floor((now-state.start)/1000)):0
  const clock=[Math.floor(elapsed/3600),Math.floor(elapsed/60)%60,elapsed%60].map(x=>String(x).padStart(2,'0')).join(':')
  function finish(){
    const start=state.start,end=Date.now()
    const entries=focusSegments(start,end,name.trim()||'Session de concentration',pillar)
    update(s=>s.start===start?{...s,start:0,entries:[...s.entries,...entries]}:s)
    setName('')
  }
  const sessions=state.entries.filter(e=>e.kind==='focus').sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time))
  return <div className="insights"><section className="panel timer-panel"><span className="ins-kicker">Chronomètre</span><div className="clock" role="timer">{clock}</div><p>{state.start?'Session en cours':'Prêt à te concentrer ?'}</p>
  <div className="ins-fields"><label>Activité<input value={name} maxLength={160} placeholder="Ex. Réviser les zones de valeur" onChange={e=>setName(e.target.value)}/></label><label>Pilier<select value={pillar} onChange={e=>setPillar(Number(e.target.value))}>{pillars.map((p,i)=><option key={p} value={i}>{p}</option>)}</select></label></div>
  {state.start?<button className="btn primary" disabled={elapsed<1} onClick={finish}>Terminer et enregistrer</button>:<button className="btn primary" onClick={()=>{const start=Date.now();setNow(start);update(s=>({...s,start:s.start||start}))}}>Démarrer la session</button>}</section>
  <section className="panel"><h2>Historique de concentration</h2>{sessions.length?sessions.map(e=><div key={e.id} className="ins-row"><span><strong>{e.title}</strong><small>{shortDate(e.date)} · {e.time} · {pillars[e.pillar]}</small></span><b>{duration(e.interval)}</b></div>):<p>Ta première session apparaîtra ici à la fin du chronomètre.</p>}</section></div>
}

function Report({state,update,day}:Props){
  const [period,setPeriod]=useState<'week'|'month'>('week'),[offset,setOffset]=useState(0)
  const dates=periodDates(day,period,offset)
  const records=dates.map(d=>dailyMetrics(state.entries,d))
  const total=records.reduce((v,r)=>({seconds:v.seconds+r.seconds,actions:v.actions+r.actions,habits:v.habits+r.habits}),{seconds:0,actions:0,habits:0})
  const key=period==='week'?'Bilan hebdomadaire':'Bilan mensuel'
  const saved=state.entries.find(e=>e.kind==='review'&&e.date===dates[0]&&e.title===key)
  const [draft,setDraft]=useState(''),[message,setMessage]=useState('')
  useEffect(()=>{setDraft(saved?.body||'');setMessage('')},[saved?.id,dates[0],period])
  function save(){
    const review:Entry={id:saved?.id||crypto.randomUUID(),kind:'review',title:key,body:draft.trim(),pillar:3,date:dates[0],time:'',days:[],interval:0,due:''}
    update(s=>({...s,entries:[...s.entries.filter(e=>e.id!==review.id),review]}))
    setMessage('Bilan enregistré.')
  }
  return <div className="insights"><section className="panel"><div className="ins-controls"><label>Période <select value={period} onChange={e=>{setOffset(0);setPeriod(e.target.value as typeof period)}}><option value="week">Semaine</option><option value="month">Mois</option></select></label><div><button className="btn" aria-label="Période précédente" onClick={()=>setOffset(offset-1)}>‹</button> <button className="btn" aria-label="Période suivante" onClick={()=>setOffset(offset+1)}>›</button></div></div>
  <h2>{shortDate(dates[0])} – {shortDate(dates[dates.length-1])}</h2><div className="ins-totals">{[[duration(total.seconds),'Concentration'],[total.actions,'Actions terminées'],[total.habits,'Habitudes cochées']].map(([n,label])=><div key={label}><b>{n}</b><small>{label}</small></div>)}</div><h3>Temps de concentration</h3><div style={{height:210,minWidth:0}}><ResponsiveContainer width="100%" height="100%"><BarChart data={records.map(r=>({jour:r.date.slice(-2),minutes:Number((r.seconds/60).toFixed(2))}))}><CartesianGrid vertical={false} strokeDasharray="4 4" opacity={0.25}/><XAxis dataKey="jour" tickLine={false}/><YAxis unit=" min" width={64} allowDecimals={false}/><Tooltip/><Bar dataKey="minutes" name="Minutes" fill="#53bda2" radius={[4,4,0,0]}/></BarChart></ResponsiveContainer></div></section>
  <section className="panel"><h2>{key}</h2><label>Qu’as-tu appris et quelle action veux-tu garder ?<textarea value={draft} onChange={e=>{setDraft(e.target.value);setMessage('')}} rows={4}/></label><button className="btn primary" disabled={!draft.trim()} onClick={save}>Enregistrer le bilan</button> <small role="status">{message}</small></section></div>
}

function Coach(){
 const [question,setQuestion]=useState(''),[answer,setAnswer]=useState(''),[busy,setBusy]=useState(false)
 async function ask(){
   if(busy||!question.trim())return
   setBusy(true);setAnswer('')
   try{setAnswer(await askCoach(question.trim()))}
   catch(error){setAnswer(error instanceof Error?error.message:'Le coach est indisponible.')}
   finally{setBusy(false)}
 }
 return <div className="insights"><section className="panel"><h2>Coach IA</h2><p>Pose une question pour avancer. Ta question est transmise à Gemini uniquement lorsque tu demandes une réponse.</p><label>Ta question<textarea rows={4} maxLength={2000} placeholder="Je réfléchis trop avant ma revue de trading. Par quoi commencer ?" value={question} onChange={e=>setQuestion(e.target.value)}/></label><button className="btn primary" disabled={busy||!question.trim()} onClick={ask}>{busy?'Réponse en cours…':'Interroger le coach'}</button><p className="coach-answer" role="status">{answer}</p></section></div>
}
export default function Insights(props:Props){return props.page==='focus'?<Focus {...props}/>:props.page==='stats'?<Report {...props}/>:<Coach/>}
