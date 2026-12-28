# Social Hub Oman deployment

This change applies only to socialhubomr.com. Keep the Oman app on its current storage until the database and a durable copy of the original files are ready. With DB_ENGINE unset the application continues using the previous backend before migration. Do not direct the new app to a fresh empty storage folder or rely on a GitHub catalog snapshot.

## Before the first MySQL start

1. Download the current admin catalog backup. Record visible prices, stock, offers and contact settings. Stop writes to the old app during cutover, including incoming complaints.
2. Back up the whole Oman data directory consistently while the old app is stopped. Include globalstore.db, any WAL and SHM files, uploads, complaints and JSON snapshots. The admin catalog export alone excludes complaint history. Verify the Node app can read the SQLite database and uploads after deployment. If the old directory is temporary, restore the full copy to persistent storage first.
3. Use the empty Hosted Database attached to Social Hub Oman. Check Browse tables first. Preview and Published share this database. Only enable MySQL when ready to migrate, including in Preview.
4. Use Node 24 or Node 22.13+ with node:sqlite enabled. Build from the repository root with npm ci and npm run build. Start via npm start or app.js. Keep the existing SMTP settings. Do not run server/src/index.js directly after cutover.

## GoDaddy application settings

GoDaddy automatically provides DB_HOST, DB_PORT, DB_NAME, DB_USER and DB_PASSWORD. Leave them unchanged. Do not enter the cPanel account details or Qatar values. Set the following in the Oman Node app environment, with DB_ENGINE last. Do not commit secrets. The paths below are based on the previous Oman app and must point to files actually available to the deployed application.

| Variable | Value |
| --- | --- |
| DB_ENGINE | mysql |
| DATA_DIR | /local/socialhub-oman-data or the persistent absolute directory holding the files |
| OMAN_SQLITE_PATH | /local/socialhub-oman-data/globalstore.db or its restored absolute path |
| ADMIN_USERNAME | First administrator username |
| ADMIN_PASSWORD | Unique password of at least 12 characters |

Start one instance for the first cutover. The app creates services, settings, complaints and admin_users and initializes the first admin. It reads the original SQLite file in read-only mode, imports the catalog, settings and tickets in a transaction, and copies available complaint screenshots. Check the logs for missing attachments. A missing or empty source, conflicting destination data or a failed connection stops startup. Resolve the cause before retrying. Do not delete tables or the migration marker. Existing admin credentials are never reset automatically.

## Verify before accepting orders

- Confirm /api/health returns ok=true, dbEngine=mysql and automaticCatalogSync=false.
- Compare /api/services with the current export, including KWD decimal prices, order and stock. Verify images, menu, search and category filters in both languages. Check admin settings, complaint records and attachments.
- Verify an admin change persists after a restart. Remove the first-use ADMIN_PASSWORD and OMAN_SQLITE_PATH after successful initialization. Leave DB_ENGINE and the connection settings configured. The database marker prevents reimport even after deliberate service deletions.
- Back up MySQL and persistent storage together. Catalog restore replaces the service list and settings. It does not restore complaints or administrator accounts.
- If cutover fails before any MySQL writes by customers or administrators, restore the previous application revision with its matching pre-cutover directory backup. After new writes, reconcile them before any rollback. Do not run the two stores concurrently against different data.

## Local verification

Run npm run lint, npm run build and npm test. To include database tests, use TEST_MYSQL=1 with DB_NAME=socialhubomr_test and dedicated temporary database credentials. These tests delete rows and must never run against a live database.

## Alternative for a new Oman store with zero complaints

When the original SQLite file is unavailable on redeploy, use this route only with a verified admin-state.json backup and no complaint records or attachments to transfer. Freeze edits and check for new complaints immediately before cutover. Keep live running on SQLite while preparing the shared, empty Oman Hosted Database in Preview.

1. Update Preview from main. Configure Preview alone with a unique ADMIN_USERNAME and ADMIN_PASSWORD (at least 12 characters), DATA_DIR=/private/socialhub-oman-data, OMAN_SETUP=restore-preview and DB_ENGINE=mysql. Keep the hosted DB variables. The first credentials initialize the shared MySQL administrator.
2. In Preview sign in and choose Restore catalog backup. Import the Oman JSON once. Pending setup blocks ordinary MySQL startup. A successful transaction unlocks startup and prevents another setup import. Verify services, images, settings, stock, prices and order before publishing. Preview setup blocks other writes.
3. Never sync Preview secrets into Publish. Confirm persistent writable storage in Published. Deploy the updated app with DB_ENGINE=mysql and DATA_DIR on that persistent volume, without OMAN_SETUP. Avoid changing the legacy live data directory before switching engines. Verify MySQL health and catalog again. The completed marker bypasses SQLite. Keep the backup.

## Hosted MySQL authentication recovery

For PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED, leave the injected connection credentials and the catalog alone. Confirm the endpoint configuration with GoDaddy. Test in Preview first.

- For the GoDaddy Hosted Database private IPv4 endpoint without a DNS name, set GODADDY_DB_TLS=true in Preview secrets and update Preview from main. Leave DB_SSL, DB_SSL_CA, DB_TLS_SERVERNAME and DB_SERVER_PUBLIC_KEY unset for this mode. It requires TLS and verifies the certificate chain using Node's trust store. It cannot verify the server hostname. Prefer full identity verification when a matching name becomes available. TLS errors stop startup without an unencrypted retry.
- Without any of these options the original connection settings remain unchanged. After a successful catalog import keep OMAN_SETUP unset and verify the service count and admin sign-in before publishing.
- For direct TLS through an injected private IP, only set DB_TLS_SERVERNAME to the exact DNS name independently confirmed by the provider for this instance. This enables verified TLS and keeps the TCP destination unchanged. Never guess this value from logs.
- If the database endpoint supports direct MySQL TLS with a matching hostname, use DB_SSL=true. If required, put GoDaddy's trusted PEM CA certificate in DB_SSL_CA. Providing the CA also enables verified TLS.
- If the managed endpoint requires a non-TLS client connection, obtain its MySQL caching_sha2_password RSA public key from GoDaddy over a trusted channel and set DB_SERVER_PUBLIC_KEY to that PEM. This protects the password exchange only. Keep DB_SSL_CA unset and DB_SSL unset for this mode. Update the key when the host rotates it.
- PEM values can use real line breaks or literal backslash-n sequences. Never paste a private key. Choose a single authentication mode. Do not enable unverified key retrieval or disable certificate validation.
- Verify Preview health and all catalog rows before applying the same connection option to Publish. Do not sync setup-only flags. No import or schema change is needed.


## Admin appearance and service badges

After the next Oman Preview update, Admin → Theme Customization provides eight card themes and eight footer themes. Each can be previewed, saved, or reset independently; Reset All restores both original designs. Card layout, custom width/height, brightness, animation, blur, glow, transparency and button controls are all part of the saved card settings. Custom sizes are responsive: width is limited by available space and height is a minimum to keep long bilingual text, badges and buttons readable.

The existing Edit Services form contains the Popular flag and New Year Offer alongside the previous offer types. New Year uses the same required expiry and public-catalog behavior as Eid and Special offers. The existing image and price fields remain unchanged. The startup schema upgrade adds only the `services.popular` flag with default zero if absent. Theme preferences use the existing `settings` table (keys `cardTheme` and `footerTheme`); no new App Secrets, tables, catalog import, or database reset is required for this release. Defaults preserve the existing card and footer designs.

GoDaddy Preview and Published can share the same hosted database. Before saving test offers or price changes, export a backup and confirm whether the environments share a database. Use a temporary test service or restore the original choices after testing, and never publish until satisfied with Preview. No production data is changed by a source commit alone.

### Storefront motion and global button hover settings
- No new database/table or App Secret is required. The existing settings table stores the independent `buttonHover` value (`existing`, `liquid`, `neon`, `particles`, or `stars`); older catalogs default to `existing`.
- Admin → Theme Customization → Button Hover Effects provides a live preview, separate Save & Apply and Reset Button Effects. Reset All also restores the original button style. No catalogue, owner/social-link or seasonal settings are changed.
- The supplied Buddilov Liquid animation is integrated into the application with its license notice and original liquid/ripple/splash parameters. It uses static idle artwork and a shared, capped scheduler only for active buttons. It does not run a separate animation loop for every subscription.
- The welcome effect is skippable, respects reduced-motion preferences, and does not block data loading. Navigation stays visible while scrolling; decorative offscreen card animations pause rather than hide cards.
