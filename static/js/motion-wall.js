/* XCAT-3 Respiratory Motion & Living Wall of 100 Digital Twins */
(function () {
  "use strict";

  const ASSET_VER = "v13";

  const state = {
    data: null,
    twins: [],
    heroTwinId: null,
    atlasTwinId: null,
    modalTwinId: null,
    muscleMode: "muscles",
    layer: "anatomy",
    angle: "anterior",
    sort: "bmi",
    sex: "ALL",
    observer: null,
    syncGroups: new Set(),
    syncTimer: null,
    motionBooted: false,
  };

  function twinUrl(id, layer) {
    return `static/motion/twins/${id}_${layer}.webm?${ASSET_VER}`;
  }

  function posterUrl(id) {
    return `static/motion/twins/${id}_poster.webp?${ASSET_VER}`;
  }

  function enforceGroupSync(container) {
    if (!container) return;
    if (container.id === "specimen-modal" && !container.classList.contains("open")) return;
    const motionTab = document.getElementById("tab-motion");
    if (container.id !== "specimen-modal" && motionTab && !motionTab.classList.contains("active")) return;

    const vids = Array.from(container.querySelectorAll("video"));
    if (vids.length < 2) return;
    if (!vids.every((v) => v.readyState >= 2)) return;

    const master = vids.find((v) => !v.paused && v.readyState >= 3) || vids[0];
    if (master.paused && container._syncReady) {
      master.play().catch(() => {});
    }
    const dur = master.duration || 5.0;
    const targetT = master.currentTime;

    for (const v of vids) {
      if (v === master) continue;
      if (!master.paused && v.paused && v.readyState >= 2) {
        try {
          v.currentTime = targetT;
          v.play().catch(() => {});
        } catch (_) {}
        continue;
      }
      if (master.paused) continue;
      const rawDiff = Math.abs(v.currentTime - targetT);
      const phaseErr = dur > 0.5 ? Math.min(rawDiff, Math.abs(dur - rawDiff)) : rawDiff;
      if (phaseErr > 0.045 && targetT > 0.06 && targetT < dur - 0.06) {
        try {
          v.currentTime = targetT;
        } catch (_) {}
      }
    }
  }

  function ensureSyncLoop() {
    if (state.syncTimer) return;
    state.syncTimer = window.setInterval(() => {
      state.syncGroups.forEach((grp) => enforceGroupSync(grp));
    }, 150);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) {
        state.syncGroups.forEach((grp) => enforceGroupSync(grp));
      }
    });
  }

  function syncVideosIn(container) {
    if (!container) return;
    const vids = Array.from(container.querySelectorAll("video"));
    if (vids.length < 2) return;

    state.syncGroups.add(container);
    ensureSyncLoop();

    const gen = (container._syncGen || 0) + 1;
    container._syncGen = gen;
    container._syncReady = false;

    vids.forEach((v) => {
      try {
        v.pause();
      } catch (_) {}
    });

    const tryStartAll = () => {
      if (container._syncGen !== gen || container._syncReady) return;
      if (!vids.every((v) => v.readyState >= 3)) return;
      container._syncReady = true;
      vids.forEach((v) => {
        try {
          v.currentTime = 0;
        } catch (_) {}
      });
      vids.forEach((v) => {
        v.play().catch(() => {});
      });
    };

    vids.forEach((v) => {
      if (v.readyState >= 3) {
        tryStartAll();
      } else {
        v.addEventListener("canplay", tryStartAll, { once: true });
        v.addEventListener("loadeddata", tryStartAll, { once: true });
      }
      if (!v._modalSeekBound && container.id === "specimen-modal") {
        v._modalSeekBound = true;
        v.addEventListener("seeked", () => {
          if (!v.paused) return;
          const t = v.currentTime;
          vids.forEach((other) => {
            if (other !== v && Math.abs(other.currentTime - t) > 0.03) {
              try {
                other.currentTime = t;
              } catch (_) {}
            }
          });
        });
      }
    });
  }

  function renderStats() {
    const t = state.twins;
    if (!t.length) return;
    const ages = t.map((d) => d.age);
    const bmis = t.map((d) => d.bmi);
    const heights = t.map((d) => d.height);
    const fCount = t.filter((d) => d.sex === "Female").length;
    const mCount = t.filter((d) => d.sex === "Male").length;

    const setEl = (id, txt) => {
      const el = document.getElementById(id);
      if (el) el.textContent = txt;
    };
    setEl("stat-count", String(t.length));
    setEl("stat-sex-split", `${fCount} female · ${mCount} male`);
    setEl("stat-age-span", `${Math.min(...ages)}–${Math.max(...ages)} yr`);
    setEl("stat-height-span", `Height ${Math.min(...heights).toFixed(2)}–${Math.max(...heights).toFixed(2)} m`);
    setEl("stat-bmi-span", `${Math.min(...bmis).toFixed(1)}–${Math.max(...bmis).toFixed(1)}`);
  }

  function buildHeroPresets() {
    const host = document.getElementById("hero-presets");
    if (!host || !state.twins.length) return;

    const sortedBmi = [...state.twins].sort((a, b) => a.bmi - b.bmi);
    const femalesBmi = sortedBmi.filter((d) => d.sex === "Female");
    const malesHeight = [...state.twins].filter((d) => d.sex === "Male").sort((a, b) => b.height - a.height);
    const demoTwin = state.twins.find((d) => d.id === state.data.warpDemoId) || sortedBmi[Math.floor(sortedBmi.length * 0.4)];
    const picks = [];
    const addUnique = (cand) => {
      if (cand && !picks.some((p) => p.id === cand.id)) picks.push(cand);
    };
    addUnique(demoTwin);
    addUnique(femalesBmi[1] || femalesBmi[0]);
    addUnique(malesHeight[0]);
    addUnique(femalesBmi[femalesBmi.length - 2] || sortedBmi[sortedBmi.length - 1]);

    if (!state.heroTwinId) state.heroTwinId = picks[0].id;

    host.innerHTML = "";
    picks.slice(0, 4).forEach((p) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "seg-btn" + (p.id === state.heroTwinId ? " active" : "");
      btn.dataset.twinId = p.id;
      btn.textContent = `${p.id} (${p.sex[0]}, ${p.age}y, BMI ${p.bmi.toFixed(1)})`;
      btn.onclick = () => setHeroTwin(p.id);
      host.appendChild(btn);
    });
  }

  function setHeroTwin(id) {
    const p = state.twins.find((x) => x.id === id);
    if (!p) return;
    state.heroTwinId = id;

    document.querySelectorAll("#hero-presets .seg-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.twinId === id);
    });

    const summary = document.getElementById("hero-twin-summary");
    if (summary) {
      summary.textContent = `${p.id} · ${p.sex}, ${p.age} yr · ${p.height.toFixed(2)} m · ${Math.round(p.weight)} kg · BMI ${p.bmi.toFixed(1)}`;
    }

    const stage = document.getElementById("hero-quad-grid");
    if (!stage) return;
    for (const layer of ["anatomy", "ribcage", "vessels", "muscles"]) {
      const v = document.getElementById(`hero-vid-${layer}`);
      if (v) {
        const srcKey = layer === "muscles" ? state.muscleMode : layer;
        v.src = twinUrl(id, srcKey);
        v.load();
      }
    }
    syncVideosIn(stage);
  }

  function initWarpDemo() {
    const demoId = state.data.warpDemoId || (state.twins[0] && state.twins[0].id);
    const p = state.twins.find((x) => x.id === demoId);
    if (!p) return;
    const segVid = document.getElementById("warp-seg-vid");
    const ctVid = document.getElementById("warp-ct-vid");
    const label = document.getElementById("warp-demo-meta");
    if (segVid) segVid.src = twinUrl(p.id, "anatomy");
    if (ctVid) {
      ctVid.poster = `static/motion/warp_4dct_poster.webp?${ASSET_VER}`;
      ctVid.src = `static/motion/warp_4dct_demo.webm?${ASSET_VER}`;
    }
    if (label) {
      label.textContent = `Synchronized 3D anatomy and dynamic thoracic CT (${p.id} · ${p.sex}, ${p.age} yr · ${p.height.toFixed(2)} m · BMI ${p.bmi.toFixed(1)}).`;
    }
    const wrap = document.getElementById("warp-pair");
    if (wrap) syncVideosIn(wrap);
  }

  function setupObserver() {
    if (state.observer) state.observer.disconnect();
    state.observer = new IntersectionObserver(
      (entries) => {
        const globalPhase = (performance.now() / 1000) % 5.0;
        entries.forEach((entry) => {
          const stage = entry.target;
          const twinId = stage.dataset.twinId;
          let vid = stage.querySelector("video");
          if (entry.isIntersecting) {
            if (!vid) {
              vid = document.createElement("video");
              vid.className = "specimen-vid";
              vid.muted = true;
              vid.loop = true;
              vid.playsInline = true;
              vid.preload = "auto";
              vid.src = twinUrl(twinId, state.layer);
              vid.addEventListener(
                "loadedmetadata",
                () => {
                  try {
                    if (vid.duration > 0.5) {
                      vid.currentTime = globalPhase % vid.duration;
                    }
                  } catch (_) {}
                  vid.play().catch(() => {});
                },
                { once: true }
              );
              stage.insertBefore(vid, stage.querySelector(".specimen-id-tag"));
            } else {
              const targetSrc = twinUrl(twinId, state.layer);
              if (!(vid.getAttribute("src") || "").endsWith(targetSrc)) {
                vid.src = targetSrc;
              }
              vid.play().catch(() => {});
            }
          } else if (vid) {
            vid.pause();
            vid.removeAttribute("src");
            vid.load();
            vid.remove();
          }
        });
      },
      { rootMargin: "260px 0px 260px 0px", threshold: 0.01 }
    );
  }

  function getFilteredSortedTwins() {
    const filtered = state.twins.filter((d) => state.sex === "ALL" || d.sex === state.sex);
    return filtered.sort((a, b) => a[state.sort] - b[state.sort] || a.id.localeCompare(b.id));
  }

  function renderWall() {
    const grid = document.getElementById("living-grid");
    if (!grid) return;
    grid.dataset.angle = state.angle;
    setupObserver();
    grid.innerHTML = "";

    const list = getFilteredSortedTwins();
    const frag = document.createDocumentFragment();

    list.forEach((p) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "specimen-card";
      card.setAttribute(
        "aria-label",
        `Inspect ${p.id}, ${p.sex}, ${p.age} years, height ${p.height} meters, BMI ${p.bmi}`
      );
      card.onclick = () => openModal(p.id);

      card.innerHTML = `
        <div class="specimen-stage" data-twin-id="${p.id}">
          <img class="specimen-poster" src="${posterUrl(p.id)}" alt="${p.id} preview" loading="lazy" />
          <span class="specimen-id-tag">${p.id}</span>
          <span class="specimen-bmi-tag">BMI ${p.bmi.toFixed(1)}</span>
        </div>
        <div class="specimen-meta">
          <div class="specimen-primary">
            <span>${p.sex}, ${p.age}&nbsp;yr</span>
            <span>${p.height.toFixed(2)}&nbsp;m</span>
          </div>
          <div class="specimen-secondary">
            ${Math.round(p.weight)}&nbsp;kg · BMI&nbsp;${p.bmi.toFixed(1)}
          </div>
        </div>
      `;
      frag.appendChild(card);
    });

    grid.appendChild(frag);
    grid.querySelectorAll(".specimen-stage").forEach((el) => state.observer.observe(el));
  }

  function updateVisibleWallLayer() {
    const grid = document.getElementById("living-grid");
    if (!grid) return;
    const globalPhase = (performance.now() / 1000) % 5.0;
    grid.querySelectorAll(".specimen-stage video").forEach((vid) => {
      const id = vid.parentElement.dataset.twinId;
      vid.src = twinUrl(id, state.layer);
      vid.addEventListener(
        "loadedmetadata",
        () => {
          try {
            if (vid.duration > 0.5) vid.currentTime = globalPhase % vid.duration;
          } catch (_) {}
          vid.play().catch(() => {});
        },
        { once: true }
      );
    });
  }

  function renderAtlas() {
    const svg = document.getElementById("atlasSvg");
    if (!svg || !state.twins.length) return;

    const W = 680, H = 400;
    const padL = 52, padR = 24, padT = 22, padB = 46;
    const hMin = 1.44, hMax = 1.96;
    const bMin = 15, bMax = 45;

    const sx = (v) => padL + ((Math.max(hMin, Math.min(hMax, v)) - hMin) / (hMax - hMin)) * (W - padL - padR);
    const sy = (v) => H - padB - ((Math.max(bMin, Math.min(bMax, v)) - bMin) / (bMax - bMin)) * (H - padT - padB);

    let out = "";
    for (const [bVal, note] of [
      [18.5, "18.5"],
      [25, "25 (Overweight)"],
      [30, "30 (Obese)"],
      [35, "35"],
      [40, "40"],
    ]) {
      const y = sy(bVal);
      out += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#e2e0d8" stroke-width="1" />`;
      out += `<text x="${padL - 8}" y="${(y + 4).toFixed(1)}" fill="#686d78" font-size="11.5" font-family="Inter, sans-serif" text-anchor="end">${bVal}</text>`;
      if (note.includes("(")) {
        out += `<text x="${W - padR - 4}" y="${(y - 5).toFixed(1)}" fill="#686d78" font-size="10.5" font-family="Inter, sans-serif" text-anchor="end">${note.split(" ")[1].replace(/[()]/g, "")}</text>`;
      }
    }

    const yBase = H - padB;
    out += `<line x1="${padL}" y1="${yBase}" x2="${W - padR}" y2="${yBase}" stroke="#1b1d22" stroke-width="1.2" />`;
    for (const h of [1.50, 1.60, 1.70, 1.80, 1.90]) {
      const x = sx(h);
      out += `<line x1="${x.toFixed(1)}" y1="${yBase}" x2="${x.toFixed(1)}" y2="${yBase + 5}" stroke="#1b1d22" stroke-width="1" />`;
      out += `<text x="${x.toFixed(1)}" y="${yBase + 20}" fill="#484c56" font-size="11.5" font-family="Inter, sans-serif" text-anchor="middle">${h.toFixed(2)} m</text>`;
    }

    out += `<text x="${((padL + W - padR) / 2).toFixed(1)}" y="${H - 6}" fill="#1b1d22" font-size="12.5" font-weight="500" font-family="Inter, sans-serif" text-anchor="middle">Height (m)</text>`;
    out += `<text x="15" y="${((padT + H - padB) / 2).toFixed(1)}" fill="#1b1d22" font-size="12.5" font-weight="500" font-family="Inter, sans-serif" text-anchor="middle" transform="rotate(-90 15 ${((padT + H - padB) / 2).toFixed(1)})">BMI (kg/m²)</text>`;

    if (!state.atlasTwinId) {
      state.atlasTwinId = state.data.warpDemoId || state.twins[0].id;
    }

    state.twins.forEach((p) => {
      const cx = sx(p.height).toFixed(1);
      const cy = sy(p.bmi).toFixed(1);
      const fill = p.sex === "Female" ? "#8e3b3b" : "#1f3a5f";
      const active = p.id === state.atlasTwinId;
      if (active) {
        out += `<circle cx="${cx}" cy="${cy}" r="9.5" fill="none" stroke="#1b1d22" stroke-width="1.8" />`;
      }
      out += `<circle data-id="${p.id}" cx="${cx}" cy="${cy}" r="${active ? 5.6 : 4.6}" fill="${fill}" fill-opacity="${active ? 1 : 0.82}" stroke="#fdfdfb" stroke-width="1" style="cursor:pointer"><title>${p.id} · ${p.sex}, ${p.age} yr · ${p.height.toFixed(2)} m · ${Math.round(p.weight)} kg (BMI ${p.bmi.toFixed(1)})</title></circle>`;
    });

    svg.innerHTML = out;
    svg.querySelectorAll("circle[data-id]").forEach((c) => {
      c.addEventListener("click", () => selectAtlasTwin(c.dataset.id));
    });
    updateAtlasInspector();
  }

  function selectAtlasTwin(id) {
    state.atlasTwinId = id;
    renderAtlas();
  }

  function updateAtlasInspector() {
    const p = state.twins.find((x) => x.id === state.atlasTwinId);
    if (!p) return;
    const title = document.getElementById("atlas-title");
    const sub = document.getElementById("atlas-sub");
    const vid = document.getElementById("atlas-vid");
    const tbl = document.getElementById("atlas-metrics-body");
    const openBtn = document.getElementById("atlas-open-modal");

    if (title) title.textContent = `${p.id} — ${p.sex}, ${p.age} yr`;
    if (sub) sub.textContent = `Anterior · Posterior · Lateral`;
    if (vid && !(vid.getAttribute("src") || "").endsWith(twinUrl(p.id, state.layer))) {
      vid.poster = posterUrl(p.id);
      vid.src = twinUrl(p.id, state.layer);
      vid.play().catch(() => {});
    }
    if (tbl) {
      tbl.innerHTML = `
        <tr><td>Height</td><td>${p.height.toFixed(2)} m</td></tr>
        <tr><td>Weight</td><td>${p.weight.toFixed(1)} kg</td></tr>
        <tr><td>BMI</td><td>${p.bmi.toFixed(1)} kg/m²</td></tr>
      `;
    }
    if (openBtn) {
      openBtn.onclick = () => openModal(p.id);
    }
  }

  function openModal(id) {
    const p = state.twins.find((x) => x.id === id);
    if (!p) return;
    state.modalTwinId = id;

    const bg = document.getElementById("specimen-modal");
    document.getElementById("modal-title").textContent = `${p.id} — ${p.sex}, ${p.age} yr`;
    document.getElementById("modal-specs").textContent =
      `${p.height.toFixed(2)} m · ${p.weight.toFixed(1)} kg · BMI ${p.bmi.toFixed(1)} kg/m²`;

    for (const layer of ["anatomy", "ribcage", "vessels", "muscles"]) {
      const v = document.getElementById(`modal-vid-${layer}`);
      if (v) {
        const srcKey = layer === "muscles" ? state.muscleMode : layer;
        v.src = twinUrl(id, srcKey);
        v.load();
      }
    }

    bg.classList.add("open");
    document.body.style.overflow = "hidden";
    syncVideosIn(bg);
  }

  function closeModal() {
    const bg = document.getElementById("specimen-modal");
    if (!bg) return;
    bg.classList.remove("open");
    document.body.style.overflow = "";
    bg.querySelectorAll("video").forEach((v) => v.pause());
    state.modalTwinId = null;
  }

  function stepModal(delta) {
    if (!state.modalTwinId) return;
    const list = getFilteredSortedTwins();
    const idx = list.findIndex((x) => x.id === state.modalTwinId);
    if (idx < 0) return;
    const next = list[(idx + delta + list.length) % list.length];
    openModal(next.id);
  }

  function swapMuscleModeVideo(vidEl, masterEl, twinId) {
    if (!vidEl || !twinId) return;
    const targetSrc = twinUrl(twinId, state.muscleMode);
    if ((vidEl.getAttribute("src") || "").endsWith(targetSrc)) return;
    vidEl.src = targetSrc;
    vidEl.load();
    vidEl.addEventListener(
      "canplay",
      () => {
        try {
          if (masterEl && masterEl.readyState >= 2) {
            vidEl.currentTime = masterEl.currentTime;
          }
          if (!masterEl || !masterEl.paused) {
            vidEl.play().catch(() => {});
          }
          window.setTimeout(() => {
            if (masterEl && Math.abs(vidEl.currentTime - masterEl.currentTime) > 0.12) {
              const box = vidEl.closest(".quad-grid") || vidEl.closest(".modal-sheet");
              if (box) syncVideosIn(box);
            }
          }, 80);
        } catch (_) {}
      },
      { once: true }
    );
  }

  function bindControls() {
    document.querySelectorAll("[data-muscle-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.muscleMode = btn.dataset.muscleMode;
        document.querySelectorAll("[data-muscle-mode]").forEach((b) =>
          b.classList.toggle("active", b.dataset.muscleMode === state.muscleMode)
        );
        swapMuscleModeVideo(
          document.getElementById("hero-vid-muscles"),
          document.getElementById("hero-vid-anatomy"),
          state.heroTwinId
        );
        if (state.modalTwinId) {
          swapMuscleModeVideo(
            document.getElementById("modal-vid-muscles"),
            document.getElementById("modal-vid-anatomy"),
            state.modalTwinId
          );
        }
      });
    });

    document.querySelectorAll("[data-wall-layer]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.layer = btn.dataset.wallLayer;
        document.querySelectorAll("[data-wall-layer]").forEach((b) =>
          b.classList.toggle("active", b.dataset.wallLayer === state.layer)
        );
        updateVisibleWallLayer();
        updateAtlasInspector();
      });
    });

    document.querySelectorAll("[data-wall-angle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.angle = btn.dataset.wallAngle;
        document.querySelectorAll("[data-wall-angle]").forEach((b) =>
          b.classList.toggle("active", b.dataset.wallAngle === state.angle)
        );
        const grid = document.getElementById("living-grid");
        if (grid) grid.dataset.angle = state.angle;
      });
    });

    document.querySelectorAll("[data-wall-sort]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.sort = btn.dataset.wallSort;
        document.querySelectorAll("[data-wall-sort]").forEach((b) =>
          b.classList.toggle("active", b.dataset.wallSort === state.sort)
        );
        renderWall();
      });
    });

    document.querySelectorAll("[data-wall-sex]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.sex = btn.dataset.wallSex;
        document.querySelectorAll("[data-wall-sex]").forEach((b) =>
          b.classList.toggle("active", b.dataset.wallSex === state.sex)
        );
        renderWall();
      });
    });

    const modal = document.getElementById("specimen-modal");
    if (modal) {
      modal.addEventListener("click", (e) => {
        if (e.target === modal) closeModal();
      });
    }
    const closeBtn = document.getElementById("modal-close");
    if (closeBtn) closeBtn.onclick = closeModal;
    const prevBtn = document.getElementById("modal-prev");
    if (prevBtn) prevBtn.onclick = () => stepModal(-1);
    const nextBtn = document.getElementById("modal-next");
    if (nextBtn) nextBtn.onclick = () => stepModal(1);
    const pinBtn = document.getElementById("modal-pin-hero");
    if (pinBtn) {
      pinBtn.onclick = () => {
        if (state.modalTwinId) {
          const id = state.modalTwinId;
          closeModal();
          setHeroTwin(id);
          const sec = document.getElementById("kinematics-stage");
          if (sec) sec.scrollIntoView({ behavior: "smooth" });
        }
      };
    }

    const tabMotion = document.getElementById("tab-motion");
    if (tabMotion) {
      const mo = new MutationObserver(() => {
        if (tabMotion.classList.contains("active")) {
          bootMotionMediaIfNeeded();
          syncVideosIn(document.getElementById("hero-quad-grid"));
          syncVideosIn(document.getElementById("warp-pair"));
        } else {
          tabMotion.querySelectorAll("video").forEach((v) => {
            try { v.pause(); } catch (_) {}
          });
        }
      });
      mo.observe(tabMotion, { attributes: true, attributeFilter: ["class"] });
    }

    document.addEventListener("keydown", (e) => {
      if (!state.modalTwinId) return;
      if (e.key === "Escape") closeModal();
      else if (e.key === "ArrowLeft") stepModal(-1);
      else if (e.key === "ArrowRight") stepModal(1);
    });
  }

  function bootMotionMediaIfNeeded() {
    if (state.motionBooted || !state.twins.length) return;
    state.motionBooted = true;
    setHeroTwin(state.heroTwinId);
    initWarpDemo();
    renderWall();
    renderAtlas();
  }

  async function init() {
    let payload = window.XCAT3_MOTION_DATA || null;
    if (!payload) {
      try {
        const res = await fetch("static/motion/cohort.json");
        if (res.ok) payload = await res.json();
      } catch (_) {}
    }
    if (!payload || !Array.isArray(payload.twins)) return;

    state.data = payload;
    state.twins = payload.twins;

    renderStats();
    buildHeroPresets();
    bindControls();

    const tabMotion = document.getElementById("tab-motion");
    if (tabMotion && tabMotion.classList.contains("active")) {
      bootMotionMediaIfNeeded();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
