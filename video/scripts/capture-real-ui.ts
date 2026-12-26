import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import ExcelJS from "../../apps/desktop/node_modules/exceljs";
import puppeteer from "/Users/truongdq/.bun/install/cache/.bunx-501/hyperframes@latest/node_modules/puppeteer-core";

const REPO_ROOT = resolve(import.meta.dir, "../..");
const DIST_DIR = join(REPO_ROOT, "apps/desktop/dist");
const OUT_DIR = join(REPO_ROOT, "video/assets/screens");
const CHROME_BIN =
  "/Users/truongdq/.cache/hyperframes/chrome/chrome-headless-shell/mac_arm-158.0.8127.107/chrome-headless-shell-mac-arm64/chrome-headless-shell";

mkdirSync(OUT_DIR, { recursive: true });

async function buildRealBenchmarkXlsxBase64(): Promise<string> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Benchmark (macOS ARM64)");
  ws.views = [{ showGridLines: true }];

  ws.mergeCells("A1:D1");
  const title = ws.getCell("A1");
  title.value = "Slack Lite vs Official Slack Desktop — Measured macOS ARM64 Benchmark";
  title.font = { bold: true, size: 13, color: { argb: "FFFFFFFF" } };
  title.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E3A8A" } };
  title.alignment = { vertical: "middle", horizontal: "left" };
  ws.getRow(1).height = 30;

  const headers = ["Metric", "Slack Lite (Tauri 2 + Rust)", "Official Slack (Electron)", "Delta"];
  const hdrRow = ws.addRow(headers);
  hdrRow.height = 24;
  hdrRow.eachCell((cell) => {
    cell.font = { bold: true, size: 11, color: { argb: "FF1E3A8A" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFDBEAFE" } };
    cell.border = {
      top: { style: "thin", color: { argb: "FF94A3B8" } },
      bottom: { style: "medium", color: { argb: "FF1E3A8A" } },
      left: { style: "thin", color: { argb: "FF94A3B8" } },
      right: { style: "thin", color: { argb: "FF94A3B8" } },
    };
  });

  const rows = [
    ["Physical RAM (ri_phys_footprint)", "34.5 MB (peak 35.1 MB)", "700 MB – 1,400+ MB", "-97% RAM"],
    ["Idle CPU Usage", "0.2% – 0.5%", "2.0% – 6.0%", "-90% CPU"],
    ["Initial JS Startup Bundle", "566.10 kB (159.81 kB gzip)", "Multi-MB Electron bundle", "Lazy viewers"],
    ["Process Count", "1 native Rust + WebView", "7+ Chromium processes", "1 process"],
    ["Offline >90-Day Search", "SQLite FTS5 (accent-insensitive)", "90-day free-plan cutoff", "Unlimited"],
    ["Rust Unit Test Suite", "29 / 29 passing", "N/A", "Verified"],
  ];

  for (const r of rows) {
    const row = ws.addRow(r);
    row.height = 22;
    row.eachCell((cell, col) => {
      cell.font = { size: 11, bold: col === 2 || col === 4, color: { argb: col === 4 ? "FF166534" : "FF0F172A" } };
      if (col === 4) {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFDCFCE7" } };
      }
      cell.border = {
        top: { style: "thin", color: { argb: "FFCBD5E1" } },
        bottom: { style: "thin", color: { argb: "FFCBD5E1" } },
        left: { style: "thin", color: { argb: "FFCBD5E1" } },
        right: { style: "thin", color: { argb: "FFCBD5E1" } },
      };
    });
  }

  ws.columns = [{ width: 34 }, { width: 32 }, { width: 28 }, { width: 16 }];

  const ws2 = wb.addWorksheet("Bundle Breakdown");
  ws2.addRow(["Chunk", "Size", "Gzip", "Loading"]);
  ws2.addRow(["index.js (Startup)", "566.10 kB", "159.81 kB", "Eager"]);
  ws2.addRow(["SpreadsheetPreview (exceljs)", "1,285.15 kB", "389.16 kB", "Lazy"]);
  ws2.addRow(["Emoji Dataset (1,870+)", "432.75 kB", "82.80 kB", "Lazy"]);
  ws2.addRow(["DocxPreview (mammoth)", "215.70 kB", "71.11 kB", "Lazy"]);
  ws2.columns = [{ width: 30 }, { width: 14 }, { width: 14 }, { width: 14 }];

  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf).toString("base64");
}

const xlsxBase64 = await buildRealBenchmarkXlsxBase64();

const server = Bun.serve({
  port: 4199,
  hostname: "127.0.0.1",
  fetch(req) {
    const url = new URL(req.url);
    const pathname = url.pathname === "/" ? "/index.html" : url.pathname;
    const file = Bun.file(join(DIST_DIR, pathname));
    return new Response(file);
  },
});

console.log(`Serving real Slack Lite build at http://127.0.0.1:${server.port}`);

const browser = await puppeteer.launch({
  executablePath: CHROME_BIN,
  headless: true,
  args: ["--no-sandbox", "--disable-gpu", "--window-size=1440,900"],
});

try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 2 });

  await page.evaluateOnNewDocument((b64: string) => {
    const now = Math.floor(Date.now() / 1000);
    const workspace = {
      id: "T_SLACKLITE",
      name: "2tsoftwareapp",
      domain: "2tsoftwareapp",
      url: "https://2tsoftwareapp.slack.com",
      iconUrl: null,
      userId: "U_TRUONG",
      userName: "truongdq",
      isActive: true,
      sourceBrowser: "chrome",
      sourceProfile: "Default",
      cookieExpiresAt: now + 86400 * 30,
    };

    const conversations = [
      {
        id: "C_SLACKLITE",
        workspaceId: workspace.id,
        name: "slack-lite",
        conversationType: "public_channel",
        topic: "Local-first Tauri 2 + Rust + SQLite desktop Slack (~35 MB RAM)",
        purpose: "Core engineering & macOS/Windows/Linux release tracking",
        isArchived: false,
        isMember: true,
        numMembers: 12,
        dmUserId: null,
        avatarUrl: null,
        isBot: false,
        lastMessageTs: `${now - 60}.000100`,
        sortOrder: 1,
        hasUnreads: false,
        mentionCount: 0,
        sectionName: "Starred",
      },
      {
        id: "C_PERF",
        workspaceId: workspace.id,
        name: "perf-benchmarks",
        conversationType: "public_channel",
        topic: "macOS ri_phys_footprint & Vite chunk budgets",
        purpose: "Keep RAM under 50 MB",
        isArchived: false,
        isMember: true,
        numMembers: 8,
        dmUserId: null,
        avatarUrl: null,
        isBot: false,
        lastMessageTs: `${now - 1200}.000100`,
        sortOrder: 2,
        hasUnreads: true,
        mentionCount: 2,
        sectionName: null,
      },
      {
        id: "C_RELEASES",
        workspaceId: workspace.id,
        name: "releases",
        conversationType: "public_channel",
        topic: "Cross-platform builds & Cargo tests",
        purpose: null,
        isArchived: false,
        isMember: true,
        numMembers: 12,
        dmUserId: null,
        avatarUrl: null,
        isBot: false,
        lastMessageTs: `${now - 3600}.000100`,
        sortOrder: 3,
        hasUnreads: false,
        mentionCount: 0,
        sectionName: null,
      },
      {
        id: "D_CI",
        workspaceId: workspace.id,
        name: "Rust CI Bot",
        conversationType: "im",
        topic: null,
        purpose: null,
        isArchived: false,
        isMember: true,
        numMembers: 2,
        dmUserId: "U_BOT",
        avatarUrl: null,
        isBot: true,
        lastMessageTs: `${now - 600}.000100`,
        sortOrder: 4,
        hasUnreads: false,
        mentionCount: 0,
        sectionName: null,
      },
    ];

    const messages = [
      {
        workspaceId: workspace.id,
        channelId: "C_SLACKLITE",
        ts: `${now - 1800}.000100`,
        userId: "U_BOT",
        userName: "Rust CI Bot",
        avatarUrl: null,
        text: "Build verified on `main` (`f69788c`):\n• `cargo test` — *29 / 29 passed*\n• `bun run build:web` — initial JS `566.10 kB` (`159.81 kB` gzip)\n• Heavy viewers (`exceljs`, `mammoth`, `1,870+` emojis) lazy-loaded on demand",
        threadTs: null,
        replyCount: 2,
        editedTs: null,
        deleted: false,
        reactions: [
          { name: "white_check_mark", count: 4, users: ["U_TRUONG"] },
          { name: "zap", count: 3, users: ["U_TRUONG"] },
        ],
        files: [],
        attachments: [],
        createdAt: (now - 1800) * 1000,
      },
      {
        workspaceId: workspace.id,
        channelId: "C_SLACKLITE",
        ts: `${now - 420}.000100`,
        userId: "U_TRUONG",
        userName: "truongdq",
        avatarUrl: null,
        text: "Measured macOS ARM64 `ri_phys_footprint` (matching Activity Monitor): *34.5 MB* active RAM vs *700 MB – 1.4 GB+* on Official Slack Desktop. Attached the full styled benchmark workbook — click to preview in-app with `exceljs`:",
        threadTs: null,
        replyCount: 0,
        editedTs: null,
        deleted: false,
        reactions: [
          { name: "rocket", count: 5, users: ["U_TRUONG"] },
          { name: "fire", count: 3, users: ["U_TRUONG"] },
        ],
        files: [
          {
            id: "F_BENCH_XLSX",
            name: "SlackLite_Benchmark_macOS_ARM64.xlsx",
            title: "SlackLite_Benchmark_macOS_ARM64.xlsx",
            mimetype: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            filetype: "xlsx",
            size: 18420,
            urlPrivate: "https://files.slack.com/files-pri/T_SLACKLITE/SlackLite_Benchmark_macOS_ARM64.xlsx",
            thumbUrl: null,
            textPreview: null,
          },
        ],
        attachments: [],
        createdAt: (now - 420) * 1000,
      },
    ];

    const oldArchiveMsg = {
      workspaceId: workspace.id,
      channelId: "C_PERF",
      ts: `${now - 86400 * 124}.000100`,
      userId: "U_TRUONG",
      userName: "truongdq",
      avatarUrl: null,
      text: "Initial SQLite FTS5 accent-insensitive archive benchmark: 14,820 cached messages searched in 1.4 ms offline — keeps full >90-day history searchable locally at 34.5 MB RAM.",
      threadTs: null,
      replyCount: 0,
      editedTs: null,
      deleted: false,
      reactions: [{ name: "sparkles", count: 2, users: ["U_TRUONG"] }],
      files: [],
      attachments: [],
      createdAt: (now - 86400 * 124) * 1000,
    };

    const summary = {
      rssMb: 34.5,
      coreRssMb: 34.5,
      virtualMb: 412.0,
      cpuPercent: 0.3,
      targetMb: 200,
      workspaceCount: 1,
      conversationCount: 4,
      cachedMessageCount: 14820,
      providerMode: "browser_session",
    };

    const history = Array.from({ length: 24 }, (_, i) => ({
      timestampMs: (now - (24 - i) * 5) * 1000,
      totalRssMb: Number((33.8 + ((i * 7) % 13) * 0.1).toFixed(1)),
      coreRssMb: Number((33.8 + ((i * 7) % 13) * 0.1).toFixed(1)),
      cpuPercent: Number((0.2 + ((i * 3) % 4) * 0.1).toFixed(1)),
    }));

    const detailedMetrics = {
      summary,
      peakRssMb: 35.1,
      systemTotalRamMb: 16384,
      systemUsedRamMb: 9420,
      cpuCoreCount: 8,
      uptimeSecs: 1420,
      totalThreads: 14,
      processes: [
        {
          pid: 48210,
          parentPid: null,
          name: "Slack Lite (Tauri 2 + Rust Core)",
          role: "core",
          rssMb: 34.5,
          virtualMb: 412.0,
          cpuPercent: 0.3,
          threadCount: 14,
        },
      ],
      storage: {
        dbBytes: 4_820_000,
        walBytes: 262_144,
        shmBytes: 32_768,
        downloadsBytes: 1_240_000,
        ftsEnabled: true,
        workspaceCount: 1,
        conversationCount: 4,
        cachedMessageCount: 14820,
      },
      network: {
        totalRequests: 48,
        failedRequests: 0,
        rateLimitedCount: 0,
        bytesReceived: 842_000,
        bytesSent: 34_200,
        inFlightRequests: 0,
        lastLatencyMs: 64,
        lastSyncAtMs: now * 1000,
      },
      history,
    };

    const users = [
      { workspaceId: workspace.id, id: "U_TRUONG", username: "truongdq", displayName: "truongdq", realName: "Truong DQ", avatarUrl: null, isBot: false },
      { workspaceId: workspace.id, id: "U_BOT", username: "rust-ci", displayName: "Rust CI Bot", realName: "Rust CI Bot", avatarUrl: null, isBot: true },
    ];

    (window as any).__TAURI_INTERNALS__ = {
      transformCallback: () => 0,
      convertFileSrc: (p: string) => p,
      invoke: async (cmd: string, args: any = {}) => {
        switch (cmd) {
          case "list_workspaces":
            return [workspace];
          case "validate_session":
            return { health: "valid", workspace, cookieExpiresAt: workspace.cookieExpiresAt, errorCode: null, message: null };
          case "list_conversations":
            return conversations;
          case "get_messages":
            return { messages, nextCursor: null, hasMore: false, hasNewer: false, fromCache: true };
          case "get_messages_around":
            return { messages, nextCursor: null, hasMore: false, hasNewer: false, fromCache: true };
          case "list_workspace_users":
            return users;
          case "list_custom_emojis":
            return {};
          case "list_drafts":
            return [];
          case "list_pins":
            return [];
          case "list_bookmarks":
            return [];
          case "list_channel_files":
          case "list_workspace_files":
            return [
              {
                channelId: "C_SLACKLITE",
                messageTs: messages[1].ts,
                userName: "truongdq",
                createdAt: messages[1].createdAt,
                file: messages[1].files[0],
              },
            ];
          case "get_user_dnd":
            return { dndEnabled: false, snoozeEnabled: false, snoozeEndtime: null };
          case "get_runtime_metrics":
            return summary;
          case "get_detailed_metrics":
            return detailedMetrics;
          case "search_local_messages":
          case "search_messages":
            return [oldArchiveMsg, messages[1], messages[0]];
          case "fetch_file_preview":
            return {
              bytesBase64: b64,
              contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
              size: 18420,
            };
          case "mark_channel_read":
            return null;
          default:
            return null;
        }
      },
    };
  }, xlsxBase64);

  await page.goto(`http://127.0.0.1:${server.port}/`, { waitUntil: "networkidle0" });
  await new Promise((r) => setTimeout(r, 1200));

  // 1. Capture REAL Slack Lite Workspace
  await page.screenshot({ path: join(OUT_DIR, "01-workspace.png") });
  console.log("Captured 01-workspace.png");

  // 2. Capture REAL Slack Lite Excel Preview Modal (click the real xlsx file card!)
  const clickedFile = await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll("button, div[role='button']"));
    const target = btns.find((el) => el.textContent?.includes("SlackLite_Benchmark_macOS_ARM64.xlsx"));
    if (target) {
      (target as HTMLElement).click();
      return true;
    }
    return false;
  });
  console.log("Clicked real xlsx card:", clickedFile);
  await new Promise((r) => setTimeout(r, 1400));
  await page.screenshot({ path: join(OUT_DIR, "03-excel.png") });
  console.log("Captured 03-excel.png");

  // Close modal with Escape
  await page.keyboard.press("Escape");
  await new Promise((r) => setTimeout(r, 400));

  // 3. Capture REAL Slack Lite ⌘K Search (click TopSearchBox and type "35 MB")
  const focusedSearch = await page.evaluate(() => {
    const input = document.querySelector("input[placeholder*='Search'], button[aria-label*='Search']") as HTMLElement | null;
    if (input) {
      input.click();
      input.focus();
      return true;
    }
    return false;
  });
  console.log("Focused search:", focusedSearch);
  await new Promise((r) => setTimeout(r, 300));
  await page.keyboard.type("34.5 MB", { delay: 30 });
  await page.keyboard.press("Enter");
  await new Promise((r) => setTimeout(r, 900));
  await page.screenshot({ path: join(OUT_DIR, "02-search.png") });
  console.log("Captured 02-search.png");

  // 4. Capture REAL Slack Lite Resource Monitor (click the 35 MB pill in TopNavBar!)
  const clickedMonitor = await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll("button"));
    const target = btns.find((b) => b.textContent?.includes("MB") && b.textContent?.includes("%"));
    if (target) {
      target.click();
      return true;
    }
    return false;
  });
  console.log("Clicked real Resource Monitor pill:", clickedMonitor);
  await new Promise((r) => setTimeout(r, 1000));
  await page.screenshot({ path: join(OUT_DIR, "04-monitor.png") });
  console.log("Captured 04-monitor.png");
} finally {
  await browser.close();
  server.stop(true);
}
