# 文件转换下一期功能 Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 在现有图片 / 视频 / 音频本地转换之上，补齐结果预览与重试、GIF↔MP4、PDF↔图片，并明确本期不做项。

**Architecture:** 继续单页 `ConvertPage` + 路由 `kind`；图片类能力放 Canvas / pdf.js，动图与抽轨复用已有 `ffmpeg.ts` / `media.ts`。队列项扩展预览 URL 与「重试」动作，不引入上传或自定义 ffmpeg 参数面板。

**Tech Stack:** Vue 3 + Vite + vue-router；`@ffmpeg/ffmpeg`；`pdfjs-dist`（PDF）；现有 Canvas / `imagetracerjs`；Vitest。

**现状（写计划时）：**
- 路由：`/convert/` → `/image`，另有 `/video` `/audio`
- 图片：JPG/PNG/WebP/SVG 互转与压小；SVG 描摹用 `imagetracerjs`
- 视频：压成 MP4（分档 + 可选不要声音）
- 音频：压成 MP3
- 引擎：开发期本地 `public/ffmpeg`，生产 CDN；Worker 同源 `classWorkerURL`

**本期范围：**
1. 队列：结果预览、失败单条重试
2. GIF → MP4；MP4/WebM 短片 → GIF（走视频页或图片页需定一种，见 Task 说明）
3. PDF → 每页 PNG/JPG；多图 → 单 PDF
4. 设计文档与验收清单回写

**明确不做（本期）：**
- 时间轴剪辑、字幕、裁切、自定义 ffmpeg 参数
- 多结果 zip（可列为下下期）
- 挂蛋蛋中心卡片 / Worker 反代（等有可部署 origin）
- 桌面版

---

### Task 1: 队列结果预览与失败重试

**Files:**
- Modify: `dandan-convert/src/pages/ConvertPage.vue`
- Modify: `dandan-convert/src/styles.css`
- Test: 浏览器手测（预览无单测强制）

**Step 1: 扩展队列项状态**

在 `QueueItem` 增加仅 UI 用字段（若需要）：保持现有 `resultUrl`；`done` 时根据 `kind` / 扩展名决定预览类型（`img` / `video` / `audio` / 无）。

**Step 2: 模板增加预览与重试**

- `done`：缩略图或 `<video controls>` / `<audio controls>`（高度限制，避免撑破面板）
- `error`：增加按钮「重试」，只对该 `item` 再跑一次 `convertOne`，不重跑整队
- 切换 `kind` / 移除时继续 `revokeObjectURL`

**Step 3: 样式**

`.queue__preview`：最大高度约 120px，圆角用 `var(--radius)`，不要全圆胶囊。

**Step 4: 手测**

- 图片转 JPG 后可见预览
- 故意失败（可选：临时抛错）后点重试恢复
- 切到视频页队列被清空

**Step 5: Commit**

```bash
git add src/pages/ConvertPage.vue src/styles.css
git commit -m "feat: preview results and retry failed converts"
```

---

### Task 2: GIF 识别与路由归属

**Files:**
- Modify: `dandan-convert/src/convert/kinds.ts`
- Modify: `dandan-convert/src/convert/kinds.test.ts`
- Modify: `dandan-convert/src/pages/ConvertPage.vue`（文案）

**决策（锁定）：** GIF **输入**归视频页（与「收成 MP4 / 压小」一致）；GIF **输出**作为视频页的一种结果格式（默认仍 MP4，增加「GIF」选项）。图片页继续接受静态图，不把 GIF 动画当静态压。

**Step 1: 写失败测试**

```ts
it('treats gif as video input', () => {
  expect(acceptsKind('video', new File(['x'], 'a.gif', { type: 'image/gif' }))).toBe(true)
  expect(acceptsKind('image', new File(['x'], 'a.gif', { type: 'image/gif' }))).toBe(false)
})
```

**Step 2: 跑测试确认失败**

Run: `npm test -- src/convert/kinds.test.ts`  
Expected: FAIL on gif/image expectation（当前 image 仍吃 gif）

**Step 3: 改 `acceptsKind` / `acceptAttr`**

- image：去掉 gif（或显式排除 `image/gif` 与 `.gif`）
- video：加入 `image/gif`、`.gif`
- 增加视频输出类型：`export type VideoFormat = 'mp4' | 'gif'`

**Step 4: 跑测试通过 + 更新视频页提示文案**

**Step 5: Commit**

```bash
git add src/convert/kinds.ts src/convert/kinds.test.ts src/pages/ConvertPage.vue
git commit -m "feat: route gif through the video convert path"
```

---

### Task 3: GIF → MP4 与 MP4 → GIF（ffmpeg）

**Files:**
- Modify: `dandan-convert/src/convert/media.ts`
- Create: `dandan-convert/src/convert/media.test.ts`（只测纯函数：滤镜字符串 / 参数表，不在 Node 起 wasm）
- Modify: `dandan-convert/src/pages/ConvertPage.vue`

**Step 1: 抽出可测的视频滤镜拼装**

例如 `buildVideoFilter(tier)`、`buildGifFilter(tier)`，对 `scale` / `fps` 做单元测试。

**Step 2: 实现 `convertToGif(file, tier, onRatio?)`**

建议参数（不暴露给用户）：
- 较小：`fps=8`，宽 `480`
- 标准：`fps=10`，宽 `640`
- 较高：`fps=12`，宽 `800`
- 调色板：`palettegen` + `paletteuse` 两趟或 `split` 滤镜一条龙  
失败文案：`转成 GIF 失败，试试更短的片段或较小档`

**Step 3: GIF→MP4**

现有 `convertToMp4` 已能吃多数输入；确认 `.gif` 扩展写入虚拟 FS 后能跑。若音频分支误伤，GIF 固定走 `-an`。

**Step 4: UI**

视频页增加输出格式：`MP4` | `GIF`（类似图片格式单选）。选 GIF 时隐藏「不要声音」。

**Step 5: 浏览器验收**

- 小 GIF → MP4 可下载可预览
- 短 MP4 → GIF 可下载；过大时「较小」档可出结果
- 网络面板无业务上传

**Step 6: Commit**

```bash
git add src/convert/media.ts src/convert/media.test.ts src/pages/ConvertPage.vue src/convert/kinds.ts
git commit -m "feat: convert between gif and mp4 in the browser"
```

---

### Task 4: PDF 依赖与类型入口

**Files:**
- Modify: `dandan-convert/package.json`（加 `pdfjs-dist`）
- Modify: `dandan-convert/src/convert/kinds.ts`
- Modify: `dandan-convert/src/router.ts`
- Modify: `dandan-convert/src/pages/ConvertPage.vue`
- Create: `dandan-convert/src/convert/pdf.ts`

**决策（锁定）：** 新增第四 kind：`pdf`，路由 `/convert/pdf`。  
- 输入 PDF → 输出每页图片（队列里一项 PDF 变成多条结果，或一条结果含「下载全部页」——锁定为：**每个 PDF 展开为多条 done 项**，文件名 `name-p01.jpg`）  
- 输入多图 → 输出一个 PDF（多选图片后合成一份）

**Step 1: 安装**

```bash
npm install pdfjs-dist
```

Vite 下 worker：使用 `pdfjs-dist/build/pdf.worker.min.mjs` + `GlobalWorkerOptions.workerSrc`（或打包 `?url`）。

**Step 2: kinds 扩展**

```ts
export type ConvertKind = 'image' | 'video' | 'audio' | 'pdf'
```

`acceptsKind('pdf', file)`：`application/pdf` / `.pdf` **或** 图片（用于合成）。  
注意：切到 pdf 时清空队列的行为保持不变。

**Step 3: 路由与顶栏切换增加「PDF」**

**Step 4: Commit**

```bash
git add package.json package-lock.json src/convert/kinds.ts src/router.ts src/pages/ConvertPage.vue
git commit -m "feat: add pdf convert kind and routing"
```

---

### Task 5: PDF → 图片

**Files:**
- Create/Modify: `dandan-convert/src/convert/pdf.ts`
- Modify: `dandan-convert/src/pages/ConvertPage.vue`
- Create: `dandan-convert/src/convert/pdf.test.ts`（测页文件名 `pageOutputName('a.pdf', 1, 12, 'jpg') => 'a-p01.jpg'`）

**Step 1: 写 `pageOutputName` 测试并实现**

**Step 2: `renderPdfToImages(file, format, tier)`**

- `getDocument` 读 `ArrayBuffer`
- 每页 `getViewport` 按 tier 限制最长边（较小 1280 / 标准 1920 / 较高 2560）
- canvas `toBlob` → `Blob[]`
- 页数上限：**50 页**；超出提示「一次最多 50 页」

**Step 3: ConvertPage 对 pdf + 输入是 PDF**

转换时把一条 queue 项展开为多条 `done`（或替换为多条）。进度可用 `当前页/总页`。

**Step 4: 手测 2～3 页 PDF → JPG**

**Step 5: Commit**

```bash
git add src/convert/pdf.ts src/convert/pdf.test.ts src/pages/ConvertPage.vue
git commit -m "feat: render pdf pages to images locally"
```

---

### Task 6: 多图 → PDF

**Files:**
- Modify: `dandan-convert/src/convert/pdf.ts`
- Modify: `dandan-convert/src/pages/ConvertPage.vue`

**Step 1: 实现 `imagesToPdf(files, tier)`**

优先用轻量方案：`pdf-lib` 嵌入 JPEG/PNG；若只想少依赖，可用简易 PDF 手写（不推荐）。  
**锁定依赖：** `pdf-lib`。

```bash
npm install pdf-lib
```

每张图一页，按图片像素与 tier 缩小后再嵌。

**Step 2: UI**

PDF 页：若队列全是图片 → 主按钮「合成 PDF」；若是 PDF → 「导出页面图片」。可用 `computed` 根据第一个文件类型切换模式；混排时提示「请只放 PDF 或只放图片」。

**Step 3: 手测**

两张 PNG → 一个 PDF 下载；预览可用浏览器打开 blob。

**Step 4: Commit**

```bash
git add package.json package-lock.json src/convert/pdf.ts src/pages/ConvertPage.vue
git commit -m "feat: merge images into a single pdf"
```

---

### Task 7: 回写设计说明与总验收

**Files:**
- Modify: `dandan-convert/docs/plans/2026-12-09-file-convert-design.md`（或新建 `2026-12-10-convert-next-design.md`）
- 建议新建，避免和 v1 验收打架：`docs/plans/2026-12-10-convert-next-design.md`

**内容要点：**
- 无介绍页，直达操作台
- 已有：SVG、视频压小、不要声音
- 本期：预览/重试、GIF↔MP4、PDF↔图
- 不做：zip、剪辑、上传、中心入口（待部署）

**验收清单：**
- [ ] 图片/视频/音频结果可预览；失败可单条重试
- [ ] GIF→MP4、短视频→GIF
- [ ] PDF→多页图；多图→一 PDF
- [ ] 全程无业务上传请求
- [ ] `npm run type-check` 与 `npm test` 通过

**Step: Commit docs**

```bash
git add docs/plans/2026-12-10-convert-next-design.md
git commit -m "docs: describe convert next-phase scope"
```

（若仓库仍 ignore `docs/`，把说明放进用户可见位置或调整 ignore——以当前 `dandan-convert/.gitignore` 为准；**不要**为了文档去改全局策略 unless 用户要求。）

---

## 建议实施顺序

1 → 2 → 3 → 4 → 5 → 6 → 7  

预览/重试先做，GIF 次之，PDF 最后（依赖与队列模型变化最大）。

## 风险

- **GIF 编码慢 / 体积大：** 必须靠分档限宽限帧；超时给出可读错误
- **pdf.js worker 与 COEP：** 与 ffmpeg 相同，需同源或 blob worker；跟现有 isolation headers 一起验
- **PDF 展开多结果：** 注意 revoke 与「移除」只删一页还是整份——锁定为每页独立可移除

---
