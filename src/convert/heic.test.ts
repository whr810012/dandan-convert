import { describe, expect, it } from 'vitest'
import { isHeicFile } from './heic'
import { acceptsKind } from './kinds'

describe('isHeicFile', () => {
  it('detects by extension', () => {
    expect(isHeicFile(new File(['x'], 'a.heic', { type: '' }))).toBe(true)
    expect(isHeicFile(new File(['x'], 'a.HEIF', { type: '' }))).toBe(true)
    expect(isHeicFile(new File(['x'], 'a.png', { type: 'image/png' }))).toBe(false)
  })

  it('detects by mime', () => {
    expect(isHeicFile(new File(['x'], 'photo', { type: 'image/heic' }))).toBe(true)
    expect(isHeicFile(new File(['x'], 'photo', { type: 'image/heif' }))).toBe(true)
  })
})

describe('acceptsKind heic', () => {
  it('accepts heic on image kind', () => {
    expect(acceptsKind('image', new File(['x'], 'a.heic', { type: 'image/heic' }))).toBe(true)
    expect(acceptsKind('image', new File(['x'], 'a.heif', { type: '' }))).toBe(true)
  })

  it('keeps gif off image kind', () => {
    expect(acceptsKind('image', new File(['x'], 'a.gif', { type: 'image/gif' }))).toBe(false)
  })
})
