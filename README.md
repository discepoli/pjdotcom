# peters jacket: press kit site

Double-click [the site manual](docs/guide/index.html) to learn how to edit pages,
add releases, change the design and publish. It works offline, even before setup.
The manual stays outside the public site.

Live site: https://discepoli.github.io/pjdotcom/

Pushing to `main` automatically tests, builds, and deploys to GitHub Pages.
See [publishing and custom-domain instructions](docs/github-pages.md).
Double-click `Publish.app` to deploy; `Local Publish.app` rebuilds and opens a local preview.
(Prefer the `.app` icons — they skip Otty’s “Allow to execute” prompt.)

---

## Editing (the 3-step routine)

1. Open a file in `content/pages/` and edit the text. It's normal Markdown.
2. To change photos, drop files into `content/media/photos/` (JPG, JPEG, PNG or WebP). They show
   up on the press page in filename order, each with a download link, and in the
   "download all photos" zip. The first photo is the hero unless `hero:` says otherwise.
3. Double-click `Local Publish.app` to rebuild and open a local preview.
   When you're ready to go live, double-click `Publish.app` — it auto-commits
   as `Update site` if needed, pushes, and starts the GitHub Pages deploy.

| File | What it is |
|---|---|
| `content/pages/home.md` | short bio, latest performance |
| `content/pages/bio.md` | bio |
| `content/pages/watch.md` | live videos |
| `content/pages/listen.md` | release covers that link to bandcamp |
| `content/pages/press.md` | press photos with downloads |
| `content/pages/_template.md` | copy this to add a page (e.g. a tech rider) |
| `content/media/photos/` | press photos |
| `content/media/covers/` | release cover art |
| `theme/theme.css` | the whole look; see `theme/THEMING_GUIDE.md` |
| `assets/motion.js` | timing and appearance of both animations |
| `build.py` (top) | name, tagline, location, email, site address |

### Shortcodes

Put each one on its own line with a blank line above and below:

```
[youtube https://youtu.be/VIDEO_ID?t=3852 | caption]     embeds a video (keeps the start time)
[photos]                                                 the press photo grid + zip download
[release https://… | media/covers/x.jpg | title]         a cover that links out
```

Releases on neighbouring lines form a grid (three across, one per row on phones).
To add a release, save its cover (bandcamp's 700px art works) to
`content/media/covers/` and add a `[release …]` line to `listen.md`.

Each page's front matter sets `title`, the menu label (`nav`), and the menu
position (`order`).

### Animation controls

Edit `rate` at the top of `assets/motion.js` to adjust both effects everywhere.
Use `1` for the original speed, `0.5` for half speed or `0` for a still background
and intact photos. The visitor's Reduce Motion preference takes priority.
See the [theme reference](theme/THEMING_GUIDE.md) for individual settings.

## Build and preview

First time only: double-click **`Setup.app`** (installs the `markdown` library).

- `python3 build.py` (or `Local Publish.app`) regenerates `site/`.
- `Local Publish.app` also starts a local server and opens http://127.0.0.1:8000.
  Pages use pretty paths (`/`, `/bio/`, …); double-clicking `site/index.html` still works.
- After changing the builder, run `python3 -m unittest -b`. The checks use temporary
  pages and leave your real `site/` alone.
- Hosting: `Publish.app` (or any push to `main`) runs GitHub Actions, which
  publishes `site/` and supplies the configured Pages address for social previews,
  including a custom domain. For another static host, upload the contents of `site/`
  and set the `SITE_URL` environment variable when building to override the default
  GitHub Pages address.

## Layout of the repo

```
content/    ← everything you edit (pages, photos, covers)
theme/      ← theme.css + the theming guide
templates/  ← HTML shells (base, home, page)
assets/     ← artwork, motion.js (controls), field.js (background), dissolve.js (photos)
build.py    ← the builder (turns content/ into site/)
shortcodes.py ← converts Markdown and media shortcuts into HTML
site/       ← generated output; never hand-edit
docs/       ← local manual, screenshots and reference images
```
