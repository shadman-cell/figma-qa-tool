# Figma vs Website QA Tool

Compares a Figma design against a live website and produces a pass/fail PDF
report covering: text content, font family, font size, color, images,
responsiveness, and on-page SEO.

## How it works

1. **Step 1 — Figma report.** You give the Figma file URL + a personal access
   token. The backend calls the Figma REST API (`GET /v1/files/:key`), walks
   the node tree, and builds a normalized report of every text node (content,
   font, size, color), image/vector node, and frame.
2. **Step 2 — Compare against a live URL.** You give the site's URL. The
   backend launches headless Chrome (Puppeteer), loads the real DOM, and
   extracts the same categories of data (rendered text + computed
   font/size/color, and images) directly from the live page — not a static
   fetch, so JS-rendered content is included.
3. **Matching.** Each Figma text node is fuzzy-matched (Levenshtein
   similarity) against DOM text, then checked for font-family match, font-size
   match (±1px tolerance), and color match (RGB distance tolerance). Images
   are matched by aspect ratio / relative size.
4. **Responsiveness.** The page is loaded at mobile/tablet/desktop viewports
   and checked for horizontal overflow and a `<meta name="viewport">` tag.
5. **SEO.** Title tag, meta description, viewport tag, single `<h1>`, image
   alt text, canonical link, Open Graph tags, robots indexing.
6. **PDF report.** All of the above is rendered into a downloadable PDF with
   clear PASS/FAIL sections, plus the annotated screenshot and per-breakpoint
   screenshots embedded as images.
7. **Visual diff.** The live page is screenshotted with matched elements
   outlined green and mismatched elements outlined red, so you can see at a
   glance *where on the page* something failed, not just which row in a
   table. The same idea applies to responsiveness: each breakpoint
   (mobile/tablet/desktop) gets its own full-page screenshot with a pass/fail
   banner baked in, showing exactly what the layout looks like at that width.

## Project layout

```
backend/    Node.js + Express API (Figma fetch, Puppeteer crawl, comparison, PDF)
frontend/   React (Vite) UI — 3 steps: Figma report -> compare -> results/PDF
```

## Running it locally

This project needs real network access (to call the Figma API and to crawl
the target website), so run it on your own machine or server — it was built
here without a live network connection available for testing, so treat first
run as a shakeout run and check the console/logs if something doesn't fire.

### 1. Backend

```bash
cd backend
cp .env.example .env      # edit PORT / FRONTEND_ORIGIN / tolerances if needed
npm install
npm start                 # runs on http://localhost:4000
```

Puppeteer will download a bundled Chromium on `npm install` — that needs
network access and a couple hundred MB of disk space.

### 2. Frontend

```bash
cd frontend
npm install
npm run dev                # runs on http://localhost:5173
```

Open `http://localhost:5173`. It proxies `/api/*` to the backend on port 4000
(see `frontend/vite.config.js`).

### 3. Getting a Figma access token

Figma → Account Settings → Personal access tokens → Generate new token. The
token needs at least file read access to the file you want to check.

## Notes & tuning

- **Tolerances** live in `backend/.env` (`FONT_SIZE_TOLERANCE_PX`,
  `COLOR_DISTANCE_TOLERANCE`, `TEXT_SIMILARITY_THRESHOLD`) — loosen these if
  you're getting too many false FAILs on a design system with intentional
  small variances.
- **Image matching** is done by aspect ratio + size, not pixel diffing,
  since the Figma file JSON alone doesn't give us rendered pixels without an
  extra `GET /v1/images/:key` export call. If you want true pixel-level image
  diffing, I can wire that in next (export the Figma node as PNG via the
  Images API, screenshot the matching DOM element with Puppeteer, and diff
  with `pixelmatch`).
- **Storage** is in-memory (`backend/store/reportStore.js`) — reports are
  lost on server restart. Swap in Redis/Postgres for production use.
- **Auth** is not implemented — add an auth layer before exposing this
  publicly, since it accepts arbitrary URLs and a Figma token per request.
