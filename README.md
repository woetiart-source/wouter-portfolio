# Wouter portfolio: static rebuild

Standalone copy of https://wouterboon.webflow.io without the Webflow runtime
(no jQuery, no webflow.js, no IX3). Same HTML/CSS as Webflow, with all
interactions rebuilt in `src/site.js` (GSAP + ScrollTrigger + SplitText,
using the exact timings and eases from Webflow's interaction config).

## Structure

```
build.py          fetches the Webflow pages, downloads all assets, writes dist/
src/site.js       all animations and interactions (replaces Webflow IX3)
src/extra.css     small CSS additions on top of the Webflow CSS
vendor/           gsap, ScrollTrigger, SplitText (3.15.0) and lottie_light (5.12.2)
dist/             the finished site; upload this folder to any static host
```

## Build

```
pip install beautifulsoup4
python3 build.py            # uses .cache/ for downloads
python3 build.py --refresh  # re-download everything after a change in Webflow
```

Preview locally: `cd dist && python3 -m http.server` and open http://localhost:8000.

## What differs from the Webflow site

- No "Made in Webflow" badge, no "Use for free" template button, and the footer
  no longer shows "Powered by Webflow" or the template doc links
  (Instructions / Style guide / Licenses / Changelog).
- The footer link "Work page" pointed to /works/chromor, which doesn't exist;
  it now goes to /works.
- The artists/brands logo strip loops seamlessly (the Webflow version left an
  empty gap at the end of each pass).
- Contact form: Webflow's form backend is gone. By default the form opens the
  visitor's mail app. To use a form service instead (Formspree, Netlify Forms,
  Basin, ...), set `CONTACT_ACTION` at the top of build.py; for mailto set
  `CONTACT_MAILTO`. Then rebuild.
- Visitors with "reduce motion" switched on get the page without animations.

## Adding a new case

Add the case in Webflow (or the HTML), add its path to `PAGES` in build.py and
run the build again.

## Hosting

`dist/` is deployed to GitHub Pages by `.github/workflows/pages.yml` on every
push to `main`. After changing something in Webflow: run `python3 build.py --refresh`,
commit and push.
