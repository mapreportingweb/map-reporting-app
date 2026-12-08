import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import PageHeader from '../components/PageHeader.jsx'
import ReportCard from '../components/ReportCard.jsx'
import ReportFilters, { DATE_RANGES } from '../components/ReportFilters.jsx'
import Loader from '../components/Loader.jsx'
import EmptyState from '../components/EmptyState.jsx'
import useReports from '../hooks/useReports.js'
import { isWithinDateRange } from '../utils/mapMath.js'
import { REPORT_STATUSES, REPORT_TYPES } from '../utils/constants.js'

// ---------------------------------------------------------------------------
// REPORTS PAGE  (Step 3 of the plan)
// A searchable, filterable list of every report. No map here on purpose,
// so the page still works fast on a phone.
// ---------------------------------------------------------------------------
export default function Reports() {
  const { reports, loading, error, reload } = useReports()

  const [searchParams, setSearchParams] = useSearchParams()
  const search = searchParams.get('q') || ''
  const type = REPORT_TYPES.find((item) => item === searchParams.get('type')) || 'All'
  const status = ['Open', ...REPORT_STATUSES].find((item) => item === searchParams.get('status')) || 'All'
  const dateRange = DATE_RANGES.find((item) => item.value === searchParams.get('date'))?.value || 'all'
  const sort = ['oldest', 'title'].find((item) => item === searchParams.get('sort')) || 'newest'

  function updateFilter(key, value, defaultValue) {
    const next = new URLSearchParams(searchParams)
    if (value === defaultValue) next.delete(key)
    else next.set(key, value)
    setSearchParams(next, { replace: true })
  }

  const visibleReports = useMemo(() => {
    const text = search.trim().toLowerCase()

    const filtered = reports.filter((report) => {
      const matchesText =
        !text ||
        [report.title, report.description, report.locationName, report.reportedBy]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(text))

      const matchesDate = isWithinDateRange(report.reportedAt, dateRange)

      return (
        matchesText &&
        (type === 'All' || report.type === type) &&
        (status === 'All' || (status === 'Open' ? report.status !== 'Resolved' : report.status === status)) &&
        matchesDate
      )
    })

    const sorted = [...filtered]
    if (sort === 'oldest') sorted.sort((a, b) => new Date(a.reportedAt) - new Date(b.reportedAt))
    if (sort === 'title') sorted.sort((a, b) => a.title.localeCompare(b.title))
    return sorted
  }, [reports, search, type, status, dateRange, sort])

  return (
    <section className="container page design-page reports-page compact-page">
      <PageHeader
        title="Reports"
        subtitle="Search community reports by issue or place."
      >
        <Link to="/report" className="btn btn--primary">
          + Create Report
        </Link>
      </PageHeader>

      <div className="design-folders report-type-chips" role="group" aria-label="Filter reports by type">
        <button type="button" className="report-type-all" aria-pressed={type === 'All'} onClick={() => updateFilter('type', 'All', 'All')}>All types</button>
        {REPORT_TYPES.map((item, index) => (
          <button type="button" key={item} className={`design-folder design-folder--${index % 3} ${type === item ? 'is-selected' : ''}`}
            onClick={() => updateFilter('type', type === item ? 'All' : item, 'All')} aria-pressed={type === item}>
            <strong>{item}</strong>
          </button>
        ))}
      </div>
      <ReportFilters
        search={search}
        onSearchChange={(value) => updateFilter('q', value, '')}
        status={status}
        showOpenOption
        onStatusChange={(value) => updateFilter('status', value, 'All')}
        dateRange={dateRange}
        onDateRangeChange={(value) => updateFilter('date', value, 'all')}
        extra={(
          <div className="filters__field">
            <label htmlFor="sort-by">Sort by</label>
            <select id="sort-by" value={sort} onChange={(event) => updateFilter('sort', event.target.value, 'newest')}>
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="title">Title (A–Z)</option>
            </select>
          </div>
        )}
        resultCount={!loading && !error ? visibleReports.length : undefined}
        onReset={() => setSearchParams({}, { replace: true })}
      />

      <div className="design-section-title"><h2>Community reports</h2></div>
      {loading ? <Loader text="Loading reports…" /> : null}

      {error ? (
        <EmptyState
          icon="⚠️"
          title="Could not load reports"
          message={error}
          actionLabel="Try again"
          actionTo="/reports"
        />
      ) : null}

      {!loading && !error && visibleReports.length === 0 ? (
        <EmptyState
          icon="🔍"
          title="No reports match your search"
          message="Clear the filters, or be the first to report something here."
          actionLabel="Create Report"
          actionTo="/report"
        />
      ) : null}

      {!loading && !error && visibleReports.length > 0 ? (
        <>
          <div className="card-grid">
            {visibleReports.map((report) => (
              <ReportCard key={report.id} report={report} listQuery={searchParams.toString()} />
            ))}
          </div>
          <p className="muted">
            Showing {visibleReports.length} report{visibleReports.length === 1 ? '' : 's'}.{' '}
            <button type="button" className="link-button" onClick={reload}>
              Refresh
            </button>
          </p>
        </>
      ) : null}
    </section>
  )
}
