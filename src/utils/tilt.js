// 卡片 3D 倾联动效（手感对齐 FluentPlayer 播放页封面 useCoverTilt）：
// 桌面：鼠标移入卡片后，按鼠标在卡内的相对位置做 3D 倾斜 + 1.02 放大 + 光泽跟随，移出归零回弹。
// 触屏/粗指针对应在 applyTilt 入口 early-return，不做倾联动效（避免与滚动手势冲突）。
import { siteConfig } from "@/config";

// 卡片与全屏封面共用的 3D 倾斜姿态（手感对齐 FluentPlayer useCoverTilt）：
// 最大倾角 5°（原 12°，按用户要求两轮调小）、透视 1000px、悬停微放大 1.02。改手感只动这里。
export const TILT_MAX_ROTATE = 5;

export function tiltTransform(rx, ry) {
  return `perspective(1000px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) scale3d(1.02, 1.02, 1.02)`;
}

export function applyTilt() {
  if (siteConfig.cardTilt === false) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce), (hover: none), (pointer: coarse)").matches) return;

  // 两级界面共用事件委托，异步插入的卡片也能直接响应鼠标。
  let card = null;
  let frame = 0;
  let lastRender = -Infinity;
  let clientX = 0;
  let clientY = 0;

  function reset() {
    cancelAnimationFrame(frame);
    frame = 0;
    lastRender = -Infinity;
    if (card) card.style.transform = "";
    card = null;
  }

  function render(now) {
    // 倾角由 CSS 连续插值，只需限频更新目标和光泽渐变。停手前的最后一个位置也会绘制。
    if (now - lastRender < 1000 / 30 - 1) {
      frame = requestAnimationFrame(render);
      return;
    }
    lastRender = now;
    frame = 0;
    const rect = card.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = (clientX - rect.left) / rect.width;
    const y = (clientY - rect.top) / rect.height;
    card.style.transform = tiltTransform((1 - 2 * y) * TILT_MAX_ROTATE, (2 * x - 1) * TILT_MAX_ROTATE);
    card.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
    card.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
  }

  function onMove(event) {
    const next = event.target.closest?.(".glass");
    if (next !== card) {
      reset();
      if (next) {
        card = next;
        card.style.transition =
          "transform 240ms cubic-bezier(0.22, 1, 0.36, 1), background 0.3s ease, border-color 0.3s ease";
      }
    }
    if (!card) return;
    clientX = event.clientX;
    clientY = event.clientY;
    if (!frame) frame = requestAnimationFrame(render);
  }

  function onOut(event) {
    if (card && !card.contains(event.relatedTarget)) reset();
  }

  document.addEventListener("mousemove", onMove);
  document.addEventListener("mouseout", onOut);
  return () => {
    document.removeEventListener("mousemove", onMove);
    document.removeEventListener("mouseout", onOut);
    reset();
  };
}
