EcoFloat website update "console-v1" (23 Dec 2026): clearer status, Emergency Stop feedback, simpler pages.
No change is needed on the Raspberry Pi, the ESP32 or the backend.
Install: copy everything in this zip into the ecofloat-dashboard folder (overwrite), on a new branch.
Undo before committing: git restore . && git clean -fd src tests
Tests: node --test tests/views.test.js
