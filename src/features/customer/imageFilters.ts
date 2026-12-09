export function applyAdobeScanFilter(
  canvas: HTMLCanvasElement,
  filterType: 'bw' | 'color' | 'original'
): void {
  if (filterType === 'original') return
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const { width, height } = canvas
  const imgData = ctx.getImageData(0, 0, width, height)
  const data = imgData.data

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i]
    const g = data[i + 1]
    const b = data[i + 2]
    if (filterType === 'bw') {
      const lum = 0.299 * r + 0.587 * g + 0.114 * b
      const val = lum > 142 ? 255 : lum < 65 ? 0 : Math.min(255, Math.max(0, (lum - 65) * (255 / 77)))
      data[i] = val
      data[i + 1] = val
      data[i + 2] = val
    } else if (filterType === 'color') {
      data[i] = Math.min(255, Math.max(0, (r - 128) * 1.25 + 138))
      data[i + 1] = Math.min(255, Math.max(0, (g - 128) * 1.25 + 138))
      data[i + 2] = Math.min(255, Math.max(0, (b - 128) * 1.25 + 138))
    }
  }
  ctx.putImageData(imgData, 0, 0)
}
