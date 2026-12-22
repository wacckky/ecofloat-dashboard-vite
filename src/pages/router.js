import { initAnalytics } from './analytics.js';
import { ensureManualMap, leaveManual } from './manual.js';
import { ensureMissionMap } from './mission.js';
import { ensureEcoMap } from './ecofloat.js';
import { closeNavMenu } from '../components/nav-menu.js';
import { showStopBar } from '../components/stop-bar.js';

const PAGES = ['landing', 'ecofloat', 'manual', 'mission', 'analytics'];
const MOVED = { dashboard: 'ecofloat' };   // old links/bookmarks to the removed Dashboard page
let current = 'landing';

export const getCurrentPage = () => current;

const TITLES = { landing: 'Home', ecofloat: 'Live Status', manual: 'Manual', mission: 'Mission', analytics: 'Analytics' };

// how: 'push' = a new step for the Back button, 'replace' = same step (first load), 'none' = Back/Forward itself
export function showPage(name, how = 'push') {
  name = MOVED[name] || name;
  if (!PAGES.includes(name)) name = 'landing';
  closeNavMenu();
  if (current === 'manual' && name !== 'manual') leaveManual();   // never leave the motors running
  document.querySelectorAll('.page').forEach((p) => p.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach((b) => b.classList.remove('active'));
  document.getElementById(`page-${name}`)?.classList.add('active');
  document.getElementById(`nav-${name}`)?.classList.add('active');
  current = name;
  if (how === 'push' && location.hash !== `#${name}`) history.pushState(null, '', `#${name}`);
  else if (how === 'replace') history.replaceState(null, '', `#${name}`);
  document.title = `${TITLES[name]} | EcoFloat`;
  document.querySelectorAll('.nav-btn').forEach((b) => b.toggleAttribute('aria-current', b.id === `nav-${name}`));
  showStopBar(name);
  window.scrollTo(0, 0);
  if (name === 'ecofloat') ensureEcoMap();
  if (name === 'manual') ensureManualMap();
  if (name === 'mission') ensureMissionMap();   // leaving this page never stops a running mission
  if (name === 'analytics') initAnalytics();
}

export function initRouter() {
  showPage(location.hash.slice(1) || 'landing', 'replace');
  window.addEventListener('popstate', () => showPage(location.hash.slice(1) || 'landing', 'none'));
}
