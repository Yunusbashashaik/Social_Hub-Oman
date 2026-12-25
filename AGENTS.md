# Social Hub Oman MySQL mode

See MYSQL-OMAN.md. The DB_ENGINE=mysql startup uses only MySQL. Never automatically seed or sync from snapshots. Use disposable test databases ending in _test. The storage instructions below apply to legacy mode.

# AGENTS.md

## Cursor Cloud specific instructions

This repository implements **Social Hub - Oman** from `Tech. Document` as an npm workspace (`client` + `server`).

### Services

| Service | Dev command | URL |
|---------|-------------|-----|
| Vite frontend | `npm run dev` (workspace root) | http://localhost:5173 |
| Express API | started with `npm run dev` | http://localhost:3001 (`/api/*`) |

Vite proxies `/api` to port **3001** during development. For production-style serving, run `npm run build` then `npm start` (API serves `client/dist` on port 3001).

### Standard commands (root)

- **Install:** `npm install`
- **Dev:** `npm run dev`
- **Lint:** `npm run lint`
- **Test:** `npm run test` (server API tests only)
- **Build:** `npm run build`

### Dynamic database

Catalog, site settings (complaint email, WhatsApp numbers, About Us, social links), and complaints persist in **SQLite** in a durable folder **outside the deploy tree** (`DATA_DIR`, default `/root/socialhub-oman-data` or another writable host path — never `/app/socialhub-oman-data` on GoDaddy Published App). Uploaded service images live under that folder's `uploads/services/` and are served from `/api/uploads/...`. Public pages load live data via `GET /api/services` and `GET /api/settings`. `GET /api/health` reports `dataDir`, `storePath`, `snapshotSavedAt`, `catalogSeededThisBoot`, `factorySeedDisabled`, `offHostBackupConfigured`, `offHostBackupRestoredThisBoot`, and `offHostBackupSavedAt`. Production never inserts `DEFAULT_SERVICES` unless `ALLOW_FACTORY_SEED=1`. Every persist writes `admin-state.json` + `admin-state.backup.json` and pushes GitHub Contents `catalog-backup/admin-state.json` when a token is configured. Empty boot auto-fetches that backup before any seed.

### Complaint email

Local dev works without SMTP: submissions are stored in SQLite (and appended to `server/data/complaints.jsonl`) and screenshots land in `server/data/uploads/`. Set `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS` (and optional `COMPLAINT_EMAIL`) for real delivery. The active inbox address is also editable in Admin → Edit Services → Complaint Email ID.

### Admin panel

Click the header Admin icon to open a **modal** (no separate `/admin` page). After login, the dashboard offers **Add Services**, **Edit Services** (Services, Complaint Email, Contact Details, About Us), **Export catalog**, and **Import catalog**. Configure `ADMIN_USERNAME`, `ADMIN_PASSWORD`, and optionally `ADMIN_SESSION_SECRET`. Session token is stored in `localStorage` key `globalstores_admin_token`.

**GoDaddy:** Admin requires the Node process (`npm run build && npm start`). Static FTP uploads cannot serve `/api/admin/login` and will show “Load failed”. Verify `GET /api/health` on the live domain. If the API is on another host, set `apiUrl` in `client/public/runtime-config.js`.

### E2E notes

- WhatsApp buttons open `wa.me` in a new tab (external; no local WhatsApp service). Numbers come from the database settings.
- Arabic mode toggles `body.rtl` and persists language in `localStorage` key `globalstores_lang`.
- Services with price `0` / `outOfStock` show an Out of Stock badge and disable Add to Cart.
- Optional **Eid Offer** / **Special Offer** (Add and Edit) persist `offerType` + `offerExpiresAt`. Active offers replace the Out of Stock badge with a bilingual countdown. Expired offers leave `GET /api/services` / the main page but remain in Admin.

### GoDaddy persistence

Live catalog auto-restores from replica snapshots and the off-host GitHub backup after an empty boot. `GET /api/health` on socialhubomr.com must not use `dataDir` `/app/socialhub-oman-data`. After an admin save, `snapshotSavedAt` and `offHostBackupSavedAt` must advance. `catalogSeededThisBoot` must stay `false` in production (`ALLOW_FACTORY_SEED` unset). `factorySeedDisabled` must be `true`.
