import { describe, expect, it } from 'vitest'
import {
  a4InvoiceSlots,
  a4SheetCount,
  A4_HEIGHT,
  A4_WIDTH,
  fitRectInSlot,
  mergeInvoicesToA4,
} from './invoiceNup'

describe('a4SheetCount', () => {
  it('pairs pages onto A4 sheets', () => {
    expect(a4SheetCount(0)).toBe(0)
    expect(a4SheetCount(1)).toBe(1)
    expect(a4SheetCount(2)).toBe(1)
    expect(a4SheetCount(3)).toBe(2)
    expect(a4SheetCount(4)).toBe(2)
  })
})

describe('mergeInvoicesToA4', () => {
  it('rejects empty input', async () => {
    await expect(mergeInvoicesToA4([])).rejects.toThrow('请先选择 PDF 发票')
  })
})

describe('a4InvoiceSlots', () => {
  it('keeps top above bottom with margins', () => {
    const { top, bottom } = a4InvoiceSlots()
    expect(top.width).toBeCloseTo(bottom.width)
    expect(top.height).toBeCloseTo(bottom.height)
    expect(top.y).toBeGreaterThan(bottom.y + bottom.height)
    expect(top.x).toBeGreaterThan(0)
    expect(top.x + top.width).toBeLessThan(A4_WIDTH)
    expect(bottom.y).toBeGreaterThan(0)
    expect(top.y + top.height).toBeLessThan(A4_HEIGHT)
  })
})

describe('fitRectInSlot', () => {
  it('scales down and centers an A5-like page in a slot', () => {
    const slot = { x: 20, y: 40, width: 200, height: 100 }
    const fitted = fitRectInSlot(210, 148, slot)
    expect(fitted.width).toBeLessThanOrEqual(slot.width + 0.01)
    expect(fitted.height).toBeLessThanOrEqual(slot.height + 0.01)
    expect(fitted.x).toBeGreaterThanOrEqual(slot.x - 0.01)
    expect(fitted.y).toBeGreaterThanOrEqual(slot.y - 0.01)
    expect(fitted.width / fitted.height).toBeCloseTo(210 / 148, 5)
  })
})
