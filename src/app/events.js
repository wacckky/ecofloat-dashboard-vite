import { showPage } from '../pages/router.js';
import { initAnalytics, setRange } from '../pages/analytics.js';

// One delegated listener replaces the old inline onclick attributes.
// (Motor buttons have their own handlers on the Manual page.)
export function initEvents() {
  document.addEventListener('click', (e) => {
    const page = e.target.closest('[data-page]');
    if (page) return showPage(page.dataset.page);
    const range = e.target.closest('[data-range]');
    if (range) return setRange(range.dataset.range);
    if (e.target.closest('#anRetry')) initAnalytics();
  });
}
