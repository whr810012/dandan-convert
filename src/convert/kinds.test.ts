import { describe, expect, it } from 'vitest'
import { acceptsKind, formatBytes, formatSaved, outputName } from './kinds'

describe('formatBytes', () => {
  it('uses B, KB, and MB', () => {
    expect(formatBytes(12)).toBe('12 B')
    expect(formatBytes(1536)).toBe('1.5 KB')
    expect(formatBytes(2.5 * 1024 * 1024)).toBe('2.5 MB')
  })
})

describe('outputName', () => {
  it('replaces the extension', () => {
    expect(outputName('照片.PNG', 'jpg')).toBe('照片.jpg')
    expect(outputName('clip', 'mp4')).toBe('clip.mp4')
  })
})

describe('acceptsKind', () => {
  it('keeps files of the selected kind', () => {
    expect(acceptsKind('image', new File(['x'], 'a.png', { type: 'image/png' }))).toBe(true)
    expect(acceptsKind('image', new File(['x'], 'a.mp4', { type: 'video/mp4' }))).toBe(false)
    expect(acceptsKind('audio', new File(['x'], 'a.wav', { type: '' }))).toBe(true)
  })

  it('treats gif as video input', () => {
    expect(acceptsKind('video', new File(['x'], 'a.gif', { type: 'image/gif' }))).toBe(true)
    expect(acceptsKind('image', new File(['x'], 'a.gif', { type: 'image/gif' }))).toBe(false)
  })

  it('accepts pdf and images on the pdf kind', () => {
    expect(acceptsKind('pdf', new File(['x'], 'a.pdf', { type: 'application/pdf' }))).toBe(true)
    expect(acceptsKind('pdf', new File(['x'], 'a.png', { type: 'image/png' }))).toBe(true)
    expect(acceptsKind('pdf', new File(['x'], 'a.gif', { type: 'image/gif' }))).toBe(false)
  })
})

describe('formatSaved', () => {
  it('reports shrink ratio only when smaller', () => {
    expect(formatSaved(1000, 600)).toBe('小了 40%')
    expect(formatSaved(1000, 1000)).toBeNull()
    expect(formatSaved(1000, 1200)).toBeNull()
  })
})
