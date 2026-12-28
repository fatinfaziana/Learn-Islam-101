import { useEffect, useState } from 'react'
import { useApp } from '../context'
import type { L } from '../types'
import { useStored } from './hooks'
import { resolve } from './place'
import { addDays, calculate, clock, fromTimetable, loadTimetable, PRAYERS, type Day, type PrayerId, type Timetable } from './solat'

export const NAMES: Record<PrayerId, L> = {
  subuh: { en: 'Fajr', ms: 'Subuh' },
  syuruk: { en: 'Sunrise', ms: 'Syuruk' },
  zohor: { en: 'Dhuhr', ms: 'Zohor' },
  asar: { en: 'Asr', ms: 'Asar' },
  maghrib: { en: 'Maghrib', ms: 'Maghrib' },
  isyak: { en: 'Isha', ms: 'Isyak' },
}

/** Prayer times for the saved place, kept up to date every second. `offset` is the number of days from today. */
export function useSolat(offset = 0) {
  const { lang, where } = useApp()
  const [hanafi, setHanafi] = useStored('dpc-solat-hanafi', false)
  const [now, setNow] = useState(() => new Date())
  const [tables, setTables] = useState<Record<string, Timetable | null>>({})
  const { place, zone } = resolve(where.saved)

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
  const date = new Intl.DateTimeFormat(locale, { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(Date.UTC(day.y, day.m - 1, day.d)))
  const countdown = `${pad(Math.floor(left / 3600))}:${pad(Math.floor(left / 60) % 60)}:${pad(left % 60)}`
  return { hanafi, setHanafi, now, place, zone, loading, shown, next, hhmm, date, countdown, locale }
}
