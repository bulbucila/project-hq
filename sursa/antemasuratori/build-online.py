"""Varianta online a aplicației de antemăsurători, din pagina locală (WinDoc-copie/antemasuratoare.html).

  python3 build-online.py [--test]

Scrie dist/index.html + scripturile de care are nevoie. Baza WinDoc (date-*.js) NU intră în dist:
stă în Firebase și o încarcă Dorin din aplicație. --test: SDK-ul Firebase din fișiere locale și emulatorul.
"""
import json, pathlib, shutil, sys

AICI = pathlib.Path(__file__).parent
SURSA = AICI.parent / 'WinDoc-copie'
DIST = AICI / ('dist-test' if '--test' in sys.argv else 'dist')
SDK = '12.16.0'   # aceeași versiune ca Proiecte HH
TEST = '--test' in sys.argv

html = (SURSA / 'antemasuratoare.html').read_text(encoding='utf-8')

def rep(vechi, nou):
    global html
    assert html.count(vechi) == 1, (html.count(vechi), vechi[:80])
    html = html.replace(vechi, nou)

cfg = json.loads((AICI / 'firebase-config.json').read_text(encoding='utf-8'))
if TEST:
    sdk = '\n'.join(f'<script src="fb/firebase-{m}-compat.js"></script>' for m in ('app', 'auth', 'firestore'))
    sdk += '\n<script>window.ANTEM_EMULATOR = true;</script>'
else:
    sdk = '\n'.join(f'<script src="https://www.gstatic.com/firebasejs/{SDK}/firebase-{m}-compat.js"></script>' for m in ('app', 'auth', 'firestore'))

# baza WinDoc vine din Firebase, după conectare
rep('<script src="date-articole.js"></script>\n',
    sdk + f'\n<script>window.FIREBASE_CONFIG_ANTEM = {json.dumps(cfg)};</script>\n<script src="online-antem.js"></script>\n')
rep("function loadScript(src) {\n",
    "function loadScript(src) {\n  if (window.ONLINE && window.ONLINE.are(src)) return window.ONLINE.loadScript(src);   // baza WinDoc: din Firebase\n")
rep("\npornire();\n})();", "\n(window.ONLINE ? window.ONLINE.gata : Promise.resolve()).then(pornire);   // online: după conectare\n})();")
# librăria: proiectele și listele din Firebase, nu un folder de pe disc
rep("async function libInit() {\n",
    "async function libInit() {\n"
    "  if (window.ONLINE) {   // online: librăria e în Firebase (proiectele la care ai acces din Proiecte HH)\n"
    "    libDir = window.ONLINE.radacina(); libStare = 'ok'; await libCiteste();\n"
    "    const cerut = window.ONLINE.proiectCerut(); if (cerut) { await setPrCur(cerut, true); $('#tabs button[data-tab=liste]').click(); }\n"
    "    return;\n  }\n")
# cine mai are deschisă aceeași listă (avertisment)
rep("  setDirty(dirty);\n  if (tab === 'lib') renderLib();\n}\nfunction numeAfisat() {",
    "  setDirty(dirty);\n  if (window.ONLINE) window.ONLINE.deschisa(libCurDir, libCur && libCur.fisier);\n  if (tab === 'lib') renderLib();\n}\nfunction numeAfisat() {")
rep('<meta name="viewport"', '<meta name="robots" content="noindex">\n<meta name="viewport"')

DIST.mkdir(exist_ok=True)
(DIST / 'index.html').write_text(html, encoding='utf-8')

# căutarea de articole (fereastra „Căutare articole ↗”): tot cu baza din Firebase
html = (SURSA / 'cautare-articole.html').read_text(encoding='utf-8')
rep('<script src="date-articole.js"></script>\n',
    sdk + f'\n<script>window.FIREBASE_CONFIG_ANTEM = {json.dumps(cfg)};</script>\n<script src="online-antem.js"></script>\n')
rep("  const META = window.WINDOC_META;", "  let META = window.WINDOC_META;")
rep("  async function incarca() {\n", "  async function incarca() {\n    if (window.ONLINE) { await window.ONLINE.gata; META = window.WINDOC_META; }   // online: baza vine din Firebase, după conectare\n")
rep("      retPromise = new Promise((resolve, reject) => {", "      retPromise = (window.ONLINE ? window.ONLINE.loadScript('date-retete.js') : new Promise((resolve, reject) => {")
rep("      }).then(async () => {", "      })).then(async () => {")
rep('<meta name="viewport"', '<meta name="robots" content="noindex">\n<meta name="viewport"')
(DIST / 'cautare-articole.html').write_text(html, encoding='utf-8')
for f in ('ai-cautare.js', 'import-360.js', 'sql-wasm-inline.js', 'exceljs.min.js', 'xlsx.full.min.js'):
    shutil.copy2(SURSA / f, DIST / f)
shutil.copy2(AICI / 'online-antem.js', DIST / 'online-antem.js')
assert not any((DIST / f).exists() for f in ('date-articole.js', 'date-retete.js', 'date-preturi.js')), 'baza WinDoc nu are ce căuta în pagina publică'
print(DIST / 'index.html', (DIST / 'index.html').stat().st_size)
