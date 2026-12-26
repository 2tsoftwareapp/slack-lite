const SCREENS = {
  workspace: {
    src: "assets/screens/01-workspace.png",
    title: "Slack Lite — #slack-lite Workspace",
    badge: "34.5 MB · 0.3% CPU",
    desc: "WYSIWYG rich-text composer with @/# /:/ / autocomplete, 1,870+ emojis, optimistic reactions, resizable sidebars, and live resource pill.",
  },
  excel: {
    src: "assets/screens/03-excel.png",
    title: "Slack Lite — Styled Excel Preview (exceljs)",
    badge: "Theme Colors · Borders · Tabs",
    desc: "Click any Excel, Word, PowerPoint, PDF, Markdown, or HTML file to inspect it in-app with full workbook styling, sheet tabs, Reload, and Full Screen.",
  },
  search: {
    src: "assets/screens/02-search.png",
    title: "Slack Lite — Offline >90-Day SQLite FTS5 Search",
    badge: "Official + Local Archive",
    desc: "Instant accent-insensitive local SQLite FTS5 search merged with live Slack search so messages past the 90-day cutoff stay searchable offline.",
  },
  monitor: {
    src: "assets/screens/04-monitor.png",
    title: "Slack Lite — Live Resource Monitor (⌘⇧M)",
    badge: "ri_phys_footprint · 1 Process",
    desc: "Built-in telemetry matching macOS Activity Monitor (34.5 MB physical footprint, 0.3% CPU, single Rust process, and SQLite cache optimizer).",
  },
};

const tabs = document.querySelectorAll(".screen-tab");
const img = document.getElementById("screen-img");
const title = document.getElementById("screen-title");
const badge = document.getElementById("screen-badge");
const desc = document.getElementById("screen-desc");

tabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    const key = tab.getAttribute("data-screen");
    const item = SCREENS[key];
    if (!item) return;
    tabs.forEach((t) => {
      t.classList.remove("active");
      t.setAttribute("aria-selected", "false");
    });
    tab.classList.add("active");
    tab.setAttribute("aria-selected", "true");
    img.src = item.src;
    title.textContent = item.title;
    badge.textContent = item.badge;
    desc.textContent = item.desc;
  });
});

const copyBtn = document.getElementById("copy-cmd");
const codeEl = document.getElementById("quickstart-code");
if (copyBtn && codeEl) {
  copyBtn.addEventListener("click", async () => {
    await navigator.clipboard.writeText(codeEl.textContent || "");
    copyBtn.textContent = "Copied!";
    setTimeout(() => {
      copyBtn.textContent = "Copy";
    }, 1500);
  });
}
