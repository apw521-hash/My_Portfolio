# Andrey PW — portfolio

Hand-coded static site. No build step, no framework, no dependencies. Open the
HTML files in a browser and they work.

## Pages

| File | What it is |
|---|---|
| `index.html` | Home — hero, stats, about, expertise, toolkit, career, photography teaser |
| `behind_lens.html` | Photography gallery (dark skin) with lightbox |
| `contact.html` | Contact form + direct channels |

## Where things live

```
assets/css/site.css     the whole design system — one file, sectioned and commented
assets/js/site.js       nav, motion (word reveal, count-up, parallax, cursor light), contact form, lightbox — no libraries
assets/images/          your originals, untouched
assets/images/web/      web-sized copies (900px + 1800px) that the pages actually load
_original_mobirise/     backup of the previous Mobirise site
.claude/                local preview helper (see below)
```

## Design system

Two skins from one set of CSS custom properties, defined at the top of
`site.css`. The professional pages run light; `behind_lens.html` sets
`<body class="skin-dark">` and every component re-colours itself with no
overrides. A single section can go dark inside a light page with
`class="band-dark"` — that's how the photography teaser on the home page works.

- **Type** — Bricolage Grotesque for headings, Instrument Sans for body. Sizes are `clamp()`, so
  they scale with the viewport instead of stepping at breakpoints.
- **Accent** — `#c4265e`, sampled from the crimson→violet APW monogram. Lifted
  to `#ee6188` on dark for contrast. The full gradient appears only in the small
  `.rule--accent` hairlines.
- **Shape** — floating pill nav, 22px-radius cards, pill buttons. Radii are the
  `--radius*` tokens.
- **Motion** — all vanilla, all in `site.css` §17 + `site.js`:
  - every `h1`/`h2` has its words wrapped by JS and rises out of a mask;
  - `.reveal` blocks fade + rise on scroll (stagger with `style="--i:1"`);
  - `data-count` numbers count up; `data-parallax` images drift inside their
    `.frame`; `data-spot` cards get a cursor-following light;
  - `data-timeline` draws the career rail as you scroll; a gradient progress
    hairline tracks page scroll; the hero has one drifting glow;
  - the home page's photo section is a pinned stage: photos wipe over each other
    as you scroll (`data-featured`, captions live in each `<figcaption>`);
  - "Systems in practice" has a self-drawing flow, a sample dashboard whose bars
    grow in, and a before/after slider (`data-ba`, keyboard operable) — all
    labelled illustrative, so edit their wording to match your real work;
  - page-to-page navigation is a camera-shutter iris (View Transitions, Chromium
    only) and the gallery lightbox opens from the photo you clicked.
  Everything switches off under `prefers-reduced-motion`, and with JS disabled
  the page is still fully readable (`.no-js`).
- **Theme** — light/dark toggle in the nav. A tiny inline script in each `<head>`
  picks the theme before first paint: saved choice, else the page's
  `data-default` (Behind the Lens is dark), else the system setting.

To change the accent across the entire site, edit `--accent` in the `:root` block
(and its counterpart in the `[data-theme="dark"]` block). Nothing else hardcodes
a colour.

## Local preview

```bash
node .claude/static-server.js 5510
```

Then open http://localhost:5510. (Plain `file://` works too, but a server
matches production more closely.)

## Deploying

Build the deploy folder first — never upload this directory directly:

```bash
node build.js
```

That writes `dist/` (62 files, ~15 MB). It works by reading the three HTML pages
and copying only the files they actually reference, so nothing can be published
by accident. It also writes a `_headers` file with caching and security headers
for Cloudflare Pages. Re-run it after any change.

**What `dist/` deliberately leaves out:**

- `assets/images/*.jpg` — the 188 MB of full-resolution originals. Nothing on
  the site references them, and publishing them would put your full-size
  photography on the open web for anyone to download.
- `_original_mobirise/`, `apw.html`, `project.mobirise` — old-build leftovers.
- The unused Mobirise vendor libraries.
- `.claude/`, `build.js`, `README.md` — tooling and notes, not site content.

**Cloudflare Pages, dashboard route** (no CLI, nothing to install): Workers &
Pages → Create → Pages → *Upload assets*, name the project, then drag in the
`dist` folder. Later updates are a new upload to the same project.

**Cloudflare Pages, CLI route:**

```bash
npx wrangler pages deploy dist --project-name=andreypw
```

The first run opens a browser to log in to your Cloudflare account. After that
the same command redeploys.

Once it's live, set the custom domain under the project's *Custom domains* tab,
and update the four absolute URLs in the page `<head>`s (`canonical` and the
`og:` tags) from `andreypw.heygift.my.id` to whatever the final domain is.

## Before this goes live — two things

1. **Contact form — done, but know how it behaves.** Delivery is configured at
   the top of `assets/js/site.js`, under `contact form`. `CONTACT_MODE` is
   `'mailto'` and the address is set (`MAIL_USER` / `MAIL_HOST`), so the form
   works as shipped.

   **mailto mode** (current) builds a `mailto:` link from the fields and opens
   the visitor's own mail app with everything prefilled. No signup, and no third
   party ever sees the message. Two things follow from that:

   - The address lives in `site.js` — it has to, for the browser to assemble the
     link. It never appears in the page text or the HTML, and it's split into two
     halves so a plain `something@something` regex over the source finds nothing.
     That stops crawlers which only read text; one running JavaScript reassembles
     it as easily as the browser does. Semi-public, not private.
   - Delivery is best-effort. The visitor composes in their client and has to
     press send, so some will drop off; and if they have no mail handler
     configured (common for webmail users) the click does nothing and you never
     learn they tried. That's why the status message names LinkedIn as a backup.

   **endpoint mode** removes both trade-offs if you ever want it: set
   `CONTACT_MODE = 'endpoint'` and put a real URL in the `<form action>` in
   `contact.html`. Messages then arrive reliably and the address never reaches
   the browser at all. Options are in the comment above the tag — **FormSubmit**
   is quickest (no signup, `/el/ALIAS` form). That path is built and tested too.

   Both modes share the same behaviour: inline success/failure messages, no page
   navigation, the form clears on success, and what the visitor typed survives a
   failure. A hidden `_gotcha` honeypot catches basic spam bots. In mailto mode
   an over-long message is refused with a clear message rather than being
   silently truncated by the OS.
2. **Replace the Power BI logo.** `assets/images/microsoft-power-bi-streamline-svg-logos.png`
   is only 19×19px, so it renders soft next to the other tool logos. Any PNG or
   SVG at 128px or larger dropped in its place will look right immediately.

## Optional cleanup

The old Mobirise vendor libraries are no longer referenced by any live page —
about 1.8 MB across `assets/bootstrap`, `animatecss`, `dropdown`, `socicon`,
`formoid`, `gallery`, `imagesloaded`, `masonry`, `parallax`, `smoothscroll`,
`ytplayer`, `theme`, `mobirise`, and `assets/web`. Safe to delete once you're
happy with the new site. `apw.html` and `project.mobirise` are also leftovers
from the old build.

## Photos

Pages load the resized copies in `assets/images/web/`, never the originals — the
originals total 188 MB, the derivatives 17 MB, and a first visit to the gallery
now transfers about 340 KB. If you add new photos, regenerate the derivatives so
the page stays fast; the two widths are 900px and 1800px at JPEG quality 80.

The gallery uses generic alt text (`"Photograph from the Behind the Lens
series"`). You know what's in each frame — replacing those with real
descriptions is the single best accessibility and SEO improvement left.
