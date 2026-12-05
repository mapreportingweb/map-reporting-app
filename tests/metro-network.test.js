import test from 'node:test'
import assert from 'node:assert/strict'
import {buildMetroNetwork,nearbyStations} from '../src/utils/metroNetwork.js'
import { readFile } from 'node:fs/promises'
const data=JSON.parse(await readFile(new URL('../src/data/transit/metro-lines.json',import.meta.url),'utf8'))
test('metro line ordering and three named interchanges remain intact',()=>{
 const net=buildMetroNetwork(data)
 assert.deepEqual(net.lines.map(l=>l.stations.length),[27,10,23])
 for(const [name,lines] of [['Ameerpet',['Blue','Red']],['Parade Grounds',['Blue','Green']],['Mahatma Gandhi Bus Station',['Green','Red']]]){
  const matches=net.stations.filter(s=>s.name===name);assert.equal(matches.length,1);assert.deepEqual([...matches[0].lines].sort(),lines)
 }
 assert.equal(net.stations.length,57)
})
test('nearby stop lookup sorts by distance and ignores bad coordinates',()=>{
 const list=nearbyStations({lat:17,lng:78},[{name:'far',lat:17.1,lng:78},{name:'near',lat:17.001,lng:78},{name:'bad',lat:'x',lng:78}],500)
 assert.deepEqual(list.map(x=>x.name),['near']);assert.ok(list[0].distance>100&&list[0].distance<120)
})
test('bus route groups come only from patterns serving the selected stop',async()=>{
 const {busRouteGroups}=await import('../src/utils/metroNetwork.js')
 const patterns=[['20','v',['a','b']],['3','x',['b','c']],['20','v2',['a']],['4','y',['c']]]
 assert.deepEqual(busRouteGroups(patterns,'a'),['20'])
 assert.deepEqual(busRouteGroups(patterns,'b'),['3','20'])
 assert.deepEqual(busRouteGroups(patterns,'missing'),[])
})
