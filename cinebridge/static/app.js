(() => {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const contentEl = $("#content");
  const dockWrap = $("#dock-wrap");
  const tabFeatured = $("#tab-featured");
  const tabMine = $("#tab-mine");
  const mineCountEl = $("#mine-count");
  const openSheetBtn = $("#open-sheet-btn");
  const openSheetLabel = $("#open-sheet-label");
  const searchForm = $("#search-form");
  const searchInput = $("#search-input");
  const searchClear = $("#search-clear");
  const drawerBackdrop = $("#drawer-backdrop");
  const drawerContent = $("#drawer-content");
  const dialogEl = $("#dialog");
  const dialogContent = $("#dialog-content");
  const modePill = $("#mode-pill");
  const modeDot = $("#mode-dot");
  const modeLabel = $("#mode-label");
  const tasksPill = $("#tasks-pill");
  const tasksPillLabel = $("#tasks-pill-label");
  const syncDoubanTopBtn = $("#sync-douban-top");
  const openSettingsBtn = $("#open-settings");
  const brandLink = $("#brand-link");
  const toastEl = $("#toast");
  const toastText = $("#toast-text");
  const toastAction = $("#toast-action");
  const toastClose = $("#toast-close");
  const announcer = $("#announcer");
  const ambientCanvas = $("#ambient-canvas");

  /* ---------- 精确三次贝塞尔缓动求解器（打造电影级“慢-快-慢”节奏） ---------- */

  function makeBezier(x1, y1, x2, y2) {
    const cx = 3 * x1;
    const bx = 3 * (x2 - x1) - cx;
    const ax = 1 - cx - bx;
    const cy = 3 * y1;
    const by = 3 * (y2 - y1) - cy;
    const ay = 1 - cy - by;

    const sampleX = (u) => ((ax * u + bx) * u + cx) * u;
    const sampleY = (u) => ((ay * u + by) * u + cy) * u;
    const sampleDerivX = (u) => (3 * ax * u + 2 * bx) * u + cx;

    return (t) => {
      if (t <= 0) return 0;
      if (t >= 1) return 1;
      let u = t;
      for (let i = 0; i < 6; i++) {
        const dx = sampleX(u) - t;
        if (Math.abs(dx) < 1e-6) break;
        const d = sampleDerivX(u);
        if (Math.abs(d) < 1e-6) break;
        u -= dx / d;
      }
      u = Math.max(0, Math.min(1, u));
      return sampleY(u);
    };
  }

  const easeRiseOut = makeBezier(0.22, 1.0, 0.36, 1.0);
  const easeSlowFastSlow = makeBezier(0.68, 0.0, 0.14, 1.0);
  const easeAmbient = makeBezier(0.22, 1.0, 0.36, 1.0);

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  /* ---------- 精选 4K 院线大片与手工校色光场色盘 ---------- */

  const PALETTES = {
    dune2: {
      base: [162, 96, 20],
      glow1: [226, 148, 42],
      glow2: [142, 18, 11],
      shadow: [88, 42, 10],
    },
    oppenheimer: {
      base: [134, 58, 14],
      glow1: [220, 114, 26],
      glow2: [122, 20, 12],
      shadow: [38, 16, 10],
    },
    bladerunner2049: {
      base: [16, 62, 78],
      glow1: [24, 128, 150],
      glow2: [206, 78, 22],
      shadow: [11, 26, 38],
    },
    spiderverse: {
      base: [92, 18, 44],
      glow1: [192, 36, 68],
      glow2: [212, 126, 28],
      shadow: [28, 14, 48],
    },
    interstellar: {
      base: [22, 46, 74],
      glow1: [58, 102, 148],
      glow2: [188, 124, 48],
      shadow: [12, 22, 38],
    },
    budapest: {
      base: [112, 44, 68],
      glow1: [182, 80, 106],
      glow2: [146, 88, 52],
      shadow: [46, 18, 34],
    },
    inception: {
      base: [20, 52, 70],
      glow1: [48, 112, 140],
      glow2: [152, 32, 28],
      shadow: [12, 24, 36],
    },
    inthemoodforlove: {
      base: [118, 18, 24],
      glow1: [188, 38, 32],
      glow2: [188, 118, 34],
      shadow: [42, 10, 14],
    },
    district9: {
      base: [122, 78, 26],
      glow1: [192, 128, 46],
      glow2: [96, 36, 20],
      shadow: [38, 22, 12],
    },
    parasite: {
      base: [24, 52, 46],
      glow1: [64, 118, 96],
      glow2: [168, 108, 42],
      shadow: [10, 22, 20],
    },
    forrestgump: {
      base: [34, 72, 112],
      glow1: [88, 152, 206],
      glow2: [168, 114, 62],
      shadow: [14, 28, 48],
    },
    matrix: {
      base: [16, 44, 48],
      glow1: [38, 106, 112],
      glow2: [24, 72, 88],
      shadow: [8, 18, 22],
    },
    wanderingearth2: {
      base: [20, 44, 76],
      glow1: [54, 106, 162],
      glow2: [204, 86, 32],
      shadow: [10, 20, 38],
    },
    newpaintedskin: {
      base: [88, 32, 36],
      glow1: [158, 64, 58],
      glow2: [142, 92, 38],
      shadow: [30, 14, 18],
    },
    sintel: {
      base: [26, 52, 78],
      glow1: [64, 114, 158],
      glow2: [176, 86, 36],
      shadow: [12, 20, 34],
    },
  };

  const FEATURED_FILMS = [
    {
      key: "feat-dune2",
      title: "沙丘 2",
      searchQuery: "沙丘 2",
      year: 2024,
      spec: "4K UHD · 杜比视界",
      poster: "/static/posters/dune2.jpg",
      paletteKey: "dune2",
    },
    {
      key: "feat-oppenheimer",
      title: "奥本海默",
      searchQuery: "奥本海默",
      year: 2023,
      spec: "4K IMAX · 全景声",
      poster: "/static/posters/oppenheimer.jpg",
      paletteKey: "oppenheimer",
    },
    {
      key: "feat-bladerunner2049",
      title: "银翼杀手 2049",
      searchQuery: "银翼杀手 2049",
      year: 2017,
      spec: "4K HDR · 全景声",
      poster: "/static/posters/bladerunner2049.jpg",
      paletteKey: "bladerunner2049",
    },
    {
      key: "feat-forrestgump",
      title: "阿甘正传",
      searchQuery: "阿甘正传",
      year: 1994,
      spec: "4K UHD · 奥斯卡最佳影片",
      poster: "/static/posters/forrestgump.jpg",
      paletteKey: "forrestgump",
    },
    {
      key: "feat-interstellar",
      title: "星际穿越",
      searchQuery: "星际穿越",
      year: 2014,
      spec: "4K IMAX · 全景声",
      poster: "/static/posters/interstellar.jpg",
      paletteKey: "interstellar",
    },
    {
      key: "feat-inception",
      title: "盗梦空间",
      searchQuery: "盗梦空间",
      year: 2010,
      spec: "4K UHD · IMAX",
      poster: "/static/posters/inception.jpg",
      paletteKey: "inception",
    },
    {
      key: "feat-wanderingearth2",
      title: "流浪地球 2",
      searchQuery: "流浪地球2",
      year: 2023,
      spec: "4K IMAX · 杜比全景声",
      poster: "/static/posters/wanderingearth2.jpg",
      paletteKey: "wanderingearth2",
    },
    {
      key: "feat-matrix",
      title: "黑客帝国",
      searchQuery: "黑客帝国",
      year: 1999,
      spec: "4K UHD · 杜比视界重制",
      poster: "/static/posters/matrix.jpg",
      paletteKey: "matrix",
    },
  ];

  const LOCAL_POSTER_MATCHERS = [
    { re: /沙丘\s*2|dune.*two/i, poster: "/static/posters/dune2.jpg", paletteKey: "dune2" },
    { re: /奥本海默|oppenheimer/i, poster: "/static/posters/oppenheimer.jpg", paletteKey: "oppenheimer" },
    { re: /银翼杀手\s*2049|blade\s*runner\s*2049/i, poster: "/static/posters/bladerunner2049.jpg", paletteKey: "bladerunner2049" },
    { re: /阿甘正传|forrest\s*gump/i, poster: "/static/posters/forrestgump.jpg", paletteKey: "forrestgump" },
    { re: /寄生虫|parasite/i, poster: "/static/posters/parasite.jpg", paletteKey: "parasite" },
    { re: /流浪地球\s*2|wandering\s*earth\s*(?:2|ii)/i, poster: "/static/posters/wanderingearth2.jpg", paletteKey: "wanderingearth2" },
    { re: /黑客帝国|the\s*matrix/i, poster: "/static/posters/matrix.jpg", paletteKey: "matrix" },
    { re: /纵横宇宙|across.*spider/i, poster: "/static/posters/spiderverse.jpg", paletteKey: "spiderverse" },
    { re: /星际穿越|interstellar/i, poster: "/static/posters/interstellar.jpg", paletteKey: "interstellar" },
    { re: /布达佩斯大饭店|grand\s*budapest/i, poster: "/static/posters/budapest.jpg", paletteKey: "budapest" },
    { re: /盗梦空间|inception/i, poster: "/static/posters/inception.jpg", paletteKey: "inception" },
    { re: /花样年华|mood\s*for\s*love/i, poster: "/static/posters/inthemoodforlove.jpg", paletteKey: "inthemoodforlove" },
    { re: /第九区|district\s*9/i, poster: "/static/posters/district9.jpg", paletteKey: "district9" },
    { re: /画皮|painted\s*skin/i, poster: "/static/posters/newpaintedskin.jpg", paletteKey: "newpaintedskin" },
    { re: /sintel/i, poster: "/static/posters/sintel.jpg", paletteKey: "sintel" },
  ];

  const QR_CHANNEL_OPTIONS = [
    { value: "alipaymini", label: "支付宝小程序通道（推荐 · 不挤占 NAS 登录）" },
    { value: "wechatmini", label: "微信小程序通道（不挤占网页与电视端）" },
    { value: "tv", label: "电视端通道" },
    { value: "qandroid", label: "移动端通道" },
    { value: "web", label: "网页端通道" },
  ];

  const copyFeedbackTimers = new WeakMap();

  const state = {
    data: null,
    view: "home", // "home" | "setup"
    deck: "featured", // "featured" | "mine"
    savedPosByDeck: {
      featured: 0, // len >= 8 默认停在第 1 张 (index 0 -> 显示 1 / 8)
      mine: 0,
    },
    mineInitialized: false,
    lastMineLen: -1,
    // 120Hz 连续浮点物理与三段编舞状态
    phys: {
      pos: 0,
      target: 0,
      vel: 0,
      rafId: 0,
      lastTs: 0,
      activeCenterIdx: -1,
      activeCenterKey: "",
      activeDeckLen: -1,
      choreoMode: "intro", // "intro" | "switch" | "done"
      choreoStart: 0,
      rise: 0,
      spread: 0,
      depth3d: 0,
      isDragging: false,
      wheelSnapTimer: null,
      mountedByVIdx: new Map(),
    },
    drag: null,
    suppressClickUntil: 0,
    query: "",
    searchFilledFromCard: false,
    filterRes: "all",
    searching: false,
    searchResults: null,
    searchSeq: 0,
    searchAbort: null,
    prewarmAbort: null,
    waitingCopyRids: new Set(),
    magnetCache: new Map(),
    magnetInflight: new Map(),
    taskByRid: new Map(),
    cachedDiagText: "",
    drawerMode: "",
    drawerClosingTimer: null,
    dialogClosing: false,
    returnToSheet: null,
    overlayDepth: 0,
    ignoringPopCount: 0,
    sheetTab: "watchlist",
    sheetFilter: "",
    pendingSheetRefresh: false,
    setupMode: "115",
    settingsMode: "115",
    qrApp: "alipaymini",
    qr: null,
    qrScope: "",
    qrTimer: null,
    qrPolling: false,
    qrSessionId: 0,
    folderBrowser: null,
    folderReqSeq: 0,
    loadStateSeq: 0,
    lastFingerprint: "",
    toastTimer: null,
    pollTimer: null,
    paletteCache: new Map(),
    fallbackPosterCache: new Map(),
    prefetchedPosters: new Set(),
  };

  function defaultDeckIndex(len) {
    if (len <= 0) return 0;
    if (len >= 8) return 0;
    return Math.floor((len - 1) / 2);
  }

  /* ---------- 动态流体环境光场 Canvas 引擎（1.1s 绵长呼吸流转） ---------- */

  const AmbientField = (() => {
    const ctx = ambientCanvas.getContext("2d", { alpha: false });
    let width = 0;
    let height = 0;
    let current = clonePalette(PALETTES.dune2);
    let fromPal = clonePalette(PALETTES.dune2);
    let targetPal = clonePalette(PALETTES.dune2);
    let animStart = 0;
    let animDuration = 1100;
    let rafId = 0;
    let resizeRaf = 0;
    let grainPattern = null;

    function clonePalette(p) {
      return {
        base: [...p.base],
        glow1: [...p.glow1],
        glow2: [...p.glow2],
        shadow: [...p.shadow],
      };
    }

    function lerp(a, b, t) {
      return a + (b - a) * t;
    }

    function lerpRgb(c1, c2, t) {
      return [
        Math.round(lerp(c1[0], c2[0], t)),
        Math.round(lerp(c1[1], c2[1], t)),
        Math.round(lerp(c1[2], c2[2], t)),
      ];
    }

    function buildGrain() {
      const g = document.createElement("canvas");
      g.width = 128;
      g.height = 128;
      const gctx = g.getContext("2d");
      const img = gctx.createImageData(128, 128);
      const d = img.data;
      let seed = 20261218;
      for (let i = 0; i < d.length; i += 4) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const v = (seed >>> 24) & 255;
        d[i] = v;
        d[i + 1] = v;
        d[i + 2] = v;
        d[i + 3] = 10;
      }
      gctx.putImageData(img, 0, 0);
      grainPattern = ctx.createPattern(g, "repeat");
    }

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const nextW = Math.max(320, Math.floor(window.innerWidth * dpr));
      const nextH = Math.max(320, Math.floor(window.innerHeight * dpr));
      if (!grainPattern) buildGrain();
      if (nextW !== width || nextH !== height) {
        width = nextW;
        height = nextH;
        ambientCanvas.width = width;
        ambientCanvas.height = height;
      }
      draw(current);
    }

    function scheduleResize() {
      if (resizeRaf) return;
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = 0;
        resize();
      });
    }

    function rgba(rgb, a) {
      return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${a})`;
    }

    function drawOrb(cx, cy, radius, rgb, alpha) {
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
      grad.addColorStop(0, rgba(rgb, alpha));
      grad.addColorStop(0.5, rgba(rgb, alpha * 0.56));
      grad.addColorStop(1, rgba(rgb, 0));
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
    }

    function draw(pal) {
      if (!width || !height) return;
      const maxDim = Math.max(width, height);

      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = `rgb(${pal.base[0]}, ${pal.base[1]}, ${pal.base[2]})`;
      ctx.fillRect(0, 0, width, height);

      drawOrb(width * 0.14, height * 0.84, maxDim * 0.74, pal.shadow, 0.76);
      drawOrb(width * 0.88, height * 0.12, maxDim * 0.58, pal.shadow, 0.52);
      drawOrb(width * 0.44, height * 0.3, maxDim * 0.84, pal.glow1, 0.88);
      drawOrb(width * 0.82, height * 0.88, maxDim * 0.7, pal.glow2, 0.9);
      drawOrb(width * 0.5, height * 0.48, maxDim * 0.44, pal.glow1, 0.32);

      if (grainPattern) {
        ctx.fillStyle = grainPattern;
        ctx.fillRect(0, 0, width, height);
      }
    }

    function tick(now) {
      const rawT = clamp((now - animStart) / animDuration, 0, 1);
      const t = easeAmbient(rawT);
      current = {
        base: lerpRgb(fromPal.base, targetPal.base, t),
        glow1: lerpRgb(fromPal.glow1, targetPal.glow1, t),
        glow2: lerpRgb(fromPal.glow2, targetPal.glow2, t),
        shadow: lerpRgb(fromPal.shadow, targetPal.shadow, t),
      };
      draw(current);
      if (rawT < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    }

    function transitionTo(nextPal, duration = 1100) {
      if (!nextPal) return;
      const reducedMotion = Boolean(
        window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches
      );
      if (duration <= 0 || document.hidden || reducedMotion) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
        fromPal = clonePalette(nextPal);
        targetPal = clonePalette(nextPal);
        current = clonePalette(nextPal);
        draw(current);
        return;
      }
      fromPal = clonePalette(current);
      targetPal = clonePalette(nextPal);
      animStart = performance.now();
      animDuration = duration;
      if (!rafId) {
        rafId = requestAnimationFrame(tick);
      }
    }

    window.addEventListener("resize", scheduleResize, { passive: true });
    resize();

    return { transitionTo, resize };
  })();

  /* ---------- 同源 Canvas 海报色彩提取 ---------- */

  function rgbToHsl(r, g, b) {
    const rn = r / 255;
    const gn = g / 255;
    const bn = b / 255;
    const max = Math.max(rn, gn, bn);
    const min = Math.min(rn, gn, bn);
    let h = 0;
    let s = 0;
    const l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
      else if (max === gn) h = (bn - rn) / d + 2;
      else h = (rn - gn) / d + 4;
      h *= 60;
    }
    return [h, s, l];
  }

  function hslToRgb(h, s, l) {
    const hue = ((h % 360) + 360) % 360;
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
    const m = l - c / 2;
    let r1 = 0;
    let g1 = 0;
    let b1 = 0;
    if (hue < 60) [r1, g1, b1] = [c, x, 0];
    else if (hue < 120) [r1, g1, b1] = [x, c, 0];
    else if (hue < 180) [r1, g1, b1] = [0, c, x];
    else if (hue < 240) [r1, g1, b1] = [0, x, c];
    else if (hue < 300) [r1, g1, b1] = [x, 0, c];
    else [r1, g1, b1] = [c, 0, x];
    return [
      Math.round((r1 + m) * 255),
      Math.round((g1 + m) * 255),
      Math.round((b1 + m) * 255),
    ];
  }

  function sanitizeCinemaHue(h) {
    if (h > 46 && h < 175) {
      return h < 92 ? 36 : 202;
    }
    return h;
  }

  function samplePaletteFromImage(imgEl, cacheKey) {
    if (cacheKey && state.paletteCache.has(cacheKey)) {
      return state.paletteCache.get(cacheKey);
    }
    try {
      const w = 32;
      const h = 44;
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const cctx = c.getContext("2d", { willReadFrequently: true });
      cctx.drawImage(imgEl, 0, 0, w, h);
      const data = cctx.getImageData(0, 0, w, h).data;

      const buckets = Array.from({ length: 12 }, () => ({ weight: 0, hSum: 0, sSum: 0 }));
      for (let i = 0; i < data.length; i += 4) {
        const [hue, sat, lig] = rgbToHsl(data[i], data[i + 1], data[i + 2]);
        if (lig < 0.1 || lig > 0.88 || sat < 0.14) continue;
        const idx = Math.floor(hue / 30) % 12;
        const wgt = sat * (1 - Math.abs(lig - 0.48));
        buckets[idx].weight += wgt;
        buckets[idx].hSum += hue * wgt;
        buckets[idx].sSum += sat * wgt;
      }

      const ranked = buckets
        .filter((b) => b.weight > 0.2)
        .sort((a, b) => b.weight - a.weight);

      if (!ranked.length) return PALETTES.interstellar;

      const p1 = ranked[0];
      const h1 = sanitizeCinemaHue(p1.hSum / p1.weight);
      const s1 = clamp((p1.sSum / p1.weight) * 1.28, 0.46, 0.82);

      const p2 = ranked.find((b) => Math.abs(b.hSum / b.weight - h1) > 35) || ranked[1] || p1;
      const rawH2 = p2 === p1 ? (h1 + 38) % 360 : p2.hSum / p2.weight;
      const h2 = sanitizeCinemaHue(rawH2);
      const s2 = clamp((p2.sSum / p2.weight) * 1.3, 0.48, 0.84);

      const pal = {
        base: hslToRgb(h1, s1 * 0.86, 0.23),
        glow1: hslToRgb(h1, s1, 0.43),
        glow2: hslToRgb(h2, s2, 0.34),
        shadow: hslToRgb(h1, s1 * 0.7, 0.11),
      };
      if (cacheKey) state.paletteCache.set(cacheKey, pal);
      return pal;
    } catch {
      if (cacheKey) state.paletteCache.set(cacheKey, PALETTES.dune2);
      return PALETTES.dune2;
    }
  }

  /* ---------- 35mm 胶片级有字兜底封面（侧翼亦可一眼辨认片名与年份） ---------- */

  function wrapCanvasText(ctx, text, maxWidth, maxLines) {
    const chars = Array.from(String(text || "").trim() || "未命名影片");
    const lines = [];
    let cur = "";
    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      const next = cur + ch;
      if (ctx.measureText(next).width > maxWidth && cur) {
        lines.push(cur);
        if (lines.length >= maxLines) {
          const last = lines[maxLines - 1];
          lines[maxLines - 1] = Array.from(last).slice(0, Math.max(1, Array.from(last).length - 1)).join("") + "…";
          return lines;
        }
        cur = ch;
      } else {
        cur = next;
      }
    }
    if (cur) lines.push(cur);
    return lines;
  }

  function makeFallbackPoster(title, year) {
    const clean = cleanMovieTitle(title);
    const key = `${clean}|${year || ""}`;
    if (state.fallbackPosterCache.has(key)) {
      return state.fallbackPosterCache.get(key);
    }
    const c = document.createElement("canvas");
    c.width = 480;
    c.height = 706;
    const g = c.getContext("2d");

    let hash = 0;
    for (let i = 0; i < clean.length; i++) {
      hash = (hash * 31 + clean.charCodeAt(i)) >>> 0;
    }
    const hues = [28, 204, 346, 222, 16];
    const hue = hues[hash % hues.length];
    const topRgb = hslToRgb(hue, 0.56, 0.24);
    const botRgb = hslToRgb((hue + 24) % 360, 0.6, 0.08);

    const bg = g.createLinearGradient(0, 0, 480, 706);
    bg.addColorStop(0, `rgb(${topRgb[0]}, ${topRgb[1]}, ${topRgb[2]})`);
    bg.addColorStop(1, `rgb(${botRgb[0]}, ${botRgb[1]}, ${botRgb[2]})`);
    g.fillStyle = bg;
    g.fillRect(0, 0, 480, 706);

    const spot = g.createRadialGradient(240, 260, 12, 240, 260, 340);
    const glowRgb = hslToRgb(hue, 0.72, 0.45);
    spot.addColorStop(0, `rgba(${glowRgb[0]}, ${glowRgb[1]}, ${glowRgb[2]}, 0.38)`);
    spot.addColorStop(1, "rgba(0, 0, 0, 0)");
    g.fillStyle = spot;
    g.fillRect(0, 0, 480, 706);

    g.strokeStyle = "rgba(255, 255, 255, 0.15)";
    g.lineWidth = 1.5;
    g.strokeRect(28, 28, 424, 650);

    g.fillStyle = "rgba(255, 255, 255, 0.44)";
    g.font = '500 14px "Source Han Sans SC", "PingFang SC", sans-serif';
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("CUE CINEMA", 240, 72);

    // 正中央电影级克制片名与年份排版（处于 y=230..390 黄金视觉区，不被底部标题层遮挡）
    const charCount = Array.from(clean).length;
    const fontSize = charCount <= 5 ? 44 : charCount <= 10 ? 36 : 30;
    const lineHeight = Math.round(fontSize * 1.36);
    g.font = `600 ${fontSize}px "Source Han Sans SC", "PingFang SC", sans-serif`;
    const lines = wrapCanvasText(g, clean, 356, 3);
    const totalH = lines.length * lineHeight;
    const startY = 300 - totalH / 2 + lineHeight / 2;

    g.shadowColor = "rgba(0, 0, 0, 0.42)";
    g.shadowBlur = 16;
    g.shadowOffsetY = 3;
    g.fillStyle = "rgba(255, 255, 255, 0.92)";
    for (let i = 0; i < lines.length; i++) {
      g.fillText(lines[i], 240, startY + i * lineHeight);
    }
    g.shadowBlur = 0;
    g.shadowOffsetY = 0;

    // 标题下方极细装饰短线与年份
    const ruleY = startY + (lines.length - 1) * lineHeight + fontSize * 0.86;
    g.strokeStyle = "rgba(255, 255, 255, 0.28)";
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(208, ruleY);
    g.lineTo(272, ruleY);
    g.stroke();

    if (year) {
      g.fillStyle = "rgba(255, 255, 255, 0.62)";
      g.font = '500 17px "Source Han Sans SC", "PingFang SC", sans-serif';
      g.fillText(String(year), 240, ruleY + 26);
    }

    const url = c.toDataURL("image/jpeg", 0.9);
    state.fallbackPosterCache.set(key, url);
    return url;
  }

  /* ---------- 基础工具与片名/磁力清洗智能排序函数 ---------- */

  function esc(val) {
    return String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  const LEADING_TECH_OR_YEAR_RE =
    /^(?:[\[【(（]\s*)?(?:(?:19|20)\d{2}\b|(?:2160p|1080[pi]|720p|480p|4k|8k|uhd|ultrahd|hdr\d*\+?|dovi|dv|dolby|bluray|blu-ray|bdmv|bdiso|iso|remux|web-?dl|webrip|bdrip|hdtv|x26[45]|h\.?26[45]|hevc|avc|aac|ac3|dts|truehd|atmos|10bit|60fps|120fps|国语|国英|国粤|双语|中字|中文字幕|简繁|原盘|蓝光|杜比)(?=$|[^A-Za-z0-9]))/i;

  const LEADING_META_BRACKET_RE =
    /^(?:(?:[\[【]\s*)?(?:[^\]】]*(?:\.(?:com|cn|net|org|cc|tv|me)|www[\s.]|4ksj|cmct|frds|hdchina|chd|mteam|ourbits|pter|audiences|hds|wiki|beast|dreamhd|字幕|音轨|国语|国英|国粤|双语|简繁|中字|蓝光|原盘|bdmv|iso|4k|2160p|1080p|uhd|hdr|杜比|高码|版本|高清|剧集|电影|首发|独家)[^\]】]*)[\]】][\s._-]*)+/i;

  function stripLeadingForumIndex(raw) {
    const s = String(raw || "");
    const m = s.match(/^\s*(\d{3,6})[\s._-]+([A-Za-z\u4e00-\u9fff\[【].*)$/);
    if (!m) return s;
    const rest = m[2];
    if (LEADING_TECH_OR_YEAR_RE.test(rest)) return s;
    return rest;
  }

  function cleanMovieTitle(raw) {
    let s = String(raw || "").trim();
    if (!s) return "未命名影片";
    s = s.replace(/\.torrent$/i, "").trim();
    s = stripLeadingForumIndex(s);
    const withoutMetaPrefix = s.replace(LEADING_META_BRACKET_RE, "").trim();
    if (withoutMetaPrefix) s = withoutMetaPrefix;

    let base = "";
    if (/^[\[【]([^\]】]+)[\]】]/.test(s)) {
      base = s.match(/^[\[【]([^\]】]+)[\]】]/)[1].trim();
    } else if (!/[\[【]/.test(s) && /^[^\]】]+[\]】]/.test(s)) {
      base = s.split(/[\]】]/)[0].trim();
    } else {
      base = s.split("[")[0].split("【")[0].trim();
    }
    base = (base || s)
      .split(/[\s._]+(?:2160p|1080[pi]|720p|480p|uhd|ultrahd|blu-?ray|web-?dl|webrip|bdrip|remux|bdmv|hdtv|hevc|x26[45]|h\.?26[45])\b/i)[0]
      .replace(/[\s._]+(?:19|20)\d{2}$/, "")
      .replace(/\s+公开短片验收$/, "")
      .replace(/([\u4e00-\u9fff])(?:4k|2160p|1080p|uhd)\b/gi, "$1")
      .replace(/[._]+/g, " ")
      .replace(/\s{2,}/g, " ")
      .trim();
    return base || s;
  }

  function formatSearchDisplayTitle(item) {
    let s = String(item?.name || item?.title || "").trim();
    if (!s) return "未命名资源";
    s = s.replace(/\.torrent$/i, "");
    // 剥离无意义前导论坛编号（如 2200. / 2857. / 1017.），但完整保留《1917》《2012》《2046》等数字片名
    s = stripLeadingForumIndex(s);
    // 剥离首尾资源站网址水印与纯流水号后缀（如 [4ksj.com]、-62637）
    s = s.replace(/\[(?:4ksj\.com|www\.[^\]]+)\]/gi, "");
    s = s.replace(/-\d{4,6}$/, "");
    // 拆分年份与分辨率连点（如 2024.2160p -> 2024 2160p），同时保护小数点与声道数（64.36、5.1、7.1）
    s = s.replace(/\b((?:19|20)\d{2})\.(?=\d{3,4}[pi]\b)/gi, "$1 ");
    s = s.replace(/(^|[^\d])[._]+(?=[^\d]|$)/g, "$1 ");
    s = s.replace(/([\u4e00-\u9fffA-Za-z\])】])\.(?=\d)/g, "$1 ");
    s = s.replace(/(\d)\.(?=[\u4e00-\u9fffA-Za-z\[(【])/g, "$1 ");
    s = s.replace(/_+/g, " ");
    s = s.replace(/\s{2,}/g, " ").trim();
    return s || String(item?.title || "未命名资源");
  }

  function formatBytes(bytes) {
    const n = Number(bytes) || 0;
    if (n <= 0) return "";
    const units = ["B", "KB", "MB", "GB", "TB"];
    let i = 0;
    let v = n;
    while (v >= 1024 && i < units.length - 1) {
      v /= 1024;
      i += 1;
    }
    return `${v.toFixed(v >= 100 ? 0 : 1)} ${units[i]}`;
  }

  function extractSizeFromName(name) {
    const s = String(name || "");
    const m = s.match(/(\d+(?:\.\d+)?)\s*(TB|GB|MB|T|G|M)(?![A-Za-z])/i);
    if (!m) return "";
    const num = Number(m[1]);
    if (!Number.isFinite(num) || num <= 0) return "";
    const rawUnit = m[2].toUpperCase();
    const unit = rawUnit.length === 1 ? `${rawUnit}B` : rawUnit;
    return `${num >= 100 ? num.toFixed(1) : m[1]} ${unit}`;
  }

  function parseSizeBytes(item) {
    const direct = Number(item?.size) || 0;
    if (direct > 0) return direct;
    const m = String(item?.name || "").match(/(\d+(?:\.\d+)?)\s*(TB|GB|MB|T|G|M)(?![A-Za-z])/i);
    if (!m) return 0;
    const v = parseFloat(m[1]);
    const u = m[2].toUpperCase();
    if (u.startsWith("T")) return v * 1024 ** 4;
    if (u.startsWith("G")) return v * 1024 ** 3;
    return v * 1024 ** 2;
  }

  function isRawDiscName(name) {
    return /(?:\b(?:bdmv|iso|bdiso|dvdiso|disc\s*\d+)\b|蓝光\s*iso|蓝光原盘|原盘\s*(?:bdmv|diy|iso)|\[原盘|【原盘|\.iso\b)/i.test(
      String(name || "")
    );
  }

  function extractFeatureTags(name) {
    const s = String(name || "");
    const tags = [];
    if (isRawDiscName(s)) {
      tags.push({ text: "原盘镜像(需专业播放器)", cls: "warn" });
    } else if (/\bremux\b/i.test(s)) {
      tags.push({ text: "REMUX 无损", cls: "" });
    }
    if (/杜比视界|dolby\s*vision|\bdovi\b|\bdv\b/i.test(s)) {
      tags.push({ text: "杜比视界", cls: "" });
    } else if (/hdr10\+|hdr/i.test(s)) {
      tags.push({ text: "HDR", cls: "" });
    }
    if (/atmos|全景声|truehd/i.test(s)) {
      tags.push({ text: "全景声", cls: "" });
    }
    if (/中文字幕|中字|简繁|双语字幕|特效字幕/i.test(s)) {
      tags.push({ text: "中文字幕", cls: "" });
    }
    if (/120\s*fps|120帧/i.test(s)) {
      tags.push({ text: "120帧", cls: "" });
    } else if (/60\s*fps|60帧/i.test(s)) {
      tags.push({ text: "60帧", cls: "" });
    }
    return tags.slice(0, 4);
  }

  function normalizeForMatch(str) {
    return String(str || "")
      .normalize("NFKC")
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, "");
  }

  function extractPrimaryTitlesForSort(item) {
    let s = String(item?.title || item?.name || "").trim();
    s = s.replace(/\.torrent$/i, "");
    s = stripLeadingForumIndex(s);
    const withoutMetaPrefix = s.replace(LEADING_META_BRACKET_RE, "").trim();
    if (withoutMetaPrefix) s = withoutMetaPrefix;
    s = s.replace(/[\[【][^\]】]*(?:字幕|音轨|国语|国英|双语|简繁|帧|高码|版本|杜比|HDR|原盘|BDMV|ISO|DIY|4ksj|cmct)[^\]】]*[\]】]/gi, " ");
    if (/^[\[【][^\]】]+[\]】]/.test(s)) {
      s = s.replace(/^[\[【]([^\]】]+)[\]】]/, "$1 ");
    } else if (!/[\[【]/.test(s) && /^[^\]】]+[\]】]/.test(s)) {
      s = s.replace(/^([^\]】]+)[\]】]/, "$1 ");
    }
    s = s.replace(/[\[【][^\]】]*[\]】]/g, " ");
    s = s.replace(/[\[【][^\]】]*$/g, " ");
    s = s.replace(/([\u4e00-\u9fff])(?:4k|2160p|1080p|720p|uhd)\b/gi, "$1 ");
    s = s.split(/\b(?:2160p|1080p|720p|UHD|ULTRAHD|Blu-?Ray|WEB-?DL|REMUX|HEVC|x264|x265)\b/i)[0];
    s = s.replace(/[\s._]+(?:19|20)\d{2}[\s._]*$/, "");
    s = s.replace(/[._]+/g, " ").replace(/\s+/g, " ").trim();
    const out = [normalizeForMatch(s)];
    if (/[\u4e00-\u9fff]/.test(s)) {
      const m = s.match(/^(.*?[\u4e00-\u9fff\d季部篇）)】])\s+[A-Za-z]{2,}\b/);
      if (m) {
        out.push(normalizeForMatch(m[1]));
      }
    }
    return out.filter(Boolean);
  }

  function computeRelevanceScore(item, query) {
    const qNorm = normalizeForMatch(query);
    if (!qNorm) return 0;
    const qTokens = String(query || "")
      .normalize("NFKC")
      .toLowerCase()
      .split(/\s+/)
      .map((t) => normalizeForMatch(t))
      .filter(Boolean);
    const qNums = (qNorm.match(/\d+/g) || []).join(",");

    const prims = extractPrimaryTitlesForSort(item);
    const fullNorm = normalizeForMatch(`${item?.title || ""} ${item?.name || ""}`);

    // 1) 主标题完全精确命中（例如搜 "沙丘 2"，主片名正是 "沙丘2"）
    for (const p of prims) {
      if (p === qNorm) return 100;
    }

    // 检查续集数字是否匹配（若搜索词带 "2"，不含 "2" / "parttwo" / "ii" 的前作或衍生剧必须降权）
    const hasNumMatch = !qNums || prims.some((p) => (p.match(/\d+/g) || []).join(",") === qNums) || (qNums === "2" && /parttwo\b/i.test(fullNorm));

    for (const p of prims) {
      if (p.startsWith(qNorm) && hasNumMatch) return 88;
    }
    if (qTokens.length > 1 && qTokens.every((tk) => prims.some((p) => p.includes(tk))) && hasNumMatch) {
      return 82;
    }
    if (fullNorm.includes(qNorm) && hasNumMatch) {
      return 72;
    }
    if (qTokens.every((tk) => fullNorm.includes(tk))) {
      return 45;
    }
    for (const p of prims) {
      if (qNorm.startsWith(p) && p.length >= 2) return 25;
    }
    return 10;
  }

  function effectiveResolution(item) {
    const r = Number(item?.resolution) || 0;
    if (r > 0) return r;
    const s = String(item?.name || "");
    if (/\b(?:2160p|4k|uhd)\b/i.test(s)) return 2160;
    if (/\b1080[pi]\b/i.test(s)) return 1080;
    if (/\b720p\b/i.test(s)) return 720;
    return 0;
  }

  function sortSearchItems(items, query) {
    return [...items].sort((a, b) => {
      // 1) 与搜索词的相关性最高优先（如搜《沙丘 2》时，《沙丘 2》100% 排在 1984/2021《沙丘》与《沙丘：预言》前面）
      const relDiff = computeRelevanceScore(b, query) - computeRelevanceScore(a, query);
      if (relDiff !== 0) return relDiff;

      // 2) 单文件直播格式（MP4/MKV）优先于 80G~150G BDMV/ISO 分碟原盘镜像
      const aRaw = isRawDiscName(a.name) ? 1 : 0;
      const bRaw = isRawDiscName(b.name) ? 1 : 0;
      if (aRaw !== bRaw) return aRaw - bRaw;

      // 3) 分辨率 4K (2160p) > 1080p > 720p
      const resDiff = effectiveResolution(b) - effectiveResolution(a);
      if (resDiff !== 0) return resDiff;

      // 4) 中文字幕 / 杜比视界加分
      const aSub = /中文字幕|中字|简繁|双语|杜比视界|dovi/i.test(a.name || "") ? 1 : 0;
      const bSub = /中文字幕|中字|简繁|双语|杜比视界|dovi/i.test(b.name || "") ? 1 : 0;
      if (aSub !== bSub) return bSub - aSub;

      // 5) 合理体积排序
      return parseSizeBytes(b) - parseSizeBytes(a);
    });
  }

  function extractMagnetHash(magnet) {
    const s = String(magnet || "");
    const mHex = s.match(/xt=urn:btih:([a-fA-F0-9]{40})\b/);
    if (mHex) return mHex[1].toLowerCase();
    const mB32 = s.match(/xt=urn:btih:([a-zA-Z2-7]{32})\b/);
    if (mB32) {
      const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
      let bits = "";
      for (const ch of mB32[1].toUpperCase()) {
        const idx = alphabet.indexOf(ch);
        if (idx < 0) return "";
        bits += idx.toString(2).padStart(5, "0");
      }
      let hex = "";
      for (let i = 0; i + 4 <= 160; i += 4) {
        hex += parseInt(bits.slice(i, i + 4), 2).toString(16);
      }
      return hex;
    }
    return "";
  }

  function formatRes(res) {
    const n = Number(res) || 0;
    if (n >= 2160) return "4K";
    if (n >= 1080) return "1080P";
    if (n >= 720) return "720P";
    return "";
  }

  function formatRelativeTime(ts) {
    if (!ts) return "尚未同步";
    const diff = Math.max(0, Math.floor(Date.now() / 1000 - ts));
    if (diff < 60) return "刚刚同步";
    if (diff < 3600) return `${Math.floor(diff / 60)} 分钟前同步`;
    if (diff < 86400) return `${Math.floor(diff / 3600)} 小时前同步`;
    return `${Math.floor(diff / 86400)} 天前同步`;
  }

  function doubanDisplayName(sub) {
    if (!sub) return "";
    const nick = String(sub.nickname || "").trim();
    return nick || `@${sub.user_id}`;
  }

  function sanitizeUserErrorMessage(err, fallback = "操作失败，请稍后重试") {
    const msg = String(err?.message || err || "").trim();
    if (!msg) return fallback;
    // 拦截浏览器剪贴板、WebKit Load failed 或原生 DOM 抛出的纯英文异常
    if (
      /^[A-Za-z0-9_\s:.,'()/-]+$/.test(msg) &&
      /error|failed|focused|clipboard|network|abort|fetch|offline|lost|cancelled|timeout/i.test(msg)
    ) {
      return fallback;
    }
    return msg;
  }

  async function api(path, options = {}) {
    const init = {
      method: options.method || "GET",
      headers: { Accept: "application/json", "X-Cue-Request": "1" },
    };
    if (options.signal) {
      init.signal = options.signal;
    }
    if (options.body !== undefined) {
      init.headers["Content-Type"] = "application/json";
      init.body = JSON.stringify(options.body);
    }
    const res = await fetch(path, init);
    const text = await res.text();
    let payload = null;
    try {
      payload = text ? JSON.parse(text) : null;
    } catch {
      payload = null;
    }
    if (!res.ok) {
      if ((res.status === 401 || res.status === 403) && payload && payload.auth_required) {
        window.location.reload();
      }
      const msg = (payload && payload.detail) || `请求失败（${res.status}）`;
      const err = new Error(msg);
      err.status = res.status;
      err.isHttpError = true;
      throw err;
    }
    return payload;
  }

  function execCopyFallback(str) {
    const host = dialogEl && dialogEl.open && !state.dialogClosing ? dialogEl : document.body;
    const prevActive = document.activeElement;
    const ta = document.createElement("textarea");
    ta.value = str;
    ta.readOnly = true;
    ta.setAttribute("aria-hidden", "true");
    ta.className = "clipboard-helper";
    host.appendChild(ta);
    try {
      ta.focus({ preventScroll: true });
      ta.select();
      ta.setSelectionRange(0, str.length);
      return Boolean(document.execCommand("copy"));
    } catch {
      return false;
    } finally {
      ta.remove();
      if (prevActive && typeof prevActive.focus === "function" && prevActive.isConnected) {
        try {
          prevActive.focus({ preventScroll: true });
        } catch {
          // 忽略焦点恢复异常
        }
      }
    }
  }

  function isMagnetCopyButton(btn) {
    const act = btn?.dataset?.action || "";
    return act === "copy-magnet" || act === "copy-raw-magnet";
  }

  function rememberOrigButtonLabel(btn, fallbackLabel = "") {
    if (!btn) return fallbackLabel;
    if (btn.dataset.origLabel) return btn.dataset.origLabel;
    const cur = (btn.textContent || "").trim();
    const isTransient =
      btn.classList.contains("is-copied") ||
      btn.classList.contains("is-ready-copy") ||
      cur === "点此复制" ||
      cur === "✓ 已复制" ||
      cur.endsWith("…") ||
      cur.endsWith("...");
    const resolved = !isTransient && cur ? cur : fallbackLabel || "复制";
    btn.dataset.origLabel = resolved;
    return resolved;
  }

  function flashCopiedButton(btn, restoreText = "") {
    if (!btn || !btn.isConnected) return;
    const prevTimer = copyFeedbackTimers.get(btn);
    if (prevTimer) clearTimeout(prevTimer);
    const baseLabel =
      restoreText || rememberOrigButtonLabel(btn, isMagnetCopyButton(btn) ? "复制磁力" : "复制");
    btn.dataset.origLabel = baseLabel;
    btn.classList.remove("is-ready-copy");
    btn.classList.add("is-copied");
    btn.textContent = "✓ 已复制";
    const timer = setTimeout(() => {
      if (btn.isConnected) {
        btn.classList.remove("is-copied");
        btn.textContent = btn.dataset.origLabel || baseLabel;
      }
      copyFeedbackTimers.delete(btn);
    }, 2000);
    copyFeedbackTimers.set(btn, timer);
  }

  function markButtonReadyToCopy(btn, payload = "") {
    if (!btn || !btn.isConnected) return;
    rememberOrigButtonLabel(btn, isMagnetCopyButton(btn) ? "复制磁力" : "复制");
    if (isMagnetCopyButton(btn) && payload && String(payload).startsWith("magnet:?")) {
      btn.dataset.magnet = payload;
    }
    btn.disabled = false;
    btn.classList.remove("is-copied");
    btn.classList.add("is-ready-copy");
    btn.textContent = "点此复制";
  }

  function copySyncNow(text, successMessage, triggerBtn = null) {
    const str = String(text || "");
    if (!str) {
      showToast("没有可复制的内容");
      return false;
    }
    if (triggerBtn) rememberOrigButtonLabel(triggerBtn);
    const retryMsg = isMagnetCopyButton(triggerBtn)
      ? "磁力已就绪，再点一下即可复制"
      : "复制受浏览器限制，请再点一下按钮";
    if (execCopyFallback(str)) {
      if (triggerBtn) flashCopiedButton(triggerBtn);
      if (successMessage) showToast(successMessage);
      return true;
    }
    if (window.isSecureContext && navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard
        .writeText(str)
        .then(() => {
          if (triggerBtn) flashCopiedButton(triggerBtn);
          if (successMessage) showToast(successMessage);
        })
        .catch(() => {
          if (triggerBtn) {
            markButtonReadyToCopy(triggerBtn, str);
            showToast(retryMsg);
          } else {
            showToast("请再点一下完成复制");
          }
        });
      return true;
    }
    if (triggerBtn) {
      markButtonReadyToCopy(triggerBtn, str);
      showToast(retryMsg);
    } else {
      showToast("复制未成功，请重试");
    }
    return false;
  }

  /* ---------- History 栈管理（支持手机左滑返回与 ‹ 返回列表，绝不误退网页） ---------- */

  function pushOverlayHistory(targetDepth = 1) {
    while (state.overlayDepth < targetDepth) {
      state.overlayDepth += 1;
      try {
        history.pushState({ cueOverlayDepth: state.overlayDepth }, "");
      } catch {
        // 忽略受限环境异常
      }
    }
  }

  function popOverlayHistoryTo(targetDepth = 0) {
    const diff = state.overlayDepth - targetDepth;
    if (diff > 0) {
      // WHATWG: a single history.go(-diff) call fires at most ONE popstate event.
      state.ignoringPopCount += 1;
      state.overlayDepth = targetDepth;
      try {
        history.go(-diff);
      } catch {
        state.ignoringPopCount = Math.max(0, state.ignoringPopCount - 1);
      }
    }
  }

  window.addEventListener("popstate", () => {
    if (state.ignoringPopCount > 0) {
      state.ignoringPopCount -= 1;
      return;
    }
    if (dialogEl.open && !state.dialogClosing) {
      state.overlayDepth = Math.max(0, state.overlayDepth - 1);
      closeDialog({ fromPopstate: true });
      return;
    }
    if (state.drawerMode === "search" && state.returnToSheet) {
      state.overlayDepth = Math.max(1, state.overlayDepth - 1);
      restoreSheetFromSearch({ fromPopstate: true });
      return;
    }
    if (state.drawerMode) {
      state.overlayDepth = 0;
      closeDrawer({ fromPopstate: true });
    }
  });

  function syncOverlayBackdropState() {
    const hasDrawer = Boolean(state.drawerMode);
    const hasDialog = Boolean(dialogEl.open && !state.dialogClosing);
    document.body.classList.toggle("has-overlay", hasDrawer || hasDialog);
    document.body.classList.toggle("has-drawer", hasDrawer);
    document.body.classList.toggle("has-dialog", hasDialog);
  }

  const supportsToastPopover =
    typeof HTMLElement !== "undefined" && typeof HTMLElement.prototype.showPopover === "function";

  function promoteToastToTopLayer() {
    if (!toastEl || toastEl.hidden) return;
    if (supportsToastPopover) {
      try {
        toastEl.hidePopover();
      } catch {
        // 忽略未处于打开态
      }
      try {
        toastEl.showPopover();
      } catch {
        // 忽略受限环境异常
      }
    } else {
      const targetHost = dialogEl && dialogEl.open && !state.dialogClosing ? dialogEl : document.body;
      if (toastEl.parentElement !== targetHost) {
        targetHost.appendChild(toastEl);
      }
    }
  }

  function showToast(message, actionLabel = "", actionFn = null, duration = 3400) {
    if (state.toastTimer) clearTimeout(state.toastTimer);
    toastText.textContent = message;
    announcer.textContent = message;
    if (actionLabel && typeof actionFn === "function") {
      toastAction.textContent = actionLabel;
      toastAction.hidden = false;
      toastAction.onclick = () => {
        hideToast();
        actionFn();
      };
    } else {
      toastAction.hidden = true;
      toastAction.onclick = null;
    }
    toastClose.hidden = duration === 0;
    toastEl.hidden = false;
    promoteToastToTopLayer();
    requestAnimationFrame(() => toastEl.classList.add("show"));
    if (duration > 0) {
      state.toastTimer = setTimeout(hideToast, duration);
    }
  }

  function hideToast() {
    if (state.toastTimer) clearTimeout(state.toastTimer);
    toastEl.classList.remove("show");
    state.toastTimer = setTimeout(() => {
      try {
        toastEl.hidePopover?.();
      } catch {
        // 忽略异常
      }
      toastEl.hidden = true;
      if (!supportsToastPopover && toastEl.parentElement !== document.body) {
        document.body.appendChild(toastEl);
      }
    }, 250);
  }

  toastClose.addEventListener("click", hideToast);

  function computeFingerprint(data) {
    if (!data) return "";
    const drive = data.drive
      ? `${data.drive.id}:${data.drive.kind}:${data.drive.config?.root || ""}:${data.drive.name}`
      : "";
    const douban = data.douban
      ? `${data.douban.id}:${data.douban.user_id}:${data.douban.nickname || ""}:${data.douban.enabled}:${data.douban.last_poll || 0}:${data.douban.message || ""}`
      : "";
    const tasks = (data.tasks || [])
      .map((t) => `${t.id}:${t.status}:${Math.round(t.progress || 0)}:${t.message || ""}`)
      .join("|");
    const wl = (data.watchlist || [])
      .map((w) => `${w.id}:${w.status}:${w.search_message||""}:${w.task_id || ""}:${w.best_magnet ? 1 : 0}`)
      .join("|");
    const srcs = (data.sources || []).map((s) => `${s.id}:${s.enabled}`).join(",");
    const remoteFlag = `${Boolean(data.remote_password_enabled)}:${Boolean(data.is_external_request)}:${data.lan_url || ""}`;
    return `${data.mode}|${data.baidu?.config?.account}|${data.baidu?.config?.root}|${data.site?.id}|${data.site_message}|${data.has_source}|${data.setup_done}|${remoteFlag}|${drive}|${douban}|${srcs}|${tasks}|${wl}`;
  }

  /* ---------- 数据源构建（4K 精选 & 我的片单） ---------- */

  function matchLocalPoster(title) {
    const s = String(title || "");
    for (const item of LOCAL_POSTER_MATCHERS) {
      if (item.re.test(s)) return item;
    }
    return null;
  }

  function taskStatusRank(status) {
    if (status === "completed") return 4;
    if (["downloading", "downloaded", "submitted", "submitting", "queued"].includes(status)) return 3;
    if (status === "needs_review") return 2;
    if (status === "failed") return 1;
    return 0;
  }

  function showTaskList(d) {
    return d?.mode==="115" || d?.mode==="baidu" || d?.tasks?.some(t=>t.kind==="baidu");
  }

  function taskMaps() {
    const byId = new Map();
    const byHash = new Map();
    const byCleanTitle = new Map();
    for (const t of state.data?.tasks || []) {
      if (t.status === "cancelled") continue;
      byId.set(t.id, t);
      if(t.kind==="baidu") continue;
      if (t.info_hash) {
        const prevH = byHash.get(t.info_hash);
        if (!prevH || taskStatusRank(t.status) > taskStatusRank(prevH.status)) {
          byHash.set(t.info_hash, t);
        }
      }
      const k = cleanMovieTitle(t.title).toLowerCase();
      if (k) {
        const prevT = byCleanTitle.get(k);
        if (!prevT || taskStatusRank(t.status) > taskStatusRank(prevT.status)) {
          byCleanTitle.set(k, t);
        }
      }
    }
    return { byId, byHash, byCleanTitle };
  }

  function buildFeaturedDeck() {
    const is115Mode = state.data?.mode === "115";
    const { byCleanTitle } = taskMaps();
    return FEATURED_FILMS.map((f) => {
      const matchedTask = is115Mode ? byCleanTitle.get(cleanMovieTitle(f.title).toLowerCase()) : null;
      let statusTone = "";
      let metaText = `${f.year} · ${f.spec}`;
      if (is115Mode && matchedTask?.status === "completed") {
        statusTone = "ok";
        metaText = `${f.year} · 已入库 115`;
      } else if (
        is115Mode &&
        matchedTask &&
        ["queued", "submitted", "downloading", "downloaded"].includes(matchedTask.status)
      ) {
        statusTone = "blue";
        metaText = `${f.year} · 正在存 115`;
      }
      return {
        key: f.key,
        title: f.title,
        searchQuery: f.searchQuery,
        year: f.year,
        metaText,
        statusTone,
        poster: f.poster,
        paletteKey: f.paletteKey,
      };
    });
  }

  function buildMineDeck() {
    const d = state.data;
    if (!d) return [];
    const is115Mode = showTaskList(d);
    const items = [];
    const seenTitles = new Set();
    const wlByCleanTitle = new Map();
    const linkedWorks = new Map();
    const useSubjects = d.site || d.baidu || d.tasks?.some(t=>t.kind==="baidu");

    for (const w of d.watchlist || []) {
      const ck = useSubjects ? "subject-"+w.subject_id : cleanMovieTitle(w.title).toLowerCase();
      if (w.task_id) linkedWorks.set(w.task_id,ck);
      if (ck && !wlByCleanTitle.has(ck)) wlByCleanTitle.set(ck, w);
    }

    if (is115Mode) {
      const bestTaskByClean = new Map();
      const orderedKeys = [];
      for (const t of d.tasks || []) {
        if (t.status === "cancelled") continue;
        const clean = cleanMovieTitle(t.title);
        const ck = t.kind==="baidu" ? (t.subject_id ? "subject-"+t.subject_id : "task-"+t.id) :
          (linkedWorks.get(t.id) || clean.toLowerCase());
        if (!bestTaskByClean.has(ck)) {
          orderedKeys.push(ck);
          bestTaskByClean.set(ck, { task: t, clean });
        } else if (taskStatusRank(t.status) > taskStatusRank(bestTaskByClean.get(ck).task.status)) {
          bestTaskByClean.set(ck, { task: t, clean });
        }
      }

      for (const ck of orderedKeys) {
        const { task: t, clean } = bestTaskByClean.get(ck);
        if (seenTitles.has(ck)) continue;
        seenTitles.add(ck);

        const matchedWl = wlByCleanTitle.get(ck);
        const localMatch = matchLocalPoster(t.title);
        const poster =
          matchedWl?.poster || localMatch?.poster || makeFallbackPoster(clean, t.year || matchedWl?.year);

        let statusTone = "ok";
        let statusMeta = "已入库 115";
        if (t.status === "downloading") {
          const pct = Math.round(t.progress || 0);
          statusTone = "blue";
          statusMeta = `正在入库 ${pct}%`;
        } else if (["queued", "submitting", "submitted", "downloaded"].includes(t.status)) {
          statusTone = "blue";
          statusMeta = "正在入库 115";
        } else if (t.status === "failed") {
          statusTone = "";
          statusMeta = "入库失败";
        } else if (t.status === "needs_review") {
          statusTone = "";
          statusMeta = "入库待核对";
        }

        if(t.kind==="baidu") {
          statusMeta=t.message;
          statusTone=t.status==="completed"?"ok":t.status==="queued"?"blue":"";
        }
        const yr = t.year || matchedWl?.year;
        items.push({
          key: `task-${t.id}`,
          taskId: t.id,
          wlId: matchedWl?.id || "",
          cleanKey: ck,
          title: matchedWl?.title || clean,
          searchQuery: clean,
          year: yr,
          metaText: yr ? `${yr} · ${statusMeta}` : statusMeta,
          statusTone,
          poster,
          paletteKey: localMatch?.paletteKey || "",
        });
      }
    }

    const { byId } = taskMaps();
    const subEnabled = Boolean(d.douban?.enabled);
    for (const w of d.watchlist || []) {
      const clean = cleanMovieTitle(w.title);
      const ck = useSubjects ? "subject-"+w.subject_id : clean.toLowerCase();
      if (seenTitles.has(ck)) continue;

      const linkedTask = is115Mode && w.task_id ? byId.get(w.task_id) : null;
      const localMatch = matchLocalPoster(w.title);
      const poster = w.poster || localMatch?.poster || makeFallbackPoster(clean, w.year);

      let statusTone = "";
      let statusMeta = "既往想看";

      if (is115Mode && linkedTask?.status === "completed") {
        statusTone = "ok";
        statusMeta = "已入库 115";
      } else if (w.status === "ready_magnet" && w.best_magnet) {
        const rTag = formatRes(w.best_resolution);
        statusTone = "ok";
        statusMeta = rTag ? `已出 ${rTag} 片源` : "已出高清片源";
      } else if (w.status === "waiting" && subEnabled) {
        statusTone = "blue";
        statusMeta = "自动追更中";
      } else if (!subEnabled) {
        statusTone = "";
        statusMeta = "豆瓣想看";
      }

      items.push({
        key: `wl-${w.id}`,
        wlId: w.id,
        cleanKey: ck,
        title: w.title,
        searchQuery: clean,
        year: w.year,
        metaText: w.year ? `${w.year} · ${statusMeta}` : statusMeta,
        statusTone,
        poster,
        paletteKey: localMatch?.paletteKey || "",
      });
    }

    return items;
  }

  function activeDeckKey() {
    return state.deck === "mine" ? "mine" : "featured";
  }

  function currentDeckItems() {
    return activeDeckKey() === "mine" ? buildMineDeck() : buildFeaturedDeck();
  }

  function wrapIndex(idx, len) {
    if (len <= 0) return 0;
    return ((idx % len) + len) % len;
  }

  /* ---------- 顶栏与克制薄玻璃底栏状态 ---------- */

  function renderTopbarAndDock() {
    const d = state.data;
    if (!d) return;

    const isHome = state.view === "home";
    document.body.classList.toggle("view-home", isHome);
    document.body.classList.toggle("view-setup", !isHome);
    document.body.classList.toggle("is-demo", Boolean(d.demo_mode));
    dockWrap.hidden = !isHome;

    if (state.view === "setup") {
      modePill.hidden = true;
    } else if (d.demo_mode) {
      modePill.hidden = false;
      modeDot.className = "status-dot blue";
      modeLabel.textContent = "在线体验版 · 部署到本机";
      modePill.title = "当前为公开在线体验站 · 点击查看 2 分钟本地与飞牛 NAS 部署命令";
    } else {
      modePill.hidden = false;
      modeDot.className = "status-dot";
      if (d.mode === "baidu") {
        modeDot.classList.add(d.baidu && d.site && !d.site_message ? "ok":"warn");
        modeLabel.textContent=d.baidu && d.site && !d.site_message ? "百度自动入库" : "百度入库待配置";
        modePill.title=d.site_message || d.baidu?.config?.root || "点击配置百度网盘";
      } else if (d.mode === "115") {
        if (d.has_115) {
          modeDot.classList.add("ok");
          const acct = d.drive?.config?.account || d.drive?.name || "115";
          modeLabel.textContent = "115 自动入库";
          modePill.title = `${acct} · 保存到 ${d.drive?.config?.root || "/Cue影音"}`;
        } else {
          modeDot.classList.add("warn");
          modeLabel.textContent = "连接 115";
          modePill.title = "点击扫码连接 115 网盘或切换纯复制磁力";
        }
      } else {
        modeDot.classList.add("blue");
        modeLabel.textContent = "纯复制磁力";
        modePill.title = "当前为纯复制磁力模式 · 点击可连接 115 网盘";
      }
    }

    const runningTasks = (d.tasks || []).filter((t) =>
      ["queued", "submitting", "submitted", "downloading", "downloaded"].includes(t.status)
    );
    const issueTasks = (d.tasks || []).filter((t) => t.status === "failed" || t.status === "paused" || t.status === "needs_review");
    const tasksDot = $(".status-dot", tasksPill);
    if (showTaskList(d) && !d.demo_mode && (runningTasks.length > 0 || issueTasks.length > 0)) {
      tasksPill.hidden = false;
      if (runningTasks.length > 0) {
        if (tasksDot) tasksDot.className = "status-dot blue";
        tasksPillLabel.textContent = `入库中 ${runningTasks.length}`;
      } else {
        if (tasksDot) tasksDot.className = "status-dot warn";
        tasksPillLabel.textContent = `待处理 ${issueTasks.length}`;
      }
    } else {
      tasksPill.hidden = true;
    }

    if (d.demo_mode) {
      syncDoubanTopBtn.textContent = "绑定豆瓣 / 115";
      syncDoubanTopBtn.title = "一行命令部署到你的电脑或飞牛 NAS 即可绑定私人账号";
    } else if (d.douban) {
      const disp = doubanDisplayName(d.douban);
      syncDoubanTopBtn.textContent = "同步豆瓣";
      syncDoubanTopBtn.title = `${disp} (@${d.douban.user_id}) · ${formatRelativeTime(d.douban.last_poll)}`;
    } else {
      syncDoubanTopBtn.textContent = "绑定豆瓣";
      syncDoubanTopBtn.title = "绑定豆瓣账号自动追想看新片";
    }

    const mineTotal = buildMineDeck().length;
    if (mineTotal > 0) {
      mineCountEl.hidden = false;
      mineCountEl.textContent = String(mineTotal);
    } else {
      mineCountEl.hidden = true;
    }

    if (openSheetLabel && openSheetBtn) {
      if (showTaskList(d)) {
        openSheetLabel.textContent = "列表 / 任务";
        openSheetBtn.title = "查看豆瓣想看列表与网盘入库任务";
      } else {
        openSheetLabel.textContent = "列表";
        openSheetBtn.title = "查看想看片单列表";
      }
    }

    const isFeatured = activeDeckKey() === "featured";
    tabFeatured.classList.toggle("active", isFeatured);
    tabFeatured.setAttribute("aria-selected", String(isFeatured));
    tabMine.classList.toggle("active", !isFeatured);
    tabMine.setAttribute("aria-selected", String(!isFeatured));
  }

  function computeHeroSubtitle() {
    const d = state.data;
    if (!d) return "";
    if (activeDeckKey() === "mine") {
      const wl = d.watchlist || [];
      const wlCount = wl.length;
      if (showTaskList(d)) {
        const completedCount = (d.tasks || []).filter((t) => t.status === "completed").length;
        if (d.douban) {
          return `${doubanDisplayName(d.douban)} 的豆瓣想看 ${wlCount} 部 · 已入库 ${completedCount} 部`;
        }
        if (completedCount > 0) {
          return `我的片库 · 已入库 ${completedCount} 部`;
        }
        return "绑定豆瓣或存入影片后，你的私人海报墙会自动呈现在这里";
      }
      // 纯复制磁力模式：绝不显示任何 "115 网盘 0 部" 字样
      if (d.douban) {
        const readyCount = wl.filter((w) => w.status === "ready_magnet" && w.best_magnet).length;
        const waitingCount = wl.filter((w) => w.status === "waiting").length;
        const suffix =
          readyCount > 0
            ? ` · 已出高清磁力 ${readyCount} 部`
            : waitingCount > 0
              ? ` · 自动追更 ${waitingCount} 部`
              : "";
        return `${doubanDisplayName(d.douban)} 的豆瓣想看 ${wlCount} 部${suffix}`;
      }
      return "绑定豆瓣账号后，你在豆瓣点「想看」的电影会自动呈现在这里";
    }
    if (d.mode === "baidu") return d.site_message || "在豆瓣点「想看」，自动选片转存到百度网盘";
    if (d.mode === "115") {
      return d.has_115
        ? "在豆瓣点一下「想看」，自动收 4K / 1080P 高清片存入 115 网盘"
        : "点海报即刻搜 4K 高清片；连接 115 后可全自动离线入库";
    }
    return "点任意海报即刻搜 4K / 1080P 高清片源，一键复制磁力链";
  }

  /* ---------- 120Hz 连续浮点弹簧 + 三段式出场编舞引擎 ---------- */

  function createVirtualCardEl(vIdx, item) {
    const el = document.createElement("article");
    el.className = "cf-card";
    el.dataset.vidx = String(vIdx);
    el.dataset.key = item.key;
    el.setAttribute("role", "button");
    el.setAttribute("aria-label", `${item.title}，${item.metaText}`);

    const charLen = Array.from(String(item.title || "")).length;
    const sizeClass = charLen > 12 ? "is-long" : charLen > 8 ? "is-mid" : "";
    const dotHtml =
      item.statusTone === "ok"
        ? `<span class="cf-inline-dot" aria-hidden="true"></span>`
        : item.statusTone === "blue"
          ? `<span class="cf-inline-dot blue" aria-hidden="true"></span>`
          : "";

    el.innerHTML = `
      <img class="cf-poster" src="${esc(item.poster)}" alt="${esc(item.title)}" decoding="async" />
      <div class="cf-scrim" aria-hidden="true"></div>
      <div class="cf-overlay-text">
        <h2 class="cf-card-title ${sizeClass}">${esc(item.title)}</h2>
        <div class="cf-card-meta num">${dotHtml}<span class="cf-meta-span">${esc(item.metaText)}</span></div>
      </div>
      <div class="cf-shade" aria-hidden="true"></div>
    `;

    const img = $(".cf-poster", el);
    const entry = {
      el,
      img,
      scrim: $(".cf-scrim", el),
      text: $(".cf-overlay-text", el),
      titleEl: $(".cf-card-title", el),
      metaEl: $(".cf-card-meta", el),
      shade: $(".cf-shade", el),
      itemKey: item.key,
      currentItem: item,
    };

    img.addEventListener("error", () => {
      if (!el.isConnected) return;
      const cur = entry.currentItem || item;
      const fb = makeFallbackPoster(cur.title, cur.year);
      if (img.src !== fb) img.src = fb;
    });

    return entry;
  }

  function patchVirtualCardContent(entry, item) {
    entry.currentItem = item;
    if (entry.itemKey !== item.key) {
      entry.itemKey = item.key;
      entry.el.dataset.key = item.key;
      entry.img.src = item.poster;
      entry.img.alt = item.title;
    }
    entry.el.setAttribute("aria-label", `${item.title}，${item.metaText}`);
    const charLen = Array.from(String(item.title || "")).length;
    const sizeClass = charLen > 12 ? "is-long" : charLen > 8 ? "is-mid" : "";
    entry.titleEl.className = `cf-card-title ${sizeClass}`.trim();
    if (entry.titleEl.textContent !== item.title) {
      entry.titleEl.textContent = item.title;
    }
    const dotHtml =
      item.statusTone === "ok"
        ? `<span class="cf-inline-dot" aria-hidden="true"></span>`
        : item.statusTone === "blue"
          ? `<span class="cf-inline-dot blue" aria-hidden="true"></span>`
          : "";
    entry.metaEl.innerHTML = `${dotHtml}<span class="cf-meta-span">${esc(item.metaText)}</span>`;
  }

  function applyAmbientForItem(item, imgEl, immediate = false) {
    if (!item) return;
    const dur = immediate ? 0 : 1100;
    if (item.paletteKey && PALETTES[item.paletteKey]) {
      AmbientField.transitionTo(PALETTES[item.paletteKey], dur);
      return;
    }
    if (state.paletteCache.has(item.poster)) {
      AmbientField.transitionTo(state.paletteCache.get(item.poster), dur);
      return;
    }
    if (imgEl && imgEl.complete && imgEl.naturalWidth > 0) {
      const pal = samplePaletteFromImage(imgEl, item.poster);
      AmbientField.transitionTo(pal, dur);
    } else if (imgEl) {
      imgEl.addEventListener(
        "load",
        () => {
          if (state.phys.activeCenterKey === item.key) {
            const pal = samplePaletteFromImage(imgEl, item.poster);
            AmbientField.transitionTo(pal, 1100);
          }
        },
        { once: true }
      );
    }
  }

  function evaluateChoreography(now) {
    const p = state.phys;
    if (p.choreoMode === "done") {
      p.rise = 1;
      p.spread = 1;
      p.depth3d = 1;
      return false;
    }

    const elapsed = Math.max(0, now - p.choreoStart);

    if (p.choreoMode === "intro") {
      const tRise = clamp(elapsed / 430, 0, 1);
      const tSpread = clamp((elapsed - 610) / 770, 0, 1);
      const t3d = clamp((elapsed - 720) / 860, 0, 1);

      p.rise = easeRiseOut(tRise);
      p.spread = easeSlowFastSlow(tSpread);
      p.depth3d = easeSlowFastSlow(t3d);

      if (elapsed >= 1590) {
        p.choreoMode = "done";
        p.rise = 1;
        p.spread = 1;
        p.depth3d = 1;
        return false;
      }
      return true;
    }

    if (p.choreoMode === "switch") {
      const tRise = clamp(elapsed / 320, 0, 1);
      const tSpread = clamp(elapsed / 680, 0, 1);
      const t3d = clamp((elapsed - 75) / 705, 0, 1);

      p.rise = 0.8 + 0.2 * easeRiseOut(tRise);
      p.spread = 0.08 + 0.92 * easeSlowFastSlow(tSpread);
      p.depth3d = easeSlowFastSlow(t3d);

      if (elapsed >= 790) {
        p.choreoMode = "done";
        p.rise = 1;
        p.spread = 1;
        p.depth3d = 1;
        return false;
      }
      return true;
    }

    return false;
  }

  function renderStageFrame() {
    const track = $("#cf-track");
    if (!track) return;
    const items = currentDeckItems();
    const len = items.length;
    if (!len) return;

    const p = state.phys;
    // len >= 8 才开启循环，且循环窗口收紧在 ±3（共 7 张可见卡 < 8），物理级杜绝同一部电影在舞台左右两端同时出现克隆穿帮
    const circular = len >= 8;

    let renderPos = p.pos;
    if (!circular) {
      if (renderPos < 0) {
        renderPos = -Math.log1p(-renderPos * 2.2) / 2.6;
      } else if (renderPos > len - 1) {
        const over = renderPos - (len - 1);
        renderPos = len - 1 + Math.log1p(over * 2.2) / 2.6;
      }
    }

    const centerRound = Math.round(renderPos);
    const wingSpan = circular ? 3 : 4;
    const minV = circular ? centerRound - wingSpan : Math.max(0, centerRound - wingSpan);
    const maxV = circular ? centerRound + wingSpan : Math.min(len - 1, centerRound + wingSpan);

    for (const [vIdx, entry] of p.mountedByVIdx.entries()) {
      if (vIdx < minV || vIdx > maxV) {
        if (entry.img && !entry.img.complete) {
          entry.img.removeAttribute("src");
        }
        entry.el.remove();
        p.mountedByVIdx.delete(vIdx);
      }
    }

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let centerGap = 156;
    let wingStep = 112;
    if (vh <= 560) {
      centerGap = 78;
      wingStep = 52;
    } else if (vw <= 520) {
      centerGap = 90;
      wingStep = 64;
    } else if (vw <= 860) {
      centerGap = 122;
      wingStep = 86;
    } else if (vw <= 1160) {
      centerGap = 138;
      wingStep = 98;
    }

    const { rise, spread, depth3d } = p;
    const sideReveal = clamp(spread / 0.2, 0, 1);

    let centerEntry = null;
    let centerItem = null;
    const nearestIdx = circular ? wrapIndex(centerRound, len) : clamp(centerRound, 0, len - 1);
    const centerMatchVIdx = circular ? centerRound : clamp(centerRound, minV, maxV);

    for (let vIdx = minV; vIdx <= maxV; vIdx++) {
      const realIdx = circular ? wrapIndex(vIdx, len) : vIdx;
      const item = items[realIdx];
      let entry = p.mountedByVIdx.get(vIdx);
      if (!entry) {
        entry = createVirtualCardEl(vIdx, item);
        track.appendChild(entry.el);
        p.mountedByVIdx.set(vIdx, entry);
      } else {
        patchVirtualCardContent(entry, item);
      }

      const d = vIdx - renderPos;
      const ad = Math.abs(d);

      const fullX = Math.tanh(d * 1.62) * centerGap + d * wingStep;
      const fullZ = (1 / (1 + d * d * 2.15)) * 86 - ad * 44;
      const fullRy = -Math.tanh(d * 1.45) * 26.5;
      const fullScale = 0.64 + 0.36 / (1 + d * d * 0.46);
      const flatScale = 0.85 + 0.15 / (1 + d * d * 0.35);

      const x = fullX * spread;
      const y = (1 - rise) * 140 + (1 - 1 / (1 + d * d * 0.8)) * 5 * depth3d;
      const z = fullZ * depth3d;
      const ry = fullRy * depth3d;
      const s = (flatScale + (fullScale - flatScale) * depth3d) * (0.91 + 0.09 * rise);

      const distAlpha =
        ad <= 2.2
          ? 1 - ad * 0.13
          : Math.max(0, (1 - 2.2 * 0.13) * (1 - (ad - 2.2) / 0.92));

      const heroWeight = clamp(1 - (ad - 0.15) / 0.45, 0, 1);
      const choreoAlpha = heroWeight * clamp(rise * 1.35, 0, 1) + (1 - heroWeight) * sideReveal;
      const alpha = clamp(distAlpha * choreoAlpha, 0, 1);

      const textAlpha = clamp((1 - Math.pow(ad / 0.54, 1.55)) * clamp(rise * 1.2, 0, 1), 0, 1);
      const scrimAlpha = (0.22 + 0.78 * textAlpha) * clamp(rise * 1.2, 0, 1);
      const shadeAlpha = Math.min(0.42, ad * 0.135) * depth3d;

      entry.el.style.transform = `translate3d(calc(-50% + ${x.toFixed(2)}px), calc(-50% + ${y.toFixed(2)}px), ${z.toFixed(2)}px) rotateY(${ry.toFixed(2)}deg) scale(${s.toFixed(4)})`;
      entry.el.style.opacity = alpha.toFixed(3);
      entry.el.style.zIndex = String(Math.round(100 - ad * 20));
      entry.el.style.pointerEvents = alpha < 0.06 ? "none" : "auto";
      entry.el.classList.toggle("is-center", ad < 0.36);

      entry.text.style.opacity = textAlpha.toFixed(3);
      entry.text.style.transform = `translate3d(0, ${((1 - textAlpha) * 6).toFixed(2)}px, 0)`;
      entry.scrim.style.opacity = scrimAlpha.toFixed(3);
      entry.shade.style.opacity = shadeAlpha.toFixed(3);

      if (vIdx === centerMatchVIdx) {
        centerEntry = entry;
        centerItem = item;
      }
    }

    if (
      centerItem &&
      (p.activeCenterKey !== centerItem.key || p.activeCenterIdx !== nearestIdx || p.activeDeckLen !== len)
    ) {
      const firstInit = p.activeCenterIdx === -1;
      const keyOrIdxChanged = p.activeCenterKey !== centerItem.key || p.activeCenterIdx !== nearestIdx;
      p.activeCenterIdx = nearestIdx;
      p.activeCenterKey = centerItem.key;
      p.activeDeckLen = len;
      state.savedPosByDeck[activeDeckKey()] = nearestIdx;

      const whisperEl = $("#stage-whisper");
      if (whisperEl) {
        whisperEl.textContent = `点击中心海报搜 4K 片源  ·  ${nearestIdx + 1} / ${len}`;
      }
      if (keyOrIdxChanged) {
        applyAmbientForItem(centerItem, centerEntry?.img, firstInit);
      }
    }
  }

  function stepPhysicsFrame(now) {
    const p = state.phys;
    const rawDt = p.lastTs ? (now - p.lastTs) / 1000 : 1 / 60;
    p.lastTs = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.032);

    const choreoRunning = evaluateChoreography(now);

    const stiffness = p.isDragging ? 620 : 168;
    const damping = p.isDragging ? 48 : 26.2;

    const half = dt * 0.5;
    for (let s = 0; s < 2; s++) {
      const force = (p.target - p.pos) * stiffness - p.vel * damping;
      p.vel += force * half;
      p.pos += p.vel * half;
    }

    const settled = !p.isDragging && Math.abs(p.target - p.pos) < 0.0004 && Math.abs(p.vel) < 0.001;
    if (settled) {
      p.pos = p.target;
      p.vel = 0;
    }

    renderStageFrame();

    if (!settled || choreoRunning) {
      p.rafId = requestAnimationFrame(stepPhysicsFrame);
    } else {
      p.rafId = 0;
      p.lastTs = 0;
      prefetchSettledNeighbors();
    }
  }

  function prefetchSettledNeighbors() {
    const items = currentDeckItems();
    const len = items.length;
    if (len <= 8) return;
    const circular = len >= 8;
    const centerRound = Math.round(state.phys.pos);
    for (const offset of [-5, -4, 4, 5]) {
      const vIdx = centerRound + offset;
      if (!circular && (vIdx < 0 || vIdx >= len)) continue;
      const realIdx = circular ? wrapIndex(vIdx, len) : vIdx;
      const poster = items[realIdx]?.poster;
      if (!poster || poster.startsWith("data:") || state.prefetchedPosters.has(poster)) continue;
      if (state.prefetchedPosters.size >= 48) {
        const oldest = state.prefetchedPosters.values().next().value;
        state.prefetchedPosters.delete(oldest);
      }
      state.prefetchedPosters.add(poster);
      const img = new Image();
      img.decoding = "async";
      img.src = poster;
    }
  }

  function wakePhysics() {
    const p = state.phys;
    if (!p.rafId && state.view === "home" && currentDeckItems().length > 0) {
      p.lastTs = 0;
      p.rafId = requestAnimationFrame(stepPhysicsFrame);
    }
  }

  function clampTargetIfNonCircular(t) {
    const items = currentDeckItems();
    if (items.length > 0 && items.length < 8) {
      return clamp(t, 0, items.length - 1);
    }
    return t;
  }

  function clearMountedStageCards() {
    const p = state.phys;
    for (const entry of p.mountedByVIdx.values()) {
      if (entry.img && !entry.img.complete) {
        entry.img.removeAttribute("src");
      }
      entry.el.remove();
    }
    p.mountedByVIdx.clear();
  }

  function startChoreography(mode, initialIndex) {
    const p = state.phys;
    if (p.wheelSnapTimer) {
      clearTimeout(p.wheelSnapTimer);
      p.wheelSnapTimer = null;
    }
    clearMountedStageCards();
    p.pos = initialIndex;
    p.target = initialIndex;
    p.vel = 0;
    p.activeCenterIdx = -1;
    p.activeCenterKey = "";
    p.activeDeckLen = -1;
    p.choreoMode = mode;
    p.choreoStart = performance.now();

    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      p.choreoMode = "done";
      p.rise = 1;
      p.spread = 1;
      p.depth3d = 1;
    } else {
      evaluateChoreography(p.choreoStart);
    }
    renderStageFrame();
    wakePhysics();
  }

  function nudgeTargetBy(deltaCards) {
    const p = state.phys;
    const base = Math.round(p.target);
    p.target = clampTargetIfNonCircular(base + deltaCards);
    wakePhysics();
  }

  /* ---------- 主舞台视图与手势绑定 ---------- */

  function syncMineDefaultIndexIfNeeded() {
    const mineLen = buildMineDeck().length;
    if (!state.mineInitialized || (state.lastMineLen <= 0 && mineLen > 0) || (state.lastMineLen < 8 && mineLen !== state.lastMineLen)) {
      state.savedPosByDeck.mine = defaultDeckIndex(mineLen);
      state.mineInitialized = true;
    }
    state.lastMineLen = mineLen;
  }

  function renderMineEmptyStageHtml() {
    const d = state.data;
    if (d?.demo_mode) {
      return `
        <div class="mine-empty-stage">
          <h2 class="mine-empty-title">在你的设备上开启私人片单与自动入库</h2>
          <p class="mine-empty-desc">当前为公开在线体验站（可直接搜片并复制 4K 磁力）。一行命令部署到你的电脑或飞牛 NAS 后，即可扫码绑定 115 与豆瓣「想看」24 小时自动入库，登录态 100% 保存在你本地。</p>
          <div class="mine-empty-actions">
            <button type="button" class="primary btn-sm" data-action="open-settings-douban">两分钟部署到本机</button>
            <button type="button" class="ghost btn-sm" data-action="switch-deck" data-deck="featured">返回 4K 精选</button>
          </div>
        </div>
      `;
    }
    const hasDouban = Boolean(d?.douban);
    if (hasDouban) {
      return `
        <div class="mine-empty-stage">
          <h2 class="mine-empty-title">豆瓣想看片单暂无公开影片</h2>
          <p class="mine-empty-desc">在豆瓣把想看的电影标记为「想看」，点右上角同步豆瓣即可自动出现在舞台上。</p>
          <div class="mine-empty-actions">
            <button type="button" class="primary btn-sm" data-action="top-douban">立即同步豆瓣</button>
            <button type="button" class="ghost btn-sm" data-action="switch-deck" data-deck="featured">浏览 4K 精选</button>
          </div>
        </div>
      `;
    }
    return `
      <div class="mine-empty-stage">
        <h2 class="mine-empty-title">还没有绑定你的豆瓣想看</h2>
        <p class="mine-empty-desc">粘贴豆瓣个人主页链接或 ID，以后在手机豆瓣点一下「想看」，自动帮你盯紧 4K 高清片源。</p>
        <div class="mine-empty-actions">
          <button type="button" class="primary btn-sm" data-action="open-settings-douban">绑定豆瓣账号</button>
          <button type="button" class="ghost btn-sm" data-action="switch-deck" data-deck="featured">返回 4K 精选</button>
        </div>
      </div>
    `;
  }

  function renderHomeView({ animate = true, choreo = "intro" } = {}) {
    const d = state.data;
    if (!d) return;

    syncMineDefaultIndexIfNeeded();

    const hasSources = Boolean(d.site || d.has_source || (d.sources || []).length > 0);
    const noticeHtml = !hasSources && !d.demo_mode
      ? `<button type="button" class="hero-notice-btn" data-action="open-settings-advanced">尚未配置片源接口 · 点击接入 ›</button>`
      : "";

    const deckKey = activeDeckKey();
    const items = currentDeckItems();
    const isEmptyMine = deckKey === "mine" && items.length === 0;

    contentEl.innerHTML = `
      <div class="home-canvas">
        <header class="hero-header">
          <h1 class="hero-title">想看电影？Cue 一下就好</h1>
          <p class="hero-sub" id="hero-sub">${esc(computeHeroSubtitle())}</p>
          ${noticeHtml}
        </header>

        ${
          isEmptyMine
            ? renderMineEmptyStageHtml()
            : `
          <section class="cf-viewport" id="cf-viewport" aria-label="电影海报 Cover Flow 舞台">
            <div class="cf-track" id="cf-track"></div>
          </section>

          <button type="button" class="stage-whisper num" id="stage-whisper" data-action="cue-center">点击中心海报搜 4K 片源</button>
        `
        }
      </div>
    `;

    renderTopbarAndDock();

    if (!isEmptyMine) {
      bindCoverFlowGestures();
      const fallbackIdx = defaultDeckIndex(items.length);
      const savedIdx = state.savedPosByDeck[deckKey];
      const startIdx = wrapIndex(savedIdx !== undefined ? savedIdx : fallbackIdx, items.length);
      startChoreography(animate ? choreo : "done", startIdx);
    } else {
      clearMountedStageCards();
      AmbientField.transitionTo(PALETTES.dune2, 900);
    }

    if (animate) {
      contentEl.classList.remove("entering");
      void contentEl.offsetWidth;
      contentEl.classList.add("entering");
      setTimeout(() => contentEl.classList.remove("entering"), 1200);
    }
  }

  function bindCoverFlowGestures() {
    const viewport = $("#cf-viewport");
    if (!viewport) return;

    viewport.addEventListener(
      "wheel",
      (e) => {
        if (state.drawerMode || dialogEl.open) return;
        const dominant = Math.abs(e.deltaX) >= Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        if (Math.abs(dominant) < 1.5) return;
        e.preventDefault();

        const p = state.phys;
        const isDiscreteWheel = e.deltaMode === 1 || (Math.abs(e.deltaX) === 0 && Math.abs(e.deltaY) >= 48);

        if (isDiscreteWheel && !p.wheelSnapTimer) {
          const step = dominant > 0 ? 1 : -1;
          p.target = clampTargetIfNonCircular(Math.round(p.target) + step);
          wakePhysics();
          p.wheelSnapTimer = setTimeout(() => {
            p.wheelSnapTimer = null;
          }, 95);
          return;
        }

        const cardDelta = clamp(dominant / 230, -1.25, 1.25);
        p.target = clampTargetIfNonCircular(p.target + cardDelta);
        wakePhysics();

        if (p.wheelSnapTimer) clearTimeout(p.wheelSnapTimer);
        p.wheelSnapTimer = setTimeout(() => {
          p.wheelSnapTimer = null;
          const projected = p.target + clamp(p.vel * 0.08, -0.45, 0.45);
          p.target = clampTargetIfNonCircular(Math.round(projected));
          wakePhysics();
        }, 130);
      },
      { passive: false }
    );

    viewport.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || state.drawerMode || dialogEl.open) return;
      const now = performance.now();
      if (state.phys.wheelSnapTimer) {
        clearTimeout(state.phys.wheelSnapTimer);
        state.phys.wheelSnapTimer = null;
      }
      state.drag = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        anchorPos: state.phys.pos,
        dragging: false,
        samples: [{ x: e.clientX, t: now }],
      };
    });

    viewport.addEventListener("pointermove", (e) => {
      const dr = state.drag;
      if (!dr || e.pointerId !== dr.pointerId) return;
      const dx = e.clientX - dr.startX;
      const dy = e.clientY - dr.startY;
      const now = performance.now();

      if (!dr.dragging) {
        if (Math.abs(dx) > 7 && Math.abs(dx) > Math.abs(dy) * 1.1) {
          dr.dragging = true;
          state.phys.isDragging = true;
          viewport.classList.add("is-dragging");
          try {
            viewport.setPointerCapture(e.pointerId);
          } catch {
            // 忽略捕获异常
          }
        } else {
          return;
        }
      }

      dr.samples.push({ x: e.clientX, t: now });
      while (dr.samples.length > 6 && now - dr.samples[0].t > 95) {
        dr.samples.shift();
      }

      const pxPerCard = window.innerWidth <= 600 ? 155 : 215;
      let nextTarget = dr.anchorPos - dx / pxPerCard;
      const items = currentDeckItems();
      if (items.length > 0 && items.length < 8) {
        if (nextTarget < 0) nextTarget *= 0.32;
        else if (nextTarget > items.length - 1) {
          nextTarget = items.length - 1 + (nextTarget - (items.length - 1)) * 0.32;
        }
      }
      state.phys.target = nextTarget;
      wakePhysics();
    });

    const finishPointerDrag = (e) => {
      const dr = state.drag;
      if (!dr || (e.pointerId !== undefined && e.pointerId !== dr.pointerId)) return;
      state.drag = null;
      viewport.classList.remove("is-dragging");

      if (!dr.dragging) return;
      state.phys.isDragging = false;
      state.suppressClickUntil = performance.now() + 260;

      const now = performance.now();
      const first = dr.samples[0];
      const last = dr.samples[dr.samples.length - 1];
      const dtSec = Math.max(0.016, (now - first.t) / 1000);
      const pxPerCard = window.innerWidth <= 600 ? 155 : 215;
      const vxCards = dtSec < 0.18 ? -(last.x - first.x) / pxPerCard / dtSec : 0;
      const clampedVx = clamp(vxCards, -9, 9);

      state.phys.vel = clampedVx;
      const throwDelta = clamp(clampedVx * 0.22, -3, 3);
      const snapped = Math.round(state.phys.pos + throwDelta);
      state.phys.target = clampTargetIfNonCircular(snapped);
      wakePhysics();
    };

    viewport.addEventListener("pointerup", finishPointerDrag);
    viewport.addEventListener("pointercancel", finishPointerDrag);
    if (state._globalDragCleanup) {
      window.removeEventListener("pointerup", state._globalDragCleanup);
      window.removeEventListener("blur", state._globalDragCleanup);
    }
    state._globalDragCleanup = (ev) => finishPointerDrag(ev || {});
    window.addEventListener("pointerup", state._globalDragCleanup);
    window.addEventListener("blur", state._globalDragCleanup);

    viewport.addEventListener("click", (e) => {
      if (performance.now() < state.suppressClickUntil) return;
      let cardEl = e.target.closest(".cf-card");
      if (!cardEl && typeof e.clientX === "number") {
        let bestZ = -1;
        for (const entry of state.phys.mountedByVIdx.values()) {
          const el = entry.el;
          if (!el || parseFloat(el.style.opacity || "0") < 0.08) continue;
          const r = el.getBoundingClientRect();
          if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) {
            const z = parseInt(el.style.zIndex || "0", 10) || 0;
            if (z > bestZ) {
              bestZ = z;
              cardEl = el;
            }
          }
        }
      }
      if (!cardEl) return;
      const clickedVIdx = Number(cardEl.dataset.vidx);
      if (Number.isNaN(clickedVIdx)) return;

      const dist = clickedVIdx - state.phys.pos;
      if (Math.abs(dist) > 0.36) {
        state.phys.target = clampTargetIfNonCircular(clickedVIdx);
        wakePhysics();
        return;
      }
      cueCenterFilm();
    });
  }

  function cueCenterFilm() {
    const items = currentDeckItems();
    if (!items.length) return;
    const rounded = Math.round(state.phys.pos);
    const idx = items.length >= 8 ? wrapIndex(rounded, items.length) : clamp(rounded, 0, items.length - 1);
    const item = items[idx];
    if (!item) return;
    const q = item.searchQuery || cleanMovieTitle(item.title);
    state.returnToSheet = null;
    if (searchInput) {
      searchInput.value = q;
      state.searchFilledFromCard = true;
      syncSearchInputDecor();
    }
    runSearch(q, item.wlId && state.data?.watchlist?.find(w=>w.id===item.wlId));
  }

  window.addEventListener("resize", () => {
    if (state.view === "home") renderStageFrame();
  });

  /* ---------- 丝滑进出浮层抽屉（保滚动位置刷新 + 返回列表闭环） ---------- */

  function renderWatchlistFilterTopInnerHtml(d) {
    const wl = d?.watchlist || [];
    const sub = d?.douban;
    if (!sub) return "";
    const baselineCount = wl.filter((w) => w.status === "baseline" || w.status === "needs_review").length;
    const watchAllBtn =
      baselineCount > 0
        ? `<button type="button" class="text-link" data-action="watch-all-baseline">全部纳入追更 (${baselineCount})</button>`
        : "";
    return `
      <span class="help">${esc(doubanDisplayName(sub))} · ${formatRelativeTime(sub.last_poll)} · 共 ${wl.length} 部</span>
      <div class="row-actions">
        ${watchAllBtn}
        <button type="button" class="text-link" data-action="sync-douban" data-sid="${esc(sub.id)}">立即同步</button>
        <button type="button" class="text-link muted" data-action="open-settings-douban">设置</button>
      </div>
    `;
  }

  function updateDrawerHtmlPreservingScroll(html) {
    const activeFilter = document.activeElement?.id === "sheet-filter-input";
    if (
      activeFilter &&
      state.drawerMode === "sheet" &&
      (state.data?.mode !== "115" || state.sheetTab !== "tasks") &&
      state.data?.douban &&
      !state.data?.demo_mode
    ) {
      if (state.isFilterComposing) {
        state.pendingSheetRefresh = true;
        return;
      }
      // 原地更新列表与顶部计数栏，绝不销毁聚焦中的 <input> 节点防止 iOS Safari 软键盘塌陷收起
      const slot = $("#sheet-list-slot", drawerContent);
      const topBar = $(".sheet-filter-top", drawerContent);
      if (slot) {
        slot.innerHTML = renderWatchlistRowsHtml(false);
        if (topBar) topBar.innerHTML = renderWatchlistFilterTopInnerHtml(state.data);
        const inp = $("#sheet-filter-input", drawerContent);
        if (inp) {
          inp.placeholder = `在 ${(state.data.watchlist || []).length} 部想看片单中快速搜索片名或年份...`;
        }
        return;
      }
    }

    const oldBody = $(".drawer-body", drawerContent);
    const prevScroll = oldBody ? oldBody.scrollTop : 0;
    const selStart = activeFilter ? document.activeElement.selectionStart : null;
    const selEnd = activeFilter ? document.activeElement.selectionEnd : null;

    drawerContent.innerHTML = html;

    const newBody = $(".drawer-body", drawerContent);
    if (newBody && prevScroll > 0) {
      newBody.scrollTop = prevScroll;
    }
    if (activeFilter) {
      const nextInput = $("#sheet-filter-input", drawerContent);
      if (nextInput) {
        nextInput.focus({ preventScroll: true });
        if (selStart !== null && selEnd !== null) {
          try {
            nextInput.setSelectionRange(selStart, selEnd);
          } catch {
            // 忽略不支持的光标设置
          }
        }
      }
    }
  }

  function openDrawerWithMode(mode, html, { historyDepth = 1 } = {}) {
    if (state.drawerClosingTimer) {
      clearTimeout(state.drawerClosingTimer);
      state.drawerClosingTimer = null;
    }
    drawerBackdrop.classList.remove("is-closing");
    state.drawerMode = mode;
    drawerContent.innerHTML = html;
    drawerBackdrop.hidden = false;
    pushOverlayHistory(historyDepth);
    syncOverlayBackdropState();
  }

  function cancelActiveSearch() {
    state.sitePane = null;
    state.searchSeq += 1;
    if (state.searchAbort) {
      state.searchAbort.abort();
      state.searchAbort = null;
    }
    if (state.prewarmAbort) {
      state.prewarmAbort.abort();
      state.prewarmAbort = null;
    }
    state.waitingCopyRids.clear();
    state.searching = false;
  }

  function clearAutoFilledSearchIfNeeded() {
    if (state.searchFilledFromCard && searchInput) {
      searchInput.value = "";
      state.searchFilledFromCard = false;
      syncSearchInputDecor();
    }
  }

  function restoreSheetFromSearch({ fromPopstate = false } = {}) {
    const snap = state.returnToSheet;
    state.returnToSheet = null;
    cancelActiveSearch();
    clearAutoFilledSearchIfNeeded();
    if (!fromPopstate && state.overlayDepth > 1) {
      popOverlayHistoryTo(1);
    }
    state.sheetTab = snap?.tab || "watchlist";
    state.sheetFilter = snap?.filter || "";
    state.drawerMode = "sheet";
    drawerContent.innerHTML = renderSheetDrawerHtml(false);
    const body = $(".drawer-body", drawerContent);
    if (body && snap?.scrollTop) {
      body.scrollTop = snap.scrollTop;
    }
    syncOverlayBackdropState();
  }

  function closeDrawer({ fromPopstate = false, keepHistory = false } = {}) {
    if (!state.drawerMode && drawerBackdrop.hidden) return;
    const wasSearch = state.drawerMode === "search";
    if (wasSearch) {
      cancelActiveSearch();
      clearAutoFilledSearchIfNeeded();
    }
    state.returnToSheet = null;
    state.drawerMode = "";
    const hasOpenDialog = Boolean(dialogEl.open && !state.dialogClosing);
    if (!fromPopstate && !keepHistory && state.overlayDepth > 0 && !hasOpenDialog) {
      popOverlayHistoryTo(0);
    }
    syncOverlayBackdropState();
    drawerBackdrop.classList.add("is-closing");
    if (state.drawerClosingTimer) clearTimeout(state.drawerClosingTimer);
    state.drawerClosingTimer = setTimeout(() => {
      drawerBackdrop.classList.remove("is-closing");
      drawerBackdrop.hidden = true;
      drawerContent.innerHTML = "";
      state.drawerClosingTimer = null;
    }, 330);
  }

  function getProcessedSearchItems() {
    const res = state.searchResults;
    const itemsAll = res?.items || [];
    const seenKeys = new Set();
    const deduped = [];
    for (const it of itemsAll) {
      if (it?.magnet && !it.info_hash) {
        const h = extractMagnetHash(it.magnet);
        if (h) it.info_hash = h;
      }
      const k = (it.info_hash || it.ref || it.path || `${it.name || it.title}|${it.size || ""}` || it.id || "")
        .trim()
        .toLowerCase();
      if (!k || seenKeys.has(k)) continue;
      seenKeys.add(k);
      deduped.push(it);
    }
    const sorted = sortSearchItems(deduped, state.query);
    const filtered = sorted.filter((it) => {
      const r = effectiveResolution(it);
      if (state.filterRes === "2160") return r >= 2160;
      if (state.filterRes === "1080") return r >= 1080 && r < 2160;
      return true;
    });
    return { deduped: sorted, filtered };
  }

  function renderSearchDrawerHtml(animateRows = false) {
    const res = state.searchResults;
    const headTitle = `“${esc(state.query)}” 的高清片源`;
    const backBtnHtml = state.returnToSheet
      ? `<button type="button" class="drawer-back-btn" data-action="back-to-sheet">‹ 返回列表</button>`
      : "";

    if (state.searching && !state.sitePane) {
      return `
        <div class="drawer-head">
          <div class="drawer-head-left">
            ${backBtnHtml}
            <h2 class="drawer-title" id="drawer-title">${headTitle}</h2>
            <span class="drawer-sub">正在检索全网 4K / 1080P 片源...</span>
          </div>
          <button type="button" class="icon-close" data-action="close-drawer" aria-label="关闭搜索结果">×</button>
        </div>
        <div class="drawer-body">
          <div class="empty-row">正在连接云端片源网关查找高清版本，请稍候...</div>
        </div>
      `;
    }

    const mode = state.data?.mode || "magnet";
    const has115 = Boolean(state.data?.has_115);
    const { deduped, filtered } = getProcessedSearchItems();
    const { byId: tasksById, byHash: tasksByHash } = taskMaps();

    const rows = filtered
      .map((it) => {
        const resLabel = formatRes(effectiveResolution(it));
        const sz = formatBytes(it.size) || extractSizeFromName(it.name);
        const featTags = extractFeatureTags(it.name);

        const badges = [];
        if (resLabel === "4K") {
          badges.push(`<span class="badge gold">4K UHD</span>`);
        } else if (resLabel) {
          badges.push(`<span class="badge blue">${esc(resLabel)}</span>`);
        }
        for (const tg of featTags) {
          badges.push(`<span class="badge ${tg.cls ? esc(tg.cls) : ""}">${esc(tg.text)}</span>`);
        }
        if (sz) badges.push(`<span class="num">${esc(sz)}</span>`);
        if (it.year) badges.push(`<span class="num">${esc(it.year)}</span>`);

        const knownMag =
          getCachedMagnetSync(it.id) || (it.magnet && String(it.magnet).startsWith("magnet:?") ? it.magnet : "");
        const hash = it.info_hash || (knownMag ? extractMagnetHash(knownMag) : "");
        if (hash && !it.info_hash) it.info_hash = hash;

        const mappedTaskId = state.taskByRid.get(it.id);
        const matchedTask =
          (hash && tasksByHash.get(hash)) || (mappedTaskId && tasksById.get(mappedTaskId)) || null;

        let primaryBtn = "";
        let secondaryBtn = "";
        const magAttr = knownMag ? ` data-magnet="${esc(knownMag)}"` : "";
        const isWaitingCopy = state.waitingCopyRids.has(it.id);
        const copyBtnCls = isWaitingCopy && knownMag ? " is-ready-copy" : "";
        const copyBtnLabel = isWaitingCopy ? (knownMag ? "点此复制" : "获取中…") : "复制磁力";
        const copyBtnDisabled = isWaitingCopy && !knownMag ? " disabled" : "";

        if (mode === "115" || ((state.data?.site || state.data?.baidu) && has115)) {
          if (matchedTask && matchedTask.status === "completed") {
            primaryBtn = `<span class="badge ok">已入库 115</span>`;
          } else if (
            matchedTask &&
            ["queued", "submitting", "submitted", "downloading", "downloaded"].includes(matchedTask.status)
          ) {
            const pct = matchedTask.status === "downloading" ? ` ${Math.round(matchedTask.progress || 0)}%` : "";
            primaryBtn = `<span class="badge blue num">正在存 115${pct}</span>`;
          } else if (has115) {
            primaryBtn = `<button type="button" class="primary btn-sm" data-action="save-115" data-rid="${esc(it.id)}">存 115</button>`;
          } else {
            primaryBtn = `<button type="button" class="primary btn-sm" data-action="open-115-bind">连接 115</button>`;
          }
          secondaryBtn = `<button type="button" class="text-link muted${copyBtnCls}" data-action="copy-magnet" data-rid="${esc(it.id)}" data-orig-label="复制磁力"${magAttr}${copyBtnDisabled}>${copyBtnLabel}</button>`;
        } else {
          primaryBtn = `<button type="button" class="primary btn-sm${copyBtnCls}" data-action="copy-magnet" data-rid="${esc(it.id)}" data-orig-label="复制磁力"${magAttr}${copyBtnDisabled}>${copyBtnLabel}</button>`;
          secondaryBtn = `<button type="button" class="text-link" data-action="open-magnet" data-rid="${esc(it.id)}"${magAttr}>下载器打开 ›</button>`;
        }

        const displayTitle = formatSearchDisplayTitle(it);
        return `
          <li class="row-item" data-row-rid="${esc(it.id)}">
            <div class="row-main">
              <div class="row-title">${esc(displayTitle)}</div>
              <div class="row-sub">${badges.join("")}</div>
            </div>
            <div class="row-actions">${primaryBtn}${secondaryBtn}</div>
          </li>
        `;
      })
      .join("");

    const errors = res?.errors || [];
    const errBanner = errors.length
      ? `<div class="help error">${esc(errors.map((e) => `${e.source}：${e.message}`).join("；"))}</div>`
      : "";

    let emptyHtml = "";
    if (!rows) {
      if (errors.length > 0 && deduped.length === 0) {
        emptyHtml = `<div class="empty-row"><span>暂时无法获取片源，请稍后重试。</span><button type="button" class="ghost btn-sm" data-action="retry-search">重新搜索</button></div>`;
      } else if (deduped.length > 0 && state.filterRes !== "all") {
        emptyHtml = `<div class="empty-row"><span>当前画质筛选下没有匹配片源，可切回“全部”查看其他清晰度版本。</span><button type="button" class="ghost btn-sm" data-action="filter-res" data-res="all">切回全部 (${deduped.length})</button></div>`;
      } else {
        emptyHtml = `<div class="empty-row">未找到相关高清片源，试试更简短的中文片名或英文原名。</div>`;
      }
    }

    return `
      <div class="drawer-head">
        <div class="drawer-head-left">
          ${backBtnHtml}
          <h2 class="drawer-title" id="drawer-title">${headTitle}</h2>
          <span class="drawer-sub num">${state.sitePane ? "按作品查看百度分享 · " : ""}${filtered.length} 条磁力</span>
        </div>
        <div class="drawer-head-right">
          <div class="segmented compact" role="tablist" aria-label="画质筛选">
            <button type="button" class="${state.filterRes === "all" ? "active" : ""}" data-action="filter-res" data-res="all">全部</button>
            <button type="button" class="${state.filterRes === "2160" ? "active" : ""}" data-action="filter-res" data-res="2160">4K</button>
            <button type="button" class="${state.filterRes === "1080" ? "active" : ""}" data-action="filter-res" data-res="1080">1080P</button>
          </div>
        </div>
        <button type="button" class="icon-close" data-action="close-drawer" aria-label="关闭">×</button>
      </div>
      <div class="drawer-body">
        ${siteRows()}
        ${state.sitePane && state.sourceTab==="baidu" ? "" : `
          ${state.sitePane ? '<div class="setting-head"><strong>磁力</strong></div>' : ""}
          ${errBanner}
          ${state.searching ? '<div class="empty-row">正在查询磁力…</div>' : rows ? `<ul class="row-list ${animateRows ? "stagger-in" : ""}">${rows}</ul>` : emptyHtml}`}
      </div>
    `;
  }

  function renderWatchlistRowsHtml(animateRows = false) {
    const d = state.data;
    if (!d) return "";
    const wl = d.watchlist || [];
    const sub = d.douban;
    const is115Mode = showTaskList(d);
    const kw = state.sheetFilter.trim().toLowerCase();
    const filteredWl = kw
      ? wl.filter(
          (w) =>
            String(w.title || "").toLowerCase().includes(kw) ||
            String(w.year || "").includes(kw)
        )
      : wl;
    const { byId, byCleanTitle } = taskMaps();

    if (!filteredWl.length) {
      return `<div class="empty-row">${kw ? `没有匹配“${esc(state.sheetFilter.trim())}”的想看影片。` : "想看列表暂无影片。"}</div>`;
    }

    const rows = filteredWl
      .map((w) => {
        const clean = cleanMovieTitle(w.title);
        const linked =
          is115Mode && ((w.task_id && byId.get(w.task_id)) || (!d.site && !d.baidu && byCleanTitle.get(clean.toLowerCase())));

        let badge = `<span class="badge">既往想看</span>`;
        let watchBtn = "";
        let extraBtn = `<button type="button" class="primary btn-sm" data-action="quick-search" data-wid="${esc(w.id)}" data-title="${esc(clean)}">Cue 搜片</button>`;

        if(linked?.kind==="baidu") {
          badge=`<span class="badge ${linked.status==="completed"?"ok":"blue"}">${esc(linked.message)}</span>`;
        } else if (is115Mode && linked) {
          if (linked.status === "completed") {
            badge = `<span class="badge ok">已入库 115</span>`;
            extraBtn = `<button type="button" class="ghost btn-sm" data-action="quick-search" data-wid="${esc(w.id)}" data-title="${esc(clean)}">重搜</button>`;
          } else if (["queued", "submitting", "submitted", "downloading", "downloaded"].includes(linked.status)) {
            badge = `<span class="badge blue">正在存 115</span>`;
            extraBtn = "";
          }
        } else if (w.status === "ready_magnet" && w.best_magnet) {
          const rTag = formatRes(w.best_resolution);
          badge = `<span class="badge ok">已找到${rTag ? ` ${rTag}` : "高清"}磁力</span>`;
          extraBtn = `<button type="button" class="primary btn-sm" data-action="copy-raw-magnet" data-magnet="${esc(w.best_magnet)}">复制磁力</button>`;
        } else if (w.status === "waiting" && sub?.enabled) {
          badge = `<span class="badge blue">${esc(w.search_message || "自动追更中")}</span>`;
        } else if (w.status === "baseline" || w.status === "needs_review") {
          badge = `<span class="badge">既往想看</span>`;
          watchBtn = `<button type="button" class="ghost btn-sm" data-action="watch-item" data-wid="${esc(w.id)}">开启追更</button>`;
        }

        return `
          <li class="row-item">
            <div class="row-main">
              <div class="row-title">${esc(w.title)}</div>
              <div class="row-sub">${badge}${w.year ? `<span class="num">${esc(w.year)}</span>` : ""}</div>
            </div>
            <div class="row-actions">
              <button type="button" class="text-link muted" data-action="focus-on-stage" data-key="wl-${esc(w.id)}" data-wl-id="${esc(w.id)}" data-clean="${esc(clean.toLowerCase())}">舞台定位</button>
              <button type="button" class="text-link muted" data-action="watchlist-dismiss" data-wid="${esc(w.id)}" data-title="${esc(w.title)}">移除</button>
              ${watchBtn}
              ${extraBtn}
            </div>
          </li>
        `;
      })
      .join("");

    return `<ul class="row-list ${animateRows ? "stagger-in" : ""}">${rows}</ul>`;
  }

  function renderSheetDrawerHtml(animateRows = false) {
    const d = state.data;
    if (!d) return "";
    const is115Mode = showTaskList(d);
    const wl = d.watchlist || [];
    const tasks = (d.tasks || []).filter((t) => t.status !== "cancelled");
    if (!is115Mode && state.sheetTab === "tasks") {
      state.sheetTab = "watchlist";
    }
    const isWl = !is115Mode || state.sheetTab !== "tasks";
    const sub = d.douban;

    let bodyHtml = "";
    if (isWl) {
      if (d.demo_mode) {
        bodyHtml = `
          <div class="empty-row">
            <span>当前为公开在线体验站（可直接搜片并复制 4K 磁力）。一行命令部署到你的电脑或飞牛 NAS 后，即可绑定豆瓣「想看」与 115 网盘全自动入库。</span>
            <button type="button" class="primary btn-sm" data-action="open-settings-douban">两分钟部署到本机</button>
          </div>
        `;
      } else if (!sub) {
        bodyHtml = `
          <div class="empty-row">
            <span>尚未绑定豆瓣账号，绑定后在豆瓣点“想看”即可自动追更。</span>
            <button type="button" class="primary btn-sm" data-action="open-settings-douban">绑定豆瓣账号</button>
          </div>
        `;
      } else {
        const baselineCount = wl.filter((w) => w.status === "baseline" || w.status === "needs_review").length;
        const watchAllBtn =
          baselineCount > 0
            ? `<button type="button" class="text-link" data-action="watch-all-baseline">全部纳入追更 (${baselineCount})</button>`
            : "";

        bodyHtml = `
          <div class="sheet-filter-bar">
            <div class="sheet-filter-top">
              <span class="help">${esc(doubanDisplayName(sub))} · ${formatRelativeTime(sub.last_poll)} · 共 ${wl.length} 部</span>
              <div class="row-actions">
                ${watchAllBtn}
                <button type="button" class="text-link" data-action="sync-douban" data-sid="${esc(sub.id)}">立即同步</button>
                <button type="button" class="text-link muted" data-action="open-settings-douban">设置</button>
              </div>
            </div>
            <input
              id="sheet-filter-input"
              class="input sheet-search-input"
              type="search"
              value="${esc(state.sheetFilter)}"
              placeholder="在 ${wl.length} 部想看片单中快速搜索片名或年份..."
              autocomplete="off"
              aria-label="过滤想看片单"
            />
          </div>
          <div id="sheet-list-slot">${renderWatchlistRowsHtml(animateRows)}</div>
        `;
      }
    } else {
      const taskRows = tasks
        .map((t) => {
          if (t.kind==="baidu") return baiduTaskRow(t);
          let badge = `<span class="badge blue">排队中</span>`;
          let extra = "";
          let actions = "";
          let subInfoHtml = `<span>${esc(t.folder || t.message || "")}</span>`;

          if (t.status === "completed") {
            badge = `<span class="badge ok">已入库 115</span>`;
            actions = `
              <button type="button" class="text-link muted" data-action="focus-on-stage" data-key="task-${esc(t.id)}" data-clean="${esc(cleanMovieTitle(t.title).toLowerCase())}">舞台定位</button>
              <button type="button" class="text-link muted" data-action="task-delete" data-tid="${esc(t.id)}">移除记录</button>
            `;
          } else if (t.status === "downloading") {
            const pct = Math.max(0, Math.min(100, Math.round(t.progress || 0)));
            badge = `<span class="badge blue num">下载中 ${pct}%</span>`;
            extra = `<progress class="task-progress" max="100" value="${pct}"></progress>`;
          } else if (t.status === "submitted" || t.status === "downloaded" || t.status === "submitting") {
            badge = `<span class="badge blue">正在入库</span>`;
            subInfoHtml = `<span>${esc(t.message || t.folder || "")}</span>`;
          } else if (t.status === "failed") {
            badge = `<span class="badge danger">失败</span>`;
            // 优先醒目展示真实 115 错误原因，不再被 t.folder 短路吞掉
            subInfoHtml = `<span class="task-err-text">${esc(t.message || "提交失败，请检查 115 登录态或离线配额")}</span>`;
            actions = `
              <button type="button" class="ghost btn-sm" data-action="task-retry" data-tid="${esc(t.id)}">重试</button>
              <button type="button" class="text-link danger" data-action="task-delete" data-tid="${esc(t.id)}">移除</button>
            `;
          } else if (t.status === "needs_review") {
            badge = `<span class="badge warn">待核对</span>`;
            subInfoHtml = `<span class="task-warn-text">${esc(t.message || "提交超时待核对")}</span>`;
            actions = `
              <button type="button" class="ghost btn-sm" data-action="task-retry-confirm" data-tid="${esc(t.id)}">确认重试</button>
              <button type="button" class="text-link danger" data-action="task-delete" data-tid="${esc(t.id)}">移除</button>
            `;
          } else if (t.status === "queued") {
            actions = `<button type="button" class="text-link muted" data-action="task-cancel" data-tid="${esc(t.id)}">取消</button>`;
          }
          return `
            <li class="row-item">
              <div class="row-main">
                <div class="row-title">${esc(cleanMovieTitle(t.title))}</div>
                <div class="row-sub">${badge}${extra}${subInfoHtml}</div>
              </div>
              <div class="row-actions">${actions}</div>
            </li>
          `;
        })
        .join("");

      bodyHtml = taskRows
        ? `<ul class="row-list ${animateRows ? "stagger-in" : ""}">${taskRows}</ul>`
        : `<div class="empty-row">暂无 115 入库记录，搜到影片点“存 115”后会出现在这里。</div>`;
    }

    const headerTitle = is115Mode ? "我的片单与入库" : "我的想看片单";
    const tabsHtml = is115Mode
      ? `
        <div class="segmented compact" role="tablist">
          <button type="button" class="${isWl ? "active" : ""}" data-action="sheet-tab" data-tab="watchlist">豆瓣想看 (${wl.length})</button>
          <button type="button" class="${!isWl ? "active" : ""}" data-action="sheet-tab" data-tab="tasks">115 入库 (${tasks.length})</button>
        </div>
      `
      : `<span class="drawer-sub num">${sub ? `共 ${wl.length} 部` : ""}</span>`;

    return `
      <div class="drawer-head">
        <div class="drawer-head-left">
          <h2 class="drawer-title" id="drawer-title">${headerTitle}</h2>
          ${tabsHtml}
        </div>
        <button type="button" class="icon-close" data-action="close-drawer" aria-label="关闭">×</button>
      </div>
      <div class="drawer-body">${bodyHtml}</div>
    `;
  }

  function openSearchDrawer(animateRows = false) {
    const depth = state.returnToSheet ? 2 : 1;
    openDrawerWithMode("search", renderSearchDrawerHtml(animateRows), { historyDepth: depth });
  }

  function openSheetDrawer(tab = "watchlist") {
    state.returnToSheet = null;
    state.sheetTab = showTaskList(state.data) ? tab : "watchlist";
    openDrawerWithMode("sheet", renderSheetDrawerHtml(true), { historyDepth: 1 });
  }

  /* ---------- 115 多通道扫码登录与目录浏览器 ---------- */

  function isQrScopeMounted(scope) {
    return scope === "settings" ? Boolean(dialogEl && dialogEl.open && !state.dialogClosing) : state.view === "setup";
  }

  function stopQrPoll() {
    state.qrSessionId += 1;
    if (state.qrTimer) {
      clearTimeout(state.qrTimer);
      state.qrTimer = null;
    }
    state.qrPolling = false;
  }

  async function startQrLogin(scope, appChannel = state.qrApp) {
    stopQrPoll();
    state.qrApp = appChannel || "alipaymini";
    const sessionId = state.qrSessionId;
    state.qrScope = scope;
    state.qr = { loading: true, app: state.qrApp, statusText: "正在获取 115 登录二维码..." };
    refreshQrSlot();
    try {
      const tok = await api("/api/115/qr/start", { method: "POST", body: { app: state.qrApp } });
      if (sessionId !== state.qrSessionId || !isQrScopeMounted(scope)) return;
      state.qr = {
        ...tok,
        loading: false,
        done: false,
        expired: false,
        statusText: "打开手机 115 App 扫一扫",
      };
      refreshQrSlot();
      scheduleQrPoll(sessionId);
    } catch (err) {
      if (sessionId !== state.qrSessionId || !isQrScopeMounted(scope)) return;
      state.qr = { error: sanitizeUserErrorMessage(err, "无法获取二维码，请检查网络连接") };
      refreshQrSlot();
    }
  }

  function scheduleQrPoll(sessionId) {
    if (state.qrTimer) {
      clearTimeout(state.qrTimer);
      state.qrTimer = null;
    }
    if (sessionId !== state.qrSessionId || !isQrScopeMounted(state.qrScope)) return;
    if (!state.qr || state.qr.done || state.qr.expired || state.qr.error) return;
    state.qrTimer = setTimeout(() => pollQrOnce(sessionId), 1800);
  }

  async function pollQrOnce(sessionId) {
    const scope = state.qrScope;
    if (sessionId !== state.qrSessionId || !isQrScopeMounted(scope)) {
      stopQrPoll();
      return;
    }
    if (!state.qr || state.qr.done || state.qr.expired || state.qrPolling) return;
    state.qrPolling = true;
    const currentUid = state.qr.uid;
    const rootInput = $("#qr-root-input") || $("#settings-root-input") || $("#setup-root-input");
    const rootVal = (rootInput && rootInput.value.trim()) || state.data?.drive?.config?.root || "/Cue影音";
    try {
      const res = await api("/api/115/qr/poll", {
        method: "POST",
        body: {
          uid: state.qr.uid,
          time: state.qr.time,
          sign: state.qr.sign,
          app: state.qr.app,
          root: rootVal,
        },
      });
      if (sessionId !== state.qrSessionId || !state.qr || state.qr.uid !== currentUid) {
        state.qrPolling = false;
        return;
      }
      if (res.state === "confirmed") {
        stopQrPoll();
        state.qr = { done: true, account: res.account, statusText: `已连上 115（${res.account}）` };
        await loadState({ silent: true });
        state.settingsMode = state.data?.mode || "115";
        refreshLiveSurfaces();
        showToast(`已绑定 115（${res.account}）`);
        if (scope === "settings") {
          if (dialogEl.open && !state.dialogClosing) {
            renderSettingsDialog({ preserveDrafts: true });
          }
        } else if (state.view === "setup") {
          renderSetupView({ animate: false, preserveDrafts: true });
        }
        return;
      }
      if (res.state === "expired" || res.state === "cancelled") {
        stopQrPoll();
        state.qr.expired = true;
        state.qr.statusText = res.message || "二维码已过期，请点击刷新";
        refreshQrSlot();
        return;
      }
      state.qr.statusText = res.message || "等待手机确认";
      refreshQrSlot();
      state.qrPolling = false;
      scheduleQrPoll(sessionId);
    } catch (err) {
      state.qrPolling = false;
      if (sessionId !== state.qrSessionId || !state.qr || state.qr.uid !== currentUid) return;
      // 仅后端明确返回 4xx 业务错误才终止二维码；Safari "Load failed" / Chrome "Failed to fetch" / Firefox "NetworkError" 等一切网络闪断均保持轮询
      if (err?.isHttpError && err.status >= 400 && err.status < 500) {
        stopQrPoll();
        state.qr.expired = true;
        state.qr.statusText = sanitizeUserErrorMessage(err, "二维码已失效，请点击刷新");
        refreshQrSlot();
        return;
      }
      state.qr.statusText = "网络波动，继续等待扫码...";
      refreshQrSlot();
      scheduleQrPoll(sessionId);
    }
  }

  function renderQrBlockHtml() {
    const q = state.qr;
    if (!q) return "";
    if (q.loading) return `<div class="help">${esc(q.statusText)}</div>`;
    if (q.error) {
      return `
        <div class="help error">${esc(q.error)}</div>
        <div class="btn-row">
          <button type="button" class="secondary btn-sm" data-action="qr-retry">重试获取二维码</button>
        </div>
      `;
    }
    if (q.done) return `<div class="help ok">${esc(q.statusText)}</div>`;

    const channelOpts = QR_CHANNEL_OPTIONS.map(
      (opt) => `<option value="${esc(opt.value)}" ${state.qrApp === opt.value ? "selected" : ""}>${esc(opt.label)}</option>`
    ).join("");

    const expiredOverlay = q.expired
      ? `
        <button type="button" class="qr-expired-mask" data-action="qr-retry" aria-label="点击刷新二维码">
          <span class="qr-expired-title">二维码已失效</span>
          <span class="qr-expired-btn">点击刷新二维码</span>
        </button>
      `
      : "";

    return `
      <div class="qr-panel">
        <div class="qr-frame">
          <img class="qr-img" src="${esc(q.image_url)}" alt="115 登录二维码" loading="lazy" decoding="async" />
          ${expiredOverlay}
        </div>
        <div class="qr-info">
          <div class="qr-status">${esc(q.statusText)}</div>
          <div class="qr-channel-row">
            <select id="qr-channel-select" class="select qr-channel-select" aria-label="115 登录通道">
              ${channelOpts}
            </select>
          </div>
          <div class="qr-hint">统一使用手机 115 App 扫一扫确认即可；默认小程序通道不会顶掉 NAS 上的网页或电视端会话。</div>
          <div class="btn-row">
            <button type="button" class="ghost btn-sm" data-action="qr-retry">刷新二维码</button>
            <button type="button" class="text-link muted" data-action="qr-cancel">收起</button>
          </div>
        </div>
      </div>
    `;
  }

  function refreshQrSlot() {
    const slot = $("#qr-slot");
    if (slot) slot.innerHTML = renderQrBlockHtml();
  }

  async function openFolderBrowser(scope, path = "/") {
    const reqSeq = ++state.folderReqSeq;
    state.folderBrowser = { scope, path, folders: [], loading: true, error: "" };
    refreshFolderSlot();
    try {
      const res = await api(`/api/115/folders?path=${encodeURIComponent(path)}`);
      if (reqSeq !== state.folderReqSeq) return;
      state.folderBrowser = {
        scope,
        path: res.path || "/",
        folders: res.folders || [],
        loading: false,
        error: "",
      };
    } catch (err) {
      if (reqSeq !== state.folderReqSeq) return;
      state.folderBrowser = {
        scope,
        path,
        folders: [],
        loading: false,
        error: sanitizeUserErrorMessage(err, "无法读取目录，请检查网络连接"),
      };
    }
    refreshFolderSlot();
  }

  function parentPath(p) {
    const clean = (p || "/").replace(/\/+$/, "");
    if (!clean || clean === "/") return "";
    const idx = clean.lastIndexOf("/");
    return idx <= 0 ? "/" : clean.slice(0, idx);
  }

  function renderFolderBrowserHtml() {
    const fb = state.folderBrowser;
    if (!fb) return "";
    if (fb.loading) return `<div class="folder-picker"><div class="help">正在读取 115 目录...</div></div>`;
    if (fb.error) return `<div class="folder-picker"><div class="help error">${esc(fb.error)}</div></div>`;
    const up = parentPath(fb.path);
    const items = fb.folders
      .map(
        (f) => `
        <li class="folder-item">
          <button type="button" class="folder-name-btn" data-action="folder-enter" data-path="${esc(f.path)}">${esc(f.name)} ›</button>
          <button type="button" class="text-link" data-action="folder-pick" data-path="${esc(f.path)}">选这里</button>
        </li>`
      )
      .join("");
    return `
      <div class="folder-picker">
        <div class="connected-bar">
          <span class="help">当前目录：${esc(fb.path)}</span>
          <div>
            ${up ? `<button type="button" class="text-link" data-action="folder-enter" data-path="${esc(up)}">上一级</button>` : ""}
            <button type="button" class="text-link" data-action="folder-pick" data-path="${esc(fb.path)}">选当前目录</button>
            <button type="button" class="text-link muted" data-action="folder-close">关闭</button>
          </div>
        </div>
        ${
          items
            ? `<ul class="folder-list">${items}</ul>`
            : `<div class="help">此目录下暂无子文件夹，可点击“选当前目录”即刻保存，或在输入框填新路径后点保存自动创建。</div>`
        }
      </div>
    `;
  }

  function refreshFolderSlot() {
    const slot = $("#folder-slot");
    if (slot) slot.innerHTML = renderFolderBrowserHtml();
  }

  /* ---------- 两步极简引导视图（仅当 URL 显式 #setup 或从高级设置进入） ---------- */

  function renderSetupView({ animate = true, preserveDrafts = false } = {}) {
    if (state.phys.rafId) {
      cancelAnimationFrame(state.phys.rafId);
      state.phys.rafId = 0;
    }
    const d = state.data;
    if (!d) return;
    const prevDoubanDraft = preserveDrafts ? $("#setup-douban-input")?.value : undefined;
    const doubanVal = prevDoubanDraft !== undefined ? prevDoubanDraft : d.douban ? d.douban.user_id : "";
    const drive = d.drive;
    const rootVal = drive?.config?.root || "/Cue影音";
    const is115 = state.setupMode === "115";

    const driveBlock = state.setupMode==="baidu" ? baiduPanel(d,true) : is115
      ? drive
        ? `
          <div class="connected-bar">
            <div class="connected-title">
              <span class="status-dot ok" aria-hidden="true"></span>
              <span>已连接 ${esc(drive.config?.account || drive.name)}</span>
            </div>
            <div class="row-actions">
              <button type="button" class="text-link" data-action="qr-start" data-scope="setup">重新扫码</button>
              ${drive.kind === "p115" ? `<button type="button" class="text-link danger" data-action="unbind-115">解绑 115</button>` : ""}
            </div>
          </div>
          <div class="stack">
            <label class="field-label" for="setup-root-input">影片保存到 115 的哪个目录（飞牛影视或 Infuse 直接挂该目录）</label>
            <div class="input-row">
              <input id="setup-root-input" class="input" type="text" value="${esc(rootVal)}" placeholder="/Cue影音" />
              <button type="button" class="ghost btn-sm" data-action="folder-browse" data-scope="setup">选择目录</button>
            </div>
          </div>
          <div id="folder-slot">${state.folderBrowser?.scope === "setup" ? renderFolderBrowserHtml() : ""}</div>
          <div id="qr-slot">${state.qrScope === "setup" ? renderQrBlockHtml() : ""}</div>
        `
        : `
          <div class="step-desc">手机打开 115 App 扫一下码，自动把找到的 4K / 1080P 影片存进网盘目录，飞牛影视或 Infuse 就能直接看。</div>
          <div class="input-row">
            <input id="qr-root-input" class="input" type="text" value="${esc(rootVal)}" placeholder="默认保存目录：/Cue影音" aria-label="115 保存目录" />
            <button type="button" class="primary" data-action="qr-start" data-scope="setup">扫码绑定 115</button>
          </div>
          <div id="qr-slot">${state.qrScope === "setup" ? renderQrBlockHtml() : ""}</div>
        `
      : `
          <div class="step-desc">不需要 115 也不需要 NAS。搜片和豆瓣追更都会自动整理好高清磁力链，点一下直接复制或唤起本机下载器。</div>
        `;

    contentEl.innerHTML = `
      <div class="setup-shell">
        <div class="setup-head">
          <h1>想看电影？Cue 一下就好</h1>
          <p>最多配两步，在豆瓣点一下「想看」就能自动收高清片。</p>
        </div>

        <section class="step-block">
          <div class="step-kicker">第 1 步 · 可选</div>
          <h2 class="step-title">监测你的豆瓣想看</h2>
          <p class="step-desc">支持粘贴豆瓣网页链接、手机豆瓣 App 分享整段文案、个性域名或数字 ID。</p>
          <div class="input-row">
            <input id="setup-douban-input" class="input" type="text" value="${esc(doubanVal)}" placeholder="粘贴豆瓣个人主页链接、App 分享文案或豆瓣 ID" aria-label="豆瓣主页链接或 ID" />
          </div>
          <p class="help">暂时不绑也可以，留空跳过，随时在右上角设置里补填。</p>
        </section>

        <section class="step-block">
          <div class="step-kicker">第 2 步</div>
          <h2 class="step-title">片子找到后放哪里</h2>
          <p class="step-desc">选择新想看的自动入库网盘，手动搜片仍可使用其他已绑定网盘。</p>
          <div class="segmented" role="tablist" aria-label="保存方式">
            <button type="button" role="tab" aria-selected="${is115}" class="${is115 ? "active" : ""}" data-action="setup-mode" data-mode="115">115 网盘</button>
            <button type="button" role="tab" aria-selected="${state.setupMode === "baidu"}" class="${state.setupMode === "baidu" ? "active" : ""}" data-action="setup-mode" data-mode="baidu">百度网盘</button>
            <button type="button" role="tab" aria-selected="${state.setupMode === "magnet"}" class="${state.setupMode === "magnet" ? "active" : ""}" data-action="setup-mode" data-mode="magnet">纯复制磁力</button>
          </div>
          <div class="mode-panel">${driveBlock}</div>
        </section>

        <div class="setup-footer">
          <button type="button" class="text-link muted" data-action="setup-skip">返回海报舞台 ›</button>
          <button type="button" class="primary" id="setup-finish-btn" data-action="setup-finish">${is115 ? (drive ? "完成并进入 Cue" : "扫码后点击完成") : "进入 Cue"}</button>
        </div>
        <p class="help" style="margin:14px 4px 0;opacity:0.65;font-size:12px;line-height:1.55;text-align:center;">免责声明：Cue 仅为开源本地媒体库自动化管理工具，不存储或传播任何音视频文件，仅供个人技术学习与管理合法享有版权的内容，请支持正版。</p>
      </div>
    `;

    renderTopbarAndDock();
    AmbientField.transitionTo(PALETTES.dune2, 1000);
    if (animate) {
      contentEl.classList.remove("entering");
      void contentEl.offsetWidth;
      contentEl.classList.add("entering");
      setTimeout(() => contentEl.classList.remove("entering"), 1150);
    }
  }

  /* ---------- 设置弹窗 ---------- */

  function isLoopbackHost(host) {
    const h = String(host || "").trim().toLowerCase();
    return !h || h === "localhost" || h === "127.0.0.1" || h === "::1" || h === "[::1]" || h === "0.0.0.0";
  }

  function resolveLanBaseUrl(d) {
    if (!isLoopbackHost(window.location.hostname)) {
      const curOrigin = String(window.location.origin || "").trim().replace(/\/+$/, "");
      if (curOrigin && /^https?:\/\//i.test(curOrigin)) return curOrigin;
    }
    const fromApi = String(d?.lan_url || "").trim().replace(/\/+$/, "");
    if (fromApi && /^https?:\/\//i.test(fromApi)) return fromApi;
    return "";
  }

  function resolveLanShortcutUrl(d) {
    const base = resolveLanBaseUrl(d);
    if (!base) return "";
    return base.endsWith("/api/cue/shortcut") ? base : `${base}/api/cue/shortcut`;
  }

  function snapshotSettingsFormDrafts() {
    if (!dialogContent) return null;
    const adv = $(".advanced-drawer", dialogContent);
    return {
      advOpen: Boolean(adv?.open),
      doubanInput: $("#settings-douban-input", dialogContent)?.value,
      doubanEnabled: $("#settings-douban-enabled", dialogContent)?.checked,
      remotePassword: $("#remote-access-password", dialogContent)?.value,
      srcKind: $("#src-kind", dialogContent)?.value,
      srcName: $("#src-name", dialogContent)?.value,
      srcUrl: $("#src-url", dialogContent)?.value,
      srcToken: $("#src-token", dialogContent)?.value,
      impTitle: $("#imp-title", dialogContent)?.value,
      impMagnet: $("#imp-magnet", dialogContent)?.value,
      cd2Url: $("#cd2-url", dialogContent)?.value,
      cd2Root: $("#cd2-root", dialogContent)?.value,
      cd2Token: $("#cd2-token", dialogContent)?.value,
    };
  }

  function restoreSettingsFormDrafts(snap) {
    if (!snap || !dialogContent) return;
    if (snap.advOpen) {
      const adv = $(".advanced-drawer", dialogContent);
      if (adv) adv.open = true;
    }
    const pairs = [
      ["#settings-douban-input", snap.doubanInput],
      ["#remote-access-password", snap.remotePassword],
      ["#src-kind", snap.srcKind],
      ["#src-name", snap.srcName],
      ["#src-url", snap.srcUrl],
      ["#src-token", snap.srcToken],
      ["#imp-title", snap.impTitle],
      ["#imp-magnet", snap.impMagnet],
      ["#cd2-url", snap.cd2Url],
      ["#cd2-root", snap.cd2Root],
      ["#cd2-token", snap.cd2Token],
    ];
    for (const [sel, val] of pairs) {
      if (val !== undefined) {
        const el = $(sel, dialogContent);
        if (el) el.value = val;
      }
    }
    if (typeof snap.doubanEnabled === "boolean") {
      const chk = $("#settings-douban-enabled", dialogContent);
      if (chk) chk.checked = snap.doubanEnabled;
    }
  }

  function openSettingsDialog({ openAdvanced = false, focusDouban = false } = {}) {
    if (!state.data) return;
    if (state.dialogClosingTimer) {
      clearTimeout(state.dialogClosingTimer);
      state.dialogClosingTimer = null;
      dialogEl.classList.remove("closing");
    }
    state.dialogClosing = false;
    stopQrPoll();
    state.qr = null;
    state.folderReqSeq += 1;
    state.folderBrowser = null;
    state.settingsMode = state.data?.mode || "magnet";
    if (!state.data.demo_mode && !state.cachedDiagText) {
      refreshDiagnosticsSnapshot();
    }
    renderSettingsDialog({ openAdvanced });
    if (!dialogEl.open) {
      dialogEl.classList.remove("closing");
      dialogEl.showModal();
      const targetDepth = state.drawerMode ? state.overlayDepth + 1 : 1;
      pushOverlayHistory(targetDepth);
    }
    promoteToastToTopLayer();
    syncOverlayBackdropState();
    if (focusDouban) {
      const inp = $("#settings-douban-input");
      if (inp) inp.focus();
    }
  }

  function closeDialog({ fromPopstate = false } = {}) {
    stopBaiduQr();
    stopQrPoll();
    state.qr = null;
    state.folderReqSeq += 1;
    state.folderBrowser = null;
    if (!dialogEl.open || state.dialogClosing) return;
    state.dialogClosing = true;
    if (!fromPopstate) {
      const targetDepth = state.drawerMode ? (state.returnToSheet ? 2 : 1) : 0;
      popOverlayHistoryTo(targetDepth);
    }
    syncOverlayBackdropState();
    dialogEl.classList.add("closing");
    if (state.dialogClosingTimer) clearTimeout(state.dialogClosingTimer);
    state.dialogClosingTimer = setTimeout(() => {
      state.dialogClosingTimer = null;
      state.dialogClosing = false;
      dialogEl.classList.remove("closing");
      if (!supportsToastPopover && toastEl && toastEl.parentElement !== document.body) {
        document.body.appendChild(toastEl);
      }
      if (dialogEl.open) dialogEl.close();
      syncOverlayBackdropState();
      if (state.pendingSurfaceRefresh) {
        state.pendingSurfaceRefresh = false;
        refreshLiveSurfaces();
      }
    }, 270);
  }

  const DEMO_CMD_MAC = "curl -fsSL https://cue.mukicheung.com/install.sh | bash";
  const DEMO_CMD_WIN = "irm https://cue.mukicheung.com/install.ps1 | iex";
  const DEMO_CMD_FNOS = `services:
  cue:
    image: cue.mukicheung.com/mukicheung/cue:latest
    container_name: cue
    restart: unless-stopped
    ports:
      - "8766:8766"
    environment:
      - TZ=Asia/Shanghai
    volumes:
      - cue-data:/data

volumes:
  cue-data:`;

  function renderSettingsDialog({ openAdvanced = false, preserveDrafts = false } = {}) {
    const d = state.data;
    if (!d) return;
    const draftSnap = preserveDrafts ? snapshotSettingsFormDrafts() : null;
    if (d.demo_mode) {
      dialogContent.innerHTML = `
        <div class="dialog-head">
          <h2 class="dialog-title" id="dialog-title">将 Cue 部署到你的设备</h2>
          <button type="button" class="icon-close" data-action="close-dialog" aria-label="关闭">×</button>
        </div>
        <div class="dialog-body">
          <section class="setting-group" style="padding-bottom:12px;">
            <p class="step-desc" style="margin:0;">公开体验站已开放 3D 海报舞台与 4K 搜片复制磁力。<strong>115 扫码与豆瓣 24 小时自动入库</strong>仅在你自己的设备上运行，凭据 100% 加密保存在本地。</p>
          </section>

          <section class="setting-group" style="padding:12px 0;">
            <div class="setting-head">
              <h3 class="setting-title">方式一 · Mac / Linux 一行启动（免装 Docker 与 Python）</h3>
            </div>
            <div class="input-row">
              <input class="input" type="text" readonly value="${esc(DEMO_CMD_MAC)}" aria-label="Mac 安装命令" />
              <button type="button" class="primary btn-sm" data-action="copy-deploy-cmd" data-cmd="mac">复制命令</button>
            </div>
          </section>

          <section class="setting-group" style="padding:12px 0;">
            <div class="setting-head">
              <h3 class="setting-title">方式二 · Windows 一行启动（PowerShell 免配环境）</h3>
            </div>
            <div class="input-row">
              <input class="input" type="text" readonly value="${esc(DEMO_CMD_WIN)}" aria-label="Windows 安装命令" />
              <button type="button" class="primary btn-sm" data-action="copy-deploy-cmd" data-cmd="win">复制命令</button>
            </div>
          </section>

          <section class="setting-group" style="padding:12px 0;">
            <div class="setting-head">
              <h3 class="setting-title">方式三 · 飞牛 NAS（fnOS · Docker → Compose 直接粘贴启动）</h3>
              <button type="button" class="primary btn-sm" data-action="copy-deploy-cmd" data-cmd="fnos">复制 Compose</button>
            </div>
            <pre class="code-block">${esc(DEMO_CMD_FNOS)}</pre>
          </section>

          <section class="setting-group" style="border-bottom:none;padding:10px 0 2px;">
            <div class="btn-row">
              <a class="secondary btn-sm" href="https://github.com/Mukicheung/Cue" target="_blank" rel="noopener noreferrer" style="text-decoration:none;">访问 GitHub 开源仓库 (Mukicheung/Cue) ›</a>
            </div>
          </section>
        </div>
      `;
      return;
    }
    const sub = d.douban;
    const drive = d.drive;
    const is115 = state.settingsMode === "115";
    const rootVal = drive?.config?.root || "/Cue影音";
    const sources = (d.connections || []).filter((c) => ["gateway","alist","json"].includes(c.kind));
    const cd2s = (d.connections || []).filter((c) => c.kind === "cd2");
    const baselineCount = (d.watchlist || []).filter(
      (w) => w.status === "baseline" || w.status === "needs_review"
    ).length;

    const modeSection = state.settingsMode==="baidu" ? baiduPanel(d,false) : is115
      ? drive
        ? `
          <div class="mode-panel">
            <div class="connected-bar">
              <div class="connected-title">
                <span class="status-dot ok" aria-hidden="true"></span>
                <span>已连接 · ${esc(drive.config?.account || drive.name)}</span>
              </div>
              <div class="row-actions">
                <button type="button" class="text-link" data-action="qr-start" data-scope="settings">换号重扫</button>
                ${drive.kind === "p115" ? `<button type="button" class="text-link danger" data-action="unbind-115">退出 / 解绑 115</button>` : ""}
              </div>
            </div>
            <div class="stack">
              <label class="field-label" for="settings-root-input">保存目录（选目录点“选这里”会自动保存）</label>
              <div class="input-row">
                <input id="settings-root-input" class="input" type="text" value="${esc(rootVal)}" placeholder="/Cue影音" />
                <button type="button" class="ghost btn-sm" data-action="folder-browse" data-scope="settings">浏览目录</button>
                <button type="button" class="primary btn-sm" data-action="save-folder">保存目录</button>
              </div>
            </div>
            <div id="folder-slot">${state.folderBrowser?.scope === "settings" ? renderFolderBrowserHtml() : ""}</div>
            <div id="qr-slot">${state.qrScope === "settings" ? renderQrBlockHtml() : ""}</div>
          </div>
        `
        : `
          <div class="mode-panel">
            <p class="step-desc">扫码直连 115 网盘，搜片和豆瓣想看自动离线入库，不需要装 CloudDrive2。</p>
            <div class="input-row">
              <input id="qr-root-input" class="input" type="text" value="${esc(rootVal)}" placeholder="/Cue影音" aria-label="115 保存目录" />
              <button type="button" class="primary btn-sm" data-action="qr-start" data-scope="settings">扫码绑定 115</button>
            </div>
            <div id="qr-slot">${state.qrScope === "settings" ? renderQrBlockHtml() : ""}</div>
          </div>
        `
      : `
          <div class="mode-panel">
            <p class="step-desc">纯复制磁力模式：不依赖 115 和 NAS，搜片和豆瓣监测都只提取高清磁力链，一键复制或唤起本机下载器。</p>
            ${
              d.mode === "magnet"
                ? `<button type="button" class="ghost btn-sm" disabled>当前已是此模式</button>`
                : `<button type="button" class="primary btn-sm" data-action="apply-magnet-mode">切换为纯复制磁力</button>`
            }
          </div>
        `;

    const sourceListHtml = sources.length
      ? sources
          .map(
            (s) => `
          <li class="row-item">
            <div class="row-main">
              <div class="row-title">${esc(s.name)}</div>
              <div class="row-sub"><span>${esc(s.kind.toUpperCase())}</span><span>·</span><span>${esc(s.config?.url || "")}</span></div>
            </div>
            <div class="row-actions">
              <button type="button" class="text-link" data-action="test-conn" data-cid="${esc(s.id)}">测试</button>
              <button type="button" class="text-link danger" data-action="del-conn" data-cid="${esc(s.id)}">删除</button>
            </div>
          </li>`
          )
          .join("")
      : `<div class="help">${d.has_source ? "当前已内置公开云端片源网关（开箱即用）；你也可以在下方添加私有片源接口。" : "还没有配置片源接口。"}</div>`;

    const cd2ListHtml = cd2s
      .map(
        (c) => `
        <li class="row-item">
          <div class="row-main">
            <div class="row-title">${esc(c.name)}</div>
            <div class="row-sub"><span>${esc(c.config?.url || "")}</span><span>·</span><span>${esc(c.config?.root || "/")}</span></div>
          </div>
          <div class="row-actions">
            <button type="button" class="text-link" data-action="test-conn" data-cid="${esc(c.id)}">测试</button>
            <button type="button" class="text-link danger" data-action="del-conn" data-cid="${esc(c.id)}">删除</button>
          </div>
        </li>`
      )
      .join("");

    const baselineNoticeHtml =
      sub && baselineCount > 0
        ? `
          <div class="sub-block" style="margin-top: 10px;">
            <p class="help" style="margin-top: 0;">为避免首次绑定把旧片一次性塞满队列，绑定前已有的 <strong>${baselineCount}</strong> 部“既往想看”默认不自动下载；之后新点“想看”的影片会自动追更。</p>
            <div class="btn-row">
              <button type="button" class="secondary btn-sm" data-action="watch-all-baseline">将既往想看也纳入自动追更 (${baselineCount})</button>
            </div>
          </div>
        `
        : "";

    dialogContent.innerHTML = `
      <div class="dialog-head">
        <h2 class="dialog-title" id="dialog-title">Cue 设置</h2>
        <button type="button" class="icon-close" data-action="close-dialog" aria-label="关闭">×</button>
      </div>
      <div class="dialog-body">
        <section class="setting-group">
          <div class="setting-head">
            <h3 class="setting-title">1. 豆瓣监测${sub ? `（${esc(doubanDisplayName(sub))}）` : ""}</h3>
            ${sub ? `<button type="button" class="text-link danger" data-action="unbind-douban">取消绑定</button>` : ""}
          </div>
          <form id="settings-douban-form" class="stack">
            <input
              id="settings-douban-input"
              class="input"
              type="text"
              value="${esc(sub ? sub.user_id : "")}"
              placeholder="粘贴豆瓣主页链接、手机豆瓣 App 分享文案或豆瓣 ID"
              aria-label="豆瓣主页链接或 ID"
            />
            <label class="toggle-row">
              <input id="settings-douban-enabled" type="checkbox" ${!sub || sub.enabled ? "checked" : ""} />
              <span>开启自动监测新标记的“想看”影片</span>
            </label>
            <div class="btn-row">
              <button type="submit" id="settings-douban-submit" class="primary btn-sm">保存并同步</button>
              <span class="help">${sub ? `${formatRelativeTime(sub.last_poll)}${sub.message ? ` · ${esc(sub.message)}` : ""}` : "支持网页链接、App 分享短链与带点号个性域名"}</span>
            </div>
          </form>
          ${baselineNoticeHtml}
        </section>

        <section class="setting-group">
          <div class="setting-head">
            <h3 class="setting-title">2. 影片去向</h3>
          </div>
          <div class="segmented" role="tablist" aria-label="影片去向">
            <button type="button" role="tab" aria-selected="${is115}" class="${is115 ? "active" : ""}" data-action="settings-mode" data-mode="115">115 网盘</button>
            <button type="button" role="tab" aria-selected="${state.settingsMode === "baidu"}" class="${state.settingsMode === "baidu" ? "active" : ""}" data-action="settings-mode" data-mode="baidu">百度网盘</button>
            <button type="button" role="tab" aria-selected="${state.settingsMode === "magnet"}" class="${state.settingsMode === "magnet" ? "active" : ""}" data-action="settings-mode" data-mode="magnet">纯复制磁力</button>
          </div>
          ${modeSection}
        </section>

        ${
          d.shortcut_available
            ? (() => {
                const lanUrl = resolveLanShortcutUrl(d);
                const lanRowHtml = lanUrl
                  ? `
          <div class="input-row" style="margin-bottom:10px;">
            <input class="input num" type="text" readonly value="${esc(lanUrl)}" aria-label="快捷指令识屏接口地址" />
            <button type="button" class="primary btn-sm" data-action="copy-lan-url" data-url="${esc(lanUrl)}">复制地址</button>
          </div>
          `
                  : `<p class="help" style="margin:0 0 10px;">地址格式：<code>http://你的电脑或NAS局域网IP:${esc(window.location.port || "8766")}/api/cue/shortcut</code>（请用局域网 IP 打开本页后复制，切勿填 <code>127.0.0.1</code> 或 <code>localhost</code>）。</p>`;
                return `
        <section class="setting-group">
          <div class="setting-head">
            <h3 class="setting-title">3. iPhone 侧键识屏入库（Action Button / 轻点背面）</h3>
          </div>
          <p class="step-desc" style="margin-top:0;">在同一个 Wi-Fi 下安装快捷指令并粘贴下方接口地址（<strong>切勿填 <code>127.0.0.1</code> 或 <code>localhost</code></strong>）；刷到电影画面按一下侧键即可自动识屏入库。</p>
          ${lanRowHtml}
          <div class="btn-row">
            <a class="secondary btn-sm" href="/api/cue/shortcut.shortcut" download="Cue.shortcut" style="text-decoration:none;">下载 iPhone 识屏快捷指令</a>
          </div>
        </section>
        `;
              })()
            : ""
        }

        <section class="setting-group">
          <div class="setting-head">
            <h3 class="setting-title">${d.shortcut_available ? "4" : "3"}. 外网访问保护</h3>
            <span class="badge ${d.remote_password_enabled ? "blue" : ""}">${
              d.remote_password_enabled ? "局域网免密 · 外网凭密码访问" : "局域网免密 · 外网已自动拦截"
            }</span>
          </div>
          <p class="step-desc" style="margin-top:0;">${
            d.remote_password_enabled
              ? "家庭局域网与 Tailscale 设备始终免密直开；公网或外部域名访问须验证密码（外网调用快捷指令可在接口地址后附加 ?key=你的密码）。"
              : "家庭局域网与 Tailscale 设备始终免密直开；公网访问默认自动拦截，设置个人访问密码后方可从外部网络远程访问。"
          }</p>
          <form id="remote-access-form" class="stack">
            <div class="input-row">
              <input
                id="remote-access-password"
                class="input"
                type="password"
                minlength="4"
                maxlength="128"
                autocomplete="new-password"
                placeholder="${d.remote_password_enabled ? "输入新密码（至少 4 位）" : "设置个人访问密码（至少 4 位）"}"
                aria-label="个人访问密码"
              />
              <button type="submit" id="remote-access-save-btn" class="primary btn-sm">${
                d.remote_password_enabled ? "修改密码" : "保存密码"
              }</button>
            </div>
            ${
              d.remote_password_enabled
                ? `
            <div class="btn-row" style="margin-top:2px;">
              <button type="button" class="ghost btn-sm" data-action="disable-remote-access">关闭外网访问（恢复拦截）</button>
              ${
                d.is_external_request
                  ? `<button type="button" class="text-link danger" data-action="remote-logout">退出当前设备登录</button>`
                  : ""
              }
            </div>
            `
                : ""
            }
          </form>
        </section>

        <details class="advanced-drawer" ${openAdvanced ? "open" : ""}>
          <summary>高级设置与 AI 排障</summary>
          <div class="advanced-body">
            <div class="sub-block">
              <h4>片源接口</h4>
              <ul class="row-list">${sourceListHtml}</ul>
              <form id="add-source-form" class="stack">
                <label class="field-label" for="src-kind">新增自定义片源</label>
                <select id="src-kind" class="select">
                  <option value="gateway">云端搜索网关（推荐）</option>
                  <option value="alist">AList / OpenList</option>
                  <option value="json">JSON 订阅清单</option>
                </select>
                <input id="src-name" class="input" type="text" placeholder="名称，例如 我的片源" />
                <input id="src-url" class="input" type="url" placeholder="https://..." required />
                <input id="src-token" class="input" type="password" placeholder="访问令牌（可选）" />
                <div class="btn-row">
                  <button type="submit" class="primary btn-sm">保存片源</button>
                  <label class="ghost btn-sm" for="import-client-json">导入 client.json</label>
                  <input id="import-client-json" type="file" accept=".json,application/json" hidden />
                </div>
              </form>
            </div>

            <div class="sub-block">
              <h4>导入磁力链或百度分享</h4>
              <form id="manual-import-form" class="stack">
                <input id="imp-title" class="input" type="text" placeholder="片名（百度分享可选）" />
                <input id="imp-magnet" class="input" type="text" placeholder="磁力链或含提取码的百度分享文字" required />
                <div class="btn-row">
                  <button type="submit" class="ghost btn-sm">识别并导入</button>
                </div>
              </form>
            </div>

            <div class="sub-block">
              <h4>旧版 CloudDrive2（CD2）兼容</h4>
              ${cd2ListHtml ? `<ul class="row-list">${cd2ListHtml}</ul>` : `<p class="help">普通用户直接用上方 115 扫码即可，无需配置 CD2。</p>`}
              <form id="add-cd2-form" class="stack">
                <input id="cd2-url" class="input" type="url" placeholder="http://192.168.x.x:19798" required />
                <input id="cd2-root" class="input" type="text" placeholder="/115open/电影" required />
                <input id="cd2-token" class="input" type="password" placeholder="CD2 API Token（可选）" />
                <div class="btn-row">
                  <button type="submit" class="ghost btn-sm">保存 CD2 连接</button>
                </div>
              </form>
            </div>

            <div class="sub-block">
              <h4>排障与引导</h4>
              <p class="help">遇到报错点下方按钮复制脱敏诊断信息直接发给 AI 即可快速定位。</p>
              <div class="btn-row">
                <button type="button" class="secondary btn-sm" data-action="copy-diag">复制诊断给 AI</button>
                <button type="button" class="text-link muted" data-action="reopen-setup">打开两步设置向导 ›</button>
              </div>
            </div>
          </div>
        </details>
        <p class="help" style="margin:16px 0 2px;opacity:0.62;font-size:12px;line-height:1.55;">免责声明：Cue 仅为开源本地媒体库自动化管理工具，不存储或传播任何音视频文件，仅供个人技术学习与管理合法享有版权的内容，严禁用于商业或侵权用途，请支持正版。</p>
      </div>
    `;
    if (draftSnap) {
      restoreSettingsFormDrafts(draftSnap);
    }
  }

  /* ---------- 核心业务流程 ---------- */

  function refreshLiveSurfaces() {
    syncMineDefaultIndexIfNeeded();
    renderTopbarAndDock();
    if (state.view === "home") {
      const hasTrack = Boolean($("#cf-track"));
      const items = currentDeckItems();
      const len = items.length;
      const wantEmptyMine = activeDeckKey() === "mine" && len === 0;
      if ((wantEmptyMine && hasTrack) || (!wantEmptyMine && !hasTrack)) {
        renderHomeView({ animate: false, choreo: "done" });
      } else {
        const subEl = $("#hero-sub");
        if (subEl) subEl.textContent = computeHeroSubtitle();
        // 当片单缩减（如从 >=8 退回 <8 非循环，或尾卡被移除导致 pos/target 越界）时自动收拢回合法区间并唤醒弹簧
        if (len > 0 && len < 8 && !state.phys.isDragging) {
          const p = state.phys;
          if (p.pos < -0.5) {
            p.pos = wrapIndex(Math.round(p.pos), len);
            p.target = p.pos;
          } else if (p.target < 0 || p.target > len - 1 || p.pos < -0.001 || p.pos > len - 0.999) {
            p.target = clamp(Math.round(p.target), 0, len - 1);
            wakePhysics();
          }
        }
        renderStageFrame();
      }
    }
    if (state.drawerMode === "search") {
      updateDrawerHtmlPreservingScroll(renderSearchDrawerHtml(false));
    } else if (state.drawerMode === "sheet") {
      updateDrawerHtmlPreservingScroll(renderSheetDrawerHtml(false));
    }
  }

  async function loadState({ silent = false } = {}) {
    const reqSeq = ++state.loadStateSeq;
    const data = await api("/api/cue/state");
    if (reqSeq !== state.loadStateSeq) return;
    const fp = computeFingerprint(data);
    const changed = fp !== state.lastFingerprint;
    state.data = data;
    state.lastFingerprint = fp;
    if (changed) {
      state.cachedDiagText = "";
    }
    if (!silent) {
      state.setupMode = data.mode || (data.has_115 ? "115" : "magnet");
      // 开箱第 0 秒直达满血 3D Cover Flow 海报舞台，仅当非演示模式且 URL 显式带 #setup 才进向导页
      const wantSetup = !data.demo_mode && window.location.hash === "#setup";
      state.view = wantSetup ? "setup" : "home";
      if (state.view === "setup") {
        renderSetupView({ animate: true });
      } else {
        renderHomeView({ animate: true, choreo: "intro" });
      }
    } else if (changed) {
      if (dialogEl.open && !state.dialogClosing) {
        state.pendingSurfaceRefresh = true;
      } else {
        refreshLiveSurfaces();
      }
    }
  }

  /* ---------- 百度网盘与本站授权 ---------- */

  let baiduQr = null;
  let baiduSeq = 0;

  function baiduPanel(d, setup) {
    const c = d.baidu?.config;
    return `<div class="stack bd-panel">
      <div class="setting-head"><strong>资源站</strong>
        ${d.site ? `<div class="row-actions"><button type="button" class="text-link" data-action="bd-test" data-recheck="${!!d.site_can_recheck}">${d.site_can_recheck ? "已完成验证，复查" : "检测连接"}</button>
         <button type="button" class="text-link danger" data-action="bd-remove">移除</button></div>` : ""}
      </div>
      <div class="help" id="bd-site-status" role="status">${esc(d.site_message || (d.site ? "已保存本站授权。检测连接只检查已保存的授权。" : "请使用本站允许的个人授权。仅在 Cue 本地加密保存。"))}</div>
      <div class="input-row">
        <input id="bd-site" class="input" type="password" autocomplete="new-password" spellcheck="false" placeholder="本站 Cookie" aria-label="本站 Cookie">
        <button type="button" class="ghost btn-sm" data-action="bd-bind">${d.site?"更新授权":"保存授权"}</button>
      </div>
      <div class="setting-head"><strong>百度网盘${c ? " · "+esc(c.account) : ""}</strong>
        <div class="row-actions"><button type="button" class="text-link" data-action="bd-qr">${c ? "重新扫码" : "扫码绑定"}</button>
        ${c ? '<button type="button" class="text-link danger" data-action="bd-unbind">解绑</button>' : ""}</div>
      </div>
      <div id="bd-qr"></div>
      ${c ? `<label class="field-label" for="bd-root">百度保存目录</label>
      <div class="input-row"><input class="input" id="bd-root" value="${esc(c.root)}">
        <button type="button" class="ghost btn-sm" data-action="bd-dir" data-path="/">浏览</button>
        <button type="button" class="ghost btn-sm" data-action="bd-root">保存或新建</button></div>
        <div id="bd-folders"></div>` : ""}
      ${setup ? "" : d.mode==="baidu" ? '<span class="help">当前自动入库到百度。更换账号后旧任务仍归原账号。</span>' :
        `<button type="button" class="primary btn-sm" data-action="bd-default" ${!c || !d.site ? "disabled" : ""}>设为自动入库网盘</button>`}
      </div>`;
  }

  function stopBaiduQr() {
    baiduSeq++;
    if (baiduQr) api("/api/baidu/qr/cancel?id="+baiduQr,{method:"POST"}).catch(()=>{});
    baiduQr=null;
    $("#bd-qr")?.replaceChildren();
  }

  async function refreshBaidu() {
    await loadState({silent:true});
    if (dialogEl.open && !state.dialogClosing) renderSettingsDialog({preserveDrafts:true});
    else if (state.view==="setup") renderSetupView({animate:false,preserveDrafts:true});
    refreshLiveSurfaces();
  }

  async function startBaiduQr() {
    stopBaiduQr();
    const seq = baiduSeq;
    const slot = $("#bd-qr");
    slot.textContent = "正在获取二维码…";
    try {
      const info = await api("/api/baidu/qr/start",{method:"POST"});
      if(seq!==baiduSeq || !slot.isConnected) {
        await api("/api/baidu/qr/cancel?id="+info.id,{method:"POST"});
        return;
      }
      baiduQr = info.id;
      slot.innerHTML = `<img alt="请使用百度网盘 App 扫码" src="${esc(info.image_url)}">
        <span class="help">使用百度网盘 App 扫码并确认</span>
        <button type="button" class="text-link" data-action="bd-stop">取消</button>`;
      while(seq===baiduSeq && slot.isConnected) {
        const result = await api("/api/baidu/qr/poll?id="+info.id,{method:"POST"});
        if(seq!==baiduSeq || !slot.isConnected) return;
        if(result.state==="confirmed") {
          baiduQr=null;
          await refreshBaidu();
          showToast("百度网盘已绑定");
          return;
        }
        if(result.state==="scanned") $(".help",slot).textContent="已扫码，请在手机上确认";
        await new Promise(resolve=>setTimeout(resolve,1400));
      }
    } catch(err) {
      if(seq===baiduSeq && slot.isConnected) slot.textContent=sanitizeUserErrorMessage(err,"扫码失败，请重试");
    }
  }

  async function baiduAction(btn,action) {
    const post = (path,body)=>api(path,{method:"POST",body});
    if(action==="bd-qr") return startBaiduQr();
    if(action==="bd-stop") return stopBaiduQr();
    if(action==="bd-filter") {
      state.sourceTab=btn.dataset.tab;
      drawerContent.innerHTML=renderSearchDrawerHtml();
      return;
    }
    if(action==="bd-page") return searchSite(Number(btn.dataset.page));
    if(action==="bd-alias") return runSearch(btn.dataset.title);
    if(action==="bd-expand") return expandWork(btn.dataset.ref);
    if(action==="bd-detail") {
      const data=await api("/api/site/works/"+btn.dataset.ref+"/details");
      if(btn.isConnected) btn.replaceWith(document.createTextNode([data.subject_id && "豆瓣 "+data.subject_id,data.summary].filter(Boolean).join(" · ") || "暂无更多资料"));
      return;
    }
    if(action==="bd-save") {
      if(!state.data.baidu) {
        openSettingsDialog();
        state.settingsMode="baidu";
        renderSettingsDialog({preserveDrafts:true});
        return;
      }
      const task=await post("/api/tasks",{resource_id:btn.dataset.rid,downloader_id:"baidu"});
      state.taskByRid.set(btn.dataset.rid,task.id);
      showToast(task.message);
      await loadState({silent:true});
      refreshLiveSurfaces();
      return;
    }
    if(action==="bd-copy") {
      const {text}=await post("/api/site/shares/"+btn.dataset.rid+"/copy");
      copySyncNow(text,"百度分享与提取码已复制",btn);
      return;
    }
    if(action==="bd-check") {
      await post("/api/tasks/"+btn.dataset.tid+"/recheck");
      await loadState({silent:true});
      showToast("已安排核对原目录");
      return;
    }
    if(action==="bd-dir") {
      const path=btn.dataset.path;
      const result=await api("/api/baidu/folders?path="+encodeURIComponent(path));
      const slot=$("#bd-folders");
      if(!slot || !btn.isConnected) return;
      $("#bd-root").value=path;
      const parent=path.slice(0,path.lastIndexOf("/"))||"/";
      slot.innerHTML=`<div class="bd-dirs">${path!=="/"?`<button type="button" class="text-link" data-action="bd-dir" data-path="${esc(parent)}">‹ 上一级</button>`:""}
        ${result.items.map(i=>`<button type="button" class="text-link" data-action="bd-dir" data-path="${esc(i.path)}">${esc(i.name)} ›</button>`).join("")||'<span class="help">没有子目录</span>'}</div>`;
      return;
    }
    if(action==="bd-bind") {
      const field=$("#bd-site");
      await post("/api/site",{cookie:field.value.trim()});
      field.value="";
      showToast("已加密保存资源站授权");
    } else if(action==="bd-test") {
      const status = $("#bd-site-status");
      if ($("#bd-site").value.trim()) {
        status.textContent = "输入框有未保存的内容。请先确认更新授权，或清空输入框检测已保存的授权。";
        return;
      }
      const recheck = btn.dataset.recheck === "true";
      status.textContent = "正在检测已保存的授权…";
      try {
        await post("/api/site/test" + (recheck ? "?after_verification=true" : ""));
        status.textContent = "资源站搜索正常。获取网盘分享时会单独检查访问权限。";
      } catch (err) {
        status.textContent = sanitizeUserErrorMessage(err, "资源站连接检测未完成");
      }
      await loadState({silent:true});
      if (btn.isConnected) {
        btn.dataset.recheck = String(!!state.data.site_can_recheck);
        btn.textContent = state.data.site_can_recheck ? "已完成验证，复查" : "检测连接";
      }
      return;
    } else if(action==="bd-root") {
      const root=$("#bd-root").value.trim();
      if(!root.startsWith("/")) throw new Error("请填写以 / 开头的目录");
      await post("/api/baidu/folders",{root,create:true});
      showToast("已保存百度目录");
    } else if(action==="bd-default") {
      await post("/api/cue/mode",{mode:"baidu"});
      showToast("新增想看将自动存到百度网盘");
    } else if(action==="bd-unbind" || action==="bd-remove") {
      if(!window.confirm(action==="bd-unbind"?"解绑百度账号并暂停相关任务？网盘文件会保留。":"移除本站授权并暂停检索？")) return;
      stopBaiduQr();
      await api(action==="bd-unbind"?"/api/baidu":"/api/site",{method:"DELETE"});
    }
    await refreshBaidu();
  }

  function baiduTaskRow(t) {
    const button=(act,label)=>`<button type="button" class="text-link" data-action="${act}" data-tid="${esc(t.id)}">${label}</button>`;
    const buttons=[];
    if(["unknown","saved","verified"].includes(t.phase)) buttons.push(button("bd-check","重新核对"));
    if(t.status==="paused") buttons.push(button("task-retry","继续"));
    if(["queued","paused"].includes(t.status)) buttons.push(button("task-cancel","取消"));
    if(["failed","completed"].includes(t.status)) buttons.push(button("task-delete","移除记录"));
    return `<li class="row-item"><div class="row-main">
        <div class="row-title">${esc(t.title)} <span class="badge ${t.status==="completed"?"ok":"blue"}">百度</span></div>
        <div class="row-sub">${esc(t.message)}</div>
        <div class="row-sub">${esc(t.version)} · ${esc(t.folder)}</div>
        </div><div class="row-actions">${buttons.join("")}</div></li>`;
  }

  function redrawSite() {
    if(state.drawerMode==="search") updateDrawerHtmlPreservingScroll(renderSearchDrawerHtml(false));
  }

  async function searchSite(page, target=null) {
    const pane=state.sitePane={loading:true};
    redrawSite();
    const params=new URLSearchParams({q:target?.title||state.query,page});
    if(target?.subject_id) {
      params.set("subject_id",target.subject_id);
      if(target.year) params.set("year",target.year);
    }
    try {
      const data=await api("/api/site/works?"+params);
      if(pane!==state.sitePane || state.drawerMode!=="search") return;
      Object.assign(pane,data,{loading:false});
      if(target?.subject_id && data.items.length===1) await expandWork(data.items[0].ref);
    } catch(err) {
      pane.error=sanitizeUserErrorMessage(err,"本站检索失败");
    } finally {
      pane.loading=false;
      if(pane===state.sitePane) redrawSite();
    }
  }

  async function expandWork(ref) {
    const pane=state.sitePane;
    if(pane.open===ref) {
      pane.open=null;
      redrawSite();
      return;
    }
    pane.open=ref;
    pane.result=null;
    redrawSite();
    try {
      const data=await api("/api/site/works/"+ref+"/shares");
      if(pane.open===ref) pane.result=data;
    } catch(err) {
      if(pane.open===ref) pane.result={error:sanitizeUserErrorMessage(err,"获取分享失败")};
    } finally {
      if(pane===state.sitePane) redrawSite();
    }
  }

  function shareRows(pane) {
    const res=pane.result;
    if(!res || res.error) return `<p class="help">${esc(res?.error||"正在获取百度分享…")}</p>`;
    const visible=res.items.filter(r=>state.filterRes==="all" || (state.filterRes==="2160"?r.resolution>=2160:r.resolution===1080));
    const rows=visible.map(r=>{
      const sent=state.taskByRid.get(r.id);
      const label=r.grade===null?"请核对版本":r.grade===0?"部分集数":r.grade>=2?"标注全集":"";
      return `<li class="row-item">
        <div class="row-main"><div class="row-title">${esc(r.name)}</div>
        <div class="row-sub">${esc([formatRes(r.resolution),label].filter(Boolean).join(" · "))}</div></div>
        <div class="row-actions">
        <button class="primary btn-sm" type="button" data-action="bd-save" data-rid="${esc(r.id)}" ${sent?"disabled":""}>${sent?"已提交":state.data.baidu?"转存到百度":"绑定百度"}</button>
        <button class="text-link" type="button" data-action="bd-copy" data-rid="${esc(r.id)}">复制</button></div></li>`;
    }).join("");
    return `<ul class="row-list">${rows||'<li class="empty-row">没有符合条件的百度分享</li>'}</ul>${res.skipped?`<p class="help">已跳过 ${res.skipped} 条提取码缺失或冲突的分享</p>`:""}`;
  }

  function siteRows() {
    const pane=state.sitePane;
    if(!pane) return "";
    const tabs=[["all","全部"],["baidu","百度网盘"],["magnet","磁力"]].map(([v,l])=>
      `<button type="button" class="${v===state.sourceTab?"active":""}" data-action="bd-filter" data-tab="${v}">${l}</button>`).join("");
    let html=`<div class="segmented compact bd-tabs" aria-label="片源筛选">${tabs}</div>`;
    if(state.sourceTab==="magnet") return html;
    const pageBtn=(n,label)=>`<button type="button" class="text-link" data-action="bd-page" data-page="${n}">${label}</button>`;
    html+=`<div class="setting-head"><strong>百度网盘</strong>
      ${pane.pages>1?`<div class="row-actions">${pane.page>1?pageBtn(pane.page-1,"上一页"):""}
       <span class="help">${pane.page} / ${pane.pages}</span>${pane.page<pane.pages?pageBtn(pane.page+1,"下一页"):""}</div>`:""}</div>`;
    if(pane.loading || pane.error) return html+`<p class="help">${esc(pane.error||"正在查询本站作品…")}</p>`;
    if(pane.alternate) html+=`<button type="button" class="text-link" data-action="bd-alias" data-title="${esc(pane.alternate)}">用「${esc(pane.alternate)}」重搜</button>`;
    const works=(pane.items||[]).map(w=>{
      const selected=pane.open===w.ref;
      const meta=[w.year,w.type,w.season&&"第 "+w.season+" 季",w.episodes&&w.episodes+" 集"].filter(Boolean);
      return `<li class="bd-work">
        <button type="button" data-action="bd-expand" data-ref="${esc(w.ref)}" aria-expanded="${selected}">
          <span><span class="row-title">${esc(w.title)}</span><span class="row-sub">${esc(meta.join(" · "))}</span></span>
          <span class="text-link">${selected?"收起":"查看版本 ›"}</span>
        </button>${selected?`<div class="bd-versions"><div class="help">${esc([w.info,w.daoyan,w.zhuyan].filter(Boolean).join(" · "))}
          <button type="button" class="text-link" data-action="bd-detail" data-ref="${esc(w.ref)}">更多资料</button></div>${shareRows(pane)}</div>`:""}
        </li>`;
    }).join("");
    return html+`<ul class="row-list bd-works">${works||'<li class="empty-row">未找到本站作品，可换用完整片名搜索</li>'}</ul>`;
  }

  async function runSearch(query, target=null) {
    const q = (query || "").trim();
    if (!q) return;
    if (searchInput && document.activeElement === searchInput) {
      searchInput.blur();
    }
    if (state.searchAbort) {
      state.searchAbort.abort();
    }
    const controller = new AbortController();
    state.searchAbort = controller;
    const seq = ++state.searchSeq;
    state.query = q;
    state.searching = true;
    state.searchResults = null;
    state.sourceTab = "all";
    state.sitePane = state.data?.site ? {loading:true} : null;
    state.filterRes = "all";
    openSearchDrawer(false);
    if(state.sitePane) searchSite(1,target);

    try {
      const res = await api(`/api/search?q=${encodeURIComponent(q)}`, { signal: controller.signal });
      if (seq !== state.searchSeq) return;
      state.searchAbort = null;
      state.searching = false;
      state.searchResults = res;
      for (const it of res?.items || []) {
        if (it?.magnet && String(it.magnet).startsWith("magnet:?")) {
          if (it.id) setCachedMagnet(it.id, it.magnet);
          if (!it.info_hash) {
            const h = extractMagnetHash(it.magnet);
            if (h) it.info_hash = h;
          }
        }
      }
      if (state.drawerMode === "search") {
        drawerContent.innerHTML = renderSearchDrawerHtml(true);
      }
      prewarmVisibleSearchMagnets(seq);
    } catch (err) {
      if (seq !== state.searchSeq || err?.name === "AbortError") return;
      state.searchAbort = null;
      state.searching = false;
      state.searchResults = {
        items: [],
        errors: [{ source: "搜索", message: sanitizeUserErrorMessage(err, "搜索失败，请检查网络连接") }],
      };
      if (state.drawerMode === "search") {
        drawerContent.innerHTML = renderSearchDrawerHtml(false);
      }
    }
  }

  function setCachedMagnet(rid, magnet) {
    if (!rid || !magnet || !String(magnet).startsWith("magnet:?")) return;
    if (!state.magnetCache.has(rid) && state.magnetCache.size >= 400) {
      const oldestKey = state.magnetCache.keys().next().value;
      if (oldestKey !== undefined) state.magnetCache.delete(oldestKey);
    }
    state.magnetCache.set(rid, magnet);
  }

  function getCachedMagnetSync(rid) {
    if (!rid) return "";
    const cached = state.magnetCache.get(rid);
    if (cached && cached.startsWith("magnet:?")) return cached;
    const items = state.searchResults?.items || [];
    const hit = items.find((x) => x.id === rid);
    if (hit && hit.magnet && String(hit.magnet).startsWith("magnet:?")) {
      setCachedMagnet(rid, hit.magnet);
      return hit.magnet;
    }
    return "";
  }

  function findLiveSearchActionBtn(rid, action) {
    if (!rid || !drawerContent) return null;
    return drawerContent.querySelector(`[data-action="${CSS.escape(action)}"][data-rid="${CSS.escape(rid)}"]`);
  }

  function syncResolvedMagnetToDom(rid, magnet) {
    if (!rid || !magnet || !drawerContent) return;
    const btns = drawerContent.querySelectorAll(`[data-rid="${CSS.escape(rid)}"]`);
    for (const b of btns) {
      b.dataset.magnet = magnet;
      if (b.dataset.action === "copy-magnet" && state.waitingCopyRids.has(rid)) {
        markButtonReadyToCopy(b, magnet);
      }
    }
  }

  function resolveResourceMagnet(rid, { signal } = {}) {
    const syncHit = getCachedMagnetSync(rid);
    if (syncHit) return Promise.resolve(syncHit);
    if (state.magnetInflight.has(rid)) return state.magnetInflight.get(rid);
    const p = api(`/api/resources/${encodeURIComponent(rid)}/resolve`, { method: "POST", signal })
      .then((res) => {
        const mag = res?.magnet || "";
        if (mag && mag.startsWith("magnet:?")) {
          setCachedMagnet(rid, mag);
          const h = res?.info_hash || extractMagnetHash(mag);
          const items = state.searchResults?.items || [];
          const hit = items.find((x) => x.id === rid);
          if (hit) {
            hit.magnet = mag;
            if (h) hit.info_hash = h;
          }
          syncResolvedMagnetToDom(rid, mag);
        }
        return mag;
      })
      .finally(() => {
        state.magnetInflight.delete(rid);
      });
    state.magnetInflight.set(rid, p);
    return p;
  }

  function prewarmVisibleSearchMagnets(seq = state.searchSeq) {
    if (state.prewarmAbort) {
      state.prewarmAbort.abort();
      state.prewarmAbort = null;
    }
    const { filtered } = getProcessedSearchItems();
    if (!filtered.length) return;
    const queue = [];
    for (const it of filtered) {
      if (it.id && !getCachedMagnetSync(it.id)) {
        queue.push(it.id);
        if (queue.length >= 16) break;
      }
    }
    if (!queue.length) return;
    const controller = new AbortController();
    state.prewarmAbort = controller;
    let idx = 0;
    // 局域网 HTTP/1.1 同源仅 6 条并发连接上限，限制后台预热为 2 并发，留足 4 条通道给即时搜片与操作请求
    const maxConc = window.isSecureContext ? 4 : 2;
    const concurrency = Math.min(maxConc, queue.length);
    for (let w = 0; w < concurrency; w++) {
      (async () => {
        while (
          idx < queue.length &&
          seq === state.searchSeq &&
          state.drawerMode === "search" &&
          !controller.signal.aborted
        ) {
          const rid = queue[idx++];
          try {
            await resolveResourceMagnet(rid, { signal: controller.signal });
          } catch {
            // 静默忽略单条预热失败或主动取消
          }
        }
      })();
    }
  }

  function buildFallbackDiagText() {
    const d = state.data || {};
    const payload = {
      app: "Cue",
      version: d.version || "",
      mode: d.mode || "",
      has_115: Boolean(d.has_115),
      subscriptions: d.douban ? 1 : 0,
      watchlist_count: (d.watchlist || []).length,
      tasks_count: (d.tasks || []).length,
      worker: d.worker || {},
    };
    return (
      "我在使用 Cue 时遇到问题，以下是自动导出的脱敏诊断信息（不含密码和令牌），请帮我分析原因并给出解决步骤：\n\n" +
      JSON.stringify(payload, null, 2)
    );
  }

  function refreshDiagnosticsSnapshot() {
    api("/api/diagnostics")
      .then((diag) => {
        if (diag) {
          state.cachedDiagText =
            "我在使用 Cue 时遇到问题，以下是自动导出的脱敏诊断信息（不含密码和令牌），请帮我分析原因并给出解决步骤：\n\n" +
            JSON.stringify(diag, null, 2);
        }
      })
      .catch(() => {});
  }

  function copyDiagnosticsSync(triggerBtn = null) {
    const text = state.cachedDiagText || buildFallbackDiagText();
    copySyncNow(text, "已复制脱敏诊断信息，直接发给 AI 即可", triggerBtn);
    refreshDiagnosticsSnapshot();
  }

  async function finishSetup() {
    const finishBtn = $("#setup-finish-btn");
    const origText = finishBtn ? finishBtn.textContent : "";
    const doubanInput = ($("#setup-douban-input")?.value || "").trim();
    if (doubanInput) {
      if (finishBtn) finishBtn.textContent = "正在同步豆瓣…";
      try {
        const res = await api("/api/cue/douban", { method: "POST", body: { input: doubanInput, enabled: true } });
        if (res?.sync_error) {
          showToast(`豆瓣同步失败：${res.sync_error}`);
          if (finishBtn) finishBtn.textContent = origText;
          return;
        }
      } catch (err) {
        showToast(sanitizeUserErrorMessage(err, "豆瓣配置有误"));
        if (finishBtn) finishBtn.textContent = origText;
        return;
      }
    }
    if (state.setupMode === "baidu") {
      if(!state.data?.baidu || !state.data?.site) {
        if(finishBtn) finishBtn.textContent=origText;
        return showToast("请先保存本站授权并扫码绑定百度");
      }
      await api("/api/cue/mode",{method:"POST",body:{mode:"baidu",setup_done:true}});
    } else if (state.setupMode === "115") {
      if (!state.data?.has_115) {
        showToast("请先点上方“扫码绑定 115”，或切到“纯复制磁力”模式");
        if (finishBtn) finishBtn.textContent = origText;
        return;
      }
      const rootInput = ($("#setup-root-input")?.value || "").trim();
      if (rootInput && rootInput !== state.data?.drive?.config?.root) {
        try {
          await api("/api/115/folder", { method: "POST", body: { root: rootInput, create: true } });
        } catch (err) {
          showToast(sanitizeUserErrorMessage(err, "目录保存失败"));
          if (finishBtn) finishBtn.textContent = origText;
          return;
        }
      }
      await api("/api/cue/mode", { method: "POST", body: { mode: "115", setup_done: true } });
    } else {
      await api("/api/cue/mode", { method: "POST", body: { mode: "magnet", setup_done: true } });
    }
    stopQrPoll();
    state.qr = null;
    state.folderBrowser = null;
    if (window.location.hash === "#setup") {
      history.replaceState(null, "", "#home");
    }
    await loadState({ silent: false });
    showToast("配置已保存");
  }

  function syncSearchInputDecor() {
    if (!searchInput) return;
    if (searchClear) searchClear.hidden = !searchInput.value;
  }

  /* ---------- 全局事件代理 ---------- */

  document.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-action]");
    if (!btn) return;
    const action = btn.dataset.action;

    try {
      if(action.startsWith("bd-")) {
        btn.disabled=true;
        try { await baiduAction(btn, action); }
        finally { if(btn.isConnected) btn.disabled=false; }
      } else if (action === "cue-center") {
        cueCenterFilm();
      } else if (action === "switch-deck") {
        const nextDeck = btn.dataset.deck;
        if (state.deck !== nextDeck) {
          const curItems = currentDeckItems();
          if (curItems.length > 0) {
            const curRound = Math.round(state.phys.pos);
            state.savedPosByDeck[activeDeckKey()] =
              curItems.length >= 8 ? wrapIndex(curRound, curItems.length) : clamp(curRound, 0, curItems.length - 1);
          }
          state.deck = nextDeck;
          closeDrawer();
          const nextItems = currentDeckItems();
          if (nextDeck === "mine" && nextItems.length === 0) {
            renderHomeView({ animate: true, choreo: "switch" });
            return;
          }
          const hasTrack = Boolean($("#cf-track"));
          if (!hasTrack) {
            renderHomeView({ animate: true, choreo: "switch" });
            return;
          }
          renderTopbarAndDock();
          const subEl = $("#hero-sub");
          if (subEl) subEl.textContent = computeHeroSubtitle();

          const fallbackIdx = defaultDeckIndex(nextItems.length);
          const savedIdx = state.savedPosByDeck[activeDeckKey()];
          const startIdx = wrapIndex(savedIdx !== undefined ? savedIdx : fallbackIdx, nextItems.length);
          startChoreography("switch", startIdx);
        }
      } else if (action === "close-drawer") {
        closeDrawer();
      } else if (action === "back-to-sheet") {
        restoreSheetFromSearch();
      } else if (action === "retry-search") {
        if (state.query) await runSearch(state.query);
      } else if (action === "open-sheet") {
        openSheetDrawer(btn.dataset.tab || "watchlist");
      } else if (action === "sheet-tab") {
        state.sheetTab = btn.dataset.tab || "watchlist";
        drawerContent.innerHTML = renderSheetDrawerHtml(true);
      } else if (action === "focus-on-stage") {
        const key = btn.dataset.key || "";
        const wlId = btn.dataset.wlId || "";
        const cleanTitle = btn.dataset.clean || "";
        const mine = buildMineDeck();
        const idx = mine.findIndex(
          (x) =>
            x.key === key ||
            (wlId && x.wlId === wlId) ||
            (cleanTitle && x.cleanKey === cleanTitle)
        );
        if (idx >= 0) {
          const switchedDeck = state.deck !== "mine" || !$("#cf-track");
          state.deck = "mine";
          state.savedPosByDeck.mine = idx;
          closeDrawer();
          if (switchedDeck) {
            renderHomeView({ animate: true, choreo: "switch" });
          } else {
            renderTopbarAndDock();
            const subEl = $("#hero-sub");
            if (subEl) subEl.textContent = computeHeroSubtitle();
            const len = mine.length;
            if (len >= 8) {
              // 按模 len 最短圆周距离滑过去，绝不狂甩 200 张卡
              const baseRound = Math.round(state.phys.pos);
              const curMod = wrapIndex(baseRound, len);
              let delta = idx - curMod;
              if (delta > len / 2) delta -= len;
              else if (delta < -len / 2) delta += len;
              state.phys.target = baseRound + delta;
            } else {
              state.phys.target = clampTargetIfNonCircular(idx);
            }
            wakePhysics();
          }
        }
      } else if (action === "watch-item") {
        btn.disabled = true;
        btn.textContent = "开启中…";
        try {
          await api(`/api/watchlist/${encodeURIComponent(btn.dataset.wid)}/watch`, { method: "POST" });
          await loadState({ silent: true });
          refreshLiveSurfaces();
          showToast("已开启自动追更，正在后台检索高清片源");
        } finally {
          if (btn.isConnected) btn.disabled = false;
        }
      } else if (action === "watchlist-dismiss") {
        btn.disabled = true;
        try {
          await api(`/api/watchlist/${encodeURIComponent(btn.dataset.wid)}`, { method: "DELETE" });
          await loadState({ silent: true });
          refreshLiveSurfaces();
          showToast("已从我的片单移除");
        } finally {
          if (btn.isConnected) btn.disabled = false;
        }
      } else if (action === "watch-all-baseline") {
        btn.disabled = true;
        const old = btn.textContent;
        btn.textContent = "正在开启…";
        try {
          const r = await api("/api/watchlist/watch-all", { method: "POST" });
          await loadState({ silent: true });
          refreshLiveSurfaces();
          if (dialogEl.open && !state.dialogClosing) renderSettingsDialog({ preserveDrafts: true });
          showToast(`已将 ${r.updated || 0} 部既往想看纳入自动追更`);
        } finally {
          if (btn.isConnected) {
            btn.disabled = false;
            btn.textContent = old;
          }
        }
      } else if (action === "top-douban") {
        if (!state.data?.douban) {
          openSettingsDialog({ focusDouban: true });
        } else {
          btn.disabled = true;
          const origText = btn.textContent;
          btn.textContent = "同步中…";
          try {
            await api(`/api/subscriptions/${encodeURIComponent(state.data.douban.id)}/sync`, { method: "POST" });
            await loadState({ silent: true });
            refreshLiveSurfaces();
            showToast("豆瓣想看已同步");
          } finally {
            btn.disabled = false;
            btn.textContent = origText;
          }
        }
      } else if (action === "setup-mode") {
        stopBaiduQr();
        stopQrPoll();
        state.qr = null;
        state.folderReqSeq += 1;
        state.folderBrowser = null;
        state.setupMode = btn.dataset.mode;
        renderSetupView({ animate: false });
      } else if (action === "setup-finish") {
        btn.disabled = true;
        try {
          await finishSetup();
        } finally {
          if (btn.isConnected) btn.disabled = false;
        }
      } else if (action === "setup-skip") {
        if (window.location.hash === "#setup") history.replaceState(null, "", "#home");
        await loadState({ silent: false });
      } else if (action === "qr-start") {
        await startQrLogin(btn.dataset.scope || "settings", state.qrApp);
      } else if (action === "qr-retry") {
        await startQrLogin(state.qrScope || "settings", state.qrApp);
      } else if (action === "qr-cancel") {
        stopQrPoll();
        state.qr = null;
        refreshQrSlot();
      } else if (action === "unbind-115") {
        btn.disabled = true;
        try {
          await api("/api/cue/115", { method: "DELETE" });
          stopQrPoll();
          state.qr = null;
          state.folderBrowser = null;
          await loadState({ silent: true });
          state.settingsMode = state.data?.mode || "magnet";
          refreshLiveSurfaces();
          if (dialogEl.open) renderSettingsDialog();
          else if (state.view === "setup") renderSetupView({ animate: false });
          showToast("已解绑 115 网盘，自动切回纯复制磁力模式");
        } finally {
          if (btn.isConnected) btn.disabled = false;
        }
      } else if (action === "folder-browse") {
        await openFolderBrowser(btn.dataset.scope || "settings", "/");
      } else if (action === "folder-enter") {
        await openFolderBrowser(state.folderBrowser?.scope || "settings", btn.dataset.path || "/");
      } else if (action === "folder-pick") {
        if (btn.disabled) return;
        const picked = btn.dataset.path || "/Cue影音";
        const scope = state.folderBrowser?.scope || "settings";
        btn.disabled = true;
        try {
          if (state.data?.has_115) {
            await api("/api/115/folder", { method: "POST", body: { root: picked, create: false } });
            await loadState({ silent: true });
          }
          const inp = scope === "setup" ? $("#setup-root-input") : $("#settings-root-input");
          if (inp) inp.value = picked;
          state.folderReqSeq += 1;
          state.folderBrowser = null;
          refreshFolderSlot();
          if (state.data?.has_115) {
            refreshLiveSurfaces();
            if (dialogEl.open && !state.dialogClosing) renderSettingsDialog({ preserveDrafts: true });
            showToast(`已切换保存目录至 ${picked}`);
          } else {
            showToast(`已选择目录 ${picked}`);
          }
        } finally {
          if (btn.isConnected) btn.disabled = false;
        }
      } else if (action === "folder-close") {
        state.folderReqSeq += 1;
        state.folderBrowser = null;
        refreshFolderSlot();
      } else if (action === "save-folder") {
        const root = ($("#settings-root-input")?.value || "").trim();
        if (!root || btn.disabled) return;
        btn.disabled = true;
        try {
          await api("/api/115/folder", { method: "POST", body: { root, create: true } });
          await loadState({ silent: true });
          refreshLiveSurfaces();
          showToast(`已切换保存目录至 ${root}`);
          if (dialogEl.open && !state.dialogClosing) renderSettingsDialog({ preserveDrafts: true });
        } finally {
          if (btn.isConnected) btn.disabled = false;
        }
      } else if (action === "settings-mode") {
        if (btn.disabled) return;
        btn.disabled = true;
        try {
          stopQrPoll();
          state.qr = null;
          state.folderReqSeq += 1;
          state.folderBrowser = null;
          stopBaiduQr();
          state.settingsMode = btn.dataset.mode;
          if (state.settingsMode === "115" && state.data?.has_115 && state.data?.mode !== "115") {
            await api("/api/cue/mode", { method: "POST", body: { mode: "115", setup_done: true } });
            await loadState({ silent: true });
            refreshLiveSurfaces();
            showToast("已切换为 115 自动入库模式");
          } else if (state.settingsMode === "magnet" && state.data?.mode !== "magnet") {
            await api("/api/cue/mode", { method: "POST", body: { mode: "magnet", setup_done: true } });
            await loadState({ silent: true });
            refreshLiveSurfaces();
            showToast("已切换为纯复制磁力模式");
          }
          if (dialogEl.open && !state.dialogClosing) renderSettingsDialog({ preserveDrafts: true });
        } finally {
          if (btn.isConnected) btn.disabled = false;
        }
      } else if (action === "apply-magnet-mode") {
        if (btn.disabled) return;
        btn.disabled = true;
        try {
          await api("/api/cue/mode", { method: "POST", body: { mode: "magnet", setup_done: true } });
          await loadState({ silent: true });
          refreshLiveSurfaces();
          if (dialogEl.open && !state.dialogClosing) renderSettingsDialog({ preserveDrafts: true });
          showToast("已切换为纯复制磁力模式");
        } finally {
          if (btn.isConnected) btn.disabled = false;
        }
      } else if (action === "unbind-douban") {
        if (btn.disabled) return;
        btn.disabled = true;
        try {
          await api("/api/cue/douban", { method: "DELETE" });
          await loadState({ silent: true });
          refreshLiveSurfaces();
          if (dialogEl.open && !state.dialogClosing) renderSettingsDialog();
          showToast("已取消豆瓣监测");
        } finally {
          if (btn.isConnected) btn.disabled = false;
        }
      } else if (action === "close-dialog") {
        closeDialog();
      } else if (action === "open-settings-douban") {
        const hadDrawer = Boolean(state.drawerMode);
        if (hadDrawer && state.overlayDepth > 1) popOverlayHistoryTo(1);
        closeDrawer({ keepHistory: hadDrawer });
        openSettingsDialog({ focusDouban: true });
      } else if (action === "open-settings-advanced") {
        const hadDrawer = Boolean(state.drawerMode);
        if (hadDrawer && state.overlayDepth > 1) popOverlayHistoryTo(1);
        closeDrawer({ keepHistory: hadDrawer });
        openSettingsDialog({ openAdvanced: true });
      } else if (action === "open-115-bind") {
        const hadDrawer = Boolean(state.drawerMode);
        if (hadDrawer && state.overlayDepth > 1) popOverlayHistoryTo(1);
        closeDrawer({ keepHistory: hadDrawer });
        openSettingsDialog();
        if (!state.data?.demo_mode) {
          state.settingsMode = "115";
          renderSettingsDialog();
        }
      } else if (action === "reopen-setup") {
        closeDialog();
        closeDrawer();
        if (!state.data?.demo_mode && window.location.hash !== "#setup") {
          history.replaceState(null, "", "#setup");
        }
        contentEl.classList.add("view-fading");
        setTimeout(() => {
          contentEl.classList.remove("view-fading");
          state.view = "setup";
          state.setupMode = state.data?.mode || "115";
          renderSetupView({ animate: true });
        }, 200);
      } else if (action === "copy-lan-url") {
        const url = btn.dataset.url || resolveLanShortcutUrl(state.data);
        copySyncNow(url, "已复制快捷指令接口地址，可在 iPhone 快捷指令中直接粘贴", btn);
      } else if (action === "disable-remote-access") {
        if (btn.disabled) return;
        btn.disabled = true;
        try {
          const wasExternal = Boolean(state.data?.is_external_request);
          await api("/api/cue/remote-access", { method: "POST", body: { enabled: false, password: "" } });
          if (wasExternal) {
            window.location.replace("/");
            return;
          }
          await loadState({ silent: true });
          refreshLiveSurfaces();
          if (dialogEl.open && !state.dialogClosing) renderSettingsDialog({ preserveDrafts: true });
          showToast("已关闭外网访问，恢复公网自动拦截");
        } finally {
          if (btn.isConnected) btn.disabled = false;
        }
      } else if (action === "remote-logout") {
        if (btn.disabled) return;
        btn.disabled = true;
        try {
          await api("/api/auth/logout", { method: "POST" });
          window.location.replace("/");
        } finally {
          if (btn.isConnected) btn.disabled = false;
        }
      } else if (action === "copy-deploy-cmd") {
        const which = btn.dataset.cmd;
        const txt = which === "win" ? DEMO_CMD_WIN : which === "fnos" ? DEMO_CMD_FNOS : DEMO_CMD_MAC;
        const label = which === "fnos" ? "已复制飞牛 Compose 配置，打开飞牛 Docker 粘贴即可" : "已复制一键启动命令";
        copySyncNow(txt, label, btn);
      } else if (action === "copy-diag") {
        copyDiagnosticsSync(btn);
      } else if (action === "filter-res") {
        state.filterRes = btn.dataset.res;
        if (state.drawerMode === "search") {
          drawerContent.innerHTML = renderSearchDrawerHtml(true);
          prewarmVisibleSearchMagnets(state.searchSeq);
        }
      } else if (action === "save-115") {
        const rid = btn.dataset.rid;
        btn.disabled = true;
        const oldText = btn.textContent;
        btn.textContent = "提交中…";
        try {
          const task = await api("/api/tasks", { method: "POST", body: { resource_id: rid } });
          if (task?.id && rid) {
            state.taskByRid.set(rid, task.id);
            const hit = (state.searchResults?.items || []).find((x) => x.id === rid);
            if (hit && task.info_hash) hit.info_hash = task.info_hash;
          }
          // 局部原地立即变更为“正在存 115”，零滚动跳动
          if (btn.isConnected) {
            const badgeEl = document.createElement("span");
            badgeEl.className = "badge blue num";
            badgeEl.textContent = "正在存 115";
            btn.replaceWith(badgeEl);
          }
          await loadState({ silent: true });
          refreshLiveSurfaces();
          showToast("已提交到 115 离线下载");
        } catch (err) {
          if (btn.isConnected) {
            btn.disabled = false;
            btn.textContent = oldText;
          }
          showToast(sanitizeUserErrorMessage(err, "提交 115 失败"));
        }
      } else if (action === "copy-magnet") {
        const rid = btn.dataset.rid;
        const readyMag = btn.dataset.magnet || getCachedMagnetSync(rid);
        if (readyMag && readyMag.startsWith("magnet:?")) {
          state.waitingCopyRids.delete(rid);
          copySyncNow(readyMag, "已复制磁力链", btn);
          return;
        }
        const reqSeq = state.searchSeq;
        const orig = rememberOrigButtonLabel(btn, "复制磁力");
        if (
          window.isSecureContext &&
          navigator.clipboard &&
          typeof navigator.clipboard.write === "function" &&
          typeof window.ClipboardItem === "function"
        ) {
          btn.disabled = true;
          state.waitingCopyRids.add(rid);
          btn.textContent = "获取中…";
          try {
            const blobPromise = resolveResourceMagnet(rid).then((mag) => {
              if (!mag || !mag.startsWith("magnet:?")) throw new Error("无效的磁力链");
              return new Blob([mag], { type: "text/plain" });
            });
            await navigator.clipboard.write([new window.ClipboardItem({ "text/plain": blobPromise })]);
            state.waitingCopyRids.delete(rid);
            if (reqSeq !== state.searchSeq || state.drawerMode !== "search") return;
            const liveBtn = findLiveSearchActionBtn(rid, "copy-magnet") || btn;
            liveBtn.disabled = false;
            flashCopiedButton(liveBtn, orig);
            showToast("已复制磁力链");
          } catch (err) {
            if (reqSeq !== state.searchSeq || state.drawerMode !== "search") {
              state.waitingCopyRids.delete(rid);
              return;
            }
            const liveBtn = findLiveSearchActionBtn(rid, "copy-magnet") || btn;
            liveBtn.disabled = false;
            let lateMag = getCachedMagnetSync(rid);
            if (!lateMag && state.magnetInflight.has(rid)) {
              try {
                lateMag = await state.magnetInflight.get(rid);
              } catch {
                lateMag = "";
              }
            }
            if (reqSeq !== state.searchSeq || state.drawerMode !== "search") {
              state.waitingCopyRids.delete(rid);
              return;
            }
            const curBtn = findLiveSearchActionBtn(rid, "copy-magnet") || liveBtn;
            if (lateMag && lateMag.startsWith("magnet:?")) {
              if (execCopyFallback(lateMag)) {
                state.waitingCopyRids.delete(rid);
                flashCopiedButton(curBtn, orig);
                showToast("已复制磁力链");
              } else {
                markButtonReadyToCopy(curBtn, lateMag);
                showToast("磁力已就绪，再点一下即可复制");
              }
            } else {
              state.waitingCopyRids.delete(rid);
              curBtn.classList.remove("is-ready-copy");
              curBtn.textContent = orig;
              showToast(sanitizeUserErrorMessage(err, "获取磁力链失败，请稍后重试"));
            }
          }
          return;
        }
        btn.disabled = true;
        state.waitingCopyRids.add(rid);
        btn.textContent = "获取中…";
        try {
          const magnet = await resolveResourceMagnet(rid);
          if (!magnet || !magnet.startsWith("magnet:?")) throw new Error("无效的磁力链");
          if (reqSeq !== state.searchSeq || state.drawerMode !== "search") {
            state.waitingCopyRids.delete(rid);
            return;
          }
          const liveBtn = findLiveSearchActionBtn(rid, "copy-magnet") || btn;
          liveBtn.disabled = false;
          if (execCopyFallback(magnet)) {
            state.waitingCopyRids.delete(rid);
            flashCopiedButton(liveBtn, orig);
            showToast("已复制磁力链");
          } else {
            markButtonReadyToCopy(liveBtn, magnet);
            showToast("磁力已就绪，再点一下即可复制");
          }
        } catch (err) {
          state.waitingCopyRids.delete(rid);
          if (reqSeq !== state.searchSeq || state.drawerMode !== "search") return;
          const liveBtn = findLiveSearchActionBtn(rid, "copy-magnet") || btn;
          liveBtn.disabled = false;
          liveBtn.classList.remove("is-ready-copy");
          liveBtn.textContent = orig;
          showToast(sanitizeUserErrorMessage(err, "获取磁力链失败，请稍后重试"));
        }
      } else if (action === "open-magnet") {
        if (btn.disabled) return;
        const rid = btn.dataset.rid;
        const readyMag = btn.dataset.magnet || getCachedMagnetSync(rid);
        const launchMagnet = (mag) => {
          let copied = execCopyFallback(mag);
          if (!copied && window.isSecureContext && navigator.clipboard?.writeText) {
            copied = true;
            navigator.clipboard.writeText(mag).catch(() => {});
          }
          const a = document.createElement("a");
          a.href = mag;
          a.rel = "noreferrer";
          document.body.appendChild(a);
          a.click();
          a.remove();
          showToast(
            copied ? "已复制磁力链，正在尝试唤起下载器" : "正在尝试唤起下载器（如需复制请点复制磁力）"
          );
        };
        if (readyMag && readyMag.startsWith("magnet:?")) {
          launchMagnet(readyMag);
          return;
        }
        const reqSeq = state.searchSeq;
        btn.disabled = true;
        try {
          const magnet = await resolveResourceMagnet(rid);
          if (!magnet || !magnet.startsWith("magnet:?")) throw new Error("无效的磁力链");
          if (reqSeq !== state.searchSeq || state.drawerMode !== "search") return;
          launchMagnet(magnet);
        } finally {
          if (btn.isConnected) btn.disabled = false;
        }
      } else if (action === "copy-raw-magnet") {
        copySyncNow(btn.dataset.magnet || "", "已复制高清磁力链", btn);
      } else if (action === "quick-search") {
        const title = btn.dataset.title || "";
        if (state.drawerMode === "sheet") {
          const curBody = $(".drawer-body", drawerContent);
          state.returnToSheet = {
            tab: state.sheetTab,
            filter: state.sheetFilter,
            scrollTop: curBody ? curBody.scrollTop : 0,
          };
        }
        if (searchInput) {
          searchInput.value = title;
          state.searchFilledFromCard = true;
          syncSearchInputDecor();
        }
        await runSearch(title, state.data?.watchlist?.find(w=>w.id===btn.dataset.wid));
      } else if (action === "sync-douban") {
        btn.disabled = true;
        const orig = btn.textContent;
        btn.textContent = "同步中…";
        try {
          await api(`/api/subscriptions/${encodeURIComponent(btn.dataset.sid)}/sync`, { method: "POST" });
          await loadState({ silent: true });
          refreshLiveSurfaces();
          showToast("豆瓣想看已同步");
        } finally {
          if (btn.isConnected) {
            btn.disabled = false;
            btn.textContent = orig;
          }
        }
      } else if (action === "task-retry") {
        if (btn.disabled) return;
        btn.disabled = true;
        try {
          await api(`/api/tasks/${encodeURIComponent(btn.dataset.tid)}/retry`, { method: "POST", body: {} });
          await loadState({ silent: true });
          refreshLiveSurfaces();
          showToast("已重新排队提交");
        } finally {
          if (btn.isConnected) btn.disabled = false;
        }
      } else if (action === "task-retry-confirm") {
        if (btn.disabled) return;
        btn.disabled = true;
        try {
          await api(`/api/tasks/${encodeURIComponent(btn.dataset.tid)}/retry`, {
            method: "POST",
            body: { confirm_not_submitted: true },
          });
          await loadState({ silent: true });
          refreshLiveSurfaces();
          showToast("已重新提交到 115");
        } finally {
          if (btn.isConnected) btn.disabled = false;
        }
      } else if (action === "task-cancel") {
        if (btn.disabled) return;
        btn.disabled = true;
        try {
          await api(`/api/tasks/${encodeURIComponent(btn.dataset.tid)}/cancel`, { method: "POST" });
          await loadState({ silent: true });
          refreshLiveSurfaces();
          showToast("已取消任务");
        } finally {
          if (btn.isConnected) btn.disabled = false;
        }
      } else if (action === "task-delete") {
        if (btn.disabled) return;
        btn.disabled = true;
        try {
          await api(`/api/tasks/${encodeURIComponent(btn.dataset.tid)}`, { method: "DELETE" });
          await loadState({ silent: true });
          refreshLiveSurfaces();
          showToast("已移除任务记录");
        } finally {
          if (btn.isConnected) btn.disabled = false;
        }
      } else if (action === "test-conn") {
        if (btn.disabled) return;
        btn.disabled = true;
        try {
          const r = await api(`/api/connections/${encodeURIComponent(btn.dataset.cid)}/test`, { method: "POST" });
          showToast(r.message || "连接正常");
        } finally {
          if (btn.isConnected) btn.disabled = false;
        }
      } else if (action === "del-conn") {
        if (btn.disabled) return;
        btn.disabled = true;
        try {
          await api(`/api/connections/${encodeURIComponent(btn.dataset.cid)}`, { method: "DELETE" });
          await loadState({ silent: true });
          refreshLiveSurfaces();
          if (dialogEl.open && !state.dialogClosing) renderSettingsDialog({ openAdvanced: true, preserveDrafts: true });
          showToast("已删除连接");
        } finally {
          if (btn.isConnected) btn.disabled = false;
        }
      }
    } catch (err) {
      showToast(sanitizeUserErrorMessage(err, "操作失败"));
    }
  });

  /* ---------- 表单提交、实时过滤与全局键盘控制 ---------- */

  searchForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const q = (searchInput?.value || "").trim();
    if (!q) {
      cueCenterFilm();
      return;
    }
    state.returnToSheet = null;
    await runSearch(q);
  });

  searchInput.addEventListener("input", () => {
    state.searchFilledFromCard = false;
    syncSearchInputDecor();
  });

  searchClear.addEventListener("click", () => {
    cancelActiveSearch();
    searchInput.value = "";
    state.query = "";
    state.searchFilledFromCard = false;
    syncSearchInputDecor();
    if (state.drawerMode === "search") closeDrawer();
    searchInput.focus();
  });

  drawerContent.addEventListener("compositionstart", (e) => {
    if (e.target && e.target.id === "sheet-filter-input") state.isFilterComposing = true;
  });
  drawerContent.addEventListener("compositionend", (e) => {
    if (e.target && e.target.id === "sheet-filter-input") {
      state.isFilterComposing = false;
      state.sheetFilter = e.target.value || "";
      const slot = $("#sheet-list-slot", drawerContent);
      if (slot) slot.innerHTML = renderWatchlistRowsHtml(false);
      if (state.pendingSheetRefresh) {
        state.pendingSheetRefresh = false;
        const topBar = $(".sheet-filter-top", drawerContent);
        if (topBar && state.data?.douban) {
          topBar.innerHTML = renderWatchlistFilterTopInnerHtml(state.data);
        }
        e.target.placeholder = `在 ${(state.data?.watchlist || []).length} 部想看片单中快速搜索片名或年份...`;
      }
    }
  });

  drawerContent.addEventListener("input", (e) => {
    if (e.target && e.target.id === "sheet-filter-input") {
      if (state.isFilterComposing) return;
      state.sheetFilter = e.target.value || "";
      const slot = $("#sheet-list-slot", drawerContent);
      if (slot) {
        slot.innerHTML = renderWatchlistRowsHtml(false);
      }
    }
  });

  let drawerBackdropDownTarget = null;
  drawerBackdrop.addEventListener("pointerdown", (e) => {
    drawerBackdropDownTarget = e.target;
  });
  drawerBackdrop.addEventListener("click", (e) => {
    if (e.target === drawerBackdrop && drawerBackdropDownTarget === drawerBackdrop) closeDrawer();
    drawerBackdropDownTarget = null;
  });

  const prewarmRowOnApproach = (e) => {
    if (state.drawerMode !== "search") return;
    const row = e.target.closest?.(".row-item");
    if (!row) return;
    const btn = row.querySelector?.("[data-rid]");
    const rid = btn?.dataset?.rid;
    if (rid && !rid.startsWith("bd-") && !getCachedMagnetSync(rid)) {
      resolveResourceMagnet(rid).catch(() => {});
    }
  };
  drawerContent.addEventListener("pointerover", prewarmRowOnApproach, { passive: true });
  drawerContent.addEventListener("touchstart", prewarmRowOnApproach, { passive: true });

  document.addEventListener("submit", async (e) => {
    const form = e.target;
    if (form.id === "settings-douban-form") {
      e.preventDefault();
      const input = ($("#settings-douban-input")?.value || "").trim();
      const enabled = Boolean($("#settings-douban-enabled")?.checked);
      if (!input) {
        showToast("请先粘贴豆瓣主页链接或 ID");
        return;
      }
      const submitBtn = $("#settings-douban-submit");
      const origLabel = submitBtn ? submitBtn.textContent : "保存并同步";
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "正在同步豆瓣…";
      }
      try {
        const res = await api("/api/cue/douban", { method: "POST", body: { input, enabled } });
        await loadState({ silent: true });
        refreshLiveSurfaces();
        renderSettingsDialog();
        showToast(res.sync_error ? `已保存账号，但同步未完成：${res.sync_error}` : "豆瓣账号已保存并同步");
      } catch (err) {
        if (submitBtn && submitBtn.isConnected) {
          submitBtn.disabled = false;
          submitBtn.textContent = origLabel;
        }
        showToast(sanitizeUserErrorMessage(err, "豆瓣保存失败"));
      }
    } else if (form.id === "remote-access-form") {
      e.preventDefault();
      const pwInput = $("#remote-access-password");
      const password = (pwInput?.value || "").trim();
      if (password.length < 4 || password.length > 128) {
        showToast("个人访问密码长度须在 4 至 128 位之间");
        pwInput?.focus();
        return;
      }
      const submitBtn = $("#remote-access-save-btn");
      if (submitBtn?.disabled) return;
      const hadPassword = Boolean(state.data?.remote_password_enabled);
      if (submitBtn) submitBtn.disabled = true;
      try {
        await api("/api/cue/remote-access", {
          method: "POST",
          body: { enabled: true, password },
        });
        if (pwInput) pwInput.value = "";
        await loadState({ silent: true });
        refreshLiveSurfaces();
        if (dialogEl.open && !state.dialogClosing) renderSettingsDialog({ preserveDrafts: true });
        showToast(hadPassword ? "个人访问密码已更新，旧登录设备已失效" : "外网访问密码已保存");
      } catch (err) {
        showToast(sanitizeUserErrorMessage(err, "保存访问密码失败"));
      } finally {
        if (submitBtn?.isConnected) submitBtn.disabled = false;
      }
    } else if (form.id === "add-source-form") {
      e.preventDefault();
      const submitBtn = form.querySelector('[type="submit"]');
      if (submitBtn?.disabled) return;
      const kind = $("#src-kind").value;
      const url = $("#src-url").value.trim();
      const token = $("#src-token").value.trim();
      const name = $("#src-name").value.trim() || "默认片源";
      const config = { url };
      if (token) config.token = token;
      if (kind === "alist") config.root = "/";
      if (submitBtn) submitBtn.disabled = true;
      try {
        await api("/api/connections", { method: "POST", body: { name, kind, config, enabled: true } });
        await loadState({ silent: true });
        refreshLiveSurfaces();
        renderSettingsDialog({ openAdvanced: true });
        showToast("片源已保存");
      } catch (err) {
        showToast(sanitizeUserErrorMessage(err, "片源保存失败"));
      } finally {
        if (submitBtn?.isConnected) submitBtn.disabled = false;
      }
    } else if (form.id === "manual-import-form") {
      e.preventDefault();
      const submitBtn = form.querySelector('[type="submit"]');
      if (submitBtn?.disabled) return;
      const title = $("#imp-title").value.trim();
      const magnet = $("#imp-magnet").value.trim();
      if (submitBtn) submitBtn.disabled = true;
      try {
        if(/pan\.baidu\.com\//i.test(magnet)) {
          if(!state.data.baidu) return showToast("请先扫码绑定百度网盘");
          const item=await api("/api/import",{method:"POST",body:{title:title||"百度分享",share:magnet}});
          const c=state.data.baidu.config;
          if(!window.confirm(`将「${item.title}」整份转存到百度网盘 ${c.account} 的 ${c.root}？`)) return;
          const task=await api("/api/tasks",{method:"POST",body:{resource_id:item.id,downloader_id:"baidu"}});
          showToast(task.message);
          form.reset();
          await loadState({silent:true});
          refreshLiveSurfaces();
          return;
        }
        if(!title) return showToast("请填写片名");
        const item = await api("/api/import", { method: "POST", body: { title, magnet } });
        if (state.data?.mode === "115" && state.data?.has_115) {
          await api("/api/tasks", { method: "POST", body: { resource_id: item.id } });
          await loadState({ silent: true });
          refreshLiveSurfaces();
          showToast("已提交到 115 离线下载");
        } else {
          showToast("已保存到本地索引，搜片时可直接找到");
        }
        form.reset();
      } catch (err) {
        showToast(sanitizeUserErrorMessage(err, "提交失败"));
      } finally {
        if (submitBtn?.isConnected) submitBtn.disabled = false;
      }
    } else if (form.id === "add-cd2-form") {
      e.preventDefault();
      const submitBtn = form.querySelector('[type="submit"]');
      if (submitBtn?.disabled) return;
      const url = $("#cd2-url").value.trim();
      const root = $("#cd2-root").value.trim();
      const token = $("#cd2-token").value.trim();
      const config = { url, root };
      if (token) config.token = token;
      if (submitBtn) submitBtn.disabled = true;
      try {
        await api("/api/connections", {
          method: "POST",
          body: { name: "CD2 · 115", kind: "cd2", config, enabled: true },
        });
        await loadState({ silent: true });
        refreshLiveSurfaces();
        renderSettingsDialog({ openAdvanced: true });
        showToast("CD2 连接已保存");
      } catch (err) {
        showToast(sanitizeUserErrorMessage(err, "CD2 保存失败"));
      } finally {
        if (submitBtn?.isConnected) submitBtn.disabled = false;
      }
    }
  });

  document.addEventListener("change", async (e) => {
    if (e.target.id === "qr-channel-select") {
      const nextChannel = e.target.value || "alipaymini";
      await startQrLogin(state.qrScope || "settings", nextChannel);
      return;
    }
    if (e.target.id === "import-client-json") {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const obj = JSON.parse(await file.text());
        const url = obj.url || obj.gateway_url || "";
        const token = obj.token || obj.access_token || "";
        if (!url) throw new Error("文件中未找到网关地址 url");
        const config = { url };
        if (token) config.token = token;
        await api("/api/connections", {
          method: "POST",
          body: { name: obj.name || "导入的片源网关", kind: "gateway", config, enabled: true },
        });
        await loadState({ silent: true });
        refreshLiveSurfaces();
        renderSettingsDialog({ openAdvanced: true });
        showToast("已导入片源配置");
      } catch (err) {
        showToast(sanitizeUserErrorMessage(err, "配置文件格式不正确"));
      }
      e.target.value = "";
    }
  });

  document.addEventListener("keydown", (e) => {
    const tag = (e.target?.tagName || "").toLowerCase();
    const isTyping = tag === "input" || tag === "textarea" || tag === "select" || e.target?.isContentEditable;

    const hasOpenDialog = Boolean(dialogEl.open && !state.dialogClosing);

    if (e.key === "Escape") {
      if (hasOpenDialog) return;
      if (state.drawerMode === "search" && state.returnToSheet) {
        e.preventDefault();
        restoreSheetFromSearch();
        return;
      }
      if (state.drawerMode) {
        e.preventDefault();
        closeDrawer();
      }
      return;
    }

    if (isTyping) return;

    if (e.key === "/" && state.view === "home" && !hasOpenDialog) {
      e.preventDefault();
      if (searchInput) {
        searchInput.focus();
        searchInput.select();
      }
      return;
    }

    if (state.view === "home" && !state.drawerMode && !hasOpenDialog) {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        nudgeTargetBy(-1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        nudgeTargetBy(1);
      } else if (e.key === "Enter") {
        e.preventDefault();
        cueCenterFilm();
      }
    }
  });

  let dialogDownTarget = null;
  dialogEl.addEventListener("pointerdown", (e) => {
    dialogDownTarget = e.target;
  });
  dialogEl.addEventListener("click", (e) => {
    if (e.target === dialogEl && dialogDownTarget === dialogEl) closeDialog();
    dialogDownTarget = null;
  });

  dialogEl.addEventListener("close", () => {
    state.dialogClosing = false;
    if (!supportsToastPopover && toastEl && toastEl.parentElement !== document.body) {
      document.body.appendChild(toastEl);
    }
    syncOverlayBackdropState();
    if (state.pendingSurfaceRefresh) {
      state.pendingSurfaceRefresh = false;
      refreshLiveSurfaces();
    }
  });

  dialogEl.addEventListener("focusin", (e) => {
    if (window.innerWidth > 820) return;
    const tag = (e.target?.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "select") {
      setTimeout(() => {
        if (document.activeElement === e.target && e.target.isConnected) {
          try {
            e.target.scrollIntoView({ block: "nearest", behavior: "smooth" });
          } catch {
            // 忽略旧浏览器不支持项
          }
        }
      }, 280);
    }
  });

  dialogEl.addEventListener("cancel", (e) => {
    e.preventDefault();
    closeDialog();
  });

  openSettingsBtn.addEventListener("click", () => openSettingsDialog());
  modePill.addEventListener("click", () => openSettingsDialog());

  brandLink.addEventListener("click", (e) => {
    e.preventDefault();
    if (!state.data) return;
    if (state.drawerMode) {
      closeDrawer();
      return;
    }
    if (state.view === "setup") {
      if (window.location.hash === "#setup") history.replaceState(null, "", "#home");
      contentEl.classList.add("view-fading");
      setTimeout(() => {
        contentEl.classList.remove("view-fading");
        state.view = "home";
        renderHomeView({ animate: true, choreo: "intro" });
      }, 180);
    }
  });

  window.addEventListener("hashchange", () => {
    const d = state.data;
    if (!d || d.demo_mode) return;
    const wantSetup = window.location.hash === "#setup";
    const nextView = wantSetup ? "setup" : "home";
    if (state.view !== nextView) {
      stopQrPoll();
      state.qr = null;
      state.folderBrowser = null;
      if (dialogEl.open && !state.dialogClosing) closeDialog();
      if (state.drawerMode) closeDrawer();
      state.view = nextView;
      if (nextView === "setup") {
        state.setupMode = d.mode || (d.has_115 ? "115" : "magnet");
        renderSetupView({ animate: true });
      } else {
        renderHomeView({ animate: true, choreo: "intro" });
      }
    }
  });

  /* ---------- 初始化与静默指纹轮询 ---------- */

  async function boot() {
    try {
      await loadState({ silent: false });
    } catch (err) {
      dockWrap.hidden = true;
      contentEl.innerHTML = `
        <div class="setup-shell">
          <div class="setup-head">
            <h1>Cue 服务暂未就绪</h1>
            <p>${esc(sanitizeUserErrorMessage(err, "无法连接后端接口，请检查 8766 服务状态"))}</p>
          </div>
        </div>
      `;
    }
    state.pollTimer = setInterval(() => {
      if (document.hidden) return;
      loadState({ silent: true }).catch(() => {});
    }, 6000);
  }

  boot();
})();
