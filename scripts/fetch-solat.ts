// Save the official JAKIM timetable for one year. Run each December: npm run solat -- 2028
import { mkdirSync, writeFileSync } from 'node:fs'
import zones from '../src/data/zones.json'

const year = Number(process.argv[2])
if (!(year > 2020 && year < 2100)) throw new Error('Give a year, for example: npm run solat -- 2028')
const total = (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / 864e5
const KEYS = ['fajr', 'syuruk', 'dhuhr', 'asr', 'maghrib', 'isha'] as const
// JAKIM writes some months in Malay (Mac, Mei, Ogos, Okt, Dis).
const MONTHS = [['jan'], ['feb'], ['mar', 'mac'], ['apr'], ['may', 'mei'], ['jun'], ['jul'], ['aug', 'ogo'], ['sep'], ['oct', 'okt'], ['nov'], ['dec', 'dis']]
type Row = Record<(typeof KEYS)[number] | 'date', string>

const ready: [string, number[][]][] = []
for (const { id } of zones) {
  const r = await fetch(`https://www.e-solat.gov.my/index.php?r=esolatApi/takwimsolat&period=duration&zone=${id}`, {
    method: 'POST',
    body: new URLSearchParams({ datestart: `${year}-01-01`, dateend: `${year}-12-31` }),
  })
  if (!r.ok) throw new Error(`${id}: HTTP ${r.status}`)
  const rows = ((await r.json()) as { prayerTime?: Row[] }).prayerTime ?? []
  if (rows.length !== total) throw new Error(`${id}: ${rows.length} days instead of ${total}. JAKIM may not have published ${year} yet.`)
  const days = rows.map((row, i) => {
    const [d, m, y] = row.date.split('-')
    const month = MONTHS.findIndex((names) => names.includes(m.toLowerCase().slice(0, 3)))
    if (Date.UTC(Number(y), month, Number(d)) !== Date.UTC(year, 0, 1 + i)) throw new Error(`${id}: unexpected date ${row.date}`)
    const t = KEYS.map((k) => {
      const [h, min] = row[k].split(':').map(Number)
      return h * 60 + min
    })
    if (t.some((x, j) => !Number.isFinite(x) || x >= 1440 || (j > 0 && x <= t[j - 1]))) throw new Error(`${id}: bad times on ${row.date}`)
    return t
  })
  ready.push([id, days])
  await new Promise((ok) => setTimeout(ok, 500))
}
// Write only once every zone is complete, so a failed run never leaves half a year behind.
mkdirSync(`public/solat/${year}`, { recursive: true })
for (const [zone, days] of ready) writeFileSync(`public/solat/${year}/${zone}.json`, JSON.stringify({ zone, year, days }))
console.log(`Saved ${ready.length} zones for ${year}`)
