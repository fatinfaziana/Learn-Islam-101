import { CalculationMethod, Coordinates, HighLatitudeRule, Madhab, PrayerTimes, type CalculationParameters } from 'adhan'
import type { L } from '../types'

export const PRAYERS = ['subuh', 'syuruk', 'zohor', 'asar', 'maghrib', 'isyak'] as const
export type PrayerId = (typeof PRAYERS)[number]
export type Method = 'jakim' | 'mwl' | 'makkah' | 'egypt' | 'karachi' | 'isna' | 'singapore' | 'turkey'

export interface Place {
  name: L
  lat: number
  lon: number
  tz: string
  method: Method
}

export const CITIES: (Place & { id: string })[] = [
  { id: 'makkah', name: { en: 'Makkah', ms: 'Makkah' }, lat: 21.42, lon: 39.83, tz: 'Asia/Riyadh', method: 'makkah' },
  { id: 'madinah', name: { en: 'Madinah', ms: 'Madinah' }, lat: 24.47, lon: 39.61, tz: 'Asia/Riyadh', method: 'makkah' },
  { id: 'singapore', name: { en: 'Singapore', ms: 'Singapura' }, lat: 1.35, lon: 103.82, tz: 'Asia/Singapore', method: 'singapore' },
  { id: 'jakarta', name: { en: 'Jakarta', ms: 'Jakarta' }, lat: -6.2, lon: 106.82, tz: 'Asia/Jakarta', method: 'singapore' },
  { id: 'bandar', name: { en: 'Bandar Seri Begawan', ms: 'Bandar Seri Begawan' }, lat: 4.9, lon: 114.94, tz: 'Asia/Brunei', method: 'singapore' },
  { id: 'cairo', name: { en: 'Cairo', ms: 'Kaherah' }, lat: 30.04, lon: 31.24, tz: 'Africa/Cairo', method: 'egypt' },
  { id: 'istanbul', name: { en: 'Istanbul', ms: 'Istanbul' }, lat: 41.01, lon: 28.98, tz: 'Europe/Istanbul', method: 'turkey' },
  { id: 'karachi', name: { en: 'Karachi', ms: 'Karachi' }, lat: 24.86, lon: 67.01, tz: 'Asia/Karachi', method: 'karachi' },
  { id: 'london', name: { en: 'London', ms: 'London' }, lat: 51.51, lon: -0.13, tz: 'Europe/London', method: 'mwl' },
  { id: 'paris', name: { en: 'Paris', ms: 'Paris' }, lat: 48.86, lon: 2.35, tz: 'Europe/Paris', method: 'mwl' },
  { id: 'newyork', name: { en: 'New York', ms: 'New York' }, lat: 40.71, lon: -74.01, tz: 'America/New_York', method: 'isna' },
  { id: 'toronto', name: { en: 'Toronto', ms: 'Toronto' }, lat: 43.65, lon: -79.38, tz: 'America/Toronto', method: 'isna' },
  { id: 'sydney', name: { en: 'Sydney', ms: 'Sydney' }, lat: -33.87, lon: 151.21, tz: 'Australia/Sydney', method: 'mwl' },
  { id: 'melbourne', name: { en: 'Melbourne', ms: 'Melbourne' }, lat: -37.81, lon: 144.96, tz: 'Australia/Melbourne', method: 'mwl' },
  { id: 'tokyo', name: { en: 'Tokyo', ms: 'Tokyo' }, lat: 35.68, lon: 139.69, tz: 'Asia/Tokyo', method: 'mwl' },
]

const params = (m: Method): CalculationParameters => {
  switch (m) {
    case 'makkah': return CalculationMethod.UmmAlQura()
    case 'egypt': return CalculationMethod.Egyptian()
    case 'karachi': return CalculationMethod.Karachi()
    case 'isna': return CalculationMethod.NorthAmerica()
    case 'singapore': return CalculationMethod.Singapore()
    case 'turkey': return CalculationMethod.Turkey()
    case 'jakim': {
      const p = CalculationMethod.Other()
      p.fajrAngle = 18
      p.ishaAngle = 18
      // Compared with JAKIM's 2027 tables for all zones: keeps most estimates level with or just after the official time.
      p.adjustments = { fajr: 2, sunrise: 0, dhuhr: 2, asr: 2, maghrib: 2, isha: 2 }
      return p
    }
    default: return CalculationMethod.MuslimWorldLeague()
  }
}

/** A calendar day, with no time zone attached. */
export interface Day {
  y: number
  m: number
  d: number
}

/** The calendar day and the minutes since midnight that a clock in `tz` shows at `at`. */
export function clock(at: Date, tz: string): Day & { min: number } {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' })
      .formatToParts(at)
      .map((x) => [x.type, Number(x.value)]),
  )
  return { y: p.year, m: p.month, d: p.day, min: p.hour * 60 + p.minute }
}

export const addDays = ({ y, m, d }: Day, n: number): Day => {
  const t = new Date(Date.UTC(y, m - 1, d + n))
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }
}

export const dayOfYear = ({ y, m, d }: Day) => Math.round((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 1)) / 864e5)

/** Estimated times, worked out on the phone. */
export function calculate(place: Place, day: Day, hanafi = false): Date[] {
  const p = params(place.method)
  p.madhab = hanafi ? Madhab.Hanafi : Madhab.Shafi
  const at = new Coordinates(place.lat, place.lon)
  p.highLatitudeRule = HighLatitudeRule.recommended(at)
  const t = new PrayerTimes(at, new Date(day.y, day.m - 1, day.d), p)
  return [t.fajr, t.sunrise, t.dhuhr, t.asr, t.maghrib, t.isha]
}

/** One year of JAKIM times for a zone: minutes after midnight, one row for each day from 1 January. */
export interface Timetable {
  zone: string
  year: number
  days: number[][]
}

/** Official times for the day, or null when the saved timetable does not cover it. Malaysia is always UTC+8. */
export function fromTimetable(table: Timetable | null, day: Day): Date[] | null {
  const row = table && table.year === day.y ? table.days[dayOfYear(day)] : undefined
  if (!row || row.length !== PRAYERS.length) return null
  return row.map((min) => new Date(Date.UTC(day.y, day.m - 1, day.d, 0, min) - 8 * 36e5))
}

const cache = new Map<string, Promise<Timetable | null>>()
export function loadTimetable(zone: string, year: number): Promise<Timetable | null> {
  const key = `${year}/${zone}`
  let p = cache.get(key)
  if (!p) {
    p = fetch(`${import.meta.env.BASE_URL}solat/${key}.json`)
      .then((r) => (r.ok && r.headers.get('content-type')?.includes('json') ? (r.json() as Promise<Timetable>) : null))
      .catch(() => {
        cache.delete(key)
        return null
      })
    cache.set(key, p)
  }
  return p
}
