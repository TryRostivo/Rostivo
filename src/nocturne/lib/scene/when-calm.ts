// 📖 Docs: obsidian/frontend/webgl-scenes.md → "Scenes far down the page"

/** How long the page must have been past its entrance before a far scene is built (ms). */
const SETTLE_MS = 1500;
/** The longest an idle callback may wait for a quiet moment (ms). */
const IDLE_WAIT_MS = 2000;

/**
 * Runs `run` once, when the page is calm: its entrance is over (no `data-entrance` on `<html>`), a moment
 * has passed, and the main thread is idle. A scene far down the page builds then — while the visitor is
 * still near the top — instead of on its way into view, where its build and shader compiles landed in
 * the scroll (an iPhone 15 Pro stalled up to 260 ms there). `settleMs`: how long after the entrance (two far
 * scenes take different moments, so their builds don't land together). Returns a cancel; safe to call after it ran.
 */
export function whenCalm(run: () => void, settleMs = SETTLE_MS): () => void {
  const html = document.documentElement;
  let done = false, timer = 0, idle = 0;
  const fire = () => {
    if (done) return;
    done = true;
    stop();
    run();
  };
  const later = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      if ("requestIdleCallback" in window) idle = window.requestIdleCallback(fire, { timeout: IDLE_WAIT_MS });
      else fire();
    }, settleMs);
  };
  const watch = new MutationObserver(() => {
    if (html.dataset.entrance === undefined) later();
    else window.clearTimeout(timer);
  });
  function stop() {
    watch.disconnect();
    window.clearTimeout(timer);
    if (idle && "cancelIdleCallback" in window) window.cancelIdleCallback(idle);
  }
  watch.observe(html, { attributes: true, attributeFilter: ["data-entrance"] });
  if (html.dataset.entrance === undefined) later();
  return () => {
    done = true;
    stop();
  };
}
