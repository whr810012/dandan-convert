export type ConvertKind = 'image' | 'video' | 'audio' | 'pdf'
export type Tier = 'small' | 'standard' | 'high'
export type ImageFormat = 'jpeg' | 'png' | 'webp' | 'svg'
export type VideoFormat = 'mp4' | 'gif'
export type PdfImageFormat = 'jpeg' | 'png'

export const KIND_LABEL: Record<ConvertKind, string> = {
  image: '图片',
  video: '视频',
  audio: '音频',
  pdf: 'PDF',
}

export const TIER_LABEL: Record<Tier, string> = {
  small: '较小',
  standard: '标准',
  high: '较高',
}

export const TIER_HINT: Record<Tier, string> = {
  small: '优先体积',
  standard: '体积和清晰度平衡',
  high: '优先清晰',
}

export const IMAGE_FORMAT_LABEL: Record<ImageFormat, string> = {
  jpeg: 'JPG',
  png: 'PNG',
  webp: 'WebP',
  svg: 'SVG',
}

export const VIDEO_FORMAT_LABEL: Record<VideoFormat, string> = {
  mp4: 'MP4',
  gif: 'GIF',
}

export const PDF_IMAGE_FORMAT_LABEL: Record<PdfImageFormat, string> = {
  jpeg: 'JPG',
  png: 'PNG',
}

const IMAGE_EXT = /\.(jpe?g|png|webp|bmp|svg|hei[cf])$/i
const HEIC_MIME = /^(image\/heic|image\/heif|image\/heic-sequence|image\/heif-sequence)$/i
const VIDEO_EXT = /\.(mp4|webm|mov|mkv|m4v|avi|flv|wmv|3gp|gif)$/i
const AUDIO_EXT = /\.(mp3|wav|m4a|aac|ogg|flac|opus|wma)$/i

function isGifFile(file: File): boolean {
  return file.type === 'image/gif' || /\.gif$/i.test(file.name)
}

function isPdfFile(file: File): boolean {
  return file.type === 'application/pdf' || /\.pdf$/i.test(file.name)
}

function isStaticImageFile(file: File): boolean {
  if (isGifFile(file) || isPdfFile(file)) return false
  return file.type.startsWith('image/') || file.type === 'image/svg+xml' || IMAGE_EXT.test(file.name)
}

export function acceptsKind(kind: ConvertKind, file: File): boolean {
  const name = file.name
  if (kind === 'image') {
    if (isGifFile(file)) return false
    return (
      file.type.startsWith('image/') ||
      file.type === 'image/svg+xml' ||
      HEIC_MIME.test(file.type) ||
      IMAGE_EXT.test(name)
    )
  }
  if (kind === 'video') {
    return file.type.startsWith('video/') || isGifFile(file) || VIDEO_EXT.test(name)
  }
  if (kind === 'audio') {
    return file.type.startsWith('audio/') || AUDIO_EXT.test(name)
  }
  return isPdfFile(file) || isStaticImageFile(file)
}

export function acceptAttr(kind: ConvertKind): string {
  if (kind === 'image') {
    return 'image/jpeg,image/png,image/webp,image/bmp,image/svg+xml,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.bmp,.svg,.heic,.heif'
  }
  if (kind === 'video') return 'video/*,image/gif,.mp4,.webm,.mov,.mkv,.avi,.flv,.wmv,.3gp,.gif'
  if (kind === 'audio') return 'audio/*,.mp3,.wav,.m4a,.aac,.ogg,.flac,.wma'
  return 'application/pdf,.pdf,image/jpeg,image/png,image/webp,image/bmp,.jpg,.jpeg,.png,.webp,.bmp'
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '—'
  if (bytes < 1024) return `${Math.round(bytes)} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function outputName(filename: string, extension: string): string {
  const stem = filename.replace(/\.[^.]+$/, '') || 'file'
  return `${stem}.${extension}`
}

/** 返回“小了 N%”；没有变小时返回 null。 */
export function formatSaved(before: number, after: number): string | null {
  if (!Number.isFinite(before) || !Number.isFinite(after) || before <= 0 || after >= before) return null
  const pct = Math.round((1 - after / before) * 100)
  if (pct < 1) return null
  return `小了 ${pct}%`
}
