<template>
  <section id="explore-panel" class="more" aria-labelledby="explore-title">
    <div class="inner">
      <header class="top">
        <button ref="backButton" class="back" @click="$emit('close')">
          <Icon name="arrow-left" :size="15" />
          <span>返回</span>
        </button>
        <h2 id="explore-title">探索更多</h2>
      </header>
      <div class="grid" :style="{ '--rows': gridRows, '--n': cards.length, '--cols': PANEL_COLS }">
        <component
          :is="c.comp"
          v-for="(c, i) in cards"
          :key="c.key"
          class="cell"
          :style="{ '--i': i }"
        />
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed, ref, watchPostEffect } from "vue";
import { siteConfig } from "@/config";
import Icon from "@/components/Icon.vue";
import { PANEL_CARD_MAP, PANEL_CARD_NEEDS } from "@/components/panel/registry";

// 卡片清单由配置驱动（siteConfig.panelCards：顺序 = 排列，删项 = 隐藏）
const cards = computed(() =>
  (siteConfig.panelCards || Object.keys(PANEL_CARD_MAP))
    .map((key) => ({ key, comp: PANEL_CARD_MAP[key] }))
    .filter((c) => c.comp && (!PANEL_CARD_NEEDS[c.key] || PANEL_CARD_NEEDS[c.key]()))
);
// 每行列数：桌面端网格列数与行数计算共用这一个常量（经 --cols 注入 CSS），
// 改列数只动这里，gridRows 不会再跟 CSS 里的硬编码静默错位
const PANEL_COLS = 3;
// 行数随卡片数自适应
const gridRows = computed(
  () =>
    `repeat(${Math.max(1, Math.ceil(cards.value.length / PANEL_COLS))}, minmax(0, 1fr))`
);

defineEmits(["close"]);
const props = defineProps({ open: Boolean });
const backButton = ref(null);
watchPostEffect(() => {
  if (props.open) backButton.value?.focus();
});
</script>

<style scoped>
/* 一屏 3×2：面板不滚动，两行撑满视口，列表卡内部滚动 */
.more {
  position: fixed;
  inset: 0;
  z-index: 40;
}

/* 进离场只移动前景内容，卡片在动画中仍能采样共用背景。 */
.more.anim-in :deep(.grid > .cell) {
  animation: cell-in 0.85s cubic-bezier(0.22, 1, 0.36, 1) backwards;
  animation-delay: calc(var(--i, 0) * 100ms);
}

.more.anim-in .top {
  animation: top-in 0.7s cubic-bezier(0.22, 1, 0.36, 1) backwards;
}

@keyframes cell-in {
  from {
    transform: translateY(16px) scale(0.97);
  }
  to {
    transform: none;
  }
}

@keyframes top-in {
  from {
    transform: translateY(-8px);
  }
  to {
    transform: none;
  }
}

/* 退场时卡片反向依次沉下，动画结束后面板隐藏。 */
.more.anim-out :deep(.grid > .cell) {
  animation: cell-out 0.26s cubic-bezier(0.4, 0, 1, 1) both;
  animation-delay: calc((var(--n, 6) - 1 - var(--i, 0)) * 26ms);
}

@keyframes cell-out {
  from {
    transform: none;
  }
  to {
    transform: translateY(12px) scale(0.97);
  }
}

.inner {
  height: 100%;
  max-width: 1212px;
  margin: 0 auto;
  padding: 14px 20px 18px;
  display: flex;
  flex-direction: column;
}

.top {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 16px;
}

.back {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  border-radius: 12px;
  border: 1px solid var(--border);
  background: var(--glass);
  backdrop-filter: var(--glass-filter);
  -webkit-backdrop-filter: var(--glass-filter);
  color: var(--text-dim);
  font-size: 0.84rem;
  cursor: pointer;
  transition: color 0.25s ease, background 0.25s ease, border-color 0.25s ease;
}

.back:hover {
  color: var(--text);
  background: var(--glass-strong);
}

.top h2 {
  font-size: 1.15rem;
  font-weight: 700;
}

.grid {
  flex: 1;
  min-height: 0;
  display: grid;
  /* 列数由 script 的 PANEL_COLS 经 --cols 注入，与行数计算共用同一常量 */
  grid-template-columns: repeat(var(--cols, 3), minmax(0, 1fr));
  /* 行数随配置的卡片数自适应（--rows 由 script 写入；手机端会被媒体查询覆盖为 none） */
  grid-template-rows: var(--rows, minmax(0, 1fr) minmax(0, 1fr));
  gap: 20px;
}

.grid > .cell {
  min-height: 0;
  height: 100%;
}

@media (max-width: 980px) {
  /* 手机放不下 6 卡，恢复纵向滚动流式布局 */
  .more {
    overflow-y: auto;
  }

  .more::-webkit-scrollbar {
    width: 4px;
  }

  .more::-webkit-scrollbar-thumb {
    background: rgba(255, 255, 255, 0.15);
    border-radius: 99px;
  }

  .inner {
    height: auto;
    min-height: 100%;
    padding: 20px 16px 40px;
  }

  .grid {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: none;
    gap: 16px;
  }

  .grid > .cell {
    height: auto;
    min-height: 320px;
  }

  /* 音乐卡高度写死与基准卡一致：列表/歌词切换不跳动，列表内部滚动 */
  .grid > .cell.music {
    height: 320px;
  }
}
</style>
