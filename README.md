# NetLens Playground

The website for [NetLens](https://github.com/Armstain/NetLens): a landing page, a hands-on tutorial at `/welcome`, and `/privacy` and `/uninstall` pages. Static files only: no build step, no backend, no cookies, no analytics.

```
index.html            landing page
welcome/index.html    the tutorial (14 chapters)
privacy/index.html
uninstall/index.html
404.html
sw.js                 mock API (/api/*) + offline cache
assets/               style.css, site.js (shared), welcome.js (tutorial), icons
```

## How the tutorial works

Every lesson button fires a real `fetch` or `XMLHttpRequest` at `/api/*`. A service worker (`sw.js`) answers those with JSON, adding 150 to 900 ms of latency. NetLens wraps the page's own `fetch`/XHR, so it captures these calls like any other traffic; the panel the user watches is the real one.

Mock routes: `GET /api/config`, `GET /api/products`, `GET /api/products/:id`, `GET /api/products/featured`, `GET /api/users[/:id]`, `GET|POST /api/orders` (POST needs `Authorization: Bearer …`), `POST /api/graphql`, `GET /api/account` (Base64 / JWT / LZString values), `GET /api/stream` (EventSource), `GET /api/reports/daily` (always 500), `GET /api/offline` (network failure), `/api/echo`, anything else → 404. The "Practice API settings" panel at the bottom of `/welcome` turns latency off or makes `GET /api/users` return 500.

The WebSocket lesson connects to `wss://echo.websocket.org` only when the user presses **Open socket**. With no connection it marks itself skipped after 6 s.

Steps that happen in the page tick themselves off. Steps that happen in the panel use a confirm button, except a few the page can see: a replayed `POST /api/orders` reaches the mock server (chapter 4), and an overridden `GET /api/products` renders the empty or error state after **Push & reload** (chapter 5). Progress is stored in `localStorage` under `netlens-playground:v1`.

## Deploy

Works at a domain root or a subpath (`https://user.github.io/netlens-playground/`): every path is relative, and the service worker's scope is the site root.

- **GitHub Pages:** push this folder to a repo and enable Pages. `.nojekyll` is included.
- **Netlify:** drag the folder in, or connect the repo. `netlify.toml` stops `sw.js` from being cached.

The service worker needs HTTPS (or `localhost`). For local testing: `python3 -m http.server 8080`, then open `http://localhost:8080/welcome/?v=7.5`.

## Before launch

1. Replace the store links in `index.html` (search for `PLACEHOLDER_EXTENSION_ID` and `addons.mozilla.org`).
2. `404.html` links to `/` and `/welcome/`; on a GitHub Pages subpath, change them to include the repo name.
3. Make the extension open the tutorial on install and this site on uninstall. NetLens doesn't do that yet; in `background.js`:

```js
const SITE = 'https://YOUR-SITE.example';
chrome.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === 'install') {
    chrome.tabs.create({ url: `${SITE}/welcome/?v=${chrome.runtime.getManifest().version}` });
  }
});
chrome.runtime.setUninstallURL(`${SITE}/uninstall/`);
```

## Notes on accuracy

Lesson copy was checked against NetLens 7.5 and the current `main` branch. Two things the panel does differently from what you might expect, which the lessons account for:

- On a fresh install the Console tab records every log type, `console.log` included. Settings → General → Capture all log types turns that down to warnings and errors.
- There's no errors-only switch for requests in the panel UI. Chapter 2 teaches the red status rail and the Diagnostics view (off by default; Settings → General) instead.
