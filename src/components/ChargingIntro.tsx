import { useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowRight, ChevronsDown, Navigation, Zap } from 'lucide-react'
import { Link } from 'react-router-dom'
import arrival from '../assets/charging/arrival.webp'
import ready from '../assets/charging/ready.webp'
import connected from '../assets/charging/connected.webp'
import station from '../assets/charging/station.mp4'
import drive from '../assets/charging/charge-1600.mp4'
import driveSmall from '../assets/charging/charge-896.mp4'
import './ChargingIntro.css'

// The supplied render is split at 2.6 s. The station has landed, just before
// the camera turns to the road. The last part of the scroll holds the copy.
const REVEAL = 0.8
const chapters = ['Station ready', 'EV arriving', 'Plugging in', 'Charging']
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

export default function ChargingIntro() {
  const track = useRef<HTMLElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const arrivalVideo = useRef<HTMLVideoElement>(null)
  const scrollVideo = useRef<HTMLVideoElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const [chapter, setChapter] = useState(0)
  const [landed, setLanded] = useState(false)
  const [revealed, setRevealed] = useState(false)
  const [still, setStill] = useState(() =>
    matchMedia('(prefers-reduced-motion: reduce)').matches ||
    Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData)
  )

  useEffect(() => {
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    const change = () => setStill(motion.matches)
    motion.addEventListener('change', change)
    return () => motion.removeEventListener('change', change)
  }, [])

  useEffect(() => {
    const section = track.current!
    const panel = stage.current!
    const opening = arrivalVideo.current
    const film = scrollVideo.current
    if (still || !opening || !film) return

    let disposed = false
    let settled = false
    let loaded = false
    let lastChapter = 0
    let target = 0
    let current = 0
    let frame = 0
    let previousTime = 0
    let start = 0
    let span = 1

    function finishArrival() {
      if (disposed || settled) return
      settled = true
      opening!.pause()
      setLanded(true)
    }

    function seek() {
      if (!film || film.readyState < 1 || film.seeking || !Number.isFinite(film.duration)) return
      const time = Math.min(film.duration - 1 / 30, current / REVEAL * film.duration)
      if (Math.abs(film.currentTime - time) > 1 / 60) film.currentTime = time
    }

    function showFrame() {
      if (!film || disposed) return
      const [position, height] = focusAt(film.currentTime)
      panel.style.setProperty('--focus', position + '%')
      panel.style.setProperty('--shot', height + 'vw')
      panel.dataset.playing = 'true'
      seek()
    }

    function paint(time: number) {
      const dt = Math.min(64, time - previousTime || 16)
      previousTime = time
      // Smooth discrete mouse wheel steps without taking over native scrolling.
      current += (target - current) * (1 - Math.exp(-dt / 95))
      if (Math.abs(target - current) < 0.0008) current = target
      const seconds = clamp(current / REVEAL) * 15.4
      const next = seconds < 2.7 ? 0 : seconds < 6.7 ? 1 : seconds < 10.6 ? 2 : 3
      if (next !== lastChapter) {
        setChapter(next)
        lastChapter = next
      }
      panel.style.setProperty('--progress', String(clamp(current / REVEAL)))
      seek()
      frame = current === target ? 0 : requestAnimationFrame(paint)
    }

    function update() {
      const next = clamp((window.scrollY - start) / span)
      if (next === target) return
      target = next
      if (target > 0) finishArrival()
      if (target > 0 && target < REVEAL && !loaded) {
        loaded = true
        film!.src = matchMedia('(max-width: 760px)').matches ? driveSmall : drive
      }
      setRevealed(target >= REVEAL)
      if (target >= REVEAL) current = target
      if (!frame) {
        previousTime = performance.now() - 16
        frame = requestAnimationFrame(paint)
      }
    }

    function measure() {
      start = window.scrollY + section.getBoundingClientRect().top
      // The header stays above the pinned scene, including the mobile nav row.
      start -= parseFloat(getComputedStyle(panel).top)
      span = Math.max(1, section.offsetHeight - panel.offsetHeight)
      update()
    }

    film.addEventListener('loadedmetadata', seek)
    film.addEventListener('loadeddata', showFrame)
    film.addEventListener('seeked', showFrame)
    opening.addEventListener('ended', finishArrival)
    opening.addEventListener('error', finishArrival)
    measure()
    if (!settled) {
      opening.playbackRate = 0.46
      void opening.play().catch(finishArrival)
    }
    const timeout = window.setTimeout(finishArrival, 5500)
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', update, { passive: true })
    return () => {
      disposed = true
      cancelAnimationFrame(frame)
      window.clearTimeout(timeout)
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', measure)
      film.removeEventListener('loadedmetadata', seek)
      film.removeEventListener('loadeddata', showFrame)
      film.removeEventListener('seeked', showFrame)
      opening.removeEventListener('ended', finishArrival)
      opening.removeEventListener('error', finishArrival)
      opening.pause()
    }
  }, [still])

  const goTo = (progress: number) => {
    const section = track.current!
    const panel = stage.current!
    const top = window.scrollY + section.getBoundingClientRect().top - parseFloat(getComputedStyle(panel).top)
    const distance = section.offsetHeight - panel.offsetHeight
    window.scrollTo({ top: top + distance * progress, behavior: progress === 1 ? 'instant' : 'smooth' })
    if (progress === 1) {
      setRevealed(true)
      requestAnimationFrame(() => title.current?.focus({ preventScroll: true }))
    }
  }

  const showCopy = revealed || still
  return (
    <section ref={track} className="charge-track" data-still={still} aria-label="ChargeSense AI">
      <div ref={stage} className="charge-stage" data-reveal={showCopy}>
        <div className="charge-scene" aria-hidden="true">
          {showCopy && <img className="charge-last" src={connected} alt="" />}
          {!still && <>
            <video ref={arrivalVideo} className="charge-arrival" src={station} poster={arrival}
              muted playsInline preload="auto" disablePictureInPicture />
            {landed && <img className="charge-ready" src={ready} alt="" />}
            <video ref={scrollVideo} className="charge-film" muted playsInline preload="auto"
              disablePictureInPicture onError={() => { if (!showCopy) goTo(1) }} />
          </>}
        </div>
        <div className="charge-shade" aria-hidden="true" />
        <div className="charge-controls" inert={showCopy}>
          <div className="charge-step">
            <span>0{chapter + 1}</span>
            <div className="charge-line"><i /></div>
            {landed ? chapters[chapter] : 'Station arriving'}
          </div>
          <button type="button" className="charge-scroll" onClick={() => goTo([0.27, 0.46, 0.61, 1][chapter])}>
            <span><ArrowDown size={17} /></span>
            {chapter === 3 ? 'Explore ChargeSense' : 'Scroll to charge'}
          </button>
          <button type="button" className="charge-skip" onClick={() => goTo(1)}>
            Skip intro <ChevronsDown size={16} />
          </button>
        </div>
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
