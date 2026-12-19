import React, { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  X, Zap, Car, Building2, ChevronRight, ShieldCheck,
  Eye, EyeOff, AlertCircle, Lock, User, Loader2, Sparkles, CheckCircle2, MapPin, Navigation
} from 'lucide-react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useAuth, LoginModalViewType } from '../context/AuthContext'
import { isClerkConfigured } from '../context/ClerkAuthWrapper'
import { SignIn } from '@clerk/clerk-react'
import {
  EvModelRecord,
  getDriverProfile,
  getStations,
  loginDriverWithCredentials,
  recordManagerLoginToDb,
  registerStationInDb,
  searchEvModels,
  syncDriverLoginToDb,
} from '../services/apiService'

export default function LoginModal() {
  const { isLoginModalOpen, closeLoginModal, loginModalView, role } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const [view, setView] = useState<LoginModalViewType>(loginModalView || 'role_select')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [regEmail, setRegEmail] = useState('')
  const [evModels, setEvModels] = useState<EvModelRecord[]>([])
  const [selectedEvKey, setSelectedEvKey] = useState('')
  const [numberPlate, setNumberPlate] = useState('')
  const [chargerReqKw, setChargerReqKw] = useState('50')
  const [unregisteredStations, setUnregisteredStations] = useState<any[]>([])
  const [stationSearch, setStationSearch] = useState('')
  const [selectedExistingStationId, setSelectedExistingStationId] = useState('')
  const [stName, setStName] = useState('')
  const [stAddress, setStAddress] = useState('')
  const [stNearby, setStNearby] = useState('')
  const [stPincode, setStPincode] = useState('')
  const [stCity, setStCity] = useState('Indore')
  const [stState, setStState] = useState('Madhya Pradesh')
  const [stLat, setStLat] = useState('')
  const [stLng, setStLng] = useState('')
  const [stPowerKw, setStPowerKw] = useState('60')
  const [stQuantity, setStQuantity] = useState('4')
  const [stMinPrice, setStMinPrice] = useState('10')
  const [stOpenTime, setStOpenTime] = useState('06:00')
  const [stCloseTime, setStCloseTime] = useState('23:00')
  const [stImageUrl, setStImageUrl] = useState('')
  const [gpsDetecting, setGpsDetecting] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  useEffect(() => {
    if (view === 'driver_register' && evModels.length === 0) {
      searchEvModels({ limit: 500 }).then((res) => setEvModels(res.items))
    }
  }, [view, evModels.length])

  useEffect(() => {
    if (view === 'add_station') {
      getStations({ isRegistered: false, q: stationSearch.trim() || undefined, limit: 30 }).then((rows) => {
        if (Array.isArray(rows)) setUnregisteredStations(rows)
      })
    }
  }, [view, stationSearch])

  // Sync internal view when auth context triggers openLoginModal with target view
  useEffect(() => {
    if (isLoginModalOpen) {
      setView(loginModalView || 'role_select')
      setError('')
      setUsername('')
      setPassword('')
    }
  }, [isLoginModalOpen, loginModalView])

  const reset = () => {
    setView('role_select')
    setUsername('')
    setPassword('')
    setRegEmail('')
    setSelectedEvKey('')
    setNumberPlate('')
    setChargerReqKw('50')
    setError('')
    setIsLoading(false)
  }

  const handleRegisterOwner = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!username.trim() || !regEmail.trim() || !password) {
      setError('Username, email, and password are required.')
      return
    }
    if (!selectedEvKey) {
      setError('Please select your EV from the database dropdown.')
      return
    }
    if (!numberPlate.trim()) {
      setError('Please enter your vehicle number plate.')
      return
    }

    setIsLoading(true)
    try {
      const ev = evModels.find((m) => (m._id || m.brandModelKey) === selectedEvKey)
      const vehicleLabel = ev ? `${ev.brand} ${ev.model}` : selectedEvKey
      const chargerReq = `${Number(chargerReqKw) || 50} kW`

      const syncRes = await syncDriverLoginToDb({
        username: username.trim(),
        password,
        email: regEmail.trim().toLowerCase(),
        name: username.trim(),
        selectedEvModelId: ev?._id || selectedEvKey,
        vehicleBrand: ev?.brand,
        vehicleModel: vehicleLabel,
        numberPlate: numberPlate.trim().toUpperCase(),
        chargerRequirement: chargerReq,
        loginMethod: 'LOCAL_REGISTER',
      })

      if (!syncRes?.token || syncRes?.offline) {
        setError('Unable to save EV Owner account to the database. Please try again.')
        setIsLoading(false)
        return
      }

      const driverAccount = {
        id: syncRes?.user?.id || `usr_${Date.now()}`,
        username: syncRes?.user?.username || username.trim(),
        name: syncRes?.user?.name || username.trim(),
        role: 'user' as const,
        email: syncRes?.user?.email || regEmail.trim().toLowerCase(),
        vehicleModel: syncRes?.user?.vehicleModel || vehicleLabel,
        numberPlate: syncRes?.user?.numberPlate || numberPlate.trim().toUpperCase(),
        chargerRequirement: syncRes?.user?.chargerRequirement || chargerReq,
        organization: 'Registered EV Owner',
        avatar: username.trim().slice(0, 2).toUpperCase(),
      }

      localStorage.setItem('chargesense_auth_user', JSON.stringify(driverAccount))
      window.dispatchEvent(new CustomEvent('chargesense_auth_sync', { detail: driverAccount }))
      handleClose()
      if (location.pathname !== '/proposals') navigate('/user/nearest')
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Unable to create EV Owner account. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  const handleClose = () => {
    reset()
    closeLoginModal()
  }

  // ── DRIVER LOGIN ─────────────────────────────────────────────────────────────
  const handleDriverSelect = () => {
    setView('driver_clerk')
  }

  const handleDetectStationGps = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported in this browser; please enter location manually.')
      return
    }
    setGpsDetecting(true)
    setError('')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setStLat(pos.coords.latitude.toFixed(6))
        setStLng(pos.coords.longitude.toFixed(6))
        setGpsDetecting(false)
      },
      () => {
        setError('Unable to read GPS coordinates; please enter address, nearby, and pincode manually.')
        setGpsDetecting(false)
      },
      { timeout: 8000, enableHighAccuracy: true }
    )
  }

  const handleSelectImportedStation = (stationId: string) => {
    setSelectedExistingStationId(stationId)
    const found = unregisteredStations.find((s) => s.id === stationId)
    if (found) {
      setStName(found.name || '')
      setStAddress(found.address || '')
      setStCity(found.city || 'Indore')
      setStState(found.state || 'Madhya Pradesh')
      if (found.latitude != null) setStLat(String(found.latitude))
      if (found.longitude != null) setStLng(String(found.longitude))
    }
  }

  const handleStationImageFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setStImageUrl(reader.result)
      }
    }
    reader.readAsDataURL(file)
  }

  const handleAddStationSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!stName.trim() || !stAddress.trim() || !stNearby.trim() || !stPincode.trim()) {
      setError('Station name, address, nearby landmark, and pincode are required.')
      return
    }

    setIsLoading(true)
    try {
      if (role !== 'station_manager') {
        const session = await recordManagerLoginToDb({ username: username.trim(), password })
        if (!session?.token || !session?.user) throw new Error('Manager authentication failed')
        localStorage.setItem('chargesense_auth_user', JSON.stringify(session.user))
        window.dispatchEvent(new CustomEvent('chargesense_auth_sync', { detail: session.user }))
      }

      await registerStationInDb({
        ...(selectedExistingStationId ? { existingStationId: selectedExistingStationId } : {}),
        name: stName.trim(),
        address: stAddress.trim(),
        nearby: stNearby.trim(),
        pincode: stPincode.trim(),
        city: stCity.trim() || 'Indore',
        state: stState.trim() || 'Madhya Pradesh',
        latitude: stLat ? Number(stLat) : undefined,
        longitude: stLng ? Number(stLng) : undefined,
        powerKw: Number(stPowerKw) || 60,
        totalChargers: Number(stQuantity) || 4,
        minPricePerKwh: Number(stMinPrice) || 10,
        openingTime: stOpenTime,
        closingTime: stCloseTime,
        imageUrl: stImageUrl.trim() || undefined,
      })

      handleClose()
      navigate('/dashboard')
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Unable to register EV station.')
    } finally {
      setIsLoading(false)
    }
  }

  // ── OWNER LOGIN (Username & Password + DB Profile Hydration) ─────────────────
  const handleOwnerLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!username.trim() || !password) {
      setError('Please enter your username and password.')
      return
    }
    setIsLoading(true)
    try {
      const loginRes = await loginDriverWithCredentials(username.trim(), password)
      if (!loginRes?.token || !loginRes?.user) throw new Error('Invalid login response')
      let fullProfile = loginRes.user
      try {
        const dbProfile = await getDriverProfile()
        if (dbProfile) {
          fullProfile = { ...fullProfile, ...dbProfile }
        }
      } catch {
        // Login response already contains the user's DB fields
      }

      const driverAccount = {
        ...fullProfile,
        id: fullProfile?.id || fullProfile?._id || `usr_${Date.now()}`,
        username: fullProfile?.username || username.trim(),
        name: fullProfile?.name || fullProfile?.username || username.trim(),
        role: 'user' as const,
        email: fullProfile?.email || '',
        vehicleModel: fullProfile?.vehicleModel,
        organization: 'Registered EV Owner',
        avatar: String(fullProfile?.name || username.trim()).slice(0, 2).toUpperCase(),
      }

      localStorage.setItem('chargesense_auth_user', JSON.stringify(driverAccount))
      window.dispatchEvent(new CustomEvent('chargesense_auth_sync', { detail: driverAccount }))
      handleClose()
      if (location.pathname !== '/proposals') navigate('/user/profile')
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Unable to sign in. Please check the connection and retry.')
    } finally {
      setIsLoading(false)
    }
  }

  // ── MANAGER / STATION LOGIN (Database Station Credentials + Master Account) ─
  const handleManagerLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setIsLoading(true)

    try {
      const res = await recordManagerLoginToDb({
        username: username.trim(),
        password,
      })

      if (res?.success && res?.token && res?.user) {
        localStorage.setItem('chargesense_auth_user', JSON.stringify(res.user))
        window.dispatchEvent(new CustomEvent('chargesense_auth_sync', { detail: res.user }))
        handleClose()
        if (location.pathname !== '/proposals') navigate('/dashboard')
        return
      }

      setError(res?.message || 'Unable to sign in. Please check the connection and retry.')
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Unable to sign in. Please check the connection and retry.')
    } finally {
      setIsLoading(false)
    }
  }

  if (!isLoginModalOpen) return null

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={handleClose}
          className="fixed inset-0 bg-slate-900/70 backdrop-blur-sm"
        />

        {/* Modal Window */}
        <motion.div
          key={view}
          initial={{ opacity: 0, scale: 0.94, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 16 }}
          transition={{ type: 'spring', duration: 0.35, bounce: 0.15 }}
          className="relative w-full max-w-md bg-white border border-slate-200 rounded-3xl shadow-2xl overflow-hidden z-10 max-h-[90vh] flex flex-col"
        >
          {/* Header */}
          <div className="p-6 pb-4 border-b border-slate-100 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <div className={`p-2.5 rounded-2xl border ${view === 'manager_login'
                  ? 'bg-purple-50 border-purple-200 text-purple-600'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-600'
                }`}>
                {view === 'manager_login' ? <Building2 size={20} /> : <Zap size={20} />}
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {view === 'role_select' && 'ChargeSense Access'}
                  {view === 'driver_clerk' && 'EV Owner Sign In'}
                  {view === 'driver_register' && 'Create New EV Owner'}
                  {view === 'manager_login' && 'Station Manager Portal'}
                  {view === 'add_station' && 'Add New EV Station'}
                </h3>
                <p className="text-[11px] text-slate-400 font-medium">
                  {view === 'role_select' && 'MPPKVVCL Smart Grid Platform'}
                  {view === 'driver_clerk' && 'Authentication & EV Owner Services'}
                  {view === 'driver_register' && 'Account, EV Model, Number Plate & Charger kW'}
                  {view === 'manager_login' && 'Restricted — Username & Password Required'}
                  {view === 'add_station' && 'Register an imported station or add a new hub'}
                </p>
              </div>
            </div>
            <button
              onClick={view === 'role_select' ? handleClose : () => setView('role_select')}
              className="p-2 text-slate-400 hover:text-slate-700 rounded-xl hover:bg-slate-100 transition-colors"
            >
              {view === 'role_select' ? <X size={18} /> : (
                <span className="text-[11px] font-bold text-slate-500 px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200">Back</span>
              )}
            </button>
          </div>

          {/* Modal Body with Scroll */}
          <div className="overflow-y-auto flex-1">
            {/* ── VIEW: ROLE SELECT ─────────────────────────────────────────────── */}
            {view === 'role_select' && (
              <div className="p-6 space-y-3.5">
                <p className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">
                  Select your portal to continue:
                </p>

                {/* EV DRIVER */}
                <div
                  onClick={handleDriverSelect}
                  className="group p-4 rounded-2xl bg-white border border-slate-200 hover:border-emerald-500 hover:shadow-lg hover:shadow-emerald-500/10 transition-all duration-200 cursor-pointer flex items-center justify-between"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="p-3 rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-200 group-hover:scale-105 group-hover:bg-emerald-600 group-hover:text-white transition-all">
                      <Car size={22} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-slate-900 text-sm group-hover:text-emerald-700 transition-colors">
                          EV Driver Portal
                        </h4>
                        <span className="text-[9px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold">
                          Clerk Auth
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Book slots, nearest stations &amp; tax invoices
                      </p>
                    </div>
                  </div>
                  <ChevronRight size={18} className="text-slate-300 group-hover:text-emerald-500 group-hover:translate-x-0.5 transition-all shrink-0" />
                </div>

                {/* STATION MANAGER */}
                <div
                  onClick={() => setView('manager_login')}
                  className="group p-4 rounded-2xl bg-white border border-slate-200 hover:border-purple-500 hover:shadow-lg hover:shadow-purple-500/10 transition-all duration-200 cursor-pointer flex items-center justify-between"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="p-3 rounded-2xl bg-purple-50 text-purple-600 border border-purple-200 group-hover:scale-105 group-hover:bg-purple-600 group-hover:text-white transition-all">
                      <Building2 size={22} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-slate-900 text-sm group-hover:text-purple-700 transition-colors">
                          Station Manager Hub
                        </h4>
                        <span className="text-[9px] px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200 font-bold">
                          Credentials Required
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        RL dynamic pricing, GNN placement, PINN forecast &amp; grid alerts
                      </p>
                    </div>
                  </div>
                  <ChevronRight size={18} className="text-slate-300 group-hover:text-purple-500 group-hover:translate-x-0.5 transition-all shrink-0" />
                </div>

                <div className="pt-2 flex items-center gap-2 text-[10px] text-slate-400">
                  <ShieldCheck size={12} className="text-emerald-500" />
                  <span>Secured by Clerk &amp; MPPKVVCL Access Control</span>
                </div>
              </div>
            )}

            {/* ── VIEW: EV OWNER SIGN IN ────────────────────────────────────────── */}
            {view === 'driver_clerk' && (
              <div className="p-6 space-y-4">
                <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-1">
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-900">
                    <Sparkles size={14} className="text-emerald-600" />
                    <span>EV Owner Login</span>
                  </div>
                  <p className="text-[11px] text-emerald-700 leading-relaxed">
                    Enter your username (or email) and password to log in and load your EV profile from the database.
                  </p>
                </div>

                {isClerkConfigured && (
                  <div className="flex justify-center my-2 scale-95 origin-top">
                    <SignIn
                      routing="virtual"
                      fallbackRedirectUrl="/user/profile"
                      signUpFallbackRedirectUrl="/user/profile"
                    />
                  </div>
                )}
                  <form onSubmit={handleOwnerLogin} className="space-y-3.5 text-xs">
                    {error && (
                      <div className="flex items-center gap-2 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 font-medium">
                        <AlertCircle size={14} className="shrink-0" />
                        <span>{error}</span>
                      </div>
                    )}

                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Username or Email</label>
                      <div className="relative">
                        <User size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          required
                          autoFocus
                          value={username}
                          onChange={(e) => setUsername(e.target.value)}
                          placeholder="e.g. aarav_ev or owner@example.com"
                          className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Password</label>
                      <div className="relative">
                        <Lock size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type={showPassword ? 'text' : 'password'}
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Enter your password"
                          className="w-full pl-9 pr-10 py-2.5 rounded-xl border border-slate-300 text-sm"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                        >
                          {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={isLoading}
                      className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm transition-all shadow-md shadow-emerald-500/20 cursor-pointer disabled:opacity-60"
                    >
                      {isLoading ? 'Signing In...' : 'Owner Login'}
                    </button>
                  </form>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-400">New EV Owner?</span>
                  <button
                    type="button"
                    onClick={() => { setError(''); setView('driver_register'); }}
                    className="text-[11px] font-bold text-emerald-700 hover:underline cursor-pointer"
                  >
                    Create New EV Owner →
                  </button>
                </div>
              </div>
            )}

            {/* ── VIEW: CREATE NEW EV OWNER REGISTRATION ────────────────────────── */}
            {view === 'driver_register' && (
              <form onSubmit={handleRegisterOwner} className="p-6 space-y-3.5 text-xs">
                {error && (
                  <div className="flex items-center gap-2 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 font-medium">
                    <AlertCircle size={14} className="shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Username</label>
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="e.g. aarav_ev"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="owner@example.com"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Password</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    Select Your EV (Database List)
                  </label>
                  <select
                    required
                    value={selectedEvKey}
                    onChange={(e) => setSelectedEvKey(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white"
                  >
                    <option value="">-- Choose EV Brand &amp; Model --</option>
                    {evModels.map((ev) => {
                      const key = ev._id || ev.brandModelKey
                      return (
                        <option key={key} value={key}>
                          {ev.brand} {ev.model}
                          {ev.battery != null ? ` · ${ev.battery} kWh` : ''}
                          {ev.range != null ? ` · ${ev.range} km` : ''}
                        </option>
                      )
                    })}
                  </select>
                </div>

                {selectedEvKey && (
                  <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-3">
                    <div>
                      <label className="font-bold text-emerald-900 block mb-1">
                        Vehicle Number Plate
                      </label>
                      <input
                        type="text"
                        required
                        value={numberPlate}
                        onChange={(e) => setNumberPlate(e.target.value.toUpperCase())}
                        placeholder="e.g. MP09EV1234"
                        className="w-full px-3 py-2 rounded-xl border border-emerald-300 bg-white uppercase"
                      />
                    </div>

                    <div>
                      <label className="font-bold text-emerald-900 block mb-1">
                        Charger Requirement (kW)
                      </label>
                      <input
                        type="number"
                        min="3.3"
                        max="350"
                        step="0.1"
                        required
                        value={chargerReqKw}
                        onChange={(e) => setChargerReqKw(e.target.value)}
                        placeholder="e.g. 50"
                        className="w-full px-3 py-2 rounded-xl border border-emerald-300 bg-white"
                      />
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs cursor-pointer disabled:opacity-60"
                >
                  {isLoading ? 'Creating EV Owner Account...' : 'Create EV Owner & Enter Portal'}
                </button>

                <div className="text-center pt-1">
                  <button
                    type="button"
                    onClick={() => setView('driver_clerk')}
                    className="text-[11px] font-semibold text-slate-500 hover:text-emerald-700 cursor-pointer"
                  >
                    Already registered? Sign in →
                  </button>
                </div>
              </form>
            )}

            {/* Station manager login */}
            {view === 'manager_login' && (
              <form onSubmit={handleManagerLogin} className="p-6 space-y-4">
                <div className="p-3.5 rounded-2xl bg-purple-50 border border-purple-200 flex items-start gap-2.5">
                  <Lock size={15} className="text-purple-600 mt-0.5 shrink-0" />
                  <div>
                    <div className="text-xs font-bold text-purple-900">Restricted Manager Access</div>
                    <p className="text-[11px] text-purple-700 font-medium leading-relaxed mt-0.5">
                      Enter manager credentials to unlock the MPPKVVCL SCADA operations hub and AI model engines.
                    </p>
                  </div>
                </div>

                {error && (
                  <motion.div
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex items-center gap-2 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium"
                  >
                    <AlertCircle size={14} className="shrink-0" />
                    {error}
                  </motion.div>
                )}

                <div className="space-y-3.5">
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                      Manager Username
                    </label>
                    <div className="relative">
                      <User size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={username}
                        onChange={e => setUsername(e.target.value)}
                        placeholder="e.g. dodothecat97"
                        autoFocus
                        required
                        className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-200 focus:border-purple-500 focus:ring-2 focus:ring-purple-100 text-sm font-medium text-slate-900 outline-none transition-all bg-slate-50 focus:bg-white"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                      Password
                    </label>
                    <div className="relative">
                      <Lock size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                        placeholder="Enter manager password"
                        required
                        className="w-full pl-9 pr-10 py-2.5 rounded-xl border border-slate-200 focus:border-purple-500 focus:ring-2 focus:ring-purple-100 text-sm font-medium text-slate-900 outline-none transition-all bg-slate-50 focus:bg-white"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(v => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                      >
                        {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading || !username || !password}
                  className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl bg-purple-600 hover:bg-purple-700 disabled:bg-purple-300 text-white font-bold text-sm transition-all shadow-lg shadow-purple-500/20 cursor-pointer"
                >
                  {isLoading ? <Loader2 size={16} className="animate-spin" /> : <Building2 size={16} />}
                  {isLoading ? 'Authenticating...' : 'Access Manager Hub'}
                </button>

                <div className="text-center text-[10px] text-slate-400 pt-1">
                  Protected by MPPKVVCL Role-Based Access Control
                </div>
              </form>
            )}

            {/* ── VIEW: ADD NEW EV STATION ──────────────────────────────────────── */}
            {view === 'add_station' && (
              <form onSubmit={handleAddStationSubmit} className="p-6 space-y-3.5 text-xs">
                {error && (
                  <div className="flex items-center gap-2 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 font-medium">
                    <AlertCircle size={14} className="shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                {role !== 'station_manager' && (
                  <div className="p-3 rounded-2xl bg-purple-50 border border-purple-200 space-y-2">
                    <div className="font-bold text-purple-900 flex items-center gap-1.5">
                      <Lock size={13} /> Manager Credentials
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        required
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="Manager username"
                        className="px-2.5 py-2 rounded-xl border border-purple-200 bg-white"
                      />
                      <input
                        type="password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Manager password"
                        className="px-2.5 py-2 rounded-xl border border-purple-200 bg-white"
                      />
                    </div>
                  </div>
                )}

                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                  <label className="font-bold text-slate-700 block">
                    Claim Imported Station (Optional — updates existing record)
                  </label>
                  <input
                    type="text"
                    value={stationSearch}
                    onChange={(e) => setStationSearch(e.target.value)}
                    placeholder="Search imported stations by name or city..."
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-300 bg-white"
                  />
                  <select
                    value={selectedExistingStationId}
                    onChange={(e) => handleSelectImportedStation(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                  >
                    <option value="">-- Add as a Brand New Station --</option>
                    {unregisteredStations.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.name} ({st.city}, {st.state})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Station Name</label>
                  <input
                    type="text"
                    required
                    value={stName}
                    onChange={(e) => setStName(e.target.value)}
                    placeholder="e.g. Vijay Nagar Fast Hub"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>

                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-800 flex items-center gap-1">
                      <MapPin size={13} className="text-purple-600" /> Location (GPS or Manual)
                    </span>
                    <button
                      type="button"
                      onClick={handleDetectStationGps}
                      disabled={gpsDetecting}
                      className="px-2.5 py-1 rounded-lg bg-purple-600 hover:bg-purple-700 text-white font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                    >
                      <Navigation size={11} />
                      {gpsDetecting ? 'Detecting...' : 'Use GPS'}
                    </button>
                  </div>

                  {stLat && stLng && (
                    <div className="text-[11px] text-emerald-700 font-semibold">
                      GPS Coordinates: {stLat}, {stLng}
                    </div>
                  )}

                  <input
                    type="text"
                    required
                    value={stAddress}
                    onChange={(e) => setStAddress(e.target.value)}
                    placeholder="Address (Street / Plot / Sector)"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                  />

                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      required
                      value={stNearby}
                      onChange={(e) => setStNearby(e.target.value)}
                      placeholder="Nearby Landmark"
                      className="px-3 py-2 rounded-xl border border-slate-300 bg-white"
                    />
                    <input
                      type="text"
                      required
                      value={stPincode}
                      onChange={(e) => setStPincode(e.target.value)}
                      placeholder="Pincode (e.g. 452010)"
                      className="px-3 py-2 rounded-xl border border-slate-300 bg-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Power (kW)</label>
                    <input
                      type="number"
                      min="3.3"
                      step="0.1"
                      required
                      value={stPowerKw}
                      onChange={(e) => setStPowerKw(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-xl border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Quantity</label>
                    <input
                      type="number"
                      min="1"
                      max="32"
                      required
                      value={stQuantity}
                      onChange={(e) => setStQuantity(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-xl border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Min ₹/kWh</label>
                    <input
                      type="number"
                      min="4"
                      step="0.5"
                      required
                      value={stMinPrice}
                      onChange={(e) => setStMinPrice(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-xl border border-slate-300"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Opening Time</label>
                    <input
                      type="time"
                      required
                      value={stOpenTime}
                      onChange={(e) => setStOpenTime(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Closing Time</label>
                    <input
                      type="time"
                      required
                      value={stCloseTime}
                      onChange={(e) => setStCloseTime(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="font-bold text-slate-700 block">Station Image (URL or Upload)</label>
                  <input
                    type="text"
                    value={stImageUrl}
                    onChange={(e) => setStImageUrl(e.target.value)}
                    placeholder="https://... or upload an image file below"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleStationImageFile}
                    className="w-full text-[11px] text-slate-500"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs cursor-pointer disabled:opacity-60"
                >
                  {isLoading
                    ? 'Saving EV Station...'
                    : selectedExistingStationId
                      ? 'Update & Register Imported Station'
                      : 'Add New EV Station'}
                </button>
              </form>
            )}
          </div>

          {/* Modal Footer */}
          <div className="px-6 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-400 shrink-0">
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>MPPKVVCL Smart Grid · Indore Node</span>
            </div>
            <ShieldCheck size={12} className="text-emerald-500" />
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  )
}
