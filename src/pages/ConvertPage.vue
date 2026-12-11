<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import BgMotif from '../components/BgMotif.vue'
import SiteHeader from '../components/SiteHeader.vue'
import UiIcon from '../components/UiIcon.vue'
import { convertImage, imageExtension } from '../convert/image'
import { isFfmpegReady, loadFfmpeg } from '../convert/ffmpeg'
import {
  acceptAttr,
  acceptsKind,
  formatBytes,
  formatSaved,
  IMAGE_FORMAT_LABEL,
  KIND_LABEL,
  outputName,
  PDF_IMAGE_FORMAT_LABEL,
  TIER_HINT,
  TIER_LABEL,
  VIDEO_FORMAT_LABEL,
  type ConvertKind,
  type ImageFormat,
  type PdfImageFormat,
  type Tier,
  type VideoFormat,
} from '../convert/kinds'
import { convertToGif, convertToMp3, convertToMp4 } from '../convert/media'
import { mergeInvoicesToA4 } from '../convert/invoiceNup'
import {
  getPdfPageCount,
  imagesToPdf,
  isPdfFile,
  MAX_PDF_PAGES,
  pageOutputName,
  renderPdfToImages,
  resolvePdfPageRange,
} from '../convert/pdf'
import { buildZip, zipDownloadName } from '../convert/zip'

type PdfAction = 'images' | 'invoice-nup'

type ItemStatus = 'ready' | 'working' | 'done' | 'error'
type PreviewKind = 'image' | 'video' | 'audio' | 'none'

interface QueueItem {
  id: string
  file: File
  status: ItemStatus
  progress: number
  error: string
  resultUrl: string
  resultName: string
  resultSize: number
  previewKind: PreviewKind
  originPdf?: File
  mergedFromImages?: File[]
  mergedFromPdfs?: File[]
}

const route = useRoute()
const router = useRouter()
const kind = computed(() => route.meta.kind as ConvertKind)
const items = ref<QueueItem[]>([])
const tier = ref<Tier>('standard')
const imageFormat = ref<ImageFormat>('jpeg')
const videoFormat = ref<VideoFormat>('mp4')
const pdfImageFormat = ref<PdfImageFormat>('jpeg')
const pdfAction = ref<PdfAction>('images')
const pdfPageFrom = ref(1)
const pdfPageTo = ref(MAX_PDF_PAGES)
const pdfPageTotal = ref(0)
const pdfPageLoading = ref(false)
const muteVideo = ref(false)
const skipped = ref(0)
const engineReady = ref(isFfmpegReady())
const engineLoading = ref(false)
const engineError = ref('')
const running = ref(false)
const packing = ref(false)
const packError = ref('')
const dragOver = ref(false)
const fileInput = ref<HTMLInputElement | null>(null)
let ignoreSettingsWatch = false
let packUrl = ''
let pdfRangeProbeToken = 0

const kindHint = computed(() => {
  if (kind.value === 'image') return '转成 JPG、PNG、WebP 或 SVG；支持 iPhone HEIC，也支持 SVG 转位图。'
  if (kind.value === 'video') return '转成 MP4 或 GIF，也可以把现成视频、GIF 压小。'
  if (kind.value === 'audio') return '转成 MP3，也可以把现成音频压小。'
  return 'PDF 导出为页面图片、发票双拼到 A4，或把多张图合成一份 PDF。'
})

const dropHint = computed(() => {
  if (kind.value === 'image') return '支持 JPG、PNG、WebP、BMP、SVG、HEIC'
  if (kind.value === 'video') return 'MP4、MOV、WebM、GIF 等'
  if (kind.value === 'audio') return 'WAV、M4A、FLAC 等，输出更小的 MP3'
  return 'PDF，或 JPG / PNG 等图片'
})

const pdfMode = computed(() => {
  if (kind.value !== 'pdf' || items.value.length === 0) return 'empty' as const
  const hasPdf = items.value.some((item) => isPdfFile(item.file) || item.originPdf)
  const hasImage = items.value.some((item) => !isPdfFile(item.file) && !item.originPdf)
  if (hasPdf && hasImage) return 'mixed' as const
  if (hasPdf) return 'to-images' as const
  return 'to-pdf' as const
})

const needsEngine = computed(() => kind.value === 'video' || kind.value === 'audio')
const allDone = computed(
  () => items.value.length > 0 && items.value.every((item) => item.status === 'done'),
)
const hasPending = computed(() =>
  items.value.some((item) => item.status === 'ready' || item.status === 'error'),
)
const doneItems = computed(() =>
  items.value.filter((item) => item.status === 'done' && item.resultUrl),
)
const canPackZip = computed(() => doneItems.value.length >= 2 && !running.value)

const pdfSourceCount = computed(
  () => items.value.filter((item) => isPdfFile(item.file) && !item.originPdf).length,
)

const pdfRangeError = computed(() => {
  if (kind.value !== 'pdf' || pdfMode.value !== 'to-images') return ''
  if (pdfAction.value === 'invoice-nup' && pdfSourceCount.value !== 1) return ''
  if (pdfPageLoading.value) return ''
  if (pdfPageTotal.value < 1) return ''
  try {
    resolvePdfPageRange(pdfPageTotal.value, pdfPageFrom.value, pdfPageTo.value)
    return ''
  } catch (error) {
    return error instanceof Error ? error.message : '页码范围无效'
  }
})

const pdfRangeHint = computed(() => {
  if (kind.value !== 'pdf' || pdfMode.value !== 'to-images') return ''
  if (pdfAction.value === 'invoice-nup' && pdfSourceCount.value > 1) {
    return '多个 PDF 将按顺序整本展开后两两拼页'
  }
  if (pdfPageLoading.value) return '正在读取页数…'
  if (pdfPageTotal.value < 1) return ''
  if (pdfPageTotal.value > MAX_PDF_PAGES) {
    return `共 ${pdfPageTotal.value} 页 · 一次最多 ${MAX_PDF_PAGES} 页，请先选范围`
  }
  return `共 ${pdfPageTotal.value} 页`
})

const showPdfPageRange = computed(() => {
  if (kind.value !== 'pdf' || pdfMode.value !== 'to-images') return false
  if (pdfAction.value === 'invoice-nup') return pdfSourceCount.value === 1
  return true
})

const primaryLabel = computed(() => {
  if (running.value) return '正在转换…'
  if (engineLoading.value) return '正在准备…'
  if (needsEngine.value && !engineReady.value) return '准备转换引擎'
  if (allDone.value) return '再次转换'
  if (kind.value === 'pdf' && pdfMode.value === 'to-pdf') return '合成 PDF'
  if (kind.value === 'pdf' && pdfMode.value === 'to-images' && pdfAction.value === 'invoice-nup') {
    return '拼成 A4'
  }
  if (kind.value === 'pdf' && pdfMode.value === 'to-images') return '导出页面图片'
  return '开始转换'
})

const primaryDisabled = computed(() => {
  if (running.value || engineLoading.value) return true
  if (needsEngine.value && !engineReady.value) return false
  if (kind.value === 'pdf' && pdfMode.value === 'mixed') return true
  if (kind.value === 'pdf' && pdfMode.value === 'to-images') {
    if (pdfPageLoading.value || pdfRangeError.value) return true
  }
  if (items.value.length === 0) return true
  return false
})

function makeItem(file: File): QueueItem {
  return {
    id: `${file.name}-${file.size}-${file.lastModified}-${Math.random().toString(36).slice(2, 7)}`,
    file,
    status: 'ready',
    progress: 0,
    error: '',
    resultUrl: '',
    resultName: '',
    resultSize: 0,
    previewKind: 'none',
  }
}

function revokeItem(item: QueueItem) {
  if (item.resultUrl) URL.revokeObjectURL(item.resultUrl)
}

function revokePackUrl() {
  if (packUrl) {
    URL.revokeObjectURL(packUrl)
    packUrl = ''
  }
}

function resetPdfRange(total = 0) {
  pdfPageTotal.value = total
  pdfPageFrom.value = 1
  pdfPageTo.value = total > 0 ? Math.min(total, MAX_PDF_PAGES) : MAX_PDF_PAGES
  pdfPageLoading.value = false
}

function resetQueue() {
  for (const item of items.value) revokeItem(item)
  items.value = []
  skipped.value = 0
  engineError.value = ''
  packError.value = ''
  revokePackUrl()
  resetPdfRange()
}

async function refreshPdfPageInfo() {
  if (kind.value !== 'pdf') return
  const source = items.value.find((item) => isPdfFile(item.file) && !item.originPdf)
  if (!source) {
    resetPdfRange()
    return
  }
  const token = ++pdfRangeProbeToken
  pdfPageLoading.value = true
  try {
    const total = await getPdfPageCount(source.file)
    if (token !== pdfRangeProbeToken) return
    const keepRange =
      pdfPageTotal.value === total &&
      pdfPageFrom.value >= 1 &&
      pdfPageTo.value >= pdfPageFrom.value &&
      pdfPageTo.value <= total
    pdfPageTotal.value = total
    if (!keepRange) {
      ignoreSettingsWatch = true
      pdfPageFrom.value = 1
      pdfPageTo.value = Math.min(total, MAX_PDF_PAGES)
      void nextTick(() => {
        ignoreSettingsWatch = false
      })
    }
  } catch (error) {
    if (token !== pdfRangeProbeToken) return
    ignoreSettingsWatch = true
    resetPdfRange()
    engineError.value = error instanceof Error ? error.message : '无法读取 PDF 页数'
    void nextTick(() => {
      ignoreSettingsWatch = false
    })
  } finally {
    if (token === pdfRangeProbeToken) pdfPageLoading.value = false
  }
}

async function packDoneResults() {
  if (!canPackZip.value || packing.value) return
  packError.value = ''
  packing.value = true
  revokePackUrl()
  try {
    const entries = await Promise.all(
      doneItems.value.map(async (item) => ({
        name: item.resultName || item.file.name,
        blob: await fetch(item.resultUrl).then((response) => response.blob()),
      })),
    )
    const zipBlob = await buildZip(entries)
    packUrl = URL.createObjectURL(zipBlob)
    const anchor = document.createElement('a')
    anchor.href = packUrl
    anchor.download = zipDownloadName(kind.value)
    anchor.click()
  } catch (error) {
    packError.value = error instanceof Error ? error.message : '打包失败'
  } finally {
    packing.value = false
  }
}

function clearItemResult(item: QueueItem) {
  revokeItem(item)
  item.resultUrl = ''
  item.resultName = ''
  item.resultSize = 0
  item.previewKind = 'none'
  item.progress = 0
  item.error = ''
  item.status = 'ready'
  item.originPdf = undefined
  item.mergedFromImages = undefined
  item.mergedFromPdfs = undefined
}

/** 改体积/格式后，或点「再次转换」时，回到可再转的源文件队列 */
function prepareForAnotherRun() {
  const expandedOrigins = new Map<string, File>()
  let sawExpand = false
  for (const item of items.value) {
    if (item.originPdf) {
      sawExpand = true
      const key = `${item.originPdf.name}-${item.originPdf.size}-${item.originPdf.lastModified}`
      expandedOrigins.set(key, item.originPdf)
    }
  }
  if (sawExpand) {
    for (const item of items.value) revokeItem(item)
    items.value = [...expandedOrigins.values()].map((file) => makeItem(file))
    void refreshPdfPageInfo()
    return
  }

  const merged = items.value.find((item) => item.mergedFromImages && item.mergedFromImages.length > 0)
  if (merged?.mergedFromImages) {
    const sources = merged.mergedFromImages
    for (const item of items.value) revokeItem(item)
    items.value = sources.map((file) => makeItem(file))
    return
  }

  const mergedPdfs = items.value.find((item) => item.mergedFromPdfs && item.mergedFromPdfs.length > 0)
  if (mergedPdfs?.mergedFromPdfs) {
    const sources = mergedPdfs.mergedFromPdfs
    for (const item of items.value) revokeItem(item)
    items.value = sources.map((file) => makeItem(file))
    void refreshPdfPageInfo()
    return
  }

  for (const item of items.value) {
    if (item.status === 'done' || item.status === 'error') clearItemResult(item)
  }
}

watch(kind, () => {
  ignoreSettingsWatch = true
  resetQueue()
  muteVideo.value = false
  videoFormat.value = 'mp4'
  pdfImageFormat.value = 'jpeg'
  pdfAction.value = 'images'
  engineReady.value = isFfmpegReady()
  void nextTick(() => {
    ignoreSettingsWatch = false
  })
})

watch([tier, imageFormat, videoFormat, pdfImageFormat, muteVideo], () => {
  if (ignoreSettingsWatch || running.value || items.value.length === 0) return
  prepareForAnotherRun()
})

watch([pdfPageFrom, pdfPageTo, pdfAction], () => {
  if (ignoreSettingsWatch || running.value || items.value.length === 0) return
  if (kind.value !== 'pdf' || pdfMode.value !== 'to-images') return
  if (
    !items.value.some(
      (item) => item.status === 'done' || item.originPdf || item.mergedFromPdfs,
    )
  ) {
    return
  }
  prepareForAnotherRun()
})

onBeforeUnmount(resetQueue)

function addFiles(list: FileList | File[]) {
  const next = [...list]
  let skip = 0
  const accepted: QueueItem[] = []
  for (const file of next) {
    if (!acceptsKind(kind.value, file)) {
      skip += 1
      continue
    }
    accepted.push(makeItem(file))
  }
  skipped.value = skip
  items.value = [...items.value, ...accepted]
  if (kind.value === 'pdf' && accepted.some((item) => isPdfFile(item.file))) {
    void refreshPdfPageInfo()
  }
}

function onInput(event: Event) {
  const input = event.target as HTMLInputElement
  if (input.files) addFiles(input.files)
  input.value = ''
}

function onDrop(event: DragEvent) {
  dragOver.value = false
  if (event.dataTransfer?.files) addFiles(event.dataTransfer.files)
}

function removeItem(id: string) {
  const item = items.value.find((entry) => entry.id === id)
  if (item) revokeItem(item)
  items.value = items.value.filter((entry) => entry.id !== id)
  if (kind.value === 'pdf') void refreshPdfPageInfo()
}

function clearAll() {
  if (running.value) return
  resetQueue()
}

async function prepareEngine() {
  engineError.value = ''
  engineLoading.value = true
  try {
    await loadFfmpeg()
    engineReady.value = true
  } catch (error) {
    engineError.value = error instanceof Error ? error.message : '转换引擎下载失败'
  } finally {
    engineLoading.value = false
  }
}

function previewKindFor(name: string, mime: string): PreviewKind {
  if (mime.startsWith('image/') || /\.(png|jpe?g|webp|gif|svg)$/i.test(name)) return 'image'
  if (mime.startsWith('video/') || /\.(mp4|webm|mov)$/i.test(name)) return 'video'
  if (mime.startsWith('audio/') || /\.(mp3|wav|m4a)$/i.test(name)) return 'audio'
  return 'none'
}

function itemTitle(item: QueueItem): string {
  if (item.status === 'done' && item.resultName) return item.resultName
  return item.file.name
}

function sourceBytes(item: QueueItem): number {
  if (item.originPdf) return item.originPdf.size
  if (item.mergedFromImages?.length) {
    return item.mergedFromImages.reduce((sum, file) => sum + file.size, 0)
  }
  return item.file.size
}

function sourceLabel(item: QueueItem): string {
  if (item.originPdf) return `源 ${item.originPdf.name}`
  if (item.mergedFromImages?.length) return `由 ${item.mergedFromImages.length} 张图合成`
  return `源 ${item.file.name}`
}

async function convertOne(item: QueueItem) {
  item.status = 'working'
  item.progress = 0
  item.error = ''
  const onRatio = (ratio: number) => {
    item.progress = ratio
  }
  if (kind.value === 'image') {
    const blob = await convertImage(item.file, imageFormat.value, tier.value)
    item.resultName = outputName(item.file.name, imageExtension(imageFormat.value))
    finish(item, blob)
    return
  }
  if (kind.value === 'video') {
    if (videoFormat.value === 'gif') {
      const blob = await convertToGif(item.file, tier.value, onRatio)
      item.resultName = outputName(item.file.name, 'gif')
      finish(item, blob)
      return
    }
    const blob = await convertToMp4(item.file, tier.value, onRatio, { mute: muteVideo.value })
    item.resultName = outputName(item.file.name, 'mp4')
    finish(item, blob)
    return
  }
  if (kind.value === 'audio') {
    const blob = await convertToMp3(item.file, tier.value, onRatio)
    item.resultName = outputName(item.file.name, 'mp3')
    finish(item, blob)
    return
  }
  if (isPdfFile(item.file)) {
    await expandPdfToImages(item)
    return
  }
  throw new Error('请使用「合成 PDF」处理图片队列')
}

async function mergeImagesToPdf() {
  const sources = items.value.filter((item) => !isPdfFile(item.file) && !item.originPdf)
  if (!sources.length) throw new Error('请先选择图片')
  const sourceFiles = sources.map((item) => item.file)
  for (const item of sources) {
    item.status = 'working'
    item.progress = 0
    item.error = ''
  }
  const blob = await imagesToPdf(sourceFiles, tier.value, (done, total) => {
    const ratio = done / total
    for (const item of sources) item.progress = ratio
  })
  for (const item of sources) revokeItem(item)
  const resultName =
    sourceFiles.length === 1 ? outputName(sourceFiles[0].name, 'pdf') : 'images.pdf'
  items.value = [
    {
      id: `merged-${Date.now()}`,
      file: new File([blob], resultName, { type: 'application/pdf' }),
      status: 'done',
      progress: 1,
      error: '',
      resultUrl: URL.createObjectURL(blob),
      resultName,
      resultSize: blob.size,
      previewKind: 'none',
      mergedFromImages: sourceFiles,
    },
  ]
}

async function mergeInvoicePdfsToA4() {
  const sources = items.value.filter((item) => isPdfFile(item.file) && !item.originPdf)
  if (!sources.length) throw new Error('请先选择 PDF 发票')
  const sourceFiles = sources.map((item) => item.file)
  for (const item of sources) {
    item.status = 'working'
    item.progress = 0
    item.error = ''
  }
  const range =
    sourceFiles.length === 1
      ? { fromPage: pdfPageFrom.value, toPage: pdfPageTo.value }
      : undefined
  const blob = await mergeInvoicesToA4(sourceFiles, range, (done, total) => {
    const ratio = done / total
    for (const item of sources) item.progress = ratio
  })
  for (const item of sources) revokeItem(item)
  const resultName = 'invoices-a4.pdf'
  items.value = [
    {
      id: `invoice-nup-${Date.now()}`,
      file: new File([blob], resultName, { type: 'application/pdf' }),
      status: 'done',
      progress: 1,
      error: '',
      resultUrl: URL.createObjectURL(blob),
      resultName,
      resultSize: blob.size,
      previewKind: 'none',
      mergedFromPdfs: sourceFiles,
    },
  ]
}

async function expandPdfToImages(item: QueueItem) {
  const extension = pdfImageFormat.value === 'png' ? 'png' : 'jpg'
  const origin = item.file
  const totalForName = pdfPageTotal.value > 0 ? pdfPageTotal.value : undefined
  const pages = await renderPdfToImages(origin, pdfImageFormat.value, tier.value, {
    fromPage: pdfPageFrom.value,
    toPage: pdfPageTo.value,
    onPage: (done, span) => {
      item.progress = done / span
    },
  })
  const index = items.value.findIndex((entry) => entry.id === item.id)
  const docTotal = totalForName ?? Math.max(...pages.map((entry) => entry.page), pages.length)
  const created: QueueItem[] = pages.map(({ page, blob }) => {
    const resultName = pageOutputName(origin.name, page, docTotal, extension)
    return {
      id: `${item.id}-p${page}-${Math.random().toString(36).slice(2, 6)}`,
      file: new File([blob], resultName, { type: blob.type }),
      status: 'done' as const,
      progress: 1,
      error: '',
      resultUrl: URL.createObjectURL(blob),
      resultName,
      resultSize: blob.size,
      previewKind: 'image' as const,
      originPdf: origin,
    }
  })
  revokeItem(item)
  if (index >= 0) items.value.splice(index, 1, ...created)
  else items.value.push(...created)
}

function finish(item: QueueItem, blob: Blob) {
  revokeItem(item)
  item.resultUrl = URL.createObjectURL(blob)
  item.resultSize = blob.size
  item.previewKind = previewKindFor(item.resultName, blob.type)
  item.progress = 1
  item.status = 'done'
}

async function retryItem(item: QueueItem) {
  if (running.value) return
  if (needsEngine.value && !engineReady.value) {
    await prepareEngine()
    if (!engineReady.value) return
  }
  running.value = true
  try {
    await convertOne(item)
  } catch (error) {
    item.status = 'error'
    item.error = error instanceof Error ? error.message : '转换失败'
  } finally {
    running.value = false
  }
}

async function onPrimary() {
  if (needsEngine.value && !engineReady.value) {
    await prepareEngine()
    return
  }
  if (!items.value.length || running.value) return
  if (kind.value === 'pdf' && pdfMode.value === 'mixed') {
    engineError.value = '请只放 PDF，或只放图片，不要混在一起。'
    return
  }
  engineError.value = ''
  if (
    allDone.value ||
    (!hasPending.value &&
      items.value.some((item) => item.originPdf || item.mergedFromImages || item.mergedFromPdfs))
  ) {
    prepareForAnotherRun()
  }
  running.value = true
  try {
    if (kind.value === 'pdf' && pdfMode.value === 'to-pdf') {
      try {
        await mergeImagesToPdf()
      } catch (error) {
        engineError.value = error instanceof Error ? error.message : '合成 PDF 失败'
        for (const item of items.value) {
          if (item.status === 'working') {
            item.status = 'error'
            item.error = engineError.value
          }
        }
      }
      return
    }
    if (kind.value === 'pdf' && pdfMode.value === 'to-images' && pdfAction.value === 'invoice-nup') {
      try {
        await mergeInvoicePdfsToA4()
      } catch (error) {
        engineError.value = error instanceof Error ? error.message : '发票双拼失败'
        for (const item of items.value) {
          if (item.status === 'working') {
            item.status = 'error'
            item.error = engineError.value
          }
        }
      }
      return
    }
    const snapshot = [...items.value]
    for (const item of snapshot) {
      if (item.status === 'done') continue
      if (kind.value === 'pdf' && pdfMode.value === 'to-images' && !isPdfFile(item.file)) continue
      try {
        await convertOne(item)
      } catch (error) {
        item.status = 'error'
        item.error = error instanceof Error ? error.message : '转换失败'
      }
    }
  } finally {
    running.value = false
  }
}

function goKind(next: ConvertKind) {
  void router.push(`/${next}`)
}

function openPicker() {
  fileInput.value?.click()
}
</script>

<template>
  <div class="page">
    <BgMotif />
    <SiteHeader />
    <main class="work">
      <header class="work__intro reveal">
        <p class="eyebrow">
          <UiIcon name="convert" :size="12" />
          本地 · {{ KIND_LABEL[kind] }}
        </p>
        <h1>{{ KIND_LABEL[kind] }}转换</h1>
        <p class="lede">{{ kindHint }}</p>
      </header>

      <div class="switch reveal reveal-d1" role="tablist" aria-label="转换类型">
        <button type="button" role="tab" :aria-selected="kind === 'image'" @click="goKind('image')">
          <UiIcon name="image" :size="15" />
          图片
        </button>
        <button type="button" role="tab" :aria-selected="kind === 'video'" @click="goKind('video')">
          <UiIcon name="video" :size="15" />
          视频
        </button>
        <button type="button" role="tab" :aria-selected="kind === 'audio'" @click="goKind('audio')">
          <UiIcon name="audio" :size="15" />
          音频
        </button>
        <button type="button" role="tab" :aria-selected="kind === 'pdf'" @click="goKind('pdf')">
          <UiIcon name="pdf" :size="15" />
          PDF
        </button>
      </div>

      <section class="panel reveal reveal-d2">
        <div class="controls">
          <fieldset>
            <legend><UiIcon name="size" :size="12" /> 体积</legend>
            <div class="choice">
              <label v-for="(label, key) in TIER_LABEL" :key="key" :class="{ 'choice__item--on': tier === key }">
                <input v-model="tier" type="radio" name="tier" :value="key" />
                {{ label }}
              </label>
            </div>
            <span class="controls__hint">{{ TIER_HINT[tier] }}</span>
          </fieldset>
          <fieldset v-if="kind === 'image'">
            <legend><UiIcon name="format" :size="12" /> 输出格式</legend>
            <div class="choice">
              <label
                v-for="(label, key) in IMAGE_FORMAT_LABEL"
                :key="key"
                :class="{ 'choice__item--on': imageFormat === key }"
              >
                <input v-model="imageFormat" type="radio" name="format" :value="key" />
                {{ label }}
              </label>
            </div>
          </fieldset>
          <fieldset v-if="kind === 'video'">
            <legend><UiIcon name="format" :size="12" /> 输出格式</legend>
            <div class="choice">
              <label
                v-for="(label, key) in VIDEO_FORMAT_LABEL"
                :key="key"
                :class="{ 'choice__item--on': videoFormat === key }"
              >
                <input v-model="videoFormat" type="radio" name="video-format" :value="key" />
                {{ label }}
              </label>
            </div>
          </fieldset>
          <fieldset v-if="kind === 'video' && videoFormat === 'mp4'">
            <legend><UiIcon name="mute" :size="12" /> 声音</legend>
            <label class="check">
              <input v-model="muteVideo" type="checkbox" />
              <UiIcon name="mute" :size="14" />
              不要声音
            </label>
          </fieldset>
          <fieldset v-if="kind === 'pdf' && pdfMode === 'to-images'">
            <legend><UiIcon name="pdf" :size="12" /> 处理方式</legend>
            <div class="choice">
              <label :class="{ 'choice__item--on': pdfAction === 'images' }">
                <input v-model="pdfAction" type="radio" name="pdf-action" value="images" />
                导出页面图片
              </label>
              <label :class="{ 'choice__item--on': pdfAction === 'invoice-nup' }">
                <input v-model="pdfAction" type="radio" name="pdf-action" value="invoice-nup" />
                发票双拼 A4
              </label>
            </div>
            <p v-if="pdfAction === 'invoice-nup'" class="controls__hint">
              {{
                pdfSourceCount > 1
                  ? '多个 PDF 将按顺序整本展开后两两拼页'
                  : '两张一页，上下排布，适合 A5 发票打印到 A4'
              }}
            </p>
          </fieldset>
          <fieldset v-if="kind === 'pdf' && pdfMode === 'to-images' && pdfAction === 'images'">
            <legend><UiIcon name="image" :size="12" /> 页面图片</legend>
            <div class="choice">
              <label
                v-for="(label, key) in PDF_IMAGE_FORMAT_LABEL"
                :key="key"
                :class="{ 'choice__item--on': pdfImageFormat === key }"
              >
                <input v-model="pdfImageFormat" type="radio" name="pdf-format" :value="key" />
                {{ label }}
              </label>
            </div>
          </fieldset>
          <fieldset v-if="showPdfPageRange">
            <legend><UiIcon name="pdf" :size="12" /> 页范围</legend>
            <div class="page-range">
              <label>
                起始
                <input
                  v-model.number="pdfPageFrom"
                  type="number"
                  min="1"
                  :max="pdfPageTotal || undefined"
                  :disabled="pdfPageLoading || running"
                />
              </label>
              <span class="page-range__sep">—</span>
              <label>
                结束
                <input
                  v-model.number="pdfPageTo"
                  type="number"
                  min="1"
                  :max="pdfPageTotal || undefined"
                  :disabled="pdfPageLoading || running"
                />
              </label>
            </div>
            <p v-if="pdfRangeHint" class="controls__hint">{{ pdfRangeHint }}</p>
            <p v-if="pdfRangeError" class="note">
              <UiIcon name="alert" :size="14" />
              {{ pdfRangeError }}
            </p>
          </fieldset>
        </div>
        <p v-if="kind === 'pdf' && pdfMode === 'mixed'" class="note">
          <UiIcon name="alert" :size="14" />
          请只放 PDF，或只放图片，不要混在一起。
        </p>

        <label
          class="drop"
          :class="{ 'drop--over': dragOver, 'drop--compact': items.length > 0 }"
          @dragover.prevent="dragOver = true"
          @dragleave="dragOver = false"
          @drop.prevent="onDrop"
        >
          <input ref="fileInput" type="file" multiple :accept="acceptAttr(kind)" @change="onInput" />
          <span class="drop__icon">
            <UiIcon :name="items.length ? 'plus' : 'upload'" :size="28" />
          </span>
          <strong>{{ items.length ? '继续添加文件' : '把文件拖到这里' }}</strong>
          <span>{{ items.length ? '或点此再选' : '或点此选择' }} · {{ dropHint }}</span>
        </label>
        <p v-if="skipped" class="note">已跳过 {{ skipped }} 个不符合当前类型的文件。</p>

        <ul v-if="items.length" class="queue">
          <li v-for="item in items" :key="item.id" :data-status="item.status">
            <div class="queue__top">
              <div class="queue__name">
                <strong>
                  <UiIcon
                    :name="item.status === 'done' ? 'check' : item.status === 'error' ? 'alert' : 'file'"
                    :size="14"
                  />
                  {{ itemTitle(item) }}
                </strong>
                <span v-if="item.status === 'done'">
                  {{ sourceLabel(item) }} · 原 {{ formatBytes(sourceBytes(item)) }}
                </span>
                <span v-else>原大小 {{ formatBytes(item.file.size) }}</span>
              </div>
              <button type="button" class="text" :disabled="running" @click="removeItem(item.id)">
                <UiIcon name="trash" :size="14" />
                移除
              </button>
            </div>
            <p v-if="item.status === 'working'" class="queue__progress">
              <UiIcon name="convert" :size="13" />
              正在转换 {{ Math.round(item.progress * 100) }}%
            </p>
            <div v-else-if="item.status === 'error'" class="queue__error-row">
              <p class="queue__error">{{ item.error }}</p>
              <button type="button" class="text" :disabled="running" @click="retryItem(item)">
                <UiIcon name="retry" :size="14" />
                重试
              </button>
            </div>
            <template v-else-if="item.status === 'done'">
              <div v-if="item.previewKind !== 'none'" class="queue__preview">
                <img v-if="item.previewKind === 'image'" :src="item.resultUrl" :alt="item.resultName" />
                <video v-else-if="item.previewKind === 'video'" :src="item.resultUrl" controls playsinline />
                <audio v-else-if="item.previewKind === 'audio'" :src="item.resultUrl" controls />
              </div>
              <p class="queue__done">
                转后 {{ formatBytes(item.resultSize) }}
                <span v-if="formatSaved(sourceBytes(item), item.resultSize)" class="queue__saved">
                  · {{ formatSaved(sourceBytes(item), item.resultSize) }}
                </span>
                <a :href="item.resultUrl" :download="item.resultName">
                  <UiIcon name="download" :size="13" />
                  下载
                </a>
              </p>
            </template>
          </li>
        </ul>

        <div class="actions">
          <p v-if="engineError" class="queue__error">{{ engineError }}</p>
          <p v-if="packError" class="queue__error">{{ packError }}</p>
          <div class="actions__row">
            <button class="primary" type="button" :disabled="primaryDisabled" @click="onPrimary">
              <UiIcon name="convert" :size="16" />
              {{ primaryLabel }}
            </button>
            <button
              v-if="canPackZip"
              class="ghost"
              type="button"
              :disabled="packing || running"
              @click="packDoneResults"
            >
              <UiIcon name="download" :size="15" />
              {{ packing ? '正在打包…' : `打包下载（${doneItems.length}）` }}
            </button>
            <button
              v-if="items.length"
              class="ghost"
              type="button"
              :disabled="running || packing"
              @click="openPicker"
            >
              <UiIcon name="plus" :size="15" />
              再选文件
            </button>
            <button
              v-if="items.length"
              class="ghost"
              type="button"
              :disabled="running || packing"
              @click="clearAll"
            >
              <UiIcon name="trash" :size="15" />
              清空
            </button>
          </div>
          <p v-if="allDone" class="note">改体积或格式后会按新选项再转；也可点「再次转换」。</p>
        </div>
      </section>
    </main>
  </div>
</template>
