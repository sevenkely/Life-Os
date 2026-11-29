import React, { useEffect, useRef, useState } from 'react';
import { nextReview, today, type State, type Entry } from './model';
import {isDone,toggleDone,toAction,onSchedule} from './moduleActions';
import './modules.css';

export const pillars = ['Relation avec Dieu', 'Trading et finances', 'Santé physique et mentale', 'Développement intellectuel et professionnel', 'Relations humaines'];
const shades = ['#ac91ec', '#e9ae61', '#79bda4', '#84a9e7', '#e799ac'];
const titles: Record<string, string> = {task:'Activité',routine:'Routine',habit:'Habitude',journal:'Note de journal',card:'Carte mémoire',goal:'Objectif',thought:'Pensée'};
const prompts: Record<string,string> = {task:'Quelle action veux-tu réserver à cette journée ?',routine:'Quelle activité veux-tu retrouver chaque jour ?',habit:'Quel geste veux-tu répéter ?',journal:'Qu’est-ce qui t’a marqué aujourd’hui ?',card:'À quelle question veux-tu savoir répondre ?',goal:'Quel résultat concret vises-tu ?',thought:'Quelle pensée tourne en boucle ?'};
const emptyText: Record<string,string> = {planning:'Ton planning est libre pour cette journée.',habit:'Choisis un premier geste à suivre au quotidien.',journal:'Garde une trace d’une gratitude, d’une prière ou d’une leçon.',card:'Crée ta première carte sur un sujet que tu veux retenir.',goal:'Définis un résultat qui compte pour toi.',thought:'Écris une pensée pour en dégager une première action.'};
type Props = {page:string,state:State,update:(fn:(s:State)=>State)=>void,day:string};
function blank(kind:string, day:string):Entry {
  return {id:crypto.randomUUID(),kind,title:'',body:'',pillar:0,date:day,time:'',days:[],interval:0,due:kind==='card'?day:''};
}
function dateLabel(day:string){return new Date(day+'T12:00:00').toLocaleDateString('fr-FR',{day:'numeric',month:'short',year:'numeric'});}
export default function Modules(props:Props){
  return <ModuleView key={props.page+'-'+props.day} {...props}/>;
}
function ModuleView({page,state,update,day}:Props){
  const kind = page==='planning'?'task':page;
  const [form,setForm] = useState<Entry|null>(null);
  const [filter,setFilter] = useState('all');
  const [search,setSearch] = useState('');
  const [shown,setShown] = useState<string|null>(null);
  const [action,setAction] = useState<Entry|null>(null);
  const [step,setStep] = useState('');
  const [remove,setRemove] = useState<Entry|null>(null);
  const [message,setMessage] = useState('');
  const modal=useRef<HTMLDialogElement>(null);
  useEffect(()=>{if(form||action||remove){modal.current?.showModal();}else modal.current?.close();},[Boolean(form||action||remove)]);
  function close(){setForm(null);setRemove(null);setAction(null);}
  function put(entry:Entry){update(s=>({...s,entries:s.entries.some(e=>e.id===entry.id)?s.entries.map(e=>e.id===entry.id?entry:e):[...s.entries,entry]}));}
  function done(e:Entry){return isDone(e,day);}
  function toggle(e:Entry){put(toggleDone(e,day));}
  const rows=state.entries.filter(e=>{
    if(page==='planning')return onSchedule(e,day);
    return e.kind===kind && (kind!=='habit'||e.date<=day);
  }).filter(e=>(filter==='all'||String(e.pillar)===filter)&&(e.title+' '+e.body).toLocaleLowerCase('fr').includes(search.toLocaleLowerCase('fr'))).sort((a,b)=>page==='planning'?(a.time||'99').localeCompare(b.time||'99'):kind==='card'?a.due.localeCompare(b.due):b.date.localeCompare(a.date));
  const modelPrompt= form?.kind==='journal'?['Quelle place as-tu donnée à Dieu aujourd’hui ? Quelle intention gardes-tu pour demain ?', 'As-tu suivi ton plan pendant la session US ? Quelle leçon veux-tu conserver ?', 'Qu’as-tu remarqué dans ton énergie ou ton état d’esprit ?', 'Qu’as-tu appris en anglais, en développement ou en hébergement web ?', 'Quelle conversation t’a fait du bien ?'][form.pillar]:null;
  return <section className="life-module panel">
    <div className="lm-tools"><label>Filtrer par pilier<select value={filter} onChange={ev=>setFilter(ev.target.value)}><option value="all">Tous les piliers</option>{pillars.map((p,i)=><option key={p} value={i}>{p}</option>)}</select></label>
    <label>Rechercher<input type="search" value={search} placeholder="Mot-clé" onChange={ev=>setSearch(ev.target.value)}/></label>
    <button className="btn primary" onClick={()=>setForm(blank(kind,day))}>＋ {page==='planning'?'Planifier':('Ajouter · '+titles[kind])}</button></div>
    {kind==='card'&&rows.length>0&&<p className="muted">{rows.filter(e=>e.due<=today()).length} carte(s) à réviser aujourd’hui</p>}
    <div className="lm-list">{rows.map(e=><article className="lm-row" key={e.id}>
      {['task','routine','habit','goal'].includes(e.kind)&&<button className={'lm-check '+(done(e)?'checked':'')} aria-label={(done(e)?'Annuler la validation de ':'Valider ')+e.title} aria-pressed={done(e)} disabled={day>today()} onClick={()=>toggle(e)}>{done(e)?'✓':''}</button>}
      <div className="lm-content"><div className="lm-tags"><span><i style={{background:shades[e.pillar]}}/>{pillars[e.pillar]}</span>{page==='planning'&&<span>{titles[e.kind]} · {e.time||'Horaire libre'}</span>}{['journal','thought'].includes(kind)&&<span>{dateLabel(e.date)}</span>}{kind==='goal'&&e.due&&<span>Échéance · {dateLabel(e.due)}</span>}{kind==='card'&&<span>{e.due<=today()?'À réviser':'Révision le '+dateLabel(e.due)}</span>}</div>
      <h3>{e.title}</h3>{e.body&&(e.kind!=='card'||shown===e.id)&&<p className="lm-body">{e.body}</p>}
      {kind==='card'&&<div className="lm-actions">{shown!==e.id?<button onClick={()=>setShown(e.id)}>Afficher la réponse</button>:<><button onClick={()=>setShown(null)}>Masquer</button>{e.due<=today()&&[false,true].map(remembered=><button key={String(remembered)} onClick={()=>{put(nextReview(e,remembered));setShown(null);setMessage('Prochaine révision programmée.');}}>{remembered?'Mémorisé':'À revoir'}</button>)}</>}</div>}
      {kind==='thought'&&(done(e)?<small>Action planifiée · {dateLabel(e.days[0])}</small>:<button className="btn" onClick={()=>{setAction(e);setStep('');}}>Transformer en action →</button>)}</div>
      <div className="lm-edit"><button onClick={()=>setForm({...e})}>Modifier</button><button onClick={()=>setRemove(e)}>Supprimer</button></div>
    </article>)}</div>
    {!rows.length&&<div className="lm-empty"><span aria-hidden="true">◇</span><p>{filter==='all'&&!search?emptyText[page]:'Aucun élément ne correspond à ta recherche.'}</p></div>}
    <p role="status" className="muted">{message}</p>
    <dialog ref={modal} className="lm-dialog" onCancel={close} aria-labelledby="lm-heading">
    {form&&<form onSubmit={ev=>{ev.preventDefault();if(!form.title.trim()||(kind==='card'&&!form.body.trim()))return;put({...form,title:form.title.trim(),body:form.body.trim()});close();setMessage('Enregistré.');}}>
      <h2 id="lm-heading">{titles[form.kind]}</h2>
      {page==='planning'&&<label>Répétition<select value={form.kind} onChange={ev=>setForm({...form,kind:ev.target.value})}><option value="task">Une seule fois</option><option value="routine">Chaque jour dès la date choisie</option></select></label>}
      <label>{prompts[form.kind]}<input autoFocus required maxLength={240} value={form.title} onChange={ev=>setForm({...form,title:ev.target.value})}/></label>
      <label>Pilier<select value={form.pillar} onChange={ev=>setForm({...form,pillar:Number(ev.target.value)})}>{pillars.map((p,i)=><option key={p} value={i}>{p}</option>)}</select></label>
      <label>{kind==='card'?'Réponse à mémoriser':kind==='journal'?'Ton entrée':'Notes'}<textarea rows={4} maxLength={30000} required={kind==='card'} placeholder={modelPrompt||undefined} value={form.body} onChange={ev=>setForm({...form,body:ev.target.value})}/></label>
      {page==='planning'&&<div className="lm-pair"><label>Date<input type="date" required value={form.date} onChange={ev=>setForm({...form,date:ev.target.value})}/></label><label>Heure<input type="time" value={form.time} onChange={ev=>setForm({...form,time:ev.target.value})}/></label></div>}
      {kind==='goal'&&<label>Échéance facultative<input type="date" value={form.due} onChange={ev=>setForm({...form,due:ev.target.value})}/></label>}
      <footer><button type="button" className="btn" onClick={close}>Annuler</button><button className="btn primary" disabled={!form.title.trim()||(kind==='card'&&!form.body.trim())}>Enregistrer</button></footer></form>}
    {remove&&<><h2 id="lm-heading">Supprimer cet élément ?</h2><p>{remove.title}</p><footer><button className="btn" onClick={close}>Conserver</button><button className="btn primary" onClick={()=>{update(s=>({...s,entries:s.entries.filter(e=>e.id!==remove.id)}));close();}}>Supprimer</button></footer></>}
    {action&&<form onSubmit={ev=>{ev.preventDefault();if(!step.trim())return;const task={...blank('task',day),title:step.trim(),pillar:action.pillar,body:'Pensée d’origine · '+action.title};update(s=>toAction(s,action,task));close();setMessage('Action ajoutée au planning du '+dateLabel(day)+'.');}}><h2 id="lm-heading">Passer à l’action</h2><p>{action.title}</p><label>Quelle première étape peux-tu faire en cinq minutes ?<input autoFocus required maxLength={240} value={step} onChange={ev=>setStep(ev.target.value)}/></label><footer><button type="button" className="btn" onClick={close}>Annuler</button><button className="btn primary" disabled={!step.trim()}>Ajouter au planning</button></footer></form>}
    </dialog>
  </section>;
}
