import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { buildMetroNetwork } from '../src/utils/metroNetwork.js'
const read = file => JSON.parse(fs.readFileSync(new URL(file, import.meta.url)))
const credits = read('../src/data/transit/station-photo-credits.json')
const metro = buildMetroNetwork(read('../src/data/transit/metro-lines.json')).stations
const train = read('../src/data/transit/train-routes.json').stations
const key = (mode, s) => mode === 'train' && s.name === 'Ammuguda' ? s.id : s.name

test('photo records cover every mapped metro station and verified train candidates', () => {
 assert.equal(metro.length, 57)
 assert.equal(metro.filter(s => credits.metro[key('metro', s)]).length, 57)
 assert.equal(train.length, 52)
 assert.equal(train.filter(s => credits.train[key('train', s)]).length, 39)
 assert.ok(credits.train['rail-30'])
 assert.equal(credits.train['rail-45'], undefined, 'different Ammuguda station must not reuse the first photo')
})

test('every photo has a bundled asset and attributable source and license', () => {
 const supported = new Set(['CC BY-SA 4.0', 'CC BY-SA 3.0', 'CC BY 2.0', 'CC BY 4.0', 'CC0'])
 for (const [mode, photos] of Object.entries(credits)) for (const [name, photo] of Object.entries(photos)) {
  assert.ok(photo.path.startsWith(mode + '/'), name)
  assert.ok(fs.existsSync(path.resolve('src/assets/station-photos', photo.path)), name)
  assert.ok(photo.title && photo.author && photo.changes, name)
  assert.ok(photo.source.startsWith('https://commons.wikimedia.org/wiki/File:'), name)
  assert.ok(photo.licenseUrl.startsWith('https://creativecommons.org/'), name)
  assert.ok(supported.has(photo.license), name)
 }
})
