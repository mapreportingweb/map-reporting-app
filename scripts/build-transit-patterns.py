#!/usr/bin/env python3
"""Extract stop sequences, NOT times, from official TGSRTC GTFS. Run with path to zip."""
import collections, csv, io, json, pathlib, sys, zipfile

ROOT = pathlib.Path(__file__).resolve().parents[1]
if len(sys.argv) != 2:
    raise SystemExit('Usage: python scripts/build-transit-patterns.py path/to/tgsrtc.zip')
with zipfile.ZipFile(sys.argv[1]) as z:
    def rows(name):
        return csv.DictReader(io.TextIOWrapper(z.open(name), encoding='utf-8-sig', newline=''))
    trips = {r['trip_id']: (r['route_id'], r.get('trip_short_name', '')) for r in rows('trips.txt')}
    sequences = collections.defaultdict(list)
    for r in rows('stop_times.txt'):
        try:
            sequences[r['trip_id']].append((int(r['stop_sequence']), r['stop_id']))
        except (ValueError, KeyError):
            continue
    valid = {s['id'] for s in json.loads((ROOT/'src/data/transit/bus-stops.json').read_text())} - {'jGGoLu7U'}
    found = {}
    excluded = 0
    for trip, sequence in sequences.items():
        if trip not in trips:
            continue
        ids = tuple(stop for _, stop in sorted(sequence))
        if len(ids) < 2 or any(stop not in valid for stop in ids):
            excluded += 1
            continue
        route, head = trips[trip]
        # Route ID and trip short name are separate source fields. Some route IDs
        # cover many service variants, so retain the trip short name as well.
        found[(route, head, ids)] = None
    patterns = [[route, head, list(ids)] for route, head, ids in sorted(found)]
    path = ROOT/'src/data/transit/bus-patterns.json'
    path.write_text(json.dumps(patterns, ensure_ascii=False, separators=(',', ':'))+'\n', encoding='utf-8')
    print(f'{len(patterns)} distinct route/variant/stop sequences; {excluded} trips excluded for invalid stops')
