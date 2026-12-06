(function () {
  "use strict";

  const DATA = window.PROFILE_DATA;
  const params = new URLSearchParams(window.location.search);

  const state = {
    lang: params.get("lang") === "en" ? "en" : "zh",
    theme: localStorage.getItem("xq_card_theme") || "dark",
    fullMode: params.get("mode") === "full",
    activeDimKey: "execution",
    certFilter: "all"
  };

  const els = {
    html: document.documentElement,
    langToggle: document.getElementById("langToggle"),
    langLabel: document.getElementById("langLabel"),
    themeToggle: document.getElementById("themeToggle"),
    themeIcon: document.getElementById("themeIcon"),
    privacyToggle: document.getElementById("privacyToggle"),
    privacyDot: document.getElementById("privacyDot"),
    privacyLabel: document.getElementById("privacyLabel"),
    extraContactBar: document.getElementById("extraContactBar"),
    footerModeTag: document.getElementById("footerModeTag"),
    radarChartMount: document.getElementById("radarChartMount"),
    inspectorScore: document.getElementById("inspectorScore"),
    inspectorName: document.getElementById("inspectorName"),
    inspectorDesc: document.getElementById("inspectorDesc"),
    dimensionPills: document.getElementById("dimensionPills"),
    projectsGrid: document.getElementById("projectsGrid"),
    skillsGrid: document.getElementById("skillsGrid"),
    certsList: document.getElementById("certsList"),
    timelineGrid: document.getElementById("timelineGrid"),
    copyEmailBtn: document.getElementById("copyEmailBtn"),
    downloadVcfBtn: document.getElementById("downloadVcfBtn"),
    openShareBtn: document.getElementById("openShareBtn"),
    footerShareBtn: document.getElementById("footerShareBtn"),
    printCardBtn: document.getElementById("printCardBtn"),
    shareModal: document.getElementById("shareModal"),
    closeShareModal: document.getElementById("closeShareModal"),
    qrCanvas: document.getElementById("qrCanvas"),
    shareUrlInput: document.getElementById("shareUrlInput"),
    localFileHint: document.getElementById("localFileHint"),
    modalFullModeCheck: document.getElementById("modalFullModeCheck"),
    copyUrlBtn: document.getElementById("copyUrlBtn"),
    nativeShareBtn: document.getElementById("nativeShareBtn"),
    downloadQrBtn: document.getElementById("downloadQrBtn"),
    openNatalBtn: document.getElementById("openNatalBtn"),
    natalModal: document.getElementById("natalModal"),
    closeNatalModal: document.getElementById("closeNatalModal"),
    toast: document.getElementById("toast")
  };

  let toastTimer = null;
  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove("show"), 2400);
  }

  function t(key) {
    return (DATA.i18n[state.lang] && DATA.i18n[state.lang][key]) || key;
  }

  function applyTheme() {
    els.html.setAttribute("data-theme", state.theme);
    els.themeIcon.textContent = state.theme === "dark" ? "☀" : "☾";
    localStorage.setItem("xq_card_theme", state.theme);
  }

  function applyPrivacyMode() {
    els.extraContactBar.hidden = !state.fullMode;
    els.privacyDot.classList.toggle("full", state.fullMode);
    els.privacyLabel.textContent = state.fullMode ? t("fullMode") : t("publicMode");
    els.footerModeTag.textContent = state.fullMode ? t("footerFullNote") : t("footerPublicNote");
    els.modalFullModeCheck.checked = state.fullMode;
  }

  function applyI18n() {
    els.html.lang = state.lang === "zh" ? "zh-Hant" : "en";
    els.langLabel.textContent = state.lang === "zh" ? "EN" : "繁中";

    document.querySelectorAll("[data-i18n]").forEach((node) => {
      const key = node.getAttribute("data-i18n");
      if (DATA.i18n[state.lang][key]) {
        node.textContent = DATA.i18n[state.lang][key];
      }
    });

    applyPrivacyMode();
    renderRadar();
    renderInspector();
    renderProjects();
    renderSkills();
    renderCerts();
    renderTimeline();
  }

  function renderRadar() {
    const dims = DATA.radarDimensions;
    const size = 340;
    const cx = size / 2;
    const cy = size / 2;
    const maxR = 104;
    const levels = [25, 50, 75, 100];

    function polar(index, radius) {
      const angle = (-Math.PI / 2) + (index * 2 * Math.PI) / dims.length;
      return {
        x: cx + radius * Math.cos(angle),
        y: cy + radius * Math.sin(angle),
        angle
      };
    }

    let gridSvg = "";
    levels.forEach((lv) => {
      const r = (lv / 100) * maxR;
      const pts = dims.map((_, i) => {
        const p = polar(i, r);
        return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
      }).join(" ");
      gridSvg += `<polygon points="${pts}" fill="none" stroke="rgba(230,198,122,0.18)" stroke-width="1"/>`;
    });

    let axisSvg = "";
    dims.forEach((_, i) => {
      const p = polar(i, maxR);
      axisSvg += `<line x1="${cx}" y1="${cy}" x2="${p.x.toFixed(1)}" y2="${p.y.toFixed(1)}" stroke="rgba(230,198,122,0.2)" stroke-width="1"/>`;
    });

    const valuePts = dims.map((d, i) => {
      const p = polar(i, (d.score / 100) * maxR);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    }).join(" ");

    let nodesSvg = "";
    let labelsSvg = "";
    dims.forEach((d, i) => {
      const vp = polar(i, (d.score / 100) * maxR);
      const lp = polar(i, maxR + 30);
      const isActive = d.key === state.activeDimKey;
      const labelText = state.lang === "zh" ? d.nameZh : d.nameEn;

      let anchor = "middle";
      if (Math.cos(lp.angle) > 0.25) anchor = "start";
      else if (Math.cos(lp.angle) < -0.25) anchor = "end";

      nodesSvg += `
        <circle
          cx="${vp.x.toFixed(1)}"
          cy="${vp.y.toFixed(1)}"
          r="${isActive ? 7 : 5}"
          fill="${isActive ? "#f2d78e" : "#e6c67a"}"
          stroke="#141022"
          stroke-width="2"
          class="radar-node"
          data-dim="${d.key}"
          style="cursor:pointer"
        />`;

      labelsSvg += `
        <g class="radar-label-group" data-dim="${d.key}" style="cursor:pointer">
          <text
            x="${lp.x.toFixed(1)}"
            y="${(lp.y - 4).toFixed(1)}"
            text-anchor="${anchor}"
            fill="${isActive ? "var(--gold-strong)" : "var(--text)"}"
            font-size="12.5"
            font-weight="${isActive ? "700" : "500"}"
          >${labelText}</text>
          <text
            x="${lp.x.toFixed(1)}"
            y="${(lp.y + 13).toFixed(1)}"
            text-anchor="${anchor}"
            fill="var(--gold)"
            font-size="12"
            font-family="JetBrains Mono, monospace"
            font-weight="600"
          >${d.score}</text>
        </g>`;
    });

    els.radarChartMount.innerHTML = `
      <svg viewBox="0 0 ${size} ${size}" role="img" aria-label="INNORA AI 命盤六維雷達圖">
        <defs>
          <linearGradient id="radarFill" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#e6c67a" stop-opacity="0.72"/>
            <stop offset="100%" stop-color="#b88b37" stop-opacity="0.52"/>
          </linearGradient>
        </defs>
        ${gridSvg}
        ${axisSvg}
        <polygon points="${valuePts}" fill="url(#radarFill)" stroke="#e6c67a" stroke-width="2" stroke-linejoin="round"/>
        ${nodesSvg}
        ${labelsSvg}
      </svg>`;

    els.radarChartMount.querySelectorAll("[data-dim]").forEach((node) => {
      const select = () => {
        state.activeDimKey = node.getAttribute("data-dim");
        renderRadar();
        renderInspector();
      };
      node.addEventListener("click", select);
      node.addEventListener("mouseenter", select);
    });
  }

  function renderInspector() {
    const dims = DATA.radarDimensions;
    const current = dims.find((d) => d.key === state.activeDimKey) || dims[0];
    els.inspectorScore.textContent = `${current.score} / 100`;
    els.inspectorName.textContent = state.lang === "zh" ? current.nameZh : current.nameEn;
    els.inspectorDesc.textContent = state.lang === "zh" ? current.descZh : current.descEn;

    els.dimensionPills.innerHTML = dims
      .map((d) => {
        const active = d.key === current.key ? "active" : "";
        const label = state.lang === "zh" ? d.nameZh : d.nameEn;
        return `<button type="button" class="dim-pill ${active}" data-dim-pill="${d.key}">${label} <strong>${d.score}</strong></button>`;
      })
      .join("");

    els.dimensionPills.querySelectorAll("[data-dim-pill]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeDimKey = btn.getAttribute("data-dim-pill");
        renderRadar();
        renderInspector();
      });
    });
  }

  function renderProjects() {
    const zh = state.lang === "zh";
    els.projectsGrid.innerHTML = DATA.projects
      .map((p) => {
        const metrics = (zh ? p.metricsZh : p.metricsEn)
          .map((m) => `<span class="metric-badge">${m}</span>`)
          .join("");
        const bullets = (zh ? p.bulletsZh : p.bulletsEn)
          .map((b) => `<li>${b}</li>`)
          .join("");
        const tags = p.tags.map((tg) => `<span class="tech-tag">${tg}</span>`).join("");

        return `
          <article class="card project-card">
            <div>
              <div class="project-top-row">
                <span class="project-index">PROJECT ${p.index}</span>
                <span class="project-period">${p.period}</span>
              </div>
              <h3 class="project-title">${zh ? p.titleZh : p.titleEn}</h3>
              <p class="project-summary">${zh ? p.summaryZh : p.summaryEn}</p>
              <div class="project-metrics">${metrics}</div>
              <ul class="project-bullets">${bullets}</ul>
            </div>
            <div class="project-footer">
              <div class="tag-list">${tags}</div>
              <div class="project-links">
                <a href="${p.linkUrl}" target="_blank" rel="noopener noreferrer" class="project-link">
                  <span>${zh ? p.linkLabelZh : p.linkLabelEn}</span>
                  <span aria-hidden="true">↗</span>
                </a>
                ${p.secondaryUrl ? `
                  <a href="${p.secondaryUrl}" download="${p.downloadName || ""}" class="project-link secondary-link">
                    <span>${zh ? p.secondaryLabelZh : p.secondaryLabelEn}</span>
                    <span aria-hidden="true">↓</span>
                  </a>` : ""}
              </div>
            </div>
          </article>`;
      })
      .join("");
  }

  function renderSkills() {
    const zh = state.lang === "zh";
    els.skillsGrid.innerHTML = DATA.skills
      .map((s) => {
        const tags = s.tags.map((tg) => `<span class="tech-tag">${tg}</span>`).join("");
        return `
          <div class="card skill-card">
            <h3>${zh ? s.titleZh : s.titleEn}</h3>
            <p>${zh ? s.descZh : s.descEn}</p>
            <div class="tag-list">${tags}</div>
          </div>`;
      })
      .join("");
  }

  function renderCerts() {
    const zh = state.lang === "zh";
    const items = DATA.certifications.filter(
      (c) => state.certFilter === "all" || c.category === state.certFilter
    );

    els.certsList.innerHTML = items
      .map(
        (c) => `
          <div class="cert-item">
            <div>
              <div class="cert-name">${zh ? c.nameZh : c.nameEn}</div>
              <div class="cert-issuer">${zh ? c.issuerZh : c.issuerEn}</div>
            </div>
            <span class="cert-badge ${c.isHonor ? "honor" : ""}">${c.badge}</span>
          </div>`
      )
      .join("");
  }

  function renderTimeline() {
    const zh = state.lang === "zh";
    els.timelineGrid.innerHTML = DATA.timeline
      .map(
        (item) => `
          <div class="card timeline-card">
            <span class="timeline-step">${item.step}</span>
            <h3>${zh ? item.titleZh : item.titleEn}</h3>
            <p>${zh ? item.descZh : item.descEn}</p>
          </div>`
      )
      .join("");
  }

  function getShareUrl() {
    const isFile = window.location.protocol === "file:";
    const baseUrl = isFile
      ? DATA.contact.github
      : `${window.location.origin}${window.location.pathname}`;
    const q = new URLSearchParams();
    if (els.modalFullModeCheck.checked) q.set("mode", "full");
    if (state.lang === "en") q.set("lang", "en");
    const qs = q.toString();
    return qs ? `${baseUrl}?${qs}` : baseUrl;
  }

  function updateShareModal() {
    const isFile = window.location.protocol === "file:";
    els.localFileHint.hidden = !isFile;
    const shareUrl = getShareUrl();
    els.shareUrlInput.value = shareUrl;
    if (window.QRCodeRenderer) {
      window.QRCodeRenderer.drawToCanvas(els.qrCanvas, shareUrl, {
        fg: "#161124",
        bg: "#ffffff",
        quiet: 3
      });
    }
  }

  async function copyText(text, successMsg) {
    try {
      await navigator.clipboard.writeText(text);
      showToast(successMsg);
    } catch {
      const tmp = document.createElement("textarea");
      tmp.value = text;
      document.body.appendChild(tmp);
      tmp.select();
      document.execCommand("copy");
      document.body.removeChild(tmp);
      showToast(successMsg);
    }
  }

  function downloadVCard() {
    const c = DATA.contact;
    const lines = [
      "BEGIN:VCARD",
      "VERSION:3.0",
      `N:${c.nameZh};;;;`,
      `FN:${c.nameZh} (${c.nameEn})`,
      "ORG:致理科技大學 商務科技管理系",
      "TITLE:造物靈匠 · 互動體驗與軟體開發",
      `EMAIL;TYPE=INTERNET:${c.email}`
    ];

    if (state.fullMode) {
      lines.push(`TEL;TYPE=CELL:${c.phone}`);
      lines.push(`EMAIL;TYPE=SCHOOL:${c.campusEmail}`);
    }

    lines.push(`URL:${c.github}`);
    lines.push(`NOTE:INNORA AI命盤：造物靈匠（處女座）｜作品展示：${c.projectDemo}`);
    lines.push("END:VCARD");

    const blob = new Blob([lines.join("\r\n")], { type: "text/vcard;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "吳祥麒_XiangQi_Wu.vcf";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(t("toastVcfDownloaded"));
  }

  function openModal(modal) {
    modal.hidden = false;
    document.body.style.overflow = "hidden";
  }

  function closeModal(modal) {
    modal.hidden = true;
    if (els.shareModal.hidden && els.natalModal.hidden) {
      document.body.style.overflow = "";
    }
  }

  function bindEvents() {
    els.themeToggle.addEventListener("click", () => {
      state.theme = state.theme === "dark" ? "light" : "dark";
      applyTheme();
    });

    els.langToggle.addEventListener("click", () => {
      state.lang = state.lang === "zh" ? "en" : "zh";
      applyI18n();
      if (!els.shareModal.hidden) updateShareModal();
    });

    els.privacyToggle.addEventListener("click", () => {
      state.fullMode = !state.fullMode;
      applyPrivacyMode();
      showToast(state.fullMode ? t("toastFullMode") : t("toastPublicMode"));
    });

    els.copyEmailBtn.addEventListener("click", () => {
      copyText(DATA.contact.email, t("toastEmailCopied"));
    });

    els.downloadVcfBtn.addEventListener("click", downloadVCard);

    const openShare = () => {
      els.modalFullModeCheck.checked = state.fullMode;
      updateShareModal();
      openModal(els.shareModal);
    };
    els.openShareBtn.addEventListener("click", openShare);
    els.footerShareBtn.addEventListener("click", openShare);
    els.closeShareModal.addEventListener("click", () => closeModal(els.shareModal));
    els.shareModal.addEventListener("click", (e) => {
      if (e.target === els.shareModal) closeModal(els.shareModal);
    });

    els.modalFullModeCheck.addEventListener("change", updateShareModal);
    els.copyUrlBtn.addEventListener("click", () => {
      copyText(els.shareUrlInput.value, t("toastUrlCopied"));
    });

    els.nativeShareBtn.addEventListener("click", async () => {
      const shareUrl = els.shareUrlInput.value;
      if (navigator.share) {
        try {
          await navigator.share({
            title: "吳祥麒 Xiang-Qi Wu｜造物靈匠數位名片",
            text: "AI 互動企劃 × Unity / C# × Web 系統開發 — 歡迎查看我的個人名片與實作專案！",
            url: shareUrl
          });
          return;
        } catch {
          // User cancelled or unsupported context -> fallback to copy
        }
      }
      copyText(shareUrl, t("toastUrlCopied"));
    });

    els.downloadQrBtn.addEventListener("click", () => {
      const url = els.qrCanvas.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = url;
      a.download = "吳祥麒_名片QRCode.png";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      showToast(t("toastQrDownloaded"));
    });

    els.openNatalBtn.addEventListener("click", () => openModal(els.natalModal));
    els.closeNatalModal.addEventListener("click", () => closeModal(els.natalModal));
    els.natalModal.addEventListener("click", (e) => {
      if (e.target === els.natalModal) closeModal(els.natalModal);
    });

    els.printCardBtn.addEventListener("click", () => window.print());

    document.querySelectorAll(".filter-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        document.querySelectorAll(".filter-chip").forEach((c) => c.classList.remove("active"));
        chip.classList.add("active");
        state.certFilter = chip.getAttribute("data-filter");
        renderCerts();
      });
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeModal(els.shareModal);
        closeModal(els.natalModal);
      }
    });
  }

  applyTheme();
  applyI18n();
  bindEvents();
})();
