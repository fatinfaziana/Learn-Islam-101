import { useApp } from '../context'
import { ui } from '../lib/content'
import { PRAYERS } from '../lib/solat'
import { NAMES, useSolat } from '../lib/useSolat'

/** Today's prayer times in one row, for the top of the home page. */
export default function SolatBar() {
  const { t, go, where } = useApp()
  const { now, place, loading, shown, next, date, countdown, locale } = useSolat()
  // One row of six; with enlarged text on a phone, two rows of three so nothing is hidden or shrunk.
  const large = parseFloat(getComputedStyle(document.documentElement).fontSize) > 18
  const parts = (d: Date, seconds = false) => {
    const p = new Intl.DateTimeFormat(locale, { timeZone: place.tz, hour: 'numeric', minute: '2-digit', second: seconds ? '2-digit' : undefined, hour12: true }).formatToParts(d)
    const get = (type: string) => p.find((x) => x.type === type)?.value ?? ''
    return { time: [get('hour'), get('minute'), ...(seconds ? [get('second')] : [])].join(':'), half: get('dayPeriod') }
  }
  const clockNow = parts(now, true)
  return (
    <section aria-label={t(ui.solatTitle)} className="mt-5 rounded-2xl border border-primary bg-card p-4 shadow-lg">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <p className="font-semibold">{date}</p>
        <p className="text-2xl font-bold tabular-nums text-primary">
          {clockNow.time} <span className="text-sm">{clockNow.half}</span>
        </p>
      </div>
      <button onClick={() => go('solat')} className="mt-1 block max-w-full text-left text-sm text-muted-foreground">
        📍 {t(where.geo === 'busy' ? ui.solatLocating : place.name)} · <span className="font-semibold text-primary underline">{t(ui.solatChange)}</span>
      </button>
      <ul className={`mt-3 grid min-h-20 sm:grid-cols-6 sm:gap-1 ${large ? 'grid-cols-3 gap-1' : 'grid-cols-6'}`}>
        {!loading &&
          PRAYERS.map((id, i) => {
            const on = next?.id === id
            // After Isyak the next prayer is tomorrow's Subuh, so show that day's time for it.
            const { time, half } = parts(on ? next.at : shown.at[i])
            return (
              <li key={id} aria-current={on || undefined} className={`rounded-xl py-2 text-center ${on ? 'bg-primary text-primary-foreground' : ''}`}>
                <span className={`block ${large ? 'text-xs' : 'text-[min(0.75rem,3.1vw)]'} ${on ? 'font-bold' : 'text-muted-foreground'}`}>{t(NAMES[id])}</span>
                <span className={`block font-bold tabular-nums ${large ? 'text-lg' : 'text-[min(1.125rem,4.4vw)]'}`}>{time}</span>
                <span className="block text-xs">{half}</span>
              </li>
            )
          })}
      </ul>
      {!loading && (
        <div className="mt-2 flex flex-wrap justify-between gap-x-4 text-sm">
          {next && (
            <p>
              {t(ui.solatNext)}: <b className="text-primary">{t(NAMES[next.id])}</b> <span className="tabular-nums">{countdown}</span>
            </p>
          )}
          <p className={shown.official ? 'text-muted-foreground' : 'text-accent-foreground'} data-official={shown.official}>
            {t(shown.official ? ui.solatJakim : ui.solatEstimateShort)}
          </p>
        </div>
      )}
    </section>
  )
}
