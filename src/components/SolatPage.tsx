import { useEffect, useState } from 'react'
import { useApp } from '../context'
import { homeCard, ui } from '../lib/content'
import { useStored } from '../lib/hooks'
import { addDays, calculate, CITIES, clock, fromTimetable, loadTimetable, PRAYERS, type Day, type Place, type PrayerId, type Timetable } from '../lib/solat'
import zones from '../data/zones.json'
import type { L } from '../types'
import { Card, Section } from './Layout'

const NAMES: Record<PrayerId, L> = {
  subuh: { en: 'Fajr', ms: 'Subuh' },
  syuruk: { en: 'Sunrise', ms: 'Syuruk' },
  zohor: { en: 'Dhuhr', ms: 'Zohor' },
  asar: { en: 'Asr', ms: 'Asar' },
  maghrib: { en: 'Maghrib', ms: 'Maghrib' },
  isyak: { en: 'Isha', ms: 'Isyak' },
}
const states = [...new Set(zones.map((z) => z.state))]

interface Saved {
  id: string
  lat?: number
  lon?: number
}

function resolve({ id, lat, lon }: Saved): { place: Place; zone?: string } {
  const zone = zones.find((z) => z.id === id)
  if (zone) return { zone: zone.id, place: { name: { en: zone.area, ms: zone.area }, lat: zone.at[0], lon: zone.at[1], tz: 'Asia/Kuala_Lumpur', method: 'jakim' } }
  const city = CITIES.find((c) => c.id === id)
  if (city) return { place: city }
  if (id === 'here' && lat !== undefined && lon !== undefined)
    return { place: { name: ui.solatHere, lat, lon, tz: Intl.DateTimeFormat().resolvedOptions().timeZone, method: 'mwl' } }
  return resolve({ id: 'WLY01' })
}

export default function SolatPage() {
  const { t, lang } = useApp()
  const [saved, setSaved] = useStored<Saved>('dpc-solat-place', { id: 'WLY01' })
  const [hanafi, setHanafi] = useStored('dpc-solat-hanafi', false)
  const [now, setNow] = useState(() => new Date())
  const [offset, setOffset] = useState(0)
  const [tables, setTables] = useState<Record<string, Timetable | null>>({})
  const [geo, setGeo] = useState<'idle' | 'busy' | 'failed'>('idle')
  const { place, zone } = resolve(saved)

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])

  const today = clock(now, place.tz)
  const day = addDays(today, offset)
  const years = [...new Set([today.y, day.y, addDays(today, 1).y])].join()
  useEffect(() => {
    if (!zone) return
    let live = true
    for (const y of years.split(',').map(Number))
      loadTimetable(zone, y).then((x) => live && setTables((all) => ({ ...all, [`${zone}/${y}`]: x })))
    return () => {
      live = false
    }
  }, [zone, years])

  const timesFor = (d: Day) => {
    const official = zone ? fromTimetable(tables[`${zone}/${d.y}`] ?? null, d) : null
    return { official: !!official, at: official ?? calculate(place, d, !zone && hanafi) }
  }
  const loading = !!zone && !(`${zone}/${day.y}` in tables)
  const shown = timesFor(day)
  const next = [0, 1]
    .flatMap((n) => timesFor(addDays(today, n)).at.map((at, i) => ({ at, id: PRAYERS[i] })))
    .find((x) => x.id !== 'syuruk' && x.at > now)

  const locale = lang === 'ms' ? 'ms-MY' : 'en-GB'
  const hhmm = (d: Date) => new Intl.DateTimeFormat(locale, { timeZone: place.tz, hour: 'numeric', minute: '2-digit', hour12: true }).format(d)
  const left = next ? Math.max(0, Math.floor((next.at.getTime() - now.getTime()) / 1000)) : 0
  const pad = (n: number) => String(n).padStart(2, '0')
  const button = 'rounded-full border border-border px-4 py-2 text-sm font-semibold text-primary'

  const locate = () => {
    if (!navigator.geolocation) return setGeo('failed')
    setGeo('busy')
    navigator.geolocation.getCurrentPosition(
      (p) => {
        // Two decimals is about 1 km: enough for prayer times, and it stays on this phone.
        setSaved({ id: 'here', lat: Number(p.coords.latitude.toFixed(2)), lon: Number(p.coords.longitude.toFixed(2)) })
        setGeo('idle')
      },
      () => setGeo('failed'),
      { timeout: 20000, maximumAge: 6e5 },
    )
  }

  return (
    <Section title={t(homeCard('solat').title)}>
      <label className="block">
        <span className="mb-2 block text-sm text-muted-foreground">{t(ui.solatPlace)}</span>
        <select
          value={saved.id}
          onChange={(e) => setSaved({ id: e.target.value })}
          className="w-full rounded-xl border border-input bg-card px-4 py-3 text-lg text-foreground"
        >
          {saved.id === 'here' && <option value="here">{t(ui.solatHere)}</option>}
          {states.map((s) => (
            <optgroup key={s} label={s}>
              {zones.filter((z) => z.state === s).map((z) => (
                <option key={z.id} value={z.id}>
                  {z.id} · {z.area}
                </option>
              ))}
            </optgroup>
          ))}
          <optgroup label={t(ui.solatOther)}>
            {CITIES.map((c) => (
              <option key={c.id} value={c.id}>
                {t(c.name)}
              </option>
            ))}
          </optgroup>
        </select>
      </label>
      <button onClick={locate} disabled={geo === 'busy'} className={button}>
        📍 {t(geo === 'busy' ? ui.solatLocating : ui.solatLocate)}
      </button>
      {geo === 'failed' && <p role="alert" className="text-sm text-accent-foreground">{t(ui.solatLocateFailed)}</p>}

      {next && !loading && (
        <Card tone="strong">
          <p className="text-sm text-muted-foreground">{t(ui.solatNext)}</p>
          <p className="font-display text-2xl text-primary">
            {t(NAMES[next.id])} · {hhmm(next.at)}
          </p>
          <p className="mt-1 text-3xl font-bold tabular-nums" role="timer">
            {pad(Math.floor(left / 3600))}:{pad(Math.floor(left / 60) % 60)}:{pad(left % 60)}
          </p>
        </Card>
      )}

      <div className="flex items-center justify-between gap-2">
        <button onClick={() => setOffset(offset - 1)} aria-label={t(ui.solatPrevDay)} className={button}>←</button>
        <button onClick={() => setOffset(0)} className="text-center font-semibold">
          {new Intl.DateTimeFormat(locale, { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(Date.UTC(day.y, day.m - 1, day.d)))}
        </button>
        <button onClick={() => setOffset(offset + 1)} aria-label={t(ui.solatNextDay)} className={button}>→</button>
      </div>

      {!loading && (
        <>
          <ul className="overflow-hidden rounded-2xl border border-border bg-card">
            {PRAYERS.map((id, i) => {
              const on = next?.id === id && next.at.getTime() === shown.at[i].getTime()
              return (
                <li key={id} aria-current={on || undefined} className={`flex justify-between border-b border-border px-5 py-3 text-lg last:border-0 ${on ? 'bg-accent font-bold text-accent-foreground' : id === 'syuruk' ? 'text-muted-foreground' : ''}`}>
                  <span>{t(NAMES[id])}</span>
                  <span className="tabular-nums">{hhmm(shown.at[i])}</span>
                </li>
              )
            })}
          </ul>
          <p className={`text-sm ${shown.official ? 'text-muted-foreground' : 'font-semibold text-accent-foreground'}`} data-official={shown.official}>
            {shown.official ? `✓ ${t(ui.solatOfficial)}` : `⚠️ ${t(zone ? ui.solatEstimateZone : ui.solatEstimate)}`}
          </p>
        </>
      )}
      {!zone && (
        <label className="flex items-center gap-3 text-sm">
          <input type="checkbox" checked={hanafi} onChange={(e) => setHanafi(e.target.checked)} className="h-5 w-5" />
          {t(ui.solatHanafi)}
        </label>
      )}
      <p className="text-sm text-muted-foreground">{t(ui.solatNoAlarm)}</p>
    </Section>
  )
}
