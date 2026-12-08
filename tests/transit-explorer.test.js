import test from 'node:test'
import assert from 'node:assert/strict'
import { makeTransitNetwork, findConnections, distanceMeters } from '../src/utils/transitExplorer.js'
const stops=[{id:'a',name:'A',lat:17,lng:78},{id:'b',name:'B',lat:17.001,lng:78},{id:'c',name:'C',lat:17.002,lng:78},{id:'d',name:'D',lat:17.003,lng:78},{id:'jGGoLu7U',name:'suspect',lat:17,lng:78}]
const network=()=>makeTransitNetwork(stops,[['10','variant',['a','b','c']],['20','other',['c','d']],['bad','excluded',['a','jGGoLu7U']]],[])
test('finds stop-ordered direct rides but never reverses bus direction',()=>{
 const n=network();assert.equal(findConnections(n,'bus:a','bus:c')[0].legs.length,1)
 assert.equal(findConnections(n,'bus:c','bus:a').length,0)
 assert.equal(n.patterns.length,2)
})
test('finds one transfer with a distance, not a departure time',()=>{
 const n=network(), answer=findConnections(n,'bus:a','bus:d')
 assert.ok(answer.some(r=>r.legs.length===2));assert.ok(answer.every(r=>r.walk<=300))
 assert.equal(findConnections(n,'bus:a','bus:a').length,0)
 assert.ok(distanceMeters(stops[0],stops[1])>100)
})
test('metro lines are searchable in both directions',()=>{
 const n=makeTransitNetwork([],[],[{name:'Red',stations:stops.slice(0,3)}])
 assert.equal(findConnections(n,'metro:Red:2','metro:Red:0')[0].legs[0].pattern.mode,'Metro')
})

test('bundled real stop sequences support a Metro ride and a possible bus–Metro transfer', async()=>{
 const {readFile}=await import('node:fs/promises')
 const read=async name=>JSON.parse(await readFile(new URL(`../src/data/transit/${name}`,import.meta.url),'utf8'))
 const n=makeTransitNetwork(await read('bus-stops.json'),await read('bus-patterns.json'),await read('metro-lines.json'))
 assert.equal(n.patterns.filter(p=>p.mode==='Bus').length,6148)
 const metro=findConnections(n,'metro:Red:0','metro:Red:10')
 assert.equal(metro[0].legs.length,1);assert.equal(metro[0].legs[0].pattern.route,'Red')
 const transfer=findConnections(n,'bus:RgqMpbyP','metro:Blue:1')
 assert.ok(transfer.some(r=>r.legs.length===2 && r.legs[0].pattern.mode==='Bus' && r.legs[1].pattern.mode==='Metro'))
 assert.ok(transfer.every(r=>r.legs.every(l=>l.ids.every(id=>n.stops.has(id)))))
})
