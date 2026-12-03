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
        self.assertIn('data-cta="primary">Descarga la guía gratuita<', html)
        self.assertIn('data-cta="secondary">Quiero ser lector anticipado<', html)
        for section in ("Las 10 métricas que todo artista independiente debería medir", "Preguntas frecuentes",
                        "Luis Carlos Guinea Moctezuma", 'href="privacidad/"'):
            self.assertIn(section, html)

    def test_guide_section_matches_second_edition(self):
        # The landing lists the guide's ten metrics in its four dimensions, numbered 01-10 (Mission 004, approved text).
        html = read(LANDING)
        dims = re.findall(r'<p class="dim-t">([^<]+)</p>', html)
        self.assertEqual(dims, ["Alcance", "Profundidad", "Relación directa", "Sostenibilidad"])
        metrics = re.findall(r'<li data-n="(\d\d)">([^<]+)</li>', html)
        self.assertEqual(metrics, [("01", "Oyentes"), ("02", "Escucha intencional"), ("03", "Profundidad de escucha"),
                                   ("04", "Origen de la escucha"), ("05", "Contactos directos"),
                                   ("06", "Respuesta de la comunidad"), ("07", "Personas que pagan"),
                                   ("08", "Resultado neto del proyecto"), ("09", "Peso de la fuente principal de ingresos"),
                                   ("10", "Tiempo de trabajo")])
        for img in ("trampa-guia-portada.webp", "trampa-guia-metricas.webp", "trampa-guia-radiografia.webp"):
            self.assertIn("../assets/images/" + img, html)
            self.assertIn("assets/images/" + img, trampa_content.ASSETS, "preview images ship only with the gate")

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
        self.assertRegex(html, r'<svg[^>]*role="img"[^>]*aria-labelledby=')

    def test_privacy_no_third_parties_no_storage(self):
        for p in PAGES:
            html = read(p)
            for src in re.findall(r'(?:src|href)="([^"]+)"', html):
                if src.startswith(("http://", "https://", "//")):
                    self.assertRegex(src, r"^https://(luisguinea\.com|www\.aepd\.es)/", f"{p.name}: external resource {src}")
            self.assertNotRegex(html, r"gtag|googletagmanager|plausible|facebook\.net|fbq\(|hotjar|clarity")
        js = read(JS)
        self.assertNotRegex(js, r"(?:localStorage|sessionStorage)\s*[.\[]|document\.cookie")
        self.assertIn("credentials: 'omit'", js)
        self.assertIn("history.replaceState", js, "tokens are removed from the address bar")
        for p in ("guia", "baja"):
            html = read(BOOK / p / "index.html")
            self.assertIn('content="noindex"', html)
            self.assertIn('name="referrer" content="no-referrer"', html)

    def test_title_reads_as_the_book_name(self):
        # Copy-paste, search engines and assistive tech read the text, not the CSS: the stacked spans need spaces.
        h1 = re.search(r'<h1 id="titulo"[^>]*>(.*?)</h1>', read(LANDING)).group(1)
        self.assertEqual(re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", h1)).strip(), "La Trampa del Streaming")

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
        manifest = json.loads(read(ROOT / "apps-script-trampa" / "appsscript.json"))
        self.assertEqual(sorted(manifest["oauthScopes"]), sorted([
            "https://www.googleapis.com/auth/script.send_mail",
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


if __name__ == "__main__":
    unittest.main()
