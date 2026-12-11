import { PDFDocument } from 'pdf-lib'
import { resolvePdfPageRange } from './pdf'

/** A4 portrait in PDF points (1/72 inch). */
export const A4_WIDTH = 595.28
export const A4_HEIGHT = 841.89

/** ~8mm margin, ~4mm gutter between the two slots. */
const MARGIN = 22.68
const GUTTER = 11.34

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

export interface InvoiceNupRange {
  fromPage?: number
  toPage?: number
}

/** Top / bottom content slots inside an A4 page. */
export function a4InvoiceSlots(
  pageWidth = A4_WIDTH,
  pageHeight = A4_HEIGHT,
  margin = MARGIN,
  gutter = GUTTER,
): { top: Rect; bottom: Rect } {
  const contentWidth = pageWidth - margin * 2
  const contentHeight = pageHeight - margin * 2 - gutter
  const slotHeight = contentHeight / 2
  return {
    top: {
      x: margin,
      y: margin + slotHeight + gutter,
      width: contentWidth,
      height: slotHeight,
    },
    bottom: {
      x: margin,
      y: margin,
      width: contentWidth,
      height: slotHeight,
    },
  }
}

/** How many A4 sheets are needed for `pageCount` invoice pages (2-up). */
export function a4SheetCount(pageCount: number): number {
  if (pageCount <= 0) return 0
  return Math.ceil(pageCount / 2)
}

export function fitRectInSlot(
  sourceWidth: number,
  sourceHeight: number,
  slot: Rect,
): Rect {
  const scale = Math.min(slot.width / sourceWidth, slot.height / sourceHeight)
  const width = sourceWidth * scale
  const height = sourceHeight * scale
  return {
    x: slot.x + (slot.width - width) / 2,
    y: slot.y + (slot.height - height) / 2,
    width,
    height,
  }
}

async function collectSourcePages(
  files: File[],
  range?: InvoiceNupRange,
): Promise<{ doc: PDFDocument; pageIndex: number }[]> {
  if (!files.length) throw new Error('请先选择 PDF 发票')

  const collected: { doc: PDFDocument; pageIndex: number }[] = []
  const single = files.length === 1

  for (const file of files) {
    const bytes = new Uint8Array(await file.arrayBuffer())
    const doc = await PDFDocument.load(bytes, { ignoreEncryption: true })
    const total = doc.getPageCount()
    if (total < 1) throw new Error(`这个 PDF 没有页面：${file.name}`)

    if (single) {
      const { from, to } = resolvePdfPageRange(total, range?.fromPage, range?.toPage)
      for (let page = from; page <= to; page += 1) {
        collected.push({ doc, pageIndex: page - 1 })
      }
    } else {
      for (let pageIndex = 0; pageIndex < total; pageIndex += 1) {
        collected.push({ doc, pageIndex })
      }
    }
  }

  if (!collected.length) throw new Error('没有可合并的发票页')
  return collected
}

/**
 * Merge invoice PDF pages 2-up onto A4 sheets (top / bottom).
 * Vector embed via pdf-lib — no rasterization.
 */
export async function mergeInvoicesToA4(
  files: File[],
  range?: InvoiceNupRange,
  onProgress?: (done: number, total: number) => void,
): Promise<Blob> {
  const sources = await collectSourcePages(files, range)
  const out = await PDFDocument.create()
  const slots = a4InvoiceSlots()
  const sheets = a4SheetCount(sources.length)

  for (let sheet = 0; sheet < sheets; sheet += 1) {
    const page = out.addPage([A4_WIDTH, A4_HEIGHT])
    const pair = [sources[sheet * 2], sources[sheet * 2 + 1]] as const

    for (let slotIndex = 0; slotIndex < 2; slotIndex += 1) {
      const source = pair[slotIndex]
      if (!source) continue
      const slot = slotIndex === 0 ? slots.top : slots.bottom
      const srcPage = source.doc.getPage(source.pageIndex)
      const embedded = await out.embedPage(srcPage)
      const fitted = fitRectInSlot(embedded.width, embedded.height, slot)
      page.drawPage(embedded, {
        x: fitted.x,
        y: fitted.y,
        width: fitted.width,
        height: fitted.height,
      })
    }

    onProgress?.(sheet + 1, sheets)
  }

  const bytes = await out.save()
  const copy = new Uint8Array(bytes.byteLength)
  copy.set(bytes)
  return new Blob([copy], { type: 'application/pdf' })
}
