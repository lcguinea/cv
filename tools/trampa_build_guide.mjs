// Builds the guide PDF from its editable source (A4, Playwright Chromium). Run from a folder where playwright is installed:
//   node tools/trampa_build_guide.mjs <abs path>/guia-fuente-editable.html <out.pdf> [<png prefix>]
// The source and the PDF live in the author's private Drive (not in this public repository): fonts/ sits next to the HTML.
// Prints pages whose content overflows the A4 box (must be []).
import { chromium } from 'playwright';
const [src, out, png] = process.argv.slice(2);
const b = await chromium.launch(); const p = await b.newPage();
await p.goto('file://' + src, { waitUntil: 'networkidle' }); await p.evaluate(() => document.fonts.ready);
// Overflow check: no page content may spill past the A4 box.
const over = await p.evaluate(() => [...document.querySelectorAll('.page:not(.cover)')].map((pg, i) => [i + 1, pg.scrollHeight - pg.clientHeight]).filter(x => x[1] > 1));
console.log('overflow', JSON.stringify(over));
await p.pdf({ path: out, format: 'A4', printBackground: true, preferCSSPageSize: true });
if (png) { await p.setViewportSize({ width: 794, height: 1123 }); for (let i = 0; i < 6; i++) { await p.evaluate(i => window.scrollTo(0, i * 1123), i); await p.screenshot({ path: `${png}-${i + 1}.png` }); } }
await b.close();
