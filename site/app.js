(() => {
  // 1. Auto-highlight matching OS installer row
  const ua = navigator.userAgent.toLowerCase();
  let detectedOs = "macos-arm64";
  let primaryLabel = "Download for macOS";

  if (ua.includes("win")) {
    detectedOs = "windows";
    primaryLabel = "Download for Windows";
  } else if (ua.includes("linux") && !ua.includes("android")) {
    detectedOs = "linux";
    primaryLabel = "Download for Linux";
  }

  const primaryBtn = document.getElementById("primary-download-btn");
  if (primaryBtn) primaryBtn.textContent = primaryLabel;

  const recommendedRow = document.querySelector(`.download-row[data-os="${detectedOs}"]`);
  if (recommendedRow) {
    recommendedRow.classList.add("is-recommended");
    const badge = recommendedRow.querySelector(".dl-badge");
    if (badge) badge.textContent = "Recommended";
  }

  // 2. Interactive screenshot switcher
  const screenImg = document.getElementById("screen-image");
  const screenCaption = document.getElementById("screen-caption");
  const screenTabs = document.querySelectorAll(".screen-tab");

  screenTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      screenTabs.forEach((t) => {
        t.classList.remove("is-active");
        t.setAttribute("aria-selected", "false");
      });
      tab.classList.add("is-active");
      tab.setAttribute("aria-selected", "true");
      if (screenImg && tab.dataset.screen) screenImg.src = tab.dataset.screen;
      if (screenCaption && tab.dataset.caption) screenCaption.textContent = tab.dataset.caption;
    });
  });

  // 3. Capability explorer tabs
  const featureTabs = document.querySelectorAll(".feature-tab");
  const featurePanels = document.querySelectorAll(".feature-panel");

  featureTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const target = tab.dataset.feature;
      featureTabs.forEach((t) => {
        t.classList.remove("is-active");
        t.setAttribute("aria-selected", "false");
      });
      featurePanels.forEach((p) => {
        p.classList.toggle("is-active", p.dataset.panel === target);
      });
      tab.classList.add("is-active");
      tab.setAttribute("aria-selected", "true");
    });
  });

  // 4. Copy quick-start commands
  const copyBtn = document.getElementById("copy-qs");
  const qsCode = document.getElementById("qs-code");
  if (copyBtn && qsCode) {
    copyBtn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(qsCode.textContent || "");
        copyBtn.textContent = "Copied!";
        setTimeout(() => {
          copyBtn.textContent = "Copy";
        }, 1600);
      } catch {
        copyBtn.textContent = "Select & copy";
      }
    });
  }
})();
