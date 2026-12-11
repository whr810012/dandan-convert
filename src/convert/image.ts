import ImageTracer from 'imagetracerjs'
import { heicAsRasterFile, isHeicFile } from './heic'
import type { ImageFormat, Tier } from './kinds'

const IMAGE_TIER: Record<Tier, { quality: number; maxEdge: number }> = {
  small: { quality: 0.52, maxEdge: 1600 },
  standard: { quality: 0.8, maxEdge: 2560 },
  high: { quality: 0.92, maxEdge: 4096 },
}

const SVG_TRACE_TIER: Record<Tier, { maxEdge: number; numberofcolors: number; pathomit: number }> = {
  small: { maxEdge: 720, numberofcolors: 8, pathomit: 16 },
  standard: { maxEdge: 1024, numberofcolors: 16, pathomit: 8 },
  high: { maxEdge: 1400, numberofcolors: 32, pathomit: 4 },
}

export function imageMime(format: ImageFormat): string {
  if (format === 'jpeg') return 'image/jpeg'
  if (format === 'png') return 'image/png'
  if (format === 'webp') return 'image/webp'
  return 'image/svg+xml'
}

export function imageExtension(format: ImageFormat): string {
  if (format === 'jpeg') return 'jpg'
  if (format === 'png') return 'png'
  if (format === 'webp') return 'webp'
  return 'svg'
}

export function isSvgFile(file: File): boolean {
  return file.type === 'image/svg+xml' || /\.svg$/i.test(file.name)
}

function parseSvgSize(svgText: string): { width: number; height: number } {
  const viewBox = /viewBox\s*=\s*["']([^"']+)["']/i.exec(svgText)
  if (viewBox) {
    const parts = viewBox[1].trim().split(/[\s,]+/).map(Number)
    if (parts.length === 4 && parts[2] > 0 && parts[3] > 0) {
      return { width: parts[2], height: parts[3] }
    }
  }
  const widthMatch = /<svg[^>]*\bwidth\s*=\s*["']([0-9.]+)/i.exec(svgText)
  const heightMatch = /<svg[^>]*\bheight\s*=\s*["']([0-9.]+)/i.exec(svgText)
  const width = widthMatch ? Number(widthMatch[1]) : NaN
  const height = heightMatch ? Number(heightMatch[1]) : NaN
  if (width > 0 && height > 0) return { width, height }
  return { width: 1024, height: 1024 }
}

function withSvgPixelSize(svgText: string, width: number, height: number): string {
  if (/<svg[^>]*\bwidth\s*=/i.test(svgText) && /<svg[^>]*\bheight\s*=/i.test(svgText)) {
    return svgText
      .replace(/(<svg[^>]*\bwidth\s*=\s*["'])([^"']+)(["'])/i, `$1${width}$3`)
      .replace(/(<svg[^>]*\bheight\s*=\s*["'])([^"']+)(["'])/i, `$1${height}$3`)
  }
  return svgText.replace(/<svg\b/i, `<svg width="${width}" height="${height}"`)
}

async function loadHtmlImage(url: string): Promise<HTMLImageElement> {
  const image = new Image()
  image.decoding = 'async'
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve()
    image.onerror = () => reject(new Error('无法读取这张图片'))
    image.src = url
  })
  return image
}

async function rasterizeFile(file: File, maxEdge: number): Promise<HTMLCanvasElement> {
  if (isHeicFile(file)) {
    const raster = await heicAsRasterFile(file)
    return rasterizeFile(raster, maxEdge)
  }

  if (isSvgFile(file)) {
    const raw = await file.text()
    const natural = parseSvgSize(raw)
    const scale = Math.min(1, maxEdge / Math.max(natural.width, natural.height))
    const width = Math.max(1, Math.round(natural.width * scale))
    const height = Math.max(1, Math.round(natural.height * scale))
    const sized = withSvgPixelSize(raw, width, height)
    const url = URL.createObjectURL(new Blob([sized], { type: 'image/svg+xml' }))
    try {
      const image = await loadHtmlImage(url)
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const context = canvas.getContext('2d')
      if (!context) throw new Error('浏览器无法创建画布')
      context.drawImage(image, 0, 0, width, height)
      return canvas
    } finally {
      URL.revokeObjectURL(url)
    }
  }

  const bitmap = await createImageBitmap(file)
  try {
    const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height))
    const width = Math.max(1, Math.round(bitmap.width * scale))
    const height = Math.max(1, Math.round(bitmap.height * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    if (!context) throw new Error('浏览器无法创建画布')
    context.drawImage(bitmap, 0, 0, width, height)
    return canvas
  } finally {
    bitmap.close()
  }
}

async function canvasToRasterBlob(canvas: HTMLCanvasElement, format: Exclude<ImageFormat, 'svg'>, tier: Tier): Promise<Blob> {
  const context = canvas.getContext('2d')
  if (!context) throw new Error('浏览器无法创建画布')
  if (format === 'jpeg') {
    const filled = document.createElement('canvas')
    filled.width = canvas.width
    filled.height = canvas.height
    const fillContext = filled.getContext('2d')
    if (!fillContext) throw new Error('浏览器无法创建画布')
    fillContext.fillStyle = '#ffffff'
    fillContext.fillRect(0, 0, filled.width, filled.height)
    fillContext.drawImage(canvas, 0, 0)
    const blob = await new Promise<Blob | null>((resolve) => {
      filled.toBlob(resolve, imageMime(format), IMAGE_TIER[tier].quality)
    })
    if (!blob) throw new Error('浏览器无法编码这张图片')
    return blob
  }
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, imageMime(format), format === 'png' ? undefined : IMAGE_TIER[tier].quality)
  })
  if (!blob) throw new Error('浏览器无法编码这张图片')
  return blob
}

function canvasToSvg(canvas: HTMLCanvasElement, tier: Tier): Blob {
  const context = canvas.getContext('2d')
  if (!context) throw new Error('浏览器无法创建画布')
  const imageData = context.getImageData(0, 0, canvas.width, canvas.height)
  const settings = SVG_TRACE_TIER[tier]
  const svg = ImageTracer.imagedataToSVG(imageData, {
    numberofcolors: settings.numberofcolors,
    pathomit: settings.pathomit,
    ltres: tier === 'high' ? 0.5 : 1,
    qtres: tier === 'high' ? 0.5 : 1,
    scale: 1,
    roundcoords: 1,
  })
  return new Blob([svg], { type: 'image/svg+xml' })
}

export async function convertImage(file: File, format: ImageFormat, tier: Tier): Promise<Blob> {
  if (format === 'svg' && isSvgFile(file)) {
    return new Blob([await file.text()], { type: 'image/svg+xml' })
  }

  const source = isHeicFile(file) ? await heicAsRasterFile(file) : file
  const maxEdge = format === 'svg' ? SVG_TRACE_TIER[tier].maxEdge : IMAGE_TIER[tier].maxEdge
  const canvas = await rasterizeFile(source, maxEdge)

  if (format === 'svg') return canvasToSvg(canvas, tier)
  return canvasToRasterBlob(canvas, format, tier)
}
