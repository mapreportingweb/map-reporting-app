import test from 'node:test'
import assert from 'node:assert/strict'
import { googleMapsTransitUrl } from '../src/utils/googleMapsTransit.js'

test('transit handoff encodes stop and origin safely', () => {
 const url = new URL(googleMapsTransitUrl('17.42,78.45', '17.1,78.2'))
 assert.equal(url.origin, 'https://www.google.com')
 assert.equal(url.pathname, '/maps/dir/')
 assert.equal(url.searchParams.get('api'), '1')
 assert.equal(url.searchParams.get('travelmode'), 'transit')
 assert.equal(url.searchParams.get('destination'), '17.42,78.45')
 assert.equal(url.searchParams.get('origin'), '17.1,78.2')
})
test('origin is optional; destination and special characters stay intact', () => {
 const url = new URL(googleMapsTransitUrl(' Hitech & Metro #1 '))
 assert.equal(url.searchParams.get('destination'), 'Hitech & Metro #1')
 assert.equal(url.searchParams.has('origin'), false)
 assert.throws(() => googleMapsTransitUrl('   '), /destination/i)
})
