<template>
  <div
    :class="fs ? 'fs-progress' : 'progress'"
    :style="{ '--shift': (p.displayPct.value - 100) + '%' }"
    @pointerdown="p.progressDown"
  >
    <div class="p-clip"><div class="p-bar"></div></div>
    <div class="p-position"><div class="p-thumb"></div></div>
  </div>
</template>

<script setup>
import { useMusicPlayer } from "@/composables/useMusicPlayer";

defineProps({
  fs: { type: Boolean, default: false },
});

const p = useMusicPlayer();
</script>

<style scoped>
/* ── 小卡进度条 ── */
.progress {
  position: relative;
  height: 4px;
  border-radius: 99px;
  background: rgba(255, 255, 255, 0.14);
  cursor: pointer;
  margin: 2px 4px 12px;
  touch-action: none;
}

.p-clip,
.p-position,
.p-bar {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  pointer-events: none;
}

.p-clip {
  overflow: hidden;
}

/* 进度和圆点共用轨道宽度，播放期间只平移，圆角和圆点都保持原尺寸。 */
.p-bar,
.p-position {
  transform: translateX(var(--shift));
  transition: transform 0.1s linear;
}

.p-bar {
  background: var(--music-accent, var(--accent1));
}

.p-thumb {
  position: absolute;
  left: 100%;
  top: 50%;
  width: 12px;
  height: 12px;
  margin: -6px 0 0 -6px;
  border-radius: 50%;
  background: var(--music-accent, var(--accent1));
  box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.9);
  transform: scale(0);
  transition: transform 0.2s ease;
}

.progress:hover .p-thumb {
  transform: scale(1);
}

/* ── 全屏进度条（覆盖上面的小卡基准样式，与拆分前的级联顺序一致）── */
.fs-progress {
  height: 6px;
  border-radius: 3px;
  background: rgba(255, 255, 255, 0.22);
  cursor: pointer;
  position: relative;
  flex: 1;
  min-width: 0;
  /* 按住拖动进度：触屏上别让 pointermove 触发页面滚动 */
  touch-action: none;
}

.fs-progress .p-bar {
  height: 100%;
  border-radius: 3px;
  background: rgba(255, 255, 255, 0.85);
}

.fs-progress .p-thumb {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: #fff;
  position: absolute;
  top: 50%;
  /* 覆盖小卡 .p-thumb 的 margin 负值居中：这里用 translate 居中，叠加会上浮 */
  margin: 0;
  /* 默认藏起来（小卡的 scale(0) 会被上面的 translate 覆盖，所以要显式再乘一次），
     鼠标移到进度条上、准备拖拽时才浮现 */
  transform: translate(-50%, -50%) scale(0);
  transition: transform 0.18s ease;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.4);
}

.fs-progress:hover .p-thumb {
  transform: translate(-50%, -50%) scale(1);
}
</style>
