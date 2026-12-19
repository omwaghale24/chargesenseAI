// Run immediately, then only while visible. Slow requests cannot pile up.
export function pollVisible(refresh: () => Promise<void>, intervalMs: number) {
  let running = false
  let stopped = false
  let timer: number | undefined
  const tick = async () => {
    window.clearTimeout(timer)
    if (stopped || running || document.hidden) return
    running = true
    try {
      await refresh()
    } finally {
      running = false
      if (!stopped && !document.hidden) timer = window.setTimeout(tick, intervalMs)
    }
  }
  document.addEventListener('visibilitychange', tick)
  window.addEventListener('focus', tick)
  void tick()
  return () => {
    stopped = true
    window.clearTimeout(timer)
    document.removeEventListener('visibilitychange', tick)
    window.removeEventListener('focus', tick)
  }
}
