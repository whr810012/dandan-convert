import { describe, expect, it } from 'vitest'
import { MAX_PDF_PAGES, pageOutputName, resolvePdfPageRange } from './pdf'

describe('pageOutputName', () => {
  it('pads page numbers', () => {
    expect(pageOutputName('a.pdf', 1, 12, 'jpg')).toBe('a-p01.jpg')
    expect(pageOutputName('报告.PDF', 3, 100, 'png')).toBe('报告-p003.png')
  })

  it('keeps original page numbers in a long document', () => {
    expect(pageOutputName('a.pdf', 12, 128, 'jpg')).toBe('a-p012.jpg')
    expect(pageOutputName('a.pdf', 14, 128, 'jpg')).toBe('a-p014.jpg')
  })
})

describe('resolvePdfPageRange', () => {
  it('defaults to first pages up to the cap', () => {
    expect(resolvePdfPageRange(12)).toEqual({ from: 1, to: 12 })
    expect(resolvePdfPageRange(128)).toEqual({ from: 1, to: MAX_PDF_PAGES })
  })

  it('accepts an explicit range', () => {
    expect(resolvePdfPageRange(128, 10, 20)).toEqual({ from: 10, to: 20 })
  })

  it('rejects invalid ranges', () => {
    expect(() => resolvePdfPageRange(0)).toThrow('这个 PDF 没有页面')
    expect(() => resolvePdfPageRange(10, 0, 3)).toThrow('页码从 1 开始')
    expect(() => resolvePdfPageRange(10, 5, 11)).toThrow('页码不能超过 10')
    expect(() => resolvePdfPageRange(10, 8, 3)).toThrow('起始页不能大于结束页')
    expect(() => resolvePdfPageRange(200, 1, 60)).toThrow(`一次最多导出 ${MAX_PDF_PAGES} 页`)
  })
})
