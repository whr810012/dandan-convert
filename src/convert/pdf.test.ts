import { describe, expect, it } from 'vitest'
import { pageOutputName } from './pdf'

describe('pageOutputName', () => {
  it('pads page numbers', () => {
    expect(pageOutputName('a.pdf', 1, 12, 'jpg')).toBe('a-p01.jpg')
    expect(pageOutputName('报告.PDF', 3, 100, 'png')).toBe('报告-p003.png')
  })
})
