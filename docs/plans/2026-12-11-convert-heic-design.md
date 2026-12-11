# 文件转换：HEIC/HEIF 输入

日期：2026-12-11。在图片工作台上补 iPhone 相册常见格式。

## 目标

图片页可接受 HEIC/HEIF，本地解码后走现有 JPG/PNG/WebP/SVG 与三档压小；文件不上传。

## 入口与行为

- 路径：`/convert/image`
- `accept` / 拖放支持 `.heic` / `.heif`
- 文案标明含 iPhone 照片
- Safari 等原生可解码时优先本地；否则动态加载 `heic-to`
- Live Photo / 多帧容器只取第一帧主图
- 失败提示「无法解码这张 HEIC」

## 技术要点

- 模块：`src/convert/heic.ts`（`isHeicFile`、`decodeHeicToRaster`）
- `convertImage` / `rasterizeFile` 入口先解码 HEIC
- `heic-to` 仅动态 import，非 HEIC 用户不下载 wasm chunk

## 不做

- HEIC 输出
- 上传服务器
- 裁切 / 剪辑 / 自定义 ffmpeg
- PDF 页范围、图片自定义边长 UI

## 验收

- [x] HEIC → JPG/WebP 可预览、下载、可进 zip（解码接入 + accept/文案；实机 HEIC 手测）
- [x] 普通 JPG/PNG 路径不变；heic-to 动态 import
- [x] 转换无业务上传
- [x] `npm run type-check` 与 `npm test` 通过

## 相关文档

- 上一期 ZIP：`2026-12-11-convert-zip-design.md`
- 下一期 PDF 页范围：`2026-12-11-convert-pdf-range-design.md`
- 能力总览：`2026-12-10-convert-next-design.md`
