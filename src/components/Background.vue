<template>
  <div class="bg" ref="rootEl" :style="paletteStyle" aria-hidden="true">
    <div v-show="!wallpaperReady || fadeWallpaper" class="aurora">
      <span class="blob b1"></span>
      <span class="blob b2"></span>
      <span class="blob b3"></span>
      <span class="blob b4"></span>
    </div>
    <div
      v-if="wallpaperSrc"
      class="wallpaper"
      :class="{ ready: wallpaperReady, 'fade-in': fadeWallpaper }"
      @animationend.self="fadeWallpaper = false"
    >
      <img
        :key="wallpaperSrc"
        :src="wallpaperSrc"
        alt=""
        @load="onWallpaperLoad"
        @error="onWallpaperError"
      />
      <div class="dim"></div>
    </div>
    <div class="grain"></div>
  </div>
</template>

<script setup>
import { ref, watch, onMounted, onUnmounted } from "vue";
import { siteConfig } from "@/config";
import { wallpaperUrl } from "@/utils/wallpaperBus";

const props = defineProps({ loading: Boolean, covered: Boolean });
const emit = defineEmits(["ready"]);

// 随机接口失败时尝试备用源，本地图片或所有远程源失败时保留极光。
const bgSrc = siteConfig.bgApi || `${import.meta.env.BASE_URL}images/background.jpg`;
const isRemote = /^https?:\/\//.test(bgSrc);
const fallbacks = Array.isArray(siteConfig.bgFallbacks)
  ? siteConfig.bgFallbacks.filter((url) => typeof url === "string" && /^https?:\/\//.test(url))
  : [];
const candidates = isRemote ? [...new Set([bgSrc, ...fallbacks])] : [bgSrc];
const wallpaperSrc = ref("");
const wallpaperReady = ref(false);
const fadeWallpaper = ref(false);
let candidateIndex = 0;
let wallpaperTimer;

function loadNextWallpaper() {
  clearTimeout(wallpaperTimer);
  if (candidateIndex >= candidates.length) {
    wallpaperSrc.value = "";
    emit("ready");
    return;
  }

  let url;
  try {
    url = new URL(candidates[candidateIndex++], location.href);
  } catch {
    loadNextWallpaper();
    return;
  }
  if (isRemote) url.searchParams.set("r", Math.random().toString(36).slice(2));
  // 两级界面共用这一个 img，随机接口的重定向只由它请求。
  wallpaperSrc.value = url.href;
  wallpaperTimer = setTimeout(loadNextWallpaper, 8000);
}

function onWallpaperLoad(event) {
  if (event.currentTarget.src !== wallpaperSrc.value) return;
  clearTimeout(wallpaperTimer);
  fadeWallpaper.value = !props.loading && !motionQuery.matches;
  wallpaperReady.value = true;
  syncAurora();
  wallpaperUrl.value = wallpaperSrc.value;
  emit("ready");
}

function onWallpaperError(event) {
  if (event.currentTarget.src === wallpaperSrc.value) loadNextWallpaper();
}

// 极光背景随昼夜时段变色（黎明 / 白天 / 黄昏 / 夜晚）
const palettes = {
  dawn: ["#6366f1", "#ec4899", "#8b5cf6", "#fb923c"],
  day: ["#3b82f6", "#06b6d4", "#6366f1", "#a855f7"],
  dusk: ["#f59e0b", "#d946ef", "#6366f1", "#ef4444"],
  night: ["#4f46e5", "#0891b2", "#7c3aed", "#be185d"],
};

function paletteOf(h) {
  if (h >= 5 && h < 8) return "dawn";
  if (h >= 8 && h < 16) return "day";
  if (h >= 16 && h < 19) return "dusk";
  return "night";
}

const paletteStyle = ref({});
let paletteTimer = null;

function applyPalette() {
  const p = palettes[paletteOf(new Date().getHours())];
  paletteStyle.value = { "--a1": p[0], "--a2": p[1], "--a3": p[2], "--a4": p[3] };
}

// ── 极光漂移：JS 定步进驱动（替代原 CSS 无限动画）────────────────────
// ⚠️这是全站 GPU 占用的最大单项（实测 2560×1392@120Hz 有头 Chrome：极光模式下
// 4 条 CSS 无限漂移动画让合成器每 vsync 出帧，移动的光斑又使 13 张毛玻璃卡的
// backdrop-filter 逐帧重取景，整页 3D 引擎烧到 ~80%）。改法：每 250ms 直接写一次
// transform——46s 周期的缓速漂移每个步进只挪 ~0.5% 路程，肉眼不可辨，但两次写入
// 之间合成器完全静默，帧率从 120/s 降到 4/s。
const rootEl = ref(null);
const DRIFTS = [
  { tx: 9, ty: 7, s: 1.15, dur: 46000 },
  { tx: -7, ty: 10, s: 0.9, dur: 52000 },
  { tx: 6, ty: -9, s: 1.1, dur: 58000 },
  { tx: -9, ty: -6, s: 1.2, dur: 40000 },
];
const DRIFT_STEP_MS = 250;
let driftTimer = null;
let blobEls = [];
const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

// CSS ease-in-out = cubic-bezier(0.42, 0, 0.58, 1)：与原动画的缓动逐点一致
function makeCubicBezier(p1x, p1y, p2x, p2y) {
  const cx = 3 * p1x, bx = 3 * (p2x - p1x) - cx, ax = 1 - cx - bx;
  const cy = 3 * p1y, by = 3 * (p2y - p1y) - cy, ay = 1 - cy - by;
  const sampleX = (t) => ((ax * t + bx) * t + cx) * t;
  const sampleY = (t) => ((ay * t + by) * t + cy) * t;
  const sampleDX = (t) => (3 * ax * t + 2 * bx) * t + cx;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i++) {
      const xx = sampleX(t) - x;
      if (Math.abs(xx) < 1e-6) break;
      const d = sampleDX(t);
      if (Math.abs(d) < 1e-6) break;
      t -= xx / d;
    }
    return sampleY(Math.min(1, Math.max(0, t)));
  };
}
const easeInOut = makeCubicBezier(0.42, 0, 0.58, 1);

function applyDrift(now = performance.now()) {
  for (let i = 0; i < blobEls.length; i++) {
    const d = DRIFTS[i];
    if (!d) break;
    // infinite alternate：相位 0→2 往返，缓动每个方向各自施加（与 CSS 语义一致）
    const phase = (now % (2 * d.dur)) / d.dur;
    const p = easeInOut(phase < 1 ? phase : 2 - phase);
    blobEls[i].style.transform =
      `translate(${(d.tx * p).toFixed(3)}vw, ${(d.ty * p).toFixed(3)}vh) scale(${(1 + (d.s - 1) * p).toFixed(4)})`;
  }
}

function syncAurora() {
  clearInterval(driftTimer);
  clearInterval(paletteTimer);
  if (!rootEl.value || wallpaperReady.value || props.loading || props.covered || document.hidden) return;
  applyPalette();
  paletteTimer = setInterval(applyPalette, 60000);
  if (!motionQuery.matches) {
    applyDrift();
    driftTimer = setInterval(applyDrift, DRIFT_STEP_MS);
  }
}

watch(() => [props.loading, props.covered], syncAurora);
onMounted(() => {
  // 提前与壁纸 API 域名建连，省去 DNS/TLS 时间
  try {
    const link = document.createElement("link");
    link.rel = "preconnect";
    link.href = new URL(bgSrc, location.href).origin;
    document.head.appendChild(link);
  } catch {
    // URL 解析失败不影响正常加载
  }

  loadNextWallpaper();
  applyPalette();
  blobEls = [...rootEl.value.querySelectorAll(".blob")];
  syncAurora();
  document.addEventListener("visibilitychange", syncAurora);
  motionQuery.addEventListener("change", syncAurora);
});

onUnmounted(() => {
  document.removeEventListener("visibilitychange", syncAurora);
  motionQuery.removeEventListener("change", syncAurora);
  clearInterval(paletteTimer);
  clearInterval(driftTimer);
  clearTimeout(wallpaperTimer);
  wallpaperUrl.value = "";
});
</script>

<style scoped>
.bg {
  position: fixed;
  inset: 0 auto 0 0;
  /* 面板切换会锁定页面滚动，壁纸取景宽度独立于滚动条。 */
  width: 100vw;
  z-index: 0;
  overflow: hidden;
  background: var(--bg);
  pointer-events: none;
}

.aurora {
  position: absolute;
  inset: 0;
}

/* 光斑原来用 filter: blur(110px)——4 个 50vw 上下的圆，合计约 1.7M 像素的整屏高斯，
   而且四个还在 40~58s 无限漂移（模糊半径这么大的层每帧都要重算），是极光路径最贵的一笔。
   实测（同会话交替测 3 轮）：改成渐变后 632 vs 1070 ms CPU/秒，降 41%，配对全部同向。
   写法上试过 7 种候选对着原版算像素差，最后用「5 段 alpha 近似高斯 + 光斑放大 1.3 倍」：
   0% 实色 → 28% 78% → 55% 45% → 78% 18% → 100% 透明，并把直径放大 1.3 倍，
   让颜色的铺开范围接近原版（高斯会把颜色扩散到圆外约 3σ）。
   ⚠️ 只写「实色 → 透明」两段会在实色边界留下肉眼可见的一圈"盘边"（渐变斜率突变），
   像素差看着只差 0.1，但一眼就能看出来——所以必须多段过渡。
   color-mix 需要 Chrome 111+ / Safari 16.2+，故保留上面一行纯色渐变作兜底。
   另外：颜色写进渐变后无法再被 transition 过渡，昼夜调色板切换由 5s 淡变改为瞬时生效。 */
.blob {
  position: absolute;
  opacity: 0.45;
  will-change: transform;
  /* 漂移不再用 CSS 无限动画（合成器每 vsync 出帧 + backdrop-filter 逐帧重取景，
     极光模式实测 80% GPU），由 script 的定时器以 250ms 步进写 transform，
     位移轨迹与缓动曲线逐点对齐原 keyframes（见 DRIFTS/easeInOut）。 */
}

.b1 {
  width: 71.5vw;
  height: 71.5vw;
  left: -12vw;
  top: -18vh;
  background: radial-gradient(circle closest-side, var(--a1, #4f46e5) 0%, transparent 100%);
  background: radial-gradient(
    circle closest-side,
    var(--a1, #4f46e5) 0%,
    color-mix(in srgb, var(--a1, #4f46e5) 78%, transparent) 28%,
    color-mix(in srgb, var(--a1, #4f46e5) 45%, transparent) 55%,
    color-mix(in srgb, var(--a1, #4f46e5) 18%, transparent) 78%,
    transparent 100%
  );
}

.b2 {
  width: 54.6vw;
  height: 54.6vw;
  right: -10vw;
  top: -6vh;
  background: radial-gradient(circle closest-side, var(--a2, #0891b2) 0%, transparent 100%);
  background: radial-gradient(
    circle closest-side,
    var(--a2, #0891b2) 0%,
    color-mix(in srgb, var(--a2, #0891b2) 78%, transparent) 28%,
    color-mix(in srgb, var(--a2, #0891b2) 45%, transparent) 55%,
    color-mix(in srgb, var(--a2, #0891b2) 18%, transparent) 78%,
    transparent 100%
  );
  opacity: 0.38;
}

.b3 {
  width: 65vw;
  height: 65vw;
  left: 18vw;
  bottom: -28vh;
  background: radial-gradient(circle closest-side, var(--a3, #7c3aed) 0%, transparent 100%);
  background: radial-gradient(
    circle closest-side,
    var(--a3, #7c3aed) 0%,
    color-mix(in srgb, var(--a3, #7c3aed) 78%, transparent) 28%,
    color-mix(in srgb, var(--a3, #7c3aed) 45%, transparent) 55%,
    color-mix(in srgb, var(--a3, #7c3aed) 18%, transparent) 78%,
    transparent 100%
  );
  opacity: 0.4;
}

.b4 {
  width: 39vw;
  height: 39vw;
  right: 6vw;
  bottom: -8vh;
  background: radial-gradient(circle closest-side, var(--a4, #be185d) 0%, transparent 100%);
  background: radial-gradient(
    circle closest-side,
    var(--a4, #be185d) 0%,
    color-mix(in srgb, var(--a4, #be185d) 78%, transparent) 28%,
    color-mix(in srgb, var(--a4, #be185d) 45%, transparent) 55%,
    color-mix(in srgb, var(--a4, #be185d) 18%, transparent) 78%,
    transparent 100%
  );
  opacity: 0.3;
}

.wallpaper {
  position: absolute;
  inset: 0;
  visibility: hidden;
}

.wallpaper.ready {
  visibility: visible;
}

.wallpaper.fade-in {
  animation: bg-fade 0.7s ease both;
}

.wallpaper img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.dim {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, var(--bg-dim, 0.22));
}

@keyframes bg-fade {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

/* 颗粒层：原来带 mix-blend-mode: overlay。整屏混合模式是常驻开销——Chromium 要为它
   保住一张全屏混合层并逐帧重算，实测独占约 8 个 GPU 点（一级 49% → 41%，几乎等于
   把整个背景层都关掉；壁纸本身和它的 filter 都是静态的一次性成本，不花钱）。
   改成普通低透明度叠加：在 4% 这个量级肉眼几乎分辨不出，但没有混合模式就没有那笔开销。 */
.grain {
  position: absolute;
  inset: 0;
  opacity: 0.04;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)' opacity='0.35'/%3E%3C/svg%3E");
  background-size: 180px;
}
</style>
