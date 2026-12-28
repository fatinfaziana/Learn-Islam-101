import { useState } from 'react'
import { useApp } from '../context'
import { ui } from '../lib/content'
import { CITIES, PRAYERS } from '../lib/solat'
import { NAMES, useSolat } from '../lib/useSolat'
import zones from '../data/zones.json'
import { Card, Section } from './Layout'

const states = [...new Set(zones.map((z) => z.state))]

export default function SolatPage() {
  const { t } = useApp()
  const [offset, setOffset] = useState(0)
  const [geo, setGeo] = useState<'idle' | 'busy' | 'failed'>('idle')
  const { saved, setSaved, hanafi, setHanafi, zone, loading, shown, next, hhmm, date, countdown } = useSolat(offset)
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
    <Section title={t(ui.solatTitle)}>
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
            {countdown}
          </p>
        </Card>
      )}

      <div className="flex items-center justify-between gap-2">
        <button onClick={() => setOffset(offset - 1)} aria-label={t(ui.solatPrevDay)} className={button}>←</button>
        <button onClick={() => setOffset(0)} className="text-center font-semibold">
          {date}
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
