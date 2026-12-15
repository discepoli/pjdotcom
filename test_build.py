"""Run with python3 -m unittest. Tests build in a temporary folder, never in site/."""

import shutil
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
from zipfile import ZipFile

import build
from shortcodes import md_to_html


class BuildTests(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        root = Path(temp.name)
        self.pages = root / "content/pages"
        self.photos = root / "content/media/photos"
        self.site = root / "site"
        self.pages.mkdir(parents=True)
        self.photos.mkdir(parents=True)
        shutil.copytree(build.TEMPLATES, root / "templates")
        shutil.copytree(build.ROOT / "assets", root / "assets")
        shutil.copytree(build.ROOT / "theme", root / "theme")
        paths = patch.multiple(build, ROOT=root, CONTENT=root / "content", SITE=self.site,
                               PHOTOS=self.photos, TEMPLATES=root / "templates")
        paths.start()
        self.addCleanup(paths.stop)
        (self.pages / "home.md").write_text("---\norder: 1\n---\nHello")

    def test_menu_and_trial_templates(self):
        (self.pages / "_draft.md").write_text("Not ready")
        (self.pages / "bio.md").write_text("---\ntitle: Bio & dates\nnav: bio\norder: 2\n---\nHello")
        (build.TEMPLATES / "bio-test.html").write_text("Trial: {{TITLE}} {{BODY}}")
        (build.TEMPLATES / "home-test.html").write_text("Trial: {{BODY}}")
        build.main()
        self.assertEqual({p.name for p in self.site.glob("*.html")}, {"index.html", "404.html"})
        self.assertTrue((self.site / "bio" / "index.html").is_file())
        self.assertTrue((self.site / "bio-test" / "index.html").is_file())
        self.assertTrue((self.site / "index-test" / "index.html").is_file())
        trial = (self.site / "bio-test" / "index.html").read_text()
        self.assertIn("Trial: Bio &amp; dates <p>Hello</p>", trial)
        self.assertLess(trial.index('>home</a>'), trial.index('>bio</a>'))
        self.assertIn('href="../bio/" aria-current="page"', trial)
        self.assertNotIn('href="bio-test', trial)
        self.assertNotIn("aria-current", (self.site / "404.html").read_text())
        bio = (self.site / "bio" / "index.html").read_text()
        self.assertIn('href="../"', bio)
        self.assertIn('href="./" aria-current="page"', bio)
        self.assertIn('src="../assets/field.js', bio)

    def test_press_archive_and_hero_use_the_same_sorted_photos(self):
        (self.pages / "press.md").write_text("[photos]")
        for name in ("b.webp", "a.webp", "skip.txt"):
            (self.photos / name).write_bytes(b"example")
        build.main()
        self.assertIn('src="media/photos/a.webp"', (self.site / "index.html").read_text())
        press = (self.site / "press" / "index.html").read_text()
        self.assertLess(press.index("a.webp"), press.index("b.webp"))
        self.assertIn('src="../media/photos/a.webp"', press)
        with ZipFile(self.site / "media" / build.CONFIG["PHOTO_ZIP"]) as archive:
            self.assertEqual(archive.namelist(), ["a.webp", "b.webp"])

    def test_failed_build_keeps_the_previous_preview(self):
        build.main()
        before = (self.site / "index.html").read_bytes()
        (self.pages / "home.md").write_text("Changed")
        with patch.object(build, "copy_assets", side_effect=OSError("disk full")):
            with self.assertRaises(OSError):
                build.main()
        self.assertEqual(before, (self.site / "index.html").read_bytes())

    def test_media_shortcodes(self):
        video = "[youtube https://youtu.be/abc?si=x&t=1h4m12s | A & B]"
        release = "[release https://artist.bandcamp.com/track/song | /media/covers/song.jpg | song]"
        html = md_to_html("\n\n".join([video, release, release, "## older", release]), [], "", "")
        self.assertIn("youtube-nocookie.com/embed/abc?start=3852", html)
        self.assertIn('title="A &amp; B"', html)
        self.assertEqual(html.count('class="release-grid"'), 2)
        self.assertEqual(html.count('src="media/covers/song.jpg"'), 3)

    def test_motion_changes_refresh_all_scripts(self):
        version = build.asset_version()
        with (build.ROOT / "assets/motion.js").open("a") as script:
            script.write("\n// changed timing")
        self.assertNotEqual(version, build.asset_version())
        build.main()
        home = (self.site / "index.html").read_text()
        for script in ("field.js", "dissolve.js", "motion.js"):
            self.assertIn(f"assets/{script}?v={build.asset_version()}", home)
