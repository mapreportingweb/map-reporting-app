
import assert from 'node:assert/strict'
import test from 'node:test'
import { createServer } from 'vite'

async function withApp(env, run) {
  const server = await createServer({
    configFile: false,
    envDir: false,
    optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, ws: false, watch: null },
    define: {
      'import.meta.env.DEV': 'false',
      'import.meta.env.VITE_DEMO_MODE': JSON.stringify(''),
      'import.meta.env.VITE_FIREBASE_API_KEY': JSON.stringify(''),
      'import.meta.env.VITE_FIREBASE_PROJECT_ID': JSON.stringify(''),
      ...env,
    },
  })
  try {
    await run((path) => server.ssrLoadModule(path))
  } finally {
    await server.close()
  }
}

test('a page error clears when the route pathname changes', async () => {
  await withApp({}, async (load) => {
    const { default: ErrorBoundary } = await load('/src/components/ErrorBoundary.jsx')
    const pathname = '/reports/first'
    const boundary = new ErrorBoundary({ pathname })
    const failed = {
      ...boundary.state,
      ...ErrorBoundary.getDerivedStateFromError(new Error('Page failed')),
    }

    assert.equal(ErrorBoundary.getDerivedStateFromProps({ pathname }, failed), null)
    assert.deepEqual(ErrorBoundary.getDerivedStateFromProps({ pathname: '/reports/second' }, failed), {
      pathname: '/reports/second',
      hasError: false,
      message: '',
    })
  })
})

test('a production build missing backend settings rejects shared reads and writes', async () => {
  await withApp({}, async (load) => {
    const { backendUnavailable, backendUnavailableMessage, isDemoMode } = await load('/src/services/firebase.js')
    const { createReport, getReports } = await load('/src/services/api.js')
    assert.equal(isDemoMode, false)
    assert.equal(backendUnavailable, true)
    await assert.rejects(getReports(), { message: backendUnavailableMessage })
    await assert.rejects(createReport({ lat: 17, lng: 78 }), { message: backendUnavailableMessage })
  })
})

test('an explicit production demo can read demo reports with partial Firebase settings', async () => {
  await withApp({
    'import.meta.env.VITE_DEMO_MODE': JSON.stringify('true'),
    'import.meta.env.VITE_FIREBASE_PROJECT_ID': JSON.stringify('unused-demo-test'),
  }, async (load) => {
    const { app, backendUnavailable, isDemoMode } = await load('/src/services/firebase.js')
    const { getReports } = await load('/src/services/api.js')
    assert.equal(isDemoMode, true)
    assert.equal(backendUnavailable, false)
    assert.equal(app, null)
    assert.ok((await getReports()).length > 0)
  })
})


test('local development without Firebase settings keeps demo mode', async () => {
  await withApp({ 'import.meta.env.DEV': 'true' }, async (load) => {
    const { isDemoMode, backendUnavailable } = await load('/src/services/firebase.js')
    assert.equal(isDemoMode, true)
    assert.equal(backendUnavailable, false)
  })
})

test('partial Firebase settings in development report a backend failure', async () => {
  await withApp({
    'import.meta.env.DEV': 'true',
    'import.meta.env.VITE_FIREBASE_PROJECT_ID': JSON.stringify('unused-partial-test'),
  }, async (load) => {
    const { isDemoMode, backendUnavailable } = await load('/src/services/firebase.js')
    assert.equal(isDemoMode, false)
    assert.equal(backendUnavailable, true)
  })
})
