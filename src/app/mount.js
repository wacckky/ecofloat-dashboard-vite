import nav from '../components/nav.html?raw';
import landing from '../pages/landing.html?raw';
import analytics from '../pages/analytics.html?raw';
import { drawIcons } from '../components/icons.js';

export function mountApp() {
  document.getElementById('app').innerHTML = nav + landing + analytics;
  drawIcons();
}
