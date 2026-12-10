import { cpSync, mkdirSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const to = join(root, 'public', 'ffmpeg')
const coreFrom = join(root, 'node_modules', '@ffmpeg', 'core', 'dist', 'esm')
const libFrom = join(root, 'node_modules', '@ffmpeg', 'ffmpeg', 'dist', 'esm')
const withCore = process.argv.includes('--with-core')

rmSync(to, { recursive: true, force: true })
mkdirSync(join(to, 'lib'), { recursive: true })
cpSync(libFrom, join(to, 'lib'), { recursive: true })

if (withCore) {
  mkdirSync(join(to, 'core'), { recursive: true })
  cpSync(coreFrom, join(to, 'core'), { recursive: true })
  console.log('copied ffmpeg lib + core to public/ffmpeg')
} else {
  console.log('copied ffmpeg lib to public/ffmpeg (core via CDN)')
}
