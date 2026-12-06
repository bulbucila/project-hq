
/* =====================================================================
   ONLINE — Firebase (Firestore + autentificare), doar în varianta online
   hq/privat    toate datele; le citește și le scrie doar proprietarul
   hq/public    copia pentru cine are linkul: fără telefoane și fără verificări
   backup/<zi>  versiunea de dinaintea primei modificări din fiecare zi
   ===================================================================== */
const nor = { auth: null, db: null, user: null, gata: false, gol: false, eroare: null, rev: 0, pending: false, scrie: false, err: null, ultim: null, modificat: '', ziBackup: null, unsub: null, t: null };

function publicDin(d) {                               // ce vede cine are linkul
  const p = JSON.parse(JSON.stringify(d));
  for (const x of p.proiecte) x.tel = '';
  p.registre = { intrari: (p.registre && p.registre.intrari) || [], verificari: [] };
  return p;
}
function arataEroare() {
  stare();
  if (S) return render();
  $('#main').innerHTML = `<div class="empty" style="padding:60px 20px"><p>${esc(nor.eroare || 'Nu mă pot conecta la baza de date.')}</p><button class="btn pri" data-act="reincearca">Încearcă din nou</button></div>`;
}
function pornesteOnline() {
  citesteUI();
  RO = true; document.body.classList.add('ro'); stare();
  if (typeof firebase === 'undefined') { nor.eroare = 'Nu am putut încărca Firebase. Verifică conexiunea la internet și reîncarcă pagina.'; return arataEroare(); }
  firebase.initializeApp(FIREBASE_CONFIG);
  nor.auth = firebase.auth(); nor.db = firebase.firestore();
  setTimeout(() => { if (!nor.gata && !nor.eroare) { nor.eroare = 'Baza de date nu răspunde. Verifică conexiunea la internet.'; arataEroare(); } }, 20000);
  nor.auth.onAuthStateChanged(u => { nor.user = u; aboneaza(); });
  window.addEventListener('online', () => { stare(); if (nor.pending) scrieCloud(); });
  window.addEventListener('offline', stare);
}
function aboneaza() {
  if (nor.unsub) { nor.unsub(); nor.unsub = null; }
  const editor = !!nor.user;
  RO = !editor; nor.gata = false; nor.gol = false; nor.rev = 0; nor.ultim = null; nor.err = null;
  if (ui.drawer) inchideDrawer(true);
  istoric.length = 0;
  const ref = nor.db.doc(editor ? 'hq/privat' : 'hq/public');
  let primul = true;
  nor.unsub = ref.onSnapshot(snap => {
    nor.gata = true; nor.eroare = null;
    if (snap.metadata.hasPendingWrites) return;                 // ecoul local al propriei salvări
    if (!snap.exists) {
      nor.gol = true;
      if (!S || primul) S = normalizeaza({ proiecte: [], sarcini: [] });
      primul = false; render(); stare(); return;
    }
    const d = snap.data();
    if (editor && d.rev && d.rev === nor.rev) { stare(); return; }   // e chiar salvarea mea
    if (editor && (nor.pending || nor.scrie)) return;                // am modificări pe drum; ele câștigă
    let nou;
    try { nou = normalizeaza(JSON.parse(d.json)); }
    catch (e) { nor.eroare = 'Datele online nu pot fi citite (' + e.message + ').'; return arataEroare(); }
    S = nou; nor.gol = false; nor.rev = d.rev || 0; nor.ultim = editor ? d.json : null; nor.modificat = d.modificat || '';
    meta.ultimaSalvare = d.salvat || d.modificat || null;
    if (!primul && editor) { istoric.length = 0; toast('Am încărcat modificările făcute pe alt dispozitiv.'); }
    primul = false;
    render(); stare();
  }, err => {
    console.error(err);
    if (editor && err.code === 'permission-denied') {
      toast('Contul ' + (nor.user.email || '') + ' nu are drept de editare. Ai rămas în modul vizualizare.', 'err');
      return nor.auth.signOut();
    }
    nor.eroare = err.code === 'permission-denied' ? 'Accesul la date nu e permis.' : 'Nu mă pot conecta la baza de date (' + (err.code || err.message) + ').';
    arataEroare();
  });
  if (S) render();
  stare();
}

/* salvare: după fiecare modificare (grupate la 0,7 s) */
function salveazaOnline() {
  if (RO || !nor.user) return;
  nor.pending = true; clearTimeout(nor.t); nor.t = setTimeout(scrieCloud, 700); stare();
}
async function scrieCloud() {
  clearTimeout(nor.t);
  if (nor.scrie || !nor.pending || !nor.user) return;
  nor.pending = false; nor.scrie = true; stare();
  try {
    const json = JSON.stringify(S), rev = Date.now(), zi = azi(), salvat = acum();
    if (json.length > 900000) toast('Datele se apropie de limita unui document online (1 MB). Spune-i lui Claude să le împartă.', 'err');
    const b = nor.db.batch();
    if (nor.ziBackup !== zi) {                                     // o copie pe zi a versiunii anterioare
      const bref = nor.db.doc('backup/' + zi);
      const ex = await bref.get().catch(() => null);
      if (ex && !ex.exists && nor.ultim) b.set(bref, { json: nor.ultim, modificat: nor.modificat || '', salvat });
      nor.ziBackup = zi;
    }
    b.set(nor.db.doc('hq/privat'), { json, rev, modificat: S.modificat || '', salvat, de: nor.user.email || '' });
    b.set(nor.db.doc('hq/public'), { json: JSON.stringify(publicDin(S)), rev, modificat: S.modificat || '', salvat });
    nor.rev = rev;
    await b.commit();
    nor.ultim = json; nor.modificat = S.modificat || ''; meta.ultimaSalvare = salvat; nor.err = null; nor.gol = false;
  } catch (e) {
    console.error(e);
    nor.err = e.code === 'permission-denied' ? 'contul nu are drept de scriere' : (e.message || String(e));
    nor.pending = true;
  }
  nor.scrie = false;
  if (nor.pending && !nor.err) return scrieCloud();
  stare(); if (nor.err) render();
}
function infoStareOnline() {
  if (nor.eroare) return { c: 'err', t: 'Fără conexiune', s: nor.eroare.slice(0, 60), a: 'reincearca' };
  if (!nor.gata) return { c: 'busy', t: 'Se conectează…', s: 'baza de date online', a: '' };
  if (RO) return { c: 'ro', t: 'Doar vizualizare', s: 'Intră în cont ca să editezi', a: 'cont', title: 'Autentificare pentru editare' };
  if (nor.err) return { c: 'err', t: 'Eroare la salvare', s: nor.err.slice(0, 60), a: 'salveazaAcum' };
  if (nor.scrie || nor.pending) return navigator.onLine ? { c: 'busy', t: 'Se salvează…', s: 'online', a: 'cont' } : { c: 'warn', t: 'Fără internet', s: 'salvez când revine conexiunea', a: 'cont' };
  return { c: 'ok', t: 'Salvat online' + (meta.ultimaSalvare ? ' · ' + ora(meta.ultimaSalvare) : ''), s: nor.user ? nor.user.email : '', a: 'cont', title: 'Contul tău · ieșire' };
}
function bannerOnline() {
  if (nor.eroare && S) return `<div class="banner err noprint"><span>${esc(nor.eroare)}</span><button class="btn" data-act="reincearca">Încearcă din nou</button></div>`;
  if (!RO && nor.err) return `<div class="banner err noprint"><span>Nu am putut salva online: ${esc(nor.err)}</span><button class="btn" data-act="salveazaAcum">Încearcă din nou</button></div>`;
  if (!RO && nor.gol) return `<div class="banner noprint"><span>Baza de date online e goală. Încarcă datele de pe PC: fișierul <b>Project HQ - date.json</b> din <b>C:\\Claude\\- Status proiecte</b>.</span><button class="btn pri" data-act="importJson">Alege fișierul…</button></div>`;
  if (RO && nor.gol) return `<div class="banner noprint"><span>Datele nu au fost încă publicate.</span></div>`;
  return '';
}

/* contul: autentificare / ieșire */
async function cont() {
  if (!ONLINE) return;
  if (nor.user) {
    const r = await intreaba('Contul tău', `<p>Ești conectat ca <b>${esc(nor.user.email || '')}</b> și poți edita. Datele se salvează online după fiecare modificare${meta.ultimaSalvare ? ` (ultima salvare la ${ora(meta.ultimaSalvare)})` : ''}.</p><p class="note">Pe un calculator care nu e al tău, ieși din cont după ce termini.</p>`, [['nu', 'Închide', 'pri'], ['iesi', 'Ieși din cont']]);
    if (r !== 'iesi') return;
    if (nor.pending || nor.scrie) { nor.pending = true; await scrieCloud(); }
    await nor.auth.signOut();
    return toast('Ai ieșit din cont. Acum doar vizualizezi.');
  }
  setTimeout(() => { const i = $('#lgE'); if (i) i.focus(); }, 40);
  const r = await intreaba('Autentificare', `<form class="f" onsubmit="return false"><label>Email</label><input class="in" id="lgE" type="email" name="email" autocomplete="username" data-enter="ok">
    <label>Parolă</label><input class="in" id="lgP" type="password" name="password" autocomplete="current-password" data-enter="ok"></form>
    <p class="note">Doar pentru editare. Fără cont, aplicația se poate vizualiza.</p>`, [['ok', 'Intră', 'pri'], ['nu', 'Renunță']]);
  if (r !== 'ok') return;
  const e = ($('#lgE') || {}).value || '', p = ($('#lgP') || {}).value || '';
  if (!e.trim() || !p) return toast('Completează emailul și parola.', 'err');
  try { await nor.auth.signInWithEmailAndPassword(e.trim(), p); toast('Te-ai conectat. Poți edita.'); }
  catch (err) { toast(err.code === 'auth/too-many-requests' ? 'Prea multe încercări. Mai încearcă peste câteva minute.' : err.code === 'auth/network-request-failed' ? 'Fără conexiune la internet.' : 'Email sau parolă greșită.', 'err'); }
}

/* copiile zilnice din cloud */
async function copiiCloud() {
  if (!ONLINE || !nor.user) return;
  let lista = [];
  try { const q = await nor.db.collection('backup').get(); lista = q.docs.map(d => ({ id: d.id, d })).sort((a, b) => a.id < b.id ? 1 : -1).slice(0, 30); }
  catch (e) { return toast('Nu am putut citi copiile: ' + (e.code || e.message), 'err'); }
  copiiCtx = lista;
  mesaj('Copii zilnice online', lista.length ? `<p class="mut">La prima modificare din fiecare zi păstrez versiunea de dinainte. Descarcă una și încarc-o cu „Încarcă dintr-o copie…” dacă vrei să revii la ea.</p>
    <div class="bkl">${lista.map((x, i) => `<div class="bkr"><span>${fmtL(x.id)}</span><button class="btn sm" data-act="copieDescarca" data-i="${i}">Descarcă</button></div>`).join('')}</div>`
    : '<p>Nu există încă nicio copie. Prima se face la prima modificare de mâine.</p>', [['ok', 'Închide', 'pri']]);
}
let copiiCtx = [];
function copieDescarca(el) {
  const x = copiiCtx[+el.dataset.i]; if (!x) return;
  descarca(new Blob([x.d.data().json], { type: 'application/json' }), 'Proiecte HH - copie online ' + x.id + '.json');
}
