import { useState } from 'react'
import credits from '../data/transit/station-photo-credits.json'

// URLs are bundled by Vite with the deployment base path; only the selected
// image is requested by the browser. Credits are maintained with each image.
const images = import.meta.glob('../assets/station-photos/**/*.jpg', { eager: true, query: '?url', import: 'default' })

export default function StationPhoto({ mode, station }) {
 const [failed, setFailed] = useState(false)
 // Two distinct mapped stations are both named Ammuguda. Only rail-30 is the
 // original station shown in the sourced photo; don't assign it to rail-45.
 const key = mode === 'train' && station.name === 'Ammuguda' ? station.id : station.name
 const photo = credits[mode]?.[key]
 const src = photo && images[`../assets/station-photos/${photo.path}`]
 if (!photo || !src) return <div className="metro-photo-placeholder">Station photo not available yet</div>
 if (failed) return <div className="metro-photo-placeholder" role="status">Station photo could not be loaded</div>
 return <figure className="metro-station-photo">
  <img src={src} alt={`${station.name} ${mode === 'metro' ? 'Metro' : 'railway'} station`} onError={() => setFailed(true)}/>
  <figcaption><a href={photo.source} target="_blank" rel="noopener noreferrer">{photo.title}</a> by {photo.author} · <a href={photo.licenseUrl} target="_blank" rel="noopener noreferrer">{photo.license}</a> · {photo.changes}</figcaption>
 </figure>
}
