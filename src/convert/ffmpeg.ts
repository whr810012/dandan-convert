import type { FFmpeg as FFmpegType } from '@ffmpeg/ffmpeg'

let ffmpeg: FFmpegType | null = null
let loading: Promise<FFmpegType> | null = null
let onTranscode: ((ratio: number) => void) | null = null

const CORE_VERSION = '0.12.10'
const LOAD_TIMEOUT_MS = 90_000

export function isFfmpegReady(): boolean {
  return ffmpeg !== null
}

export function setTranscodeProgress(handler: ((ratio: number) => void) | null): void {
  onTranscode = handler
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, message: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error(message)), timeoutMs)
    }),
  ])
}

function ffmpegRoot(): string {
  const base = import.meta.env.BASE_URL || '/'
  return base.endsWith('/') ? `${base}ffmpeg` : `${base}/ffmpeg`
}

function absoluteUrl(path: string): string {
  return new URL(path, window.location.origin).href
}

async function createEngine(): Promise<FFmpegType> {
  const { FFmpeg } = await import('@ffmpeg/ffmpeg')
  const engine = new FFmpeg()
  engine.on('progress', ({ progress }) => {
    if (Number.isFinite(progress)) onTranscode?.(Math.max(0, Math.min(1, progress)))
  })
  return engine
}

async function resolveCoreUrls(): Promise<{ coreURL: string; wasmURL: string }> {
  const localCore = `${ffmpegRoot()}/core/ffmpeg-core.js`
  const localWasm = `${ffmpegRoot()}/core/ffmpeg-core.wasm`

  if (import.meta.env.DEV) {
    const probe = await fetch(localCore, { method: 'HEAD' }).catch(() => null)
    if (probe?.ok) {
      return {
        coreURL: absoluteUrl(localCore),
        wasmURL: absoluteUrl(localWasm),
      }
    }
  }

  const { toBlobURL } = await import('@ffmpeg/util')
  const base = `https://unpkg.com/@ffmpeg/core@${CORE_VERSION}/dist/esm`
  return {
    coreURL: await toBlobURL(`${base}/ffmpeg-core.js`, 'text/javascript'),
    wasmURL: await toBlobURL(`${base}/ffmpeg-core.wasm`, 'application/wasm'),
  }
}

export async function loadFfmpeg(): Promise<FFmpegType> {
  if (ffmpeg) return ffmpeg
  if (loading) return loading

  loading = (async () => {
    try {
      const engine = await createEngine()
      const core = await resolveCoreUrls()
      // Same-origin module worker avoids Vite prebundle COEP blocks and keeps relative imports.
      await withTimeout(
        engine.load({
          classWorkerURL: absoluteUrl(`${ffmpegRoot()}/lib/worker.js`),
          coreURL: core.coreURL,
          wasmURL: core.wasmURL,
        }),
        LOAD_TIMEOUT_MS,
        '转换引擎加载超时',
      )
      ffmpeg = engine
      return engine
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error)
      throw new Error(`转换引擎下载失败。请检查网络后重试。${detail}`)
    }
  })()

  try {
    return await loading
  } finally {
    loading = null
  }
}
