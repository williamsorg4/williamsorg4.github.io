# Notes for Claude Code

William Sorg's personal homepage: one static page on GitHub Pages. Statistics & math senior at Ohio State, applying to PhD programs, aiming at sports analytics. The audience is admissions committees and analytics employers, so the site should read as clean and serious, with personality coming through in the wit and the artwork.

## Design rules (keep these)
- Minimal and gallery-like, inspired by heydonworks.com and getcoleman.com, with a project index modeled on wodniack.dev. Avoid cards, pills, shadows, rounded boxes, gradients, and dashboard or template styling.
- Colors: background `#fafaf7`, ink `#111`, grey `#8b8b86`, with one accent only, Ohio State scarlet `#BB0000`. Don't add new colors.
- Type: Crimson Text (serif) for everything readable, and Inter at 12px only for small labels (`.small`). Fonts are self-hosted in `assets/fonts/`, so never link Google Fonts.
- Hero figures are original statistical artwork in thin ink lines with a single scarlet accent and a dry one-line caption ("Fig. 1 — ..."). Redraw William's real figures from their data in this style. Don't paste screenshots.
- Accent color is #BB0000 (Ohio State scarlet) for every accent. Tab icon is 'WS' in Playfair Display Bold Italic, #BB0000, outlined as paths in assets/favicon.svg.
- Header is sticky (61px desktop / 51px phone) with a 1px #e4e2dc bottom line and 15px menu text; section anchors use scroll-margin-top so headings land below it.
- Dark theme via html[data-theme=dark] (#161616 bg, #ecebe6 ink); figures are recolored with attribute selectors in the dark-theme block at the end of style.css. The theme switch is a basketball rolling along a line.

## Tech rules
- Hero figures sit in a fixed 1:1 frame (.art), centered, so the name's position never depends on the figure. Square figures fill it; wide ones letterbox.
- Hero frame (.art) is a fixed square; fitToFrame() trims each SVG and centers it; placeCaption() sets the caption's position from the drawing's shown size.
- A hero figure with a separately drawn dark version gets `srcDark` in FIGURES (e.g. transfers): loadFigure inlines the file for the current theme and swaps files when the theme changes. Its colors must not match the `#art` dark-theme recolor rules.
- Hero caption (Fig. 1) is right-aligned to the drawing's right edge, 12px below it. Roles section has a circular portrait (photos/portrait.jpg) centered in the left column with a centered 'Fig. 2' caption; columns are Education and Work.
- Roles portrait is a coin: hover (desktop) or tap (phone) flips from photos/portrait.jpg to photos/portraitback.jpg; reduced motion cross-fades.
- Projects can have their own page at projects/<name>/index.html, copying the header/footer from index.html with ../../ paths; posters are shown as JPGs rendered from the PDF (pdftoppm -r 60), with a Download PDF link.
- Any link with data-lightbox (plus optional data-title and data-pdf) opens its href image in the lightbox.
- Carousel photos use setupLightbox (dialog.lightbox); posters/slides use setupPosterViewer (.pv-*) — never reuse these names. Slide decks: render pages to projects/<name>/slides/NN.jpg and use the .deck markup from track-the-odds.
- Plain HTML/CSS/JS, with no framework, bundler, or npm dependencies, and no analytics or tracking.
- Everything has to work when served statically from the repo root (GitHub Pages, `.nojekyll` present).
- Respect `prefers-reduced-motion`, keep the semantic HTML and alt text, and keep the mobile layout working (check at 390px).
- Easter egg: on Saturdays from September through Jan 20, `crossOutMs()` in `js/main.js` replaces every M and m with a capital scarlet X, drawn in CSS (`.ox`) as two heavy bars like the ❌ emoji. Screen readers still get the original text. Preview it with `?gameday=1`.

## Workflow
- Preview with `python3 -m http.server 8000`.
- Commit with clear messages. Pushing to `main` deploys the site.

## Recently run & watched (Fig. 3, Life section)
- Runs: `data/runs.json` comes from the Garmin Personal API via `tools/update_runs.py` (key in the env var / GitHub secret GARMIN_API_KEY; never print, log or save it) — `{"date","miles","pace","note"}`, the 10 most recent runs, oldest first. Save only those four fields, never GPS, location or heart rate. `note` is the activity name only if renamed from Garmin's default. On failure it leaves the file alone and exits non-zero. Never use Strava's API: its terms forbid showing activities publicly. The Fig. 3 caption doesn't mention Garmin.
- The Garmin key expires yearly. To renew, create a new key at connect.garmin.com/app/settings/personalApiToken and run `gh secret set GARMIN_API_KEY`.
- Films: `data/films.json` comes from letterboxd.com/wsorg/rss/ (diary entries only) via `tools/update_films.py`.
- `.github/workflows/activity.yml` ("Runs & films") runs both every 6 hours and commits either file if it changed; films still commit if the runs step fails. Don't edit the JSON files by hand.
- `setupLog()` in js/main.js shows the last 3 of each (either file may be missing), evenly spaced in date order (runs above the line, films below); phones get two lists. `.no-x` keeps it out of the game-day swap.
- Hero icon row (`.social`): Email, LinkedIn, GitHub only — no CV icon (CV is in the header).

## Linebacker Bite slides (projects/linebacker-bite/slides/)
- Self-hosted copy of the Quarto revealjs render (embed-resources: false). Posit Connect can't be iframed, so don't link there.
- Paths were tidied from the render: `Conference_Presentation_Website_files/` → `lib/`, `Figures/` → `figures/`, `Final Figures/` → `figures/final/`. PNGs wider than 2400px were downscaled. `controls: true` and `playsinline` on the video were added for the website.
- The clip (figures/HillClip.mp4) is re-encoded: cropped, 1600px wide, H.264, no audio, +faststart (~2.4 MB). Keep videos small like this.
- To update after re-rendering: copy the new html to slides/index.html and redo those path renames.

## Index of work (homepage)
- List projects newest first in index.html. setupIndex numbers them № 001, 002, … by their position as shown (pinned first). Each project page's meta № must match that position, so update the pages when a project is added or a pin changes.
- `data-pinned` keeps a project at the top (setupIndex moves pinned items first, in their written order) and shows a small scarlet pin icon (labelled "Pinned" for screen readers).
- Class projects get `<em class="kind small">Class</em>` at the start of `.tags`, and "Class project" in the page's meta line.
- Project pager (← →) follows the list's date order (ignoring pins) and loops from the last project back to the first.
- Reports/papers (portrait PDFs): render pages to projects/<name>/pages/NN.jpg (1275×1650) and use `<figure class="deck paper">` — same viewer as slides, narrower, 8.5×11 pages. See yosemite-visitors.

## Link preview (Open Graph)
- Every page's <head> points og:image at assets/og-image.jpg (1200×630, dark mode, transfer network with all Galatasaray links in red). Project pages use their own title/description for og:title/og:description.
- Source: tools/og/card.html + tools/og/network-static.svg. To regenerate (e.g. after a custom domain, which also means updating og:url and og:image on every page): serve the repo, screenshot #card at 1200×630, save as assets/og-image.jpg.
