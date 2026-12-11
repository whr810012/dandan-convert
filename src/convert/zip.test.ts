import { unzipSync, strFromU8 } from 'fflate'
import { describe, expect, it } from 'vitest'
import { buildZip, textBlob, uniqueZipNames, zipDownloadName } from './zip'

describe('uniqueZipNames', () => {
  it('keeps first name and suffixes duplicates', () => {
    expect(uniqueZipNames(['a.jpg', 'a.jpg', 'b.png', 'a.jpg'])).toEqual([
      'a.jpg',
      'a-2.jpg',
      'b.png',
      'a-3.jpg',
    ])
  })

  it('handles names without extension', () => {
    expect(uniqueZipNames(['readme', 'readme'])).toEqual(['readme', 'readme-2'])
  })
})

describe('zipDownloadName', () => {
  it('includes kind and timestamp', () => {
    const name = zipDownloadName('pdf', new Date('2026-12-11T13:48:05'))
    expect(name).toBe('convert-pdf-20261211-134805.zip')
  })
})

describe('buildZip', () => {
  it('packs entries into a non-empty zip', async () => {
    const blob = await buildZip([
      { name: 'a.txt', blob: textBlob('hello') },
      { name: 'a.txt', blob: textBlob('world') },
    ])
    expect(blob.type).toBe('application/zip')
    expect(blob.size).toBeGreaterThan(20)

    const files = unzipSync(new Uint8Array(await blob.arrayBuffer()))
    expect(Object.keys(files).sort()).toEqual(['a-2.txt', 'a.txt'])
    expect(strFromU8(files['a.txt'])).toBe('hello')
    expect(strFromU8(files['a-2.txt'])).toBe('world')
  })

  it('rejects empty input', async () => {
    await expect(buildZip([])).rejects.toThrow('没有可打包的文件')
  })
})
