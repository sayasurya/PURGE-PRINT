const MAX_THUMB_DIMENSION = 320
const MAX_THUMB_BYTES = 48 * 1024

/**
 * Generates a compact WebP/JPEG data-URL micro-thumbnail (max 320px) for image files.
 * Returns null for PDFs (without pdfjs-dist) or if decoding fails.
 */
export async function generateThumbnailDataUrl(file: Blob): Promise<string | null> {
  try {
    const mime = (file.type || '').toLowerCase()
    const name = file instanceof File ? file.name.toLowerCase() : ''
    const isImage = mime.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp)$/i.test(name)
    if (!isImage) return null

    let width = 0
    let height = 0
    let drawSource: CanvasImageSource | null = null
    let cleanupBitmap: (() => void) | null = null

    if (typeof createImageBitmap === 'function') {
      try {
        const bitmap = await createImageBitmap(file)
        width = bitmap.width
        height = bitmap.height
        drawSource = bitmap
        cleanupBitmap = () => bitmap.close()
      } catch {
        drawSource = null
      }
    }

    if (!drawSource) {
      const objectUrl = URL.createObjectURL(file)
      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image()
          el.onload = () => resolve(el)
          el.onerror = () => reject(new Error('Image decode failed'))
          el.src = objectUrl
        })
        width = img.naturalWidth || img.width
        height = img.naturalHeight || img.height
        drawSource = img
      } finally {
        URL.revokeObjectURL(objectUrl)
      }
    }

    if (!drawSource || width <= 0 || height <= 0) {
      cleanupBitmap?.()
      return null
    }

    const scale = Math.min(1, MAX_THUMB_DIMENSION / Math.max(width, height))
    const targetW = Math.max(1, Math.round(width * scale))
    const targetH = Math.max(1, Math.round(height * scale))

    const canvas = document.createElement('canvas')
    canvas.width = targetW
    canvas.height = targetH
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      cleanupBitmap?.()
      return null
    }

    ctx.drawImage(drawSource, 0, 0, targetW, targetH)
    cleanupBitmap?.()

    let dataUrl = canvas.toDataURL('image/webp', 0.65)
    if (!dataUrl.startsWith('data:image/webp')) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.65)
    }

    if (dataUrl.length > MAX_THUMB_BYTES) {
      const fallbackUrl = canvas.toDataURL('image/webp', 0.45)
      dataUrl = fallbackUrl.startsWith('data:image/webp')
        ? fallbackUrl
        : canvas.toDataURL('image/jpeg', 0.45)
    }

    return dataUrl.length <= MAX_THUMB_BYTES ? dataUrl : null
  } catch {
    return null
  }
}
