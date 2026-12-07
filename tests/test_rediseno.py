"""Rediseño 2026-12 (approved by Luis on 7-12-2026): the new skin, Home and Sobre mí on the real shell.

Static checks only; the shared shell (soft-nav, player, i18n, booking, payments) keeps its own tests.
"""
import re
import subprocess
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SHELL = ("index.html", "sobre-mi.html", "cv.html", "music/index.html", "agenda/index.html", "formacion/index.html",
         "formacion/piano/index.html", "formacion/composicion/index.html", "formacion/produccion-musical/index.html")
MEDIUM = "https://medium.com/@soyluisguinea/"


def read(rel):
    return (ROOT / rel).read_text(encoding="utf-8")


def main(rel):
    html = read(rel)
    return html[html.index("<main"):html.index("</main>")]


class RedesignTest(unittest.TestCase):
    def test_every_shell_page_runs_the_redesign_script_last(self):
        for rel in SHELL:
            with self.subTest(page=rel):
                scripts = re.findall(r'<script src="([^"]+)"', read(rel).split("</head>", 1)[1])
                self.assertTrue(scripts[-1].endswith("js/rediseno.js"), scripts)

    def test_home_keeps_the_anchors_the_header_links_to(self):
        html = main("index.html")
        self.assertEqual(re.findall(r'<section id="([a-z]+)"', html),
                         ["hago", "musica", "trayectoria", "investigacion", "sobre", "agenda"])
        for anchor in ("background", "experience", "education", "writing", "contact"):
            self.assertIn(f'id="{anchor}"', html)
        self.assertEqual(len(re.findall(r"<h1\b", read("index.html"))), 1)

    def test_home_links_reach_real_pages_only(self):
        for rel in ("index.html", "sobre-mi.html"):
            html = main(rel)
            with self.subTest(page=rel):
                self.assertNotRegex(html, r'href="[^"]*(?:maqueta|historia\.html|musica\.html|clases[\w-]*\.html|agenda\.html|alumnos\.html)')
                self.assertNotIn("interactive-cv/", html)
                self.assertNotIn("fotos/", html)
                for src in re.findall(r'src="([^"]+)"', html):
                    if not src.startswith(("http", "data:")):
                        self.assertTrue((ROOT / src.split("?")[0]).is_file(), src)

    def test_studies_link_to_medium_in_the_page_language(self):
        links = re.findall(r'<a href="([^"]+)" data-href-en="([^"]+)" data-href-es="([^"]+)" target="_blank" rel="noopener">', main("index.html"))
        self.assertEqual(len(links), 4)
        for href, en, es in links:
            self.assertEqual(href, en)  # English is the no-JavaScript fallback, as on the rest of the site
            self.assertTrue(en.startswith(MEDIUM) and es.startswith(MEDIUM))

    def test_no_mockup_leftovers(self):
        for rel in SHELL + ("js/rediseno.js", "css/styles.css"):
            text = read(rel)
            with self.subTest(file=rel):
                for leftover in ("aviso-maqueta", "PROPUESTA", "envío bloqueado", "fonts.googleapis", "noindex"):
                    self.assertNotIn(leftover, text)

    def test_light_theme_only(self):
        self.assertIn(".tool-group[data-i18n-label=\"ui.theme\"]{display:none!important}", read("css/styles.css"))
        self.assertNotIn("root.dataset.theme='dark'", read("js/theme-init.js"))

    def test_english_text_of_the_new_copy(self):
        js = read("js/rediseno.js")
        self.assertIn("I followed the numbers", js)
        self.assertIn("Seven Days to Turn a Viral Moment into a Career", js)
        self.assertNotIn("in Spanish", js)

    def test_script_parses(self):
        subprocess.run(["node", "-e", "new Function(require('fs').readFileSync('js/rediseno.js','utf8'))"], cwd=ROOT, check=True)


if __name__ == "__main__":
    unittest.main()
