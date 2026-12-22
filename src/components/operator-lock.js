import { subscribe, getState } from '../store/store.js';
import { unlock, lock } from '../services/auth.js';
import { stopAll } from '../services/commands.js';

// The "enter operator key" box. Reusable: one on Manual Control, one on the Mission planner.
let uid = 0;
export function mountOperatorLock(target, where = 'append') {
  const box = document.createElement('div'), id = `opKey${uid++}`;
  box.className = 'op-box';
  box.innerHTML = `
    <label class="op-msg" for="${id}"></label>
    <div class="op-form">
      <input class="op-key" id="${id}" type="password" placeholder="Operator key" autocomplete="off">
      <button type="button" class="op-unlock cmd-btn cmd-home">Unlock</button>
    </div>
    <button type="button" class="op-lock cmd-btn cmd-quiet">Lock</button>`;
  where === 'after' ? target.after(box) : target.append(box);

  const q = (c) => box.querySelector(c);
  const submit = () => { unlock(q('.op-key').value.trim()); q('.op-key').value = ''; };
  q('.op-unlock').addEventListener('click', submit);
  q('.op-key').addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); });
  q('.op-lock').addEventListener('click', () => { stopAll(); lock(); });

  const render = (s) => {
    const u = s.operator === 'unlocked';
    box.classList.toggle('unlocked', u);
    const msg = q('.op-msg');
    msg.className = `op-msg ${u ? 'ok' : s.authError ? 'bad' : ''}`;
    msg.textContent = u ? 'Operator mode' : s.operator === 'checking' ? 'Checking key…'
      : s.authError ? `${s.authError}. Try again.` : 'View only. Enter the operator key to control the boat.';
  };
  subscribe((s, keys) => { if (keys.includes('operator') || keys.includes('authError')) render(s); });
  render(getState());
  return box;
}
