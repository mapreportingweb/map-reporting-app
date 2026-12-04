import test from 'node:test'
import assert from 'node:assert/strict'
import { parseEventDateTime, buildEventIcs, isPastEvent } from '../src/utils/calendar.js'

test('calendar uses exact India start times and rejects unknown, ambiguous, invalid inputs', () => {
  assert.equal(parseEventDateTime('2026-11-20', '10:30 AM').toISOString(), '2026-11-20T05:00:00.000Z')
  assert.equal(parseEventDateTime('2026-11-20', '12:00 AM').toISOString(), '2026-11-19T18:30:00.000Z')
  for (const t of ['TBA', '', '5 - 9 PM', '25:00', '12:99 AM']) assert.equal(parseEventDateTime('2026-11-20', t), null)
  assert.equal(parseEventDateTime('2026-02-30', '10:00 AM'), null)
  assert.equal(buildEventIcs({date:'2026-11-20',time:'TBA'}),null)
})

test('calendar does not invent an end and escapes text', () => {
  const ics=buildEventIcs({id:'1', date:'2026-11-20',time:'10:30 AM',name:'A, B; C'})
  assert.match(ics,/DTSTART:20261120T050000Z/)
  assert.doesNotMatch(ics,/DTEND/)
  assert.match(ics,/SUMMARY:A\\, B\\; C/)
  assert.match(buildEventIcs({date:'2026-11-20',time:'10:30 AM',endTime:'11:30 AM'}),/DTEND:20261120T060000Z/)
  assert.equal(buildEventIcs({date:'2026-11-20',time:'10:30 AM',endTime:'9:30 AM'}), null)
})

test('past classification respects India day boundary and explicit status', () => {
  const now=new Date('2026-09-15T18:00:00Z') // 23:30 in India
  assert.equal(isPastEvent({date:'2020-01-01',status:'Upcoming'},now),true)
  assert.equal(isPastEvent({date:'2026-09-15',status:'Upcoming'},now),false)
  assert.equal(isPastEvent({date:'2026-10-15',status:'Past'},now),true)
})
