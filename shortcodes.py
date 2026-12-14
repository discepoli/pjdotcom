"""Convert the three special paragraphs in content/pages/*.md to HTML."""

import re
from html import escape, unescape
from urllib.parse import parse_qs, urlparse

import markdown as md_lib


def image_size(path):
    """(width, height) of a JPEG or PNG without extra libraries; None if unknown."""
    data = path.read_bytes()
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return int.from_bytes(data[16:20], "big"), int.from_bytes(data[20:24], "big")
    if data[:2] == b"\xff\xd8":
        i = 2
        while i < len(data) - 9:
            if data[i] != 0xFF:
                i += 1
                continue
            marker = data[i + 1]
            if marker in (0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF):
                h = int.from_bytes(data[i + 5:i + 7], "big")
                w = int.from_bytes(data[i + 7:i + 9], "big")
                return w, h
            i += 2 + int.from_bytes(data[i + 2:i + 4], "big")
    return None


# ------------------------------------------------------------------
# shortcodes (each sits on its own line in the markdown):
#   [youtube https://youtu.be/ID?t=123 | caption]
#   [photos]                     every image in content/media/photos, with downloads
#   [release URL | media/covers/x.jpg | title]
#                                a cover that links out; neighbours form a grid
# ------------------------------------------------------------------
def _seconds(t):
    """'3852', '3852s' or '1h4m12s' -> seconds."""
    if not t:
        return 0
    if t.isdigit():
        return int(t)
    total = 0
    for num, unit in re.findall(r"(\d+)([hms])", t):
        total += int(num) * {"h": 3600, "m": 60, "s": 1}[unit]
    return total


def youtube_id_and_start(url):
    u = urlparse(url.strip())
    q = parse_qs(u.query)
    if "youtu.be" in u.netloc:
        vid = u.path.strip("/")
    elif "/embed/" in u.path or "/live/" in u.path or "/shorts/" in u.path:
        vid = u.path.rstrip("/").split("/")[-1]
    else:
        vid = q.get("v", [""])[0]
    start = _seconds(q.get("t", q.get("start", [""]))[0])
    return vid, start


def media_path(path):
    """Use relative paths so pages also work when opened directly in Finder."""
    return path.strip().strip('"').lstrip("/")


def youtube(match):
    # markdown has already turned & into &amp; by the time shortcodes run
    url = unescape(match[1].strip())
    caption = escape(unescape(match[2].strip()))
    vid, start = youtube_id_and_start(url)
    if not vid:
        return match[0]
    src = f"https://www.youtube-nocookie.com/embed/{escape(vid)}"
    if start:
        src += f"?start={start}"
    credit = ""
    if caption:
        credit = (f'<figcaption><span>{caption}</span>'
                  f'<a href="{escape(url)}">watch on youtube ↗</a></figcaption>')
    return (
        '<figure class="video"><div class="video-frame"><div class="embed-16x9">'
        f'<iframe src="{src}" title="{caption or "video"}" loading="lazy" '
        'allow="autoplay; encrypted-media; picture-in-picture; fullscreen" '
        f'allowfullscreen></iframe></div></div>{credit}</figure>'
    )


def photo_grid(files, site_name, zip_name):
    if not files:
        return "<p><em>no photos yet. drop some into content/media/photos/.</em></p>"
    items = []
    for i, f in enumerate(files, 1):
        src = "media/photos/" + escape(f.name)
        size = image_size(f)
        ratio = (size[0] / size[1]) if size else 1.0
        # flex-grow by aspect ratio keeps every photo in a row the same height, uncropped
        style = "flex: %.3f 1 %dpx" % (ratio, round(ratio * 260))
        dims = ' width="%d" height="%d"' % size if size else ""
        items.append(
            f'<figure class="photo" style="{style}"><a href="{src}" target="_blank" rel="noopener">'
            f'<img src="{src}"{dims} alt="{escape(site_name)} live photo {i}" loading="lazy"></a>'
            f'<figcaption><span class="cat">{i:02d}</span>'
            f'<a href="{src}" download>download</a></figcaption></figure>'
        )
    return (f'<div class="photo-grid">{"".join(items)}</div>'
            f'<p class="zip"><a class="button" href="media/{escape(zip_name)}" download>'
            'download all photos (.zip)</a></p>')


def release(match):
    url = unescape(match[1].strip())
    img = escape(media_path(unescape(match[2])))
    title = escape(unescape(match[3].strip()))
    domain = urlparse(url).netloc
    host = domain.split(".")[-2] if "." in domain else "listen"
    link = f'<a href="{escape(url)}" target="_blank" rel="noopener">'
    return (
        f'<figure class="release">{link}'
        f'<img src="{img}" alt="{title or "release"} cover art" loading="lazy"></a>'
        f'<figcaption><span>{title}</span>{link}{escape(host)} ↗</a>'
        '</figcaption></figure>'
    )


def md_to_html(body, photos, site_name, zip_name):
    # A shortcode must fill an entire paragraph. Leave a blank line on either side.
    html = md_lib.markdown(body, extensions=["extra"])
    html = re.sub(r"<p>\s*\[youtube ([^|\]]+)\|?([^\]]*)\]\s*</p>", youtube, html)
    html = re.sub(r"<p>\s*\[photos\]\s*</p>", lambda _: photo_grid(photos, site_name, zip_name), html)
    html = re.sub(r"<p>\s*\[release ([^|\]]+)\|([^|\]]+)\|?([^\]]*)\]\s*</p>", release, html)
    # Neighbouring releases share a grid. A heading or paragraph starts a new one.
    html = re.sub(r'((?:<figure class="release">.*?</figure>\s*)+)',
                  r'<div class="release-grid">\1</div>', html, flags=re.S)
    html = re.sub(r'(src|href)="/?media/', r'\1="media/', html)
    return html
