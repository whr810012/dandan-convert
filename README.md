# 文件转换（dandan-convert）

浏览器本地转换 / 压缩图片、视频、音频与 PDF（文件不上传）。

## 本地开发

```bash
npm install
npm run dev
```

开发地址带 base：`/convert/`。

## 部署（Cloudflare Pages）

Pages 单文件上限 25MiB，FFmpeg core wasm 不打进 dist；生产从 unpkg 拉 core，worker 走同域 `public/ffmpeg/lib`。

| 项 | 值 |
|----|-----|
| Build command | `npm run build` |
| Build output directory | `dist` |
| Node | `20`+ |

部署后：`https://<project>.pages.dev/convert/`  
Hub：`CONVERT_ORIGIN=https://<project>.pages.dev`（无末尾 `/`）

COOP/COEP 见 [`public/_headers`](public/_headers)；经 Hub 反代时 Worker 会再补一层。
