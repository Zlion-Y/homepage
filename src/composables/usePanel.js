import { ref, watch, nextTick, onUnmounted } from "vue";
import { siteConfig } from "../config.js";
import { firework, tip } from "../utils/fx.js";
import { pushEsc } from "../utils/escStack.js";

/**
 * 二级「探索更多」面板的状态机（自 App.vue 抽出）。
 *
 * 进离场由 App 传入的 anim-in / anim-out 类触发，动画作用在面板内容上。
 *    进场 1400ms：卡片错峰浮起（末卡 5*100ms 延迟 + 0.85s 动画）；
 *    离场 380ms：卡片沉下，随后 display:none。
 *
 * Esc：打开时经统一 Esc 栈（utils/escStack）注册关闭处理器，关闭时移除。
 * 全屏播放器打开时它在栈顶先被弹出——旧版「先关全屏，再按一次才关面板」
 * 的优先级天然成立，不再需要跨组件的监听顺序与类名守卫补丁。
 */
export function usePanel() {
  const showMore = ref(false);
  // 返回一级时给主页内容补一次浮起动画（App 样式里的 .panel-return）
  const returning = ref(false);
  // 面板进/离场的动画类
  const panelAnim = ref("");

  let panelAnimTimer = null;
  let opener = null;
  let returnTimer = null;
  let removeEsc = null;

  function setPanelAnim(name, ms) {
    clearTimeout(panelAnimTimer);
    panelAnim.value = name;
    panelAnimTimer = setTimeout(() => (panelAnim.value = ""), ms);
  }

  function closePanel() {
    if (!showMore.value || panelAnim.value === "out") return;
    clearTimeout(panelAnimTimer);
    panelAnim.value = "out";
    panelAnimTimer = setTimeout(() => {
      showMore.value = false;
      panelAnim.value = "";
      nextTick(() => {
        if (!showMore.value) opener?.focus({ preventScroll: true });
      });
    }, 380);
  }

  function openPanel(trigger = document.activeElement) {
    if (showMore.value && panelAnim.value !== "out") return;
    if (!showMore.value) opener = trigger;
    setPanelAnim("in", 1400);
    showMore.value = true;
  }

  // 点击进入面板：在鼠标位置放一朵小烟花 + 冒一句提示（文案见 config.panelTips）
  const panelTips = Array.isArray(siteConfig.panelTips) ? siteConfig.panelTips.filter(Boolean) : [];
  let panelTipIdx = 0;

  function enterPanel(ev) {
    // 键盘触发时没有坐标，就用入口元素中心
    let x = ev && typeof ev.clientX === "number" ? ev.clientX : null;
    let y = ev && typeof ev.clientY === "number" ? ev.clientY : null;
    if (x === null) {
      const el = ev && ev.currentTarget;
      const r = el && el.getBoundingClientRect ? el.getBoundingClientRect() : null;
      if (r) {
        x = r.left + r.width / 2;
        y = r.top + r.height / 2;
      }
    }
    firework(x, y);
    if (panelTips.length) {
      tip(x, y, panelTips[panelTipIdx++ % panelTips.length]);
    }
    openPanel(ev?.currentTarget);
  }

  // 打开时注册 Esc，返回时让主页卡片浮起。
  watch(showMore, (v) => {
    if (v) {
      removeEsc = pushEsc(closePanel);
    } else {
      if (removeEsc) removeEsc();
      returning.value = true;
      clearTimeout(returnTimer);
      returnTimer = setTimeout(() => (returning.value = false), 520);
    }
  });

  onUnmounted(() => {
    clearTimeout(returnTimer);
    clearTimeout(panelAnimTimer);
    if (removeEsc) removeEsc();
  });

  return { showMore, returning, panelAnim, enterPanel, openPanel, closePanel };
}
