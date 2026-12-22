import { getState } from '../store/store.js';
import { $ } from '../utils/dom.js';
import { boatView } from '../utils/views.js';

// Manual and Mission: when the boat is not sending, dim the live values and say how old they are.
// Used with ids <prefix>Stale (the notice) and <prefix>Strip (the values).
export function renderStale(prefix) {
  const v = boatView(getState()), note = $(`${prefix}Stale`);
  if (!note) return;
  note.hidden = v.live;
  note.textContent = v.live ? '' : `${v.text}: these values are not live (${v.sub})`;
  $(`${prefix}Strip`)?.classList.toggle('is-stale', !v.live);
}
