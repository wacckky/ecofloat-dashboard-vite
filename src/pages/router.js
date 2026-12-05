import { initAnalytics } from './analytics.js';
import { ensureManualMap, leaveManual } from './manual.js';
import { ensureMissionMap } from './mission.js';
import { ensureEcoMap } from './ecofloat.js';
import { closeNavMenu } from '../components/nav-menu.js';

const PAGES = ['landing', 'ecofloat', 'manual', 'mission', 'analytics'];
const MOVED = { dashboard: 'ecofloat' };   // old links/bookmarks to the removed Dashboard page
let current = 'landing';

export const getCurrentPage = () => current;

export function showPage(name) {
  name = MOVED[name] || name;
  if (!PAGES.includes(name)) name = 'landing';
  closeNavMenu();
  if (current === 'manual' && name !== 'manual') leaveManual();   // never leave the motors running
  document.querySelectorAll('.page').forEach((p) => p.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach((b) => b.classList.remove('active'));
  document.getElementById(`page-${name}`)?.classList.add('active');
  document.getElementById(`nav-${name}`)?.classList.add('active');
  current = name;
  history.replaceState(null, '', `#${name}`);
  window.scrollTo(0, 0);
  if (name === 'ecofloat') ensureEcoMap();
  if (name === 'manual') ensureManualMap();
  if (name === 'mission') ensureMissionMap();   // leaving this page never stops a running mission
  if (name === 'analytics') initAnalytics();
}

export const initRouter = () => showPage(location.hash.slice(1) || 'landing');
