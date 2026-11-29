import type {Entry,State} from './model';
export function isDone(entry: Entry, day: string): boolean {
  if (['goal','thought','task'].includes(entry.kind)) return entry.days.length > 0;
  return entry.days.includes(day);
}
export function toggleDone(entry: Entry, day: string): Entry {
  if (!isDone(entry,day)) return {...entry,days:[...entry.days,day]};
  if (['goal','task'].includes(entry.kind)) return {...entry,days:[]};
  return {...entry,days:entry.days.filter(d=>d!==day)};
}
export function toAction(state:State, thought:Entry, task:Entry):State {
  const source=state.entries.find(e=>e.id===thought.id && e.kind==='thought');
  if (!source || source.days.length) return state;
  return {...state,entries:[...state.entries.map(e=>e.id===source.id?{...e,days:[task.date]}:e),task]};
}
export function onSchedule(entry:Entry,day:string):boolean {
  return (entry.kind==='task' && entry.date===day)||(entry.kind==='routine' && entry.date<=day);
}
