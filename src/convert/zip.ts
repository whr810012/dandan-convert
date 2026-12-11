import { zipSync } from 'fflate'

export interface ZipEntry {
  name: string
  blob: Blob
}

/** Deduplicate entry names: a.jpg, a-2.jpg, a-3.jpg … */
export function uniqueZipNames(names: string[]): string[] {
  const used = new Map<string, number>()
  return names.map((raw) => {
    const name = raw.trim() || 'file'
    const count = used.get(name) ?? 0
    used.set(name, count + 1)
    if (count === 0) return name
    const dot = name.lastIndexOf('.')
    if (dot > 0) {
      return `${name.slice(0, dot)}-${count + 1}${name.slice(dot)}`
    }
    return `${name}-${count + 1}`
  })
}

export async function buildZip(entries: ZipEntry[]): Promise<Blob> {
  if (entries.length === 0) {
    throw new Error('没有可打包的文件')
  }

  const names = uniqueZipNames(entries.map((entry) => entry.name))
  const files: Record<string, Uint8Array> = {}

  for (let i = 0; i < entries.length; i += 1) {
    const buffer = await entries[i].blob.arrayBuffer()
    files[names[i]] = new Uint8Array(buffer)
  }

  const zipped = zipSync(files, { level: 6 })
  return new Blob([zipped], { type: 'application/zip' })
}

export function zipDownloadName(kind: string, date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  const stamp = [
    date.getFullYear(),
    pad(date.getMonth() + 1),
    pad(date.getDate()),
    '-',
    pad(date.getHours()),
    pad(date.getMinutes()),
    pad(date.getSeconds()),
  ].join('')
  return `convert-${kind}-${stamp}.zip`
}

/** Tiny helper for tests: build a text Blob without DOM File. */
export function textBlob(text: string, type = 'text/plain'): Blob {
  return new Blob([text], { type })
}
