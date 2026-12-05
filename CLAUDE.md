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
- Runs: not live yet. Plan: tools/update_runs.py pulls them from the Garmin Personal API (key in the GitHub secret GARMIN_API_KEY) into `data/runs.json` — `{"date","miles","pace","note"}`, oldest first. Never use Strava's API: its terms forbid showing activities publicly. When runs go live, update the Fig. 3 caption.
- Films: `data/films.json` is rewritten daily by `.github/workflows/letterboxd.yml` from letterboxd.com/wsorg/rss/ (diary entries only). Don't edit it by hand; run `python3 tools/update_films.py` to refresh locally.
- `setupLog()` in js/main.js shows the last 3 of each (either file may be missing), evenly spaced in date order (runs above the line, films below); phones get two lists. `.no-x` keeps it out of the game-day swap.
- Hero icon row (`.social`): Email, LinkedIn, GitHub only — no CV icon (CV is in the header).
