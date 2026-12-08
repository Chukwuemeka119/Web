# FUTMINNA Map

Student-powered campus map for Gidan Kwano — Leaflet + OpenStreetMap, Firebase Auth + Firestore, moderated submissions, purple UI. Everything lives in this one folder (no subfolders, no build step): `index.html`, `style.css`, `app.js`, `firebase-config.js`, `leaflet.js`, `leaflet.css`, `favicon.svg`, plus the Firebase files.

## Deploy (project `futminna-map-5ba63` is already set in `.firebaserc`)
1. In the Firebase console: **Authentication → Sign-in method → enable Email/Password**, and create a **Firestore database** (production mode).
2. `npm i -g firebase-tools && firebase login`
3. From this folder: `firebase deploy` → live at https://futminna-map-5ba63.web.app (deploys the site **and** the security rules).

## Admins
- The owner (`michaelweb030@gmail.com`, set in `firestore.rules` → `isSuper()` and `OWNERS` in `app.js`) is always an admin. Just open `/admin.html` (or `/#admin`) and sign in with that account — no UID or console step.
- To add another admin: they open the site and sign in once, then the owner opens `/#admin` → **Add an admin**, types their email, taps Add. Remove them with the Remove button.
- To change the owner email(s), edit both places above and run `firebase deploy`.

## Flow
Student signs in → submits place + GPS → saved to `placeSubmissions` as `pending` (hidden) → admin approves → copied to `places` and shown publicly.

## Notes
- Rules reject non-campus coordinates (box ≈ 9.45–9.62°N, 6.35–6.55°E), bad categories, extra fields, and anyone but admins publishing. Adjust in `firestore.rules`.
- Firebase web config is public by design; protection comes from the rules. Optional hardening: enable App Check and restrict the API key to your domains.
- OpenStreetMap's public tiles have a usage policy; for heavy traffic use a tile provider: https://operations.osmfoundation.org/policies/tiles/
- The campus start point is approximate; no buildings/paths are invented. Verify in the field.
- Local test: `npx serve .` (needs http, not file://).

## Extras
- **Pick on map**: contributors can tap/drag a pin for an exact spot (GPS indoors can be 50–100 m off).
- **Your submissions**: contributors see pending / approved / rejected status.
- **Installable + offline shell**: `manifest.webmanifest`, `sw.js`, icons (network-first, so updates show immediately when online).
- **Offline**: the app opens offline, the last-loaded approved places are saved on the device, and map tiles you have already viewed are cached (up to ~300). Submitting and signing in still need internet.
- **Share a place**: popups have Share (native share sheet or copy link) → `?place=ID` opens that place.
- **Walking routes**: "Plan a walk" picks two places (or your location); uses OpenStreetMap foot routing, falls back to a straight-line estimate.
- **Admin review**: edit name/category/description/pin before approving; rejection reasons are shown to the contributor. **Re-publish `firestore.rules` after updating** (reject reasons need the new rule).
