import { useState, useEffect, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { 
  Zap, ShieldAlert, Cpu, Sparkles, Database, BarChart3, ChevronRight, 
  RotateCcw, AlertOctagon, SunDim, Car, Building2, Shield, User,
  ArrowRight, KeyRound, MapPin, CheckCircle2, Compass, Newspaper,
  Layers, Navigation, BookOpen, CreditCard, ShoppingBag, Flame,
  Search, Check, Star, IndianRupee, ExternalLink, ArrowDown, Brain
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'

interface Node3D {
  x: number
  y: number
  z: number
  baseX: number
  baseY: number
  baseZ: number
  label: string
  type: 'substation' | 'charging'
  status: 'optimal' | 'warning' | 'critical'
}

export default function LandingPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const navigate = useNavigate()
  const { user, role, openLoginModal } = useAuth()
  
  const [rotationSpeed, setRotationSpeed] = useState<number>(1.2)
  const [stationDensity, setStationDensity] = useState<number>(26)
  const [counters, setCounters] = useState({ stations: 0, capacity: 0 })

  useEffect(() => {
    const finish = { stations: 142, capacity: 8420 }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setCounters(finish)
      return
    }
    const start = performance.now()
    const timer = window.setInterval(() => {
      const progress = Math.min(1, (performance.now() - start) / 1050)
      setCounters({ stations: Math.round(finish.stations * progress), capacity: Math.round(finish.capacity * progress) })
      if (progress === 1) window.clearInterval(timer)
    }, 50)
    return () => window.clearInterval(timer)
  }, [])

  // 3D Canvas Rendering Loop (Clean Light Background)
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let animationId: number
    let width = canvas.width = canvas.offsetWidth
    let height = canvas.height = canvas.offsetHeight
    
    const handleResize = () => {
      if (!canvas) return
      width = canvas.width = canvas.offsetWidth
      height = canvas.height = canvas.offsetHeight
    }
    window.addEventListener('resize', handleResize)

    const nodes: Node3D[] = []
    const nodeCount = stationDensity
    const types: ('substation' | 'charging')[] = ['substation', 'charging']
    const statuses: ('optimal' | 'warning' | 'critical')[] = ['optimal', 'warning', 'critical']

    const names = [
      'Vijay Nagar Smart Hub', 'Palasia EV Station', 'Super Corridor Giga Hub',
      'Rajwada MPPKVVCL Node', 'Chappan Dukan Power Link', 'Bhawarkua BRTS Charger',
      'Rau Bypass Substation', 'Sanwer Road Industrial Grid', 'Khajrana Fast Charger',
      'Scheme 54 Smart Hub', 'Scheme 140 Power Feed', 'Silicon City Smart Link',
      'Pologround Substation-2', 'Bengali Square EV Loop', 'Airport Road Node',
      'Mahalakshmi Nagar Hub', 'Treasure Island Charger', 'Brilliant Convention Centre Grid',
      'Annapurna Power Feed', 'Sapna Sangeeta Node'
    ]

    for (let i = 0; i < nodeCount; i++) {
      const theta = Math.acos(1 - 2 * (i + 0.5) / nodeCount)
      const phi = Math.PI * (1 + Math.sqrt(5)) * (i + 0.5)
      const radius = 160 + Math.sin(i * 3) * 15

      const x = radius * Math.sin(theta) * Math.cos(phi)
      const y = radius * Math.sin(theta) * Math.sin(phi)
      const z = radius * Math.cos(theta)

      nodes.push({
        x, y, z,
        baseX: x, baseY: y, baseZ: z,
        label: names[i % names.length],
        type: types[i % types.length],
        status: statuses[i % statuses.length],
      })
    }

    let angleX = 0.2
    let angleY = 0.2

    let isDragging = false
    let lastMouseX = 0
    let lastMouseY = 0

    const onMouseDown = (e: MouseEvent) => {
      isDragging = true
      lastMouseX = e.clientX
      lastMouseY = e.clientY
    }
    const onMouseMove = (e: MouseEvent) => {
      if (!isDragging) return
      const dx = e.clientX - lastMouseX
      const dy = e.clientY - lastMouseY
      angleY += dx * 0.005
      angleX += dy * 0.005
      lastMouseX = e.clientX
      lastMouseY = e.clientY
    }
    const onMouseUp = () => { isDragging = false }

    canvas.addEventListener('mousedown', onMouseDown)
    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onMouseUp)

    const render = () => {
      ctx.clearRect(0, 0, width, height)
      if (!isDragging) {
        angleY += 0.004 * rotationSpeed
        angleX += 0.002 * rotationSpeed
      }

      const cosY = Math.cos(angleY), sinY = Math.sin(angleY)
      const cosX = Math.cos(angleX), sinX = Math.sin(angleX)
      const fov = 400
      const cx = width / 2
      const cy = height / 2

      const projected = nodes.map(n => {
        let x1 = n.baseX * cosY - n.baseZ * sinY
        let z1 = n.baseZ * cosY + n.baseX * sinY
        let y1 = n.baseY * cosX - z1 * sinX
        let z2 = z1 * cosX + n.baseY * sinX
        const scale = fov / (fov + z2 + 250)
        return {
          node: n,
          px: cx + x1 * scale,
          py: cy + y1 * scale,
          scale,
          z: z2
        }
      })

      projected.sort((a, b) => b.z - a.z)

      // Draw connections
      ctx.lineWidth = 1.0
      for (let i = 0; i < projected.length; i++) {
        for (let j = i + 1; j < projected.length; j++) {
          const p1 = projected[i]
          const p2 = projected[j]
          const dist = Math.hypot(p1.px - p2.px, p1.py - p2.py)
          if (dist < 90) {
            const alpha = (1 - dist / 90) * 0.35 * Math.min(p1.scale, p2.scale)
            ctx.strokeStyle = `rgba(16, 185, 129, ${alpha})`
            ctx.beginPath()
            ctx.moveTo(p1.px, p1.py)
            ctx.lineTo(p2.px, p2.py)
            ctx.stroke()
          }
        }
      }

      // Draw nodes
      projected.forEach(p => {
        const radius = Math.max(3, 6 * p.scale)
        ctx.beginPath()
        ctx.arc(p.px, p.py, radius, 0, Math.PI * 2)

        if (p.node.type === 'substation') {
          ctx.fillStyle = '#059669' // Emerald
        } else {
          ctx.fillStyle = '#0891B2' // Cyan
        }

        ctx.fill()
      })

      animationId = requestAnimationFrame(render)
    }

    // Avoid running the graph when the user has scrolled past it.
    const observer = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(animationId)
      if (entry.isIntersecting) render()
    })
    observer.observe(canvas)

    return () => {
      observer.disconnect()
      cancelAnimationFrame(animationId)
      window.removeEventListener('resize', handleResize)
      canvas.removeEventListener('mousedown', onMouseDown)
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
    }
  }, [rotationSpeed, stationDensity])

  const handleOpenAuth = (targetRole: 'user' | 'station_manager' | 'select') => {
    if (targetRole === 'user') {
      openLoginModal('driver_clerk')
    } else if (targetRole === 'station_manager') {
      openLoginModal('manager_login')
    } else {
      openLoginModal('role_select')
    }
  }

  return (
    <div className="min-h-screen bg-white text-slate-900 font-sans selection:bg-emerald-500 selection:text-white overflow-x-hidden">
      
      {/* ── Single-Line Clean Navigation Header ── */}
      <header className="sticky top-0 z-50 bg-white border-b border-slate-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          {/* Logo & Brand */}
          <Link to="/" className="flex items-center gap-2.5 group shrink-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center shadow-md group-hover:scale-105 transition-transform">
              <Zap className="w-4 h-4 text-white fill-white" />
            </div>
            <div>
              <div className="font-extrabold text-base text-slate-900 tracking-tight">
                ChargeSense <span className="text-emerald-600">AI</span>
              </div>
              <div className="text-[9px] text-slate-400 font-semibold tracking-widest uppercase leading-none">MPPKVVCL Smart Grid</div>
            </div>
          </Link>

          {/* Navigation Links - Single Row */}
          <nav className="hidden xl:flex items-center gap-1">
            {[
              { label: 'EV News', href: '/news', Icon: Newspaper },
              { label: 'EV Guides', href: '/guides', Icon: BookOpen },
              { label: 'EV Station Proposals', href: '/proposals', Icon: MapPin },
            ].map(item => (
              <Link
                key={item.label}
                to={item.href}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-all"
              >
                <item.Icon className="w-3.5 h-3.5 flex-shrink-0" />
                {item.label}
              </Link>
            ))}
          </nav>

          {/* Right Action Button - Leads to Directed Role Portals at Bottom */}
          <div className="flex items-center gap-2 shrink-0">
            <a
              href="#portals"
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-all shadow-sm"
            >
              <span>Role Portals</span>
              <ArrowDown className="w-3.5 h-3.5 text-emerald-400" />
            </a>
          </div>
        </div>

        {/* Responsive Horizontal Nav bar for screens below XL */}
        <div className="xl:hidden border-t border-slate-100 px-4 py-2 flex items-center gap-1.5 overflow-x-auto scrollbar-none bg-slate-50/50">
          {[
            { label: 'EV News', href: '/news', Icon: Newspaper },
            { label: 'EV Guides', href: '/guides', Icon: BookOpen },
            { label: 'EV Station Proposals', href: '/proposals', Icon: MapPin },
          ].map(item => (
            <Link
              key={item.label}
              to={item.href}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap text-slate-600 hover:text-slate-900 bg-white border border-slate-200 transition-all"
            >
              <item.Icon className="w-3 h-3 flex-shrink-0" />
              {item.label}
            </Link>
          ))}
        </div>
      </header>


      {/* 2. BREAKING EV NEWS TICKER */}
      <div className="bg-emerald-50 border-b border-emerald-200/80 py-2.5 px-4 overflow-hidden">
        <div className="max-w-7xl mx-auto flex items-center gap-3 text-xs">
          <span className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-600 text-white font-extrabold uppercase text-[10px] shrink-0 shadow-sm">
            <Flame className="w-3 h-3 fill-white" /> EV FLASH
          </span>
          <div className="overflow-hidden whitespace-nowrap w-full">
            <div className="inline-block animate-marquee text-slate-700 font-medium space-x-8">
              <span>Tata Curvv EV crosses 15,000 unit deliveries across MP and India</span>
              <span>•</span>
              <span>Madhya Pradesh extends 100% Road Tax &amp; Registration waiver through 2028</span>
              <span>•</span>
              <span>Mahindra XEV 9e 79 kWh flagship test drives open in Indore</span>
              <span>•</span>
              <span>200 Smart Fast EV Plazas commissioned by Indore Smart City Development</span>
              <span>•</span>
              <span>Fleet V2G trial delivers ₹4,200/mo extra income per electric cab in MP</span>
            </div>
          </div>
        </div>
      </div>

      {/* 3. HERO SECTION */}
      <section className="relative pt-12 pb-20 lg:pt-16 lg:pb-24 border-b border-slate-200/80 bg-gradient-to-b from-white via-slate-50/50 to-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            
            {/* Left Hero Content */}
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold uppercase tracking-wider">
                <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                The Complete Indian Electric Vehicle Ecosystem
              </div>

              <h1 className="text-4xl sm:text-6xl font-extrabold text-slate-900 tracking-tight font-space leading-[1.1]">
                Smart EV Charging, <br />
                <span className="bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 bg-clip-text text-transparent">
                  Zero Grid Stress.
                </span>
              </h1>

              <p className="text-slate-600 text-base sm:text-lg leading-relaxed max-w-xl">
                Plan cross-state EV journeys, read curated EV news, and power smart city grid resilience in Indore.
              </p>

              {/* Quick Feature Chips */}
              <div className="flex flex-wrap gap-2.5 pt-1">
                <Link to="/route-planner" className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 shadow-sm text-slate-700 hover:border-purple-500 hover:text-purple-700 text-xs font-semibold transition-all flex items-center gap-1.5">
                  <Navigation className="w-4 h-4 text-purple-600" /> Highway Route Planner
                </Link>
              </div>

              {/* Jump to Directed Portals */}
              <div className="pt-4 flex flex-col sm:flex-row gap-3.5">
                <a
                  href="#portals"
                  className="px-6 py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm transition-all shadow-lg shadow-emerald-600/25 flex items-center justify-center gap-2"
                >
                  <Zap className="w-4 h-4" />
                  <span>View Role Portals (Driver & Manager) ↓</span>
                </a>
              </div>

              {/* Real-time stats */}
              <div className="grid grid-cols-4 gap-4 pt-6 border-t border-slate-200 text-center sm:text-left">
                <div>
                  <div className="text-xl sm:text-2xl font-extrabold text-slate-900 font-space">{counters.stations}+</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">MPPKVVCL Nodes</div>
                </div>
                <div>
                  <div className="text-xl sm:text-2xl font-extrabold text-emerald-600 font-space">{(counters.capacity / 1000).toFixed(1)} MW</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">Clean Grid Power</div>
                </div>
                <div>
                  <div className="text-xl sm:text-2xl font-extrabold text-cyan-600 font-space">25k+</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">EV Drivers</div>
                </div>
                <div>
                  <div className="text-xl sm:text-2xl font-extrabold text-teal-600 font-space">₹16.2L</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">CO₂ Offset Val</div>
                </div>
              </div>
            </div>

            {/* Right 3D Interactive Canvas */}
            <div className="lg:col-span-5 relative">
              <div className="relative rounded-3xl bg-white border border-slate-200 p-4 shadow-xl overflow-hidden">
                
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 text-xs">
                  <div className="flex items-center gap-2 text-emerald-700 font-bold">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping" />
                    <span>Live 3D Feeder Mesh (Indore)</span>
                  </div>
                  <span className="text-slate-400 text-[10px]">Drag to rotate globe</span>
                </div>

                <div className="relative h-[340px] sm:h-[380px] w-full cursor-grab active:cursor-grabbing bg-slate-50/70 rounded-2xl">
                  <canvas ref={canvasRef} className="w-full h-full rounded-2xl" />
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-[11px] text-slate-500 font-medium">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" />
                    <span>Substations</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-cyan-600" />
                    <span>Fast Plazas</span>
                  </div>
                </div>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* 4. LATEST EV NEWS TICKER & FEATURED STORIES */}
      <section className="py-16 bg-slate-50/70 border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 uppercase tracking-wider mb-2">
                <Newspaper className="w-3.5 h-3.5" />
                Curated Newsroom • EV Market Intelligence
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 font-space">
                Latest EV News & Market Developments
              </h2>
            </div>
            <Link
              to="/news"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600 hover:text-emerald-700 transition-colors"
            >
              <span>View All 20+ Articles</span>
              <ChevronRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Link to="/news" className="group p-5 rounded-2xl bg-white border border-slate-200 hover:border-emerald-500 hover:shadow-md transition-all flex flex-col justify-between">
              <div>
                <div className="relative h-44 rounded-xl overflow-hidden mb-4 bg-slate-100">
                  <img loading="lazy" decoding="async"
                    src="https://images.unsplash.com/photo-1593941707882-a5bba14938c7?w=600&auto=format&fit=crop&q=80"
                    alt="Tata Curvv EV"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded text-[10px] font-bold bg-emerald-600 text-white shadow-sm">
                    Cars
                  </span>
                </div>
                <div className="text-xs text-slate-500 mb-1.5">Sep 12, 2026 • 4 min read</div>
                <h3 className="font-bold text-base text-slate-900 group-hover:text-emerald-700 transition-colors line-clamp-2">
                  Tata Curvv EV Crosses 15,000 Deliveries in India: Pricing & Range Breakdown
                </h3>
                <p className="text-xs text-slate-600 mt-2 line-clamp-2 leading-relaxed">
                  Tata Motors announces landmark milestone for its coupe SUV EV with 55 kWh pack delivering 502 km certified ARAI range.
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-emerald-600 font-bold">
                <span>Read Full Story</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
              </div>
            </Link>

            <Link to="/news" className="group p-5 rounded-2xl bg-white border border-slate-200 hover:border-emerald-500 hover:shadow-md transition-all flex flex-col justify-between">
              <div>
                <div className="relative h-44 rounded-xl overflow-hidden mb-4 bg-slate-100">
                  <div aria-hidden="true" className="h-full grid place-items-center bg-gradient-to-br from-cyan-50 to-teal-100 text-teal-700">
                    <IndianRupee size={68} strokeWidth={1.5} />
                  </div>
                  <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded text-[10px] font-bold bg-cyan-600 text-white shadow-sm">
                    Policy & Subsidies
                  </span>
                </div>
                <div className="text-xs text-slate-500 mb-1.5">Sep 10, 2026 • 3 min read</div>
                <h3 className="font-bold text-base text-slate-900 group-hover:text-emerald-700 transition-colors line-clamp-2">
                  Madhya Pradesh Launches ₹500 Crore EV Subsidies & Free Road Tax Policy Extension
                </h3>
                <p className="text-xs text-slate-600 mt-2 line-clamp-2 leading-relaxed">
                  MPPKVVCL and Department of Energy announce 100% road tax waiver and ₹10,000/kWh subsidy for commercial and fleet EVs.
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-emerald-600 font-bold">
                <span>Read Full Story</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
              </div>
            </Link>

            <Link to="/news" className="group p-5 rounded-2xl bg-white border border-slate-200 hover:border-emerald-500 hover:shadow-md transition-all flex flex-col justify-between">
              <div>
                <div className="relative h-44 rounded-xl overflow-hidden mb-4 bg-slate-100">
                  <img loading="lazy" decoding="async"
                    src="https://images.unsplash.com/photo-1563720223185-11003d516935?w=600&auto=format&fit=crop&q=80"
                    alt="Mahindra XEV 9e"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded text-[10px] font-bold bg-purple-600 text-white shadow-sm">
                    Cars
                  </span>
                </div>
                <div className="text-xs text-slate-500 mb-1.5">Sep 8, 2026 • 5 min read</div>
                <h3 className="font-bold text-base text-slate-900 group-hover:text-emerald-700 transition-colors line-clamp-2">
                  Mahindra XEV 9e & BE 6e Electric Flagships Begin Test Drives Across Indore
                </h3>
                <p className="text-xs text-slate-600 mt-2 line-clamp-2 leading-relaxed">
                  Mahindra unveils its INGLO-platform electric flagships featuring 79 kWh LFP battery, 650 km range, and 175 kW ultra-fast charging.
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-emerald-600 font-bold">
                <span>Read Full Story</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
              </div>
            </Link>
          </div>
        </div>
      </section>

      {/* 5. TWO ROLE ACCESS HUBS */}
      <section id="portals" className="py-20 border-b border-slate-200/80 bg-white scroll-mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-3xl font-extrabold text-slate-900 font-space">
              Two Dedicated Role Portals
            </h2>
            <p className="text-slate-500 text-sm mt-2">
              Clean separation of views for retail EV drivers and grid charging station operators.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 max-w-4xl mx-auto gap-8">
            
            {/* 1. EV Owner Portal */}
            <div className="rounded-3xl bg-white border border-slate-200 hover:border-emerald-500 p-8 flex flex-col justify-between transition-all shadow-sm hover:shadow-xl">
              <div className="space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <Car className="w-6 h-6 text-emerald-600" />
                </div>
                <div>
                  <span className="text-xs font-bold text-emerald-600 uppercase tracking-wider">For Citizens & Fleets</span>
                  <h3 className="text-xl font-bold text-slate-900 mt-1">EV Owner</h3>
                  <p className="text-slate-600 text-xs sm:text-sm mt-2 leading-relaxed">
                    Live station map, fast slot booking, tax invoices, and real-time TOD green pricing.
                  </p>
                </div>
                <ul className="space-y-2 text-xs text-slate-600 pt-2 border-t border-slate-100">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Nearest Charger GPS Routing
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Digital Passes &amp; GST Receipts
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Automatic Off-Peak Discounts
                  </li>
                </ul>
              </div>

              <div className="mt-8 space-y-2.5">
                <button
                  onClick={() => handleOpenAuth('user')}
                  className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition-all flex items-center justify-center gap-1.5 shadow-md shadow-emerald-500/20 cursor-pointer"
                >
                  <span>Owner Login</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => (user && role === 'user' ? navigate('/user/profile') : openLoginModal('driver_register'))}
                  className="w-full py-2 text-center text-xs font-bold text-emerald-700 hover:text-emerald-800 hover:underline cursor-pointer"
                >
                  Create New EV Owner →
                </button>
              </div>
            </div>

            {/* 2. EV Station Portal */}
            <div className="rounded-3xl bg-white border border-slate-200 hover:border-purple-500 p-8 flex flex-col justify-between transition-all shadow-sm hover:shadow-xl">
              <div className="space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center">
                  <Zap className="w-6 h-6 text-purple-600" />
                </div>
                <div>
                  <span className="text-xs font-bold text-purple-600 uppercase tracking-wider">For Hub Operators</span>
                  <h3 className="text-xl font-bold text-slate-900 mt-1">EV Station</h3>
                  <p className="text-slate-600 text-xs sm:text-sm mt-2 leading-relaxed">
                    RL dynamic pricing, GNN station placement, PI-LSTM demand forecasting, and transformer load alerts.
                  </p>
                </div>
                <ul className="space-y-2 text-xs text-slate-600 pt-2 border-t border-slate-100">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-purple-600" /> Grid Monitoring &amp; RL Load Scheduling
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-purple-600" /> GNN Spatial Substation Placement
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-purple-600" /> Transformer Degradation Guard
                  </li>
                </ul>
              </div>

              <div className="mt-8 space-y-2.5">
                <button
                  onClick={() => handleOpenAuth('station_manager')}
                  className="w-full py-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs transition-all flex items-center justify-center gap-1.5 shadow-md shadow-purple-500/20 cursor-pointer"
                >
                  <span>Manage Station</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate(user && role === 'station_manager' ? '/manager/add-station' : '/add-station')}
                  className="w-full py-2 text-center text-xs font-bold text-purple-700 hover:text-purple-800 hover:underline cursor-pointer"
                >
                  Add New EV Station →
                </button>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* 8. FOOTER */}
      <footer className="bg-slate-50 border-t border-slate-200 py-14 text-xs text-slate-600">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          
          <div className="grid grid-cols-2 md:grid-cols-5 gap-8">
            
            <div className="col-span-2 space-y-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">
                  <Zap className="w-4 h-4 text-emerald-700" />
                </div>
                <span className="font-bold text-slate-900 text-base font-space">ChargeSense AI</span>
              </div>
              <p className="text-slate-500 text-xs leading-relaxed max-w-sm">
                India's leading intelligent EV charging and grid orchestration platform, built for Smart Cities and MPPKVVCL power distribution grids.
              </p>
              <div className="text-[11px] text-emerald-700 font-semibold">
                National Clean Energy & Smart EV Grid Platform
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="text-slate-900 font-bold text-xs uppercase tracking-wider">EV Platform</div>
              <ul className="space-y-1.5">
                <li><Link to="/news" className="hover:text-emerald-600 transition-colors">EV News Hub</Link></li>
                <li><Link to="/route-planner" className="hover:text-emerald-600 transition-colors">Route Planner</Link></li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <div className="text-slate-900 font-bold text-xs uppercase tracking-wider">Charging</div>
              <ul className="space-y-1.5">
                <li><Link to="/partner" className="hover:text-emerald-600 transition-colors">Install EV Charger</Link></li>
                <li><Link to="/guides" className="hover:text-emerald-600 transition-colors">Subsidy Guide</Link></li>
                <li><Link to="/about" className="hover:text-emerald-600 transition-colors">About Mission</Link></li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <div className="text-slate-900 font-bold text-xs uppercase tracking-wider">Role Portals</div>
              <ul className="space-y-1.5">
                <li><button onClick={() => handleOpenAuth('user')} className="hover:text-emerald-600 text-left cursor-pointer">EV Driver View</button></li>
                <li><button onClick={() => handleOpenAuth('station_manager')} className="hover:text-emerald-600 text-left cursor-pointer">Station Manager</button></li>
                <li><button onClick={() => handleOpenAuth('select')} className="hover:text-emerald-600 text-left cursor-pointer">Switch Role</button></li>
              </ul>
            </div>

          </div>

          <div className="pt-8 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-slate-500">
            <div>
              © 2026 ChargeSense AI & MPPKVVCL. India's Intelligent EV Charging & Grid Orchestration Platform.
            </div>
            <div className="flex items-center gap-4">
              <span>Indore Smart Grid Node</span>
              <span>•</span>
              <span>Privacy Policy</span>
              <span>•</span>
              <span>Terms of Service</span>
            </div>
          </div>

        </div>
      </footer>

    </div>
  )
}
