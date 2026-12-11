# 文件转换：下一期能力说明

日期：2026-12-10。在 v1（图片 / 视频 / 音频本地转换）之上已落地的范围。

## 目标

继续做浏览器本地工具。用户换格式、压小体积、处理 GIF 与 PDF，文件不上传。

## 入口与布局

- 站点路径：`/convert/`
- **无介绍页**：`/` 重定向到 `/image`，打开即操作台
- 顶栏：文件转换 · 蛋蛋中心
- 类型切换：图片 / 视频 / 音频 / PDF；换类型清空队列

## 已有能力

### 图片 `/convert/image`

- 输出：JPG、PNG、WebP、SVG
- 输入含 SVG；位图可描摹为 SVG
- 三档体积：较小 / 标准 / 较高

### 视频 `/convert/video`

- 输出：MP4 或 GIF
- 输入含常见视频与 GIF（GIF 不走图片页）
- 压小：分档限制宽度、帧率、画质；MP4 可选「不要声音」
- GIF→MP4 固定无音轨

### 音频 `/convert/audio`

- 输出 MP3，三档码率（界面不展示具体码率）

### PDF `/convert/pdf`

- PDF → 每页图片（JPG/PNG），队列展开为多条，文件名如 `name-p01.jpg`，最多 50 页
- 多图 → 一份 PDF，按钮文案「合成 PDF」；最多 50 张
- 不可 PDF 与图片混放

### 队列通用

- 完成后可预览（图 / 视频 / 音频）；PDF 结果以下载为主
- 失败可单条重试
- 显示转后大小，变小时显示「小了 N%」

## 技术要点

- Vue 3 + Vite，`base: /convert/`
- 图片：Canvas；SVG 描摹：`imagetracerjs`
- 视频 / 音频 / GIF：`ffmpeg.wasm`（开发期本地 core，生产 CDN；同源 worker）
- PDF：`pdfjs-dist` 渲染页；`pdf-lib` 合图

## 部署与挂载（已完成）

- Cloudflare Pages：`dandan-convert.pages.dev`（`base: /convert/`）
- 蛋蛋中心产品卡与 Worker 反代：`dandanhub.vip/convert/`
- 生产 UStat：`dandan-convert` 站点

## 不做（本期仍不做）

- 上传到服务器
- 自定义 ffmpeg 参数、剪辑、字幕、裁切
- 多结果打成 zip → **已拆到** `2026-12-11-convert-zip-design.md`
- 桌面版

## 验收

- [x] 图片 / 视频 / 音频结果可预览；失败可单条重试
- [x] GIF→MP4、短视频→GIF
- [x] PDF→多页图；多图→一 PDF
- [x] 转换过程无业务上传请求
- [x] `npm run type-check` 与 `npm test` 通过
- [x] 挂蛋蛋中心卡片与 `/convert/` 反代

## 相关文档

- v1 原稿：`2026-12-09-file-convert-design.md`（含已过时的介绍页描述，以本文为准）
- 实现计划：`2026-12-10-convert-next-features.md`
- 多结果 ZIP：`2026-12-11-convert-zip-design.md`
- HEIC/HEIF 输入：`2026-12-11-convert-heic-design.md`
- PDF 页范围：`2026-12-11-convert-pdf-range-design.md`
- 发票双拼 A4：`2026-12-11-convert-invoice-nup-design.md`
