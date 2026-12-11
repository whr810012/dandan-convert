# 文件转换：PDF 页范围

日期：2026-12-11。PDF→图片支持起止页，单次仍最多 50 页。

## 目标

长 PDF 可先选页范围再导出图片；文件名保留原页码；本地处理、不上传。

## 入口与行为

- 路径：`/convert/pdf`，仅「PDF→图片」模式显示起止页
- 加入 PDF 后探测总页数（如「共 128 页」）
- 默认范围：`1 … min(总页, 50)`；总页 > 50 时提示先选范围
- 输出名：第 12–14 页 → `a-p12.jpg` … `a-p14.jpg`
- 非法范围禁用主按钮并给简短错误

## 技术要点

- `getPdfPageCount` / `resolvePdfPageRange` / `renderPdfToImages({ fromPage, toPage })`
- 单次 `to - from + 1 ≤ 50`

## 不做

- 提高 50 页硬顶、按书签导出、缩略图预览、上传、视频剪辑

## 验收

- [x] 长 PDF 选范围可导出，文件名含原页码，可 zip
- [x] 总页 > 50 时有选范围引导
- [x] `npm run type-check` 与 `npm test` 通过

## 相关文档

- 能力总览：`2026-12-10-convert-next-design.md`
- HEIC：`2026-12-11-convert-heic-design.md`
- ZIP：`2026-12-11-convert-zip-design.md`
- 发票双拼 A4：`2026-12-11-convert-invoice-nup-design.md`
