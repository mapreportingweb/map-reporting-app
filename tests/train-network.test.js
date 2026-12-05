import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const data=JSON.parse(fs.readFileSync(new URL('../src/data/transit/train-routes.json',import.meta.url)))
test('train extract retains named directional OSM relations and valid station references',()=>{
 assert.equal(data.routes.length,11);assert.equal(data.stations.length,52)
 const byId=new Map(data.stations.map(s=>[s.id,s]));assert.equal(byId.size,data.stations.length)
 for(const s of data.stations){assert.ok(s.name);assert.ok(s.lat>17&&s.lat<18&&s.lng>78&&s.lng<79)}
 for(const route of data.routes){assert.ok(route.name.includes(' → '));assert.ok(route.stops.length>=10);assert.ok(route.segments.length>0);assert.ok(route.stops.every(id=>byId.has(id)));assert.ok(route.segments.every(seg=>seg.points.length>=2&&seg.points.every(p=>p.length===2&&p[0]>78&&p[0]<79&&p[1]>17&&p[1]<18)))}
 const forward=data.routes.find(r=>r.id==='11218414');assert.equal(byId.get(forward.stops[0]).name,'Umdanagar');assert.equal(byId.get(forward.stops.at(-1)).name,'Lingampalli')
 const reverse=data.routes.find(r=>r.id==='17942502');assert.equal(byId.get(reverse.stops[0]).name,'Lingampalli');assert.equal(byId.get(reverse.stops.at(-1)).name,'Umdanagar')
 // OSM has separate similarly named stops here. They must not be merged merely by name.
 assert.equal(data.stations.filter(s=>s.name==='Ammuguda').length,2)
})
