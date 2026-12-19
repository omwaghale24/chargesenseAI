import React, { createContext, useContext, useState, useEffect } from 'react'
import { MOCK_DB } from '../data/mock-db'
import type { ChargingStation } from '../data/models'
import { getDriverProfile } from '../services/apiService'

export type UserRole = 'user' | 'station_manager'

export interface UserAccount {
  id: string
  username: string
  name: string
  role: UserRole
  email: string
  avatar?: string
  vehicleModel?: string
  managedStationIds?: string[] // For station managers
  stationNames?: string[] // Readable station names
  organization?: string
}

export interface AuditLogEntry {
  id: string
  timestamp: string
  userId: string
  userName: string
  role: UserRole
  action: string
  ip: string
  details: string
  status: 'SUCCESS' | 'WARNING' | 'ALERT'
}

export interface ActiveSession {
  id: string
  userId: string
  userName: string
  role: UserRole
  ip: string
  device: string
  location: string
  loginTime: string
  lastActive: string
  currentPath: string
}

export interface UserLocation {
  lat: number
  lng: number
  name: string
  isCustom?: boolean
}

// Default Indore user location: Palasia / Vijay Nagar area
export const DEFAULT_USER_LOCATION: UserLocation = {
  lat: 22.7244,
  lng: 75.8839,
  name: 'Old Palasia, Indore'
}

export const INDORE_LANDMARKS: UserLocation[] = [
  { name: 'Palasia / MG Road (Center)', lat: 22.7244, lng: 75.8839 },
  { name: 'Vijay Nagar Square / Scheme 54', lat: 22.7533, lng: 75.8937 },
  { name: 'Super Corridor IT Hub (TCS/Infosys)', lat: 22.7742, lng: 75.8055 },
  { name: 'Rajwada / Sarafa Bazaar (Old City)', lat: 22.7186, lng: 75.8554 },
  { name: 'Bhawarkua / DAVV Campus (South)', lat: 22.6908, lng: 75.8655 },
  { name: 'Sanwer Road Industrial Area (North)', lat: 22.7785, lng: 75.8562 },
  { name: 'Rau / Silicon City (AB Road South)', lat: 22.6472, lng: 75.8142 },
  { name: 'Phoenix Citadel / Bypass Corridor', lat: 22.7295, lng: 75.9420 },
  { name: 'Airport Road / Gandhi Nagar', lat: 22.7380, lng: 75.8115 },
]

export type LoginModalViewType = 'role_select' | 'manager_login' | 'driver_clerk' | 'driver_register' | 'add_station'

interface AuthContextType {
  user: UserAccount | null
  role: UserRole
  isAuthenticated: boolean
  isLoginModalOpen: boolean
  loginModalView: LoginModalViewType
  userLocation: UserLocation
  auditLogs: AuditLogEntry[]
  activeSessions: ActiveSession[]
  managedStations: ChargingStation[]
  openLoginModal: (view?: LoginModalViewType) => void
  closeLoginModal: () => void
  logout: () => void
  switchRole: (newRole: UserRole) => void
  setUserLocation: (loc: UserLocation) => void
  logAuditEvent: (action: string, details: string, status?: 'SUCCESS' | 'WARNING' | 'ALERT') => void
  revokeSession: (sessionId: string) => void
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Pre-seed station allocations for managers dynamically from MOCK_DB
  const allStations = MOCK_DB.stations

  // Load persistent user from localStorage
  const [user, setUser] = useState<UserAccount | null>(() => {
    try {
      const saved = localStorage.getItem('chargesense_auth_user')
      const token = localStorage.getItem('chargesense_auth_token')
      if (saved && token) {
        const claims = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
        if (!claims.exp || claims.exp * 1000 <= Date.now()) {
          localStorage.removeItem('chargesense_auth_token')
          return null
        }
        const parsed = JSON.parse(saved)
        if (parsed.role === 'station_manager' || parsed.role === 'user') {
          return parsed
        }
      }
    } catch (e) {
      console.warn('Failed to load user session:', e)
    }
    return null
  })

  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false)
  const [loginModalView, setLoginModalView] = useState<LoginModalViewType>('role_select')
  const [userLocation, setUserLocationState] = useState<UserLocation>(() => {
    try {
      const saved = localStorage.getItem('chargesense_user_location')
      if (saved) return JSON.parse(saved)
    } catch (e) {
      console.warn('Failed to load user location:', e)
    }
    return DEFAULT_USER_LOCATION
  })

  // Listen for Clerk auth synchronization events
  useEffect(() => {
    const handleAuthSync = (e: Event) => {
      const customEvent = e as CustomEvent<UserAccount>
      if (customEvent.detail) {
        setUser(customEvent.detail)
        setIsLoginModalOpen(false)
      }
    }
    window.addEventListener('chargesense_auth_sync', handleAuthSync)
    return () => window.removeEventListener('chargesense_auth_sync', handleAuthSync)
  }, [])

  // A saved session may belong to a different database or a removed account.
  useEffect(() => {
    const token = localStorage.getItem('chargesense_auth_token')
    if (!token) return
    let active = true
    getDriverProfile().catch((error) => {
      if (!active || (error?.response?.status !== 401 && error?.response?.status !== 404)) return
      if (localStorage.getItem('chargesense_auth_token') !== token) return
      localStorage.removeItem('chargesense_auth_token')
      localStorage.removeItem('chargesense_auth_user')
      localStorage.removeItem('chargesense_clerk_active')
      setUser(null)
    })
    return () => { active = false }
  }, [])

  // Initial Seed Audit Logs
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([
    {
      id: 'log_2',
      timestamp: new Date(Date.now() - 1000 * 60 * 18).toLocaleTimeString() + ' Today',
      userId: 'usr_mgr_dodo',
      userName: 'Rajesh Sharma (dodothecat97)',
      role: 'station_manager',
      action: 'FEEDER_TELEMETRY_SYNC',
      ip: '49.36.120.45',
      details: 'Synced telemetry for Vijay Nagar Hub [FDR-452-09]. Load 74%.',
      status: 'SUCCESS'
    },
    {
      id: 'log_3',
      timestamp: new Date(Date.now() - 1000 * 60 * 12).toLocaleTimeString() + ' Today',
      userId: 'usr_driver_01',
      userName: 'Rohit Patel',
      role: 'user',
      action: 'SLOT_RESERVATION',
      ip: '157.34.89.210',
      details: 'Booked off-peak charging slot at Palasia Hub for 21:30.',
      status: 'SUCCESS'
    }
  ])

  // Active Sessions Monitoring
  const [activeSessions, setActiveSessions] = useState<ActiveSession[]>([
    {
      id: 'sess_mgr_1',
      userId: 'usr_mgr_dodo',
      userName: 'Rajesh Sharma (Station Manager)',
      role: 'station_manager',
      ip: '49.36.120.45',
      device: 'Firefox on Windows 11 (Laptop)',
      location: 'Indore North (Vijay Nagar)',
      loginTime: '18:42:10',
      lastActive: '1m ago',
      currentPath: '/dashboard'
    },
    {
      id: 'sess_drv_1',
      userId: 'usr_driver_01',
      userName: 'Rohit Patel (EV Driver)',
      role: 'user',
      ip: '157.34.89.210',
      device: 'Mobile Safari on iPhone 15',
      location: 'Old Palasia, Indore',
      loginTime: '18:48:33',
      lastActive: '2m ago',
      currentPath: '/user/nearest'
    }
  ])

  // Save session changes to localStorage
  useEffect(() => {
    if (user) {
      localStorage.setItem('chargesense_auth_user', JSON.stringify(user))
    } else {
      localStorage.removeItem('chargesense_auth_user')
    }
  }, [user])

  const logAuditEvent = (action: string, details: string, status: 'SUCCESS' | 'WARNING' | 'ALERT' = 'SUCCESS') => {
    const newLog: AuditLogEntry = {
      id: `log_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      timestamp: new Date().toLocaleTimeString() + ' Today',
      userId: user?.id || 'anonymous',
      userName: user?.name || 'Guest User',
      role: user?.role || 'user',
      action,
      ip: '103.24.188.' + Math.floor(Math.random() * 200 + 10),
      details,
      status
    }
    setAuditLogs(prev => [newLog, ...prev.slice(0, 49)])
  }

  const openLoginModal = (view: LoginModalViewType = 'role_select') => {
    setLoginModalView(view)
    setIsLoginModalOpen(true)
  }

  const closeLoginModal = () => {
    setIsLoginModalOpen(false)
  }

  const switchRole = (newRole: UserRole) => {
    if (newRole === 'station_manager') {
      openLoginModal('manager_login')
    } else {
      openLoginModal('driver_clerk')
    }
  }

  const logout = () => {
    logAuditEvent('USER_LOGOUT', `User ${user?.name || 'anonymous'} logged out.`, 'SUCCESS')
    localStorage.removeItem('chargesense_auth_user')
    localStorage.removeItem('chargesense_clerk_active')
    localStorage.removeItem('chargesense_auth_token')
    window.dispatchEvent(new Event('chargesense_logout'))
    setUser(null)
  }

  const setUserLocation = (loc: UserLocation) => {
    setUserLocationState(loc)
    try {
      localStorage.setItem('chargesense_user_location', JSON.stringify(loc))
    } catch (e) {
      console.warn(e)
    }
    logAuditEvent('LOCATION_UPDATED', `User set location to ${loc.name} [${loc.lat.toFixed(4)}, ${loc.lng.toFixed(4)}]`, 'SUCCESS')
  }

  const revokeSession = (sessionId: string) => {
    setActiveSessions(prev => prev.filter(s => s.id !== sessionId))
    logAuditEvent('SESSION_REVOKED', `Session revoked [${sessionId}]`, 'ALERT')
  }

  // Filter manager's owned stations if role is station_manager
  const managedStations: ChargingStation[] = user?.role === 'station_manager'
    ? allStations.filter(s => user.managedStationIds?.includes(s.id))
    : allStations

  const role = user?.role || 'user'

  return (
    <AuthContext.Provider value={{
      user,
      role,
      isAuthenticated: !!user,
      isLoginModalOpen,
      loginModalView,
      userLocation,
      auditLogs,
      activeSessions,
      managedStations,
      openLoginModal,
      closeLoginModal,
      logout,
      switchRole,
      setUserLocation,
      logAuditEvent,
      revokeSession,
    }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
