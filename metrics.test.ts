import test from 'node:test'
import assert from 'node:assert/strict'
import {periodDates,focusSegments,dailyMetrics,dateEpoch} from './metrics.ts'

test('La semaine traverse le changement d’année',()=>{
 const d=periodDates('2027-01-01','week',0)
 assert.equal(d[0],'2026-12-28')
 assert.equal(d[6],'2027-01-03')
 assert.equal(periodDates('2024-01-31','month',1).length,29)
})
test('La concentration est répartie sur les dates malgaches sans perdre de secondes',()=>{
 const midnight=dateEpoch('2026-11-29')
 const records=focusSegments(midnight-1500,midnight+2600,'Revue',1)
 assert.deepEqual(records.map(r=>[r.date,r.interval]),[['2026-11-28',1],['2026-11-29',3]])
 assert.equal(dailyMetrics(records,'2026-11-29').seconds,3)
 assert.deepEqual(focusSegments(midnight,midnight,'Revue',1),[])
})
