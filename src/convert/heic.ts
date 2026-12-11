const HEIC_EXT = /\.hei[cf]$/i
const HEIC_MIME = /^(image\/heic|image\/heif|image\/heic-sequence|image\/heif-sequence)$/i

export function isHeicFile(file: File): boolean {
  if (HEIC_EXT.test(file.name)) return true
  if (file.type && HEIC_MIME.test(file.type)) return true
  return false
}

async function tryNativeRaster(file: File): Promise<Blob | null> {
  try {
    const bitmap = await createImageBitmap(file)
    try {
      const canvas = document.createElement('canvas')
      canvas.width = bitmap.width
      canvas.height = bitmap.height
      const context = canvas.getContext('2d')
      if (!context) return null
      context.drawImage(bitmap, 0, 0)
      const blob = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob(resolve, 'image/png')
      })
      return blob
    } finally {
      bitmap.close()
    }
  } catch {
    return null
  }
}

/**
 * Decode HEIC/HEIF to a PNG Blob for the existing Canvas pipeline.
 * Prefer native decode when the browser already supports HEIC; otherwise lazy-load heic-to.
 */
export async function decodeHeicToRaster(file: File): Promise<Blob> {
  const native = await tryNativeRaster(file)
  if (native) return native

  try {
    const { heicTo } = await import('heic-to')
    const result = await heicTo({ blob: file, type: 'image/png' })
    const blob = Array.isArray(result) ? result[0] : result
    if (!(blob instanceof Blob)) {
      throw new Error('无法解码这张 HEIC')
    }
    return blob
  } catch (error) {
    if (error instanceof Error && error.message === '无法解码这张 HEIC') throw error
    throw new Error('无法解码这张 HEIC')
  }
}

/** Wrap decoded raster as a File so convertImage keeps a stable name stem. */
export async function heicAsRasterFile(file: File): Promise<File> {
  const blob = await decodeHeicToRaster(file)
  const stem = file.name.replace(/\.[^.]+$/, '') || 'photo'
  return new File([blob], `${stem}.png`, { type: blob.type || 'image/png' })
}
