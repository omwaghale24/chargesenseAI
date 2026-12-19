import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowRight, ChevronsDown, Navigation, Pause, Play, Zap } from 'lucide-react'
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

function preferStill() {
  return matchMedia('(prefers-reduced-motion: reduce)').matches ||
    Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData)
}

export default function ChargingIntro() {
  const stage = useRef<HTMLDivElement>(null)
  const film = useRef<HTMLVideoElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const [phase, setPhase] = useState<Phase>(() => preferStill() ? 'complete' : 'welcome')
  const [source] = useState(() => matchMedia('(max-width: 760px)').matches ? mobile : desktop)
  const [paused, setPaused] = useState(false)
  const [waiting, setWaiting] = useState(false)
  const showCopy = phase === 'complete'
  const finish = useCallback(() => setPhase('complete'), [])

  useEffect(() => {
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    const change = () => { if (motion.matches) finish() }
    motion.addEventListener('change', change)
    return () => motion.removeEventListener('change', change)
  }, [finish])

  useLayoutEffect(() => {
    if (phase === 'complete') return
    const root = document.documentElement
    const handleScroll = () => {
      if (window.scrollY <= 0) return
      // Keep anchor links and keyboard navigation to content below the film usable.
      const focus = document.activeElement
      if (location.hash === '#portals' ||
          (focus instanceof HTMLElement && focus.closest('.charge-track ~ *'))) {
        finish()
      } else if (phase === 'welcome') {
        setPhase('movie')
      } else {
        window.scrollTo({ top: 0, behavior: 'instant' })
      }
    }
    if (phase === 'movie') {
      root.classList.add('charge-playing')
      window.scrollTo({ top: 0, behavior: 'instant' })
    }
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', handleScroll)
      root.classList.remove('charge-playing')
    }
  }, [phase, finish])

  const play = useCallback(() => {
    const movie = film.current
    if (!movie) return
    setWaiting(true)
    void movie.play().catch(error => {
      if (error.name === 'AbortError') return
      if (error.name === 'NotAllowedError') {
        setWaiting(false)
        setPaused(true)
      } else finish()
    })
  }, [finish])

  useEffect(() => {
    if (phase === 'movie') play()
  }, [phase, play])

  function updateFrame(movie: HTMLVideoElement) {
    if (!stage.current || !Number.isFinite(movie.duration)) return
    // The original station descent precedes the road shot by 2.6 seconds.
    const [position, height] = focusAt(movie.currentTime - 2.6)
    stage.current.style.setProperty('--focus', position + '%')
    stage.current.style.setProperty('--shot', height + 'vw')
    stage.current.style.setProperty('--progress', String(movie.currentTime / movie.duration))
  }

  return (
    <section className="charge-track" data-phase={phase} aria-label="ChargeSense AI">
      <div ref={stage} className="charge-stage" data-reveal={showCopy}>
        <div className="charge-scene" aria-hidden="true">
          {phase === 'movie' && (
            <video ref={film} className="charge-film" muted playsInline disablePictureInPicture
              src={source}
              onTimeUpdate={event => updateFrame(event.currentTarget)}
              onPlaying={() => { setPaused(false); setWaiting(false) }}
              onPause={() => { setPaused(true); setWaiting(false) }}
              onWaiting={() => setWaiting(true)} onEnded={finish} onError={finish} />
          )}
          {phase !== 'welcome' && <ChargingStill />}
        </div>
        <div className="charge-shade" aria-hidden="true" />
        {phase === 'welcome' && <>
          <Welcome />
          <button type="button" className="charge-scroll" onClick={() => setPhase('movie')}>
            Scroll to play <ChevronsDown size={24} />
          </button>
        </>}
        {!showCopy && <div className="charge-controls">
          {phase === 'movie' && <>
            <button type="button" onClick={() => paused ? play() : film.current?.pause()}>
              {paused ? <Play size={16} /> : <Pause size={16} />}
              {paused ? 'Play' : waiting ? 'Loading…' : 'Pause'}
            </button>
            <div className="charge-line"><i /></div>
          </>}
          <button type="button" className="charge-skip" onClick={() => {
            finish()
            requestAnimationFrame(() => title.current?.focus({ preventScroll: true }))
          }}>Skip intro <ChevronsDown size={16} /></button>
        </div>}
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
