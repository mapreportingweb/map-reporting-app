// Optional integration check for the pinned gRPC dependency. This test runs
// only against an explicitly configured local emulator, never a live project.
import test from 'node:test'
import assert from 'node:assert/strict'
import { initializeApp, deleteApp } from 'firebase/app'
import { getFirestore, connectFirestoreEmulator, collection, doc, getDoc, getDocs, setDoc, deleteDoc, writeBatch, query, where, runTransaction, onSnapshot, terminate } from 'firebase/firestore'

const emulator = process.env.FIRESTORE_EMULATOR_HOST

test('Firestore emulator: write, read, query, transaction and realtime listener', { skip: !emulator, timeout: 30000 }, async () => {
  const match = String(emulator).match(/^(127\.0\.0\.1|localhost):(\d+)$/)
  assert.ok(match, 'Only a localhost Firestore emulator is permitted')
  const app = initializeApp({projectId:'demo-review-fixes', apiKey:'emulator-only', appId:'emulator-only'}, `test-${Date.now()}`)
  const db = getFirestore(app)
  connectFirestoreEmulator(db, match[1], Number(match[2]))
  const col = collection(db, `integration_${Date.now()}_${Math.floor(Math.random()*100000)}`)
  const first = doc(col, 'first'), second = doc(col, 'second')
  try {
    const batch = writeBatch(db)
    batch.set(first, {kind:'test',count:1})
    batch.set(second, {kind:'test',count:2})
    await batch.commit()
    assert.equal((await getDoc(first)).data().count, 1)
    assert.equal((await getDocs(query(col, where('kind','==','test')))).size, 2)
    await runTransaction(db, async transaction => {
      const snapshot = await transaction.get(first)
      transaction.update(first, {count:snapshot.data().count + 1})
    })
    assert.equal((await getDoc(first)).data().count, 2)
    await new Promise((resolve,reject) => {
      let unsubscribe = () => {}
      const timer = setTimeout(() => {unsubscribe();reject(new Error('Listener timed out'))}, 8000)
      unsubscribe = onSnapshot(first, snap => {
        if (snap.data()?.count === 2) {clearTimeout(timer);unsubscribe();resolve()}
      }, error => {clearTimeout(timer);unsubscribe();reject(error)})
    })
    await deleteDoc(first)
    await deleteDoc(second)
    assert.equal((await getDoc(first)).exists(), false)
  } finally {
    await terminate(db)
    await deleteApp(app)
  }
})
