# FUTMINNA Map — all files in one folder

Every website asset is in this same folder. There are no `css`, `js`, `public`, or `vendor` subfolders.

## Main files
- `index.html` — campus map
- `admin.html` — admin review page
- `style.css` — website styles
- `app.js` — map and student contribution logic
- `admin.js` — admin review logic
- `firebase.js` and `firebase-config.js` — Firebase connection
- `leaflet.js` and `leaflet.css` — map library
- `leaflet-*.png` — Leaflet map control images
- `firebase.json` — Firebase Hosting and Firestore deployment config
- `firestore.rules` — Firestore security rules

## Run locally
Start a local web server with this folder as its root. Open `/` for the map and `/admin.html` for the admin page. Do not open the HTML file directly with `file://`.

## Deploy
Install Firebase CLI, sign in, then run these commands from this folder:

```bash
firebase login
firebase deploy
```

Check that `firebase.json` points Hosting to `.` before deploying.
