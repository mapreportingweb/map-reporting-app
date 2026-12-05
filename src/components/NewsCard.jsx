import { formatDate } from '../utils/mapMath.js'

// NewsCard -- one college news / announcement item.
export default function NewsCard({ item }) {
  // Map categories to accent colors so each card has a visual identity
  const CATEGORY_COLORS = {
    Academic:    '#7fa6c4',
    Placement:   '#94a46b',
    Event:       '#9e92ce',
    Sports:      '#e1a254',
    Cultural:    '#e4775e',
    General:     '#a9c8c2',
  }
  const accentColor = CATEGORY_COLORS[item.category] || '#a9c8c2'

  return (
    <article className="news-card" style={{ borderLeftColor: accentColor }}>
      <div className="news-card__top">
        <span className="pill" style={{ background: `${accentColor}30`, color: 'var(--ink-soft)' }}>{item.category || 'News'}</span>
        <time dateTime={item.date}>{formatDate(item.date)}</time>
      </div>
      <h3 className="news-card__title">{item.title}</h3>
      <p className="news-card__text">{item.description}</p>
      {item.author ? <p className="news-card__author">— {item.author}</p> : null}
    </article>
  )
}
