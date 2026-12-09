export function playDoorbellChime(muted = false, volume = 0.22): void {
  if (muted || typeof window === 'undefined') return
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const now = ctx.currentTime
    const playTone = (freq: number, startOffset: number, duration: number) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, now + startOffset)
      gain.gain.setValueAtTime(0.001, now + startOffset)
      gain.gain.exponentialRampToValueAtTime(volume, now + startOffset + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + duration)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now + startOffset)
      osc.stop(now + startOffset + duration)
    }
    playTone(880, 0, 0.18)
    playTone(1174.66, 0.14, 0.28)
  } catch {
    // Ignore audio context errors in restricted environments
  }
}

export function generatePickupToken(id: number | string): string {
  const raw = String(id).replace(/[^a-zA-Z0-9]/g, '')
  const tail = raw.slice(-4).toUpperCase().padStart(4, '0')
  return `AP-${tail}`
}

export function buildUpiPayUri(upiId: string, shopName: string, amount: number, note?: string): string {
  const params = new URLSearchParams({
    pa: upiId.trim(),
    pn: (shopName || 'PurgePrint Shop').trim(),
    am: Math.max(0, amount).toFixed(2),
    cu: 'INR',
  })
  if (note) params.set('tn', note)
  return `upi://pay?${params.toString()}`
}
