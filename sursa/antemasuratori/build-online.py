"""Varianta online a aplicației de antemăsurători, din pagina locală (WinDoc-copie/antemasuratoare.html).

  python3 build-online.py [--test]

Scrie dist/index.html + scripturile de care are nevoie. Baza WinDoc (date-*.js) NU intră în dist:
stă în Firebase și o încarcă Dorin din aplicație. --test: SDK-ul Firebase din fișiere locale și emulatorul.
"""
import hashlib, json, pathlib, shutil, sys

AICI = pathlib.Path(__file__).parent
sys.path.insert(0, str(next(p for p in (AICI / 'comun', AICI.parent / 'comun') if p.exists())))
import comun   # fonturile, temele, meniul și butonul principal, aceleași ca în Proiecte HH
SURSA = AICI.parent / 'WinDoc-copie'
DIST = AICI / ('dist-test' if '--test' in sys.argv else 'dist')
SDK = '12.16.0'   # aceeași versiune ca Proiecte HH
TEST = '--test' in sys.argv

VER = hashlib.sha1((AICI / 'online-antem.js').read_bytes()).hexdigest()[:8]   # pagina nouă nu pornește cu scriptul vechi din memoria browserului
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
    sdk + f'\n<script>window.FIREBASE_CONFIG_ANTEM = {json.dumps(cfg)};</script>\n<script src="online-antem.js?v={VER}"></script>\n')
rep("function loadScript(src) {\n",
    "function loadScript(src) {\n  if (window.ONLINE && window.ONLINE.are(src)) return window.ONLINE.loadScript(src);   // baza WinDoc: din Firebase\n")
rep("\npornire();\n})();", "\n(window.ONLINE ? window.ONLINE.gata : Promise.resolve()).then(pornire);   // online: după conectare\n})();")
# librăria: proiectele și listele din Firebase, nu un folder de pe disc
rep("async function libInit() {\n",
    "async function libInit() {\n"
    "  if (window.ONLINE) {   // online: librăria e în Firebase (proiectele la care ai acces din Proiecte HH)\n"
    "    libDir = window.ONLINE.radacina(); libStare = 'ok'; await libCiteste();\n"
    "    const cerut = window.ONLINE.proiectCerut(); if (cerut) { feCerut = true; await setPrCur(cerut, true); dvSel = 'ph'; $('#tabs button[data-tab=ph]').click(); }\n"
    "    return;\n  }\n")
# cine mai are deschisă aceeași listă (avertisment)
rep("  setDirty(dirty);\n  if (tab === 'lib') renderLib();\n}\nfunction numeAfisat() {",
    "  setDirty(dirty);\n  if (window.ONLINE) window.ONLINE.deschisa(libCurDir, libCur && libCur.fisier);\n  if (tab === 'lib') renderLib();\n}\nfunction numeAfisat() {")
# „Salvează”: lista nouă intră direct în proiectul curent; „Salvează ca…”: alegi proiectul și numele (nu pe disc)
rep("async function salveaza(ca) {\n  const json = JSON.stringify(P, null, 1);\n",
    "async function salveaza(ca) {\n  const json = JSON.stringify(P, null, 1);\n"
    "  if (window.ONLINE && libDir && (ca || !fileHandle)) return salveazaOnline(ca);   // online: totul în librăria din Firebase\n")
rep("async function libSalveazaCurenta() {\n",
    "async function salveazaOnline(ca) {\n"
    "  const pr = gasestePr((libCur && libCur.proiect) || prCur);\n"
    "  if (ca || !pr) return libSalveazaCurenta();\n"
    "  const fis = await numeLiber(pr.dir, numeImplicit().replace(/\\.json$/i, ''), '.json');\n"
    "  fileHandle = await scrieFisier(pr.dir, fis, JSON.stringify(P, null, 1));\n"
    "  fileName = fis; fileMtime = (await fileHandle.getFile()).lastModified; setDirty(false); store.del('antem-autosave');\n"
    "  libDesc.add(pr.nume); store.set('lib-deschise', [...libDesc]);\n"
    "  await libCiteste(); await actualizeazaLocLib(); toast('Salvat în ' + pr.nume + ' › ' + fis.replace(/\\.json$/i, ''));\n"
    "}\n"
    "async function libSalveazaCurenta() {\n")
rep("const opt = libProiecte.map((p) => `<option${libCur && libCur.proiect === p.nume ? ' selected' : ''}>",
    "const opt = libProiecte.map((p) => `<option${(libCur ? libCur.proiect : prCur) === p.nume ? ' selected' : ''}>")
# „Importă listă…” (în locul „Import Excel”): dintr-un alt proiect, dintr-un .json sau dintr-un Excel de pe calculator
DIN_ALT = (AICI / 'din-alt-proiect.js').read_text(encoding='utf-8')
rep("async function libDuplica(prNume, fisier) {\n", DIN_ALT + "async function libDuplica(prNume, fisier) {\n")
rep('<button class="sm" data-l="import" title="Importă o antemăsurătoare din Excel (.xlsm) în acest proiect">Import Excel</button>',
    '<button class="sm" data-l="din-alt" title="Copiază în acest proiect o listă dintr-un alt proiect sau dintr-un fișier de pe calculator (.json, Excel)">Importă listă…</button>')
rep("    else if (a === 'import') await libImportExcel(pr);\n", "    else if (a === 'import') await libImportExcel(pr);\n    else if (a === 'din-alt') await libDinAltProiect(pr);\n")
# „Importă articole…” în lista deschisă: unul sau mai multe articole (cu materialele lor) dintr-o altă listă
ART = (AICI / 'articole-din-alta.js').read_text(encoding='utf-8')
rep("async function libDuplica(prNume, fisier) {\n", ART + "async function libDuplica(prNume, fisier) {\n")
rep('    <button id="bImportL" ',
    '    <button id="bImportArt" title="Copiază în lista deschisă unul sau mai multe articole dintr-o altă antemăsurătoare (din orice proiect la care ai acces sau dintr-un .json)">Importă articole…</button>\n    <button id="bImportL" ')
rep("$('#bImportL').addEventListener('click', ",
    "$('#bImportArt').addEventListener('click', () => artDinAltaLista().catch((e) => { console.error(e); alertModal('Importul nu a reușit', '<p>' + esc(e.message) + '</p>'); }));\n$('#bImportL').addEventListener('click', ")
rep('<button data-a="articol-nou" class="primary">+ Articol</button><button data-a="import">Import Excel</button></div></div>`;',
    '<button data-a="articol-nou" class="primary">+ Articol</button><button data-a="art-imp">Articole din altă listă…</button><button data-a="import">Import Excel</button></div></div>`;')
rep("  if (a === 'import') { $('#fImport').click(); return; }\n",
    "  if (a === 'import') { $('#fImport').click(); return; }\n  if (a === 'art-imp') { artDinAltaLista().catch((e) => { console.error(e); alertModal('Importul nu a reușit', '<p>' + esc(e.message) + '</p>'); }); return; }\n")
rep('<meta name="viewport"', '<meta name="robots" content="noindex">\n<meta name="viewport"')

# tema închisă: suprafețele proprii antemăsurătorilor, peste culorile comune
TEMA = (AICI / 'tema-carbon.css').read_text(encoding='utf-8').replace('__STICLA_ESTOMPAT__', comun.imagine('fundal-sticla-estompat')).replace('__LICHID_ESTOMPAT__', comun.imagine('fundal-lichid-estompat'))
rep('</head>', '<style>\n' + TEMA + '</style>\n</head>')

# animația de încărcare: prima din pagină, ca să se vadă cât timp se descarcă restul
INC = (AICI / 'incarcare.html').read_text(encoding='utf-8')
def cu_incarcare(text):
    return INC + f"<script>window.incPagina = incarcare({json.dumps(text, ensure_ascii=False)}, {{ plin: true, acum: true }});</script>\n"
CERUT = (AICI / 'proiect-cerut.html').read_text(encoding='utf-8')   # ce proiect a cerut Proiecte HH
rep('<body data-mod="home" class="hq-nav">\n', '<body data-mod="home" class="hq-nav">\n' + CERUT + cu_incarcare('Deschid antemăsurătorile…'))

DIST.mkdir(exist_ok=True)
html = comun.pune(html)
(DIST / 'index.html').write_text(html, encoding='utf-8')

# căutarea de articole (fereastra „Căutare articole ↗”): tot cu baza din Firebase
html = (SURSA / 'cautare-articole.html').read_text(encoding='utf-8')
rep('<script src="date-articole.js"></script>\n',
    sdk + f'\n<script>window.FIREBASE_CONFIG_ANTEM = {json.dumps(cfg)};</script>\n<script src="online-antem.js?v={VER}"></script>\n')
rep("  const META = window.WINDOC_META;", "  let META = window.WINDOC_META;")
rep("  async function incarca() {\n", "  async function incarca() {\n    if (window.ONLINE) { await window.ONLINE.gata; META = window.WINDOC_META; if (window.incPagina) { window.incPagina(); window.incPagina = null; } }   // online: baza vine din Firebase, după conectare\n")
rep('<body>\n', '<body>\n' + cu_incarcare('Deschid căutarea de articole…'))
rep("      retPromise = new Promise((resolve, reject) => {", "      retPromise = (window.ONLINE ? window.ONLINE.loadScript('date-retete.js') : new Promise((resolve, reject) => {")
rep("      }).then(async () => {", "      })).then(async () => {")
rep('<meta name="viewport"', '<meta name="robots" content="noindex">\n<meta name="viewport"')
rep('</head>', '<style>\n' + TEMA + '</style>\n</head>')
html = comun.pune(html)
(DIST / 'cautare-articole.html').write_text(html, encoding='utf-8')
for f in ('ai-cautare.js', 'import-360.js', 'sql-wasm-inline.js', 'exceljs.min.js', 'xlsx.full.min.js', 'jspdf.umd.min.js', 'pdf-fonturi.js', 'html-to-image.js'):
    shutil.copy2(SURSA / f, DIST / f)
shutil.copy2(AICI / 'online-antem.js', DIST / 'online-antem.js')
assert not any((DIST / f).exists() for f in ('date-articole.js', 'date-retete.js', 'date-preturi.js')), 'baza WinDoc nu are ce căuta în pagina publică'
print(DIST / 'index.html', (DIST / 'index.html').stat().st_size)
