# 文件转换：多结果 ZIP

日期：2026-12-11。在图 / 视 / 音 / PDF 工作台之上补打包下载。

## 目标

队列里多条转换结果可一键打成 zip，本地完成，文件不上传。单条下载保留。

## 入口与行为

- 路径仍为 `/convert/{image|video|audio|pdf}`
- 当队列中 **至少 2 条 `done`** 且未在转换中时，操作区显示「打包下载（N）」
- 点击后浏览器本地打包并下载 `convert-{kind}-{timestamp}.zip`
- 打包中按钮进入进行中状态；失败只提示文案，不改动队列

## 技术要点

- `fflate` 生成 zip
- 模块：`src/convert/zip.ts`（重名自动加 `-2`、`-3`…）
- 从已有 `resultUrl` 取 Blob，不重新转换

## 不做

- 上传服务器
- 自定义 ffmpeg、剪辑、字幕、裁切
- 桌面版
- 加密 zip / 分卷

## 验收

- [x] PDF→多页图后可一键 zip，解压文件名正确（实现 + zip 单测覆盖重名）
- [x] 图片 / 视频多条 `done` 可打包；仅 1 条完成时不显示按钮
- [x] 转换与打包无业务上传
- [x] `npm run type-check` 与 `npm test` 通过

## 相关文档

- 上一期能力：`2026-12-10-convert-next-design.md`（Hub 已挂载；zip 从「不做」拆到本期）
- 下一期 HEIC 输入：`2026-12-11-convert-heic-design.md`
