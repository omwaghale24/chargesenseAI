import { useState, useMemo, useEffect } from 'react'
import { Search, Calendar, Clock, ArrowRight, TrendingUp, Share2, Bookmark, X, ChevronRight, Zap, Car, Bike, Battery, BatteryCharging, Newspaper, Sparkles, Tag, Menu, BookOpen, CreditCard, Compass } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'

interface NewsArticle {
  id: string
  title: string
  summary: string
  content: string
  category: 'Electric Cars' | 'Electric Scooters' | 'Electric Bikes' | 'EV Charging Stations' | 'EV Battery' | 'Policy & Subsidies'
  image: string
  date: string
  readTime: string
  author: string
  trending?: boolean
  tags: string[]
}

const NEWS_DATA: NewsArticle[] = [
  {
    id: 'news-1',
    title: 'Tata Curvv EV Crosses 15,000 Deliveries in India: Pricing & Range Breakdown',
    summary: 'Tata Motors announces landmark milestone for its coupe SUV EV with 55 kWh pack delivering 502 km certified ARAI range.',
    content: `Tata Motors has officially crossed 15,000 unit deliveries of the Curvv EV in the Indian market within four months of its launch. The EV coupe SUV, priced starting from Rs 17.49 Lakh (ex-showroom), features Tata's advanced Acti.ev pure-electric architecture with dual battery pack options (45 kWh and 55 kWh).\n\nKey Highlights:\n- Real-world range: 380-420 km on 55 kWh pack\n- 1.2C charging speed: 10-80% in 40 mins on 70 kW DC fast charger\n- V2L (Vehicle-to-Load) and V2V charging capabilities included standard\n- Strongest demand in Indore, Pune, Bengaluru, and Delhi-NCR`,
    category: 'Electric Cars',
    image: 'https://images.unsplash.com/photo-1593941707882-a5bba14938c7?w=800&auto=format&fit=crop&q=80',
    date: 'Sep 12, 2026', readTime: '4 min read', author: 'Vikram Mehta', trending: true,
    tags: ['Tata Motors', 'Curvv EV', 'Electric SUV', 'Indore Sales']
  },
  {
    id: 'news-2',
    title: 'Mahindra XEV 9e & BE 6e Flagship Test Drives Begin Across Indore',
    summary: 'Mahindra unveils its INGLO-platform electric flagships featuring 79 kWh LFP battery, 650 km range, and 175 kW ultra-fast charging.',
    content: `Mahindra Electric has kicked off nationwide customer test drives for the XEV 9e coupe SUV and BE 6e sport crossover. Built on the INGLO modular skateboard platform, both vehicles feature 3-in-1 electric powertrains producing up to 286 PS.\n\nSpecs:\n- Battery: 59 kWh & 79 kWh Blade LFP\n- 0-100 in 6.7 seconds\n- 175 kW DC Fast Charging: 20-80% in 20 minutes\n- Level 2+ ADAS for Indian urban traffic`,
    category: 'Electric Cars',
    image: 'https://images.unsplash.com/photo-1583121274602-3e2820c69888?w=800&auto=format&fit=crop&q=80',
    date: 'Sep 8, 2026', readTime: '5 min read', author: 'Rohan Deshmukh', trending: true,
    tags: ['Mahindra', 'XEV 9e', 'BE 6e', 'Fast Charging', 'Indore']
  },
  {
    id: 'news-3',
    title: 'MG Windsor EV BaaS Model Redefines Ownership at Rs 9.99 Lakh',
    summary: "MG Motor India's Battery-as-a-Service model slashes upfront cost to Rs 9.99 Lakh making EVs accessible for Indian families.",
    content: `MG Motor India has disrupted the Indian EV market with its Windsor EV Battery-as-a-Service (BaaS) model. By separating the battery pack cost from the vehicle price, MG brings entry price down to Rs 9.99 Lakh ex-showroom.\n\nBaaS Highlights:\n- Pay Rs 3.5 per km for battery usage\n- Unlimited battery swaps and upgrades\n- Lifetime warranty on battery cells\n- MG Instasafe insurance and 0-EMI schemes available`,
    category: 'Electric Cars',
    image: 'https://images.unsplash.com/photo-1549399542-7e3f8b79c341?w=800&auto=format&fit=crop&q=80',
    date: 'Sep 5, 2026', readTime: '4 min read', author: 'Ananya Sharma', trending: true,
    tags: ['MG Motor', 'Windsor EV', 'BaaS', 'Battery Subscription']
  },
  {
    id: 'news-4',
    title: 'Ather 450 Apex Review: India\'s Most Feature-Loaded Electric Scooter at Rs 1.89 Lakh',
    summary: "Ather Energy's flagship scooter tested through Indore city traffic delivering 157 km true range with Warp+ performance.",
    content: `The Ather 450 Apex represents the pinnacle of Indian electric two-wheeler engineering. Priced at Rs 1.89 Lakh (ex-showroom), it packs a 3.7 kWh liquid-cooled PMSM motor producing 7 kW peak power.\n\nIndore Test Results:\n- City Range (AC on): 124 km\n- Highway Range (Eco mode): 148 km\n- Warp+ Mode 0-40: 2.9 seconds\n- Charging: 0-80% in 4.5 hours at home`,
    category: 'Electric Scooters',
    image: 'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?w=800&auto=format&fit=crop&q=80',
    date: 'Sep 9, 2026', readTime: '6 min read', author: 'Priya Joshi', trending: true,
    tags: ['Ather Energy', '450 Apex', 'Electric Scooter', 'Review', 'Indore']
  },
  {
    id: 'news-5',
    title: 'Ola S1 Pro Gen 3 MoveOS 6.0 AI Launch: 250 km Range & Reverse Parking Sonar',
    summary: "Ola Electric's third-gen platform introduces AI-powered dashcam navigation and Rs 79,999 introductory pricing.",
    content: `Ola Electric has commenced bookings for the S1 Pro Gen 3 featuring MoveOS 6.0 with a completely rearchitected AI assistant. The new chassis reduces curb weight by 14 kg while packing a larger 4.2 kWh pack for 250 km true range.\n\nMoveOS 6.0 Features:\n- Predictive battery thermal pre-conditioning\n- Real-time regenerative braking optimization\n- AI Dashcam with 360 degree parking sonar\n- ChargeSense AI slot booking integration`,
    category: 'Electric Scooters',
    image: 'https://images.unsplash.com/photo-1558981806-ec527fa84c39?w=800&auto=format&fit=crop&q=80',
    date: 'Sep 2, 2026', readTime: '3 min read', author: 'Priya Joshi',
    tags: ['Ola Electric', 'S1 Pro Gen 3', 'MoveOS', 'Electric Scooter']
  },
  {
    id: 'news-6',
    title: 'Revolt RV400 BRZ vs Ultraviolette F99: Electric Bike Battle 2026',
    summary: 'We compare India\'s two performance electric motorcycles head-to-head on Indore highway — range, acceleration, and smart features tested.',
    content: `Two of India's most exciting electric motorcycles go head-to-head. The Revolt RV400 BRZ starts at Rs 1.53 Lakh while the Ultraviolette F99 commands Rs 5.49 Lakh.\n\nTest Summary:\n- Revolt RV400 BRZ: 0-60 in 4.5s, 150 km city range, removable 3.24 kWh battery\n- Ultraviolette F99: 0-60 in 2.9s, 307 km highway range, 10.3 kWh fixed pack\n- Value Winner: Revolt RV400 BRZ\n- Performance Winner: Ultraviolette F99`,
    category: 'Electric Bikes',
    image: 'https://images.unsplash.com/photo-1558981852-426c349d2a62?w=800&auto=format&fit=crop&q=80',
    date: 'Sep 7, 2026', readTime: '5 min read', author: 'Arjun Singh',
    tags: ['Revolt RV400', 'Ultraviolette F99', 'Electric Bike', 'Comparison']
  },
  {
    id: 'news-7',
    title: 'Ather Grid 3.0 Deploys 50 Fast Chargers on Indore-Bhopal-Ujjain Highway',
    summary: 'Ather Energy expands MP charging network with 3.3 kW to 60 kW DC fast chargers featuring autocharge and 100% green energy.',
    content: `Ather Energy has deployed 50 new Ather Grid 3.0 fast-charging stations across transit corridors in Madhya Pradesh connecting Indore to Bhopal, Ujjain, Dewas, and Khandwa.\n\nKey Details:\n- ULEV standard connector support\n- Autocharge: plug-in and charge without opening app\n- 100% green energy via Open Access tariffs\n- ChargeSense AI slot booking integration\n- Average wait time under 4 minutes at peak hours`,
    category: 'EV Charging Stations',
    image: 'https://images.unsplash.com/photo-1593941707882-a5bba14938c7?w=800&auto=format&fit=crop&q=80',
    date: 'Sep 6, 2026', readTime: '3 min read', author: 'Vikram Mehta',
    tags: ['Ather Energy', 'Ather Grid', 'Indore-Bhopal', 'Fast Charging', 'MP Highway']
  },
  {
    id: 'news-8',
    title: 'ChargeSense AI Integrates OCPP 2.0.1 — 5,000+ MP Chargers Now Interoperable',
    summary: "MPPKVVCL's ChargeSense AI achieves full OCPP 2.0.1 compliance enabling any EV to charge at any public station in MP seamlessly.",
    content: `ChargeSense AI, in partnership with MPPKVVCL, has completed a full OCPP 2.0.1 protocol upgrade across its managed charging network, bringing 5,000+ EV charging points into a unified interoperable platform.\n\nWhat This Means:\n- Any EV with CCS2 or Type 2 can access the full network with one QR scan\n- Dynamic pricing based on grid load and off-peak availability\n- Live 3-minute availability updates\n- V2G-ready communication protocol for future energy trading`,
    category: 'EV Charging Stations',
    image: 'https://images.unsplash.com/photo-1558441719-5b0c9a41c107?w=800&auto=format&fit=crop&q=80',
    date: 'Sep 3, 2026', readTime: '4 min read', author: 'Ananya Sharma',
    tags: ['OCPP 2.0.1', 'ChargeSense AI', 'MPPKVVCL', 'Interoperability']
  },
  {
    id: 'news-9',
    title: 'Solid-State Battery Breakthrough: IIT Madras & Log9 Achieve 340 Wh/kg',
    summary: 'Indian deep-tech partnership validates semi-solid lithium cells for 1000 km range and 4,500+ charge cycles in 55°C tropical conditions.',
    content: `A joint consortium between Log9 Materials and IIT Madras has revealed lab validation results for semi-solid state lithium cells capable of operating without degradation up to 55°C.\n\nHighlights:\n- Energy Density: 340 Wh/kg (vs 160 Wh/kg for LFP)\n- Cycle Life: >4,500 full charge-discharge cycles\n- Zero thermal runaway risk under mechanical puncture\n- Vehicle trials slated Q1 2027 with major Indian OEM partners`,
    category: 'EV Battery',
    image: 'https://images.unsplash.com/photo-1513836279014-a89f7a76ae86?w=800&auto=format&fit=crop&q=80',
    date: 'Sep 4, 2026', readTime: '4 min read', author: 'Dr. S. K. Nair',
    tags: ['Solid State Battery', 'Log9', 'IIT Madras', 'Battery Tech', 'Innovation']
  },
  {
    id: 'news-10',
    title: 'LFP vs NMC: Which Battery Survives Indian Summer Heat Better?',
    summary: "ChargeSense AI's 6-month study reveals Tata's LFP cells outperform NMC at 45°C Indore temperatures with fewer degradation cycles.",
    content: `ChargeSense AI conducted a 6-month battery study across 120 EVs in Indore comparing LFP (Tata, MG, BYD) vs NMC (Hyundai, Kia) in Indian summer.\n\nKey Findings:\n- LFP cells: 2.3% capacity loss vs NMC's 4.8% after Indore summer\n- Thermal runaway: NMC is 3x more susceptible above 45°C\n- Parking in shade reduces annual degradation by 18% for NMC\n- Bottom Line: For MP climate, LFP is the clearly superior chemistry`,
    category: 'EV Battery',
    image: 'https://images.unsplash.com/photo-1473341304170-971dccb5ac1e?w=800&auto=format&fit=crop&q=80',
    date: 'Sep 1, 2026', readTime: '5 min read', author: 'Dr. S. K. Nair',
    tags: ['LFP', 'NMC', 'Battery Chemistry', 'Indore Heat', 'EV Battery']
  },
  {
    id: 'news-11',
    title: 'Madhya Pradesh Launches Rs 500 Crore EV Subsidies & Free Road Tax Extension',
    summary: 'MPPKVVCL and Department of Energy announce 100% road tax waiver and Rs 10,000/kWh subsidy for commercial EVs through 2028.',
    content: `The Government of Madhya Pradesh has extended its EV Policy with Rs 500 Crore additional allocation.\n\nMajor Incentives:\n1. 100% Road Tax waiver for all 2W, 3W, 4W EVs in MP\n2. Rs 1.5 Lakh direct subsidy for fleet operators\n3. Zero transmission surcharge for EV charging substations\n4. Free parking 3 years at all IMC municipal corporations\n\nChargeSense AI is the official analytics platform for MPPKVVCL's dynamic tariff rollout.`,
    category: 'Policy & Subsidies',
    image: 'https://images.unsplash.com/photo-1558441719-5b0c9a41c107?w=800&auto=format&fit=crop&q=80',
    date: 'Sep 10, 2026', readTime: '3 min read', author: 'Ananya Sharma', trending: true,
    tags: ['MP Policy', 'Subsidies', 'Indore', 'Tax Waiver', 'MPPKVVCL']
  },
  {
    id: 'news-12',
    title: 'BYD Seal AWD Performance Review: India\'s Fastest Electric Sedan at Rs 41 Lakh',
    summary: "The BYD Seal AWD hits 0-100 in 3.8 seconds and delivers 650 km range on Blade LFP battery — benchmark luxury electric sedan in India.",
    content: `BYD's Seal AWD Performance variant sets a new benchmark for Indian luxury EVs. The 82.5 kWh Blade LFP battery enables 650 km ARAI range while dual-motor AWD produces 390 kW peak power.\n\nRoad Test Summary:\n- 0-100 km/h: 3.8 seconds (verified at Indore track)\n- Highway Efficiency: 5.8 km/kWh at 100 km/h\n- 150 kW DC Fast Charging: 10-80% in 37 minutes\n- Cell-to-Body (CTB) technology: zero thermal runaway record`,
    category: 'Electric Cars',
    image: 'https://images.unsplash.com/photo-1617531653332-bd46c16f4d68?w=800&auto=format&fit=crop&q=80',
    date: 'Aug 30, 2026', readTime: '6 min read', author: 'Vikram Mehta',
    tags: ['BYD Seal', 'Electric Sedan', 'Luxury EV', 'Performance', 'India']
  }
]

const CATEGORIES = [
  { id: 'all', label: 'All News', icon: Newspaper },
  { id: 'Electric Cars', label: 'Electric Cars', icon: Car },
  { id: 'Electric Scooters', label: 'Electric Scooters', icon: Zap },
  { id: 'Electric Bikes', label: 'Electric Bikes', icon: Bike },
  { id: 'EV Charging Stations', label: 'EV Charging', icon: BatteryCharging },
  { id: 'EV Battery', label: 'EV Battery', icon: Battery },
  { id: 'Policy & Subsidies', label: 'Policy & Subsidies', icon: Sparkles },
]

export function EVNewsHub() {
  const [searchParams, setSearchParams] = useSearchParams()
  const catFromUrl = searchParams.get('cat')
  const [selectedCategory, setSelectedCategory] = useState(catFromUrl || 'all')
  const [searchQuery, setSearchQuery] = useState('')
  const [activeArticle, setActiveArticle] = useState<NewsArticle | null>(null)
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>([])
  const [isDropdownOpen, setIsDropdownOpen] = useState(false)

  useEffect(() => {
    const cat = searchParams.get('cat')
    if (cat) {
      setSelectedCategory(cat)
    } else {
      setSelectedCategory('all')
    }
  }, [searchParams])

  const handleCategorySelect = (catId: string) => {
    setSelectedCategory(catId)
    setIsDropdownOpen(false)
    if (catId === 'all') {
      const next = new URLSearchParams(searchParams)
      next.delete('cat')
      setSearchParams(next)
    } else {
      setSearchParams({ cat: catId })
    }
  }

  const filteredNews = useMemo(() => {
    return NEWS_DATA.filter(item => {
      const matchesCat = selectedCategory === 'all' || item.category === selectedCategory
      const matchesSearch = !searchQuery ||
        item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.summary.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.tags.some(t => t.toLowerCase().includes(searchQuery.toLowerCase()))
      return matchesCat && matchesSearch
    })
  }, [selectedCategory, searchQuery])

  const toggleBookmark = (id: string, e: React.MouseEvent) => {
    e.stopPropagation()
    setBookmarkedIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    )
  }

  const trendingArticles = NEWS_DATA.filter(a => a.trending)
  const featuredArticle = trendingArticles[0]
  const sideArticles = trendingArticles.slice(1, 3)

  return (
    <div className="min-h-screen bg-white text-slate-900 pb-20 relative">

      {/* Category Tab Strip with Dropdown Hamburger Menu */}
      <div className="border-b border-slate-200 bg-white/95 backdrop-blur-sm sticky top-16 z-30 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center gap-2 py-1.5">

          {/* Hamburger Dropdown Button + Panel */}
          <div className="relative shrink-0">
            <button
              onClick={() => setIsDropdownOpen(v => !v)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl font-bold text-xs shadow-sm transition-all ${
                isDropdownOpen ? 'bg-emerald-600 text-white' : 'bg-slate-900 hover:bg-slate-800 text-white'
              }`}
              title="Open EV News Navigation Menu"
            >
              {isDropdownOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              <span className="hidden sm:inline">News Menu</span>
            </button>

            {/* Dropdown Panel */}
            <AnimatePresence>
              {isDropdownOpen && (
                <>
                  {/* Backdrop */}
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setIsDropdownOpen(false)}
                  />
                  <motion.div
                    initial={{ opacity: 0, y: -8, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -8, scale: 0.97 }}
                    transition={{ duration: 0.18, ease: 'easeOut' }}
                    className="absolute left-0 top-full mt-2 w-72 sm:w-80 bg-white border border-slate-200 rounded-2xl shadow-2xl z-50 overflow-hidden"
                  >
                    {/* Dropdown Header */}
                    <div className="px-4 py-3 border-b border-slate-100 bg-slate-50 flex items-center gap-2">
                      <div className="w-6 h-6 rounded-lg bg-emerald-600 flex items-center justify-center">
                        <Newspaper className="w-3.5 h-3.5 text-white" />
                      </div>
                      <div>
                        <p className="text-xs font-extrabold text-slate-900">EV Newsroom</p>
                        <p className="text-[10px] text-slate-400 font-medium">Categories & Quick Jumps</p>
                      </div>
                    </div>

                    <div className="p-3 space-y-3 max-h-[70vh] overflow-y-auto">

                      {/* Search */}
                      <div className="relative">
                        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                        <input
                          type="text"
                          placeholder="Search articles & topics..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-emerald-500"
                        />
                      </div>

                      {/* News Topics */}
                      <div className="space-y-1">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-1">News Topics</p>
                        <div className="grid grid-cols-1 gap-0.5">
                          {CATEGORIES.map(cat => {
                            const count = cat.id === 'all'
                              ? NEWS_DATA.length
                              : NEWS_DATA.filter(n => n.category === cat.id).length
                            const isSelected = selectedCategory === cat.id
                            return (
                              <button
                                key={cat.id}
                                onClick={() => {
                                  handleCategorySelect(cat.id);
                                  setIsDropdownOpen(false);
                                }}
                                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all text-left ${
                                  isSelected
                                    ? 'bg-emerald-50 text-emerald-700 font-bold'
                                    : 'text-slate-700 hover:bg-slate-100'
                                }`}
                              >
                                <div className="flex items-center gap-2">
                                  <cat.icon className={`w-3.5 h-3.5 ${isSelected ? 'text-emerald-600' : 'text-slate-400'}`} />
                                  <span>{cat.label}</span>
                                </div>
                                <span className="text-[10px] font-bold text-slate-400">
                                  {count}
                                </span>
                              </button>
                            )
                          })}
                        </div>
                      </div>

                      {/* Trending Topics */}
                      <div className="space-y-1.5 pt-1 border-t border-slate-100">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-1 flex items-center gap-1">
                          <TrendingUp className="w-3 h-3 text-emerald-600" /> Trending Topics
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {['Tata Curvv', 'Mahindra XEV 9e', 'Ather 450', 'BaaS Model', 'PM E-DRIVE', 'V2G'].map(tag => (
                            <button
                              key={tag}
                              onClick={() => { setSearchQuery(tag); setIsDropdownOpen(false) }}
                              className="text-[11px] px-2 py-0.5 rounded-lg bg-slate-100 hover:bg-emerald-50 hover:text-emerald-700 text-slate-600 font-medium transition-colors"
                            >
                              #{tag}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Related Hubs */}
                      <div className="pt-1 border-t border-slate-100 space-y-1">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-1">Explore Other Hubs</p>
                        <div className="grid grid-cols-2 gap-1.5">
                          <Link to="/guides" onClick={() => setIsDropdownOpen(false)}
                            className="p-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-[11px] font-bold text-slate-700 flex items-center gap-1.5 transition-colors">
                            <BookOpen className="w-3.5 h-3.5 text-emerald-600" /> EV Guides
                          </Link>
                          <Link to="/models" onClick={() => setIsDropdownOpen(false)}
                            className="p-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-[11px] font-bold text-slate-700 flex items-center gap-1.5 transition-colors">
                            <Sparkles className="w-3.5 h-3.5 text-purple-600" /> AI Models
                          </Link>
                        </div>
                      </div>

                    </div>
                  </motion.div>
                </>
              )}
            </AnimatePresence>
          </div>

        </div>
      </div>



      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">

        {/* Page Header & Search */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-slate-200">
          <div>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight font-space">
              {selectedCategory === 'all' ? 'Electric Mobility Newsroom' : selectedCategory}
            </h1>
            <p className="text-slate-500 text-sm sm:text-base mt-1 max-w-2xl">
              Latest EV launches, battery tech, charging infrastructure, and government policy curated for India.
            </p>
          </div>
          <div className="relative min-w-[260px] sm:min-w-[320px]">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search news, brands, models..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-900 placeholder-slate-400 text-sm focus:outline-none focus:border-emerald-500 shadow-sm transition-all"
            />
            {searchQuery && (
              <button onClick={() => setSearchQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Hero Featured + Side Layout (Ecogears Top Section) */}
        {selectedCategory === 'all' && !searchQuery && featuredArticle && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 my-8">
            <div
              className="lg:col-span-2 group relative rounded-2xl overflow-hidden bg-white border border-slate-200 hover:border-emerald-500 hover:shadow-xl transition-all duration-300 cursor-pointer"
              onClick={() => setActiveArticle(featuredArticle)}
            >
              <div className="relative h-72 sm:h-80 w-full overflow-hidden bg-slate-100">
                <img src={featuredArticle.image} alt={featuredArticle.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" loading="lazy" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                <span className="absolute top-4 left-4 px-3 py-1 rounded-full bg-emerald-600 text-white font-bold text-xs">{featuredArticle.category}</span>
                <span className="absolute top-4 right-4 px-2.5 py-1 rounded-full bg-red-600 text-white font-bold text-[10px] flex items-center gap-1">
                  <TrendingUp className="w-3 h-3" /> TRENDING
                </span>
              </div>
              <div className="p-6">
                <div className="flex items-center gap-3 text-xs text-slate-500 mb-3">
                  <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />{featuredArticle.date}</span>
                  <span>•</span>
                  <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{featuredArticle.readTime}</span>
                  <span>•</span>
                  <span className="font-medium text-slate-700">{featuredArticle.author}</span>
                </div>
                <h2 className="text-xl font-extrabold text-slate-900 group-hover:text-emerald-700 transition-colors leading-snug font-space">{featuredArticle.title}</h2>
                <p className="text-slate-600 text-sm mt-2 leading-relaxed line-clamp-2">{featuredArticle.summary}</p>
                <div className="mt-4 flex items-center gap-1.5 text-emerald-600 text-sm font-bold">
                  <span>Read Full Story</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-4">
              {sideArticles.map(article => (
                <div key={article.id} onClick={() => setActiveArticle(article)}
                  className="group rounded-2xl overflow-hidden bg-white border border-slate-200 hover:border-emerald-500 hover:shadow-md transition-all cursor-pointer flex flex-col"
                >
                  <div className="relative h-36 overflow-hidden bg-slate-100">
                    <img src={article.image} alt={article.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" loading="lazy" />
                    <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-white/90 text-[10px] font-bold text-emerald-700 border border-emerald-200">{article.category}</span>
                  </div>
                  <div className="p-4 flex-1">
                    <div className="text-[11px] text-slate-500 mb-1.5">{article.date} • {article.readTime}</div>
                    <h3 className="font-bold text-sm text-slate-900 group-hover:text-emerald-700 transition-colors leading-snug line-clamp-2">{article.title}</h3>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Article Count */}
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-700 uppercase tracking-wider">
            {searchQuery ? `Results for "${searchQuery}"` : selectedCategory === 'all' ? 'All Latest Articles' : selectedCategory}
            <span className="ml-2 text-slate-400 font-normal normal-case">({filteredNews.length} articles)</span>
          </h2>
        </div>

        {/* Articles Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {filteredNews.map((article) => (
            <div key={article.id} onClick={() => setActiveArticle(article)}
              className="group rounded-2xl bg-white border border-slate-200 hover:border-emerald-500 transition-all duration-300 hover:shadow-md cursor-pointer flex flex-col overflow-hidden"
            >
              <div className="relative h-44 overflow-hidden bg-slate-100">
                <img src={article.image} alt={article.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" loading="lazy" />
                <span className="absolute bottom-2.5 left-2.5 px-2 py-0.5 rounded text-[10px] font-bold bg-white/95 backdrop-blur text-emerald-700 border border-emerald-200">{article.category}</span>
                {article.trending && (
                  <span className="absolute top-2.5 right-2.5 p-1 rounded-full bg-red-600 text-white">
                    <TrendingUp className="w-3 h-3" />
                  </span>
                )}
                <button onClick={(e) => toggleBookmark(article.id, e)}
                  className="absolute top-2.5 left-2.5 p-1.5 rounded-lg bg-white/90 backdrop-blur text-slate-600 hover:text-emerald-600 transition-colors shadow-sm">
                  <Bookmark className={`w-3.5 h-3.5 ${bookmarkedIds.includes(article.id) ? 'fill-emerald-600 text-emerald-600' : ''}`} />
                </button>
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 text-[11px] text-slate-500 mb-2">{article.date} • {article.readTime}</div>
                  <h4 className="font-bold text-sm text-slate-900 group-hover:text-emerald-700 transition-colors line-clamp-2 leading-snug">{article.title}</h4>
                  <p className="text-slate-500 text-xs mt-2 line-clamp-2 leading-relaxed">{article.summary}</p>
                </div>
                <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-medium">#{article.tags[0]}</span>
                  <ChevronRight className="w-4 h-4 text-emerald-600 group-hover:translate-x-1 transition-transform flex-shrink-0" />
                </div>
              </div>
            </div>
          ))}
        </div>

        {filteredNews.length === 0 && (
          <div className="text-center py-20 bg-slate-50 rounded-2xl border border-slate-200 my-8">
            <Tag className="w-10 h-10 text-slate-400 mx-auto mb-3" />
            <h3 className="text-base font-bold text-slate-900">No articles found</h3>
            <p className="text-slate-500 text-sm mt-1">Try changing category or search keywords.</p>
          </div>
        )}
      </div>

      {/* Article Detail Modal */}
      {activeArticle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-3xl rounded-3xl bg-white border border-slate-200 shadow-2xl overflow-hidden my-8 max-h-[90vh] flex flex-col">
            <div className="relative h-64 sm:h-72 w-full flex-shrink-0 bg-slate-100">
              <img src={activeArticle.image} alt={activeArticle.title} className="w-full h-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-900/90 via-slate-900/30 to-transparent" />
              <button onClick={() => setActiveArticle(null)} className="absolute top-4 right-4 p-2 rounded-full bg-black/60 text-white hover:bg-black transition-all">
                <X className="w-5 h-5" />
              </button>
              <div className="absolute bottom-4 left-6 right-6 text-white">
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-600 text-white">{activeArticle.category}</span>
                <h2 className="text-xl sm:text-2xl font-bold text-white mt-2 leading-tight font-space">{activeArticle.title}</h2>
              </div>
            </div>
            <div className="p-6 sm:p-8 overflow-y-auto space-y-6">
              <div className="flex items-center justify-between text-xs text-slate-500 pb-4 border-b border-slate-100">
                <div className="flex items-center gap-3">
                  <span>By <strong className="text-slate-900">{activeArticle.author}</strong></span>
                  <span>•</span><span>{activeArticle.date}</span>
                  <span>•</span><span>{activeArticle.readTime}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={(e) => toggleBookmark(activeArticle.id, e)} className="p-1.5 rounded-lg bg-slate-100 text-slate-700 hover:text-emerald-600 transition-colors">
                    <Bookmark className={`w-4 h-4 ${bookmarkedIds.includes(activeArticle.id) ? 'fill-emerald-600 text-emerald-600' : ''}`} />
                  </button>
                  <button onClick={() => { if (navigator.share) navigator.share({ title: activeArticle.title, url: window.location.href }) }}
                    className="p-1.5 rounded-lg bg-slate-100 text-slate-700 hover:text-emerald-600 transition-colors">
                    <Share2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="text-slate-700 text-sm sm:text-base leading-relaxed whitespace-pre-line">{activeArticle.content}</div>
              <div className="pt-4 border-t border-slate-100">
                <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Related Tags</div>
                <div className="flex flex-wrap gap-2">
                  {activeArticle.tags.map(t => (
                    <span key={t} className="px-3 py-1 rounded-lg bg-slate-100 text-emerald-700 text-xs font-medium border border-slate-200">#{t}</span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
