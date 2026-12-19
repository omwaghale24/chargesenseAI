import { useEffect, useRef, useState } from 'react'
import type { DayForecast, Scenario } from './forecast.worker'
import type { PILSTMInferenceResult } from './pinnInference'

type Result = { hourly: DayForecast; live: PILSTMInferenceResult | null }

export function useForecast(scenario: Scenario, liveHour?: number, liveTemp?: number, liveEvs?: number) {
  const worker = useRef<Worker | null>(null)
  const latest = useRef(0)
  const [result, setResult] = useState<Result>({ hourly: [], live: null })
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const instance = new Worker(new URL('./forecast.worker.ts', import.meta.url), { type: 'module' })
    worker.current = instance
    instance.onmessage = ({ data }) => {
      if (data.id === latest.current) setResult(data)
    }
    instance.onerror = () => setFailed(true)
    return () => instance.terminate()
  }, [])

  useEffect(() => {
    const inputs = liveHour == null ? undefined : { liveHour, liveTemp, liveEvs }
    const id = ++latest.current
    const timer = window.setTimeout(() => worker.current?.postMessage({ scenario, inputs, id }), 40)
    return () => window.clearTimeout(timer)
  }, [scenario, liveHour, liveTemp, liveEvs])
  return { ...result, failed }
}
