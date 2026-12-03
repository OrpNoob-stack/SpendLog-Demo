# Phase 3 — frontend patch
Stop the server (Ctrl+C). Back up your working project privately. Extract the ZIP into the folder containing app.js, merging public and replacing its index.html, css/style.css and js/app.js. No backend, package files or .env are included. No npm install needed. Run npm test and node --test tests/integration/app.test.js, then npm run dev. Open localhost:3000 and hard refresh (Ctrl+F5).

## Local acceptance
- Empty state: four expense table headings and three report panels.
- Add two non-sensitive expenses on different dates (e.g. 85.50 Food & Drinks and 15.00 Transportation). Verify table and all report rows; totals should agree.
- Select a description, edit the amount, save, and verify reports update. Reopen and cancel delete; then confirm deletion of the test expense.
- Set both dates to a day containing one expense; only reports should change. Try reversed range and Reset. Refresh the browser to verify persistence.
- Try blank description, zero amount, three decimals and future date. Test on mobile or DevTools at 390px. Table scrolls horizontally within its own container.
- Delete any remaining test records through the UI. Never share .env.

## Verification and choices
Browser interactions were exercised using mocked Phase 2 JSON responses and an isolated Chromium document (not a live server); syntax checked with Node. Live browser-to-Atlas integration and actual Helmet response headers need local testing. CSS uses Inter and JetBrains Mono when installed, otherwise system fallbacks; no external font downloads or dependencies. Inline outline icons and native progress bars rather than external Lucide or Chart.js packages; bars supplement required rows, not additional reports. No login or additional pages. Shared unauthenticated database remains unsuitable for sensitive expenses.
