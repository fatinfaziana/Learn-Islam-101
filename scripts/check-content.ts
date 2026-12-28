// Sanity checks for the guide's content. Run with `npm test`.
import { allReadings, duaTopics, guide, home, prayers, readings, sunnah, surahs, ui, wudu, zikirTopics } from '../src/lib/content'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import quran from '../src/data/quran-index.json'
import zones from '../src/data/zones.json'
import words from '../src/data/words.json'
import { zoneAt } from '../src/lib/place'
import { dayOfYear } from '../src/lib/solat'
import { buildPrayer } from '../src/lib/prayer'

const errors: string[] = []
const fail = (m: string) => errors.push(m)

const seen = new Set<string>()
for (const r of allReadings) {
  if (!r.arabic.trim()) fail(`${r.id}: missing Arabic`)
  if (!r.translit.trim()) fail(`${r.id}: missing transliteration`)
  if (!r.meaning.en.trim() || !r.meaning.ms.trim()) fail(`${r.id}: missing meaning in en or ms`)
  if (!r.title.en.trim() || !r.title.ms.trim()) fail(`${r.id}: missing title`)
  if (/\.\.\./.test(r.meaning.en + r.meaning.ms)) fail(`${r.id}: meaning is cut off with "..."`)
  for (const [k, v] of Object.entries({ note: r.note, source: r.source })) if (v && (!v.en?.trim() || !v.ms?.trim())) fail(`${r.id}: ${k} missing in en or ms`)
  if (r.review && !r.source) fail(`${r.id}: waiting for review but no source given`)
}
for (const r of allReadings) {
  if (seen.has(r.id)) fail(`duplicate id ${r.id}`)
  seen.add(r.id)
}
for (const s of wudu) if (s.reading && !readings.some((r) => r.id === s.reading)) fail(`wudu: unknown reading ${s.reading}`)
for (const s of sunnah) for (const rc of s.recite ?? []) for (const id of rc.surahs) if (!surahs.some((x) => x.id === id)) fail(`${s.id}: unknown surah ${id}`)
for (const p of prayers) {
  const rak = buildPrayer(p.id, p.rakaat)
  if (rak.length !== p.rakaat) fail(`${p.id}: wrong number of rak'ah`)
  if (!rak[rak.length - 1].steps.some((s) => s.reading?.id === 'r-salam')) fail(`${p.id}: no salam at the end`)
  for (const r of rak) if (r.steps.some((s) => s.reading?.id === 'r-takbir' && r.rakaat > 1)) fail(`${p.id}: Takbiratul Ihram used after rak'ah 1`)
}
if (JSON.stringify({ home, guide }).match(/@|mailto|whatsapp|phone/i)) fail('contact information found in content')
for (const [topic, list] of Object.entries(guide.videos)) for (const v of list) if (!/^[\w-]{11}$/.test(v.id) || v.seconds <= 0 || v.seconds > 1200) fail(`${topic}: bad video ${v.id}`)
for (const [k, v] of Object.entries(ui)) if (!v.en?.trim() || !v.ms?.trim()) fail(`ui.${k}: missing en or ms`)

// Quran: every surah and verse is there, in Arabic, rumi, English and Malay.
let verses = 0
for (const s of quran) {
  const file = `public/quran/${s.n}.json`
  if (!existsSync(file)) {
    fail(`${file} is missing`)
    continue
  }
  const d = JSON.parse(readFileSync(file, 'utf8')) as Record<string, string[]>
  for (const k of ['ar', 'tr', 'en', 'ms']) {
    if (d[k]?.length !== s.count) fail(`surah ${s.n}: ${d[k]?.length} ${k} verses instead of ${s.count}`)
    if (d[k]?.some((v) => !v.trim())) fail(`surah ${s.n}: empty ${k} verse`)
  }
  verses += d.ar.length
}
if (quran.length !== 114 || verses !== 6236) fail(`Quran has ${quran.length} surahs and ${verses} verses`)

// Prayer times: every saved year has every zone and every day, in the right order.
const years = readdirSync('public/solat').map(Number)
for (const year of years) for (const z of zones) {
  const file = `public/solat/${year}/${z.id}.json`
  if (!existsSync(file)) {
    fail(`${file} is missing`)
    continue
  }
  const d = JSON.parse(readFileSync(file, 'utf8')) as { days: number[][] }
  if (d.days.length !== dayOfYear({ y: year, m: 12, d: 31 }) + 1) fail(`${file}: ${d.days.length} days`)
  if (d.days.some((t) => t.length !== 6 || t.some((x, i) => x >= 1440 || (i > 0 && x <= t[i - 1])))) fail(`${file}: times out of order`)
}

// A topic can also show readings kept elsewhere: each of them must exist.
for (const topic of [...duaTopics, ...zikirTopics]) for (const id of topic.also ?? []) if (!allReadings.some((r) => r.id === id)) fail(`topic ${topic.id}: unknown reading ${id}`)
for (const topic of [...duaTopics, ...zikirTopics]) if (new Set(topic.also).size !== (topic.also ?? []).length || !topic.items.length) fail(`topic ${topic.id}: empty, or a reading is listed twice`)

// Dictionary: both languages, and every verse exists.
for (const w of words) {
  if (!w.def.en.trim() || !w.def.ms.trim() || !w.ar || !w.name) fail(`word ${w.id}: something is missing`)
  for (const at of w.at) {
    const [s, a] = at.split(':').map(Number)
    if (!quran[s - 1] || a < 1 || a > quran[s - 1].count) fail(`word ${w.id}: no verse ${at}`)
  }
}

// Automatic location: well-known towns must land in the zone JAKIM lists them in.
const map = JSON.parse(readFileSync('public/zones-map.json', 'utf8')) as Record<string, number[][]>
const towns: [string, number, number, string | null][] = [
  ['Kuala Lumpur', 3.147, 101.694, 'WLY01'], ['Putrajaya', 2.926, 101.696, 'WLY01'], ['Shah Alam', 3.073, 101.518, 'SGR01'],
  ['Klang', 3.044, 101.446, 'SGR03'], ['Kuala Selangor', 3.34, 101.25, 'SGR02'], ['Ipoh', 4.597, 101.09, 'PRK02'], ['Teluk Intan', 4.022, 101.021, 'PRK05'],
  ['Parit Buntar', 5.127, 100.493, 'PRK06'], ['George Town', 5.414, 100.329, 'PNG01'], ['Alor Setar', 6.124, 100.368, 'KDH01'], ['Langkawi', 6.32, 99.85, 'KDH06'],
  ['Kangar', 6.44, 100.198, 'PLS01'], ['Kota Bharu', 6.125, 102.238, 'KTN01'], ['Kuala Terengganu', 5.329, 103.137, 'TRG01'], ['Kuantan', 3.808, 103.326, 'PHG02'],
  ['Kuala Rompin', 2.8, 103.49, 'PHG07'], ['Johor Bahru', 1.492, 103.741, 'JHR02'], ['Batu Pahat', 1.85, 102.933, 'JHR04'], ['Melaka', 2.195, 102.249, 'MLK01'],
  ['Seremban', 2.726, 101.938, 'NGS03'], ['Kuching', 1.55, 110.34, 'SWK08'], ['Miri', 4.4, 113.99, 'SWK02'], ['Sibu', 2.29, 111.83, 'SWK04'],
  ['Kota Kinabalu', 5.98, 116.07, 'SBH07'], ['Sandakan', 5.84, 118.12, 'SBH01'], ['Tawau', 4.25, 117.89, 'SBH04'], ['Labuan', 5.28, 115.24, 'WLY02'],
  ['Singapore', 1.352, 103.82, null], ['Woodlands', 1.437, 103.786, null], ['Bandar Seri Begawan', 4.903, 114.94, null], ['Hat Yai', 7.008, 100.47, null],
]
for (const [name, lat, lon, zone] of towns) {
  const got = zoneAt(map, lat, lon, zone !== null)
  if (got !== zone) fail(`${name} is in ${got} instead of ${zone}`)
}
for (const id of Object.keys(map)) if (!zones.some((z) => z.id === id)) fail(`map zone ${id} is not a JAKIM zone`)

if (errors.length) {
  console.error(errors.join('\n'))
  process.exit(1)
}
console.log(`OK: ${allReadings.length} readings, ${prayers.length} prayers, ${sunnah.length} sunnah prayers, ${verses} Quran verses, ${words.length} dictionary words, JAKIM times for ${years.join(', ')} checked`)
