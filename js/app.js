/**
 * 村瀨紙芸 V1.0 — Interactive 3D Assembly Manual Controller
 * - GSAP ScrollTrigger exact chapter mapping (10 steps: 0..9 incl. break!)
 * - Mini A4 cutout sheet location thumbnails + synchronized 2D SVG folding maps
 * - Auto-centering numbered step rail, draggable seekbar, & live phase badge
 */
(function () {
  "use strict";

  const DATA = window.PAPERCRAFT_DATA;
  if (!DATA) {
    console.error("Missing window.PAPERCRAFT_DATA");
    return;
  }

  const byLetter = {};
  for (const isl of DATA.islands) byLetter[isl.letter] = isl;

  function svgEl(tag, attrs = {}) {
    const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
    return el;
  }

  /** Mini A4 pattern sheet thumbnail highlighting where to cut out this part */
  function buildSheetThumbSVG(letters) {
    const svg = svgEl("svg", {
      viewBox: "0 0 210 297",
      role: "img",
      "aria-label": `A4展開図上の Part ${letters.join("・")} の切り取り位置`,
    });
    if (DATA.sheetDataUrl) {
      svg.appendChild(svgEl("image", {
        href: DATA.sheetDataUrl,
        x: 0, y: 0, width: 210, height: 297,
        opacity: 0.42,
      }));
    } else {
      svg.appendChild(svgEl("rect", { x: 0, y: 0, width: 210, height: 297, fill: "#F5F5F7" }));
    }

    for (const l of letters) {
      const isl = byLetter[l];
      if (!isl || !isl.sheetOutline) continue;
      const pts = isl.sheetOutline.map(([u, v]) => `${(u * 210).toFixed(1)},${(v * 297).toFixed(1)}`).join(" ");
      svg.appendChild(svgEl("polygon", {
        points: pts,
        fill: isl.color,
        "fill-opacity": 0.34,
        stroke: isl.color,
        "stroke-width": 4.2,
        "stroke-linejoin": "round",
      }));
    }
    return svg;
  }

  /** Crisp 2D SVG folding map for one part */
  function buildPartSVG(isl, showFolds, highlightAttachNums = new Set()) {
    const g = isl.svg;
    const svg = svgEl("svg", {
      viewBox: `0 0 ${g.w} ${g.h}`,
      role: "img",
      "aria-label": `Part ${isl.letter}（${isl.name}）の折り線と接着辺`,
    });

    for (const tab of g.tabs) {
      svg.appendChild(svgEl("polygon", {
        points: tab.pts.map((p) => p.join(",")).join(" "),
        fill: "#F2F2F4",
        stroke: "#48484E",
        "stroke-width": 0.62,
      }));
      svg.appendChild(svgEl("line", {
        x1: tab.h0[0], y1: tab.h0[1], x2: tab.h1[0], y2: tab.h1[1],
        stroke: "#8E8E93", "stroke-width": 0.52, "stroke-dasharray": "1.8 1.2",
      }));
      const txt = svgEl("text", {
        x: tab.c[0], y: tab.c[1],
        "font-size": 3.4, "font-weight": 700, fill: "#141416",
        "text-anchor": "middle", "dominant-baseline": "central",
        transform: `rotate(${tab.ang} ${tab.c[0]} ${tab.c[1]})`,
      });
      txt.textContent = String(tab.num);
      svg.appendChild(txt);
    }

    for (const tri of g.faces) {
      svg.appendChild(svgEl("polygon", {
        points: tri.map((p) => p.join(",")).join(" "),
        fill: isl.color, "fill-opacity": 0.13,
        stroke: "#D1D5DB", "stroke-width": 0.35,
      }));
    }

    if (showFolds) {
      for (const fd of g.folds) {
        const isMtn = fd.kind === "mountain";
        svg.appendChild(svgEl("line", {
          x1: fd.p0[0], y1: fd.p0[1], x2: fd.p1[0], y2: fd.p1[1],
          stroke: isMtn ? "#0070F3" : "#E11D48",
          "stroke-width": 1.3,
          "stroke-dasharray": isMtn ? "3.2 1.8" : "3.6 1.2 0.8 1.2",
          "stroke-linecap": "round",
        }));
      }
    }

    for (const tk of g.ticks) {
      svg.appendChild(svgEl("line", {
        x1: tk.p0[0], y1: tk.p0[1], x2: tk.p1[0], y2: tk.p1[1],
        stroke: tk.kind === "mountain" ? "#0070F3" : "#E11D48",
        "stroke-width": 1.15, "stroke-linecap": "round",
      }));
    }

    for (const ce of g.cuts) {
      const isAttach = highlightAttachNums.has(ce.num);
      if (!ce.hasTab || isAttach) {
        svg.appendChild(svgEl("line", {
          x1: ce.p0[0], y1: ce.p0[1], x2: ce.p1[0], y2: ce.p1[1],
          stroke: isAttach ? "#F97316" : "#141416",
          "stroke-width": isAttach ? 1.75 : 0.82,
          "stroke-linecap": "round",
        }));
      }
    }

    for (const lb of g.labels) {
      const isAttach = highlightAttachNums.has(lb.num);
      const txt = svgEl("text", {
        x: lb.pos[0], y: lb.pos[1],
        "font-size": isAttach ? 3.8 : 3.2,
        "font-weight": 700,
        fill: isAttach ? "#C2410C" : "#48484E",
        "text-anchor": "middle", "dominant-baseline": "central",
        stroke: "#FFFFFF", "stroke-width": 0.9, "paint-order": "stroke",
      });
      txt.textContent = String(lb.num);
      svg.appendChild(txt);
    }
    return svg;
  }

  function renderAllSvgMaps(showFolds) {
    for (const box of document.querySelectorAll("[data-svg-part]")) {
      const isl = byLetter[box.getAttribute("data-svg-part")];
      if (!isl) continue;
      const next = buildPartSVG(isl, showFolds, new Set(isl.attachNums));
      const existing = box.querySelector("svg");
      if (existing) box.replaceChild(next, existing);
      else box.insertBefore(next, box.firstChild);
    }
  }

  function renderAllSheetThumbs() {
    for (const box of document.querySelectorAll("[data-sheet-thumb]")) {
      const letters = box.getAttribute("data-sheet-thumb").split(",").map((s) => s.trim());
      box.insertBefore(buildSheetThumbSVG(letters), box.firstChild);
    }
  }

  /** Reveal top navigation bar once scrolled past the Hero section */
  function setupNavVisibility() {
    const siteNavEl = document.querySelector(".site-nav");
    const heroEl = document.querySelector(".hero");
    const update = () => {
      if (!siteNavEl) return;
      const threshold = heroEl ? Math.max(120, heroEl.offsetHeight * 0.55) : 180;
      siteNavEl.classList.toggle("is-visible", window.scrollY > threshold);
    };
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    update();
  }

  /** Clickable 「用意するもの」 card -> full 6-panel parody comic modal */
  function setupComicModal() {
    const trigger = document.getElementById("open-comic-modal");
    const modal = document.getElementById("comic-lightbox");
    const closeBtn = document.getElementById("comic-lightbox-close");
    if (!trigger || !modal) return;

    const open = () => {
      modal.hidden = false;
      document.body.style.overflow = "hidden";
      if (closeBtn) closeBtn.focus();
    };
    const close = () => {
      if (modal.hidden) return;
      modal.hidden = true;
      document.body.style.overflow = "";
      trigger.focus();
    };

    trigger.addEventListener("click", open);
    trigger.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        open();
      }
    });
    if (closeBtn) closeBtn.addEventListener("click", close);
    modal.addEventListener("click", (e) => {
      if (e.target === modal) close();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") close();
    });
  }

  /** Clickable SVG fold map & sheet thumbnail zoom lightbox */
  function setupSvgLightbox() {
    const lightbox = document.getElementById("svg-lightbox");
    const lbTitle = document.getElementById("svg-lightbox-title");
    const lbBody = document.getElementById("svg-lightbox-body");
    const lbClose = document.getElementById("svg-lightbox-close");
    const stepStage = document.getElementById("assembly-chapters");
    if (!lightbox || !lbBody) return;

    let lastTrigger = null;
    const open = (card) => {
      const svg = card.querySelector("svg");
      if (!svg) return;
      lastTrigger = card;
      const lbl = card.querySelector(".svg-card__label, .sheet-thumb__lbl");
      if (lbTitle) lbTitle.textContent = lbl ? lbl.textContent.trim() : "折り線の拡大";
      lbBody.innerHTML = "";
      lbBody.appendChild(svg.cloneNode(true));
      lightbox.hidden = false;
      if (lbClose) lbClose.focus();
    };
    const close = () => {
      if (lightbox.hidden) return;
      lightbox.hidden = true;
      lbBody.innerHTML = "";
      if (lastTrigger && typeof lastTrigger.focus === "function") lastTrigger.focus();
      lastTrigger = null;
    };

    document.querySelectorAll("#assembly-chapters .svg-card, #assembly-chapters .sheet-thumb").forEach((card) => {
      card.setAttribute("role", "button");
      card.setAttribute("tabindex", "0");
      card.setAttribute("title", "クリックして拡大表示");
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          open(card);
        }
      });
    });

    if (stepStage) {
      stepStage.addEventListener("click", (e) => {
        const card = e.target.closest(".svg-card, .sheet-thumb");
        if (card) open(card);
      });
    }
    if (lbClose) lbClose.addEventListener("click", close);
    lightbox.addEventListener("click", (e) => {
      if (e.target === lightbox) close();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") close();
    });
  }

  /** Convenience-store netprint reservation codes (overridable via window.NETPRINT_CODES) */
  function setupNetprintCodes() {
    const npWrap = document.getElementById("netprint-codes");
    if (!npWrap) return;
    const codes = window.NETPRINT_CODES || {
      sevenClean: "FHMYT7QT",
      sevenGuide: "YXTA99SL",
      sevenExpires: "2027/01/28 23:59まで（A4 カラー60円）",
      lawsonUserCode: "CXUPRZ9DFW",
      lawsonExpires: "2027/01/28 23時頃まで",
      lawsonQrUrl: "assets/netprint_qr.png",
    };
    const entries = [];
    if (codes.sevenClean) {
      entries.push({
        label: "セブン-イレブン（折り線なし）",
        code: codes.sevenClean,
        exp: codes.sevenExpires,
      });
    }
    if (codes.sevenGuide) {
      entries.push({
        label: "セブン-イレブン（折り線ガイド付き）",
        code: codes.sevenGuide,
        exp: codes.sevenExpires,
      });
    }
    if (codes.lawsonUserCode) {
      entries.push({
        label: "ローソン／ファミマ／ミニストップ／ポプラ（両版収録）",
        code: codes.lawsonUserCode,
        exp: codes.lawsonExpires,
        qrUrl: codes.lawsonQrUrl || "",
      });
    }
    if (entries.length === 0) return;

    const qrModal = document.getElementById("qr-lightbox");
    const qrModalImg = document.getElementById("qr-lightbox-img");
    const qrModalCode = document.getElementById("qr-lightbox-code");
    const qrModalClose = document.getElementById("qr-lightbox-close");
    let lastQrTrigger = null;

    const openQrModal = (en, triggerBtn) => {
      if (!qrModal) return;
      lastQrTrigger = triggerBtn;
      if (qrModalImg) {
        qrModalImg.src = en.qrUrl;
        qrModalImg.alt = `${en.label} QRコード（拡大）`;
      }
      if (qrModalCode) qrModalCode.textContent = en.code;
      qrModal.hidden = false;
      document.body.style.overflow = "hidden";
      if (qrModalClose) qrModalClose.focus();
    };
    const closeQrModal = () => {
      if (!qrModal || qrModal.hidden) return;
      qrModal.hidden = true;
      document.body.style.overflow = "";
      if (lastQrTrigger && typeof lastQrTrigger.focus === "function") lastQrTrigger.focus();
      lastQrTrigger = null;
    };
    if (qrModalClose) qrModalClose.addEventListener("click", closeQrModal);
    if (qrModal) {
      qrModal.addEventListener("click", (e) => {
        if (e.target === qrModal) closeQrModal();
      });
    }
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeQrModal();
    });

    npWrap.hidden = false;
    entries.forEach((en) => {
      const card = document.createElement("div");
      card.className = en.qrUrl ? "netprint-code-card netprint-code-card--qr" : "netprint-code-card";

      const main = document.createElement("div");
      main.className = "netprint-code-card__main";

      const lbl = document.createElement("span");
      lbl.className = "netprint-code-card__lbl";
      lbl.textContent = en.label;

      const val = document.createElement("span");
      val.className = "netprint-code-card__val";
      val.textContent = en.code;

      main.appendChild(lbl);
      main.appendChild(val);
      if (en.exp) {
        const exp = document.createElement("span");
        exp.className = "netprint-code-card__exp";
        exp.textContent = `有効期限: ${en.exp}`;
        main.appendChild(exp);
      }
      card.appendChild(main);

      if (en.qrUrl) {
        const qrBtn = document.createElement("button");
        qrBtn.type = "button";
        qrBtn.className = "netprint-qr-btn";
        qrBtn.setAttribute("aria-label", "QRコードを拡大表示");
        qrBtn.setAttribute("title", "タップして拡大");
        const qr = document.createElement("img");
        qr.className = "netprint-qr";
        qr.src = en.qrUrl;
        qr.alt = "ネットワークプリント用QRコード";
        qr.width = 92;
        qr.height = 92;
        qr.loading = "lazy";
        qrBtn.appendChild(qr);
        qrBtn.addEventListener("click", () => openQrModal(en, qrBtn));
        card.appendChild(qrBtn);
      }
      npWrap.appendChild(card);
    });
  }

  /** 3D stage dock controls (texture/parts, fold/seam toggles, replay, reset camera) */
  function setupDockControls(viewer, btnReplay, onToggleFolds) {
    let showFolds = true;
    let showSeams = true;

    const btnTex = document.getElementById("mode-texture");
    const btnParts = document.getElementById("mode-parts");
    btnTex.addEventListener("click", () => {
      btnTex.setAttribute("aria-pressed", "true");
      btnParts.setAttribute("aria-pressed", "false");
      viewer.setColorMode("texture");
    });
    btnParts.addEventListener("click", () => {
      btnTex.setAttribute("aria-pressed", "false");
      btnParts.setAttribute("aria-pressed", "true");
      viewer.setColorMode("parts");
    });

    const btnFolds = document.getElementById("toggle-folds");
    btnFolds.addEventListener("click", () => {
      showFolds = !showFolds;
      btnFolds.setAttribute("aria-pressed", String(showFolds));
      viewer.setShowFolds(showFolds);
      onToggleFolds(showFolds);
    });

    const btnSeams = document.getElementById("toggle-seams");
    btnSeams.addEventListener("click", () => {
      showSeams = !showSeams;
      btnSeams.setAttribute("aria-pressed", String(showSeams));
      viewer.setShowSeams(showSeams);
    });

    btnReplay.addEventListener("click", () => viewer.replayFold());
    document.getElementById("btn-reset-cam").addEventListener("click", () => viewer.resetCameraToStep());
  }

  /** Interactive draggable orange seekbar scrub controller */
  function setupSeekbar(seekbar, onScrub, getCurrentVal, totalStepMax) {
    if (!seekbar) return;
    let isScrubbing = false;
    const ratioFromEvent = (e) => {
      const rect = seekbar.getBoundingClientRect();
      return (e.clientX - rect.left) / Math.max(1, rect.width);
    };
    seekbar.addEventListener("pointerdown", (e) => {
      isScrubbing = true;
      seekbar.classList.add("is-dragging");
      seekbar.setPointerCapture(e.pointerId);
      onScrub(ratioFromEvent(e));
    });
    seekbar.addEventListener("pointermove", (e) => {
      if (isScrubbing) onScrub(ratioFromEvent(e));
    });
    const endScrub = () => {
      if (!isScrubbing) return;
      isScrubbing = false;
      seekbar.classList.remove("is-dragging");
    };
    seekbar.addEventListener("pointerup", endScrub);
    seekbar.addEventListener("pointercancel", endScrub);
    seekbar.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight" || e.key === "ArrowUp") {
        e.preventDefault();
        onScrub((getCurrentVal() + 0.25) / totalStepMax);
      } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
        e.preventDefault();
        onScrub((getCurrentVal() - 0.25) / totalStepMax);
      }
    });
  }

  function init() {
    const prefersReduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const totalStepMax = DATA.steps.length - 1; // 9

    const hudPhase = document.getElementById("hud-phase");
    const hudDot = document.getElementById("hud-dot");
    const hudTitle = document.getElementById("hud-title");
    const hudStepCount = document.getElementById("hud-step-count");
    const btnReplay = document.getElementById("btn-replay-fold");

    const heroMount = document.getElementById("hero-viewer");
    if (heroMount) {
      new window.PapercraftViewer3D(heroMount, DATA, {
        mode: "hero",
        interactive: false,
        idleDrift: !prefersReduced,
        prefersReduced,
        showFolds: false,
        showSeams: false,
        camera: { az: -14, el: 4, dist: 2.55 },
      });
    }

    const viewer = new window.PapercraftViewer3D(document.getElementById("viewer-viewport"), DATA, {
      mode: "assembly",
      idleDrift: !prefersReduced,
      prefersReduced,
      showFolds: true,
      showSeams: true,
      initialStep: 0,
      camera: DATA.steps[0].camera,
      onPhaseChange: (phase) => {
        if (hudPhase) hudPhase.textContent = phase;
      },
    });

    setupNavVisibility();
    setupComicModal();

    let manualLockUntil = 0;
    const trackEl = document.getElementById("assembly");
    const stickyEl = document.querySelector(".assembly-sticky");
    const proxy = { val: 0 };

    const getHoldFracs = () => {
      const hold = window.innerWidth <= 960 ? 0.11 : 0.06;
      return { hold, active: 1.0 - hold };
    };
    const getTrackMetrics = () => {
      const navH = document.querySelector(".site-nav")?.offsetHeight || 62;
      const railH = document.querySelector(".progress-rail")?.offsetHeight || 66;
      const pinTop = navH + railH;
      const trackTopDoc = trackEl.getBoundingClientRect().top + window.scrollY;
      const stickyH = stickyEl ? Math.min(stickyEl.offsetHeight, window.innerHeight - pinTop) : (window.innerHeight - pinTop);
      return { pinTop, trackTopDoc, stickyH, scrollable: Math.max(1, trackEl.offsetHeight - stickyH) };
    };
    const computeExactVal = () => {
      const { pinTop, scrollable } = getTrackMetrics();
      const { active } = getHoldFracs();
      const scrolled = pinTop - trackEl.getBoundingClientRect().top;
      if (scrolled <= 0) return 0;
      const p = Math.min(1, scrolled / scrollable);
      return p >= active ? totalStepMax : (p / active) * totalStepMax;
    };

    const railInner = document.getElementById("rail-list");
    const railFill = document.getElementById("rail-fill");
    const seekbar = document.getElementById("rail-seekbar");
    const btnPrev = document.getElementById("btn-step-prev");
    const btnNext = document.getElementById("btn-step-next");
    const btnAutoPlay = document.getElementById("btn-autoplay");
    const btnRestart = document.getElementById("btn-restart");
    const panels = Array.from(document.querySelectorAll(".step-panel"));
    let activeIdx = -1;

    const railBtns = DATA.steps.map((st, idx) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "rail-btn";
      b.textContent = st.label;
      b.addEventListener("click", () => jumpToStep(idx));
      railInner.appendChild(b);
      return b;
    });

    function syncActiveUI(idx) {
      if (idx === activeIdx) return;
      activeIdx = idx;
      const st = DATA.steps[idx] || DATA.steps[0];

      if (idx === 0) {
        hudDot.style.background = "#141416";
        hudDot.textContent = "0";
        hudTitle.textContent = "展開図（切り出し）";
      } else if (idx === 5) {
        hudDot.style.background = "#7C3AED";
        hudDot.textContent = "5";
        hudTitle.textContent = "休憩";
      } else if (idx === 9) {
        hudDot.style.background = "#0F766E";
        hudDot.textContent = "完了";
        hudTitle.textContent = "村瀨紙芸";
      } else {
        const first = byLetter[st.parts[0]];
        hudDot.style.background = first ? first.color : "#0070F3";
        hudDot.textContent = String(idx);
        hudTitle.textContent = st.label.replace(/^\d+\.\s*/, "");
      }
      hudStepCount.setAttribute("aria-label", `工程 ${idx} / ${totalStepMax}`);
      const fracNum = document.createElement("span");
      fracNum.className = "frac-num";
      fracNum.textContent = String(idx);
      const fracSep = document.createElement("span");
      fracSep.className = "frac-sep";
      fracSep.textContent = "/";
      const fracDen = document.createElement("span");
      fracDen.className = "frac-den";
      fracDen.textContent = String(totalStepMax);
      hudStepCount.replaceChildren(fracNum, fracSep, fracDen);
      btnReplay.disabled = idx === 5 || idx === 9;
      if (btnPrev) btnPrev.disabled = idx <= 0;
      if (btnNext) btnNext.disabled = idx >= totalStepMax;

      railBtns.forEach((b, i) => {
        b.classList.toggle("is-active", i === idx);
        b.classList.toggle("is-done", i < idx);
        if (i === idx) {
          b.setAttribute("aria-current", "step");
          if (railInner.scrollWidth > railInner.clientWidth) {
            b.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
          }
        } else {
          b.removeAttribute("aria-current");
        }
      });

      panels.forEach((p, i) => p.classList.toggle("is-active", i === idx));
      if (window.innerWidth <= 960) {
        const stEl = document.getElementById("assembly-chapters");
        if (stEl) stEl.scrollTop = 0;
      }
    }

    const applyVal = (v) => {
      const clamped = Math.max(0, Math.min(totalStepMax, v));
      const nearest = Math.min(totalStepMax, Math.floor(clamped + 0.001));
      viewer.setStepProgress(clamped, nearest);
      railFill.style.width = `${(clamped / totalStepMax) * 100}%`;
      if (seekbar) seekbar.setAttribute("aria-valuenow", String(Math.round(clamped * 10) / 10));
      syncActiveUI(nearest);
    };

    const setAutoPlayAttrs = (playing) => {
      if (!btnAutoPlay) return;
      const lbl = playing ? "一時停止" : "自動再生";
      btnAutoPlay.setAttribute("aria-pressed", String(playing));
      btnAutoPlay.setAttribute("aria-label", lbl);
      btnAutoPlay.setAttribute("title", lbl);
      btnAutoPlay.setAttribute("data-tip", lbl);
    };

    let autoPlayRaf = null;
    let autoPlayLastMs = 0;
    let autoPlayVal = 0;
    const AUTOPLAY_SPEED = totalStepMax / 30.0;

    function stopAutoPlay() {
      if (autoPlayRaf !== null) {
        cancelAnimationFrame(autoPlayRaf);
        autoPlayRaf = null;
      }
      setAutoPlayAttrs(false);
    }

    function autoPlayTick(nowMs) {
      if (autoPlayRaf === null) return;
      const dt = Math.min(0.08, Math.max(0, (nowMs - autoPlayLastMs) * 0.001));
      autoPlayLastMs = nowMs;
      autoPlayVal = Math.min(totalStepMax, autoPlayVal + dt * AUTOPLAY_SPEED);
      const { pinTop, trackTopDoc, scrollable } = getTrackMetrics();
      const { active } = getHoldFracs();
      const pTarget = autoPlayVal >= totalStepMax ? (active + 0.025) : (autoPlayVal / totalStepMax) * active;
      const targetY = Math.max(0, trackTopDoc - pinTop + pTarget * scrollable + (autoPlayVal > 0 ? 2 : 0));
      manualLockUntil = nowMs + 220;
      window.scrollTo({ top: targetY, behavior: "instant" });
      proxy.val = autoPlayVal;
      applyVal(autoPlayVal);
      if (autoPlayVal >= totalStepMax) {
        stopAutoPlay();
        return;
      }
      autoPlayRaf = requestAnimationFrame(autoPlayTick);
    }

    function startAutoPlay() {
      stopAutoPlay();
      if (window.gsap) window.gsap.killTweensOf(proxy);
      viewer.userOverride = false;
      viewer.clearReplay();
      const current = computeExactVal();
      autoPlayVal = current >= totalStepMax - 0.05 ? 0 : current;
      autoPlayLastMs = performance.now();
      setAutoPlayAttrs(true);
      autoPlayRaf = requestAnimationFrame(autoPlayTick);
    }

    function jumpToStep(idx) {
      stopAutoPlay();
      const { pinTop, trackTopDoc, scrollable } = getTrackMetrics();
      const { active } = getHoldFracs();
      const pTarget = idx >= totalStepMax ? (active + 0.025) : (idx / totalStepMax) * active;
      const targetY = Math.max(0, trackTopDoc - pinTop + pTarget * scrollable + (idx > 0 ? 2 : 0));
      manualLockUntil = performance.now() + 450;
      viewer.userOverride = false;
      if (window.gsap) window.gsap.killTweensOf(proxy);
      window.scrollTo({ top: targetY, behavior: "instant" });
      proxy.val = idx;
      applyVal(idx);
      if (idx === 0 || idx === 5 || idx === 9) {
        viewer.clearReplay();
      } else if (DATA.steps[idx] && DATA.steps[idx].parts.length > 0) {
        viewer.playStepAnimation(idx);
      } else {
        viewer.clearReplay();
      }
      syncActiveUI(idx);
    }

    if (btnAutoPlay) {
      btnAutoPlay.addEventListener("click", () => (autoPlayRaf !== null ? stopAutoPlay() : startAutoPlay()));
    }
    if (btnRestart) {
      btnRestart.addEventListener("click", () => {
        stopAutoPlay();
        viewer.resetCameraToStep();
        jumpToStep(0);
      });
    }
    if (btnPrev) btnPrev.addEventListener("click", () => { if (activeIdx > 0) jumpToStep(activeIdx - 1); });
    if (btnNext) btnNext.addEventListener("click", () => { if (activeIdx < totalStepMax) jumpToStep(activeIdx + 1); });
    window.addEventListener("wheel", () => { if (autoPlayRaf !== null) stopAutoPlay(); }, { passive: true });
    window.addEventListener("touchstart", () => { if (autoPlayRaf !== null) stopAutoPlay(); }, { passive: true });

    setupSeekbar(seekbar, (ratio) => {
      const r = Math.max(0, Math.min(1, ratio));
      const val = r * totalStepMax;
      stopAutoPlay();
      viewer.clearReplay();
      viewer.userOverride = false;
      if (window.gsap) window.gsap.killTweensOf(proxy);
      const { pinTop, trackTopDoc, scrollable } = getTrackMetrics();
      const { active } = getHoldFracs();
      const targetY = Math.max(0, trackTopDoc - pinTop + r * active * scrollable + (val > 0 ? 2 : 0));
      manualLockUntil = performance.now() + 260;
      window.scrollTo({ top: targetY, behavior: "instant" });
      proxy.val = val;
      applyVal(val);
    }, () => proxy.val, totalStepMax);

    // Populate edge number pills & SVG thumbnails
    for (const box of document.querySelectorAll("[data-attach-for]")) {
      const nums = new Set();
      box.getAttribute("data-attach-for").split(",").forEach((l) => {
        const isl = byLetter[l.trim()];
        if (isl) isl.attachNums.forEach((n) => nums.add(n));
      });
      Array.from(nums).sort((a, b) => a - b).forEach((n) => {
        const pill = document.createElement("span");
        pill.className = "edge-pill";
        pill.textContent = String(n);
        box.appendChild(pill);
      });
    }
    renderAllSheetThumbs();
    renderAllSvgMaps(true);

    const handleScrollSync = () => {
      if (performance.now() < manualLockUntil) return;
      const val = computeExactVal();
      const instant = window.innerWidth <= 960 || val >= totalStepMax - 0.08 || Math.abs(val - proxy.val) > 0.65;
      if (instant || !window.gsap) {
        if (window.gsap) window.gsap.killTweensOf(proxy);
        proxy.val = val;
        applyVal(val);
      } else {
        window.gsap.to(proxy, {
          val,
          duration: 0.08,
          ease: "power1.out",
          overwrite: true,
          onUpdate: () => applyVal(proxy.val),
        });
      }
    };

    if (typeof window.gsap !== "undefined" && typeof window.ScrollTrigger !== "undefined") {
      window.gsap.registerPlugin(window.ScrollTrigger);
      window.ScrollTrigger.create({
        trigger: "#assembly",
        start: "top bottom",
        end: "bottom top",
        onUpdate: handleScrollSync,
      });
      window.addEventListener("load", () => window.ScrollTrigger.refresh());
      window.addEventListener("resize", () => window.ScrollTrigger.refresh());
    }
    window.addEventListener("scroll", handleScrollSync, { passive: true });
    applyVal(computeExactVal());

    setupDockControls(viewer, btnReplay, renderAllSvgMaps);
    setupSvgLightbox();
    setupNetprintCodes();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
