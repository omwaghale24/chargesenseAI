import { useCallback, useEffect, useLayoutEffect, useRef, useState, type TouchEvent } from 'react'
import { ArrowRight, ChevronsDown, Navigation, Zap } from 'lucide-react'
import { Link } from 'react-router-dom'
import connected from '../assets/charging/connected.webp'
import desktop from '../assets/charging/intro-1920.mp4'
import mobile from '../assets/charging/intro-960.mp4'
import './ChargingIntro.css'

const stats = [
  ['142+', 'MPPKVVCL nodes'],
  ['8.4 MW', 'Clean grid power'],
  ['25k+', 'EV drivers'],
  ['₹16.2L', 'CO₂ offset value'],
]

const clamp = (value: number) => Math.max(0, Math.min(value, 1))

// Seconds, horizontal focus (%) and portrait shot height (vw). Pull back for
// the whole car and move closer again for the connector.
const camera = [
  [0, 45, 135], [0.9, 10, 135], [2.4, 5, 115], [3.1, 60, 98],
  [3.55, 95, 87], [5, 91, 69], [6.7, 25, 90], [7.8, 33, 135],
  [9.8, 57, 135], [11.6, 50, 120], [15.4, 50, 74],
]
function focusAt(time: number) {
  for (let i = 1; i < camera.length; i++) {
    const [end, to, height] = camera[i]
    if (time <= end) {
      const [start, from, initial] = camera[i - 1]
      const fraction = clamp((time - start) / (end - start))
      return [from + (to - from) * fraction, initial + (height - initial) * fraction]
    }
  }
  return [50, 74]
}

// The image and the moving light share the same coordinates at every crop.
function ChargingStill() {
  const cable = 'M 95 78 C 110 186 156 322 220 447 Q 255 535 333 533 C 378 540 373 434 445 438'
  return (
    <svg className="charge-last" viewBox="0 0 3840 2160" preserveAspectRatio="xMidYMid slice">
      <image href={connected} width="3840" height="2160" />
      <g transform="translate(960 732)" fill="none" strokeLinecap="round">
        <path d={cable} stroke="#101b21" strokeWidth="24" />
        <path className="charge-current" d={cable} pathLength="100" stroke="#c5ffec" strokeWidth="18" />
        <circle className="charge-socket" cx="474" cy="437" r="23" fill="#67ffbb" />
      </g>
    </svg>
  )
}

function Welcome() {
  return (
    <div className="charge-welcome">
      <svg viewBox="0 0 1440 700" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="current-color">
            <stop stopColor="#48bfff" />
            <stop offset=".48" stopColor="#79fbd0" />
            <stop offset="1" stopColor="#14f5ac" />
          </linearGradient>
        </defs>
        <g stroke="url(#current-color)" fill="none">
          {Array.from({ length: 18 }, (_, i) => (
            <path key={i} d={`M -10 ${448+i*8} C 260 ${700-i*10} 350 ${345+i*16} 720 ${510+i*3} S 1200 ${634-i*16} 1450 ${336+i*11}`} opacity={0.08 + i * 0.008} />
          ))}
          <path className="charge-spark" pathLength="100" d="M -10 512 C 260 620 350 473 720 534 S 1200 506 1450 424" />
        </g>
      </svg>
      <div className="charge-wordmark font-space">ChargeSense</div>
    </div>
  )
}

type Phase = 'welcome' | 'movie' | 'complete'
type Tap = { time: number; x: number; y: number }

const seenKey = 'chargesense.introSeen'
let seenInDocument = false

function initialPhase(): Phase {
  if (seenInDocument || location.hash === '#portals' ||
      matchMedia('(prefers-reduced-motion: reduce)').matches ||
      (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) {
    return 'complete'
  }
  // A full homepage reload starts a new intro. Returning via the router does not.
  const [navigation] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[]
  if (navigation?.type === 'reload' && new URL(navigation.name).pathname === '/') return 'welcome'
  try {
    if (sessionStorage.getItem(seenKey)) return 'complete'
  } catch {
    // The in-memory flag still covers route changes when storage is disabled.
  }
  return 'welcome'
}

export default function ChargingIntro() {
  const stage = useRef<HTMLDivElement>(null)
  const film = useRef<HTMLVideoElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const [phase, setPhase] = useState<Phase>(initialPhase)
  const [source] = useState(() => matchMedia('(max-width: 760px)').matches ? mobile : desktop)
  const [playing, setPlaying] = useState(false)
  const touchStart = useRef<Tap | null>(null)
  const lastTap = useRef<Tap | null>(null)
  const lastWheel = useRef(-Infinity)
  const lastScroll = useRef(-Infinity)
  const showCopy = phase === 'complete'
  const finish = useCallback(() => setPhase('complete'), [])
  const scrollForward = useCallback((time: number) => {
    if (phase === 'welcome') {
      setPhase('movie')
    } else if (time - lastScroll.current <= 900) {
      finish()
    } else {
      lastScroll.current = time
    }
  }, [phase, finish])

  useLayoutEffect(() => {
    // Count the first visit even if the visitor leaves before the movie ends.
    seenInDocument = true
    try {
      sessionStorage.setItem(seenKey, '1')
    } catch {
      // Storage can be unavailable in private browsing.
    }
  }, [])

  useLayoutEffect(() => {
    if (showCopy) return
    const root = document.documentElement
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey || event.deltaY <= Math.abs(event.deltaX)) return
      // Treat the stream of wheel events from a single trackpad swipe as one scroll.
      const gap = event.timeStamp - lastWheel.current
      lastWheel.current = event.timeStamp
      if (gap >= 120) scrollForward(event.timeStamp)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return
      if (event.key === 'Escape') {
        finish()
        requestAnimationFrame(() => title.current?.focus({ preventScroll: true }))
      } else if (['ArrowDown', 'PageDown', ' '].includes(event.key)) {
        if (event.target instanceof HTMLElement && event.target.closest('button, input, textarea, select')) return
        event.preventDefault()
        if (!event.repeat) scrollForward(event.timeStamp)
      }
    }
    const onScroll = () => {
      if (window.scrollY <= 0) return
      // A reload can restore the old offset after the first layout. Only leave
      // the intro for explicit navigation to an anchor or focus below the video.
      if (location.hash === '#portals' || document.activeElement?.closest('.charge-track ~ *')) {
        finish()
      } else {
        window.scrollTo({ top: 0, behavior: 'instant' })
      }
    }
    const onRestore = (event: PageTransitionEvent) => {
      if (event.persisted) finish()
    }
    // Lock before the first gesture so no frame exposes the following section.
    root.classList.add('charge-playing')
    onScroll()
    window.addEventListener('wheel', onWheel, { passive: true })
    window.addEventListener('keydown', onKey)
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('pageshow', onRestore)
    motion.addEventListener('change', finish)
    return () => {
      root.classList.remove('charge-playing')
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('pageshow', onRestore)
      motion.removeEventListener('change', finish)
    }
  }, [showCopy, finish, scrollForward])

  useEffect(() => {
    const movie = film.current
    if (!movie || phase !== 'movie') return
    const play = () => {
      if (!document.hidden && movie.paused && !movie.ended) void movie.play().catch(finish)
    }
    play()
    document.addEventListener('visibilitychange', play)
    return () => document.removeEventListener('visibilitychange', play)
  }, [phase, finish])

  function handleTouchStart(event: TouchEvent) {
    const { clientX: x, clientY: y } = event.touches[0]
    touchStart.current = event.touches.length === 1 ? { time: event.timeStamp, x, y } : null
  }

  function handleTouchMove(event: TouchEvent) {
    const start = touchStart.current
    if (!start) return
    const dx = start.x - event.touches[0].clientX
    const dy = start.y - event.touches[0].clientY
    if (Math.hypot(dx, dy) < 12) return
    touchStart.current = null
    lastTap.current = null
    if (dy > Math.abs(dx)) scrollForward(event.timeStamp)
  }

  function handleTouchEnd(event: TouchEvent) {
    const start = touchStart.current
    touchStart.current = null
    if (!start || event.timeStamp - start.time > 350) return
    const last = lastTap.current
    if (last && start.time - last.time < 400 && Math.hypot(start.x - last.x, start.y - last.y) < 40) {
      finish()
    }
    lastTap.current = start
  }

  function updateFrame(movie: HTMLVideoElement) {
    if (!stage.current || !Number.isFinite(movie.duration)) return
    // The original station descent precedes the road shot by 2.6 seconds.
    const [position, height] = focusAt(movie.currentTime - 2.6)
    stage.current.style.setProperty('--focus', position + '%')
    stage.current.style.setProperty('--shot', height + 'vw')
  }

  return (
    <section className="charge-track" data-phase={phase} aria-label="ChargeSense AI">
      <div ref={stage} className="charge-stage" data-reveal={showCopy}
        onDoubleClick={showCopy ? undefined : finish}
        onTouchStart={showCopy ? undefined : handleTouchStart}
        onTouchMove={showCopy ? undefined : handleTouchMove}
        onTouchEnd={showCopy ? undefined : handleTouchEnd}>
        <div className="charge-scene" aria-hidden="true">
          {phase === 'movie' && (
            <video ref={film} className="charge-film" muted playsInline disablePictureInPicture
              src={source}
              onTimeUpdate={event => updateFrame(event.currentTarget)}
              onPlaying={() => setPlaying(true)} onEnded={finish} onError={finish} />
          )}
          {phase !== 'welcome' && <ChargingStill />}
        </div>
        <div className="charge-shade" aria-hidden="true" />
        {!showCopy && !playing && <>
          <Welcome />
          <button type="button" className="charge-scroll" onClick={() => setPhase('movie')}>
            Scroll to play <ChevronsDown size={24} />
          </button>
        </>}
        {phase === 'movie' && (
          <span className="charge-skip-hint">Double-tap or scroll twice to skip</span>
        )}
        <div className="charge-content" inert={!showCopy}>
          <div className="charge-kicker"><i /> Indore · MPPKVVCL Smart Grid</div>
          <h1 ref={title} tabIndex={-1} className="font-space">
            <span>Smart EV Charging,</span>
            <span>Zero Grid Stress.</span>
          </h1>
          <p>Find a charging station, book a slot and plan your next electric journey across India.</p>
          <div className="charge-actions">
            <a href="#portals"><Zap size={17} /> View role portals <ArrowRight size={16} /></a>
            <Link to="/route-planner"><Navigation size={16} /> Highway route planner</Link>
          </div>
          <dl className="charge-stats">
            {stats.map(([value, label]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
          </dl>
        </div>
      </div>
    </section>
  )
}
