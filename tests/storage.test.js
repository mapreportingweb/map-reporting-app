import test from 'node:test'
import assert from 'node:assert/strict'

test('demo storage throws on quota errors instead of pretending to save', async () => {
  const data = new Map()
  globalThis.window = {localStorage:{setItem(k,v){if(k==='blocked') throw new Error('quota');data.set(k,v)}, getItem(k){return data.get(k) ?? null}, removeItem(k){data.delete(k)}}}
  const {writeStore, readStore} = await import('../src/services/storage.js')
  writeStore('ok', {value:1})
  assert.deepEqual(readStore('ok', null), {value:1})
  assert.throws(()=>writeStore('blocked', {value:1}), /not saved/)
  assert.equal(readStore('blocked', null), null)
})
