# Design — 文件转换 (dandan-convert)

A locked design system for this app. Every page redesign reads this file before emitting code.

## Genre
modern-minimal

## Macrostructure family
- App pages: Workbench — floating pill nav, kind switch, soft instrument panel (drop + queue + actions)
- Marketing pages: n/a (`/` redirects into the workbench)

## Theme
Monochrome dark (black / white / grey only — zero chroma)

- `--color-paper`   oklch(18% 0 0)
- `--color-paper-2` oklch(12% 0 0)
- `--color-ink`     oklch(98% 0 0)
- `--color-ink-2`   oklch(84% 0 0)
- `--color-muted`   oklch(62% 0 0)
- `--color-rule`    oklch(30% 0 0)
- `--color-panel`   oklch(20% 0 0)
- `--color-accent`  oklch(98% 0 0)
- `--color-accent-strong` oklch(92% 0 0)
- `--color-accent-soft` oklch(98% 0 0 / 0.1)
- `--color-accent-ink` oklch(10% 0 0)
- `--color-error`   oklch(88% 0 0)
- `--color-focus`   oklch(98% 0 0)
- `--color-motif`   oklch(98% 0 0 / 0.12)

## Typography
- Display + body: Geist Sans (single family), weight 400–650, roman only

## Icons
- Stroke UI icons on tabs, drop zone, legends, actions, queue status
- Background: tiled motif + large floating convert icons in white at low opacity

## Spacing
8-pt scale: 8 / 16 / 24 / 40

## Radii
999px pills for CTA / switch / nav · 14px panels · 12px drop zone

## Motion
Soft fade+rise on enter. Hover: white wash. Gate behind `prefers-reduced-motion`.

## CTA voice
Solid white pill on dark ground. Secondary: outlined grey pill.

## Nav / footer
- Nav: N5 floating pill
- Footer: none

## Do not
- Chromatic accents (coral / cobalt / purple)
- Fake code chrome, ⌘K
- Invent metrics
- Flat solid-only background without motif
