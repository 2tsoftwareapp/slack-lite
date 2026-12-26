# SPEC — Slack Lite: "The Weight Check" (Real UI · Real Data · macOS Motion)

GOAL:    Show 100% real Slack Lite UI captures and real measured macOS ARM64 benchmark data in an authentic macOS Screen Studio / Apple Keynote motion style.
OUTPUT:  HyperFrames, 1920 x 1080, 30 fps
TIME:    32 s x 30 fps = 960 frames

LOOK:
  medium:  macOS Desktop + Screen Studio dynamic camera:
           - Subtle macOS menu bar (36px frosted bar) + clean studio desktop wallpaper (deep slate-indigo/teal organic tonal sweep for dark scenes, crisp macOS cool-silver desktop for Scene 1).
           - Every product screen is a REAL 2x Retina capture from `apps/desktop/dist` (`assets/screens/01-workspace.png` .. `04-monitor.png`) framed inside an authentic macOS window (18px radius, traffic lights, specular 1px border, deep multi-layer macOS drop shadow).
           - Authentic macOS black-fill / white-stroke pointer cursor with crisp click ripple rings.
           - Screen Studio smooth spring zoom-and-pan camera (`scale: 1.0 → 1.48–1.55`) following the cursor onto real UI controls.
  type:    Inter 900/700 (tight macOS SF-style tracking -0.03em) + JetBrains Mono 700 (tabular-nums). Readable captions ≥ 28px.
  accent:  Emerald green (#22c55e) for the real 34.5 MB telemetry & CTA.

SHOTS (32.0s = 960 frames):
  1. hook-weight     [0.0s–6.0s]   macOS light desktop + Activity Monitor window showing real measured Official Slack Desktop (1,400 MB · 7 Chromium processes) compressing via macOS spring into Slack Lite's real 34.5 MB · 0.3% CPU pill.
  2. reveal-lite     [6.0s–12.0s]  Real Slack Lite workspace (`01-workspace.png`) launches onto macOS desktop; Screen Studio camera zooms onto the real 35 MB pill & real #slack-lite messages; macOS cursor glides to and clicks `SlackLite_Benchmark_macOS_ARM64.xlsx`.
  3. proof-excel     [12.0s–17.5s] Real Slack Lite Excel Preview Modal (`03-excel.png`) opens; Screen Studio camera zooms smoothly onto the real exceljs styled benchmark table (`34.5 MB` vs `700 MB – 1,400+ MB`, `-97% RAM`) then pulls back to show Reload / Full Screen / Download & sheet tabs.
  4. proof-search    [17.5s–22.5s] Real Slack Lite Search View (`02-search.png`); camera zooms smoothly onto real `34.5 MB` yellow FTS5 highlights and the >90-day local SQLite archive hit (`Mon, Aug 24`).
  5. payoff-compose  [22.5s–27.5s] Real Slack Lite Resource Monitor (`04-monitor.png`); camera zooms smoothly onto the real `34.5 MB / 200 MB budget` meter & flat green live timeline chart, then reveals the full single-process Rust core & 14,820-message SQLite cache.
  6. endcard         [27.5s–32.0s] macOS Keynote end card with real `assets/icon.svg` squircle, macOS cursor click bounce, "Slack Lite" wordmark wipe, `github.com/2tsoftwareapp/slack-lite` + `$ bun run dev`.

BANNED:
  - fake/hand-drawn product UI mockups (100% real captures from apps/desktop/dist)
  - invented company data (only real Slack Lite repo metrics & benchmarks)
  - flat dark void, neon glows, particles, 3-card grids, CSS transform conflicts
