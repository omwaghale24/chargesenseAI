import { useState, useMemo } from 'react'
import { 
  Building2, Zap, IndianRupee, ShieldCheck, CheckCircle2, TrendingUp, 
  HelpCircle, ArrowRight, BatteryCharging, Plug, Cpu, Award, 
  MapPin, Phone, Mail, Calculator, ChevronDown, ChevronUp, Sparkles, 
  Check, FileText, BarChart3, Clock, AlertCircle
} from 'lucide-react'
import { Link } from 'react-router-dom'

export function BecomePartner() {
  const [submitted, setSubmitted] = useState(false)
  const [activeFaq, setActiveFaq] = useState<number | null>(null)

  // Interactive ROI Calculator State
  const [chargerType, setChargerType] = useState<'ac_7kw' | 'ac_22kw' | 'dc_60kw' | 'dc_120kw'>('dc_60kw')
  const [sessionsPerDay, setSessionsPerDay] = useState<number>(14)
  const [marginPerKwh, setMarginPerKwh] = useState<number>(5.5) // ₹ profit margin per kWh dispensed

  // Application Form State
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    email: '',
    company: '',
    city: 'Indore',
    locationType: 'Commercial Mall / Retail Complex',
    parkingSpots: '4',
    powerCapacity: '60 kW',
    notes: ''
  })

  // ROI Calculator Math
  const chargerConfigs = {
    ac_7kw: { name: '7.4 kW Smart AC Wallbox', capex: 55000, avgKwhPerSession: 18, maxSessions: 8 },
    ac_22kw: { name: '22 kW Dual Commercial AC', capex: 135000, avgKwhPerSession: 25, maxSessions: 16 },
    dc_60kw: { name: '60 kW CCS2 DC Fast Charger', capex: 580000, avgKwhPerSession: 35, maxSessions: 24 },
    dc_120kw: { name: '120 kW Ultra-Fast Dual DC', capex: 1050000, avgKwhPerSession: 45, maxSessions: 36 }
  }

  const currentConfig = chargerConfigs[chargerType]

  const projections = useMemo(() => {
    const dailyKwh = sessionsPerDay * currentConfig.avgKwhPerSession
    const monthlyKwh = dailyKwh * 30
    
    // Revenue from power markup
    const baseMonthlyProfit = monthlyKwh * marginPerKwh

    // Additional amenities & parking fees estimated at ₹15 per session
    const amenityMonthlyBonus = sessionsPerDay * 30 * 15
    const netMonthlyProfit = Math.round(baseMonthlyProfit + amenityMonthlyBonus)
    const annualNetProfit = netMonthlyProfit * 12
    const paybackMonths = Math.max(4, Math.round((currentConfig.capex / netMonthlyProfit) * 10) / 10)
    const annualRoiPct = Math.round((annualNetProfit / currentConfig.capex) * 100)

    return {
      monthlyKwh: Math.round(monthlyKwh),
      monthlyGrossRevenue: Math.round(monthlyKwh * (14.5 + marginPerKwh)),
      netMonthlyProfit,
      annualNetProfit,
      paybackMonths,
      annualRoiPct
    }
  }, [chargerType, sessionsPerDay, marginPerKwh])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitted(true)
  }

  const ECOCHARGER_FAQS = [
    {
      q: 'How to set up EV Charging station in India?',
      a: 'Setting up an EV Charging Station is completely de-licensed in India. Any individual or business can install EV chargers at their premises by meeting the safety guidelines set by the Ministry of Heavy Industries and Central Electricity Authority (CEA).'
    },
    {
      q: 'What permission do I need to start an EV charging station in India?',
      a: 'You do not require any commercial license or trading permit. You only need to apply for a standard commercial electricity connection or load sanction from your local power utility (such as MPPKVVCL in Madhya Pradesh).'
    },
    {
      q: 'What is the cost to set up EV charging station in India?',
      a: 'Setting up an EV charging station in India costs between ₹1 Lakh to ₹9 Lakhs per point depending on whether you install AC Wallboxes (₹45k - ₹1.2L) or DC Fast Chargers (₹4.5L - ₹9.5L). ChargeSense AI also offers zero-capex revenue-share models for prime commercial properties.'
    },
    {
      q: 'How much does an electric vehicle charging station earn?',
      a: 'With an industry average profit margin of 35% - 45%, a single standalone 60kW DC charger earns ₹1.2 Lakhs – ₹1.7 Lakhs net profit per month. When coupled with convenience retail or cafes, earnings reach ₹4 Lakhs – ₹5 Lakhs per month.'
    },
    {
      q: 'Is EV charging a good investment in India?',
      a: 'With a 234% YoY growth in electric vehicles across Indian roads and the Government of India targeting 30%+ electric adoption by 2030, over 6,08,000 public chargers are required, guaranteeing high asset utilization and fast 12-18 month break-even.'
    },
    {
      q: 'How much does it cost an EV driver to charge in public vs home?',
      a: 'Public DC fast charging costs around ₹16 - ₹19/kWh, while home AC charging costs ₹7 - ₹11/kWh. ChargeSense AI allows commercial hosts to set dynamic Time-of-Day (TOD) tariffs to maximize utilization during low-tariff hours.'
    }
  ]

  return (
    <div className="min-h-screen bg-white text-slate-900 pb-24 font-sans">
      
      {/* ── 1. HERO SECTION (MATCHING ECOGEARS ECOCHARGER) ── */}
      <div className="border-b border-slate-200 bg-slate-50/70 py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold uppercase tracking-wider">
                <Building2 className="w-4 h-4 text-emerald-600" />
                Ecocharger • Electric Vehicle (EV) Charging Station Solutions
              </div>

              <h1 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold text-slate-900 tracking-tight leading-tight font-space">
                Set Up EV Charging Station <span className="text-emerald-600">Business in India</span>
              </h1>

              <p className="text-slate-600 text-base sm:text-lg leading-relaxed max-w-2xl">
                Monetize your parking lot, mall, office, or highway land with turnkey smart EV chargers. 
                De-licensed by the Ministry of Heavy Industries — start earning steady, recurring revenue from day one.
              </p>

              {/* 3 Value Pillars from Ecogears */}
              <div className="space-y-3 pt-1">
                {[
                  'Compatible with all Indian EV manufacturers (Tata, MG, Mahindra, BYD, Ather & Ola)',
                  'Set custom EV charging rates, Time-of-Day tariffs & 24x7 Remote Monitoring',
                  'Nationwide EV charging station network coverage with 192+ active CPO hubs',
                  'De-licensed business model — Zero commercial license required in India'
                ].map((item, idx) => (
                  <div key={idx} className="flex items-center gap-2.5 text-xs sm:text-sm font-semibold text-slate-700">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-4">
                <a
                  href="#apply-form"
                  className="px-6 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-lg shadow-emerald-600/20 hover:shadow-emerald-600/30 transition-all flex items-center gap-2"
                >
                  <Building2 className="w-4 h-4" />
                  <span>Apply for EV Charger &gt;</span>
                </a>
                <a
                  href="#roi-calculator"
                  className="px-6 py-3.5 rounded-xl bg-white hover:bg-slate-100 text-slate-800 font-bold text-sm border border-slate-300 transition-all flex items-center gap-2"
                >
                  <Calculator className="w-4 h-4 text-emerald-600" />
                  <span>Calculate Financial ROI</span>
                </a>
              </div>

              <div className="text-xs text-slate-500 font-medium">
                MPPKVVCL Smart Grid Certified • 100% Made in India Hardware & AI Cloud Management
              </div>
            </div>

            {/* Right Hero Image Card */}
            <div className="lg:col-span-5 space-y-4">
              <div className="rounded-3xl bg-white border border-slate-200 overflow-hidden shadow-xl">
                <div className="relative h-64 sm:h-72 overflow-hidden">
                  <img 
                    src="https://images.unsplash.com/photo-1593941707882-a5bba14938c7?w=800&auto=format&fit=crop&q=80" 
                    alt="EV Charging Station in India" 
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-900/80 via-slate-900/20 to-transparent" />
                  <div className="absolute bottom-4 left-4 right-4 text-white">
                    <span className="px-2.5 py-1 rounded-full bg-emerald-500 text-white text-[10px] font-extrabold uppercase tracking-wider">
                      Turnkey Solution
                    </span>
                    <div className="text-lg font-bold font-space mt-1">High-Yield Highway & Urban Plazas</div>
                    <div className="text-xs text-emerald-200">Indore • Bhopal • Ujjain • Gwalior</div>
                  </div>
                </div>

                <div className="p-6 bg-white space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500">Average Break-Even Period:</span>
                    <span className="font-extrabold text-emerald-600 font-mono">12 - 16 Months</span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500">Profit Margin per kWh:</span>
                    <span className="font-extrabold text-blue-600 font-mono">35% - 45%</span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500">Expected Monthly Revenue:</span>
                    <span className="font-extrabold text-purple-600 font-mono">₹1.2 Lakh - ₹5.0 Lakh</span>
                  </div>
                </div>
              </div>
            </div>

          </div>
        </div>
      </div>

      {/* ── 2. WHY INVEST IN EV CHARGERS? (ECOGEARS OUTLOOK) ── */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="text-center space-y-3 mb-14">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold uppercase tracking-wider">
            Market Opportunity
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight font-space">
            Why Invest in EV Charging Stations?
          </h2>
          <p className="text-slate-600 text-sm sm:text-base max-w-3xl mx-auto leading-relaxed">
            The Government of India has committed to selling 6-7 million+ electric vehicles by 2030. This creates an unprecedented demand for charging infrastructure across India’s national road network.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          {[
            { label: 'Indian Road Network', stat: '54,72,144 Kms', desc: 'World’s 2nd largest road network transforming to EV mobility.' },
            { label: 'Public Chargers Needed', stat: '6,08,016+', desc: 'Massive infrastructure deficit creating early-mover high returns.' },
            { label: 'EV Market Growth', stat: '234% YoY', desc: 'Fastest growing clean mobility sector backed by national subsidies.' },
            { label: 'Billion Dollar Sector', stat: '$10.2 Billion', desc: 'Projected charging infrastructure market valuation by 2030.' }
          ].map((item, idx) => (
            <div key={idx} className="p-6 rounded-3xl bg-slate-50 border border-slate-200 text-center space-y-2">
              <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 font-mono">{item.stat}</div>
              <div className="text-xs font-bold text-emerald-700 uppercase tracking-wider">{item.label}</div>
              <p className="text-[11px] text-slate-500 leading-relaxed pt-1">{item.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* ── 3. INTERACTIVE ROI & FINANCIAL PROJECTION SIMULATOR ── */}
      <div id="roi-calculator" className="bg-slate-50 border-y border-slate-200 py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="text-center space-y-3 mb-12">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold uppercase tracking-wider">
              <Calculator className="w-3.5 h-3.5" />
              Interactive Financial Projection
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight font-space">
              Profit & Loss in EV Charging Stations
            </h2>
            <p className="text-slate-600 text-sm sm:text-base max-w-2xl mx-auto">
              Simulate your monthly revenue, operational costs, net profit, and break-even timeline based on real Madhya Pradesh grid tariffs.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            
            {/* Inputs Column */}
            <div className="lg:col-span-6 rounded-3xl bg-white border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
              <h3 className="text-lg font-bold text-slate-900 font-space border-b border-slate-100 pb-3 flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-emerald-600" />
                <span>Station Configuration Inputs</span>
              </h3>

              {/* Charger Type Selection */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-2">Select Charger Model</label>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(chargerConfigs) as Array<keyof typeof chargerConfigs>).map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setChargerType(type)}
                      className={`p-3 rounded-xl border text-left transition-all ${
                        chargerType === type 
                          ? 'border-emerald-600 bg-emerald-50/50 ring-2 ring-emerald-500/20' 
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-xs font-bold text-slate-900">{chargerConfigs[type].name}</div>
                      <div className="text-[10px] text-slate-500 font-mono mt-0.5">Capex: ₹{(chargerConfigs[type].capex / 100000).toFixed(2)}L</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Daily Sessions Slider */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-700">Estimated Daily Charging Sessions</label>
                  <span className="text-xs font-extrabold text-emerald-600 font-mono">{sessionsPerDay} Cars / Day</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={currentConfig.maxSessions}
                  value={sessionsPerDay}
                  onChange={(e) => setSessionsPerDay(Number(e.target.value))}
                  className="w-full accent-emerald-600 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-400 mt-1">
                  <span>2 cars</span>
                  <span>{currentConfig.maxSessions} cars (Max capacity)</span>
                </div>
              </div>

              {/* Tariff Markup Slider */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-700">Profit Markup per kWh Dispensed</label>
                  <span className="text-xs font-extrabold text-blue-600 font-mono">₹{marginPerKwh.toFixed(1)} / kWh</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={9}
                  step={0.5}
                  value={marginPerKwh}
                  onChange={(e) => setMarginPerKwh(Number(e.target.value))}
                  className="w-full accent-blue-600 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-400 mt-1">
                  <span>₹2.0 / kWh (Competitive)</span>
                  <span>₹9.0 / kWh (High Speed DC)</span>
                </div>
              </div>

            </div>

            {/* Results Column */}
            <div className="lg:col-span-6 rounded-3xl bg-white border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
              <h3 className="text-lg font-bold text-slate-900 font-space border-b border-slate-100 pb-3 flex items-center justify-between">
                <span>Financial Returns</span>
                <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                  Break-even: {projections.paybackMonths} Months
                </span>
              </h3>

              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                  <div className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Monthly Energy Dispensed</div>
                  <div className="text-xl font-extrabold text-slate-900 font-mono mt-1">
                    {projections.monthlyKwh.toLocaleString('en-IN')} kWh
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">Approx {sessionsPerDay * 30} charging events</div>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                  <div className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Monthly Gross Inflow</div>
                  <div className="text-xl font-extrabold text-slate-900 font-mono mt-1">
                    ₹{projections.monthlyGrossRevenue.toLocaleString('en-IN')}
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">Energy sales + convenience fees</div>
                </div>

                <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 col-span-2 sm:col-span-1">
                  <div className="text-[10px] text-emerald-800 uppercase font-bold tracking-wider">Net Monthly Profit</div>
                  <div className="text-2xl font-extrabold text-emerald-700 font-mono mt-1">
                    ₹{projections.netMonthlyProfit.toLocaleString('en-IN')}
                  </div>
                  <div className="text-[10px] text-emerald-600 mt-0.5">After grid power & maintenance</div>
                </div>

                <div className="p-4 rounded-2xl bg-purple-50/70 border border-purple-200 col-span-2 sm:col-span-1">
                  <div className="text-[10px] text-purple-800 uppercase font-bold tracking-wider">Annual Net Income</div>
                  <div className="text-2xl font-extrabold text-purple-700 font-mono mt-1">
                    ₹{projections.annualNetProfit.toLocaleString('en-IN')}
                  </div>
                  <div className="text-[10px] text-purple-600 mt-0.5">{projections.annualRoiPct}% Return on Capital</div>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-2">
                <div className="font-bold text-slate-800">Why ChargeSense Station Business Wins:</div>
                <div className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Lower maintenance cost with automated OCPP 2.0.1 remote fault clearing.</span>
                </div>
                <div className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Priority listing on ChargeSense AI EV Driver Portal for instant footfall.</span>
                </div>
              </div>
            </div>

          </div>
        </div>
      </div>

      {/* ── 4. COMMERCIAL SEGMENTS & USE CASES (MATCHING ECOGEARS) ── */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="text-center space-y-3 mb-14">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold uppercase tracking-wider">
            Public & Commercial Spaces
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight font-space">
            Tailored Charging Solutions for Every Business
          </h2>
          <p className="text-slate-600 text-sm sm:text-base max-w-2xl mx-auto">
            ChargeSense AI assists you to set up fast EV charging at any commercial property in a hassle-free manner.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            {
              title: 'Hotels & Shopping Malls',
              desc: 'Providing EV charging as an amenity increases footfall of affluent customers who spend 30-45 minutes dining or shopping.',
              image: 'https://images.unsplash.com/photo-1549399542-7e3f8b79c341?w=600&auto=format&fit=crop&q=80',
              badge: 'Retail Footfall Boost'
            },
            {
              title: 'Offices & Hospitals',
              desc: 'Monetize basement parking spaces while helping your organization achieve green ESG sustainability benchmarks.',
              image: 'https://images.unsplash.com/photo-1583121274602-3e2820c69888?w=600&auto=format&fit=crop&q=80',
              badge: 'Basement Parking Monetization'
            },
            {
              title: 'Commercial EV Fleets',
              desc: 'Dedicated high-uptime hubs for electric taxis (Uber/BluSmart), commercial 3-wheelers, and last-mile delivery fleets.',
              image: 'https://images.unsplash.com/photo-1606664515524-ed2f786a0bd6?w=600&auto=format&fit=crop&q=80',
              badge: 'Fleet Depot Charging'
            },
            {
              title: 'Housing Societies & Highrises',
              desc: 'Unmanned smart residential EV wallboxes with automated sub-metering and individual resident app billing.',
              image: 'https://images.unsplash.com/photo-1558441719-5b0c9a41c107?w=600&auto=format&fit=crop&q=80',
              badge: 'Residential Amenity'
            }
          ].map((item, idx) => (
            <div key={idx} className="rounded-3xl bg-white border border-slate-200 overflow-hidden shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between">
              <div>
                <div className="h-44 overflow-hidden relative">
                  <img src={item.image} alt={item.title} className="w-full h-full object-cover" />
                  <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded-full bg-slate-900/80 backdrop-blur text-white text-[10px] font-bold">
                    {item.badge}
                  </span>
                </div>
                <div className="p-5 space-y-2">
                  <h3 className="text-base font-bold text-slate-900 font-space">{item.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>
                </div>
              </div>
              <div className="px-5 pb-5">
                <a href="#apply-form" className="text-xs font-bold text-emerald-700 hover:text-emerald-800 flex items-center gap-1">
                  <span>Get in touch &gt;</span>
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── 5. APPLICATION / HOST SPACE FORM ── */}
      <div id="apply-form" className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="rounded-3xl bg-white border border-slate-200 p-6 sm:p-10 shadow-lg">
          {submitted ? (
            <div className="text-center py-12 space-y-4">
              <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto text-2xl">
                <CheckCircle2 className="w-10 h-10" />
              </div>
              <h3 className="text-2xl font-extrabold text-slate-900 font-space">Application Submitted Successfully!</h3>
              <p className="text-slate-600 text-xs sm:text-sm max-w-md mx-auto leading-relaxed">
                Thank you, <strong className="text-slate-900">{formData.name}</strong>. Our MPPKVVCL technical deployment team will inspect your property in <strong>{formData.city}</strong> within 48 hours for an electrical load and feasibility audit.
              </p>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 font-mono max-w-sm mx-auto">
                Application Reference: MP-CPO-2026-90812
              </div>
              <button
                onClick={() => setSubmitted(false)}
                className="mt-6 px-6 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-all"
              >
                Submit Another Property
              </button>
            </div>
          ) : (
            <div>
              <div className="flex items-center gap-2 mb-2">
                <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <Building2 className="w-4 h-4" />
                </div>
                <h3 className="text-2xl font-extrabold text-slate-900 font-space">Apply to Host an EV Charging Station</h3>
              </div>
              <p className="text-xs sm:text-sm text-slate-500 mb-8">
                Fill out the details below to request a site survey. Zero upfront capex revenue-sharing options available.
              </p>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Full Name *</label>
                    <input
                      required
                      type="text"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder="e.g. Vijay Verma"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Mobile / WhatsApp Number *</label>
                    <input
                      required
                      type="tel"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      placeholder="e.g. +91 98765 43210"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Email Address *</label>
                    <input
                      required
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      placeholder="e.g. vijay@propertygroup.in"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Business / Property Name</label>
                    <input
                      type="text"
                      value={formData.company}
                      onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                      placeholder="e.g. Palasia City Mall / Hotel Grand"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">City / District</label>
                    <select
                      value={formData.city}
                      onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-emerald-500 bg-white"
                    >
                      <option>Indore</option>
                      <option>Bhopal</option>
                      <option>Ujjain</option>
                      <option>Gwalior</option>
                      <option>Jabalpur</option>
                      <option>Dewas / Pithampur</option>
                      <option>Other MP District</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Location Type</label>
                    <select
                      value={formData.locationType}
                      onChange={(e) => setFormData({ ...formData, locationType: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-emerald-500 bg-white"
                    >
                      <option>Commercial Mall / Retail Complex</option>
                      <option>Hotel / Resort / Highway Dhaba</option>
                      <option>Hospital / Clinic</option>
                      <option>Office Park / IT Hub</option>
                      <option>Residential Society / Highrise</option>
                      <option>Dedicated EV Fleet Hub</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Available Parking Spots</label>
                    <select
                      value={formData.parkingSpots}
                      onChange={(e) => setFormData({ ...formData, parkingSpots: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-emerald-500 bg-white"
                    >
                      <option>2 Spots (AC Wallbox)</option>
                      <option>4 Spots (Dual Fast Charger)</option>
                      <option>8+ Spots (Multi-gun Hub)</option>
                      <option>15+ Spots (Full Plazas)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Current Electrical Sanctioned Load</label>
                  <select
                    value={formData.powerCapacity}
                    onChange={(e) => setFormData({ ...formData, powerCapacity: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-emerald-500 bg-white"
                  >
                    <option>Under 25 kW (Single AC)</option>
                    <option>25 - 60 kW (Fast DC)</option>
                    <option>60 - 150 kW (Ultra-Fast Plaza)</option>
                    <option>Dedicated Substation / HT Connection</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Additional Notes / Landmarks</label>
                  <textarea
                    rows={3}
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    placeholder="Provide specific location details, nearby arterial roads, or daily customer footfall..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all shadow-md flex items-center justify-center gap-2"
                >
                  <Building2 className="w-4 h-4" />
                  <span>Submit Partner Application for Feasibility Survey</span>
                </button>
              </form>
            </div>
          )}
        </div>
      </div>

      {/* ── 6. FREQUENTLY ASKED QUESTIONS (MATCHING ECOGEARS) ── */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="text-center space-y-3 mb-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-bold uppercase tracking-wider">
            Business FAQs
          </div>
          <h2 className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight font-space">
            Frequently Asked Questions
          </h2>
          <p className="text-slate-600 text-xs sm:text-sm">
            Everything you need to know about starting an EV charging station business in India.
          </p>
        </div>

        <div className="space-y-4">
          {ECOCHARGER_FAQS.map((faq, idx) => {
            const isOpen = activeFaq === idx
            return (
              <div
                key={idx}
                className="border border-slate-200 rounded-2xl bg-white overflow-hidden shadow-xs transition-all"
              >
                <button
                  onClick={() => setActiveFaq(isOpen ? null : idx)}
                  className="w-full flex items-center justify-between p-5 text-left text-sm sm:text-base font-bold text-slate-900 hover:text-emerald-600 transition-colors"
                >
                  <span>{faq.q}</span>
                  {isOpen ? (
                    <ChevronUp className="w-5 h-5 text-emerald-600 flex-shrink-0" />
                  ) : (
                    <ChevronDown className="w-5 h-5 text-slate-400 flex-shrink-0" />
                  )}
                </button>
                {isOpen && (
                  <div className="px-5 pb-5 pt-1 text-xs sm:text-sm text-slate-600 leading-relaxed border-t border-slate-100">
                    {faq.a}
                  </div>
                )}
              </div>
            )
          })}
        </div>

        {/* Contact Footer Banner Matching Ecogears */}
        <div className="mt-12 p-8 rounded-3xl bg-slate-900 text-white text-center space-y-4 shadow-xl">
          <h3 className="text-xl font-extrabold font-space">Want to talk to our EV Infrastructure Experts?</h3>
          <p className="text-xs sm:text-sm text-slate-300 max-w-lg mx-auto">
            Our engineers provide complete hardware selection, MPPKVVCL grid feasibility approvals, and automated billing software.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-6 text-xs text-emerald-300 font-semibold pt-2">
            <span className="flex items-center gap-1.5"><Mail className="w-4 h-4 text-emerald-400" /> business@chargesense.ai</span>
            <span className="flex items-center gap-1.5"><Building2 className="w-4 h-4 text-emerald-400" /> MPPKVVCL Discom Smart Grid Node</span>
            <span className="flex items-center gap-1.5"><MapPin className="w-4 h-4 text-emerald-400" /> Indore Smart Grid Command Hub</span>
          </div>
        </div>
      </div>

    </div>
  )
}
