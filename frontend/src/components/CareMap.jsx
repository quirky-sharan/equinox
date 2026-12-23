import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useEffect, useRef } from 'react'

const pin = (text, kind = '') => L.divIcon({ className: `pin ${kind}`, html: text, iconSize: kind.includes('me') ? [18, 18] : [30, 30] })

export default function CareMap({ center, places, active, onPick }) {
  const holder = useRef(null)
  const map = useRef(null)
  const markers = useRef({})

  useEffect(() => {
    map.current = L.map(holder.current, { scrollWheelZoom: false })
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · Powered by <a href="https://www.geoapify.com/">Geoapify</a>',
    }).addTo(map.current)
    return () => map.current.remove()
  }, [])

  useEffect(() => {
    const layer = L.layerGroup().addTo(map.current)
    L.marker([center.lat, center.lng], { icon: pin('', 'me'), interactive: false }).addTo(layer)
    markers.current = Object.fromEntries(places.map((p, i) => [p.id,
      L.marker([p.lat, p.lng], { icon: pin(String(i + 1)), title: p.name, alt: p.name }).on('click', () => onPick(p.id)).addTo(layer)]))
    map.current.fitBounds(L.latLngBounds([[center.lat, center.lng], ...places.slice(0, 8).map((p) => [p.lat, p.lng])]), { padding: [36, 36], maxZoom: 15 })
    return () => layer.remove()
  }, [center, places, onPick])

  useEffect(() => {
    places.forEach((p, i) => markers.current[p.id]?.setIcon(pin(String(i + 1), p.id === active ? 'on' : '')).setZIndexOffset(p.id === active ? 1000 : 0))
    const place = places.find((p) => p.id === active)
    if (place) map.current.panTo([place.lat, place.lng])
  }, [active, places])

  return <div ref={holder} className="map" role="region" aria-label="Map of places nearby" />
}
