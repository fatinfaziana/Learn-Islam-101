import { useEffect, useRef, useState } from 'react'
import { useApp } from '../context'
import { homeCard, ui } from '../lib/content'
import { useStored } from '../lib/hooks'
import surahs from '../data/quran-index.json'
import { Section } from './Layout'

interface SurahText {
  ar: string[]
  tr: string[]
  en: string[]
  ms: string[]
}

const BISMILLAH = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ'
const url = (n: number) => `${import.meta.env.BASE_URL}quran/${n}.json`
const arabicNumber = (n: number) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)])
// Tanzil's rumi writes the letter 'ain as AA, so it is shown as ‘ below.
const pill = 'rounded-full border border-border px-4 py-2 text-sm font-semibold text-primary'

/** Verse references are saved as "2-255". */
const parseRef = (ref?: string) => {
  const [s, v] = (ref ?? '').split('-').map(Number)
  const surah = surahs.find((x) => x.n === s)
  return surah ? { surah, verse: v >= 1 && v <= surah.count ? v : undefined } : null
}

export default function QuranPage({ param }: { param?: string }) {
  const at = parseRef(param)
  return at ? <Reader key={at.surah.n} n={at.surah.n} start={at.verse} /> : <SurahList />
}

function SurahList() {
  const { t, lang, go } = useApp()
  const [last] = useStored<string>('dpc-quran-last', '')
  const [marks] = useStored<string[]>('dpc-quran-marks', [])
  const [find, setFind] = useState('')
  const [offline, setOffline] = useState(false)
  useEffect(() => {
    // The service worker saves every surah on the first visit. Only say so once the files are really there.
    if (!('caches' in window)) return
    Promise.all(surahs.map((s) => caches.match(new URL(url(s.n), location.href).href, { ignoreSearch: true })))
      .then((all) => setOffline(all.every(Boolean)))
      .catch(() => {})
  }, [])
  const label = (ref: string) => {
    const r = parseRef(ref)
    return r ? `${r.surah.name} ${r.surah.n}:${r.verse ?? 1}` : ref
  }
  const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
  const list = surahs.filter((s) => !plain(find) || String(s.n) === find.trim() || plain(s.name).includes(plain(find)) || plain(s.en).includes(plain(find)))
  return (
    <Section title={t(homeCard('quran').title)}>
      <p className={`text-sm ${offline ? 'text-accent-foreground' : 'text-muted-foreground'}`}>{offline ? `✓ ${t(ui.quranOffline)}` : t(ui.quranSaving)}</p>
      {parseRef(last) && (
        <button onClick={() => go('quran', last)} className="w-full rounded-2xl border border-primary bg-card p-5 text-left">
          <span className="block text-sm text-muted-foreground">{t(ui.quranContinue)}</span>
          <span className="block font-display text-xl text-primary">{label(last)}</span>
        </button>
      )}
      {marks.length > 0 && (
        <div>
          <p className="mb-2 text-sm text-muted-foreground">{t(ui.quranMarks)}</p>
          <div className="flex flex-wrap gap-2">
            {marks.map((m) => (
              <button key={m} onClick={() => go('quran', m)} className={pill}>🔖 {label(m)}</button>
            ))}
          </div>
        </div>
      )}
      <input
        type="search"
        value={find}
        onChange={(e) => setFind(e.target.value)}
        placeholder={t(ui.quranFind)}
        aria-label={t(ui.quranFind)}
        className="w-full rounded-xl border border-input bg-card px-4 py-3 text-lg text-foreground"
      />
      <ul className="space-y-2">
        {list.map((s) => (
          <li key={s.n}>
            <button onClick={() => go('quran', String(s.n))} className="flex w-full items-center gap-4 rounded-xl border border-border bg-card p-4 text-left hover:border-primary">
              <span className="w-8 shrink-0 text-center font-bold text-accent-foreground">{s.n}</span>
              <span className="min-w-0 flex-1">
                <span className="block font-display text-lg text-primary">{s.name}</span>
                <span className="block text-sm text-muted-foreground">
                  {lang === 'en' ? `${s.en} · ` : ''}{t(s.makkah ? ui.quranMakkah : ui.quranMadinah)} · {s.count} {t(ui.quranVerses)}
                </span>
              </span>
              <span dir="rtl" lang="ar" className="font-quran text-2xl">{s.ar}</span>
            </button>
          </li>
        ))}
      </ul>
      {list.length === 0 && <p className="text-muted-foreground">{t(ui.quranNone)}</p>}
      <p className="text-xs text-muted-foreground">{t(ui.quranCredit)}</p>
    </Section>
  )
}

/** The words of one surah, from the copy saved on the phone when there is one. */
function useSurahText(n: number) {
  const [text, setText] = useState<SurahText | null>(null)
  const [failed, setFailed] = useState(false)
  const [tries, setTries] = useState(0)
  useEffect(() => {
    let live = true
    setFailed(false)
    fetch(url(n))
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: SurahText) => live && setText(d))
      .catch(() => live && setFailed(true))
    return () => {
      live = false
    }
  }, [n, tries])

  return { text, failed, retry: () => setTries((x) => x + 1) }
}

function Waiting({ failed, retry }: { failed: boolean; retry: () => void }) {
  const { t } = useApp()
  if (!failed) return <p className="text-muted-foreground">…</p>
  return (
    <div role="alert" className="space-y-3">
      <p>{t(ui.quranFailed)}</p>
      <button onClick={retry} className={pill}>{t(ui.quranRetry)}</button>
    </div>
  )
}

/** What the reader chose to see, and the verses they bookmarked. */
function useReading() {
  const [rumi, setRumi] = useStored('dpc-quran-rumi', true)
  const [meaning, setMeaning] = useStored('dpc-quran-meaning', true)
  const [marks, setMarks] = useStored<string[]>('dpc-quran-marks', [])
  const toggleMark = (ref: string) => setMarks((m) => (m.includes(ref) ? m.filter((x) => x !== ref) : [...m, ref]))
  return { rumi, setRumi, meaning, setMeaning, marks, toggleMark }
}
type Reading = ReturnType<typeof useReading>

function ShowToggles({ reading: r }: { reading: Reading }) {
  const { t } = useApp()
  const toggle = (on: boolean, set: (v: boolean) => void, label: string) => (
    <button onClick={() => set(!on)} aria-pressed={on} className={`rounded-full px-4 py-2 text-sm font-semibold ${on ? 'bg-primary text-primary-foreground' : 'border border-border text-muted-foreground'}`}>
      {label}
    </button>
  )
  return (
    <>
      {toggle(r.rumi, r.setRumi, t(ui.quranRumi))}
      {toggle(r.meaning, r.setMeaning, t(ui.quranMeaning))}
    </>
  )
}

function Verse({ n, v, text, reading }: { n: number; v: number; text: SurahText; reading: Reading }) {
  const { t, lang } = useApp()
  const s = surahs[n - 1]
  const juz = s.juz.find(([at]) => at === v)?.[1]
  const ref = `${n}-${v}`
  const marked = reading.marks.includes(ref)
  return (
    <li className="scroll-mt-4 rounded-2xl border border-border bg-card p-5">
      <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
        <span>
          {n}:{v}
          {juz && ` · ${t(ui.quranJuz)} ${juz}`}
          {s.sajda.includes(v) && ` · ۩ ${t(ui.quranSajda)}`}
        </span>
        <button
          onClick={() => reading.toggleMark(ref)}
          aria-pressed={marked}
          aria-label={`${t(marked ? ui.quranUnmark : ui.quranMark)} ${n}:${v}`}
          className={`text-xl leading-none ${marked ? '' : 'opacity-40'}`}
        >
          🔖
        </button>
      </div>
      <p dir="rtl" lang="ar" className="mt-3 font-quran text-3xl leading-[2.3]">
        {text.ar[v - 1]} <span className="text-primary">﴿{arabicNumber(v)}﴾</span>
      </p>
      {reading.rumi && <p lang="ar-Latn" className="mt-3 italic text-accent-foreground">{text.tr[v - 1].replace(/AA/g, '‘')}</p>}
      {reading.meaning && <p className="mt-2 text-muted-foreground">{text[lang][v - 1]}</p>}
    </li>
  )
}

const KAHF = 18
const KAHF_PARTS = { first: [1, 10], last: [101, 110] } as const

/** The first and last ten verses of Al-Kahf, on one page. */
export function KahfPage({ param }: { param?: string }) {
  const { t, go } = useApp()
  const { text, failed, retry } = useSurahText(KAHF)
  const reading = useReading()
  const part = param === 'last' ? 'last' : 'first'
  const [from, to] = KAHF_PARTS[part]
  return (
    <Section title={t(homeCard('kahf').title)}>
      <div className="rounded-2xl border border-border bg-card p-5 text-sm">
        <p>{t(ui.kahfNote)}</p>
        <p className="mt-2 text-muted-foreground">{t(ui.source)}: {t(ui.kahfSource)}</p>
        <p className="mt-1 font-semibold text-accent-foreground">⚠️ {t(ui.needsReview)}</p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {(['first', 'last'] as const).map((p) => (
          <button key={p} onClick={() => go('kahf', p)} aria-pressed={p === part} className={`rounded-xl px-3 py-3 font-semibold ${p === part ? 'bg-primary text-primary-foreground' : 'border border-border text-primary'}`}>
            {t(p === 'first' ? ui.kahfFirst : ui.kahfLast)}
            <span className="block text-sm font-normal">{KAHF}:{KAHF_PARTS[p].join('–')}</span>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <ShowToggles reading={reading} />
      </div>
      {part === 'first' && <p dir="rtl" lang="ar" className="text-center font-quran text-3xl leading-[2.2]">{BISMILLAH}</p>}
      {!text && <Waiting failed={failed} retry={retry} />}
      {text && (
        <ol start={from} className="space-y-3">
          {Array.from({ length: to - from + 1 }, (_, i) => <Verse key={from + i} n={KAHF} v={from + i} text={text} reading={reading} />)}
        </ol>
      )}
      <div className="flex flex-wrap gap-2">
        <button onClick={() => go('kahf', part === 'first' ? 'last' : 'first')} className={pill}>{t(part === 'first' ? ui.kahfLast : ui.kahfFirst)} →</button>
        <button onClick={() => go('quran', String(KAHF))} className={pill}>{t(ui.kahfWhole)}</button>
      </div>
      <p className="text-xs text-muted-foreground">{t(ui.quranCredit)}</p>
    </Section>
  )
}

function Reader({ n, start }: { n: number; start?: number }) {
  const { t, go } = useApp()
  const s = surahs[n - 1]
  const { text, failed, retry } = useSurahText(n)
  const reading = useReading()
  const [, setLast] = useStored<string>('dpc-quran-last', '')
  const list = useRef<HTMLOListElement>(null)

  useEffect(() => {
    if (!text) return
    if (start) list.current?.children[start - 1]?.scrollIntoView({ block: 'start' })
    // Remember the verse at the top of the screen, so reading can carry on from there.
    let timer = 0
    const save = () => {
      clearTimeout(timer)
      timer = window.setTimeout(() => {
        const items = [...(list.current?.children ?? [])]
        const i = items.findIndex((el) => el.getBoundingClientRect().bottom > 80)
        if (i >= 0) setLast(`${n}-${i + 1}`)
      }, 250)
    }
    save()
    window.addEventListener('scroll', save, { passive: true })
    return () => {
      clearTimeout(timer)
      window.removeEventListener('scroll', save)
    }
  }, [text, start, n, setLast])

  return (
    <Section title={`${s.n}. ${s.name}`}>
      <div className="flex flex-wrap items-center gap-2">
        <button onClick={() => go('quran')} className={pill}>☰ {t(ui.quranAll)}</button>
        <ShowToggles reading={reading} />
      </div>
      <p dir="rtl" lang="ar" className="text-center font-quran text-4xl leading-[2] text-primary">{s.ar}</p>
      {n !== 1 && n !== 9 && <p dir="rtl" lang="ar" className="text-center font-quran text-3xl leading-[2.2]">{BISMILLAH}</p>}
      {!text && <Waiting failed={failed} retry={retry} />}
      {text && (
        <ol ref={list} className="space-y-3">
          {text.ar.map((_, i) => <Verse key={i} n={n} v={i + 1} text={text} reading={reading} />)}
        </ol>
      )}
      <div className="flex justify-between gap-2">
        {n > 1 ? <button onClick={() => go('quran', String(n - 1))} className={pill}>← {surahs[n - 2].name}</button> : <span />}
        {n < 114 && <button onClick={() => go('quran', String(n + 1))} className={pill}>{surahs[n].name} →</button>}
      </div>
      <p className="text-xs text-muted-foreground">{t(ui.quranCredit)}</p>
    </Section>
  )
}
