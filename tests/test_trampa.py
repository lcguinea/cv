"""La Trampa del Streaming: book pre-launch pages, funnel backend and publication gate.

Runs tests/support/trampa_scenarios.js (apps-script-trampa/Code.gs against in-memory Google services) and checks
the static pages: Spanish content, required copy, consent handling, privacy (no third-party scripts or analytics),
no unapproved editorial claims and the publication gate. Standard library only; the scenarios need Node.js.
Run: python3 -m unittest tests/test_trampa.py
"""

import json
import re
import shutil
import subprocess
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import trampa_content  # noqa: E402

BOOK = ROOT / "la-trampa-del-streaming"
LANDING = BOOK / "index.html"
PAGES = [ROOT / p for p in trampa_content.PAGES]
CODE = ROOT / "apps-script-trampa" / "Code.gs"
JS = ROOT / "js" / "trampa.js"
NODE = shutil.which("node")


def read(p):
    return Path(p).read_text(encoding="utf-8")


class BackendScenarios(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        if not NODE:
            raise AssertionError("node is required for tests/support/trampa_scenarios.js")
        run = subprocess.run([NODE, str(ROOT / "tests" / "support" / "trampa_scenarios.js")], capture_output=True, text=True, timeout=120)
        cls.results = json.loads(run.stdout)

    def test_every_scenario_passes(self):
        failed = {k: v for k, v in self.results.items() if v != "ok"}
        self.assertEqual(failed, {})

    def test_required_areas_are_covered(self):
        for name in ("double_opt_in_early_reader", "duplicate_submissions", "unsubscribe_and_erase", "validation",
                     "mail_modes_protect_real_people", "anonymous_events", "confirm_link_expires", "no_account_enumeration",
                     "formula_injection_is_neutralised", "mail_failure_is_reported", "report_and_export"):
            self.assertIn(name, self.results)


class Pages(unittest.TestCase):
    def test_pages_exist_and_are_spanish(self):
        for p in PAGES:
            self.assertTrue(p.is_file(), p)
            self.assertIn('<html lang="es">', read(p), p)

    def test_campaign_copy_and_ctas(self):
        html = read(LANDING)
        self.assertIn("Este libro no te va a hacer crecer más rápido.", html)
        self.assertIn("Pero puede evitar que crezcas hacia el lugar equivocado.", html)
        self.assertIn('data-cta="primary">Descargar la guía gratuita<', html)
        self.assertIn('data-cta="secondary">Quiero ser lector anticipado<', html)
        for section in ("Las 10 métricas que todo artista independiente debería medir", "Preguntas frecuentes",
                        "Luis Carlos Guinea Moctezuma", 'href="privacidad/"'):
            self.assertIn(section, html)

    def test_landing_sections_in_order(self):
        # Mission 009 narrative: hero, problem, contents, author, book, form, early readers, FAQ, privacy.
        html = read(LANDING)
        order = ['id="titulo"', 'id="problema"', 'id="contenido"', 'id="autor"', 'id="libro"', 'id="guia"', 'id="lectores"',
                 'id="faq"', 'id="priv"']
        positions = [html.index(x) for x in order]
        self.assertEqual(positions, sorted(positions))
        # Approved identity of the publication (Mission 008): subtitle, author, publisher, credentials as printed in the guide.
        self.assertIn("Una guía para entender si tu proyecto musical está creciendo más allá de las reproducciones.", html)
        self.assertIn("<strong>Luis Guinea</strong> · Una publicación de Moctezuma Music", html)
        self.assertIn("fundador de Moctezuma Music y especialista en negocio musical, con una maestría en Global Entertainment "
                      "and Music Business por Berklee College of Music.", html)
        self.assertIn("Gratis y sin suscripciones.", html)

    def test_guide_section_matches_second_edition(self):
        # The landing lists the guide's ten metrics in its four dimensions, numbered 01-10 (Mission 004, approved text).
        html = read(LANDING)
        dims = re.findall(r'<p class="dim-t">([^<]+)</p>', html)
        self.assertEqual(dims, ["Alcance", "Profundidad", "Relación", "Sostenibilidad"])  # same labels as the frozen guide, p.7
        metrics = re.findall(r'<li data-n="(\d\d)">([^<]+)</li>', html)
        self.assertEqual(metrics, [("01", "Oyentes"), ("02", "Escucha intencional"), ("03", "Profundidad de escucha"),
                                   ("04", "Origen de la escucha"), ("05", "Contactos directos"),
                                   ("06", "Respuesta de la comunidad"), ("07", "Personas que pagan"),
                                   ("08", "Resultado neto del proyecto"), ("09", "Peso de la fuente principal de ingresos"),
                                   ("10", "Tiempo de trabajo")])
        for asset in re.findall(r'(?:src|href|srcset)="\.\./((?:assets|fonts|css|js)/[^" ]+)', html):
            if asset.startswith(("css/trampa", "js/trampa")) or asset in trampa_content.SITE_ASSETS_USED:
                continue
            self.assertIn(asset, trampa_content.ASSETS, f"{asset} ships only with the gate")
        build_site = (ROOT / "tools" / "build_site.py").read_text(encoding="utf-8")
        for asset in trampa_content.SITE_ASSETS_USED:
            # Published by the site build regardless of the gate, so production never 404s on it.
            self.assertIn(f'"{asset}"', build_site, asset)
            self.assertTrue((ROOT / asset).is_file(), asset)
        for asset in trampa_content.ASSETS:
            self.assertTrue((ROOT / asset).is_file(), asset)

    def test_no_unapproved_editorial_claims(self):
        text = " ".join(read(p) for p in PAGES)
        # No price, publisher, release date, subtitle from the draft cover, testimonials or promised results.
        for banned in ("€", "Editorial ", "ISBN", "Por qué los números no construyen", "preventa", "testimonio",
                       "garantiza", "hazte viral", "Disponible el"):
            self.assertNotIn(banned, text, banned)
        self.assertIn("Todavía no hay fecha", read(LANDING))

    def test_consent_is_optional_unticked_and_separate(self):
        html = read(LANDING)
        box = re.search(r'<input id="f-early"[^>]*>', html).group(0)
        self.assertNotIn("checked", box)
        self.assertNotIn("required", box)
        guia = read(BOOK / "guia" / "index.html")
        self.assertNotIn("checked", re.search(r'<input id="e-consent"[^>]*>', guia).group(0))
        js = read(JS)
        self.assertNotRegex(js, r"early\.checked\s*=\s*true", "a CTA must never tick consent for the visitor")
        # The consent version the page sends is one the backend accepts.
        version = re.search(r"CONSENT_VERSION = '([^']+)'", js).group(1)
        self.assertIn(f"'{version}'", read(CODE))

    def test_form_accessibility_basics(self):
        html = read(LANDING)
        for field in ("f-email", "f-name", "f-early"):
            self.assertRegex(html, rf'<label for="{field}"')
        self.assertIn('role="status"', html)
        self.assertIn('class="skip-link"', html)
        # Every image on every book page carries a non-empty text alternative (the vinyl SVG of the rejected identity is gone).
        for p in PAGES:
            for img in re.findall(r"<img\b[^>]*>", read(p)):
                self.assertRegex(img, r'alt="[^"]+"', f"{p.name}: {img}")

    def test_privacy_no_third_parties_no_storage(self):
        for p in PAGES:
            html = read(p)
            for src in re.findall(r'(?:src|href)="([^"]+)"', html):
                if src.startswith(("http://", "https://", "//")):
                    self.assertRegex(src, r"^https://(luisguinea\.com|www\.aepd\.es|zernio\.com)/", f"{p.name}: external resource {src}")
            self.assertNotRegex(html, r"gtag|googletagmanager|plausible|facebook\.net|fbq\(|hotjar|clarity")
        js = read(JS)
        self.assertNotRegex(js, r"(?:localStorage|sessionStorage)\s*[.\[]|document\.cookie")
        self.assertIn("credentials: 'omit'", js)
        self.assertIn("history.replaceState", js, "tokens are removed from the address bar")
        for p in ("guia", "baja"):
            html = read(BOOK / p / "index.html")
            self.assertIn('content="noindex"', html)
            self.assertIn('name="referrer" content="no-referrer"', html)

    def test_title_reads_as_the_publication_title(self):
        # Mission 009: the hero is the publication; the book has its own section (E) with its name as heading.
        html = read(LANDING)
        h1 = re.search(r'<h1 id="titulo"[^>]*>(.*?)</h1>', html).group(1)
        self.assertEqual(re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", h1)).strip(), "Las 10 métricas que todo artista independiente debería medir")
        self.assertIn('<h2 id="libro-t">La Trampa del Streaming</h2>', html)

    def test_download_page_offers_the_four_documents(self):
        guia = read(BOOK / "guia" / "index.html")
        code = read(CODE)
        keys = re.search(r"var FILE_KEYS = \[([^\]]+)\]", code).group(1)
        backend = re.findall(r"'([a-z0-9]+)'", keys)
        self.assertEqual(backend, ["a4", "movil", "imprimir", "rellenable"])
        self.assertEqual(re.findall(r'<li data-file="([a-z0-9]+)" hidden>', guia), backend)
        self.assertEqual(re.findall(r'data-download="([a-z0-9]+)"', guia), backend)
        for text in ("Edición digital A4", "Edición para móvil", "Para imprimir", "Rellenable", "access_expired",
                     "Quiero ser lector anticipado", "La Trampa del Streaming"):
            self.assertIn(text, guia)

    def test_pages_carry_a_strict_content_security_policy(self):
        """Defence in depth on GitHub Pages (no response headers): same-origin assets only, API calls only to Apps Script."""
        for page in PAGES:
            html = read(page)
            m = re.search(r'<meta http-equiv="Content-Security-Policy" content="([^"]+)">', html)
            self.assertIsNotNone(m, page)
            csp = m.group(1)
            for d in ("default-src 'none'", "script-src 'self'", "style-src 'self'", "base-uri 'none'", "form-action 'none'"):
                self.assertIn(d, csp, page)
            self.assertNotIn("unsafe", csp, page)
            self.assertNotRegex(html, r"<script(?![^>]*\ssrc=)", str(page) + ": inline script")
            self.assertNotIn(' style="', html, str(page) + ": inline style")
            self.assertNotRegex(html, r"\son[a-z]+=", str(page) + ": inline event handler")

    def test_no_file_locations_in_public_code(self):
        # Drive ids live only in Script Properties: no page, script or backend file carries a Drive file link or id.
        for p in PAGES + [JS, CODE]:
            text = read(p)
            self.assertNotRegex(text, r"drive\.google\.com/(file|open|uc\?[^']*id=[A-Za-z0-9_-]{20})", p.name)
            self.assertNotRegex(text, r"docs\.google\.com/", p.name)
        for p in ROOT.rglob("*.pdf"):
            self.assertNotIn("trampa", str(p).lower(), "no edition PDF may be committed to the public repository")
            self.assertNotIn("metricas", str(p).lower())

    def test_official_logo_unchanged(self):
        import hashlib
        digest = hashlib.sha256((ROOT / "assets/images/moctezuma-music-logo-negativo.png").read_bytes()).hexdigest()
        self.assertEqual(digest, "0bdecf559211717ed1e0d46426c0509167f2f9373f5005d5daa517e9c9452481")
        for lic in ("fonts/OFL-Newsreader.txt", "fonts/OFL-Montserrat.txt"):
            self.assertIn("SIL OPEN FONT LICENSE", read(ROOT / lic).upper())

    def test_no_unreleased_editorial_material_in_public_repo(self):
        # The guide PDF would bypass the email gate; sources and cover proposals stay in the author's private Drive.
        for p in (ROOT / "docs" / "la-trampa-del-streaming").rglob("*"):
            self.assertNotIn(p.suffix.lower(), {".pdf", ".png", ".jpg", ".docx"}, p)
        self.assertFalse((ROOT / "docs" / "la-trampa-del-streaming" / "guia-10-metricas").exists())

    def test_events_carry_no_identifiers(self):
        js = read(JS)
        call = re.search(r"body: JSON\.stringify\(\{ op: 'event'[^}]*\}\)", js).group(0)
        self.assertEqual(call, "body: JSON.stringify({ op: 'event', name: name, utm: utm })")


class Backend(unittest.TestCase):
    def test_no_secrets_in_code(self):
        code = read(CODE)
        self.assertNotRegex(code, r"HMAC_SECRET\s*[:=]\s*'[^']")
        self.assertNotRegex(code, r"https://script\.google\.com/macros/s/")
        self.assertNotRegex(code, r"[A-Za-z0-9._%+-]+@(?!example\.)[A-Za-z0-9-]+\.[a-z]{2,}")

    def test_safe_mail_default_and_minimal_scopes(self):
        self.assertIn("MAIL_MODE: 'allowlist'", read(CODE))
        # Registration is closed to everyone but the test addresses unless REGISTRATION=open is set on purpose.
        self.assertIn("REGISTRATION: 'pilot'", read(CODE))
        manifest = json.loads(read(ROOT / "apps-script-trampa" / "appsscript.json"))
        # Mail leaves through an HTTPS mail API (external_request); no Gmail, Drive or MailApp permission is requested.
        self.assertEqual(sorted(manifest["oauthScopes"]), sorted([
            "https://www.googleapis.com/auth/script.external_request",
            "https://www.googleapis.com/auth/spreadsheets",
            "https://www.googleapis.com/auth/script.scriptapp"]))

    def test_separate_project_from_agenda_and_billing(self):
        self.assertNotIn("trampa", read(ROOT / "apps-script" / "Code.gs").lower())


class PublicationGate(unittest.TestCase):
    def test_gate_controls_the_artifact(self):
        import build_site
        files = set(build_site.allowlist())
        for rel in trampa_content.PAGES + trampa_content.ASSETS:
            self.assertEqual(rel in files, trampa_content.PUBLISHED, rel)

    def test_published_only_when_ready(self):
        if not trampa_content.PUBLISHED:
            self.skipTest("not published: activation checklist pending")
        for p in PAGES:
            html = read(p)
            if 'name="trampa-api"' in html:
                self.assertRegex(html, r'<meta name="trampa-api" content="https://script\.google\.com/macros/s/[^"]+/exec">')
        self.assertNotIn("data-draft", read(BOOK / "privacidad" / "index.html"))

    def test_unresolved_image_rights_block_publication(self):
        # Approval of the design is not approval of image rights: a published build needs every rights item cleared.
        self.assertIsInstance(trampa_content.RIGHTS_PENDING, tuple)
        if trampa_content.PUBLISHED:
            self.assertEqual(trampa_content.RIGHTS_PENDING, (), "image rights pending: public distribution is blocked")
        # Every cleared item must be traceable to a recorded decision; nothing may disappear silently.
        cleared = {item for item, *_ in trampa_content.RIGHTS_CLEARANCE}
        self.assertEqual(cleared | {p.split(":")[0] for p in trampa_content.RIGHTS_PENDING}, {"R1", "R2"})
        for item, decision, date, basis in trampa_content.RIGHTS_CLEARANCE:
            self.assertRegex(decision, r"^D\d+$", item)
            self.assertRegex(date, r"^\d{4}-\d{2}-\d{2}$", item)
            self.assertTrue(basis.strip(), item)


if __name__ == "__main__":
    unittest.main()
