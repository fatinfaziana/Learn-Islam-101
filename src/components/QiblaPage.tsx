import { Coordinates, Qibla } from 'adhan'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useApp } from '../context'
import { ui } from '../lib/content'
import { resolve } from '../lib/place'
import { Card, Section } from './Layout'

type IosEvent = DeviceOrientationEvent & { webkitCompassHeading?: number; webkitCompassAccuracy?: number }
type IosOrientation = { requestPermission?: () => Promise<'granted' | 'denied'> }
type Status = 'ask' | 'waiting' | 'on' | 'none' | 'denied'

const POINTS = {
  en: ['north', 'north-north-east', 'north-east', 'east-north-east', 'east', 'east-south-east', 'south-east', 'south-south-east', 'south', 'south-south-west', 'south-west', 'west-south-west', 'west', 'west-north-west', 'north-west', 'north-north-west'],
  ms: ['utara', 'utara timur laut', 'timur laut', 'timur timur laut', 'timur', 'timur tenggara', 'tenggara', 'selatan tenggara', 'selatan', 'selatan barat daya', 'barat daya', 'barat barat daya', 'barat', 'barat barat laut', 'barat laut', 'utara barat laut'],
}
const LETTERS = { en: ['N', 'E', 'S', 'W'], ms: ['U', 'T', 'S', 'B'] }

/** Where the top of the phone points, in degrees clockwise from north. */
function useCompass() {
  const ios = typeof DeviceOrientationEvent === 'undefined' ? undefined : (DeviceOrientationEvent as unknown as IosOrientation)
  const [status, setStatus] = useState<Status>(ios?.requestPermission ? 'ask' : 'waiting')
  const [asked, setAsked] = useState(0)
  const [heading, setHeading] = useState<number | null>(null)
  const [flat, setFlat] = useState(true)
  const [poor, setPoor] = useState(false)

  useEffect(() => {
    // Always listen: many phones send readings without asking. iPhones only start after the button is tapped.
    const on = (e: Event) => {
      const o = e as IosEvent
      let h = o.webkitCompassHeading
      if (h === undefined && o.absolute && o.alpha !== null) h = 360 - o.alpha
      if (h === undefined || h === null || Number.isNaN(h)) return
      setHeading((h + (window.screen.orientation?.angle ?? 0)) % 360)
      setFlat(Math.abs(o.beta ?? 0) < 45 && Math.abs(o.gamma ?? 0) < 45)
      setPoor(o.webkitCompassAccuracy !== undefined && (o.webkitCompassAccuracy < 0 || o.webkitCompassAccuracy > 25))
      setStatus('on')
    }
    const type = 'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation'
    window.addEventListener(type, on)
    return () => window.removeEventListener(type, on)
  }, [asked])

  // Computers and some phones have no compass, and then no reading ever comes.
  useEffect(() => {
    if (status !== 'waiting') return
    const id = setTimeout(() => setStatus('none'), 3000)
    return () => clearTimeout(id)
  }, [status])

  const start = useCallback(() => {
    if (!ios?.requestPermission) return setStatus('waiting')
    ios.requestPermission().then((r) => {
      setStatus(r === 'granted' ? 'waiting' : 'denied')
      setAsked((n) => n + 1)
    }).catch(() => setStatus('denied'))
  }, [ios])
  return { status, heading, flat, poor, start }
}

export default function QiblaPage() {
  const { t, lang, go, where } = useApp()
  const { place } = resolve(where.saved)
  const qibla = Qibla(new Coordinates(place.lat, place.lon))
  const { status, heading, flat, poor, start } = useCompass()
  const live = status === 'on' && heading !== null

  // Keep turning the short way round, so the dial does not spin when passing north.
  const turn = useRef(0)
  const target = live ? -heading : 0
  turn.current += ((((target - turn.current) % 360) + 540) % 360) - 180
  const off = live ? ((qibla - heading + 540) % 360) - 180 : 180
  const facing = live && flat && Math.abs(off) <= 5
  const degrees = Math.round(qibla) % 360
  const point = POINTS[lang][Math.round(qibla / 22.5) % 16]

  return (
    <Section title={t(ui.qiblaTitle)}>
      <p className="text-muted-foreground">
        📍 {t(where.geo === 'busy' ? ui.solatLocating : place.name)} ·{' '}
        <button onClick={() => go('solat')} className="font-semibold text-primary underline">
          {t(ui.solatChange)}
        </button>
      </p>
      <Card tone={facing ? 'strong' : undefined}>
        <p className="text-center font-display text-2xl text-primary">
          {degrees}° · {point}
        </p>
        <svg viewBox="-110 -122 220 236" className="mx-auto mt-2 w-full max-w-xs" role="img" aria-label={`${t(ui.qiblaTitle)}: ${degrees}°, ${point}`}>
          <path d="M0 -120 l8 13 h-16 z" className={facing ? 'fill-primary' : 'fill-muted-foreground'} />
          <g data-turn={Math.round(turn.current)} style={{ transform: `rotate(${turn.current}deg)`, transition: 'transform 150ms linear' }}>
            <circle r="100" className={`fill-background ${facing ? 'stroke-primary' : 'stroke-border'}`} strokeWidth={facing ? 5 : 2} />
            {Array.from({ length: 36 }, (_, i) => (
              <line key={i} y1="-98" y2={i % 9 ? -92 : -86} transform={`rotate(${i * 10})`} className="stroke-muted-foreground" strokeWidth="1" />
            ))}
            {LETTERS[lang].map((l, i) => (
              <text key={l} y="-68" transform={`rotate(${i * 90})`} textAnchor="middle" className="fill-foreground font-bold" fontSize="15">
                {l}
              </text>
            ))}
            <g transform={`rotate(${qibla})`}>
              <path d="M0 -52 L9 0 H-9 Z" className="fill-primary" />
              <text y="-56" textAnchor="middle" fontSize="26">🕋</text>
            </g>
          </g>
          <circle r="6" className="fill-foreground" />
        </svg>
        <p role="status" className={`mt-3 text-center text-lg font-semibold ${facing ? 'text-primary' : ''}`}>
          {live
            ? !flat
              ? t(ui.qiblaFlat)
              : facing
                ? `✓ ${t(ui.qiblaFacing)}`
                : `${t(off > 0 ? ui.qiblaRight : ui.qiblaLeft)} ${Math.round(Math.abs(off))}°`
            : status === 'waiting'
              ? t(ui.qiblaWaiting)
              : status === 'ask'
                ? ''
                : t(status === 'denied' ? ui.qiblaDenied : ui.qiblaNone)}
        </p>
        {(status === 'ask' || status === 'denied') && (
          <button onClick={start} className="mx-auto mt-2 block rounded-full bg-primary px-6 py-3 font-bold text-primary-foreground">
            {t(ui.qiblaStart)}
          </button>
        )}
        {poor && <p className="mt-2 text-center text-sm text-accent-foreground">{t(ui.qiblaPoor)}</p>}
      </Card>
      <Card title={t(ui.qiblaHowTitle)}>
        <ol className="list-decimal space-y-2 pl-5 text-muted-foreground">
          {[ui.qiblaHow1, ui.qiblaHow2, ui.qiblaHow3].map((x) => (
            <li key={x.en}>{t(x)}</li>
          ))}
        </ol>
      </Card>
      <p className="text-sm text-muted-foreground">{t(ui.qiblaNote)}</p>
    </Section>
  )
}
