import { useState } from 'react'
import { 
  BookOpen, Zap, Battery, ShieldCheck, IndianRupee, HelpCircle, 
  ChevronRight, CheckCircle2, Calculator, ArrowRight, Home, 
  LandmarkIcon, Sparkles, TrendingUp, AlertTriangle, FileText, Check, Clock,
  Menu, X, Search, Newspaper, Compass
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'

interface Guide {
  id: string
  title: string
  category: 'Beginner' | 'Battery Care' | 'Subsidies & Policy' | 'Home Charging' | 'Cost Savings'
  readTime: string
  summary: string
  steps: string[]
  tips: string[]
  image: string
  iconName: 'zap' | 'battery' | 'landmark' | 'home' | 'rupee'
}

const GUIDES: Guide[] = [
  {
    id: 'guide-1',
    title: 'Beginner EV Charging Guide: AC vs DC, Connectors & 80% Fast-Charging Rule',
    category: 'Beginner',
    readTime: '6 min read',
    summary: 'Comprehensive guide to EV charging in India — Type 2 AC home chargers vs CCS2 highway fast chargers, battery buffer safety limits, and optimal charging etiquette.',
    iconName: 'zap',
    image: 'https://images.unsplash.com/photo-1593941707882-a5bba14938c7?w=600&auto=format&fit=crop&q=80',
    steps: [
      'AC Charging (Slow / Residential): Operates at 3.3 kW (16A Single Phase) to 7.4 kW Wallbox or 11-22 kW (3-Phase). Charges a 40-55 kWh battery overnight in 6-8 hours with zero battery stress.',
      'DC Fast Charging (Highway Plazas): Feeds direct current into the battery pack at 30 kW to 150 kW, bypassing the onboard AC converter. Fills 10% to 80% in 25-45 minutes.',
      'Connector Standards in India: CCS2 (Combined Charging System 2) is the national standard for 4-wheelers. Two-wheelers use Type 2 adapters, Ather Grid, or standard 16A industrial sockets.',
      'The 80% Fast-Charge Curve: DC fast charging speeds taper sharply after 80% SoC to prevent lithium plating and overheating. Unplugging at 80% on road trips saves both charging fees and travel time.'
    ],
    tips: [
      'Locate chargers and check real-time connector live status via ChargeSense Pass before arriving',
      'Avoid parking at DC fast chargers once your battery reaches 80-85% to keep stations open for fellow drivers',
      'Always keep a portable 15A 3-pin emergency charging cable in your car frunk or boot'
    ]
  },
  {
    id: 'guide-2',
    title: 'Battery Health 101: LFP vs NMC Chemistry Care in Indian Summer Heat',
    category: 'Battery Care',
    readTime: '6 min read',
    summary: 'Science-backed thermal management practices for Lithium Iron Phosphate (LFP) and Nickel Manganese Cobalt (NMC) battery packs in 40°C+ Indian ambient conditions.',
    iconName: 'battery',
    image: 'https://images.unsplash.com/photo-1513836279014-a89f7a76ae86?w=600&auto=format&fit=crop&q=80',
    steps: [
      'Identify Your Battery Chemistry: Tata Motors, MG Motor, and BYD primarily use LFP (Lithium Iron Phosphate) cells, known for superior thermal safety up to 60°C and 3,000+ cycle life. Luxury brands use NMC (Nickel Manganese Cobalt) with higher energy density.',
      'The 20% - 80% Daily Operating Window: Keep battery charge state between 20% and 80% for routine city commuting to minimize chemical degradation.',
      'Periodic 100% LFP Cell Balancing: Because LFP voltage discharge curves are extremely flat, charge LFP packs to 100% once every 10-14 days so the Battery Management System (BMS) can accurately recalibrate cell voltages.',
      'Thermal Pre-conditioning & Heat Rest: Never plug directly into high-power 120kW+ DC chargers immediately after sustained 120 km/h highway sprints in peak afternoon heat. Let the vehicle rest 5-10 minutes for active liquid cooling.'
    ],
    tips: [
      'Park in shaded or underground basements during extreme afternoon summer temperatures',
      'Never leave an EV parked at 0% or 100% SoC for prolonged idle storage periods (weeks)',
      'Use ChargeSense AI V2G schedule optimization to maintain shallow battery wear cycles'
    ]
  },
  {
    id: 'guide-3',
    title: 'National & State EV Subsidies Master Guide: PM E-DRIVE, FAME-III & Tax Exemptions',
    category: 'Subsidies & Policy',
    readTime: '7 min read',
    summary: 'Everything about government incentives in India — ₹10,000+ Crore PM E-DRIVE fund, 100% RTO Road Tax exemption, 5% GST on EVs, and utility TOD green tariffs.',
    iconName: 'landmark',
    image: 'https://images.unsplash.com/photo-1558441719-5b0c9a41c107?w=600&auto=format&fit=crop&q=80',
    steps: [
      'PM E-DRIVE Scheme (2024-2026): Central Government outlay of ₹10,900 Crore supporting 28+ Lakh electric 2-wheelers, 3-wheelers, e-ambulances, and 72,000 public fast charging stations.',
      '100% Road Tax & Registration Fee Exemption: Leading states including Madhya Pradesh, Maharashtra, Delhi, Karnataka, and Tamil Nadu waive 100% road tax on EV purchase, saving ₹1.2L - ₹3.5L upfront.',
      '5% Flat GST Rate: Electric vehicles and EV chargers are taxed at just 5% GST compared to 28% + 22% cess on petrol/diesel SUVs.',
      'Dedicated Utility EV Metering: Discoms provide dedicated EV sub-meters with discounted Time-of-Day (TOD) night rates starting from ₹4.50 - ₹6.00/kWh.'
    ],
    tips: [
      'Ensure the vehicle dealer uploads the chassis number directly to the central PM E-DRIVE / Vahan portal for instant subsidy pass-through',
      'Residential housing societies can apply for dedicated transformer load sanctions without commercial commercial penal charges'
    ]
  },
  {
    id: 'guide-4',
    title: 'Home Wallbox Installation Guide: Sanctioned Load, Cabling & RWA Approvals',
    category: 'Home Charging',
    readTime: '5 min read',
    summary: 'Technical specifications, electrical cabling gauges, Type-B RCCB safety switches, and step-by-step procedures for installing chargers in apartments and individual homes.',
    iconName: 'home',
    image: 'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?w=600&auto=format&fit=crop&q=80',
    steps: [
      'Sanctioned Load Assessment: Verify your electricity bill sanctioned kW. For a 7.4 kW (32A) AC wallbox, upgrade to 8-10 kW 3-phase load through your electricity distribution company (e.g. MPPKVVCL / Tata Power).',
      'Copper Wiring Standards: Use heavy-duty 4 sq mm copper wiring for 3.3 kW (16A) or minimum 6-10 sq mm armored cable for 7.4 kW (32A) runs exceeding 15 meters.',
      'Electrical Protection Suite: Install a dedicated 32A C-Curve MCB, Type-B or Type A-EV RCCB (30mA trip threshold for DC leakage), and maintain certified earthing with resistance under 3 ohms.',
      'Apartment RWA Legal Rights: Under Section 43 of the Electricity Act 2003 and Model Building Bye-Laws, EV owners have the statutory right to install charging points in their designated parking slots.'
    ],
    tips: [
      'Always install an industrial interlocked 16A/32A socket with weather-proof IP65 rating',
      'Schedule charging between 11 PM and 6 AM for 25-30% lower off-peak TOD tariffs'
    ]
  },
  {
    id: 'guide-5',
    title: '5-Year EV vs Petrol/Diesel Total Cost of Ownership (TCO) Deep Dive',
    category: 'Cost Savings',
    readTime: '6 min read',
    summary: 'Detailed financial modeling comparing running costs, scheduled maintenance, brake pad wear, and resale values over 100,000 km of driving in India.',
    iconName: 'rupee',
    image: 'https://images.unsplash.com/photo-1549399542-7e3f8b79c341?w=600&auto=format&fit=crop&q=80',
    steps: [
      'Running Cost per Km: Electricity cost averages ₹1.10 - ₹1.40/km (home charging) vs ₹7.80/km for petrol (at ₹106/L, 14 km/l) and ₹6.90/km for diesel.',
      'Scheduled Maintenance: EVs have ~20 moving parts vs 2,000+ in an Internal Combustion Engine (ICE). Zero engine oil changes, spark plugs, timing belts, or clutch plates reduces maintenance costs by 70%.',
      'Regenerative Braking Longevity: One-pedal driving uses motor regeneration for 80% of slowing down, extending brake pad and rotor lifespan beyond 1,20,000 km.',
      '5-Year Net Savings: Driving 20,000 km/year yields cumulative savings of ₹6.2 Lakhs to ₹7.5 Lakhs over a 5-year ownership tenure, fully recovering any initial EV price premium.'
    ],
    tips: [
      'Charge during off-peak night or midday windows to cut charging costs significantly',
      'Track your per-session energy consumption and battery health in the ChargeSense portal'
    ]
  }
]

export function EVKnowledgeCenter() {
  const [activeGuide, setActiveGuide] = useState<Guide | null>(null)
  const [activeCategory, setActiveCategory] = useState<string>('All')
  
  // TCO Calculator state
  const [dailyKm, setDailyKm] = useState<number>(45)
  const [petrolPrice, setPetrolPrice] = useState<number>(106)
  const [electricityTariff, setElectricityTariff] = useState<number>(6.5)
  const [carMileage, setCarMileage] = useState<number>(14) // km/L

  // Calculated savings
  const annualKm = dailyKm * 365
  const annualPetrolCost = Math.round((annualKm / carMileage) * petrolPrice)
  const annualEvCost = Math.round(annualKm * 0.13 * electricityTariff) // 13 kWh per 100km
  const annualFuelSavings = annualPetrolCost - annualEvCost
  const annualMaintenanceSavings = 18000 // Average ICE maintenance ₹22k vs EV ₹4k
  const totalAnnualSavings = annualFuelSavings + annualMaintenanceSavings
  const fiveYearSavings = totalAnnualSavings * 5

  const categories = ['All', 'Beginner', 'Battery Care', 'Subsidies & Policy', 'Home Charging', 'Cost Savings']
  const [isDropdownOpen, setIsDropdownOpen] = useState(false)
  const [guideSearch, setGuideSearch] = useState('')

  const filteredGuides = GUIDES.filter(g => {
    const matchesCat = activeCategory === 'All' || g.category === activeCategory
    const matchesSearch = !guideSearch || 
      g.title.toLowerCase().includes(guideSearch.toLowerCase()) ||
      g.summary.toLowerCase().includes(guideSearch.toLowerCase()) ||
      g.category.toLowerCase().includes(guideSearch.toLowerCase())
    return matchesCat && matchesSearch
  })

  return (
    <div className="min-h-screen bg-white text-slate-900 pb-24 font-sans relative">
      
      {/* ── 1. HERO SECTION ── */}
      <div className="border-b border-slate-200 bg-slate-50/70 py-10 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold uppercase tracking-wider">
            <BookOpen className="w-4 h-4 text-emerald-600" />
            ChargeSense EV Knowledge Center • India EV Master Guide
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-slate-900 tracking-tight leading-tight font-space">
            EV Knowledge Hub &amp; <span className="text-emerald-600">Savings Calculator</span>
          </h1>

          <p className="text-slate-600 text-sm sm:text-base leading-relaxed max-w-3xl">
            In-depth guides on Indian EV charging standards, battery thermal science, state subsidies, home wallbox installation, and real-world Total Cost of Ownership (TCO).
          </p>
        </div>
      </div>

      {/* Sticky Hamburger Navigation & Category Bar on Scroll */}
      <div className="border-b border-slate-200 bg-white/95 backdrop-blur-sm sticky top-16 z-30 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center gap-3 py-2">

          {/* Hamburger Dropdown Button + Panel */}
          <div className="relative shrink-0">
            <button
              onClick={() => setIsDropdownOpen(v => !v)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl font-bold text-xs shadow-sm transition-all ${
                isDropdownOpen ? 'bg-emerald-600 text-white' : 'bg-slate-900 hover:bg-slate-800 text-white'
              }`}
              title="Open EV Guides Menu"
            >
              {isDropdownOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              <span className="hidden sm:inline">Guides Menu</span>
            </button>

            {/* Dropdown Panel */}
            <AnimatePresence>
              {isDropdownOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setIsDropdownOpen(false)} />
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
                        <BookOpen className="w-3.5 h-3.5 text-white" />
                      </div>
                      <div>
                        <p className="text-xs font-extrabold text-slate-900">EV Guides</p>
                        <p className="text-[10px] text-slate-400 font-medium">Topic Index & Quick Jumps</p>
                      </div>
                    </div>

                    <div className="p-3 space-y-3 max-h-[70vh] overflow-y-auto">

                      {/* Search */}
                      <div className="relative">
                        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                        <input
                          type="text"
                          placeholder="Search guides by keyword..."
                          value={guideSearch}
                          onChange={(e) => setGuideSearch(e.target.value)}
                          className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-emerald-500"
                        />
                      </div>

                      {/* Guide Categories */}
                      <div className="space-y-1">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-1">Guide Categories</p>
                        {categories.map(cat => {
                          const count = cat === 'All' ? GUIDES.length : GUIDES.filter(g => g.category === cat).length
                          const isSelected = activeCategory === cat
                          return (
                            <button
                              key={cat}
                              onClick={() => { setActiveCategory(cat); setIsDropdownOpen(false) }}
                              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold transition-all ${
                                isSelected
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'text-slate-700 hover:bg-slate-50 border border-transparent'
                              }`}
                            >
                              <div className="flex items-center gap-2">
                                <BookOpen className={`w-3.5 h-3.5 ${isSelected ? 'text-emerald-600' : 'text-slate-400'}`} />
                                <span>{cat}</span>
                              </div>
                              <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                                isSelected ? 'bg-emerald-200 text-emerald-900' : 'bg-slate-100 text-slate-500'
                              }`}>{count}</span>
                            </button>
                          )
                        })}
                      </div>

                      {/* Interactive Tools */}
                      <div className="space-y-1 pt-1 border-t border-slate-100">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-1">Interactive Tools & FAQ</p>
                        <a href="#calculator-section" onClick={() => setIsDropdownOpen(false)}
                          className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 hover:bg-emerald-50 hover:text-emerald-700 text-slate-700 text-xs font-bold transition-colors">
                          <div className="flex items-center gap-2">
                            <Calculator className="w-3.5 h-3.5 text-emerald-600" />
                            <span>TCO Savings Calculator</span>
                          </div>
                          <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                        </a>
                        <a href="#faq-section" onClick={() => setIsDropdownOpen(false)}
                          className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 hover:bg-emerald-50 hover:text-emerald-700 text-slate-700 text-xs font-bold transition-colors">
                          <div className="flex items-center gap-2">
                            <HelpCircle className="w-3.5 h-3.5 text-indigo-600" />
                            <span>Frequently Asked Questions</span>
                          </div>
                          <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                        </a>
                      </div>

                      {/* Related Hubs */}
                      <div className="pt-1 border-t border-slate-100 space-y-1">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-1">Explore Other Hubs</p>
                        <div className="grid grid-cols-2 gap-1.5">
                          <Link to="/news" onClick={() => setIsDropdownOpen(false)}
                            className="p-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-[11px] font-bold text-slate-700 flex items-center gap-1.5 transition-colors">
                            <Newspaper className="w-3.5 h-3.5 text-emerald-600" /> EV News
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


      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 space-y-16">
        
        {/* ── 2. GUIDES GRID ── */}
        <div>
          <div className="flex items-center justify-between mb-8">
            <div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 font-space">
                Expert EV Guides & Tutorials
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">Written and verified by Indian electric vehicle powertrain engineers</p>
            </div>
            <span className="text-xs font-bold text-slate-500">{filteredGuides.length} Articles</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredGuides.map((guide) => (
              <div
                key={guide.id}
                onClick={() => setActiveGuide(guide)}
                className="group rounded-3xl bg-white border border-slate-200 hover:border-emerald-500 hover:shadow-lg transition-all duration-300 overflow-hidden cursor-pointer flex flex-col justify-between"
              >
                <div>
                  <div className="h-48 overflow-hidden relative">
                    <img 
                      src={guide.image} 
                      alt={guide.title} 
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" 
                    />
                    <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-slate-900/80 backdrop-blur text-white text-[10px] font-bold">
                      {guide.category}
                    </div>
                    <div className="absolute bottom-3 right-3 px-2.5 py-1 rounded-full bg-white/90 backdrop-blur text-slate-800 text-[10px] font-bold flex items-center gap-1">
                      <Clock className="w-3 h-3 text-emerald-600" />
                      <span>{guide.readTime}</span>
                    </div>
                  </div>

                  <div className="p-6 space-y-2">
                    <h3 className="text-base font-bold text-slate-900 font-space leading-snug group-hover:text-emerald-600 transition-colors">
                      {guide.title}
                    </h3>
                    <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                      {guide.summary}
                    </p>
                  </div>
                </div>

                <div className="px-6 pb-6 pt-2 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-emerald-600">
                  <span>Read Full Guide</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ── 3. INTERACTIVE 5-YEAR TCO SAVINGS CALCULATOR ── */}
        <div className="rounded-3xl bg-slate-50 border border-slate-200 p-6 sm:p-10 shadow-sm">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold uppercase tracking-wider">
                <Calculator className="w-3.5 h-3.5" />
                Real-World Financial Simulator
              </div>

              <h2 className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight font-space">
                EV vs Petrol/Diesel Cost Calculator
              </h2>

              <p className="text-slate-600 text-xs sm:text-sm leading-relaxed">
                Calculate your exact fuel and maintenance savings based on your daily commute and Indian power tariff rates.
              </p>

              {/* Slider 1: Daily Distance */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-700">Daily Commute Distance</span>
                  <span className="font-extrabold text-emerald-600 font-mono">{dailyKm} km / day ({annualKm.toLocaleString('en-IN')} km / yr)</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={200}
                  step={5}
                  value={dailyKm}
                  onChange={(e) => setDailyKm(Number(e.target.value))}
                  className="w-full accent-emerald-600 cursor-pointer"
                />
              </div>

              {/* Slider 2: Petrol Price */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-700">Petrol Price in Your City</span>
                  <span className="font-extrabold text-blue-600 font-mono">₹{petrolPrice} / Liter</span>
                </div>
                <input
                  type="range"
                  min={90}
                  max={120}
                  step={1}
                  value={petrolPrice}
                  onChange={(e) => setPetrolPrice(Number(e.target.value))}
                  className="w-full accent-blue-600 cursor-pointer"
                />
              </div>

              {/* Slider 3: Electricity Tariff */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-700">Home Electricity Tariff (TOD)</span>
                  <span className="font-extrabold text-purple-600 font-mono">₹{electricityTariff.toFixed(1)} / kWh</span>
                </div>
                <input
                  type="range"
                  min={4}
                  max={12}
                  step={0.5}
                  value={electricityTariff}
                  onChange={(e) => setElectricityTariff(Number(e.target.value))}
                  className="w-full accent-purple-600 cursor-pointer"
                />
              </div>
            </div>

            {/* Savings Display Cards */}
            <div className="lg:col-span-6 rounded-3xl bg-white border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
              <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">Projected Cost Comparison</div>

              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl bg-red-50/70 border border-red-200">
                  <div className="text-[10px] text-red-800 uppercase font-bold tracking-wider">Annual Petrol Spend</div>
                  <div className="text-xl font-extrabold text-red-700 font-mono mt-1">
                    ₹{annualPetrolCost.toLocaleString('en-IN')}
                  </div>
                  <div className="text-[10px] text-red-600 mt-0.5">At {carMileage} km/L efficiency</div>
                </div>

                <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200">
                  <div className="text-[10px] text-emerald-800 uppercase font-bold tracking-wider">Annual EV Energy Spend</div>
                  <div className="text-xl font-extrabold text-emerald-700 font-mono mt-1">
                    ₹{annualEvCost.toLocaleString('en-IN')}
                  </div>
                  <div className="text-[10px] text-emerald-600 mt-0.5">₹{(annualEvCost / annualKm).toFixed(2)} per kilometer</div>
                </div>

                <div className="p-5 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-700 text-white col-span-2 space-y-2">
                  <div className="text-xs text-emerald-100 font-bold uppercase tracking-wider">5-Year Cumulative Savings</div>
                  <div className="text-3xl sm:text-4xl font-extrabold font-mono text-white">
                    ₹{fiveYearSavings.toLocaleString('en-IN')}
                  </div>
                  <p className="text-xs text-emerald-100 leading-relaxed">
                    Includes ₹{(annualFuelSavings * 5).toLocaleString('en-IN')} in fuel savings plus ₹{(annualMaintenanceSavings * 5).toLocaleString('en-IN')} in lower service & brake maintenance.
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100">
                <span className="flex items-center gap-1.5"><Check className="w-4 h-4 text-emerald-600" /> CO2 Offset: {(annualKm * 0.12).toFixed(0)} kg/year</span>
              </div>
            </div>

          </div>
        </div>

      </div>

      {/* ── 4. GUIDE DETAIL MODAL ── */}
      {activeGuide && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-3xl w-full p-6 sm:p-10 shadow-2xl border border-slate-200 relative animate-in fade-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto space-y-6">
            <button
              onClick={() => setActiveGuide(null)}
              className="absolute top-6 right-6 p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-900"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="space-y-3">
              <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold">
                {activeGuide.category} • {activeGuide.readTime}
              </span>
              <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 font-space leading-tight">
                {activeGuide.title}
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {activeGuide.summary}
              </p>
            </div>

            <div className="h-64 rounded-2xl overflow-hidden">
              <img src={activeGuide.image} alt={activeGuide.title} className="w-full h-full object-cover" />
            </div>

            <div className="space-y-4">
              <h4 className="text-base font-bold text-slate-900 font-space">Key Takeaways & Technical Steps</h4>
              <div className="space-y-3">
                {activeGuide.steps.map((step, idx) => (
                  <div key={idx} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold flex items-center justify-center flex-shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">{step}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-emerald-50/60 border border-emerald-200 space-y-2">
              <h4 className="text-xs font-bold text-emerald-800 uppercase tracking-wider flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-emerald-600" />
                Pro Tips for Drivers
              </h4>
              <ul className="space-y-1.5 text-xs text-slate-700">
                {activeGuide.tips.map((tip, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0 mt-0.5" />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-slate-100">
              <span className="text-xs text-slate-400">ChargeSense AI Knowledge Base • All-India Standards</span>
              <button
                onClick={() => setActiveGuide(null)}
                className="px-6 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800"
              >
                Close Guide
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  )
}
