import { test } from 'node:test'
import assert from 'node:assert/strict'
import { empty, validate, today, nextReview, save, type Entry } from './model.ts'

const card: Entry = { id: 'a', kind: 'card', title: 'Question', body: 'Réponse', date: '2028-02-28', days: [], due: '', interval: 0, pillar: 2, time: '' }

test('profil initial vide et indépendant', () => {
  const profile = empty()
  assert.ok(validate(profile))
  assert.deepEqual(profile.entries, [])
  profile.entries.push(card)
  assert.equal(empty().entries.length, 0)
})
test('toutes les catégories acceptent un aller-retour JSON', () => {
  const entries = ['task','routine','habit','journal','card','goal','thought','focus','review'].map(kind => ({...card, kind, id: kind}))
  assert.ok(validate(JSON.parse(JSON.stringify({...empty(), entries}))))
})
test('import invalide refusé avant écriture', async () => {
  for (const changes of [{version:2},{entries:[card,card]},{start:-1},{theme:'arbitrary'},{entries:{}},{wake:'24:00'}]) {
    const state = {...empty(), ...changes}
    assert.equal(validate(state), false)
  }
  for (const patch of [{date:'2027-02-29'},{due:'2028-13-32'},{kind:'x'},{time:'99:00'},{pillar:5},{interval:-1},{days:[card.date, card.date]},{body:[]},{title:' '}]) {
    assert.equal(validate({...empty(), entries:[{...card,...patch}]}), false)
  }
  await assert.rejects(save({...empty(), theme:'invalide'}), /invalides/)
})
test('date aux frontières de minuit à Madagascar', () => {
  assert.equal(today(new Date('2026-11-28T20:59:59Z')), '2026-11-28')
  assert.equal(today(new Date('2026-11-28T21:00:00Z')), '2026-11-29')
})
test('révisions correctes, oubli, plafond et transition de mois', () => {
  const remembered = nextReview(card, true, card.date)
  assert.equal(remembered.interval, 2)
  assert.equal(remembered.due,'2028-03-01')
  assert.deepEqual(card.days,[])
  assert.equal(nextReview(remembered, true, remembered.due).interval,4)
  const forgotten = nextReview(remembered,false,card.date)
  assert.equal(forgotten.due,'2028-02-29')
  assert.deepEqual(forgotten.days,[card.date])
  assert.equal(nextReview({...card,interval:256},true,card.date).interval,365)
})
