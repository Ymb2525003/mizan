# Dark Plan and Settings checkpoint

These screenshots were captured from the Next.js production build at 1918 × 875 (desktop) and 390 × 844 (phone). The capture script uses a fresh browser context with three synthetic Plan entries. It does not read or alter the user's browser profile, legacy `lifepulse.*` records, or existing preview records.

- `week-desktop.png`
- `settings-desktop.png`
- `week-phone.png`
- `settings-phone.png`
- `week-long-text-desktop.png` — a 1587 × 703 stress case for the long-text overflow reported after the initial checkpoint.

Run `node scripts/capture-plan-preview.cjs` with `PREVIEW_URL` pointing to a running local server and `PLAYWRIGHT_CHROME_PATH` set to Chrome to regenerate the images.
