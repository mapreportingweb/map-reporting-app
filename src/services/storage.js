// ---------------------------------------------------------------------------
// storage.js  --  a very small "safe" wrapper around the browser's localStorage.
//
// Writes must persist or report failure; never silently fall back to memory.
// Reads fall back to sample data if localStorage is blocked.

function hasLocalStorage() {
  try {
    const key = '__mra_test__'
    window.localStorage.setItem(key, '1')
    window.localStorage.removeItem(key)
    return true
  } catch {
    return false
  }
}

const canUseLocalStorage = typeof window !== 'undefined' && hasLocalStorage()

export function readStore(key, fallback) {
  try {
    if (!canUseLocalStorage) {
      return fallback
    }
    const raw = window.localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

export function writeStore(key, value) {
  // Never claim a save succeeded if it will disappear on refresh.
  if (!canUseLocalStorage) throw new Error('Browser storage is unavailable. The change was not saved; enable storage and try again.')
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    throw new Error('Browser storage is full or blocked. The change was not saved; free space or enable storage and try again.')
  }
}

export function removeStore(key) {
  if (!canUseLocalStorage) throw new Error('Browser storage is unavailable. The change was not saved.')
  try { window.localStorage.removeItem(key) }
  catch { throw new Error('Browser storage is blocked. The change was not saved.') }
}
