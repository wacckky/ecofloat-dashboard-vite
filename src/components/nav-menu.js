import { $ } from '../utils/dom.js';

// Phone menu (☰): opens the page list under the header. It closes when a page is picked
// (router.js calls closeNavMenu), on a tap on the dimmed page, on Esc, or when the
// window becomes wide enough for the normal header.
let nav, btn, backdrop;

function setOpen(open) {
  if (!nav) return;
  nav.classList.toggle('menu-open', open);
  backdrop.classList.toggle('show', open);
  btn.setAttribute('aria-expanded', String(open));
  btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  btn.textContent = open ? '✕' : '☰';
}

export const closeNavMenu = () => setOpen(false);

export function initNavMenu() {
  nav = $('topNav'); btn = $('navToggle'); backdrop = $('navBackdrop');
  if (!nav || !btn || !backdrop) return;
  btn.addEventListener('click', () => setOpen(!nav.classList.contains('menu-open')));
  backdrop.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); setOpen(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setOpen(false); });
  window.matchMedia('(min-width: 1081px)').addEventListener('change', (m) => { if (m.matches) setOpen(false); });
}
