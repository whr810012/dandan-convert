# Design — 文件转换 (dandan-convert)

A locked design system for this app. Every page redesign reads this file before emitting code.

## Genre
modern-minimal

## Macrostructure family
- App pages: Workbench — floating pill nav, kind switch, soft instrument panel (drop + queue + actions)
- Marketing pages: n/a (`/` redirects into the workbench)

## Theme
Monochrome light (black / white / grey only — zero chroma)

- `--color-paper`   oklch(97% 0 0)
- `--color-paper-2` oklch(93% 0 0)
- `--color-ink`     oklch(16% 0 0)
- `--color-ink-2`   oklch(34% 0 0)
- `--color-muted`   oklch(48% 0 0)
- `--color-rule`    oklch(86% 0 0)
- `--color-panel`   oklch(99% 0 0)
- `--color-panel-2` oklch(95% 0 0)
- `--color-accent`  oklch(18% 0 0)
- `--color-accent-strong` oklch(10% 0 0)
- `--color-accent-soft` oklch(18% 0 0 / 0.07)
- `--color-accent-ink` oklch(98% 0 0)
- `--color-error`   oklch(32% 0 0)
- `--color-focus`   oklch(18% 0 0)
- `--color-motif`   oklch(16% 0 0 / 0.1)

## Typography
- Display + body: Geist Sans (single family), weight 400–650, roman only

## Icons
- Stroke UI icons on tabs, drop zone, legends, actions, queue status
- Background: tiled motif + large floating convert icons in charcoal at low opacity

## Spacing
8-pt scale: 8 / 16 / 24 / 40

## Radii
999px pills for CTA / switch / nav · 14px panels · 12px drop zone

## Motion
Soft fade+rise on enter. Hover: soft ink wash. Gate behind `prefers-reduced-motion`.

## CTA voice
Solid black pill on light ground. Secondary: outlined grey pill.

## Nav / footer
- Nav: N5 floating pill
- Footer: none

## Do not
- Chromatic accents (coral / cobalt / purple)
- Fake code chrome, ⌘K
- Invent metrics
- Flat solid-only background without motif
