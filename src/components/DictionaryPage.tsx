import { useEffect, useState } from 'react'
import { useApp } from '../context'
import quran from '../data/quran-index.json'
import raw from '../data/words.json'
import { guide, homeCard, ui } from '../lib/content'
import type { L } from '../types'
import { Card, Section } from './Layout'

interface Word {
  id: string
  ar: string
  name: string
  def: L
  group: string
  use: string
  also?: boolean
  root: string
  count: number
  at: string[]
}
const words = raw as Word[]

const GROUPS: { id: string; name: L }[] = [
  { id: 'light', name: { en: 'Light & sky', ms: 'Cahaya & langit' } },
  { id: 'faith', name: { en: 'Faith', ms: 'Iman' } },
  { id: 'good', name: { en: 'Good character', ms: 'Akhlak mulia' } },
  { id: 'kind', name: { en: 'Love & kindness', ms: 'Kasih sayang' } },
  { id: 'joy', name: { en: 'Peace & joy', ms: 'Tenang & gembira' } },
  { id: 'know', name: { en: 'Knowledge', ms: 'Ilmu' } },
  { id: 'strong', name: { en: 'Honour & success', ms: 'Mulia & berjaya' } },
  { id: 'heaven', name: { en: 'Paradise', ms: 'Syurga' } },
  { id: 'nature', name: { en: 'Nature & beauty', ms: 'Alam & keindahan' } },
  { id: 'people', name: { en: 'Prophets, people & places', ms: 'Nabi, tokoh & tempat' } },
  { id: 'allah', name: { en: 'Names of Allah', ms: 'Nama-nama Allah' } },
  { id: 'hard', name: { en: 'Hard meanings', ms: 'Maksud yang berat' } },
]

/** Compare names without capitals, spaces or marks, and Arabic without its vowel marks. */
const plain = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640'’‘-]/g, '').replace(/[أإآٱ]/g, 'ا')

type Verses = { en: string[]; ms: string[] }
const load = (n: string): Promise<Verses> => fetch(`${import.meta.env.BASE_URL}quran/${n}.json`).then((r) => r.json())

function Verse({ at }: { at: string }) {
  const { t, lang, go } = useApp()
  const [s, a] = at.split(':')
  const [text, setText] = useState('')
  useEffect(() => {
    let on = true
    load(s).then((d) => on && setText(d[lang][Number(a) - 1])).catch(() => {})
    return () => {
      on = false
    }
  }, [s, a, lang])
  return (
    <div className="rounded-xl border border-border p-4">
      <p>{text || '…'}</p>
      <button onClick={() => go('quran', `${s}-${a}`)} className="mt-2 font-semibold text-primary underline">
        {quran[Number(s) - 1].name} {at} · {t(ui.dictOpen)}
      </button>
    </div>
  )
}

const USE: Record<string, L> = { g: ui.dictGirl, b: ui.dictBoy, u: ui.dictEither }

function WordCard({ w, open, toggle }: { w: Word; open: boolean; toggle: () => void }) {
  const { t, go } = useApp()
  return (
    <li className={`rounded-2xl border bg-card ${open ? 'border-primary' : 'border-border'}`}>
      <button onClick={toggle} aria-expanded={open} className="flex w-full items-center justify-between gap-4 p-4 text-left">
        <span>
          <span className="block font-display text-xl text-primary">{w.name}</span>
          <span className="block">{t(w.def)}</span>
          {USE[w.use] && <span className="mt-1 block text-sm text-muted-foreground">{t(USE[w.use])}</span>}
        </span>
        <span lang="ar" dir="rtl" className="shrink-0 font-quran text-3xl leading-loose">
          {w.ar}
        </span>
      </button>
      {open && (
        <div className="space-y-3 px-4 pb-4">
          {(w.use === 'a' || w.use === 'x' || w.also) && (
            <p className="rounded-xl bg-accent p-3 text-sm text-accent-foreground">
              {t(w.use === 'a' ? ui.dictAllah : w.use === 'x' ? ui.dictHard : ui.dictAlso)}
            </p>
          )}
          <p className="text-sm text-muted-foreground">
            {w.root && (
              <>
                {t(ui.dictRoot)}: <span lang="ar" dir="rtl" className="font-quran text-lg text-foreground">{w.root}</span> ·{' '}
              </>
            )}
            {t(ui.dictCount)}: {w.count}
          </p>
          <Verse at={w.at[0]} />
          {w.at.length > 1 && (
            <p className="flex flex-wrap items-center gap-2 text-sm">
              {t(ui.dictMore)}:
              {w.at.slice(1).map((x) => (
                <button key={x} onClick={() => go('quran', x.replace(':', '-'))} className="rounded-full border border-border px-3 py-1 font-semibold text-primary">
                  {x}
                </button>
              ))}
            </p>
          )}
        </div>
      )}
    </li>
  )
}

export default function DictionaryPage({ param }: { param?: string }) {
  const { t, lang } = useApp()
  const [tab, setTab] = useState<'quran' | 'prayer'>(param === 'prayer' ? 'prayer' : 'quran')
  const [q, setQ] = useState('')
  const [group, setGroup] = useState('')
  const [use, setUse] = useState('')
  const [open, setOpen] = useState<string>()
  const find = plain(q.trim())
  const shown = words
    .filter((w) => (!group || w.group === group) && (!use || w.use === use || w.use === 'u'))
    .map((w) => {
      // Names that start with the search come first, then other matches in the name, then the meaning.
      const names = plain(w.name).split(/ ?\/ ?/)
      const score = !find || names.some((n) => n.startsWith(find)) ? 0 : names.some((n) => n.includes(find)) || plain(w.ar).includes(find) ? 1 : plain(`${w.def.en} ${w.def.ms}`).includes(find) ? 2 : 9
      return { w, score }
    })
    .filter((x) => x.score < 9)
    .sort((a, b) => a.score - b.score)
    .map((x) => x.w)
  const terms = guide.glossary.filter((g) => plain(`${g.term} ${g.ms} ${g.def.en} ${g.def.ms}`).includes(find))
  const chip = (on: boolean) => `rounded-full border px-4 py-2 text-sm font-semibold ${on ? 'border-primary bg-primary text-primary-foreground' : 'border-border text-primary'}`

  return (
    <Section title={t(homeCard('glossary').title)}>
      <div className="grid grid-cols-2 gap-2" role="group" aria-label={t(homeCard('glossary').title)}>
        {(['quran', 'prayer'] as const).map((x) => (
          <button key={x} onClick={() => setTab(x)} aria-pressed={tab === x} className={chip(tab === x)}>
            {t(x === 'quran' ? ui.dictQuran : ui.dictPrayer)}
          </button>
        ))}
      </div>
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={t(ui.dictSearch)}
        aria-label={t(ui.dictSearch)}
        className="w-full rounded-xl border border-input bg-card px-4 py-3 text-lg"
      />
      {tab === 'prayer' ? (
        <dl className="space-y-3">
          {terms.map((g) => (
            <div key={g.term} className="rounded-xl bg-card p-4">
              <dt className="font-display text-lg text-primary">{lang === 'ms' ? g.ms : g.term}</dt>
              <dd className="mt-1 text-muted-foreground">{t(g.def)}</dd>
            </div>
          ))}
          {terms.length === 0 && <p className="text-muted-foreground">{t(ui.dictNoTerm)}</p>}
        </dl>
      ) : (
        <>
          <div className="flex flex-wrap gap-2" role="group" aria-label={t(ui.dictNames)}>
            {(['', 'g', 'b'] as const).map((x) => (
              <button key={x} onClick={() => setUse(x)} aria-pressed={use === x} className={chip(use === x)}>
                {t(x === '' ? ui.dictAll : x === 'g' ? ui.dictGirls : ui.dictBoys)}
              </button>
            ))}
          </div>
          <label className="block">
            <span className="mb-2 block text-sm text-muted-foreground">{t(ui.dictGroup)}</span>
            <select value={group} onChange={(e) => setGroup(e.target.value)} className="w-full rounded-xl border border-input bg-card px-4 py-3 text-lg text-foreground">
              <option value="">{t(ui.dictAll)}</option>
              {GROUPS.filter((g) => !use || (g.id !== 'allah' && g.id !== 'hard')).map((g) => (
                <option key={g.id} value={g.id}>
                  {t(g.name)}
                </option>
              ))}
            </select>
          </label>
          <p className="text-sm text-muted-foreground" role="status">
            {shown.length} {t(ui.dictWords)}
          </p>
          <ul className="space-y-3">
            {shown.map((w) => (
              <WordCard key={w.id} w={w} open={open === w.id} toggle={() => setOpen(open === w.id ? undefined : w.id)} />
            ))}
          </ul>
          {shown.length === 0 && <p>{t(ui.dictNone)}</p>}
          <Card title={t(ui.dictTipsTitle)}>
            <ul className="list-disc space-y-2 pl-5 text-muted-foreground">
              {[ui.dictTip1, ui.dictTip2, ui.dictTip3].map((x) => (
                <li key={x.en}>{t(x)}</li>
              ))}
            </ul>
          </Card>
          <p className="text-sm text-accent-foreground">{t(ui.dictCheck)}</p>
          <p className="text-sm text-muted-foreground">
            {t(ui.dictSource)}{' '}
            <a href="http://corpus.quran.com" target="_blank" rel="noopener noreferrer" className="text-primary underline">
              corpus.quran.com
            </a>
          </p>
        </>
      )}
    </Section>
  )
}
