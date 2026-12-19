import { useEffect, useState } from 'react'
import { getStations } from './apiService'

type Filters = NonNullable<Parameters<typeof getStations>[0]>

export function useStationSearch({ q, lat, lng, radiusKm, limit, isRegistered }: Filters, enabled = true) {
  const [rows, setRows] = useState<any[]>([])
  const search = q?.trim() || undefined
  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    const { signal } = controller
    const timer = window.setTimeout(async () => {
      const results = await getStations({ q: search, lat, lng, radiusKm, limit, isRegistered, signal })
      if (!signal.aborted) setRows(results)
    }, search ? 250 : 0)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [enabled, search, lat, lng, radiusKm, limit, isRegistered])
  return [rows, setRows] as const
}
