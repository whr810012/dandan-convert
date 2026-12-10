import { fetchFile } from '@ffmpeg/util'
import type { Tier } from './kinds'
import { loadFfmpeg, setTranscodeProgress } from './ffmpeg'

const VIDEO_TIER: Record<
  Tier,
  { crf: string; maxWidth: string | null; fps: string | null; audioBitrate: string }
> = {
  small: { crf: '34', maxWidth: '854', fps: '24', audioBitrate: '48k' },
  standard: { crf: '28', maxWidth: '1280', fps: '30', audioBitrate: '96k' },
  high: { crf: '23', maxWidth: '1920', fps: null, audioBitrate: '160k' },
}

const GIF_TIER: Record<Tier, { fps: string; maxWidth: string }> = {
  small: { fps: '8', maxWidth: '480' },
  standard: { fps: '10', maxWidth: '640' },
  high: { fps: '12', maxWidth: '800' },
}

const AUDIO_BITRATE: Record<Tier, string> = {
  small: '64k',
  standard: '128k',
  high: '192k',
}

export interface VideoConvertOptions {
  mute?: boolean
}

function extensionOf(filename: string): string {
  const match = /\.([a-z0-9]+)$/i.exec(filename)
  return match ? match[1].toLowerCase() : 'bin'
}

function isGifSource(file: File): boolean {
  return file.type === 'image/gif' || extensionOf(file.name) === 'gif'
}

function toBlob(data: Uint8Array | string, type: string): Blob {
  if (typeof data === 'string') return new Blob([data], { type })
  const copy = new Uint8Array(data.byteLength)
  copy.set(data)
  return new Blob([copy], { type })
}

/** 供单测：MP4 缩放/帧率滤镜 */
export function buildVideoFilter(tier: Tier): string | null {
  const settings = VIDEO_TIER[tier]
  const parts: string[] = []
  if (settings.maxWidth) parts.push(`scale=min(${settings.maxWidth}\\,iw):-2`)
  if (settings.fps) parts.push(`fps=${settings.fps}`)
  return parts.length ? parts.join(',') : null
}

/** 供单测：GIF 调色板滤镜链 */
export function buildGifFilter(tier: Tier): string {
  const { fps, maxWidth } = GIF_TIER[tier]
  return `[0:v]fps=${fps},scale=${maxWidth}:-2:flags=lanczos,split[s0][s1];[s0]palettegen=max_colors=128[p];[s1][p]paletteuse=dither=bayer`
}

async function run(args: string[], onRatio?: (ratio: number) => void, failMessage?: string): Promise<void> {
  const engine = await loadFfmpeg()
  setTranscodeProgress(onRatio ?? null)
  const code = await engine.exec(args)
  if (code !== 0) throw new Error(failMessage ?? '转换失败，这个文件可能不受支持')
}

export async function convertToMp4(
  file: File,
  tier: Tier,
  onRatio?: (ratio: number) => void,
  options: VideoConvertOptions = {},
): Promise<Blob> {
  const engine = await loadFfmpeg()
  const input = `input.${extensionOf(file.name)}`
  const output = 'output.mp4'
  const settings = VIDEO_TIER[tier]
  const mute = Boolean(options.mute) || isGifSource(file)
  await engine.writeFile(input, await fetchFile(file))

  const videoArgs = [
    '-i',
    input,
    '-c:v',
    'libx264',
    '-crf',
    settings.crf,
    '-preset',
    'veryfast',
    '-pix_fmt',
    'yuv420p',
  ]
  const filter = buildVideoFilter(tier)
  if (filter) videoArgs.push('-vf', filter)

  try {
    if (mute) {
      await run([...videoArgs, '-an', '-movflags', '+faststart', output], onRatio)
    } else {
      try {
        await run(
          [...videoArgs, '-c:a', 'aac', '-b:a', settings.audioBitrate, '-movflags', '+faststart', output],
          onRatio,
        )
      } catch {
        await engine.deleteFile(output).catch(() => undefined)
        await run([...videoArgs, '-an', '-movflags', '+faststart', output], onRatio)
      }
    }
    const data = await engine.readFile(output)
    return toBlob(data, 'video/mp4')
  } finally {
    setTranscodeProgress(null)
    await engine.deleteFile(input).catch(() => undefined)
    await engine.deleteFile(output).catch(() => undefined)
  }
}

export async function convertToGif(file: File, tier: Tier, onRatio?: (ratio: number) => void): Promise<Blob> {
  const engine = await loadFfmpeg()
  const input = `input.${extensionOf(file.name)}`
  const output = 'output.gif'
  await engine.writeFile(input, await fetchFile(file))
  try {
    await run(
      ['-i', input, '-filter_complex', buildGifFilter(tier), '-loop', '0', output],
      onRatio,
      '转成 GIF 失败，试试更短的片段或较小档',
    )
    const data = await engine.readFile(output)
    return toBlob(data, 'image/gif')
  } finally {
    setTranscodeProgress(null)
    await engine.deleteFile(input).catch(() => undefined)
    await engine.deleteFile(output).catch(() => undefined)
  }
}

export async function convertToMp3(file: File, tier: Tier, onRatio?: (ratio: number) => void): Promise<Blob> {
  const engine = await loadFfmpeg()
  const input = `input.${extensionOf(file.name)}`
  const output = 'output.mp3'
  await engine.writeFile(input, await fetchFile(file))
  try {
    await run(['-i', input, '-vn', '-c:a', 'libmp3lame', '-b:a', AUDIO_BITRATE[tier], output], onRatio)
    const data = await engine.readFile(output)
    return toBlob(data, 'audio/mpeg')
  } finally {
    setTranscodeProgress(null)
    await engine.deleteFile(input).catch(() => undefined)
    await engine.deleteFile(output).catch(() => undefined)
  }
}
