#!/usr/bin/env python3
"""
peters jacket site builder: turns content/pages/*.md into the static site in ./site.

Usage:  python3 build.py        (or double-click Local Publish.command)

The only dependency is the `markdown` library:  pip3 install --user markdown
"""

import hashlib
import os
import re
import shutil
import sys
import zipfile
from dataclasses import dataclass
from datetime import date
from html import escape
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import quote

try:
    from shortcodes import md_to_html, media_path
except ModuleNotFoundError as error:
    if error.name != "markdown":
        raise
    sys.exit("Markdown is missing. Double-click Setup.command once, then Local Publish.command.")

# ------------------------------------------------------------------
# Edit these values once for the whole site. Keep the quotes and commas.
# ------------------------------------------------------------------
CONFIG = {
    "SITE_NAME": "peters jacket",
    "TAGLINE": "improvised hardgroove techno",
    "DESCRIPTION": "peters jacket is a techno artist based in seattle, wa, "
                   "playing live improvised sets on modular synthesizers and drum machines.",
    "LOCATION": "seattle, wa",
    "EMAIL": "petersjacket@pm.me",
    "SITE_URL": os.environ.get("SITE_URL", "https://discepoli.github.io/pjdotcom"),
    "PHOTO_ZIP": "peters-jacket-press-photos.zip",
}

ROOT = Path(__file__).resolve().parent
SITE = ROOT / "site"
CONTENT = ROOT / "content"
TEMPLATES = ROOT / "templates"
PHOTOS = CONTENT / "media" / "photos"
PHOTO_EXTS = {".jpg", ".jpeg", ".png", ".webp"}


@dataclass
class Page:
    slug: str  # filename without .md
    title: str
    body: str
    nav: str = ""
    order: int = 99
    hero: str = ""

    @property
    def nested(self):
        """Ordinary pages live in a folder so /bio works; home and 404 stay at the root."""
        return self.slug not in ("home", "404")

    @property
    def depth(self):
        return 1 if self.nested else 0

    @property
    def root(self):
        """Relative prefix from this page back to the site root ('' or '../')."""
        return "../" * self.depth

    @property
    def out_path(self):
        if self.slug == "home":
            return Path("index.html")
        if self.slug == "404":
            return Path("404.html")
        return Path(self.slug) / "index.html"

    def href_from(self, other):
        """Pretty relative link from another page to this one (/, /bio/, …)."""
        if self.slug == "home":
            return "../" * other.depth or "./"
        if self.slug == "404":
            return f"{other.root}404.html"
        if other.slug == self.slug:
            return "./"
        if other.depth == 0:
            return f"{self.slug}/"
        return f"../{self.slug}/"


def render(template, **tokens):
    """Fill {{NAME}} once. Text inside a page never becomes a second template."""
    return re.sub(r"{{([A-Z_]+)}}", lambda match: str(tokens[match[1]]), template)


def with_root(html, root):
    """Prefix relative src/href values so nested pages still find /media and /assets."""
    if not root:
        return html

    def replacer(match):
        attr, url = match.group(1), match.group(2)
        if re.match(r"^(?:[a-z][a-z0-9+.-]*:|//|#)", url, re.I):
            return match.group(0)
        return f'{attr}="{root}{url}"'

    return re.sub(r'\b(href|src)="([^"]*)"', replacer, html)


def parse_front_matter(text):
    """Split `---` front matter (key: value) from the body. Returns (meta, body)."""
    parts = text.split("---", 2)
    if len(parts) != 3 or parts[0]:
        return {}, text
    meta = {}
    for line in parts[1].splitlines():
        key, separator, value = line.partition(":")
        if separator:
            meta[key.strip().lower()] = value.strip()
    return meta, parts[2]


def load_pages(photos):
    # Read every page before drawing the first menu, so it includes new pages.
    pages = []
    for path in (CONTENT / "pages").glob("*.md"):
        if path.name.startswith("_"):
            continue
        meta, body = parse_front_matter(path.read_text(encoding="utf-8"))
        title = meta.get("title", path.stem)
        try:
            order = int(meta.get("order", 99))
        except ValueError:
            sys.exit(f"{path.name}: 'order' must be a whole number, for example 'order: 3'.")
        pages.append(Page(
            slug=path.stem, title=title, nav=meta.get("nav", title), order=order,
            hero=meta.get("hero", ""),
            body=md_to_html(body, photos, CONFIG["SITE_NAME"], CONFIG["PHOTO_ZIP"]),
        ))
    return sorted(pages, key=lambda page: (page.order, page.slug))


def nav_html(pages, current, from_page=None):
    # from_page is the folder the HTML lives in (trial templates can differ from current).
    origin = from_page or current
    links = []
    for page in pages:
        active = ' aria-current="page"' if page is current else ""
        links.append(f'<a href="{escape(page.href_from(origin))}"{active}>{escape(page.nav)}</a>')
    return "".join(links)


def social_meta(photos):
    url = CONFIG["SITE_URL"].rstrip("/")
    if not url or not photos:
        return ""
    return ('<meta property="og:image" content="%s/media/photos/%s">'
            '<meta name="twitter:card" content="summary_large_image">'
            % (escape(url), escape(photos[0].name)))


def asset_version():
    """Change the CSS and script URLs when their sources change."""
    h = hashlib.sha1()
    assets = ROOT / "assets"
    for f in [ROOT / "theme/theme.css", assets / "specks.svg", *sorted(assets.glob("*.js"))]:
        h.update(f.read_bytes())
    return h.hexdigest()[:8]


def write_pages(output, pages, photos):
    templates = {p.stem: p.read_text(encoding="utf-8") for p in TEMPLATES.glob("*.html")}
    shared = {key: escape(value) for key, value in CONFIG.items()}
    shared.update(ASSET_VERSION=asset_version(), YEAR=date.today().year, SOCIAL_META=social_meta(photos))
    first_photo = f"media/photos/{photos[0].name}" if photos else ""
    home_page = next((page for page in pages if page.slug == "home"), None)

    # The 404 uses the ordinary layout but isn't in the list of menu links.
    lost = Page("404", "404", '<p>nothing here. <a href="./">back to the start</a>.</p>')
    for page in [*pages, lost]:
        home = page.slug == "home"
        title = f'{page.title} · {CONFIG["SITE_NAME"]}'
        body_class = "page" if page is lost else f"page page-{page.slug}"
        if home:
            title = f'{CONFIG["SITE_NAME"]} · {CONFIG["TAGLINE"]}'
            body_class = "home"

        # Trial templates share the real page's content and menu selection.
        # For example, home-test.html produces index-test/index.html next to index.html.
        layouts = {page.out_path: "home" if home else "page"}
        for name in templates:
            if name.startswith(page.slug + "-"):
                trial = name.replace("home-", "index-", 1) if home else name
                layouts[Path(trial) / "index.html"] = name

        for out_path, layout in layouts.items():
            # Trial pages sit one folder deep, even when cloning the home page.
            root = "" if out_path.parent == Path(".") else "../"
            viewer = page
            if out_path != page.out_path:
                viewer = Page(out_path.parent.name, page.title, page.body, page.nav, page.order, page.hero)

            page_shared = {
                **shared,
                "ROOT": root,
                "HOME_HREF": escape(home_page.href_from(viewer) if home_page else root or "./"),
            }
            body = with_root(page.body, root)
            hero = escape(root + media_path(page.hero or first_photo)) if (page.hero or first_photo) else ""
            main = render(templates[layout], TITLE=escape(page.title), BODY=body,
                          HERO_PHOTO=hero, **page_shared)
            html = render(templates["base"], PAGE_TITLE=escape(title), BODY_CLASS=escape(body_class),
                          NAV=nav_html(pages, page, viewer), MAIN=main, **page_shared)
            destination = output / out_path
            destination.parent.mkdir(parents=True, exist_ok=True)
            destination.write_text(html, encoding="utf-8")


def copy_assets(output, photos):
    ignore = shutil.ignore_patterns(".DS_Store")
    # Browsers can block a separate SVG mask when you double-click index.html.
    css = (ROOT / "theme/theme.css").read_text(encoding="utf-8")
    specks = (ROOT / "assets/specks.svg").read_text(encoding="utf-8")
    css = render(css, SPECK_TILE="data:image/svg+xml," + quote(specks))
    (output / "theme.css").write_text(css, encoding="utf-8")
    shutil.copytree(ROOT / "assets", output / "assets", ignore=ignore)
    media = output / "media"
    if (CONTENT / "media").exists():
        shutil.copytree(CONTENT / "media", media, ignore=ignore)
    else:
        media.mkdir()

    # Use the same sorted photos for the gallery, preview, hero fallback and ZIP.
    if photos:
        with zipfile.ZipFile(media / CONFIG["PHOTO_ZIP"], "w") as archive:
            for photo in photos:
                archive.write(photo, photo.name)


# ------------------------------------------------------------------
# main build
# ------------------------------------------------------------------
def main():
    photos = sorted(p for p in PHOTOS.glob("*") if p.is_file() and p.suffix.lower() in PHOTO_EXTS)
    pages = load_pages(photos)

    # Finish the entire build before replacing the last working preview.
    with TemporaryDirectory(dir=ROOT) as temp:
        output = Path(temp) / "new"
        previous = Path(temp) / "previous"
        output.mkdir()
        write_pages(output, pages, photos)
        copy_assets(output, photos)
        if SITE.exists():
            SITE.rename(previous)
        try:
            output.rename(SITE)
        except OSError:
            if previous.exists():
                previous.rename(SITE)
            raise

    print("built %d pages and %d photos into ./site" % (len(pages), len(photos)))
    print("   preview: python3 -m http.server 8000 --bind 127.0.0.1 --directory site")


if __name__ == "__main__":
    main()
