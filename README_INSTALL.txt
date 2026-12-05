EcoFloat website update 2026-12-06: "mobile-v1" (phone menu, phone layouts, Dashboard merged into EcoFloat page)
==============================================================================================================
COPY these files into your local ecofloat-dashboard folder (overwrite):
  src/components/nav.html  nav-menu.js (NEW)  panels.js  operator-lock.js
  src/app/events.js  mount.js        src/main.js
  src/pages/router.js  landing.html  ecofloat.js  manual.js
  src/styles/components.css (NEW)  tokens.css base.css nav.css landing.css ecofloat.css
             analytics.css manual.css mission.css main.css
DELETE these 4 files (the git rm command in the instructions does it):
  src/pages/dashboard.html  src/components/map.js  src/components/control-pad.js  src/styles/dashboard.css
NOT TOUCHED: backend, Pi, .env, package.json, Mission planner logic.
