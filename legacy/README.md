# Original standalone planner

`index.html` and `planner.js` are the planner Mizan grew out of, kept as they were (only the logo path changed when they moved here). They are not part of the live site: Next.js does not serve this folder.

They stay in the repository because:

- people may still have data in this planner; its **Settings → Copy data as JSON** export is what the app's "Import legacy …" buttons read;
- `tests/planner.spec.js` checks the original planner still works, so that export keeps working.

Do not format or modernise these files (they are listed in `.prettierignore`).
