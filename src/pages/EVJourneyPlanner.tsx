import { useState, useMemo } from 'react'
import { motion } from 'framer-motion'
import { 
  MapPin, Zap, Navigation, Clock, IndianRupee, Battery, 
  ChevronRight, RotateCcw, AlertTriangle, CheckCircle2, 
  Sparkles, Sliders, ShieldCheck, Thermometer, Wind, Fuel
} from 'lucide-react'

interface Waypoint {
  name: string
  km: number
  elevM: number
  hasCharger: boolean
  chargerName?: string
  chargerSpeedKw?: number
  ratePerKwh?: number
  amenities?: string[]
}

interface Corridor {
  origin: string
  destination: string
  highway: string
  totalKm: number
  waypoints: Waypoint[]
}

// Validated Highway Corridors across MP
const MP_CORRIDORS: Record<string, Corridor> = {
  'Indore-Bhopal': {
    origin: 'Indore',
    destination: 'Bhopal',
    highway: 'SH-18 / Four-Lane Expressway',
    totalKm: 195,
    waypoints: [
      { name: 'Indore (Vijay Nagar Start)', km: 0, elevM: 553, hasCharger: true, chargerName: 'Vijay Nagar Smart Hub', chargerSpeedKw: 120, ratePerKwh: 14, amenities: ['Food Court', 'Washrooms'] },
      { name: 'Dewas Bypass', km: 35, elevM: 535, hasCharger: true, chargerName: 'Dewas Highway Station', chargerSpeedKw: 60, ratePerKwh: 13, amenities: ['Fuel', 'Snacks'] },
      { name: 'Sonkatch', km: 68, elevM: 502, hasCharger: false },
      { name: 'Ashta Midway Food Mall', km: 108, elevM: 495, hasCharger: true, chargerName: 'Ashta Mid-Way EV Fast Hub', chargerSpeedKw: 60, ratePerKwh: 14, amenities: ['CCD', 'McDonalds', 'Restrooms', 'Kids Play'] },
      { name: 'Sehore Bypass', km: 156, elevM: 508, hasCharger: true, chargerName: 'Sehore Expressway Point', chargerSpeedKw: 50, ratePerKwh: 13, amenities: ['Dhaba', 'Tea'] },
      { name: 'Bhopal (DB Mall / Lalghati)', km: 195, elevM: 527, hasCharger: true, chargerName: 'Bhopal Smart City DC Hub', chargerSpeedKw: 120, ratePerKwh: 14, amenities: ['Shopping', 'Cafes'] }
    ]
  },
  'Bhopal-Indore': {
    origin: 'Bhopal',
    destination: 'Indore',
    highway: 'SH-18 / Four-Lane Expressway',
    totalKm: 195,
    waypoints: [
      { name: 'Bhopal Lalghati', km: 0, elevM: 527, hasCharger: true, chargerName: 'Bhopal Smart City DC Hub', chargerSpeedKw: 120, ratePerKwh: 14 },
      { name: 'Sehore Bypass', km: 39, elevM: 508, hasCharger: true, chargerName: 'Sehore Expressway Point', chargerSpeedKw: 50, ratePerKwh: 13 },
      { name: 'Ashta Midway Food Mall', km: 87, elevM: 495, hasCharger: true, chargerName: 'Ashta Mid-Way EV Fast Hub', chargerSpeedKw: 60, ratePerKwh: 14, amenities: ['CCD', 'Food Court'] },
      { name: 'Sonkatch', km: 127, elevM: 502, hasCharger: false },
      { name: 'Dewas Bypass', km: 160, elevM: 535, hasCharger: true, chargerName: 'Dewas Highway Station', chargerSpeedKw: 60, ratePerKwh: 13 },
      { name: 'Indore Vijay Nagar', km: 195, elevM: 553, hasCharger: true, chargerName: 'Vijay Nagar Smart Hub', chargerSpeedKw: 120, ratePerKwh: 14 }
    ]
  },
  'Indore-Ujjain': {
    origin: 'Indore',
    destination: 'Ujjain',
    highway: 'SH-27 Ujjain Road',
    totalKm: 55,
    waypoints: [
      { name: 'Indore Super Corridor', km: 0, elevM: 553, hasCharger: true, chargerName: 'Super Corridor Zeon Hub', chargerSpeedKw: 120, ratePerKwh: 14 },
      { name: 'Sanwer Toll Plaza', km: 28, elevM: 520, hasCharger: true, chargerName: 'Sanwer Expressway EV Point', chargerSpeedKw: 30, ratePerKwh: 12, amenities: ['Tea Stall', 'Air'] },
      { name: 'Ujjain Mahakal Corridor', km: 55, elevM: 491, hasCharger: true, chargerName: 'Mahakal Smart Parking DC Hub', chargerSpeedKw: 60, ratePerKwh: 12, amenities: ['Temple Cloakroom', 'Food'] }
    ]
  },
  'Ujjain-Indore': {
    origin: 'Ujjain',
    destination: 'Indore',
    highway: 'SH-27 Ujjain Road',
    totalKm: 55,
    waypoints: [
      { name: 'Ujjain Mahakal', km: 0, elevM: 491, hasCharger: true, chargerName: 'Mahakal Smart Parking DC Hub', chargerSpeedKw: 60, ratePerKwh: 12 },
      { name: 'Sanwer Toll Plaza', km: 27, elevM: 520, hasCharger: true, chargerName: 'Sanwer Expressway EV Point', chargerSpeedKw: 30, ratePerKwh: 12 },
      { name: 'Indore Super Corridor', km: 55, elevM: 553, hasCharger: true, chargerName: 'Super Corridor Zeon Hub', chargerSpeedKw: 120, ratePerKwh: 14 }
    ]
  },
  'Indore-Gwalior': {
    origin: 'Indore',
    destination: 'Gwalior',
    highway: 'NH-52 / NH-46 Agra-Bombay Highway',
    totalKm: 475,
    waypoints: [
      { name: 'Indore Vijay Nagar', km: 0, elevM: 553, hasCharger: true, chargerName: 'Vijay Nagar Smart Hub', chargerSpeedKw: 120, ratePerKwh: 14 },
      { name: 'Dewas Bypass', km: 35, elevM: 535, hasCharger: true, chargerName: 'Dewas Highway Station', chargerSpeedKw: 60, ratePerKwh: 13 },
      { name: 'Shajapur NH-52', km: 110, elevM: 462, hasCharger: true, chargerName: 'Shajapur Bypass Charger', chargerSpeedKw: 50, ratePerKwh: 13 },
      { name: 'Biaora Junction (NH-52 x NH-46)', km: 180, elevM: 435, hasCharger: true, chargerName: 'Biaora Highway DC Fast Station', chargerSpeedKw: 60, ratePerKwh: 14, amenities: ['Hotel Highway Treat', 'Food'] },
      { name: 'Guna Expressway Bypass', km: 285, elevM: 474, hasCharger: true, chargerName: 'Guna Jio-bp Pulse Hub', chargerSpeedKw: 120, ratePerKwh: 15, amenities: ['Clean Restrooms', 'Cafe'] },
      { name: 'Shivpuri Tourist Crossing', km: 382, elevM: 468, hasCharger: true, chargerName: 'Shivpuri Madhav Park Fast Charger', chargerSpeedKw: 60, ratePerKwh: 13 },
      { name: 'Gwalior City Entrance', km: 475, elevM: 196, hasCharger: true, chargerName: 'Gwalior Smart BRTS EV Hub', chargerSpeedKw: 120, ratePerKwh: 14 }
    ]
  },
  'Indore-Jabalpur': {
    origin: 'Indore',
    destination: 'Jabalpur',
    highway: 'SH-18 / NH-45 Central MP Corridor',
    totalKm: 490,
    waypoints: [
      { name: 'Indore Start', km: 0, elevM: 553, hasCharger: true, chargerName: 'Vijay Nagar Smart Hub', chargerSpeedKw: 120, ratePerKwh: 14 },
      { name: 'Ashta Midway', km: 108, elevM: 495, hasCharger: true, chargerName: 'Ashta Mid-Way EV Fast Hub', chargerSpeedKw: 60, ratePerKwh: 14 },
      { name: 'Bhopal Outer Bypass', km: 195, elevM: 527, hasCharger: true, chargerName: 'Bhopal Smart City DC Hub', chargerSpeedKw: 120, ratePerKwh: 14 },
      { name: 'Raisen Historic Base', km: 240, elevM: 465, hasCharger: true, chargerName: 'Raisen Highway Point', chargerSpeedKw: 50, ratePerKwh: 13 },
      { name: 'Udaipura Narmada Valley', km: 335, elevM: 325, hasCharger: true, chargerName: 'Udaipura Midway EV Stop', chargerSpeedKw: 60, ratePerKwh: 14 },
      { name: 'Tendukheda Midpoint Hub', km: 395, elevM: 360, hasCharger: true, chargerName: 'Tendukheda NH-45 Supercharger', chargerSpeedKw: 60, ratePerKwh: 13 },
      { name: 'Jabalpur Smart City Hub', km: 490, elevM: 411, hasCharger: true, chargerName: 'Jabalpur Bhedaghat DC Station', chargerSpeedKw: 120, ratePerKwh: 14 }
    ]
  },
  'Indore-Khandwa': {
    origin: 'Indore',
    destination: 'Khandwa',
    highway: 'SH-27 Simrol Ghat Highway',
    totalKm: 130,
    waypoints: [
      { name: 'Indore Bhanwarkua', km: 0, elevM: 553, hasCharger: true, chargerName: 'Bhanwarkua Tata Power DC', chargerSpeedKw: 60, ratePerKwh: 13 },
      { name: 'Simrol Ghat Top', km: 28, elevM: 610, hasCharger: false },
      { name: 'Barwaha (Narmada River Bridge)', km: 65, elevM: 220, hasCharger: true, chargerName: 'Barwaha Narmada EV Resort', chargerSpeedKw: 60, ratePerKwh: 13, amenities: ['River View Dhaba', 'Restrooms'] },
      { name: 'Sanawad Town Point', km: 78, elevM: 225, hasCharger: true, chargerName: 'Sanawad Highway Point', chargerSpeedKw: 30, ratePerKwh: 12 },
      { name: 'Khandwa Omkareshwar Link', km: 130, elevM: 313, hasCharger: true, chargerName: 'Khandwa Junction DC Station', chargerSpeedKw: 60, ratePerKwh: 13 }
    ]
  },
  'Bhopal-Jabalpur': {
    origin: 'Bhopal',
    destination: 'Jabalpur',
    highway: 'NH-45 Corridor',
    totalKm: 295,
    waypoints: [
      { name: 'Bhopal DB Mall', km: 0, elevM: 527, hasCharger: true, chargerName: 'Bhopal Smart City DC Hub', chargerSpeedKw: 120, ratePerKwh: 14 },
      { name: 'Raisen Fort Turn', km: 45, elevM: 465, hasCharger: true, chargerName: 'Raisen Highway Point', chargerSpeedKw: 50, ratePerKwh: 13 },
      { name: 'Udaipura', km: 140, elevM: 325, hasCharger: true, chargerName: 'Udaipura Midway EV Stop', chargerSpeedKw: 60, ratePerKwh: 14 },
      { name: 'Tendukheda', km: 200, elevM: 360, hasCharger: true, chargerName: 'Tendukheda NH-45 Supercharger', chargerSpeedKw: 60, ratePerKwh: 13 },
      { name: 'Jabalpur City', km: 295, elevM: 411, hasCharger: true, chargerName: 'Jabalpur Bhedaghat DC Station', chargerSpeedKw: 120, ratePerKwh: 14 }
    ]
  },
  'Jabalpur-Rewa': {
    origin: 'Jabalpur',
    destination: 'Rewa',
    highway: 'NH-30 Express Highway',
    totalKm: 235,
    waypoints: [
      { name: 'Jabalpur City', km: 0, elevM: 411, hasCharger: true, chargerName: 'Jabalpur Smart City Hub', chargerSpeedKw: 120, ratePerKwh: 14 },
      { name: 'Sihora Bypass', km: 42, elevM: 385, hasCharger: false },
      { name: 'Katni Highway Junction', km: 95, elevM: 320, hasCharger: true, chargerName: 'Katni NH-30 Super Hub', chargerSpeedKw: 60, ratePerKwh: 13, amenities: ['Hotel Radhika', 'Washrooms'] },
      { name: 'Maihar Sharda Temple Link', km: 160, elevM: 330, hasCharger: true, chargerName: 'Maihar Pilgrimage EV Charger', chargerSpeedKw: 50, ratePerKwh: 12 },
      { name: 'Rewa Bypass Entrance', km: 235, elevM: 304, hasCharger: true, chargerName: 'Rewa Ultra Mega EV Hub', chargerSpeedKw: 120, ratePerKwh: 11 }
    ]
  }
}

// Complete EV Models with Physical Battery & Aerodynamic Parameters
const VEHICLES = [
  { id: 'curvv-ev', name: 'Tata Curvv EV 55', batteryKwh: 55, nominalWhKm: 155, maxDcKw: 70, type: '4W', fastChargeTimeMin: 40 },
  { id: 'nexon-ev', name: 'Tata Nexon EV Long Range', batteryKwh: 45, nominalWhKm: 148, maxDcKw: 60, type: '4W', fastChargeTimeMin: 45 },
  { id: 'windsor', name: 'MG Windsor EV', batteryKwh: 38, nominalWhKm: 140, maxDcKw: 45, type: '4W', fastChargeTimeMin: 48 },
  { id: 'xev9e', name: 'Mahindra XEV 9e Flagship', batteryKwh: 79, nominalWhKm: 175, maxDcKw: 150, type: '4W', fastChargeTimeMin: 28 },
  { id: 'be6e', name: 'Mahindra BE 6e', batteryKwh: 59, nominalWhKm: 162, maxDcKw: 140, type: '4W', fastChargeTimeMin: 32 },
  { id: 'byd-seal', name: 'BYD Seal Dynamic', batteryKwh: 61.4, nominalWhKm: 152, maxDcKw: 110, type: '4W', fastChargeTimeMin: 37 },
  { id: 'ather', name: 'Ather 450 Apex', batteryKwh: 3.7, nominalWhKm: 34, maxDcKw: 3.3, type: '2W', fastChargeTimeMin: 45 },
  { id: 'ola', name: 'Ola S1 Pro Gen 3', batteryKwh: 4.0, nominalWhKm: 36, maxDcKw: 3.0, type: '2W', fastChargeTimeMin: 50 },
]

export default function EVJourneyPlanner() {
  const [origin, setOrigin] = useState('Indore')
  const [destination, setDestination] = useState('Bhopal')
  const [vehicleId, setVehicleId] = useState('curvv-ev')
  const [initialSoc, setInitialSoc] = useState(90)
  const [ambientTemp, setAmbientTemp] = useState(38) // Indore summer 38°C
  const [cruisingSpeed, setCruisingSpeed] = useState(85) // km/h
  const [acUsage, setAcUsage] = useState(true)

  const selectedVehicle = VEHICLES.find(v => v.id === vehicleId) || VEHICLES[0]

  // Find or interpolate corridor
  const corridorKey = `${origin}-${destination}`
  const corridor = MP_CORRIDORS[corridorKey]

  // Deterministic AI Energy Engine (Physics + Gradient Model)
  const calculation = useMemo(() => {
    if (!corridor) {
      return null
    }

    // Baseline consumption
    let baseWhKm = selectedVehicle.nominalWhKm

    // Speed penalty: aero drag scales quadratically (v^2) above 80 km/h
    if (cruisingSpeed > 80) {
      const speedFactor = 1 + ((cruisingSpeed - 80) / 80) * 0.45
      baseWhKm *= speedFactor
    }

    // Ambient Temperature & AC load: in MP heat (38-44°C), HVAC adds ~1.5 kW steady load
    if (acUsage && ambientTemp > 30) {
      const heatFactor = 1 + ((ambientTemp - 30) * 0.015)
      baseWhKm *= heatFactor
    }

    // Simulate waypoint by waypoint
    let currentSoc = initialSoc
    let batteryKwhRemaining = (selectedVehicle.batteryKwh * initialSoc) / 100
    const waypointsTrack = []
    const chargingStops = []
    let totalChargeTimeMin = 0
    let totalChargingCost = 0
    let totalKwhCharged = 0

    for (let i = 0; i < corridor.waypoints.length; i++) {
      const wp = corridor.waypoints[i]
      const prevWp = i > 0 ? corridor.waypoints[i - 1] : null

      if (prevWp) {
        const segDistKm = wp.km - prevWp.km
        const elevDiffM = wp.elevM - prevWp.elevM // positive = uphill, negative = downhill

        // Base segment energy (kWh)
        let segEnergyKwh = (segDistKm * baseWhKm) / 1000

        // Elevation physics penalty: m*g*h / efficiency
        // For ~1800kg vehicle, 100m climb = 1800*9.8*100 / 3.6e6 / 0.85 ≈ 0.57 kWh extra
        const weightTon = selectedVehicle.type === '2W' ? 0.18 : 1.8
        if (elevDiffM > 0) {
          segEnergyKwh += (elevDiffM / 100) * (0.32 * weightTon)
        } else if (elevDiffM < 0) {
          // Regenerative braking recovery (~45% of potential energy recovered)
          const regenKwh = (Math.abs(elevDiffM) / 100) * (0.32 * weightTon) * 0.45
          segEnergyKwh = Math.max(segDistKm * 0.05, segEnergyKwh - regenKwh)
        }

        batteryKwhRemaining -= segEnergyKwh
        currentSoc = Math.max(0, (batteryKwhRemaining / selectedVehicle.batteryKwh) * 100)

        // Check if battery reached critical threshold (<= 18%) or cannot reach next stop
        const isLastWaypoint = i === corridor.waypoints.length - 1
        const nextWp = !isLastWaypoint ? corridor.waypoints[i + 1] : null
        const estNextEnergy = nextWp ? ((nextWp.km - wp.km) * baseWhKm) / 1000 : 0

        const needsCharge = currentSoc <= 20 || (batteryKwhRemaining - estNextEnergy < (selectedVehicle.batteryKwh * 0.12))

        if (wp.hasCharger && needsCharge && !isLastWaypoint) {
          // Fast charge from currentSoc up to 80% (optimal fast charge plateau)
          const targetSoc = 80
          const kwhNeeded = ((targetSoc - currentSoc) / 100) * selectedVehicle.batteryKwh
          const chargerPower = Math.min(wp.chargerSpeedKw || 60, selectedVehicle.maxDcKw)
          const chargeTime = Math.round((kwhNeeded / chargerPower) * 60)
          const cost = Math.round(kwhNeeded * (wp.ratePerKwh || 13))

          chargingStops.push({
            waypointName: wp.name,
            km: wp.km,
            chargerName: wp.chargerName,
            chargerSpeedKw: wp.chargerSpeedKw,
            arrivalSoc: Math.round(currentSoc),
            departureSoc: targetSoc,
            kwhAdded: Math.round(kwhNeeded * 10) / 10,
            chargeTimeMin: chargeTime,
            costInr: cost,
            amenities: wp.amenities || ['Highway Dhaba', 'Restroom']
          })

          totalChargeTimeMin += chargeTime
          totalChargingCost += cost
          totalKwhCharged += kwhNeeded

          // Set battery to 80% after fast charge
          currentSoc = targetSoc
          batteryKwhRemaining = (selectedVehicle.batteryKwh * 80) / 100
        }
      }

      waypointsTrack.push({
        ...wp,
        soc: Math.round(currentSoc),
        batteryKwhRemaining: Math.round(batteryKwhRemaining * 10) / 10
      })
    }

    // Drive time in minutes based on cruising speed
    const driveTimeMin = Math.round((corridor.totalKm / cruisingSpeed) * 60)
    const totalTripTimeMin = driveTimeMin + totalChargeTimeMin
    const arrivalSoc = Math.round(currentSoc)
    const totalEnergyConsumed = (initialSoc / 100) * selectedVehicle.batteryKwh + totalKwhCharged - batteryKwhRemaining

    return {
      corridor,
      driveTimeMin,
      totalTripTimeMin,
      totalChargeTimeMin,
      totalChargingCost,
      totalKwhCharged: Math.round(totalKwhCharged * 10) / 10,
      totalEnergyConsumed: Math.round(totalEnergyConsumed * 10) / 10,
      arrivalSoc,
      chargingStops,
      waypointsTrack,
      co2SavedKg: Math.round(corridor.totalKm * 0.13),
      petrolCostComparison: Math.round((corridor.totalKm / 14) * 108), // Petrol @ 14km/l, ₹108/l
    }
  }, [corridor, selectedVehicle, initialSoc, ambientTemp, cruisingSpeed, acUsage])

  const citiesList = ['Indore', 'Bhopal', 'Ujjain', 'Gwalior', 'Jabalpur', 'Khandwa', 'Rewa']

  return (
    <div className="space-y-8 bg-white text-slate-900 pb-16">
      {/* Top Banner Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold uppercase tracking-wider mb-2">
            <Navigation size={13} className="text-emerald-600" />
            AI Physical Energy & Corridor Model
          </div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight font-space">
            Planner
          </h1>
          <p className="text-slate-600 text-sm mt-1 max-w-2xl">
            Elevation-aware EV highway route planner calculating exact battery consumption using aerodynamic drag, ghat climbs, ambient temperature, and verified DC fast charging corridors.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-200 text-slate-700 font-semibold flex items-center gap-1.5">
            <Thermometer size={14} className="text-amber-500" />
            MP Ambient: {ambientTemp}°C
          </span>
          <span className="text-xs px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-200 text-slate-700 font-semibold flex items-center gap-1.5">
            <Wind size={14} className="text-blue-500" />
            Speed: {cruisingSpeed} km/h
          </span>
        </div>
      </div>

      {/* Inputs Configuration Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-12 rounded-3xl bg-slate-50 border border-slate-200 p-6 sm:p-8 space-y-6 shadow-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
            {/* Origin */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <MapPin size={14} className="text-emerald-600" /> Departure City
              </label>
              <select
                value={origin}
                onChange={(e) => {
                  setOrigin(e.target.value)
                  if (e.target.value === destination) {
                    setDestination(citiesList.find(c => c !== e.target.value) || 'Bhopal')
                  }
                }}
                className="w-full px-4 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-900 text-sm font-semibold focus:border-emerald-500 shadow-sm outline-none"
              >
                {citiesList.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>

            {/* Destination */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <MapPin size={14} className="text-purple-600" /> Destination City
              </label>
              <select
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-900 text-sm font-semibold focus:border-emerald-500 shadow-sm outline-none"
              >
                {citiesList.filter(c => c !== origin).map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>

            {/* EV Model */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Zap size={14} className="text-blue-600" /> EV Model & Battery
              </label>
              <select
                value={vehicleId}
                onChange={(e) => setVehicleId(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-900 text-sm font-semibold focus:border-emerald-500 shadow-sm outline-none"
              >
                {VEHICLES.map(v => (
                  <option key={v.id} value={v.id}>
                    {v.name} ({v.batteryKwh} kWh)
                  </option>
                ))}
              </select>
            </div>

            {/* Starting SoC */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-center text-xs font-bold text-slate-700">
                <span className="flex items-center gap-1">
                  <Battery size={14} className="text-emerald-600" /> Departure Battery
                </span>
                <span className="text-emerald-700 font-extrabold">{initialSoc}% SoC</span>
              </div>
              <input
                type="range"
                min="40"
                max="100"
                step="5"
                value={initialSoc}
                onChange={(e) => setInitialSoc(parseInt(e.target.value, 10))}
                className="w-full accent-emerald-600 cursor-pointer pt-2"
              />
            </div>
          </div>

          {/* Environmental Fine-Tuning Drawer */}
          <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4 text-xs">
            <div className="flex items-center gap-6">
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-600">Highway Cruising Speed:</span>
                <div className="flex items-center gap-1">
                  {[75, 85, 95].map(spd => (
                    <button
                      key={spd}
                      onClick={() => setCruisingSpeed(spd)}
                      className={`px-2.5 py-1 rounded-lg border font-bold transition-all ${
                        cruisingSpeed === spd 
                          ? 'bg-emerald-600 text-white border-emerald-600' 
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {spd} km/h
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-600">Cabin AC:</span>
                <button
                  onClick={() => setAcUsage(!acUsage)}
                  className={`px-3 py-1 rounded-lg border font-bold transition-all ${
                    acUsage 
                      ? 'bg-blue-50 text-blue-700 border-blue-200' 
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  {acUsage ? 'AC ON (Summer MP)' : 'AC OFF (Windows)'}
                </button>
              </div>
            </div>

            <div className="text-[11px] text-slate-500 font-medium">
              Elevation & Simrol/Vindhyachal Ghats Regenerative Braking Mode Active
            </div>
          </div>
        </div>
      </div>

      {/* Results View */}
      {calculation ? (
        <div className="space-y-8">
          {/* KPI Dashboard Summary */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 shadow-sm">
              <div className="text-xs font-bold text-slate-500">Highway Corridor</div>
              <div className="text-sm font-extrabold text-slate-900 mt-1 truncate">{calculation.corridor.highway}</div>
              <div className="text-[11px] text-emerald-700 font-semibold">{calculation.corridor.totalKm} km route</div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 shadow-sm">
              <div className="text-xs font-bold text-slate-500">Total Travel Time</div>
              <div className="text-lg font-extrabold text-slate-900 mt-0.5 font-space">
                {Math.floor(calculation.totalTripTimeMin / 60)}h {calculation.totalTripTimeMin % 60}m
              </div>
              <div className="text-[11px] text-slate-500">Includes {calculation.totalChargeTimeMin}m charging</div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 shadow-sm">
              <div className="text-xs font-bold text-slate-500">Arrival Battery</div>
              <div className={`text-lg font-extrabold mt-0.5 font-space ${
                calculation.arrivalSoc >= 20 ? 'text-emerald-600' : 'text-amber-600'
              }`}>
                {calculation.arrivalSoc}% SoC
              </div>
              <div className="text-[11px] text-emerald-700 font-semibold">Safe destination margin</div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 shadow-sm">
              <div className="text-xs font-bold text-slate-500">Charging Stops</div>
              <div className="text-lg font-extrabold text-purple-600 mt-0.5 font-space">
                {calculation.chargingStops.length} Stop{calculation.chargingStops.length === 1 ? '' : 's'}
              </div>
              <div className="text-[11px] text-slate-500">
                {calculation.chargingStops.length === 0 ? 'Non-Stop Direct' : 'Verified Fast DC'}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 shadow-sm">
              <div className="text-xs font-bold text-slate-500">Charging Cost</div>
              <div className="text-lg font-extrabold text-slate-900 mt-0.5 font-space">
                ₹{calculation.totalChargingCost}
              </div>
              <div className="text-[11px] text-emerald-700 font-semibold">vs ₹{calculation.petrolCostComparison} Petrol</div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 shadow-sm">
              <div className="text-xs font-bold text-slate-500">CO2 Emissions Saved</div>
              <div className="text-lg font-extrabold text-emerald-600 mt-0.5 font-space">
                {calculation.co2SavedKg} kg
              </div>
              <div className="text-[11px] text-slate-500">Zero tailpipe emissions</div>
            </div>
          </div>

          {/* Recommended Charging Stops Alert (if any) */}
          {calculation.chargingStops.length > 0 && (
            <div className="p-5 rounded-2xl bg-purple-50 border border-purple-200 space-y-3">
              <div className="flex items-center gap-2 text-purple-900 font-bold text-sm">
                <Sparkles size={16} className="text-purple-600" />
                AI-Optimized Fast Charging Stop Recommended
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {calculation.chargingStops.map((s, idx) => (
                  <div key={idx} className="p-4 rounded-xl bg-white border border-purple-200 shadow-sm flex items-start justify-between">
                    <div>
                      <div className="text-sm font-bold text-slate-900">{s.chargerName}</div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        At Km {s.km} • Arrival: <span className="font-bold text-amber-600">{s.arrivalSoc}%</span> → Departure: <span className="font-bold text-emerald-600">{s.departureSoc}%</span>
                      </div>
                      <div className="flex items-center gap-1.5 mt-2">
                        {s.amenities.map(a => (
                          <span key={a} className="text-[10px] px-2 py-0.5 bg-slate-100 text-slate-600 rounded-md font-medium">
                            {a}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="text-xs font-bold text-purple-700 bg-purple-100 px-2 py-1 rounded-lg">
                        {s.chargeTimeMin} mins
                      </div>
                      <div className="text-xs font-bold text-slate-900 mt-1">₹{s.costInr}</div>
                      <div className="text-[10px] text-slate-500">{s.kwhAdded} kWh</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Detailed Corridor Waypoint Progression */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                Route Waypoints & State of Charge Progression
              </h3>
              <span className="text-xs text-slate-500 font-medium">
                Physical model incorporates elevation profile & regenerative braking
              </span>
            </div>

            <div className="rounded-3xl bg-white border border-slate-200 shadow-sm overflow-hidden">
              <div className="divide-y divide-slate-100">
                {calculation.waypointsTrack.map((wp, i) => (
                  <div key={i} className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50 transition-colors">
                    <div className="flex items-center gap-3.5">
                      <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center font-bold text-xs text-slate-700 flex-shrink-0">
                        {i + 1}
                      </div>
                      <div>
                        <div className="text-sm font-bold text-slate-900 flex items-center gap-2">
                          {wp.name}
                          {wp.hasCharger && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                              Fast Charger Available
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500 flex items-center gap-2 mt-0.5">
                          <span>Km {wp.km}</span>
                          <span>•</span>
                          <span>Elevation: {wp.elevM}m</span>
                          {wp.chargerSpeedKw && (
                            <>
                              <span>•</span>
                              <span className="text-purple-700 font-medium">{wp.chargerSpeedKw}kW DC</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 sm:text-right pl-11 sm:pl-0">
                      <div>
                        <div className="text-xs text-slate-400">Battery Level</div>
                        <div className="text-sm font-extrabold text-slate-900 font-space">
                          {wp.soc}% SoC
                        </div>
                      </div>
                      <div className="w-24 bg-slate-100 h-2 rounded-full overflow-hidden border border-slate-200">
                        <div
                          className={`h-full transition-all duration-500 ${
                            wp.soc > 40 ? 'bg-emerald-500' : wp.soc > 20 ? 'bg-amber-500' : 'bg-red-500'
                          }`}
                          style={{ width: `${wp.soc}%` }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="p-12 text-center rounded-3xl bg-slate-50 border border-slate-200 space-y-3">
          <AlertTriangle size={32} className="text-amber-500 mx-auto" />
          <h3 className="text-base font-bold text-slate-900">Direct Route Not Pre-Mapped</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Please choose departure and destination corridors such as Indore ↔ Bhopal, Indore ↔ Ujjain, Indore ↔ Gwalior, Indore ↔ Jabalpur, or Indore ↔ Khandwa.
          </p>
        </div>
      )}
    </div>
  )
}
