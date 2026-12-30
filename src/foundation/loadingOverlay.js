// src/foundation/loadingOverlay.js
// Polished loading screen controller supporting progress %, status updates,
// smooth success fade-out, and graceful error state with Retry action.

export function createLoadingOverlay(containerId = 'scene-loader') {
  const el = document.getElementById(containerId);
  const bar = el?.querySelector('[data-loader-bar]');
  const pctEl = el?.querySelector('[data-loader-pct]');
  const msgEl = el?.querySelector('[data-loader-msg]');
  const errBox = el?.querySelector('[data-loader-error]');
  const errText = el?.querySelector('[data-loader-error-text]');
  const retryBtn = el?.querySelector('[data-loader-retry]');

  let currentPct = 0;

  function setProgress(pct, message) {
    currentPct = Math.max(currentPct, Math.min(100, Math.round(pct)));
    if (bar) bar.style.width = `${currentPct}%`;
    if (pctEl) pctEl.textContent = `${currentPct}%`;
    if (msgEl && message) msgEl.textContent = message;
  }

  function showLoading(message = 'Initializing 3D scene...') {
    currentPct = 0;
    if (!el) return;
    el.hidden = false;
    el.classList.remove('is-ready', 'is-error');
    if (errBox) errBox.hidden = true;
    setProgress(0, message);
  }

  function showSuccess(message = 'Scene ready') {
    setProgress(100, message);
    if (!el) return;
    el.classList.remove('is-error');
    el.classList.add('is-ready');
    setTimeout(() => {
      if (el.classList.contains('is-ready')) el.hidden = true;
    }, 420);
  }

  function showError(message, onRetry) {
    if (!el) return;
    el.hidden = false;
    el.classList.remove('is-ready');
    el.classList.add('is-error');
    if (msgEl) msgEl.textContent = 'Could not load scene assets';
    if (errText) errText.textContent = message || 'Unknown error loading model.';
    if (errBox) errBox.hidden = false;
    if (retryBtn) {
      retryBtn.onclick = () => {
        if (typeof onRetry === 'function') onRetry();
      };
    }
  }

  return {
    showLoading,
    setProgress,
    showSuccess,
    showError,
  };
}
