import {test} from 'node:test';
import assert from 'node:assert/strict';
import {empty,type Entry} from '../model.ts';
import {isDone,toggleDone,toAction,onSchedule} from '../moduleActions.ts';
const day='2026-11-28', tomorrow='2026-11-29';
const entry:Entry={id:'local-test',kind:'task',title:'Test',body:'',pillar:0,date:day,due:'',time:'',days:[],interval:0};
test('planning quotidien et début des routines',()=>{
  assert.equal(onSchedule(entry,day),true);
  assert.equal(onSchedule(entry,tomorrow),false);
  assert.equal(onSchedule({...entry,kind:'routine'},tomorrow),true);
  assert.equal(onSchedule({...entry,kind:'routine',date:tomorrow},day),false);
});
test('habitude réversible par jour, objectif persistant',()=>{
  const h=toggleDone({...entry,kind:'habit'},day);
  assert.equal(isDone(h,tomorrow),false);
  assert.deepEqual(toggleDone(toggleDone(h,tomorrow),day).days,[tomorrow]);
  const g=toggleDone({...entry,kind:'goal'},day);
  assert.equal(isDone(g,tomorrow),true);
  assert.deepEqual(toggleDone(g,tomorrow).days,[]);
});
test('pensée convertie et action planifiée ensemble, sans doublon au second clic',()=>{
  const thought={...entry,kind:'thought',id:'source'};
  const before={...empty(),entries:[thought]};
  const after=toAction(before,thought,entry);
  assert.deepEqual(after.entries.map(e=>e.kind),['thought','task']);
  assert.deepEqual(after.entries[0].days,[day]);
  assert.equal(toAction(after,thought,entry),after);
  assert.deepEqual(before.entries[0].days,[]);
});
