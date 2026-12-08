#!/usr/bin/env python3
"""Rebuild the static MMTS extract from previously downloaded OSM API JSON.

Usage: python scripts/build-mmts-network.py PATH_TO_RELATION_JSON_DIRECTORY
The directory should contain each <relation-id>-full.json returned by
https://www.openstreetmap.org/api/0.6/relation/<relation-id>/full.json.
The extract is static and not an official service feed. Node coordinates are
simplified; direction-specific stop omissions are retained, never filled in.
Run from the project root. Review OSM licensing and freshness before use.
"""
import sys
from pathlib import Path
source = Path(sys.argv[1]) if len(sys.argv) == 2 else None
if source is None:
    raise SystemExit('Pass a folder containing the OSM relation JSON files')
import json,math
ids=[11218414,17942353,17942355,17942502,17943307,17942041,17941856,17942354,17942356,17943308,17943306]
colors=['#b33442','#2764a2','#2b8058','#9c4b8a','#a45c1d','#357d82','#7b5aa4','#a23856','#507c23','#8a6133','#445caa']
stations=[]; routes=[]
def dist(a,b):return math.hypot((a['lat']-b['lat'])*111000,(a['lng']-b['lng'])*106000)
def simplify(points,tolerance=0.000045):
 if len(points)<3:return points
 a,b=points[0],points[-1];dx=b[0]-a[0];dy=b[1]-a[1];den=dx*dx+dy*dy
 def distance(p):
  t=max(0,min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/den)) if den else 0
  return math.hypot(p[0]-(a[0]+t*dx),p[1]-(a[1]+t*dy))
 index=max(range(1,len(points)-1),key=lambda i:distance(points[i]));d=distance(points[index])
 return simplify(points[:index+1],tolerance)[:-1]+simplify(points[index:],tolerance) if d>tolerance else [a,b]
for idx,relid in enumerate(ids):
 elements=json.load(open(source / f'{relid}-full.json'))['elements'];nodes={n['id']:n for n in elements if n['type']=='node'};ways={w['id']:w for w in elements if w['type']=='way'};rel=next(r for r in elements if r['type']=='relation' and r['id']==relid)
 stopids=[];segments=[]
 for m in rel['members']:
  if m['type']=='node' and m['role'].startswith('stop'):
   n=nodes.get(m['ref']);name=(n or {}).get('tags',{}).get('name')
   if not name:continue
   q={'name':name,'lat':n['lat'],'lng':n['lon']}
   s=next((s for s in stations if s['name'].casefold()==name.casefold() and dist(s,q)<=250),None)
   if s is None:s={'id':f'rail-{len(stations)}',**q};stations.append(s)
   if not stopids or stopids[-1]!=s['id']:stopids.append(s['id'])
  if m['type']=='way' and m['role'] in ('','forward','backward'):
   way=ways.get(m['ref']);
   if not way or way.get('tags',{}).get('railway')!='rail':continue
   coords=[[nodes[i]['lon'],nodes[i]['lat']] for i in way['nodes'] if i in nodes]
   if len(coords)>1:segments.append({'id':str(way['id']),'points':simplify(coords)})
 routes.append({'id':str(relid),'name':rel['tags']['name'].removeprefix('Hyderabad MMTS: '),'color':colors[idx],'stops':stopids,'segments':segments})
out={'source':'OpenStreetMap route relations; static, not authoritative','stations':stations,'routes':routes}
json.dump(out,open('src/data/transit/train-routes.json','w'),separators=(',',':'),ensure_ascii=False)
print('stations',len(stations),'routes',len(routes),'segments',sum(len(x['segments']) for x in routes),'points',sum(len(w['points']) for r in routes for w in r['segments']))
for s in stations:
 if sum(1 for a in stations if a['name']==s['name'])>1: print('same name:',s)
