---
'@holocron.so/vite': patch
---

Fix pages opening scrolled down with the title hidden under the header. Revealing the active sidebar page scrolled the whole window when a hero pushed the sidebar below the fold, on first load and after client navigation. It now scrolls only the sidebar.