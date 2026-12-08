import { lazy, Suspense } from 'react'
import Loader from './components/Loader.jsx'
import { backendUnavailable, backendUnavailableMessage, isDemoMode } from './services/firebase.js'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import Navbar from './components/Navbar.jsx'
import Footer from './components/Footer.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'

// Every page is lazy-loaded so the browser only downloads the code for the
// page the user actually visits, keeping the initial bundle small.
const Home          = lazy(() => import('./pages/Home.jsx'))
const MapPage       = lazy(() => import('./pages/MapPage.jsx'))
const NavigatePage  = lazy(() => import('./pages/Navigate.jsx'))
const PublicTransport = lazy(() => import('./pages/PublicTransport.jsx'))
const Reports       = lazy(() => import('./pages/Reports.jsx'))
const ReportDetails = lazy(() => import('./pages/ReportDetails.jsx'))
const ReportPage    = lazy(() => import('./pages/ReportPage.jsx'))
const News          = lazy(() => import('./pages/News.jsx'))
const Events        = lazy(() => import('./pages/Events.jsx'))
const NotFound      = lazy(() => import('./pages/NotFound.jsx'))

// App.jsx is the SHELL of the website: the parts that are always visible
// (Navbar + Footer) plus the list of pages (called "routes").
export default function App() {
  const { pathname } = useLocation()
  const isNavigate = pathname === '/navigate'
  return (
    <div className="app-shell">
      <Navbar />
      {isDemoMode && <div className="demo-banner" role="status"><strong>Demo mode</strong> · Sample information; reports are only saved in this browser, not shared.</div>}

      {backendUnavailable && <div className="demo-banner" role="alert">{backendUnavailableMessage}</div>}

      <main className="app-main">
        {/* The ErrorBoundary catches any mistake in any page, so a small
            bug shows a friendly message instead of a blank white screen. */}
        <ErrorBoundary pathname={pathname}>
          <Suspense fallback={<Loader text="Loading page…" />}><Routes>
            <Route path="/" element={<Home />} />
            <Route path="/map" element={<MapPage />} />
            <Route path="/navigate" element={<NavigatePage />} />
            <Route path="/transport" element={<PublicTransport />} />

            <Route path="/reports" element={<Reports />} />
            <Route path="/reports/:id" element={<ReportDetails />} />

            {/* the create-report page (form + location picker) */}
            <Route path="/report" element={<ReportPage />} />
            {/* a friendly alias in case someone types /create-report */}
            <Route path="/create-report" element={<Navigate to="/report" replace />} />

            <Route path="/news" element={<News />} />
            <Route path="/events" element={<Events />} />

            <Route path="*" element={<NotFound />} />
          </Routes></Suspense>
        </ErrorBoundary>
      </main>

      {!isNavigate ? <Footer /> : null}
    </div>
  )
}
