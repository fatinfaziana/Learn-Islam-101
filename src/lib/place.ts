import { useCallback, useEffect, useRef, useState } from 'react'
import zones from '../data/zones.json'
import { ui } from './content'
import { useStored } from './hooks'
import { CITIES, type Place } from './solat'

export interface Saved {
  id: string
  lat?: number
  lon?: number
}

export type GeoState = 'idle' | 'busy' | 'failed' | 'denied'

export interface PlaceState {
  saved: Saved
  /** Follow the phone's location every time the app opens. Off once someone picks a place by hand. */
  auto: boolean
  geo: GeoState
  locate: () => void
  choose: (id: string) => void
}

type ZoneMap = Record<string, number[][]>
const MALAYSIA = ['Asia/Kuala_Lumpur', 'Asia/Kuching']
const timeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone

/** The JAKIM zone that contains the point. Borders are simplified, so near the coast the closest zone is used. */
export function zoneAt(map: ZoneMap, lat: number, lon: number, inMalaysia: boolean): string | null {
  let near: string | null = null
  let best = 0.2 ** 2
  for (const [id, rings] of Object.entries(map))
    for (const r of rings) {
      let inside = false
      for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
        const [x1, y1, x2, y2] = [r[i], r[i + 1], r[j], r[j + 1]]
        if (y1 > lat !== y2 > lat && lon < ((x2 - x1) * (lat - y1)) / (y2 - y1) + x1) inside = !inside
        const d = (x1 - lon) ** 2 + (y1 - lat) ** 2
        if (d < best) {
          best = d
          near = id
        }
      }
      if (inside) return id
    }
  return inMalaysia ? near : null
}

async function toSaved(lat: number, lon: number): Promise<Saved> {
  // Two decimals is about 1 km: enough for prayer times and Kiblat, and it stays on this phone.
  const at = { lat: Number(lat.toFixed(2)), lon: Number(lon.toFixed(2)) }
  if (lat > 0.8 && lat < 7.6 && lon > 99.5 && lon < 119.5) {
    const map = (await fetch(`${import.meta.env.BASE_URL}zones-map.json`).then((r) => r.json())) as ZoneMap
    const zone = zoneAt(map, lat, lon, MALAYSIA.includes(timeZone()))
    if (zone) return { id: zone, ...at }
  }
  return { id: 'here', ...at }
}

export function usePlaceState(): PlaceState {
  const [saved, setSaved] = useStored<Saved>('dpc-solat-place', { id: 'WLY01' })
  const [auto, setAuto] = useStored('dpc-solat-auto', true)
  const [geo, setGeo] = useState<GeoState>('idle')
  const last = useRef(0)
  const wanted = useRef(auto)

  const find = useCallback(() => {
    if (!navigator.geolocation) return setGeo('failed')
    last.current = Date.now()
    setGeo('busy')
    navigator.geolocation.getCurrentPosition(
      (p) =>
        toSaved(p.coords.latitude, p.coords.longitude)
          .then((s) => {
            // Someone may have picked a place by hand while we were looking.
            if (wanted.current) setSaved(s)
            setGeo('idle')
          })
          .catch(() => setGeo('failed')),
      (e) => setGeo(e.code === e.PERMISSION_DENIED ? 'denied' : 'failed'),
      { timeout: 20000, maximumAge: 6e5 },
    )
  }, [setSaved])

  useEffect(() => {
    if (!auto) return
    find()
    // Phones keep the app open in the background, so look again when it comes back.
    const back = () => document.visibilityState === 'visible' && Date.now() - last.current > 6e5 && find()
    document.addEventListener('visibilitychange', back)
    return () => document.removeEventListener('visibilitychange', back)
  }, [auto, find])

  return {
    saved,
    auto,
    geo,
    locate: () => {
      wanted.current = true
      if (auto) find()
      else setAuto(true)
    },
    choose: (id) => {
      wanted.current = false
      setAuto(false)
      setGeo('idle')
      setSaved({ id })
    },
  }
}

export function resolve({ id, lat, lon }: Saved): { place: Place; zone?: string } {
  const zone = zones.find((z) => z.id === id)
  if (zone)
    return { zone: zone.id, place: { name: { en: zone.area, ms: zone.area }, lat: lat ?? zone.at[0], lon: lon ?? zone.at[1], tz: 'Asia/Kuala_Lumpur', method: 'jakim' } }
  const city = CITIES.find((c) => c.id === id)
  if (city) return { place: city }
  if (id === 'here' && lat !== undefined && lon !== undefined) {
    const tz = timeZone()
    return { place: { name: ui.solatHere, lat, lon, tz, method: CITIES.find((c) => c.tz === tz)?.method ?? 'mwl' } }
  }
  return resolve({ id: 'WLY01' })
}
