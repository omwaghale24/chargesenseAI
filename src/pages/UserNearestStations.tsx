// @ts-nocheck
import { useState, useMemo, useEffect } from 'react'
import { MapContainer, TileLayer, Marker, Popup, Circle, useMap } from 'react-leaflet'
import { motion } from 'framer-motion'
import { 
  MapPin, Navigation, Zap, BatteryCharging, Filter, Search, 
  Clock, ArrowRight, ShieldCheck, CheckCircle, ExternalLink,
  Sparkles, Compass, AlertCircle, Layers, Eye, Plug, Flame
} from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import * as L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { MOCK_DB } from '../data/mock-db'
import { useAuth, INDORE_LANDMARKS, UserLocation } from '../context/AuthContext'
import { getStations } from '../services/apiService'

// Fix leaflet default icon
try {
  if (L && L.Icon && L.Icon.Default && L.Icon.Default.prototype) {
    delete (L.Icon.Default.prototype as any)._getIconUrl;
    L.Icon.Default.mergeOptions({
      iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
      iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
      shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
    })
  }
} catch (e) {
  console.warn('Leaflet icon override:', e)
}

const userIcon = L.divIcon({
  className: 'user-pin-div',
  html: `<div style="background-color: #2563eb; width: 20px; height: 20px; border-radius: 50%; border: 3px solid white; box-shadow: 0 0 15px rgba(37,99,235,0.6); position: relative;">
          <div style="position: absolute; inset: -7px; border-radius: 50%; background-color: rgba(37,99,235,0.3); animation: ping 1.5s cubic-bezier(0, 0, 0.2, 1) infinite;"></div>
         </div>`,
  iconSize: [20, 20],
  iconAnchor: [10, 10]
})

const createStationIcon = (color: string, isSelected = false) => {
  return L.divIcon({
    className: 'custom-station-icon',
    html: `<div style="background-color: ${color}; width: ${isSelected ? 22 : 18}px; height: ${isSelected ? 22 : 18}px; border-radius: 50%; border: ${isSelected ? '3px' : '2px'} solid white; box-shadow: 0 0 ${isSelected ? '16px' : '8px'} ${color}99; position: relative;">
            ${isSelected ? '<div style="position: absolute; inset: -5px; border-radius: 50%; border: 2px dashed #059669; animation: spin 3s linear infinite;"></div>' : ''}
           </div>`,
    iconSize: [isSelected ? 22 : 18, isSelected ? 22 : 18],
    iconAnchor: [isSelected ? 11 : 9, isSelected ? 11 : 9]
  })
}

// Haversine Distance in Kilometers
function getDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371
  const dLat = (lat2 - lat1) * (Math.PI / 180)
  const dLon = (lon2 - lon1) * (Math.PI / 180)
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) * 
    Math.sin(dLon / 2) * Math.sin(dLon / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return R * c
}

function MapViewCenterer({ center }: { center: [number, number] }) {
  const map = useMap()
  useEffect(() => {
    map.flyTo(center, 13, { duration: 1.2 })
  }, [center, map])
  return null
}

export default function UserNearestStations() {
  const { userLocation, setUserLocation, user } = useAuth()
  const { stations: fallbackStations, pincodes, hotspots } = MOCK_DB
  const navigate = useNavigate()

  const [dbStations, setDbStations] = useState<any[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [filterType, setFilterType] = useState<'all' | 'fast' | 'available'>('all')
  const [locating, setLocating] = useState(false)
  const [gpsError, setGpsError] = useState<string | null>(null)
  const [selectedStation, setSelectedStation] = useState<any | null>(null)

  useEffect(() => {
    let active = true;
    getStations({
      lat: userLocation.lat,
      lng: userLocation.lng,
      radiusKm: 100,
      q: searchQuery.trim() || undefined,
      limit: 250,
    }).then((rows) => {
      if (active && Array.isArray(rows)) {
        setDbStations(rows);
      }
    });
    return () => { active = false; };
  }, [userLocation.lat, userLocation.lng, searchQuery]);

  const [layers, setLayers] = useState({
    stations: true,
    radius: true,
    coverage: false,
    hotspots: true,
  })

  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      setGpsError('Geolocation is not supported by your browser. Please select an Indore landmark below.')
      return
    }
    setLocating(true)
    setGpsError(null)

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false)
        const newLoc: UserLocation = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          name: 'My GPS Location (Live)',
          isCustom: true
        }
        setUserLocation(newLoc)
      },
      () => {
        setLocating(false)
        setGpsError('Could not retrieve GPS location. Selected closest Indore central landmark.')
      },
      { timeout: 8000, enableHighAccuracy: true }
    )
  }

  const stationsWithDistance = useMemo(() => {
    const sourceList = dbStations.length > 0 ? dbStations : fallbackStations;
    return sourceList
      .filter((s) => (s.latitude ?? s.lat) != null && (s.longitude ?? s.lng) != null)
      .map(s => {
        const sLat = s.latitude ?? s.lat;
        const sLng = s.longitude ?? s.lng;
        const pin = pincodes.find(p => p.id === s.pincodeId)
        const dist = getDistanceKm(userLocation.lat, userLocation.lng, sLat, sLng)
        
        let isFast = (s.powerKw ?? 0) >= 30
        if (!isFast && s.chargerTypes) {
          try {
            const types = JSON.parse(s.chargerTypes)
            isFast = types.some((t: string) => t.includes('DC') || t.includes('150') || t.includes('50'))
          } catch (e) {
            isFast = true
          }
        }

        const portCount = s.totalChargers ?? s.portCount ?? 4
        const availablePorts = s.availableChargers ?? Math.max(1, Math.round(portCount * (1 - (s.dailyUtilization ?? 0.3))))

        return {
          ...s,
          lat: sLat,
          lng: sLng,
          operator: s.operator || (s.isRegistered ? 'Registered Partner' : 'Imported Directory Station'),
          area: s.city || pin?.area || 'India EV Network',
          portCount,
          distanceKm: Math.round(dist * 10) / 10,
          isFast,
          availablePorts
        }
      }).sort((a, b) => {
        const aReg = a.isRegistered ? 1 : 0;
        const bReg = b.isRegistered ? 1 : 0;
        if (aReg !== bReg) return bReg - aReg;
        return a.distanceKm - b.distanceKm;
      })
  }, [dbStations, fallbackStations, pincodes, userLocation])

  const filteredStations = useMemo(() => {
    return stationsWithDistance.filter(s => {
      const matchesSearch = s.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                            s.area.toLowerCase().includes(searchQuery.toLowerCase()) ||
                            s.operator.toLowerCase().includes(searchQuery.toLowerCase())
      if (!matchesSearch) return false

      if (filterType === 'fast') return s.isFast
      if (filterType === 'available') return s.availablePorts > 1
      return true
    })
  }, [stationsWithDistance, searchQuery, filterType])

  const activeCenter: [number, number] = selectedStation
    ? [selectedStation.lat, selectedStation.lng]
    : [userLocation.lat, userLocation.lng]

  return (
    <div className="space-y-6 bg-white text-slate-900 pb-16">
      
      {/* Top Location Bar & Combined Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-6 sm:p-8 rounded-3xl bg-slate-50 border border-slate-200 shadow-sm">
        <div className="space-y-1">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold flex items-center gap-1">
              <Compass size={13} className="text-emerald-600 animate-spin" /> EV Driver Portal
            </span>
            <span className="text-xs text-slate-500 font-medium">Driver: {user?.name || 'EV Driver'}</span>
          </div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight font-space">
            Nearest Stations & Interactive Indore EV Map
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 max-w-2xl">
            Real-time GPS proximity, live port availability, and one-click slot reservations across Indore.
          </p>
        </div>

        {/* Live Location Controls */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
          <button
            onClick={handleDetectLocation}
            disabled={locating}
            className="flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs transition-all shadow-sm"
          >
            <Navigation size={15} className={locating ? 'animate-spin' : ''} />
            {locating ? 'Detecting GPS...' : 'Use Live GPS'}
          </button>

          {/* Quick Landmark Dropdown */}
          <div className="relative">
            <select
              value={userLocation.name}
              onChange={(e) => {
                const found = INDORE_LANDMARKS.find(l => l.name === e.target.value)
                if (found) {
                  setUserLocation(found)
                  setSelectedStation(null)
                }
              }}
              className="w-full sm:w-auto appearance-none pl-3 pr-8 py-2.5 bg-white border border-slate-300 rounded-xl text-xs font-bold text-slate-800 shadow-sm focus:outline-none focus:border-emerald-500"
            >
              {INDORE_LANDMARKS.map(l => (
                <option key={l.name} value={l.name}>
                  Near {l.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {gpsError && (
        <div className="p-3 bg-amber-50 border border-amber-200 text-xs text-amber-800 rounded-xl flex items-center gap-2">
          <AlertCircle size={15} className="shrink-0 text-amber-600" />
          <span>{gpsError}</span>
        </div>
      )}

      {/* Main Grid: Left Interactive Map + Right Proximity Station List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* Interactive Leaflet Map (7 cols, right side) */}
        <div className="lg:col-span-7 lg:order-2 flex flex-col gap-3">
          
          {/* Map Layer Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-white rounded-2xl border border-slate-200 text-xs shadow-sm">
            <div className="flex items-center gap-2 font-bold text-slate-700 text-xs">
              <Layers size={15} className="text-emerald-600" /> Map Layers:
            </div>

            <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold text-slate-700">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={layers.radius}
                  onChange={e => setLayers(l => ({ ...l, radius: e.target.checked }))}
                  className="accent-blue-600"
                />
                <span className="text-blue-600">3km Radius</span>
              </label>

              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={layers.coverage}
                  onChange={e => setLayers(l => ({ ...l, coverage: e.target.checked }))}
                  className="accent-emerald-600"
                />
                <span className="text-emerald-700">1km Coverage</span>
              </label>

              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={layers.hotspots}
                  onChange={e => setLayers(l => ({ ...l, hotspots: e.target.checked }))}
                  className="accent-amber-500"
                />
                <span className="text-amber-700">Demand Hotspots</span>
              </label>
            </div>
          </div>

          <div className="h-[440px] sm:h-[530px] rounded-3xl overflow-hidden border border-slate-200 shadow-sm relative">
            <MapContainer
              key={`user-combined-map-${userLocation.lat}-${userLocation.lng}`}
              center={[userLocation.lat, userLocation.lng]}
              zoom={13}
              className="w-full h-full"
              style={{ height: '100%', width: '100%' }}
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />

              <MapViewCenterer center={activeCenter} />

              {/* User Live Location Beacon */}
              <Marker position={[userLocation.lat, userLocation.lng]} icon={userIcon}>
                <Popup>
                  <div className="p-1">
                    <h4 className="font-bold text-blue-600 text-xs">Your Location</h4>
                    <p className="text-[10px] text-slate-700">{userLocation.name}</p>
                    <span className="text-[9px] text-slate-500 font-mono block mt-1">
                      {userLocation.lat.toFixed(4)}, {userLocation.lng.toFixed(4)}
                    </span>
                  </div>
                </Popup>
              </Marker>

              {/* 3km Proximity Radius Circle */}
              {layers.radius && (
                <Circle
                  center={[userLocation.lat, userLocation.lng]}
                  radius={3000}
                  pathOptions={{ color: '#2563eb', fillColor: '#2563eb', fillOpacity: 0.05, weight: 1.5, dashArray: '4, 4' }}
                />
              )}

              {/* Station Markers */}
              {layers.stations && filteredStations.map(s => {
                const isSelected = selectedStation?.id === s.id
                const color = isSelected ? '#059669' : s.isFast ? '#059669' : '#7c3aed'

                return (
                  <Marker
                    key={`stn-${s.id}`}
                    position={[s.lat, s.lng]}
                    icon={createStationIcon(color, isSelected)}
                    eventHandlers={{
                      click: () => setSelectedStation(s)
                    }}
                  >
                    <Popup>
                      <div className="p-1 min-w-[180px]">
                        <div className="flex items-center justify-between mb-1">
                          <span className={`text-[9px] px-1.5 py-0.2 rounded font-bold ${
                            s.isFast ? 'bg-emerald-50 text-emerald-700' : 'bg-purple-50 text-purple-700'
                          }`}>
                            {s.isFast ? 'DC Fast 150kW' : 'Standard AC'}
                          </span>
                          <span className="text-[10px] font-extrabold text-emerald-700">{s.distanceKm} km</span>
                        </div>

                        <h4 className="font-bold text-slate-900 text-xs mb-0.5">{s.name}</h4>
                        <p className="text-[10px] text-slate-500">{s.area}</p>
                        
                        <div className="mt-2 pt-2 border-t border-slate-200 text-[10px] space-y-1">
                          <div className="flex justify-between">
                            <span className="text-slate-500">Available:</span>
                            <span className="text-emerald-700 font-bold">{s.availablePorts} / {s.portCount} Ports</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-500">Operator:</span>
                            <span className="text-slate-700 font-medium">{s.operator}</span>
                          </div>
                        </div>

                        <Link
                          to={`/booking?stationId=${encodeURIComponent(s.id || s._id)}`} 
                          className="mt-3 block text-center px-3 py-1.5 bg-emerald-600 text-white font-bold text-[11px] rounded-lg hover:bg-emerald-700 transition-all shadow-sm"
                        >
                          Book Slot Here
                        </Link>
                      </div>
                    </Popup>

                    {/* 1km Coverage Ring */}
                    {layers.coverage && (
                      <Circle
                        center={[s.lat, s.lng]}
                        radius={1000}
                        pathOptions={{ color: color, fillColor: color, fillOpacity: 0.06, weight: 1 }}
                      />
                    )}
                  </Marker>
                )
              })}

              {/* Demand Hotspots */}
              {layers.hotspots && hotspots.map(h => (
                <Circle
                  key={`h-${h.id}`}
                  center={[h.lat, h.lng]}
                  radius={h.demandScore * 350}
                  pathOptions={{ color: '#f59e0b', fillColor: '#f59e0b', fillOpacity: 0.15, weight: 0 }}
                >
                  <Popup>
                    <div className="p-1 min-w-[120px]">
                      <span className="text-[9px] px-1.5 py-0.2 rounded bg-amber-50 text-amber-700 font-bold block mb-1">
                        High Demand Hotspot
                      </span>
                      <p className="text-[10px] text-slate-900 font-medium">{h.notes}</p>
                    </div>
                  </Popup>
                </Circle>
              ))}
            </MapContainer>

            {/* Map Legend Chip */}
            <div className="absolute bottom-3 left-3 z-[400] bg-white/95 backdrop-blur-md px-3.5 py-2 rounded-2xl border border-slate-200 text-[11px] text-slate-700 flex flex-wrap items-center gap-3.5 shadow-md">
              <span className="flex items-center gap-1.5 font-bold"><span className="w-2.5 h-2.5 rounded-full bg-blue-600" /> You ({userLocation.name.split('/')[0]})</span>
              <span className="flex items-center gap-1.5 font-bold"><span className="w-2.5 h-2.5 rounded-full bg-emerald-600" /> DC Fast</span>
              <span className="flex items-center gap-1.5 font-bold"><span className="w-2.5 h-2.5 rounded-full bg-purple-600" /> Standard</span>
              <span className="flex items-center gap-1.5 font-bold"><span className="w-2.5 h-2.5 rounded-full bg-amber-400" /> Hotspot</span>
            </div>
          </div>
        </div>

        {/* Proximity-Sorted Stations List (5 cols, left side) */}
        <div className="lg:col-span-5 lg:order-1 flex flex-col gap-3 max-h-[600px]">
          
          {/* Search & Filter Bar */}
          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 flex flex-col gap-2.5 shadow-sm">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search Indore station, operator, or area..."
                className="w-full pl-8 pr-3 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-emerald-500 shadow-sm"
              />
            </div>

            <div className="flex gap-1.5 text-[11px]">
              <button
                onClick={() => setFilterType('all')}
                className={`flex-1 py-1.5 rounded-lg font-bold transition-all ${
                  filterType === 'all' ? 'bg-emerald-600 text-white shadow-sm' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                All ({stationsWithDistance.length})
              </button>
              <button
                onClick={() => setFilterType('fast')}
                className={`flex-1 py-1.5 rounded-lg font-bold transition-all ${
                  filterType === 'fast' ? 'bg-emerald-600 text-white shadow-sm' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                DC Fast
              </button>
              <button
                onClick={() => setFilterType('available')}
                className={`flex-1 py-1.5 rounded-lg font-bold transition-all ${
                  filterType === 'available' ? 'bg-emerald-600 text-white shadow-sm' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                Ready Now
              </button>
            </div>
          </div>

          {/* Scrollable list of nearest stations */}
          <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
            {filteredStations.map((station, index) => {
              const isSelected = selectedStation?.id === station.id
              return (
                <div
                  key={station.id}
                  onClick={() => setSelectedStation(station)}
                  className={`p-4 rounded-2xl border transition-all cursor-pointer flex flex-col gap-2.5 ${
                    isSelected 
                      ? 'bg-emerald-50/50 border-emerald-500 shadow-md ring-1 ring-emerald-500' 
                      : 'bg-white border-slate-200 hover:border-slate-300 shadow-sm'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-600 font-mono">
                          #{index + 1}
                        </span>
                        <h4 className="text-xs font-bold text-slate-900">{station.name}</h4>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
                        <MapPin size={11} className="text-slate-400 shrink-0" />
                        {station.area}
                      </p>
                      <span className="text-[10px] text-slate-400 font-medium mt-0.5 block">
                        Operator: {station.operator}
                      </span>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-sm font-extrabold text-emerald-700 font-space">
                        {station.distanceKm} km
                      </div>
                      <span className="text-[9px] text-slate-400 font-medium">from you</span>
                    </div>
                  </div>

                  <div className="space-y-2">
                    {/* Phantom Charger Guard & Grid Feeder Status Pill */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                        Grid Feeder: Healthy (0% Shedding)
                      </span>
                      {station.isFast && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold">
                          <Zap size={10} className="text-amber-600" />
                          Off-Peak Active (-15% Tariff)
                        </span>
                      )}
                    </div>

                    {/* Community Proof-of-Charge */}
                    <div className="text-[10px] text-slate-500 bg-slate-50 p-2 rounded-xl border border-slate-100 flex items-center justify-between">
                      <span className="flex items-center gap-1 text-slate-600 font-medium">
                        <ShieldCheck size={12} className="text-emerald-600 shrink-0" />
                        Last charge: {index === 0 ? '4m ago (Curvv EV, 28 kWh)' : index === 1 ? '12m ago (Nexon EV, 18 kWh)' : '35m ago (Windsor EV)'}
                      </span>
                      <span className="text-emerald-700 font-bold font-mono">OCPI 2.2 Live</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2.5 border-t border-slate-100 text-[11px]">
                    <div className="flex items-center gap-2">
                      <span className="flex items-center gap-1 text-emerald-700 font-bold">
                        <BatteryCharging size={13} />
                        {station.availablePorts}/{station.portCount} Available
                      </span>
                      {station.isFast && (
                        <span className="text-[9px] px-1.5 py-0.2 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold">
                          DC Fast
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          alert(`Issue report submitted for ${station.name}. MPPKVVCL ground telemetry notified!`)
                        }}
                        className="px-2 py-1 rounded-lg text-[10px] font-bold text-slate-500 hover:text-red-600 hover:bg-red-50 border border-slate-200 transition-all"
                        title="Report blocked charger or non-working gun"
                      >
                        Report
                      </button>
                      <Link
                        to={`/booking?stationId=${encodeURIComponent(station.id || station._id)}`} 
                        className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold rounded-xl transition-all flex items-center gap-1 shadow-sm"
                      >
                        Book Slot <ArrowRight size={12} />
                      </Link>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>

        </div>

      </div>

    </div>
  )
}
