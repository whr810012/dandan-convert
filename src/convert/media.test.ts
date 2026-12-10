import { describe, expect, it } from 'vitest'
import { buildGifFilter, buildVideoFilter } from './media'

describe('buildVideoFilter', () => {
  it('limits width and fps for smaller tiers', () => {
    expect(buildVideoFilter('small')).toBe("scale=min(854\\,iw):-2,fps=24")
    expect(buildVideoFilter('standard')).toBe("scale=min(1280\\,iw):-2,fps=30")
  })

  it('keeps only width cap on high tier', () => {
    expect(buildVideoFilter('high')).toBe('scale=min(1920\\,iw):-2')
  })
})

describe('buildGifFilter', () => {
  it('builds palette pipeline with tier fps and width', () => {
    expect(buildGifFilter('small')).toContain('fps=8')
    expect(buildGifFilter('small')).toContain('scale=480:-2')
    expect(buildGifFilter('standard')).toContain('fps=10')
    expect(buildGifFilter('standard')).toContain('scale=640:-2')
    expect(buildGifFilter('high')).toContain('palettegen')
    expect(buildGifFilter('high')).toContain('paletteuse')
  })
})
