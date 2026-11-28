# LifeMRO

A personal life-management web app styled like an aircraft MRO (maintenance, repair & overhaul) system.

- **Defect Cards**: auto-numbered (DC-0001…), category, priority (AOG/Critical → Low), status, due date, e-signature sign-off, per-card history log, filters/search/sort.
- **Shopping**: items with quantity, store and category; check off, group by store or category, clear checked.
- **Dashboard**: open / in-progress / overdue / AOG counts, next-7-days due list, completion stats, shopping progress.
- **Data**: stored in your browser (localStorage). Use the ☰ menu for JSON export/import, sample reset, or clearing data.
- Installable PWA, works offline.

Home uses large module tiles (Today, Defect Cards, Shopping). Start a card with **GO** to make it the current job; a Continue banner brings you back. Tablet widths use a split view (list + active card). Sign-off is a full-screen signature pad with What / Why / What I did, and still stamps the card and writes the history log. A persistent bottom action bar holds the primary verbs for the current screen.

Data stays in your browser (`lifemro.v1` in localStorage). Existing backups and data keep working; new optional fields (current job, notes, signature) are added when you use them.

Static files only, no build step. Live: https://smaikibate.github.io/lifemro/
