import { runPILSTMInference } from './pinnInference'

export type Scenario = 'normal' | 'monsoon' | 'heatwave'
type Inputs = { liveHour: number; liveTemp: number; liveEvs: number }

function computeDay(scenario: Scenario) {
    return Array.from({ length: 24 }, (_, h) => {
      const sequence = Array.from({ length: 24 }, (_, i) => {
        const sequenceHour = (h - 23 + i + 24 * 7) % 24
        const hourAngle = (sequenceHour - 8) / 12 * Math.PI
        const sequenceTemp = scenario === 'heatwave' ? 36 + 8 * Math.sin(hourAngle) : scenario === 'monsoon' ? 22 + 3 * Math.sin(hourAngle) : 28 + 6 * Math.sin(hourAngle)
        const sequenceHumidity = scenario === 'heatwave' ? 25 : scenario === 'monsoon' ? 88 : 45 - 10 * Math.sin(hourAngle)
        const sequenceSolar = sequenceHour >= 6 && sequenceHour <= 18 ? Math.max(0, Math.sin((sequenceHour - 6) / 12 * Math.PI) * (scenario === 'monsoon' ? 0.35 : 0.95)) : 0
        const sequenceEv = [120, 90, 70, 60, 80, 160, 380, 650, 780, 820, 800, 750, 730, 720, 760, 840, 920, 980, 940, 810, 620, 480, 320, 210][sequenceHour]
        return [Math.sin(2 * Math.PI * sequenceHour / 24), Math.cos(2 * Math.PI * sequenceHour / 24), 4, sequenceTemp, sequenceHumidity, sequenceSolar, sequenceEv]
      })
      const inf = runPILSTMInference(sequence)
      return {
        hour: `${h.toString().padStart(2, '0')}:00`,
        hourNum: h,
        rawForecast: inf.rawPredictedDemandKw,
        forecast: inf.predictedDemandKw,
        thermalLimit: inf.thermalLimitKw,
        headroomRemaining: inf.headroomRemainingKw,
        isTripRisk: inf.isThermalTripRisk
      }
    })
}

function computeLive({ liveHour, liveTemp, liveEvs }: Inputs) {
    const sequence = Array.from({ length: 24 }, (_, i) => {
      const hour = (liveHour - 23 + i + 24 * 7) % 24
      return [Math.sin(2 * Math.PI * hour / 24), Math.cos(2 * Math.PI * hour / 24), 4, liveTemp, 65, hour >= 6 && hour <= 18 ? 0.45 : 0, liveEvs]
    })
    return runPILSTMInference(sequence)
}

export type DayForecast = ReturnType<typeof computeDay>
const days = new Map<Scenario, DayForecast>()

self.onmessage = ({ data }: MessageEvent<{ scenario: Scenario; inputs?: Inputs; id: number }>) => {
  const { scenario, inputs, id } = data
  const hourly = days.get(scenario) ?? computeDay(scenario)
  days.set(scenario, hourly)
  self.postMessage({ id, hourly, live: inputs ? computeLive(inputs) : null })
}
