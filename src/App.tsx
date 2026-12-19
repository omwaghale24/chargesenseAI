import { lazy, Suspense, useState, useEffect } from 'react'
import { Routes, Route, Link, useLocation, useNavigate, Navigate } from 'react-router-dom'
import { 
  LayoutDashboard, Zap, ZapIcon, 
  Activity, 
  Brain, AlertTriangle, Calendar, Network, FlaskConical, 
  Menu, X, Building2, User, LogOut,
  MapPin, Compass, 
  Newspaper, BookOpen,
  ArrowRight, ShieldCheck
} from 'lucide-react'
import { clsx } from 'clsx'

import { useAuth } from './context/AuthContext'
import LandingPage from './pages/LandingPage'
const Dashboard = lazy(() => import('./pages/Dashboard'))
const BaselineComparison = lazy(() => import('./pages/BaselineComparison'))
const GridAnalytics = lazy(() => import('./pages/GridAnalytics'))
const ROIBenchmark = lazy(() => import('./pages/ROIBenchmark'))
const ApprovalWorkflow = lazy(() => import('./pages/ApprovalWorkflow'))
const RLScheduling = lazy(() => import('./pages/RLScheduling'))
const LoadSheddingAlerts = lazy(() => import('./pages/LoadSheddingAlerts'))
const SlotBooking = lazy(() => import('./pages/SlotBooking'))
const GNNPlacement = lazy(() => import('./pages/GNNPlacement'))
const PINNForecast = lazy(() => import('./pages/PINNForecast'))
const AIModelsHub = lazy(() => import('./pages/AIModelsHub'))
const GeminiChat = lazy(() => import('./components/GeminiChat'))
const LoginDialog = lazy(() => import('./components/LoginModal'))
const HomepagePublicSections = lazy(() => import('./components/HomepagePublicSections'))

// Driver Role Pages
const UserNearestStations = lazy(() => import('./pages/UserNearestStations'))
const UserBookings = lazy(() => import('./pages/UserBookings'))
const DriverProfile = lazy(() => import('./pages/DriverProfile'))

// Manager Role Pages
const ManagerAddStation = lazy(() => import('./pages/ManagerAddStation'))
const ManagerGridMonitoring = lazy(() => import('./pages/ManagerGridMonitoring'))
const SlotBookingVerification = lazy(() => import('./pages/SlotBookingVerification'))

// Public Feature Pages
const EVJourneyPlanner = lazy(() => import('./pages/EVJourneyPlanner'))
const EVNewsHub = lazy(() => import('./pages/EVNewsHub').then(m => ({ default: m.EVNewsHub })))
const EVKnowledgeCenter = lazy(() => import('./pages/EVKnowledgeCenter').then(m => ({ default: m.EVKnowledgeCenter })))
const BecomePartner = lazy(() => import('./pages/BecomePartner').then(m => ({ default: m.BecomePartner })))
const ManagerEcochargerROI = lazy(() => import('./pages/ManagerEcochargerROI'))
const AboutChargeSense = lazy(() => import('./pages/AboutChargeSense').then(m => ({ default: m.AboutChargeSense })))


function LoginModal() {
  const { isLoginModalOpen } = useAuth()
  return isLoginModalOpen ? (
    <Suspense fallback={<div role="status" className="fixed inset-0 z-50 grid place-items-center bg-white/90">Loading sign in…</div>}>
      <LoginDialog />
    </Suspense>
  ) : null
}

function PageRoutes({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div role="status" className="p-10 text-center text-slate-600">Loading…</div>}>
      <Routes>{children}</Routes>
    </Suspense>
  )
}

// ── Auth Guard: Driver/User routes ───────────────────────────────────────────
function ProtectedDriverRoute({ children }: { children: React.ReactNode }) {
  const { user, openLoginModal } = useAuth()

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="text-center space-y-4 p-8 max-w-sm">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center">
            <ZapIcon className="text-emerald-600" size={26} />
          </div>
          <h2 className="text-lg font-bold text-slate-900">EV Driver Sign In Required</h2>
          <p className="text-sm text-slate-500">Sign in to access EV charging services and bookings.</p>
          <button
            onClick={() => openLoginModal('driver_clerk')}
            className="w-full px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-sm transition-all shadow-md shadow-emerald-500/20 cursor-pointer"
          >
            EV Owner Sign In
          </button>
        </div>
        <LoginModal />
      </div>
    )
  }
  if (user.role === 'station_manager') {
    return <Navigate to="/dashboard" replace />
  }
  return <>{children}</>
}

// ── Auth Guard: Manager routes ────────────────────────────────────────────────
function ProtectedManagerRoute({ children }: { children: React.ReactNode }) {
  const { user, openLoginModal } = useAuth()

  if (!user || user.role !== 'station_manager') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="text-center space-y-4 p-8 max-w-sm">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-purple-50 border border-purple-200 flex items-center justify-center">
            <Building2 className="text-purple-600" size={26} />
          </div>
          <h2 className="text-lg font-bold text-slate-900">Manager Access Required</h2>
          <p className="text-sm text-slate-500">Restricted MPPKVVCL SCADA operations hub. Please enter your manager credentials.</p>
          <button
            onClick={() => openLoginModal('manager_login')}
            className="w-full px-5 py-2.5 bg-purple-600 hover:bg-purple-700 text-white font-bold rounded-xl text-sm transition-all shadow-md shadow-purple-500/20 cursor-pointer"
          >
            Manager Login
          </button>
        </div>
        <LoginModal />
      </div>
    )
  }
  return <>{children}</>
}

// Two-Tier Public Navigation
function PublicLayout({ children }: { children: React.ReactNode }) {
  const { user, logout, openLoginModal } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const navLinks = [
    { label: 'EV News', href: '/news', icon: Newspaper },
    { label: 'EV Guides', href: '/guides', icon: BookOpen },
    { label: 'EV Station Proposals', href: '/proposals', icon: MapPin },
  ]

  return (
    <div className="min-h-screen bg-white text-slate-900 flex flex-col font-sans">
      {/* ── Single-Line Clean Navigation Header ── */}
      <header className="sticky top-0 z-50 bg-white border-b border-slate-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          {/* Logo & Brand */}
          <Link to="/" className="flex items-center gap-2.5 group shrink-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center shadow-md shadow-emerald-500/20 group-hover:scale-105 transition-transform">
              <Zap className="w-4.5 h-4.5 text-white fill-white" />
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
            {navLinks.map(item => {
              const isActive = location.pathname === item.href
              return (
                <Link
                  key={item.label}
                  to={item.href}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                    isActive
                      ? 'bg-emerald-50 text-emerald-700 font-bold border border-emerald-200 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  <item.icon className="w-3.5 h-3.5 flex-shrink-0" />
                  {item.label}
                </Link>
              )
            })}
          </nav>

          {/* Right Action Buttons */}
          <div className="flex items-center gap-2 shrink-0">
            {user ? (
              <div className="flex items-center gap-2">
                <Link
                  to={user.role === 'station_manager' ? '/dashboard' : '/user/nearest'}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all shadow-xs border ${
                    user.role === 'station_manager'
                      ? 'bg-purple-50 hover:bg-purple-100 text-purple-700 border-purple-200'
                      : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200'
                  }`}
                >
                  <span>{user.role === 'station_manager' ? 'Manager Hub' : 'Driver Portal'}</span>
                  <ArrowRight className="w-3 h-3" />
                </Link>
                <button
                  onClick={() => {
                    logout()
                    navigate('/')
                  }}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 text-xs font-bold transition-all"
                  title="Log out and return to public website"
                >
                  <LogOut size={13} />
                  <span>Logout</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => openLoginModal()}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-all shadow-sm"
                >
                  <User size={13} className="text-emerald-400" />
                  <span>Select Role (Driver / Manager)</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Responsive Horizontal Nav bar for screens below XL */}
        <div className="xl:hidden border-t border-slate-100 px-4 py-2 flex items-center gap-1.5 overflow-x-auto scrollbar-none bg-slate-50/50">
          {navLinks.map(item => {
            const isActive = location.pathname === item.href
            return (
              <Link
                key={item.label}
                to={item.href}
                className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                  isActive
                    ? 'bg-emerald-600 text-white font-bold shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 bg-white border border-slate-200'
                }`}
              >
                <item.icon className="w-3 h-3 flex-shrink-0" />
                {item.label}
              </Link>
            )
          })}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 bg-white">
        {children}
      </main>

      {/* Full Footer */}
      <footer className="bg-white border-t border-slate-200 py-12 text-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-8 mb-8">
            <div className="col-span-2 sm:col-span-1 space-y-3">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-emerald-600 flex items-center justify-center"><Zap className="w-4 h-4 text-white fill-white" /></div>
                <span className="font-extrabold text-slate-900">ChargeSense AI</span>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">India's intelligent EV charging and grid orchestration platform for MPPKVVCL and Smart Cities.</p>
              <div className="text-[10px] text-emerald-700 font-semibold">National Clean Energy & Smart EV Grid Platform</div>
            </div>
            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-3">EV News</div>
              {[['Electric Cars', '/news'], ['Electric Scooters', '/news'], ['Electric Bikes', '/news'], ['EV Charging', '/news'], ['EV Battery', '/news']].map(([l,h]) => (
                <Link key={l} to={h} className="block text-xs text-slate-500 hover:text-emerald-600 transition-colors">{l}</Link>
              ))}
            </div>
            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-3">EV Hub</div>
              {[['Ecocharger Host', '/partner'], ['EV Guides', '/guides']].map(([l,h]) => (
                <Link key={l} to={h} className="block text-xs text-slate-500 hover:text-emerald-600 transition-colors">{l}</Link>
              ))}
            </div>
            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-3">Portals</div>
              <button onClick={() => openLoginModal()} className="block text-xs text-slate-500 hover:text-emerald-600 transition-colors text-left">EV Driver Portal</button>
              <Link to="/partner" className="block text-xs text-slate-500 hover:text-emerald-600 transition-colors">Become a Partner</Link>
              <Link to="/about" className="block text-xs text-slate-500 hover:text-emerald-600 transition-colors">About ChargeSense</Link>
            </div>
          </div>
          <div className="pt-6 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-slate-400">
            <span>© 2026 ChargeSense AI & MPPKVVCL. India's Intelligent EV Charging & Grid Orchestration Platform.</span>
            <span>Indore Smart Grid Node • Privacy Policy • Terms of Service</span>
          </div>
        </div>
      </footer>

      <LoginModal />
    </div>
  )
}

export default function App() {
  const location = useLocation()
  const navigate = useNavigate()
  const isLanding = location.pathname === '/'
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)

  const { user, role, logout } = useAuth()

  useEffect(() => {
    setIsSidebarOpen(false)
  }, [location.pathname])

  const handleLogout = () => {
    logout()
    setIsSidebarOpen(false)
    navigate('/')
  }

  const PUBLIC_ROUTES = [
    '/news', '/guides', '/proposals', '/add-station', '/about',
    '/models', '/ai-lab'
  ]

  // /partner is public for guests and EV drivers, but managers get the internal portal page
  const isPublicPage = 
    PUBLIC_ROUTES.includes(location.pathname) ||
    (location.pathname === '/partner' && role !== 'station_manager')

  if (isLanding) {
    return (
      <>
        <PageRoutes>
          <Route path="/" element={<LandingPage />} />
        </PageRoutes>
        <LoginModal />
      </>
    )
  }

  if (isPublicPage) {
    return (
      <PublicLayout>
        <PageRoutes>
          <Route path="/news" element={<EVNewsHub />} />
          <Route path="/guides" element={<EVKnowledgeCenter />} />
          <Route path="/proposals" element={<><HomepagePublicSections onlyProposals /><div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16"><GNNPlacement /></div></>} />
          <Route path="/add-station" element={<div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8"><ManagerAddStation /></div>} />
          <Route path="/partner" element={<BecomePartner />} />
          <Route path="/about" element={<AboutChargeSense />} />
          <Route path="/models" element={<AIModelsHub />} />
          <Route path="/ai-lab" element={<AIModelsHub />} />
        </PageRoutes>
      </PublicLayout>
    )
  }

  // Guard: If unauthenticated, show login wall (modal pops automatically)
  if (!user) {
    return (
      <>
        <Navigate to="/" replace />
        <LoginModal />
      </>
    )
  }

  // Define Sections dynamically strictly based on active user role
  const getSections = () => {
    if (role === 'user') {
      return [
        {
          label: 'EV DRIVER SERVICES',
          items: [
            { name: 'Nearest Stations & Map', href: '/user/nearest', icon: Compass },
            { name: 'Book Charging Slot', href: '/booking', icon: Calendar },
            { name: 'My Passes & Tax Invoices', href: '/user/bookings', icon: ZapIcon },
            { name: 'Account', href: '/user/profile', icon: User },
          ]
        }
      ]
    }

    return [
      {
        label: 'STATION OPERATIONS',
        items: [
          { name: 'Hub Dashboard', href: '/dashboard', icon: LayoutDashboard },
          { name: 'Slot Booking Verification', href: '/manager/slot-verification', icon: ShieldCheck },
        ]
      },
      {
        label: 'ANALYTICS & TELEMETRY',
        items: [
          { name: 'Grid Feeder Health & Alerts', href: '/grid', icon: Activity },
        ]
      },
      {
        label: 'RESEARCH & ALGORITHMS',
        items: [
          { name: 'RL Scheduling', href: '/rl', icon: Brain },
          { name: 'GNN Placement', href: '/gnn', icon: Network },
          { name: 'PINN Forecast', href: '/pinn', icon: FlaskConical },
        ]
      }
    ]
  }

  const sections = getSections()

  const roleTheme = 
    role === 'station_manager'
      ? { badge: 'bg-purple-50 text-purple-700 border-purple-200', name: 'Station Manager' }
      : { badge: 'bg-emerald-50 text-emerald-700 border-emerald-200', name: 'EV Driver' }

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-white text-slate-800 font-sans">
      
      {/* Mobile Header Bar */}
      <header className="flex md:hidden items-center justify-between px-4 py-3 bg-white border-b border-slate-200 relative z-30 shadow-sm">
        <div className="flex items-center gap-2.5">
          <div className="bg-emerald-50 p-1.5 rounded-lg text-emerald-600"><ZapIcon size={18} /></div>
          <div>
            <h1 className="font-bold text-sm text-slate-900 tracking-wide">ChargeSense AI</h1>
            <p className="text-[9px] text-emerald-600 font-medium">MPPKVVCL · Indore</p>
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          <button
            onClick={handleLogout}
            title="Log Out"
            className="px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-xs font-semibold text-red-600 border border-red-200 flex items-center gap-1 transition-colors"
          >
            <LogOut size={13} />
            <span className="text-[10px] font-bold">Logout</span>
          </button>

          <button 
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg border border-slate-200 transition-colors"
          >
            {isSidebarOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </header>

      {/* Dimmed Overlay Backdrop for Mobile */}
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/40 z-40 md:hidden transition-opacity"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* Sidebar Drawer */}
      <aside className={clsx(
        "bg-white border-r border-slate-200 flex flex-col shadow-sm shrink-0 transition-transform duration-300 ease-in-out",
        "fixed inset-y-0 left-0 z-50 w-64 md:relative md:translate-x-0 md:flex",
        isSidebarOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
      )}>
        {/* Brand Header */}
        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3">
            <div className="bg-emerald-50 p-2 rounded-xl text-emerald-600"><ZapIcon size={20} /></div>
            <div>
              <h1 className="font-bold text-sm text-slate-900 tracking-wide">ChargeSense AI</h1>
              <p className="text-[10px] text-emerald-600 font-semibold">MPPKVVCL · Indore</p>
            </div>
          </Link>
          <button 
            onClick={() => setIsSidebarOpen(false)}
            className="md:hidden p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-900 rounded-md transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        {/* Authenticated User Profile Card */}
        <div className="p-3 border-b border-slate-200 bg-slate-50/50">
          <div className="p-3 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center flex-shrink-0">
                  <User size={16} className="text-emerald-700" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 truncate">{user?.name}</div>
                  <div className="text-[10px] text-slate-500 truncate">{user?.email}</div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1 border-t border-slate-100">
              <span className={`text-[9px] px-2 py-0.5 rounded-full border font-bold uppercase ${roleTheme.badge}`}>
                {roleTheme.name}
              </span>

              <button
                onClick={handleLogout}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 text-[11px] font-bold transition-all"
                title="Log out and return to landing page"
              >
                <LogOut size={12} />
                <span>Logout</span>
              </button>
            </div>
          </div>
        </div>

        {/* Dynamic Navigation */}
        <nav className="flex-1 px-3 py-3 space-y-4 overflow-y-auto">
          {sections.map(section => (
            <div key={section.label}>
              <div className="text-[10px] font-bold text-slate-400 tracking-wider px-3 mb-1.5">{section.label}</div>
              <div className="space-y-0.5">
                {section.items.map(item => {
                  const isActive = location.pathname === item.href
                  return (
                    <Link key={item.name} to={item.href} className={clsx(
                      'flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-semibold transition-all duration-200',
                      isActive ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold shadow-sm' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                    )}>
                      <item.icon size={16} className={clsx(isActive ? 'text-emerald-600' : 'text-slate-400')} />
                      {item.name}
                    </Link>
                  )
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Bottom Footer Actions */}
        <div className="p-3 border-t border-slate-200 font-medium space-y-1">
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-red-50 hover:bg-red-100 text-red-600 rounded-xl text-xs font-bold border border-red-200 transition-colors"
          >
            <LogOut size={13} />
            <span>Log Out of Portal</span>
          </button>
          <div className="text-[10px] text-slate-400 text-center pt-1">MPPKVVCL · Indore Smart Grid</div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col relative overflow-hidden bg-white">
        
        {/* Top Header Bar for Desktop */}
        <div className="hidden md:flex items-center justify-between px-8 py-3 border-b border-slate-200 bg-white/95 backdrop-blur-md relative z-20 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-3 text-xs text-slate-500">
              <span className="flex items-center gap-1.5 font-bold text-slate-900">
                <MapPin size={14} className="text-emerald-600" /> Indore Smart Grid Node
              </span>
              <span className="text-slate-300">•</span>
              <span className="text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full flex items-center gap-1.5 font-bold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> 30 MPPKVVCL Feeders Live
              </span>
            </div>

            <div className="h-4 w-[1px] bg-slate-200" />

            <Link
              to="/"
              className="text-xs text-slate-500 hover:text-emerald-700 flex items-center gap-1 font-semibold transition-colors"
              title="Visit Main Public Website"
            >
              <span>Explore Main Website</span>
              <ArrowRight size={12} />
            </Link>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2.5 px-3.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold">
              <div className="w-6 h-6 rounded-full bg-emerald-100 flex items-center justify-center">
                <User size={12} className="text-emerald-700" />
              </div>
              <span className="text-slate-900 font-bold">{user?.name}</span>
              <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${roleTheme.badge}`}>
                {roleTheme.name}
              </span>
            </div>

            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 rounded-xl text-xs font-bold transition-all shadow-sm"
              title="Log out and return to landing page"
            >
              <LogOut size={13} />
              <span>Logout</span>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 md:p-8 relative z-10">
          <div className="max-w-7xl mx-auto">
            <PageRoutes>
              {/* EV Driver Routes — require Clerk sign-in */}
              <Route path="/user/nearest" element={<ProtectedDriverRoute><UserNearestStations /></ProtectedDriverRoute>} />
              <Route path="/booking" element={<ProtectedDriverRoute><SlotBooking /></ProtectedDriverRoute>} />
              <Route path="/user/bookings" element={<ProtectedDriverRoute><UserBookings /></ProtectedDriverRoute>} />
              <Route path="/user/profile" element={<ProtectedDriverRoute><DriverProfile /></ProtectedDriverRoute>} />
              <Route path="/route-planner" element={<ProtectedDriverRoute><EVJourneyPlanner /></ProtectedDriverRoute>} />

              {/* Station Manager Routes — require manager credentials */}
              <Route path="/dashboard" element={<ProtectedManagerRoute><Dashboard /></ProtectedManagerRoute>} />
              <Route path="/manager/slot-verification" element={<ProtectedManagerRoute><SlotBookingVerification /></ProtectedManagerRoute>} />
              <Route path="/manager/add-station" element={<ProtectedManagerRoute><ManagerAddStation /></ProtectedManagerRoute>} />
              <Route path="/partner" element={<ProtectedManagerRoute><ManagerEcochargerROI /></ProtectedManagerRoute>} />
              <Route path="/grid" element={<ProtectedManagerRoute><ManagerGridMonitoring /></ProtectedManagerRoute>} />
              <Route path="/roi" element={<ProtectedManagerRoute><ROIBenchmark /></ProtectedManagerRoute>} />
              <Route path="/alerts" element={<Navigate to="/grid" replace />} />
              <Route path="/approval" element={<ProtectedManagerRoute><ApprovalWorkflow /></ProtectedManagerRoute>} />
              <Route path="/baseline" element={<ProtectedManagerRoute><BaselineComparison /></ProtectedManagerRoute>} />

              {/* Research Models — manager only */}
              <Route path="/models" element={<AIModelsHub />} />
              <Route path="/ai-lab" element={<AIModelsHub />} />
              <Route path="/rl" element={<ProtectedManagerRoute><RLScheduling /></ProtectedManagerRoute>} />
              <Route path="/gnn" element={<ProtectedManagerRoute><GNNPlacement /></ProtectedManagerRoute>} />
              <Route path="/pinn" element={<ProtectedManagerRoute><PINNForecast /></ProtectedManagerRoute>} />

              {/* Fallback Dynamic Redirection */}
              <Route path="*" element={<Navigate to={role === 'user' ? '/user/nearest' : '/dashboard'} replace />} />
            </PageRoutes>
          </div>
        </div>

        <Suspense fallback={null}><GeminiChat /></Suspense>
      </main>

      {/* Clerk Login & Role Selection Modal */}
      <LoginModal />

    </div>
  )
}
