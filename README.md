# Global Aerospace Maintenance

A personal and aviation maintenance web app (defect cards, shopping, training log) in an MRO style.

- **Defect Cards**: auto-numbered (DC-0001…), category, priority, status, due date, signature sign-off, history log, filters.
- **Aviation** (Авиация): separate AV-0001 cards with ATA chapter, tail number, MEL/deferral, AOG / Urgent / Routine / Deferred, CRS sign-off.
- **Health, Training and Nutrition** (Здраве, тренировки и хранене): HN-0001 entries for workouts, meals, water, supplements, progress and general health, with kcal / protein / amount and custom categories.
- **Shopping**: quantity, store and category; check off; group by store or category.
- **Today**: open / in-progress / overdue / AOG counts, next-7-days due list, completion stats, shopping progress.
- **Data**: stored in your browser under the existing `lifemro.v1` localStorage key so previous data is kept. Use the ☰ menu for JSON export/import, sample reset, or clearing data.
- Installable PWA, works offline.

Start a card with **GO** to make it the current job; a Continue banner brings you back. Tablet widths use a split view. Sign-off is a full-screen signature pad.

Static files only, no build step. Live: https://smaikibate.github.io/lifemro/
