import { PDFDocument } from 'pdf-lib'
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import type { PdfImageFormat, Tier } from './kinds'

export const MAX_PDF_PAGES = 50

const PDF_TIER_EDGE: Record<Tier, number> = {
  small: 1280,
  standard: 1920,
  high: 2560,
}

const JPEG_QUALITY: Record<Tier, number> = {
  small: 0.72,
  standard: 0.85,
  high: 0.92,
}

let workerReady = false

function ensurePdfWorker(): void {
  if (workerReady) return
  GlobalWorkerOptions.workerSrc = pdfWorkerUrl
  workerReady = true
}

/** `a.pdf` 第 1/12 页 → `a-p01.jpg` */
export function pageOutputName(
  filename: string,
  page: number,
  total: number,
  extension: string,
): string {
  const stem = filename.replace(/\.[^.]+$/, '') || 'file'
  const width = Math.max(2, String(Math.max(1, total)).length)
  const num = String(page).padStart(width, '0')
  return `${stem}-p${num}.${extension}`
}

export function isPdfFile(file: File): boolean {
  return file.type === 'application/pdf' || /\.pdf$/i.test(file.name)
}

export interface PdfPageRange {
  fromPage?: number
  toPage?: number
}

export interface PdfRenderedPage {
  page: number
  blob: Blob
}

/** Resolve and validate a 1-based inclusive page range. */
export function resolvePdfPageRange(
  total: number,
  fromPage?: number,
  toPage?: number,
): { from: number; to: number } {
  if (!Number.isFinite(total) || total < 1) {
    throw new Error('这个 PDF 没有页面')
  }
  const from = fromPage == null ? 1 : Math.trunc(fromPage)
  const to = toPage == null ? Math.min(total, MAX_PDF_PAGES) : Math.trunc(toPage)
  if (from < 1 || to < 1) throw new Error('页码从 1 开始')
  if (from > total || to > total) throw new Error(`页码不能超过 ${total}`)
  if (from > to) throw new Error('起始页不能大于结束页')
  const span = to - from + 1
  if (span > MAX_PDF_PAGES) {
    throw new Error(`一次最多导出 ${MAX_PDF_PAGES} 页，请缩小范围`)
  }
  return { from, to }
}

export async function getPdfPageCount(file: File): Promise<number> {
  ensurePdfWorker()
  const data = new Uint8Array(await file.arrayBuffer())
  const pdf = await getDocument({ data }).promise
  try {
    const total = pdf.numPages
    if (total < 1) throw new Error('这个 PDF 没有页面')
    return total
  } finally {
    await pdf.cleanup()
  }
}

export async function renderPdfToImages(
  file: File,
  format: PdfImageFormat,
  tier: Tier,
  options?: PdfPageRange & {
    onPage?: (done: number, span: number) => void
  },
): Promise<PdfRenderedPage[]> {
  ensurePdfWorker()
  const data = new Uint8Array(await file.arrayBuffer())
  const pdf = await getDocument({ data }).promise
  try {
    const total = pdf.numPages
    const { from, to } = resolvePdfPageRange(total, options?.fromPage, options?.toPage)
    const span = to - from + 1

    const maxEdge = PDF_TIER_EDGE[tier]
    const mime = format === 'png' ? 'image/png' : 'image/jpeg'
    const pages: PdfRenderedPage[] = []

    for (let pageNumber = from; pageNumber <= to; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber)
      const base = page.getViewport({ scale: 1 })
      const scale = maxEdge / Math.max(base.width, base.height)
      const viewport = page.getViewport({ scale })
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.ceil(viewport.width))
      canvas.height = Math.max(1, Math.ceil(viewport.height))
      const context = canvas.getContext('2d')
      if (!context) throw new Error('浏览器无法创建画布')
      context.fillStyle = '#ffffff'
      context.fillRect(0, 0, canvas.width, canvas.height)
      await page.render({ canvas, canvasContext: context, viewport }).promise
      const blob = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob(resolve, mime, format === 'png' ? undefined : JPEG_QUALITY[tier])
      })
      if (!blob) throw new Error('浏览器无法导出页面图片')
      pages.push({ page: pageNumber, blob })
      options?.onPage?.(pages.length, span)
    }

    return pages
  } finally {
    await pdf.cleanup()
  }
}

async function rasterForPdfEmbed(
  file: File,
  maxEdge: number,
  tier: Tier,
): Promise<{ bytes: Uint8Array; format: 'jpeg' | 'png' }> {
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
    const keepAlpha = file.type === 'image/png' || /\.png$/i.test(file.name)
    if (!keepAlpha) {
      context.fillStyle = '#ffffff'
      context.fillRect(0, 0, width, height)
    }
    context.drawImage(bitmap, 0, 0, width, height)
    const mime = keepAlpha ? 'image/png' : 'image/jpeg'
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, mime, keepAlpha ? undefined : JPEG_QUALITY[tier])
    })
    if (!blob) throw new Error('浏览器无法编码图片')
    return {
      bytes: new Uint8Array(await blob.arrayBuffer()),
      format: keepAlpha ? 'png' : 'jpeg',
    }
  } finally {
    bitmap.close()
  }
}

export async function imagesToPdf(
  files: File[],
  tier: Tier,
  onProgress?: (done: number, total: number) => void,
): Promise<Blob> {
  if (!files.length) throw new Error('请先选择图片')
  if (files.length > MAX_PDF_PAGES) throw new Error(`一次最多 ${MAX_PDF_PAGES} 张图`)

  const pdf = await PDFDocument.create()
  const maxEdge = PDF_TIER_EDGE[tier]

  for (let index = 0; index < files.length; index += 1) {
    const file = files[index]
    try {
      const prepared = await rasterForPdfEmbed(file, maxEdge, tier)
      const image =
        prepared.format === 'png'
          ? await pdf.embedPng(prepared.bytes)
          : await pdf.embedJpg(prepared.bytes)
      const page = pdf.addPage([image.width, image.height])
      page.drawImage(image, {
        x: 0,
        y: 0,
        width: image.width,
        height: image.height,
      })
    } catch {
      throw new Error(`无法加入图片：${file.name}`)
    }
    onProgress?.(index + 1, files.length)
  }

  const bytes = await pdf.save()
  const copy = new Uint8Array(bytes.byteLength)
  copy.set(bytes)
  return new Blob([copy], { type: 'application/pdf' })
}
