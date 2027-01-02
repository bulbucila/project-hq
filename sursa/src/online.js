
/* =====================================================================
   ONLINE — Firebase (Firestore + autentificare), doar în varianta online
   hq/privat    toate datele; le citește și le scrie doar proprietarul
   hq/public    copia pentru cine are linkul: fără telefoane și fără verificări
   backup/<zi>  versiunea de dinaintea primei modificări din fiecare zi
   ===================================================================== */
const nor = { versiuneNoua: false, auth: null, db: null, user: null, gata: false, gol: false, eroare: null, rev: 0, pending: false, scrie: false, err: null, ultim: null, modificat: '', ziBackup: null, unsub: null, t: null, tr: null };

/* după conectare: animația stă peste pagină până vin primele date (la pornire e direct în pagină, din shell.html) */
function gataIncarcare() { if (nor.inc) { nor.inc(); nor.inc = null; } }
function arataEroare() {
  gataIncarcare(); stare();
  if (S) return render();
  $('#main').innerHTML = `<div class="empty" style="padding:60px 20px"><p>${esc(nor.eroare || 'Nu mă pot conecta la baza de date.')}</p><button class="btn pri" data-act="reincearca">Încearcă din nou</button></div>`;
}
/* versiune nouă: pagina își verifică singură versiunea (meta „versiune”, pusă de build.py) și se reîncarcă
   cât nu e în față și nu are nimic nesalvat; altfel arată un banner — așa nu rămân deschise pagini vechi */
const VERSIUNE = /*__VERSIUNE__*/'';
function reincarcaFaraCache() { location.replace(location.pathname + '?v=' + Date.now()); }
const poateReincarca = () => !nor.pending && !nor.scrie && !(ui.drawer && ui.drawer.dirty) && (!$('#modal') || $('#modal').hidden);
async function verificaVersiune() {
  if (!VERSIUNE || nor.versiuneNoua || !navigator.onLine) return;
  try {
    const r = await fetch(location.pathname + '?v=' + Date.now(), { cache: 'no-store', headers: { Range: 'bytes=0-2047' } });
    const m = /<meta name="versiune" content="([^"]+)"/.exec(await r.text());
    if (!m || m[1] === VERSIUNE) return;
    nor.versiuneNoua = true;
    if (document.hidden && poateReincarca()) return reincarcaFaraCache();
    render();
  } catch (e) { /* fără rețea: încerc data viitoare */ }
}
function pornesteVerificareVersiune() {
  setTimeout(verificaVersiune, 20000); setInterval(verificaVersiune, 10 * 60000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return verificaVersiune();
    if (nor.versiuneNoua && poateReincarca()) reincarcaFaraCache();
  });
}
function memSesiune(k, v) {                         // sessionStorage, fără erori; dacă lipsește, răspunde „da” (nu reîncarc la nesfârșit)
  try { if (v === undefined) return sessionStorage.getItem(k); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) { return '1'; }
}
function pornesteOnline() {
  if (/[?&]v=\d/.test(location.search)) history.replaceState(null, '', location.pathname + location.hash);   // scot ?v= pus la reîncărcarea fără cache
  citesteUI(); pornesteVerificareVersiune();
  RO = true; document.body.classList.add('ro'); stare();
  if (typeof firebase === 'undefined') { nor.eroare = 'Nu am putut încărca Firebase. Verifică conexiunea la internet și reîncarcă pagina.'; return arataEroare(); }
  firebase.initializeApp(FIREBASE_CONFIG);
  nor.auth = firebase.auth(); nor.db = firebase.firestore();
  try { nor.db.enablePersistence({ synchronizeTabs: true }).catch(e => console.warn('fără copie locală', e.code || e)); } catch (e) { console.warn(e); }   // datele rămân și pe calculator: aplicația pornește și fără internet
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === '127.0.0.1' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(e => console.warn('sw', e));
  setTimeout(() => { if (!nor.gata && !nor.eroare) { nor.eroare = 'Baza de date nu răspunde. Verifică conexiunea la internet.'; arataEroare(); } }, 20000);
  nor.auth.onAuthStateChanged(u => { nor.user = u; aboneaza(); });
  window.addEventListener('online', () => { stare(); if (nor.pending) scrieCloud(); });
  window.addEventListener('offline', stare);
}
function aboneaza() {
  if (nor.unsub) { nor.unsub(); nor.unsub = null; }
  gataIncarcare(); opresteColab(); opresteValidari(); opresteMesaje();
  const colab = nor.user ? colaboratorDupaUid(nor.user.uid) : null;
  const editor = !!nor.user && !colab;
  RO = !editor; nor.gata = false; nor.gol = false; nor.rev = 0; nor.ultim = null; nor.err = null;
  MOD = editor ? 'editor' : colab ? 'colab' : 'anon';
  document.body.classList.toggle('anon', MOD === 'anon'); document.body.classList.toggle('colab', MOD === 'colab');
  if (ui.drawer) inchideDrawer(true);
  istoric.length = 0;
  if (MOD === 'anon') { S = normalizeaza({ proiecte: [], sarcini: [] }); nor.gata = true; aboneazaNoutati(); render(); stare(); return; }   // linkul e privat: fără cont nu se citește nimic
  if (S || MOD === 'colab') nor.inc = incarcare('Se încarcă proiectele…');
  if (MOD === 'colab') return aboneazaColab(colab);
  const ref = nor.db.doc('hq/privat');
  let primul = true, dinCache = false, secv = 0;
  nor.unsub = ref.onSnapshot(async snap => {
    const nr = ++secv;
    gataIncarcare(); nor.gata = true; nor.eroare = null;
    const cache = snap.metadata.fromCache, cacheAnt = dinCache; dinCache = cache;
    if (snap.metadata.hasPendingWrites) return;                 // ecoul local al propriei salvări
    if (!snap.exists) {
      nor.gol = true;
      if (!S || primul) S = normalizeaza({ proiecte: [], sarcini: [] });
      primul = false; render(); stare(); return;
    }
    const d = snap.data(); memSesiune('hq-reincarcat', null);
    if (editor && d.rev && d.rev === nor.rev) { stare(); return; }   // e chiar salvarea mea
    if (editor && (nor.pending || nor.scrie)) return;                // am modificări pe drum; ele câștigă
    if (d.z != null) { try { await textDoc(d); } catch (e) { nor.eroare = 'Datele online nu pot fi despachetate (' + e.message + ').'; return arataEroare(); } if (nr !== secv || nor.pending || nor.scrie) return; }
    let nou;
    try { nou = normalizeaza(JSON.parse(d.json)); }
    catch (e) { nor.eroare = 'Datele online nu pot fi citite (' + e.message + ').'; return arataEroare(); }
    S = nou; nor.gol = false; nor.rev = d.rev || 0; nor.ultim = editor ? d.json : null; nor.modificat = d.modificat || '';
    meta.ultimaSalvare = d.salvat || d.modificat || null;
    if (!primul && editor && !cacheAnt) { istoric.length = 0; toast('Am încărcat modificările făcute pe alt dispozitiv.'); }
    if (primul && editor) recupereazaNesalvate(d);
    primul = false;
    render(); stare();
    if (editor) setTimeout(finalizeazaProiecteIncheiate, 0);   // o singură dată: proiectele cu toate sarcinile finalizate → „Finalizat”
    if (editor) setTimeout(autoriDorin, 300);                  // o singură dată: tot ce exista înainte să se noteze autorii e al lui Dorin
  }, err => {
    console.error(err);
    if (editor && err.code === 'permission-denied') {
      // contul nu e în lista acestei versiuni a paginii: poate e o pagină veche (GitHub o ține până la 10 min în cache) — o reîncarc o dată, ocolind cache-ul
      if (!memSesiune('hq-reincarcat')) { memSesiune('hq-reincarcat', '1'); return location.replace(location.pathname + '?v=' + Date.now()); }
      memSesiune('hq-reincarcat', null);
      toast('Contul ' + (nor.user.email || '') + ' nu are acces la Proiecte HH. Cere-i lui Dorin să-l adauge.', 'err');
      return nor.auth.signOut();
    }
    nor.eroare = err.code === 'permission-denied' ? 'Accesul la date nu e permis.' : 'Nu mă pot conecta la baza de date (' + (err.code || err.message) + ').';
    arataEroare();
  });
  aboneazaNoutati(); aboneazaValidari(); aboneazaMesaje(); pregatesteCopii();
  if (S) render();
  stare();
}

/* o singură dată (dec. 2026): tot ce exista înainte să se noteze autorii (proiecte, sarcini, înregistrări și verificări) e al lui Dorin.
   Rămân neatinse doar elementele care au și data creării (creatLa), adică cele create după ce aplicația a început să noteze autorul. */
function autoriDorin() {
  if (RO || MOD !== 'editor' || !S || S.setari.autoriDorin) return;
  const d = VALIDATORI[0];
  modifica(S => { S.setari.autoriDorin = true; delete S.setari.autoriJurnal; for (const x of [...S.proiecte, ...S.sarcini, ...S.registre.intrari, ...S.registre.verificari]) if (!x.creatLa) x.creatDe = d; });
  istoric.pop();                                                 // nu e o modificare de anulat
}

/* îmbinare la salvare (dec. 2026): când altcineva a salvat între timp, nu-i mai suprascriu modificările.
   Îmbinare în trei: baza (ce am încărcat ultima dată), ale mele (S) și ale lor (ce e acum online).
   Listele de elemente cu id (proiecte, sarcini, înregistrări, verificări) se îmbină element cu element și câmp cu câmp;
   doar când amândoi am schimbat același câmp al aceluiași element rămâne varianta mea (și se numără ca un conflict). */
const egal = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);
const obiect = x => x && typeof x === 'object' && !Array.isArray(x);
const cuId = (...L) => L.every(l => Array.isArray(l) && l.every(x => obiect(x) && x.id != null && x.id !== ''));
function imbina(baza, ale, lor, c) {
  if (egal(ale, lor)) return ale;
  if (egal(ale, baza)) return lor;
  if (egal(lor, baza)) return ale;
  if (obiect(ale) && obiect(lor)) {
    const b = obiect(baza) ? baza : {}, r = {};
    for (const k of new Set([...Object.keys(ale), ...Object.keys(lor)])) {
      const v = imbina(b[k], ale[k], lor[k], c);
      if (v !== undefined) r[k] = v;
    }
    return r;
  }
  if (Array.isArray(ale) && Array.isArray(lor)) return cuId(ale, lor, Array.isArray(baza) ? baza : []) ? imbinaLista(Array.isArray(baza) ? baza : [], ale, lor, c) : imbinaValori(Array.isArray(baza) ? baza : [], ale, lor);
  c.n++; return ale;                                         // amândoi am schimbat aceeași valoare: rămâne a mea
}
function imbinaLista(baza, ale, lor, c) {
  const B = new Map(baza.map(x => [x.id, x])), A = new Map(ale.map(x => [x.id, x])), L = new Map(lor.map(x => [x.id, x]));
  const pastreaza = id => {
    const b = B.get(id), a = A.get(id), l = L.get(id);
    if (a && l) return imbina(b, a, l, c);
    if (!b) return a || l;                                   // nou, adăugat de unul dintre noi
    if (a) { if (egal(a, b)) return undefined; c.n++; return a; }   // l-au șters ei: dacă eu l-am modificat, îl păstrez
    if (egal(l, b)) return undefined;                        // l-am șters eu și ei nu l-au atins
    c.n++; return l;                                         // l-am șters eu, dar ei l-au modificat: îl păstrez
  };
  const r = [], pus = new Set();
  const adauga = id => { if (pus.has(id)) return; pus.add(id); const v = pastreaza(id); if (v !== undefined) r.push(v); };
  // ordinea mea; elementele noi ale lor intră după vecinul lor din lista lor
  const dupa = new Map(); let ant = null;
  for (const x of lor) { if (!A.has(x.id) && !B.has(x.id)) { if (!dupa.has(ant)) dupa.set(ant, []); dupa.get(ant).push(x.id); } else ant = x.id; }
  for (const id of dupa.get(null) || []) adauga(id);
  for (const x of ale) { adauga(x.id); for (const id of dupa.get(x.id) || []) adauga(id); }
  for (const x of lor) adauga(x.id);                         // ce a rămas (vecinul lor a dispărut din lista mea)
  return r;
}
function imbinaValori(baza, ale, lor) {                      // liste simple (faze, categorii, responsabili, șablon): adăugările și ștergerile amândurora
  const k = x => JSON.stringify(x), B = new Set(baza.map(k)), A = new Set(ale.map(k)), L = new Set(lor.map(k));
  const r = ale.filter(x => !(B.has(k(x)) && !L.has(k(x))));
  for (const x of lor) if (!A.has(k(x)) && !B.has(k(x))) r.push(x);
  return r;
}

/* limita de 1 MB a unui document: peste 700 KB datele se scriu comprimate (gzip + base64 în câmpul z, ca listele de antemăsurători);
   sub prag rămân ca text în câmpul json, deci nimic nu se schimbă până nu e nevoie */
const PRAG_Z = 700000;
async function gzB64(t) {
  const b = new Uint8Array(await new Response(new Blob([t]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
  let x = ''; for (let i = 0; i < b.length; i += 0x8000) x += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
  return btoa(x);
}
async function dinGzB64(z) { const b = Uint8Array.from(atob(z), c => c.charCodeAt(0)); return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text(); }
async function campDate(t) { return t.length > PRAG_Z && typeof CompressionStream !== 'undefined' ? { z: await gzB64(t) } : { json: t }; }
async function textDoc(d) { if (d && d.z != null && d.json == null) d.json = await dinGzB64(d.z); return d; }

/* modificările încă nesalvate online stau și pe calculator (localStorage), cu versiunea de la care au plecat:
   dacă pagina se închide fără internet, la următoarea deschidere se îmbină cu ce e online și se salvează */
const cheieNesalvat = () => 'hq-nesalvat:' + ((nor.user && nor.user.uid) || '');
function memNesalvat() {
  if (RO || !nor.user || !nor.ultim) return;
  try { localStorage.setItem(cheieNesalvat(), JSON.stringify({ baza: nor.ultim, rev: nor.rev, date: JSON.stringify(S), la: acum() })); } catch (e) { console.warn('nesalvat', e); }
}
function stergeNesalvat() { try { localStorage.removeItem(cheieNesalvat()); } catch (e) { /* nimic */ } }
function recupereazaNesalvate(d) {
  let x; try { x = JSON.parse(localStorage.getItem(cheieNesalvat()) || 'null'); } catch (e) { x = null; }
  if (!x || !x.baza || !x.date || x.date === x.baza) return stergeNesalvat();
  try {
    const c = { n: 0 }, fara = o => { delete o.modificat; return o; };
    const date = normalizeaza(imbina(fara(normalizeaza(JSON.parse(x.baza))), fara(JSON.parse(x.date)), fara(normalizeaza(JSON.parse(d.json))), c));
    date.modificat = acum();
    if (JSON.stringify(date) === JSON.stringify(Object.assign(normalizeaza(JSON.parse(d.json)), { modificat: date.modificat }))) return stergeNesalvat();
    S = date; istoric.length = 0; nor.pending = true; salveazaOnline();
    toast('Am recuperat modificările care nu ajunseseră online data trecută' + (x.la ? ' (' + ora(x.la) + ')' : '') + ' și le salvez acum.');
  } catch (e) { console.warn('recuperare', e); }
}

/* salvare: după fiecare modificare (grupate la 0,7 s) */
function salveazaOnline() {
  if (RO || !nor.user) return;
  nor.pending = true; memNesalvat(); clearTimeout(nor.t); nor.t = setTimeout(scrieCloud, 700); stare();
}
const reincearcaCloud = () => { clearTimeout(nor.tr); nor.tr = setTimeout(() => { nor.tr = null; scrieCloud(); }, 5000); };
async function scrieCloud() {
  clearTimeout(nor.t);
  if (nor.scrie || !nor.pending || !nor.user) return;
  if (!navigator.onLine) { stare(); return; }                       // salvez când revine conexiunea (evenimentul „online”)
  nor.pending = false; nor.scrie = true; stare();
  try {
    const zi = azi(), salvat = acum(), ref = nor.db.doc('hq/privat');
    if (nor.ziBackup !== zi) {                                     // o copie pe zi a versiunii anterioare
      const bref = nor.db.doc('backup/' + zi);
      const ex = await bref.get().catch(() => null);
      if (ex && !ex.exists && nor.ultim) await bref.set(Object.assign({ modificat: nor.modificat || '', salvat }, await campDate(nor.ultim)));
      nor.ziBackup = zi;
    }
    // în tranzacție: dacă altcineva a salvat după ce am încărcat eu datele, îmbin modificările noastre în loc să le suprascriu
    let json, rev, inainte = nor.ultim, imb = null;
    const trimis = JSON.stringify(S);                               // ce trimit acum (S se poate schimba cât aștept)
    await nor.db.runTransaction(async tx => {
      const snap = await tx.get(ref), d = snap.exists ? await textDoc(snap.data()) : null;
      imb = null; inainte = nor.ultim; json = trimis;
      let modificat = S.modificat || '';
      if (d && d.json && d.rev !== nor.rev && nor.ultim) {
        const c = { n: 0 }, fara = x => { delete x.modificat; return x; };   // „modificat” se schimbă la orice salvare: nu e conflict
        const date = normalizeaza(imbina(fara(normalizeaza(JSON.parse(nor.ultim))), fara(JSON.parse(trimis)), fara(normalizeaza(JSON.parse(d.json))), c));
        date.modificat = modificat = acum();
        imb = { date, conflicte: c.n, de: d.de || '' }; inainte = d.json; json = JSON.stringify(date);
      }
      rev = Date.now();
      tx.set(ref, Object.assign({ rev, modificat, salvat, de: nor.user.email || '' }, await campDate(json)));
    });
    if (json.length > 6000000) toast('Datele au crescut foarte mult (' + Math.round(json.length / 1e6) + ' MB necomprimate). Spune-i lui Claude să le împartă în mai multe documente.', 'err');
    nor.rev = rev;
    if (imb) {                                                     // am primit și modificările altcuiva
      const acumS = JSON.stringify(S);                             // ce am modificat cât s-a salvat rămâne și se salvează data viitoare
      S = acumS === trimis ? imb.date : normalizeaza(imbina(JSON.parse(trimis), JSON.parse(acumS), imb.date, { n: 0 }));
      istoric.length = 0;
      const cine = numeEditor(imb.de) || imb.de || 'alt dispozitiv';
      toast(imb.conflicte ? `Am îmbinat modificările tale cu cele ale lui ${cine}. Unde ați schimbat amândoi același câmp (${imb.conflicte}) a rămas varianta ta.` : `Am îmbinat modificările tale cu cele ale lui ${cine}.`);
      render();
    }
    scrieJurnal(inainte, json, salvat);
    scrieCopii(rev, salvat);
    nor.ultim = json; nor.modificat = S.modificat || ''; meta.ultimaSalvare = salvat; nor.err = null; nor.gol = false;
    if (!nor.pending) stergeNesalvat(); else memNesalvat();
  } catch (e) {
    console.error(e);
    nor.pending = true;
    if (e.code === 'unavailable' || e.code === 'deadline-exceeded' || e.code === 'aborted') reincearcaCloud();   // rețea slabă: reîncerc singur
    else nor.err = e.code === 'permission-denied' ? 'contul nu are drept de scriere' : (e.message || String(e));
  }
  nor.scrie = false;
  if (nor.pending && !nor.err && !nor.tr) return scrieCloud();
  stare(); if (nor.err) render();
}
function infoStareOnline() {
  if (nor.eroare) return { c: 'err', t: 'Fără conexiune', s: nor.eroare.slice(0, 60), a: 'reincearca' };
  if (!nor.gata) return { c: 'busy', t: 'Se conectează…', s: 'baza de date online', a: '' };
  if (MOD === 'anon') return { c: 'ro', t: 'Neautentificat', s: 'Intră în cont', a: 'cont', title: 'Autentificare' };
  if (MOD === 'colab') return { c: 'ok', t: (colaboratorDupaUid(nor.user.uid) || {}).nume || 'Colaborator', s: nor.user.email || '', a: 'cont', title: 'Contul tău · ieșire' };
  if (RO) return { c: 'ro', t: 'Doar vizualizare', s: 'Intră în cont ca să editezi', a: 'cont', title: 'Autentificare pentru editare' };
  if (nor.err) return { c: 'err', t: 'Eroare la salvare', s: nor.err.slice(0, 60), a: 'salveazaAcum' };
  if (nor.scrie || nor.pending) return navigator.onLine ? { c: 'busy', t: 'Se salvează…', s: 'online', a: 'cont' } : { c: 'warn', t: 'Fără internet', s: 'salvez când revine conexiunea', a: 'cont' };
  if (!navigator.onLine) return { c: 'warn', t: 'Fără internet', s: 'lucrezi pe datele de la ultima conectare', a: 'cont' };
  return { c: 'ok', t: 'Salvat online' + (meta.ultimaSalvare ? ' · ' + ora(meta.ultimaSalvare) : ''), s: nor.user ? nor.user.email : '', a: 'cont', title: 'Contul tău · ieșire' };
}
function bannerOnline() {
  if (nor.versiuneNoua) return `<div class="banner noprint"><span>A apărut o versiune nouă a aplicației.</span><button class="btn pri" data-act="reincearca">Reîncarcă</button></div>`;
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
    const r = await intreaba('Contul tău', MOD === 'colab' ? `<p>Ești conectat ca <b>${esc(nor.user.email || '')}</b>. Vezi sarcinile tale și poți propune modificări, care intră după validare.</p>` : `<p>Ești conectat ca <b>${esc(nor.user.email || '')}</b> și poți edita. Datele se salvează online după fiecare modificare${meta.ultimaSalvare ? ` (ultima salvare la ${ora(meta.ultimaSalvare)})` : ''}.</p><p class="note">Pe un calculator care nu e al tău, ieși din cont după ce termini.</p>`, [['nu', 'Închide', 'pri'], ['iesi', 'Ieși din cont']]);
    if (r !== 'iesi') return;
    if (nor.pending || nor.scrie) { nor.pending = true; await scrieCloud(); }
    await nor.auth.signOut();
    return toast('Ai ieșit din cont.');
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

/* =====================================================================
   NOUTĂȚI — jurnalul modificărilor, văzut doar de editori
   jurnal/<auto>  { la, de, nume, linii: [{ t, tip, id }] }   scris după fiecare salvare
   citit/<uid>    { la }                                       până unde a văzut fiecare editor
   ===================================================================== */
const EDITORI = { 'dragoi.dorin@gmail.com': 'Dorin', 'ciprian@hison.ro': 'Ciprian', 'elena@hison.ro': 'Elena' };
const numeEditor = e => EDITORI[(e || '').toLowerCase()] || ((e || '').split('@')[0].replace(/^./, c => c.toUpperCase())) || 'Cineva';
const semnReg = x => JSON.stringify(x, (k, v) => ['creatDe', 'creatLa', 'modificatDe', 'modificatLa', 'stergere'].includes(k) ? undefined : v);   // conținutul unei înregistrări, fără autor și cereri
const nou = { lista: [], citit: '', unsub: null, unsubC: null, gata: false };

function diferente(v, n) {
  const L = [], fd = d => d ? fmt(d) : '—', val = x => (x == null || x === '') ? '—' : String(x);
  const ix = a => new Map((a || []).map(x => [x.id, x]));
  const vp = ix(v.proiecte), np = ix(n.proiecte), vt = ix(v.sarcini), nt = ix(n.sarcini);
  const numeP = id => { const p = np.get(id) || vp.get(id); return p ? p.nume : ''; };
  const CP = { cod: 'codul', nume: 'denumirea', loc: 'localitatea', benef: 'beneficiarul', faza: 'faza', prio: 'prioritatea', inceput: 'data de început', termen: 'termenul final' };
  for (const [id, p] of np) {
    const o = vp.get(id), cine = `proiectul „${p.nume}”`;
    if (!o) { L.push({ t: `a adăugat ${cine}${p.termen ? ', termen final ' + fd(p.termen) : ''}`, tip: 'p', id }); continue; }
    for (const k in CP) if ((o[k] || '') !== (p[k] || '')) L.push({ t: `a schimbat ${CP[k]} la ${k === 'nume' ? 'proiectul „' + o.nume + '”' : cine}: ${k === 'inceput' || k === 'termen' ? fd(o[k]) + ' → ' + fd(p[k]) : val(o[k]) + ' → ' + val(p[k])}`, tip: 'p', id });
    if ((o.obs || '') !== (p.obs || '')) L.push({ t: `a modificat observațiile la ${cine}`, tip: 'p', id });
    if ((o.docs || '') !== (p.docs || '')) L.push({ t: `a modificat documentele la ${cine}`, tip: 'p', id });
    if (!!o.fixat !== !!p.fixat) L.push({ t: `${p.fixat ? 'a fixat sus' : 'a desprins'} ${cine}`, tip: 'p', id });
    if (!!o.stergere !== !!p.stergere) L.push({ t: linieStergere(o, p, `proiectului „${p.nume}”`), tip: 'p', id });
  }
  for (const [id, p] of vp) if (!np.has(id)) L.push({ t: `a șters proiectul „${p.nume}”`, tip: '', id });
  const CT = { cat: 'categoria', resp: 'responsabilul', prio: 'prioritatea', inceput: 'data de început', termen: 'termenul', ore: 'orele estimate' };
  for (const [id, t] of nt) {
    const o = vt.get(id), unde = t.proiect && numeP(t.proiect) ? ` (${numeP(t.proiect)})` : '', cine = `„${t.nume}”${unde}`;
    if (!o) { L.push({ t: `a adăugat sarcina ${cine}${t.termen ? ', termen ' + fd(t.termen) : ''}`, tip: 't', id }); continue; }
    if (o.nume !== t.nume) L.push({ t: `a redenumit sarcina „${o.nume}” în „${t.nume}”${unde}`, tip: 't', id });
    const f = fluxD(t, n), fo = fluxD(o, v);
    if (f && f === fo && (o[f.k] || '') !== (t[f.k] || '')) L.push({ t: `a schimbat stadiul (${f.et}) la sarcina ${cine}: ${stadiuTxt(o[f.k])} → ${stadiuTxt(t[f.k])}`, tip: 't', id });
    else if (o.stare !== t.stare) L.push({ t: t.stare === 'Finalizat' ? `a finalizat sarcina ${cine}` : o.stare === 'Finalizat' ? `a redeschis sarcina ${cine}` : `a schimbat starea la sarcina ${cine}: ${o.stare} → ${t.stare}`, tip: 't', id });
    for (const k in CT) if (val(o[k]) !== val(t[k])) L.push({ t: `a schimbat ${CT[k]} la sarcina ${cine}: ${k === 'inceput' || k === 'termen' ? fd(o[k]) + ' → ' + fd(t[k]) : val(o[k]) + ' → ' + val(t[k])}`, tip: 't', id });
    if ((o.proiect || '') !== (t.proiect || '')) L.push({ t: `a mutat sarcina „${t.nume}” la ${t.proiect ? 'proiectul „' + numeP(t.proiect) + '”' : 'fără proiect'}`, tip: 't', id });
    if (val(o.proc) !== val(t.proc) && t.stare !== 'Finalizat') L.push({ t: `a schimbat progresul la sarcina ${cine}: ${t.proc === '' || t.proc == null ? 'automat' : t.proc + '%'}`, tip: 't', id });
    if ((o.pred || '') !== (t.pred || '')) L.push({ t: `a schimbat predarea de care ține sarcina ${cine}: ${PRED_OPT[t.pred] || 'automat'}`, tip: 't', id });
    if ((o.actVal || '') !== (t.actVal || '')) L.push({ t: `a schimbat valabilitatea actului la sarcina ${cine}: ${fd(o.actVal)} → ${fd(t.actVal)}`, tip: 't', id });
    if (JSON.stringify([o.dupa || [], o.dupaZile || '']) !== JSON.stringify([t.dupa || [], t.dupaZile || ''])) L.push({ t: (t.dupa || []).length ? `a pus sarcina ${cine} să înceapă după: ${numeDupa(t, n).join(', ') || 'alte sarcini'}${t.dupaZile !== '' && t.dupaZile != null ? `, cu termen la ${t.dupaZile} zile` : ''}` : `a scos legătura cu alte sarcini la ${cine}`, tip: 't', id });
    if ((o.obs || '') !== (t.obs || '')) L.push({ t: `a modificat observațiile la sarcina ${cine}`, tip: 't', id });
    if (!!o.fixat !== !!t.fixat) L.push({ t: `${t.fixat ? 'a fixat sus' : 'a desprins'} sarcina ${cine}`, tip: 't', id });
    if (!!o.stergere !== !!t.stergere) L.push({ t: linieStergere(o, t, `sarcinii ${cine}`), tip: 't', id });
  }
  for (const [id, t] of vt) if (!nt.has(id)) L.push({ t: `a șters sarcina „${t.nume}”${t.proiect && numeP(t.proiect) ? ` (${numeP(t.proiect)})` : ''}`, tip: '', id });
  const rv = v.registre || {}, rn = n.registre || {};
  const descR = e => `nr. ${e.nr}${e.denumire ? ` „${e.denumire}”` : ''} (registrul ${(typeof REGISTRE !== 'undefined' && REGISTRE[e.reg] || {}).titlu || e.reg})`;
  const descV = x => `verificarea ${x.verificator}${x.referat ? ` (ref. ${x.referat})` : ''} la ${x.prefix} ${x.nr}`;
  for (const [k, et, tip, desc, gen] of [['intrari', 'registrele de proiecte', 'r', descR, e => 'înregistrării ' + descR(e)], ['verificari', 'evidența verificărilor', 'v', descV, x => descV(x).replace(/^verificarea/, 'verificării')]]) {
    const a = ix(rv[k]), b = ix(rn[k]);
    const ad = [...b.keys()].filter(x => !a.has(x)), sterse = [...a.keys()].filter(x => !b.has(x));
    const mod = [...b.keys()].filter(x => a.has(x) && semnReg(a.get(x)) !== semnReg(b.get(x)));
    if (ad.length + mod.length + sterse.length <= 5) {     // puține: fiecare pe rândul ei (cu link)
      for (const id of ad) L.push({ t: `a adăugat ${desc(b.get(id))}`, tip, id });
      for (const id of mod) L.push({ t: `a modificat ${desc(b.get(id))}`, tip, id });
      for (const id of sterse) L.push({ t: `a șters ${desc(a.get(id))}`, tip: '', id });
    } else {
      const parti = [ad.length && `${ad.length} ${ad.length === 1 ? 'înregistrare adăugată' : 'înregistrări adăugate'}`, mod.length && `${mod.length} ${mod.length === 1 ? 'modificată' : 'modificate'}`, sterse.length && `${sterse.length} ${sterse.length === 1 ? 'ștearsă' : 'șterse'}`].filter(Boolean);
      L.push({ t: `a lucrat în ${et}: ${parti.join(', ')}`, tip: '' });
    }
    for (const id of [...b.keys()]) if (a.has(id) && !!a.get(id).stergere !== !!b.get(id).stergere) L.push({ t: linieStergere(a.get(id), b.get(id), gen(b.get(id))), tip, id });
  }
  if (JSON.stringify(v.liste) !== JSON.stringify(n.liste)) L.push({ t: 'a modificat listele (faze, categorii, responsabili sau șablonul)', tip: '' });
  return L.length > 25 ? [...L.slice(0, 24), { t: `și încă ${L.length - 24} modificări`, tip: '' }] : L;
}
const linieStergere = (o, n, ce) => n.stergere ? `a cerut ștergerea ${ce}` : (o.stergere.de || '') === ((nor.user && nor.user.email) || '').toLowerCase() ? `și-a retras cererea de ștergere a ${ce}` : `a respins cererea de ștergere a ${ce}`;
function scrieJurnal(inainte, dupa, la) {
  if (!inainte || !nor.user) return;
  let linii;
  // ambele în forma curentă, ca să nu apară ca modificări conversiile automate ale datelor
  try { linii = diferente(normalizeaza(JSON.parse(inainte)), JSON.parse(dupa)); } catch (e) { return console.warn('jurnal', e); }
  if (!linii.length) return;
  const de = nor.user.email || '', nume = numeEditor(nor.user.email);
  nor.db.collection('jurnal').add({ la, de, nume, linii }).catch(e => console.warn('jurnal', e.code || e));
  try {
    const v = normalizeaza(JSON.parse(inainte)), n = JSON.parse(dupa);
    for (const c of COLABORATORI) {
      if (!c.uid || c.uid.startsWith('__')) continue;
      const lc = liniiColab(c, v, n);
      if (lc.length) nor.db.collection('noutati/' + c.uid + '/intrari').add({ la, de, nume, linii: lc }).catch(e => console.warn('noutati', e.code || e));
    }
  } catch (e) { console.warn('noutati', e); }
}
/* noutățile unui colaborator: doar sarcinile lui (și cele luate de la el), fără fixările editorilor și fără redenumirea lui în listă */
function liniiColab(c, v, n) {
  const resp = [].concat(c.resp || []), al = t => !!(t && t.resp && resp.includes(t.resp));
  const ids = new Set([...v.sarcini.filter(al), ...n.sarcini.filter(al)].map(t => t.id));
  if (!ids.size) return [];
  const curat = t => { const x = Object.assign({}, t); delete x.fixat; delete x.stergere; if (al(x)) x.resp = resp[0]; return x; };
  const sel = d => ({ setari: d.setari, proiecte: n.proiecte, sarcini: d.sarcini.filter(t => ids.has(t.id)).map(curat), registre: n.registre, liste: n.liste });
  return diferente(sel(v), sel(n));
}
function aboneazaNoutati() {
  if (nou.unsub) { nou.unsub(); nou.unsub = null; }
  if (nou.unsubC) { nou.unsubC(); nou.unsubC = null; }
  nou.lista = []; nou.citit = ''; nou.gata = false;
  if (!nor.user) return renderNoutati();
  const eu = (nor.user.email || '').toLowerCase();
  let primul = true;
  if (MOD === 'colab') {                                   // „citit” vine din personal/<uid> (vezi aboneazaColab)
    nou.unsub = nor.db.collection('noutati/' + nor.user.uid + '/intrari').orderBy('la', 'desc').limit(100).onSnapshot(q => {
      const vazute = new Set(nou.lista.map(x => x.id));
      nou.lista = q.docs.map(d => Object.assign({ id: d.id }, d.data())).filter(x => Array.isArray(x.linii));
      if (!primul) { const noi = nou.lista.filter(x => !vazute.has(x.id) && x.la > nou.citit); if (noi.length) setTimeout(() => anuntaNoutatiColab(noi), 1500); }
      primul = false; nou.gata = true; renderNoutati();
    }, e => { console.warn('noutati', e.code || e); nou.gata = false; renderNoutati(); });
    return;
  }
  nou.unsubC = nor.db.doc('citit/' + nor.user.uid).onSnapshot(s => { const x = s.exists && s.data().la; if (x && x > nou.citit) nou.citit = x; renderNoutati(); }, e => console.warn('citit', e.code || e));
  nou.unsub = nor.db.collection('jurnal').orderBy('la', 'desc').limit(100).onSnapshot(q => {
    const vazute = new Set(nou.lista.map(x => x.id));
    nou.lista = q.docs.map(d => Object.assign({ id: d.id }, d.data())).filter(x => (x.de || '').toLowerCase() !== eu && Array.isArray(x.linii));
    if (!primul) { const noi = nou.lista.filter(x => !vazute.has(x.id) && x.la > nou.citit); if (noi.length) anuntaNoutati(noi); }
    primul = false; nou.gata = true; renderNoutati();
  }, e => { console.warn('jurnal', e.code || e); nou.gata = false; renderNoutati(); });
}
const necitite = () => nou.lista.filter(x => x.la > nou.citit);
function anuntaNoutatiColab(noi) {                         // sarcinile noi au deja mesajul lor („Sarcină nouă”): nu le anunț de două ori
  const rest = noi.map(x => Object.assign({}, x, { linii: x.linii.filter(l => !(l.id && colab.noi.has(l.id))) })).filter(x => x.linii.length && x.la > nou.citit);
  if (rest.length) anuntaNoutati(rest);
}
function renderNoutati() {
  const b = $('#nout'); if (!b) return;
  const vizibil = ONLINE && (!RO || MOD === 'colab') && !!nor.user && nou.gata;
  b.hidden = !vizibil; if (!vizibil) return;
  const n = necitite().length;
  b.classList.toggle('are', n > 0);
  b.title = MOD === 'colab' ? (n ? `${n} ${n === 1 ? 'modificare nouă' : 'modificări noi'} la sarcinile tale` : 'Ce s-a schimbat la sarcinile tale')
    : n ? `${n} ${n === 1 ? 'modificare nouă' : 'modificări noi'} făcute de alții` : 'Modificările făcute de alții';
  b.innerHTML = `${ICON.clopotel}<span>Noutăți</span>${n ? `<em>${n}</em>` : ''}`;
}
function anuntaNoutati(noi) {
  const x = noi[0], text = x.linii[0].t + (x.linii.length > 1 ? ` (+${x.linii.length - 1})` : '');
  toast(`${x.nume}: ${text}`, '', ['Vezi', deschideNoutati]);
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  if (!document.hidden && document.hasFocus()) return;                       // aplicația e în față: ajunge mesajul din colț
  try {
    const n = new Notification('Proiecte HH · ' + x.nume, { body: noi.flatMap(y => y.linii.map(l => l.t)).slice(0, 4).join('\n'), icon: 'icon-192.png', tag: 'proiecte-hh-noutati' });
    n.onclick = () => { window.focus(); deschideNoutati(); n.close(); };
  } catch (e) { console.warn(e); }
}
function cand(iso) {
  const d = new Date(iso), zi = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const a = azi(), z = zi === a ? 'azi' : zi === plus(a, -1) ? 'ieri' : fmtSc(zi);
  return z + ', ' + ora(iso);
}
function deschideNoutati() {
  if (!ONLINE || !nor.user) return;
  const citit = nou.citit, lista = nou.lista;
  const perm = 'Notification' in window ? Notification.permission : 'nu';
  const cb = MOD === 'colab';
  mesaj('Noutăți', `
    <p class="mut">${cb ? 'Ce s-a schimbat la sarcinile tale' : 'Modificările făcute de ceilalți editori'}, cele mai noi primele.${perm === 'granted' ? ' Primești și notificare pe ecran cât aplicația e deschisă.' : ''}</p>
    ${perm === 'default' ? '<div class="nv-perm"><span>Vrei notificare pe ecran când cineva modifică ceva, cât aplicația e deschisă?</span><button class="btn sm pri" data-act="nvPermisiune">Activează</button></div>' : ''}
    ${perm === 'denied' ? '<p class="note">Notificările pe ecran sunt blocate pentru această pagină din setările browserului.</p>' : ''}
    <div class="nvl">${lista.length ? lista.map(x => `<div class="nv ${x.la > citit ? 'nou' : ''}"><div class="nv-h"><b>${esc(x.nume || 'Cineva')}</b><span>${esc(cand(x.la))}</span>${x.la > citit ? '<i>nou</i>' : ''}</div>
      <ul>${x.linii.map(l => `<li ${l.id && l.tip && !cb ? `data-act="nvDeschide" data-tip="${l.tip}" data-id="${esc(l.id)}" class="cl"` : ''}>${esc(l.t)}</li>`).join('')}</ul></div>`).join('')
      : `<div class="empty">${cb ? 'Nicio modificare la sarcinile tale deocamdată.' : 'Nicio modificare făcută de alții deocamdată.'}</div>`}</div>`, [['ok', 'Închide', 'pri']]);
  if (lista.length && lista[0].la > nou.citit) {
    nou.citit = lista[0].la; renderNoutati();
    (cb ? salveazaPersonal({ citit: lista[0].la }) : nor.db.doc('citit/' + nor.user.uid).set({ la: lista[0].la }, { merge: true })).catch(e => console.warn('citit', e.code || e));
  }
}
function nvDeschide(el) { deschideElement(el.dataset.tip, el.dataset.id); }
function deschideElement(tip, id) {                       // din Noutăți și De validat: proiect, sarcină, înregistrare din registru sau verificare
  if (!elementSterg(tip, id)) return toast(({ p: 'Proiectul nu mai există.', t: 'Sarcina nu mai există.', r: 'Înregistrarea nu mai există în registru.', v: 'Verificarea nu mai există.' })[tip] || 'Nu mai există.', 'err');
  inchideModal('ok');
  if (tip === 'p') deschideProiect(id); else if (tip === 't') deschideSarcina(id); else if (tip === 'r') deschideIntrare(id); else deschideVerif(id);
}
async function nvPermisiune() {
  try { const r = await Notification.requestPermission(); toast(r === 'granted' ? 'Notificările pe ecran sunt active.' : 'Notificările pe ecran nu au fost permise.', r === 'granted' ? '' : 'err'); }
  catch (e) { toast('Browserul nu permite notificări.', 'err'); }
  deschideNoutati();
}

/* =====================================================================
   COLABORATORI — văd doar sarcinile lor și propun modificări, pe care le validează Dorin
   colab/<uid>       sarcinile colaboratorului (le scriu editorii la fiecare salvare)
   propuneri/<auto>  { uid, email, nume, tid, sarcina, proiect, la, status: nou|aprobat|respins, vechi, nou, decis, decisDe }
   noutati/<uid>/intrari/<auto>  { la, de, nume, linii } — ce au schimbat editorii la sarcinile colaboratorului (scris la salvare)
   personal/<uid>    { fixate: [id], vazute: [id], citit, la } — ale colaboratorului: sarcinile fixate sus și cele deja văzute (pentru „sarcină nouă”)
   ===================================================================== */
const VALIDATORI = ['dragoi.dorin@gmail.com'];
// resp: numele din lista de responsabili (toate variantele, ca să meargă și înainte, și după redenumire)
const COLABORATORI = [
  { uid: 'EbMxbvV4AfWC66takDRgKbnmrQJ2', email: 'marianrodu@gmail.com', nume: 'Marian Rodu', resp: ['Marian RODU'] },
  { uid: 'CWyP8zhQWqPmrDocsoEEEOzLKa72', email: 'popoviciandreiarh@gmail.com', nume: 'Andrei Popovici', resp: ['arh. stg. Andrei POPOVICI', 'Dodo'] }
];
const colaboratorDupaUid = uid => COLABORATORI.find(c => c.uid && c.uid === uid) || null;
const colab = { c: null, sarcini: [], prop: [], salvat: '', unsub: null, unsubP: null, unsubU: null, fin: false, fix: [], vazute: null, noi: new Set(), gataS: false, gataU: false, local: false, anuntat: false };
const val = { lista: [], unsub: null, gata: false };

function sarciniColab(c) {
  const resp = [].concat(c.resp || []);
  return S.sarcini.filter(t => t.resp && resp.includes(t.resp)).map(t => {
    const f = flux(t), p = proiectDupaId(t.proiect);
    return { id: t.id, nume: t.nume, cat: t.cat || '', proiect: p ? [p.cod, p.nume].filter(Boolean).join(' · ') : '', pid: p ? p.id : '', cod: p ? p.cod || '' : '', pnume: p ? p.nume || '' : '',
      stare: t.stare, flux: f ? f.k : '', stadiu: f ? (t[f.k] || '') : '', proc: progresT(t), termen: t.termen || '', obs: t.obs || '', prio: t.prio || '', fin: t.fin || '', dupa: asteapta(t) ? dupaCe(t) : '' };
  });
}
function pregatesteCopii() {                           // editorii: la conectare scriu copiile pentru colaboratori
  if (MOD !== 'editor' || nor.copii) return;
  nor.copii = true;
  stergeCopiaRaport();
  const asteapta = () => S && nor.gata && !nor.gol ? scrieCopii(nor.rev || Date.now(), meta.ultimaSalvare || acum()) : setTimeout(asteapta, 1000);
  asteapta();
}
/* raportul săptămânal pe e-mail nu mai există: șterg copia lui din Firestore (raport/<cheie>), care se putea citi știind cheia.
   config/raport rămâne, ca o filă veche, încă deschisă, să nu facă o copie sub altă cheie, pe care n-aș mai găsi-o */
async function stergeCopiaRaport() {
  try {
    const s = await nor.db.doc('config/raport').get(), cheie = s.exists && s.data().cheie;
    if (cheie) await nor.db.doc('raport/' + cheie).delete();
  } catch (e) { console.warn('raport', e.code || e); }
}
async function scrieCopii(rev, salvat) {
  if (MOD !== 'editor' || !S) return;
  scrieAccesAntem();
  const b = nor.db.batch();
  for (const c of COLABORATORI) if (c.uid && !c.uid.startsWith('__')) b.set(nor.db.doc('colab/' + c.uid), { json: JSON.stringify(sarciniColab(c)), rev, salvat });
  b.commit().catch(e => console.warn('copii', e.code || e));
}

/* =====================================================================
   ANTEMĂSURĂTORI (antemasuratori/) — listele de cantități ale unui proiect le deschid doar cei care au în proiect
   sarcina „Liste de cantități de lucrări” sau o sarcină din categoria „Cantități (F3) / Devize” (plus Dorin, la toate).
   acces/<pid>  { uids, cod, nume, loc, benef, faza, reg } — scris de editori la salvare, doar când se schimbă;
   reg = înregistrarea din Registru proiecte cu același cod (cea mai recentă): { cod, denumire, benef, ampl, faza, contract, data }.
   Din ele se completează automat Date proiect din antemăsurători (obiectiv, adresă, beneficiar, faza devizelor)
   ===================================================================== */
/* înregistrarea din registru legată de proiect (același prefix HH/IP/AD și număr; la mai multe, cea mai recentă) */
function regPentruProiect(p) {
  const m = String(p.cod || '').match(/^(HH|IP|AD)\s*([\d.]+)/i); if (!m || !S.registre) return null;
  const fam = familie(m[1].toUpperCase());
  const L = S.registre.intrari.filter(e => familie(e.reg) === fam && e.nr === m[2]);
  if (!L.length) return null;
  const e = L.slice().sort((a, b) => (b.data || '').localeCompare(a.data || ''))[0];
  return { cod: codIntrare(e), denumire: e.denumire || '', benef: e.benef || '', ampl: e.ampl || '', faza: e.faza || '', contract: e.contract || '', data: e.data || e.dataTxt || '' };
}
const accesNorm = x => JSON.stringify({ uids: (x.uids || []).slice().sort(), cod: x.cod || '', nume: x.nume || '', loc: x.loc || '', benef: x.benef || '', faza: x.faza || '', reg: x.reg || null });
const eSarcinaAntem = t => !!t && (cheieText(t.nume || '') === 'liste de cantitati de lucrari' || cheieText(t.cat || '') === 'cantitati f3 devize');
function accesAntem() {
  const m = {};
  for (const p of S.proiecte) m[p.id] = { uids: [], cod: p.cod || '', nume: p.nume || '', loc: p.loc || '', benef: p.benef || '', faza: p.faza || '', reg: regPentruProiect(p) };
  for (const t of S.sarcini) {
    const a = t.proiect && m[t.proiect]; if (!a || !eSarcinaAntem(t)) continue;
    const c = contDupaResp(t.resp); if (c && c.uid && !c.uid.startsWith('__') && !a.uids.includes(c.uid)) a.uids.push(c.uid);
  }
  for (const a of Object.values(m)) a.uids.sort();
  return m;
}
async function scrieAccesAntem() {
  if (MOD !== 'editor' || !S || nor.accesScrie) return;
  nor.accesScrie = true;
  try {
    if (!nor.acces) {                                   // prima dată în sesiune: ce e deja scris
      const q = await nor.db.collection('acces').get(), v = {};
      q.forEach(d => { v[d.id] = accesNorm(d.data()); });
      nor.acces = v;
    }
    const m = accesAntem(), op = [];
    for (const [pid, a] of Object.entries(m)) { const j = accesNorm(a); if (nor.acces[pid] !== j) op.push([pid, a, j]); }
    for (const pid of Object.keys(nor.acces)) if (!m[pid]) op.push([pid, null, null]);   // proiect șters: listele rămân, dar nu mai apar
    for (let i = 0; i < op.length; i += 400) {
      const b = nor.db.batch();
      for (const [pid, a] of op.slice(i, i + 400)) a ? b.set(nor.db.doc('acces/' + pid), a) : b.delete(nor.db.doc('acces/' + pid));
      await b.commit();
      for (const [pid, a, j] of op.slice(i, i + 400)) { if (a) nor.acces[pid] = j; else delete nor.acces[pid]; }
    }
  } catch (e) { nor.acces = null; console.warn('acces', e.code || e); }
  finally { nor.accesScrie = false; }
}
/* butonul „Antemăsurători”: Dorin la toate proiectele, ceilalți unde au sarcina de cantități */
function areAntem(pid) {
  if (!ONLINE || !nor.user || !pid) return false;
  if (VALIDATORI.includes(nor.user.email)) return true;
  if (MOD === 'colab') return colab.sarcini.some(t => t.pid === pid && eSarcinaAntem(t));
  return S.sarcini.some(t => t.proiect === pid && eSarcinaAntem(t) && (contDupaResp(t.resp) || {}).uid === nor.user.uid);
}
const butonAntem = (pid, cl) => areAntem(pid) ? `<button class="btn ${cl || ''}" data-act="antemP" data-id="${esc(pid)}" title="Deschide listele de cantități și devizele proiectului">Antemăsurători</button>` : '';
/* în aceeași fereastră, ca celelalte pagini; întâi termin salvarea începută (cel mult 8 secunde), altfel browserul ar întreba dacă pleci */
async function deschideAntem(pid) {
  if (nor.pending || nor.scrie) toast('Se salvează…');
  for (let i = 0; i < 80 && (nor.pending || nor.scrie) && !nor.err && navigator.onLine; i++) {
    if (nor.pending && !nor.scrie) scrieCloud();
    await new Promise(r => setTimeout(r, 100));
  }
  const gata = incarcare('Deschid antemăsurătorile…'); setTimeout(gata, 15000);   // apare doar dacă pagina nouă întârzie; dacă plecarea e anulată, dispare singură
  let q = '';                                            // proiectul ales se notează, nu se pune în adresă: pagina pregătită din timp e una singură, pentru orice proiect
  try { localStorage.setItem('projecthq.antem', JSON.stringify({ p: pid || '', la: Date.now() })); } catch (e) { q = pid ? '?p=' + encodeURIComponent(pid) : ''; }
  location.href = 'antemasuratori/' + q;
}
/* antemăsurătorile se încarcă din timp, ascunse (prerender), când deschizi secțiunea sau ajungi cu mouse-ul pe un buton care duce acolo:
   pagina, conectarea, baza de articole și lista proiectelor (urmărită live, deci la deschidere e cea de acum).
   Dacă nu le deschizi în 5 minute, se eliberează memoria. Browserele fără prerender descarcă doar pagina. */
const antemPreg = { el: null, t: null };
function pregatesteAntem() {
  if (!ONLINE || !nor.user || !navigator.onLine) return;
  clearTimeout(antemPreg.t); antemPreg.t = setTimeout(() => { if (antemPreg.el) antemPreg.el.remove(); antemPreg.el = null; }, 5 * 60000);
  if (antemPreg.el) return;
  const poate = !!(HTMLScriptElement.supports && HTMLScriptElement.supports('speculationrules')), el = document.createElement(poate ? 'script' : 'link');
  if (poate) { el.type = 'speculationrules'; el.textContent = JSON.stringify({ prerender: [{ urls: ['antemasuratori/'], eagerness: 'immediate' }] }); }
  else { el.rel = 'prefetch'; el.href = 'antemasuratori/'; }
  antemPreg.el = el; document.head.appendChild(el);
}
for (const ev of ['pointerover', 'focusin']) document.addEventListener(ev, e => { if (e.target.closest && e.target.closest('[data-act="antemP"],[data-act="antemTot"],.nb[data-v="antem"]')) pregatesteAntem(); });

/* rezumatul antemăsurătorilor în fișa proiectului și a sarcinii de cantități: liste, ultima modificare, devizul general
   (din antem/<pid> și din _proiect.json, unde aplicația de antemăsurători ține rezumatul pentru Home) */
const antemRez = {};                                    // pid → { la, gata, n, mtime, de, rez, err }
async function citesteAntemRez(pid) {
  const x = antemRez[pid] = Object.assign(antemRez[pid] || {}, { la: Date.now(), citeste: true });
  try {
    const s = await nor.db.doc('antem/' + pid).get(), f = (s.exists && s.data().fisiere) || {};
    const L = Object.values(f).filter(y => y && /\.json$/i.test(y.nume || '') && !/^_/.test(y.nume || ''));
    const ult = L.reduce((m, y) => (y.mtime || 0) > (m.mtime || 0) ? y : m, {});
    Object.assign(x, { n: L.length, mtime: ult.mtime || 0, de: ult.de || '', rez: null, err: null });
    const pr = Object.entries(f).find(([, y]) => y && y.nume === '_proiect.json');
    if (pr) {
      const d = await nor.db.doc('antem/' + pid + '/liste/' + pr[0]).get().catch(() => null);
      const o = d && d.exists ? d.data() : null;
      let t = o ? o.t || '' : '';
      if (o && o.z != null) { const b = Uint8Array.from(atob(o.z), c => c.charCodeAt(0)); t = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text(); }
      if (t) x.rez = JSON.parse(t).rezumat || null;
    }
  } catch (e) { x.err = e.code || e.message || String(e); console.warn('antem rezumat', e); }
  x.citeste = false; x.gata = true;
  if ((ui.view === 'fisaP' && ui.fisaP === pid) || ui.view === 'fisaT') render();
}
const leiAntem = v => (Math.round(+v || 0)).toLocaleString('ro-RO') + ' lei';
function antemRezumatHTML(pid) {
  if (!ONLINE || !nor.user || !areAntem(pid)) return '';
  const x = antemRez[pid];
  if (!x || (!x.citeste && Date.now() - x.la > 60000)) citesteAntemRez(pid);
  if (!x || !x.gata) return `<div class="an-rez noprint"><span class="an-t">Antemăsurători</span><span class="mut">se încarcă…</span></div>`;
  if (x.err) return '';
  const r = x.rez, cand = x.mtime ? new Date(x.mtime).toLocaleString('ro-RO', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
  const cine = x.de ? (COLABORATORI.find(c => c.email === x.de) || {}).nume || numeEditor(x.de) : '';
  const av = r ? [r.nLipsa ? `${r.nLipsa} ${r.nLipsa === 1 ? 'listă lipsă' : 'liste lipsă'}` : '', r.nFara ? `${r.nFara} ${r.nFara === 1 ? 'listă fără prețuri' : 'liste fără prețuri'}` : '', r.nNei ? `${r.nNei} ${r.nNei === 1 ? 'listă neîncadrată' : 'liste neîncadrate'}` : ''].filter(Boolean) : [];
  const cel = (k, v, t) => `<div class="an-c"${t ? ` title="${esc(t)}"` : ''}><span>${k}</span><b>${v}</b></div>`;
  return `<div class="an-rez noprint">
    <span class="an-t">Antemăsurători</span>
    ${cel('Liste', x.n || '0', 'Listele de cantități ale proiectului')}
    ${cand ? cel('Ultima modificare', esc(cand) + (cine ? ` · ${esc(cine)}` : '')) : ''}
    ${r && r.dg ? cel('Deviz general', leiAntem(r.dg) + ' <small>fără TVA</small>', 'Cu TVA: ' + leiAntem(r.dgTva)) : ''}
    ${r && r.cm ? cel('C+M', leiAntem(r.cm)) : ''}
    ${r && r.nOb ? cel('Obiecte', r.nOb) : ''}
    ${av.length ? `<div class="an-c an-av"><span>De verificat</span><b>⚠ ${esc(av.join(' · '))}</b></div>` : ''}
    <span class="sp"></span>
    <button class="btn sm" data-act="antemP" data-id="${esc(pid)}">Deschide →</button></div>`;
}

/* secțiunea „Antemăsurători” din meniu: proiectele cu liste de cantități la care ai acces */
const antemInfo = { date: {}, la: 0, citeste: false };
function proiecteAntem() {                              // [{ pid, cod, nume, faza, resp: [nume] }]
  if (!ONLINE || !nor.user) return [];
  if (MOD === 'colab') {
    const m = new Map();
    for (const t of colab.sarcini) if (t.pid && eSarcinaAntem(t) && !m.has(t.pid)) { const pr = proiectColab(t); m.set(t.pid, { pid: t.pid, cod: pr.cod, nume: pr.nume, faza: '', resp: [] }); }
    return [...m.values()];
  }
  const admin = VALIDATORI.includes(nor.user.email);
  return S.proiecte.filter(p => admin ? (S.sarcini.some(t => t.proiect === p.id && eSarcinaAntem(t)) || (antemInfo.date[p.id] || {}).n) : areAntem(p.id))
    .map(p => ({ pid: p.id, cod: p.cod || '', nume: p.nume || '', faza: p.faza || '', resp: [...new Set(S.sarcini.filter(t => t.proiect === p.id && eSarcinaAntem(t) && t.resp).map(t => t.resp))] }));
}
async function citesteAntemInfo() {                     // câte liste are fiecare proiect și când s-au modificat (din antem/<pid>)
  if (antemInfo.citeste || Date.now() - antemInfo.la < 60000) return;
  antemInfo.citeste = true;
  try {
    const d = {}, pune = s => { const f = (s.exists && s.data().fisiere) || {}, L = Object.values(f).filter(x => x && /\.json$/i.test(x.nume || '') && !/^_/.test(x.nume || '')); d[s.id] = { n: L.length, mtime: Math.max(0, ...L.map(x => x.mtime || 0)) }; };
    if (VALIDATORI.includes(nor.user.email)) (await nor.db.collection('antem').get()).forEach(pune);
    else await Promise.all(proiecteAntem().map(p => nor.db.doc('antem/' + p.pid).get().then(pune).catch(() => {})));
    antemInfo.date = d; antemInfo.la = Date.now();
  } catch (e) { console.warn('antem', e.code || e); }
  antemInfo.citeste = false;
  if (ui.view === 'antem') render();
}
function vAntem() {
  if (!ONLINE) return '<div class="empty">Antemăsurătorile sunt doar în varianta online.</div>';
  citesteAntemInfo(); pregatesteAntem();
  const toate = proiecteAntem().sort((a, b) => ((antemInfo.date[b.pid] || {}).mtime || 0) - ((antemInfo.date[a.pid] || {}).mtime || 0) || String(a.cod).localeCompare(String(b.cod), 'ro', { numeric: true }));
  const admin = VALIDATORI.includes(nor.user.email), cuResp = MOD !== 'colab';
  // bara de filtre, ca pe pagina Proiecte
  const f = ui.fa.f, q = ui.fa.q.trim().toLowerCase(), fz = ui.fa.faza, rs = ui.fa.resp;
  const inchis = p => ['Finalizat', 'Suspendat'].includes(p.faza), nrListe = p => (antemInfo.date[p.pid] || {}).n || 0;
  const STARI_A = { toate: () => true, active: p => !inchis(p), cu: p => nrListe(p) > 0, fara: p => !nrListe(p), inchise: inchis };
  const baza = toate.filter(p => (!fz || p.faza === fz) && (!rs || (rs === '-' ? !p.resp.length : p.resp.includes(rs))));
  const L = baza.filter(p => STARI_A[f](p) && (!q || [p.cod, p.nume, p.faza, p.resp.join(' ')].join(' ').toLowerCase().includes(q)));
  const segb = (v, t) => `<button class="${f === v ? 'on' : ''}" data-act="fa" data-v="${v}">${t}${['cu', 'fara'].includes(v) && !antemInfo.la ? '' : `<em>${baza.filter(STARI_A[v]).length}</em>`}</button>`;
  const sel = (k, val, titlu, gol, v) => `<select class="in fsel ${val ? 'on' : ''}" data-chg="${k}" title="${titlu}"><option value="">${gol}</option>${v.map(([x, et]) => `<option value="${esc(x)}" ${x === val ? 'selected' : ''}>${esc(et)}</option>`).join('')}</select>`;
  const valori = (a, val) => [...new Set([...a, val].filter(x => x && x !== '-'))].sort((x, y) => x.localeCompare(y, 'ro')).map(x => [x, x]);
  const fl = [];
  if (f !== 'toate') fl.push('„' + { active: 'Active', cu: 'Cu liste', fara: 'Fără liste', inchise: 'Finalizate / suspendate' }[f] + '”');
  if (fz) fl.push('faza „' + esc(fz) + '”');
  if (rs) fl.push(rs === '-' ? 'fără responsabil' : 'responsabil ' + esc(rs));
  if (q) fl.push('căutare „' + esc(ui.fa.q.trim()) + '”');
  const cand = t => t ? new Date(t).toLocaleString('ro-RO', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
  const rand = p => { const i = antemInfo.date[p.pid];
    return `<tr><td class="b">${p.cod ? `<span class="cod">${esc(p.cod)}</span> ` : ''}${esc(p.nume)}</td>${cuResp ? `<td class="m">${esc(p.faza)}</td><td>${esc(p.resp.join(', ')) || '<span class="mut2">—</span>'}</td>` : ''}
      <td class="c">${i && i.n ? i.n : `<span class="mut2">${antemInfo.la ? 0 : '…'}</span>`}</td><td class="m">${i && i.mtime ? cand(i.mtime) : ''}</td>
      <td class="r"><button class="btn sm" data-act="antemP" data-id="${esc(p.pid)}">Deschide</button></td></tr>`; };
  return `<header class="ph"><div><h1>Antemăsurători</h1><div class="sub">Listele de cantități, F3 și devizele proiectelor.</div></div>
    <button class="btn pri" data-act="antemTot">Deschide antemăsurătorile</button></header>
  <p class="hint">${admin ? 'Vezi proiectele cu sarcina „Liste de cantități de lucrări” sau din categoria „Cantități (F3) / Devize” și pe cele care au deja liste. Orice alt proiect îl deschizi din fișa lui.' : 'Vezi proiectele în care ai sarcina „Liste de cantități de lucrări” sau o sarcină din categoria „Cantități (F3) / Devize”.'}</p>
  ${toate.length ? `<div class="tb">
    <label class="srch">${ICON.cauta}<input class="in" id="qa" placeholder="Caută proiect, cod${cuResp ? ', responsabil' : ''}…" value="${esc(ui.fa.q)}"></label>
    <div class="seg">${segb('toate', 'Toate')}${cuResp ? segb('active', 'Active') : ''}${segb('cu', 'Cu liste')}${segb('fara', 'Fără liste')}${cuResp ? segb('inchise', 'Finalizate / suspendate') : ''}</div>
    ${cuResp ? sel('faFaza', fz, 'Filtrează după fază', 'Toate fazele', valori(toate.map(p => p.faza), fz)) + sel('faResp', rs, 'Filtrează după responsabilul de cantități', 'Toți responsabilii', [['-', '— fără responsabil —'], ...valori(toate.flatMap(p => p.resp), rs)]) : ''}
  </div>` : ''}
  ${fl.length ? `<div class="fbar"><span>Afișez <b>${L.length}</b> din ${toate.length} proiecte · filtre active: ${fl.join(', ')}</span><button class="btn sm" data-act="faReset">✕ Arată toate proiectele</button></div>` : ''}
  <div class="tw"><table class="t tantem"><thead><tr><th>Proiect</th>${cuResp ? '<th>Fază</th><th>Responsabil cantități</th>' : ''}<th class="c">Liste</th><th>Modificat</th><th></th></tr></thead><tbody>
  ${L.map(rand).join('') || `<tr><td colspan="${cuResp ? 6 : 4}" class="empty">${toate.length ? 'Niciun proiect nu se potrivește filtrului.' : 'Nu ai încă sarcini de cantități.'}</td></tr>`}
  </tbody></table></div>`;
}

/* --- partea colaboratorului */
function opresteColab() {
  for (const k of ['unsub', 'unsubP', 'unsubU']) { if (colab[k]) colab[k](); colab[k] = null; }
  Object.assign(colab, { c: null, sarcini: [], prop: [], fix: [], vazute: null, noi: new Set(), gataS: false, gataU: false, local: false, anuntat: false });
}
function aboneazaColab(c) {
  colab.c = c; S = normalizeaza({ proiecte: [], sarcini: [] }); ui.view = 'colab';
  colab.unsub = nor.db.doc('colab/' + c.uid).onSnapshot(s => {
    gataIncarcare(); nor.gata = true; nor.eroare = null; memSesiune('hq-reincarcat', null);
    try { colab.sarcini = s.exists ? JSON.parse(s.data().json) : []; colab.salvat = s.exists ? s.data().salvat || '' : ''; } catch (e) { colab.sarcini = []; }
    colab.gataS = s.exists; verificaNoiColab();                // până nu există copia, nu stabilesc ce e „văzut”
    render(); stare();
  }, e => { console.error(e); nor.eroare = e.code === 'permission-denied' ? 'Contul nu are acces la sarcini.' : 'Nu mă pot conecta la baza de date (' + (e.code || e.message) + ').'; arataEroare(); });
  colab.unsubP = nor.db.collection('propuneri').where('uid', '==', c.uid).onSnapshot(q => {
    colab.prop = q.docs.map(d => Object.assign({ id: d.id }, d.data())).sort((x, y) => x.la < y.la ? 1 : -1); render();
  }, e => console.warn('propuneri', e.code || e));
  colab.unsubU = nor.db.doc('personal/' + c.uid).onSnapshot(s => {
    const d = s.exists ? s.data() : {};
    colab.fix = Array.isArray(d.fixate) ? d.fixate : [];
    if (Array.isArray(d.vazute)) colab.vazute = d.vazute;
    if (d.citit && d.citit > nou.citit) { nou.citit = d.citit; renderNoutati(); }
    colab.gataU = true; verificaNoiColab(); render();
  }, e => { console.warn('personal', e.code || e); colab.local = true; colab.gataU = true; verificaNoiColab(); render(); });   // fără acces: fixările și „văzutele” țin doar cât e deschisă pagina
  aboneazaNoutati(); aboneazaMesaje();
  render(); stare();
}
function salveazaPersonal(p) {
  if (p.fixate) colab.fix = p.fixate;
  if (p.vazute) colab.vazute = p.vazute;
  if (colab.local || !colab.c) return Promise.resolve();
  return nor.db.doc('personal/' + colab.c.uid).set(Object.assign({ la: acum() }, p), { merge: true });
}

/* sarcină nouă: ce apare în colab/<uid> și n-a mai fost văzut (la prima deschidere, tot ce există trece drept văzut) */
function verificaNoiColab() {
  if (!colab.gataS || !colab.gataU) return;
  const toate = colab.sarcini.map(t => t.id);
  if (colab.vazute == null) { colab.anuntat = true; return salveazaPersonal({ vazute: toate }).catch(e => console.warn('personal', e.code || e)); }
  const v = new Set(colab.vazute);
  const noi = colab.sarcini.filter(t => t.stare !== 'Finalizat' && !v.has(t.id) && !colab.noi.has(t.id));
  const live = colab.anuntat; colab.anuntat = true;
  if (!noi.length) return;
  noi.forEach(t => colab.noi.add(t.id));                    // rămân marcate „nouă” cât e deschisă pagina
  anuntaSarciniNoi(noi, live);
  salveazaPersonal({ vazute: toate }).catch(e => console.warn('personal', e.code || e));
}
function anuntaSarciniNoi(noi, live) {
  const t = noi[0], unde = t.cod || t.pnume || t.proiect;
  toast(noi.length === 1 ? `Sarcină nouă: „${t.nume}”${unde ? ' · ' + unde : ''}` : live ? `${noi.length} sarcini noi pentru tine` : `Ai ${noi.length} sarcini noi de la ultima vizită`);
  if (!live || !('Notification' in window) || Notification.permission !== 'granted') return;
  if (!document.hidden && document.hasFocus()) return;           // pagina e în față: ajunge mesajul din colț
  try {
    const n = new Notification(noi.length === 1 ? 'Proiecte HH · sarcină nouă' : `Proiecte HH · ${noi.length} sarcini noi`, { body: noi.slice(0, 4).map(x => x.nume + (x.proiect ? ' — ' + x.proiect : '')).join('\n'), icon: 'icon-192.png', tag: 'proiecte-hh-sarcini' });
    n.onclick = () => { window.focus(); n.close(); };
  } catch (e) { console.warn(e); }
}
async function colabNotif() {
  try { const r = await Notification.requestPermission(); toast(r === 'granted' ? 'Primești notificare pe ecran când ți se dă o sarcină nouă sau primești un mesaj.' : 'Notificările pe ecran nu au fost permise.', r === 'granted' ? '' : 'err'); }
  catch (e) { toast('Browserul nu permite notificări.', 'err'); }
  render();
}

/* fixare (pin) personală: o vede doar colaboratorul care a fixat */
async function colabFixeaza(el) {
  const id = el.dataset.id, inainte = colab.fix.slice(), exista = new Set(colab.sarcini.map(t => t.id));
  const fixate = (inainte.includes(id) ? inainte.filter(x => x !== id) : [...inainte, id]).filter(x => exista.has(x));
  try { const p = salveazaPersonal({ fixate }); render(); await p; }
  catch (e) { colab.fix = inainte; render(); toast('Nu am putut fixa sarcina (' + (e.code || e.message) + ').', 'err'); }
}
const ETICHETA_FLUX = { aviz: 'aviz', spec: 'spec.' };
const stareColab = t => t.flux ? `${ETICHETA_FLUX[t.flux]}: ${stadiuTxt(t.stadiu)}` : t.stare;
const clColab = t => t.flux ? (FLUX[t.flux].cl[t.stadiu || ''] || 'c-gy') : CL_STARE[t.stare];
function textPropunere(p, cuVechi) {
  const L = [], n = p.nou || {}, v = p.vechi || {}, et = (fx, x) => fx ? `${ETICHETA_FLUX[fx]}: ${stadiuTxt(x)}` : x;
  if (n.stadiu != null) L.push(`Stadiu: ${cuVechi ? et(p.flux, v.stadiu) + ' → ' : ''}<b>${esc(et(p.flux, n.stadiu))}</b>`);
  else if (n.stare) L.push(`Stare: ${cuVechi ? esc(v.stare) + ' → ' : ''}<b>${esc(n.stare)}</b>`);
  if (n.proc != null) L.push(`Progres: ${cuVechi && v.proc != null ? v.proc + '% → ' : ''}<b>${n.proc}%</b>`);
  if (n.obs) L.push(`Observație: „${esc(n.obs)}”`);
  return L;
}
/* proiectul unei sarcini din copie; copiile vechi au doar „proiect” = „cod · denumire” */
function proiectColab(t) {
  if (t.cod != null) return { cod: t.cod, nume: t.pnume || '' };
  const v = (t.proiect || '').split(' · ');
  return v.length > 1 && v[0].length <= 14 ? { cod: v[0], nume: v.slice(1).join(' · ') } : { cod: '', nume: t.proiect || '' };
}
/* sarcinile deschise: urgentele și cele fixate stau sus, într-un grup al lor; restul pe proiecte,
   proiectele după cel mai apropiat termen (fără termen și „Fără proiect” la urmă) */
function grupuriColab(desch) {               // desch e deja ordonat: urgente, fixate, apoi după termen
  const sus = desch.filter(t => t.prio === 'Urgent' || t.fixat), m = new Map();
  for (const t of desch) {
    if (t.prio === 'Urgent' || t.fixat) continue;
    const pr = proiectColab(t), k = t.pid != null ? t.pid : t.proiect || '';
    if (!m.has(k)) m.set(k, { k, cod: pr.cod, nume: pr.nume, ts: [] });
    m.get(k).ts.push(t);
  }
  const g = [...m.values()].map(x => Object.assign(x, { t0: (x.ts.find(t => t.termen) || {}).termen || '9999' }))
    .sort((a, b) => (!a.k - !b.k) || (a.t0 < b.t0 ? -1 : a.t0 > b.t0 ? 1 : (a.cod || a.nume).localeCompare(b.cod || b.nume, 'ro', { numeric: true })));
  return sus.length ? [{ sus: true, ts: sus }, ...g] : g;
}
function vColab() {                                   // VIEWS.colab (VIEWS se definește în app.js, după acest fișier)
  const c = colab.c || {}, a = azi(), fx = new Set(colab.fix);
  const ts = colab.sarcini.map(t => Object.assign({}, t, { fixat: fx.has(t.id) }));
  const desch = urgenteSus(fixateSus(ts.filter(t => t.stare !== 'Finalizat').sort((x, y) => (x.termen || '9999') < (y.termen || '9999') ? -1 : 1))), fin = ts.filter(t => t.stare === 'Finalizat');
  const ultima = id => colab.prop.find(p => p.tid === id);
  const rand = (t, inGrup) => {
    const z = t.termen && t.stare !== 'Finalizat' ? dif(a, t.termen) : null, p = ultima(t.id), nou = colab.noi.has(t.id) && t.stare !== 'Finalizat';
    const zl = z == null ? '' : z < 0 ? `<div class="zl rd">întârziată ${-z} ${-z === 1 ? 'zi' : 'zile'}</div>` : z === 0 ? '<div class="zl or">azi</div>' : `<div class="zl ${z <= 7 ? 'am' : ''}">${z} ${z === 1 ? 'zi' : 'zile'}</div>`;
    const recent = p && p.status !== 'nou' && p.decis && dif(p.decis.slice(0, 10), a) <= 14;
    const nota = p && p.status === 'nou' ? `<div class="cb-n am">Propus de tine: ${textPropunere(p).join(' · ')} · <b>în așteptarea validării</b> <button class="lnk" data-act="colabAnuleaza" data-id="${p.id}">Anulează</button></div>`
      : recent ? `<div class="cb-n ${p.status === 'aprobat' ? 'gr' : 'rd'}"><span class="st">${p.status === 'aprobat' ? 'Aprobat' : 'Respins'}</span> pe ${fmt(p.decis.slice(0, 10))}: ${textPropunere(p).join(' · ')}</div>` : '';
    const pr = proiectColab(t), rest = [inGrup ? '' : pr.nume, t.cat].filter(Boolean).join(' · ');
    const linie = (pr.cod && !inGrup ? `<span class="cod">${esc(pr.cod)}</span>${rest ? ' · ' : ''}` : '') + esc(rest);
    const pin = t.stare === 'Finalizat' ? '' : `<button class="rb pin ${t.fixat ? 'on' : ''}" data-act="colabFixeaza" data-id="${t.id}" title="${t.fixat ? 'Desprinde (nu mai stă sus)' : 'Fixează sus în listă (doar pentru tine)'}">${ICON.pin}</button>`;
    return `<div class="cb ${t.stare === 'Finalizat' ? 'fin' : ''} ${t.fixat && t.stare !== 'Finalizat' ? 'fixat' : ''} ${nou ? 'nou' : ''} ${t.prio === 'Urgent' && t.stare !== 'Finalizat' ? 'urg' : ''}">
      <div class="cb-m"><div class="cb-t"><span class="tn">${esc(t.nume)}</span>${nou ? '<i class="cb-nou">nouă</i>' : ''}
        ${linie ? `<div class="sline">${linie}</div>` : ''}${t.obs ? `<div class="cb-o">${esc(t.obs)}</div>` : ''}</div>
        <div class="cb-p">${t.prio ? `<span class="pr ${CL_PRIO[t.prio] || ''}"><i>${SIM_PRIO[t.prio] || '•'}</i>${esc(t.prio)}</span>` : '<span class="mut2">—</span>'}</div>
        <div class="cb-s"><span class="chip ${clColab(t)}">${esc(stareColab(t))}</span>${t.stare !== 'Finalizat' ? `<div class="mbar" title="Progres ${t.proc}%"><i style="width:${t.proc}%"></i></div><small>${t.proc}%</small>` : ''}</div>
        <div class="cb-d">${t.termen ? `<span class="${z != null && z < 0 ? 'late' : ''}">${dataScurta(t.termen)}</span>${zl}` : t.dupa ? `<span class="dep-a" title="Începe după ${esc(t.dupa)}">așteaptă</span><div class="zl">după ${esc(t.dupa)}</div>` : '<span class="mut2">fără termen</span>'}</div>
        <div class="cb-a">${eSarcinaAntem(t) && t.pid ? butonAntem(t.pid, 'sm') : ''}${p && p.status === 'nou' ? '' : `<button class="btn sm" data-act="colabPropune" data-id="${t.id}">Propune o modificare</button>`}${pin}</div></div>${nota}</div>`;
  };
  const perm = 'Notification' in window ? Notification.permission : 'nu';
  return `<header class="ph"><div><h1>Sarcinile mele</h1><div class="sub">${esc(c.nume || '')} · ${desch.length} ${desch.length === 1 ? 'deschisă' : 'deschise'}${fin.length ? ` · ${fin.length} finalizate` : ''}${colab.salvat ? ` · actualizat ${esc(cand(colab.salvat))}` : ''}</div></div>
    ${perm === 'default' ? '<button class="btn sm cb-notif" data-act="colabNotif" title="Notificare pe ecran când ți se dă o sarcină nouă sau primești un mesaj, cât aplicația e deschisă">Activează notificările</button>' : ''}</header>
  ${mesajeColabHTML()}
  <p class="hint cb-hint">Propui starea, progresul sau o observație; modificarea intră după ce o validează Dorin. Cu pinul fixezi o sarcină sus în listă (doar pentru tine).${perm === 'denied' ? ' Notificările pe ecran sunt blocate din setările browserului.' : ''}</p>
  ${desch.length ? grupuriColab(desch).map(g => `<section class="cbg"><div class="cbg-h">${g.sus ? '<b>Urgente și fixate</b>' : `${g.cod ? `<span class="cod">${esc(g.cod)}</span>` : ''}<b>${esc(g.nume || 'Fără proiect')}</b>`}<small>${g.ts.length}</small></div>
    <div class="cbl">${g.ts.map(t => rand(t, !g.sus)).join('')}</div></section>`).join('') : '<div class="cbl"><div class="empty">Nu ai sarcini deschise.</div></div>'}
  ${fin.length ? `<button class="btn sm ghost" data-act="colabFin">${colab.fin ? 'Ascunde sarcinile finalizate' : `Arată sarcinile finalizate (${fin.length})`}</button>${colab.fin ? `<div class="cbl" style="margin-top:10px">${fin.map(t => rand(t, false)).join('')}</div>` : ''}` : ''}`;
};
async function colabPropune(el) {
  const t = colab.sarcini.find(x => x.id === el.dataset.id); if (!t || !colab.c) return;
  const f = t.flux ? FLUX[t.flux] : null;
  const opt = f ? f.stadii.map(v => `<option value="${esc(v)}" ${v === t.stadiu ? 'selected' : ''}>${esc(stadiuTxt(v))}</option>`).join('') : STARI.map(s => `<option ${s === t.stare ? 'selected' : ''}>${s}</option>`).join('');
  const fixLa = v => f && f.editabil && !f.editabil.includes(v || '') ? f.procent[v || ''] : null;   // avize: progres fix în afară de „în lucru” și „trimis”
  setTimeout(() => {
    const r = $('#cpProc'), o = $('#cpProcV'), st = $('#cpStare'); if (!r || !o) return;
    let liber = +r.value;
    const implicit = v => !f || !f.editabil || r.dataset.atins ? liber : v === t.stadiu ? t.proc : f.procent[v || ''];   // avize: până mută cursorul, procentul stadiului
    const pune = () => { const x = st ? fixLa(st.value) : null; r.disabled = x != null; r.value = x != null ? x : implicit(st ? st.value : ''); o.textContent = r.value + '%'; const n = $('#cpProcN'); if (n) n.hidden = x == null; };
    r.oninput = () => { liber = +r.value; r.dataset.atins = '1'; o.textContent = r.value + '%'; };
    if (st) st.onchange = pune; pune();
  }, 30);
  const r = await intreaba('Propune o modificare', `<p class="mut">${esc(t.nume)}<br><small>${esc(t.proiect)}</small></p>
    <form class="f" onsubmit="return false"><label>${f ? 'Stadiu ' + (t.flux === 'aviz' ? 'aviz' : 'specialitate') : 'Stare'}</label><select class="in" id="cpStare">${opt}</select>
    <label>Progres <b id="cpProcV">${t.proc}%</b> <small id="cpProcN" class="mut" hidden>fix la acest stadiu</small></label><input type="range" id="cpProc" min="0" max="100" step="5" value="${t.proc}" class="prange">
    <label>Observație (opțional)</label><textarea class="in" id="cpObs" rows="3" placeholder="ex. am predat planșele, aștept semnătura"></textarea></form>
    <p class="note">Modificarea intră după ce o validează Dorin.</p>`, [['ok', 'Trimite spre validare', 'pri'], ['nu', 'Renunță']]);
  if (r !== 'ok') return;
  const vs = ($('#cpStare') || {}).value, proc = +(($('#cpProc') || {}).value), obs = (($('#cpObs') || {}).value || '').trim();
  const nou = {};
  if (f ? vs !== t.stadiu : vs !== t.stare) { if (f) nou.stadiu = vs; else nou.stare = vs; }
  const atins = !!(($('#cpProc') || {}).dataset || {}).atins;
  if (!isNaN(proc) && proc !== t.proc && fixLa(f ? vs : '') == null && (!(f && f.editabil) || atins)) nou.proc = proc;   // avize: progresul doar dacă l-a mutat
  if (obs) nou.obs = obs.slice(0, 1000);
  if (!Object.keys(nou).length) return toast('Nu ai schimbat nimic.', 'err');
  try {
    await nor.db.collection('propuneri').add({ uid: nor.user.uid, email: nor.user.email || '', nume: colab.c.nume, tid: t.id, sarcina: t.nume, proiect: t.proiect, flux: t.flux || '',
      la: acum(), status: 'nou', vechi: { stare: t.stare, stadiu: t.stadiu || '', proc: t.proc }, nou });
    toast('Am trimis propunerea spre validare.');
  } catch (e) { toast('Nu am putut trimite propunerea (' + (e.code || e.message) + ').', 'err'); }
}
async function colabAnuleaza(el) {
  try { await nor.db.doc('propuneri/' + el.dataset.id).delete(); toast('Am anulat propunerea.'); }
  catch (e) { toast('Nu am putut anula propunerea (' + (e.code || e.message) + ').', 'err'); }
}

/* --- validarea (Dorin) */
const esteValidator = () => MOD === 'editor' && nor.user && VALIDATORI.includes((nor.user.email || '').toLowerCase());
function opresteValidari() { if (val.unsub) val.unsub(); val.unsub = null; val.lista = []; val.gata = false; }
function aboneazaValidari() {
  opresteValidari(); if (!esteValidator()) return renderValidari();
  let primul = true;
  val.unsub = nor.db.collection('propuneri').where('status', '==', 'nou').onSnapshot(q => {
    const vechi = new Set(val.lista.map(x => x.id));
    val.lista = q.docs.map(d => Object.assign({ id: d.id }, d.data())).sort((x, y) => x.la < y.la ? -1 : 1);
    const noi = val.lista.filter(x => !vechi.has(x.id));
    if (!primul && noi.length) {
      toast(`${noi[0].nume} propune o modificare la „${noi[0].sarcina}”`, '', ['Vezi', deschideValidari]);
      if ('Notification' in window && Notification.permission === 'granted' && (document.hidden || !document.hasFocus())) {
        try { const n = new Notification('Proiecte HH · de validat', { body: noi.map(x => `${x.nume}: ${x.sarcina}`).join('\n'), icon: 'icon-192.png', tag: 'proiecte-hh-validari' }); n.onclick = () => { window.focus(); deschideValidari(); n.close(); }; } catch (e) {}
      }
    }
    primul = false; val.gata = true; renderValidari();
    if ($('#modal') && !$('#modal').hidden && $('#modal .vl')) deschideValidari();
  }, e => { console.warn('validari', e.code || e); renderValidari(); });
}
function renderValidari() {
  const b = $('#valid'); if (!b) return;
  const v = esteValidator(), np = v && val.gata ? val.lista.length : 0, nc = v ? cereriStergere().length : 0, n = np + nc;
  b.hidden = !(v && n > 0); if (b.hidden) return;
  b.innerHTML = `${ICON.sarcini}<span>De validat</span><em>${n}</em>`;
  b.title = [nc && `${nc} ${nc === 1 ? 'cerere' : 'cereri'} de ștergere`, np && `${np} ${np === 1 ? 'propunere' : 'propuneri'} de la colaboratori`].filter(Boolean).join(' · ');
}
function deschideValidari() {
  if (!esteValidator()) return;
  const L = val.lista, C = cereriStergere();
  const cereri = C.map(({ tip, x }) => {
    const a = `data-tip="${tip}" data-id="${x.id}"`;
    return `<div class="vp vp-del"><div class="nv-h"><b>${esc(x.stergere.nume || 'Cineva')}</b><span>${esc(cand(x.stergere.la))}</span></div>
      <div class="vp-t" data-act="stDeschide" ${a}>${titluSterg(tip, x)}</div>
      <ul><li>cere ștergerea ${esc(ceSeSterge(tip, x))}</li></ul>
      <div class="vp-a"><button class="btn sm danger" data-act="stAproba" ${a}>Aprobă ștergerea</button><button class="btn sm" data-act="stRespinge" ${a}>Respinge</button></div></div>`;
  }).join('');
  mesaj('De validat', `<p class="mut">Cererile de ștergere de la ceilalți editori și modificările propuse de colaboratori. Intră în date doar după ce le aprobi.</p>
    <div class="vl">${cereri}${L.length ? L.map(p => {
      const t = S.sarcini.find(x => x.id === p.tid), f = t && flux(t);
      const schimbat = t && (f ? (t[f.k] || '') !== (p.vechi || {}).stadiu : t.stare !== (p.vechi || {}).stare);
      return `<div class="vp"><div class="nv-h"><b>${esc(p.nume)}</b><span>${esc(cand(p.la))}</span></div>
        <div class="vp-t" ${t ? `data-act="valFisa" data-id="${t.id}"` : ''}>${esc(p.sarcina)} <small>${esc(p.proiect || '')}</small></div>
        <ul>${textPropunere(p, true).map(x => `<li>${x}</li>`).join('')}</ul>
        ${!t ? '<p class="note">Sarcina nu mai există.</p>' : schimbat ? `<p class="note">Atenție: între timp starea sarcinii s-a schimbat (acum: ${esc(f ? stadiuTxt(t[f.k]) : t.stare)}).</p>` : ''}
        <div class="vp-a">${t ? `<button class="btn sm pri" data-act="valAproba" data-id="${p.id}">Aprobă</button>` : ''}<button class="btn sm" data-act="valRespinge" data-id="${p.id}">Respinge</button></div></div>`;
    }).join('') : C.length ? '' : '<div class="empty">Nimic de validat.</div>'}</div>`, [['ok', 'Închide', 'pri']]);
}
async function valDecide(el, aprob) {
  const p = val.lista.find(x => x.id === el.dataset.id); if (!p) return;
  if (aprob) {
    const t0 = S.sarcini.find(x => x.id === p.tid); if (!t0) return toast('Sarcina nu mai există.', 'err');
    const n = p.nou || {};
    modifica(S => {
      const t = S.sarcini.find(x => x.id === p.tid); if (!t) return;
      const f = flux(t);
      if (n.stadiu != null && f) setStadiu(t, n.stadiu, f);
      else if (n.stare) { if (n.stare === 'Finalizat' && t.stare !== 'Finalizat') t.fin = azi(); if (n.stare !== 'Finalizat') delete t.fin; t.stare = n.stare; }
      if (n.proc != null && t.stare !== 'Finalizat') t.proc = n.proc;
      if (n.obs) t.obs = (t.obs ? t.obs + '\n' : '') + `${p.nume} (${fmt(azi())}): ${n.obs}`;
    });
  }
  try { await nor.db.doc('propuneri/' + p.id).update({ status: aprob ? 'aprobat' : 'respins', decis: acum(), decisDe: nor.user.email || '' }); toast(aprob ? 'Am aprobat modificarea.' : 'Am respins propunerea.'); }
  catch (e) { toast('Nu am putut salva decizia (' + (e.code || e.message) + ').', 'err'); }
}

/* =====================================================================
   MESAJE — editorii scriu responsabililor despre un proiect sau o sarcină; destinatarul vede mesajul
   ca notificare (insigna „Mesaje”, anunț pe ecran și notificarea sistemului cât aplicația e deschisă,
   iar la următoarea deschidere, dacă era închisă) și poate răspunde. Colaboratorii scriu doar editorilor.
   mesaje/<auto>  { de, deEmail, deNume, catre, catreNume, pid, proiect, cod, pnume, tid, sarcina, text, la, citit: '' | iso, raspunsLa }
   ===================================================================== */
// potrivire: cuvintele care trebuie să apară în numele din lista de responsabili, ca sarcinile lui să-i fie atribuite
const EDITORI_CONTURI = [
  { uid: 'yLty755U1KNSSyVdXolvaJdh6Ex2', email: 'dragoi.dorin@gmail.com', nume: 'Dorin', potrivire: ['dorin', 'dragoi'] },
  { uid: 'CuSyTujbtacCcC3Q8QDn7dGNMzZ2', email: 'ciprian@hison.ro', nume: 'Ciprian', potrivire: ['ciprian'] },
  { uid: 'WdNiQfezrfY6GCarAqUE2V5LD5y1', email: 'elena@hison.ro', nume: 'Elena', potrivire: ['elena', 'hison'] }
];
const TEXT_MAX = 2000;
const msg = { primite: [], trimise: [], unsubP: null, unsubT: null, gata: false, evid: new Set() };   // evid: necitite la deschiderea panoului (rămân evidențiate cât e deschis)
const conturiMesaje = () => [...EDITORI_CONTURI.map(e => Object.assign({ rol: 'editor', resp: [] }, e)),
  ...COLABORATORI.filter(c => c.uid && !c.uid.startsWith('__')).map(c => Object.assign({ rol: 'colab' }, c))];
function contDupaResp(n) {                                // contul din aplicație al unui nume din lista de responsabili
  if (!n) return null;
  const k = cheieText(n), cuv = k.split(' '), L = conturiMesaje();
  return L.find(c => (c.resp || []).some(r => r === n || cheieText(r) === k)) || L.find(c => c.potrivire && c.potrivire.every(w => cuv.includes(w))) || null;
}
const numeMeu = () => MOD === 'colab' && colab.c ? colab.c.nume : ((EDITORI_CONTURI.find(e => nor.user && e.uid === nor.user.uid) || {}).nume || numeEditor(nor.user && nor.user.email));
const necititeM = () => msg.primite.filter(m => !m.citit);
const dupaLa = (a, b) => a.la < b.la ? 1 : a.la > b.la ? -1 : 0;

function opresteMesaje() {
  for (const k of ['unsubP', 'unsubT']) { if (msg[k]) msg[k](); msg[k] = null; }
  msg.primite = []; msg.trimise = []; msg.gata = false;
  renderMesaje();
}
function aboneazaMesaje() {
  opresteMesaje();
  if (!ONLINE || !nor.user || MOD === 'anon') return;
  const eu = nor.user.uid;
  let primul = true;
  msg.unsubP = nor.db.collection('mesaje').where('catre', '==', eu).onSnapshot(q => {
    const vechi = new Set(msg.primite.map(x => x.id));
    msg.primite = q.docs.map(d => Object.assign({ id: d.id }, d.data())).sort(dupaLa);
    const noi = msg.primite.filter(x => !x.citit && !vechi.has(x.id));
    if (primul) {                                          // mesaje sosite cât aplicația a fost închisă
      const n = noi.length;
      if (n && MOD !== 'colab') setTimeout(() => toast(`Ai ${n === 1 ? 'un mesaj necitit' : n + ' mesaje necitite'}`, '', ['Vezi', deschideMesaje]), 1200);   // colaboratorii le văd sus, în „Sarcinile mele”
    } else if (noi.length) anuntaMesaje(noi);
    primul = false; msg.gata = true;
    renderMesaje(); reimprospateazaMesaje();
    if (MOD === 'colab') render();
  }, e => { console.warn('mesaje', e.code || e); msg.gata = false; renderMesaje(); });
  msg.unsubT = nor.db.collection('mesaje').where('de', '==', eu).onSnapshot(q => {
    msg.trimise = q.docs.map(d => Object.assign({ id: d.id }, d.data())).sort(dupaLa);
    reimprospateazaMesaje();
  }, e => console.warn('mesaje trimise', e.code || e));
}
function renderMesaje() {
  const b = $('#mesg'); if (!b) return;
  const viz = ONLINE && !!nor.user && MOD !== 'anon' && msg.gata;
  b.hidden = !viz;
  const n = viz ? necititeM().length : 0;
  if (ONLINE && !/^Raport /.test(document.title)) document.title = (n ? `(${n}) ` : '') + 'Proiecte HH';   // numărul se vede și pe fila din browser (nu în timpul tipăririi)
  if (!viz) return;
  b.classList.toggle('are', n > 0);
  b.title = n ? `${n} ${n === 1 ? 'mesaj necitit' : 'mesaje necitite'}` : MOD === 'colab' ? 'Mesajele primite și răspunsurile tale' : 'Mesajele către responsabili și răspunsurile lor';
  b.innerHTML = `${ICON.mesaj}<span>Mesaje</span>${n ? `<em>${n}</em>` : ''}`;
}
function anuntaMesaje(noi) {
  const x = noi[0], scurt = s => s.length > 90 ? s.slice(0, 90) + '…' : s;
  toast(noi.length === 1 ? `Mesaj de la ${x.deNume}: ${scurt(x.text)}` : `${noi.length} mesaje noi`, '', ['Vezi', deschideMesaje]);
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  if (!document.hidden && document.hasFocus()) return;                       // aplicația e în față: ajunge anunțul din colț
  try {
    const ctx = [x.cod || x.pnume || x.proiect, x.sarcina].filter(Boolean).join(' · ');
    const n = new Notification(noi.length === 1 ? `Proiecte HH · mesaj de la ${x.deNume}` : `Proiecte HH · ${noi.length} mesaje noi`,
      { body: noi.length === 1 ? (ctx ? ctx + '\n' : '') + x.text.slice(0, 240) : noi.slice(0, 4).map(y => `${y.deNume}: ${y.text.slice(0, 70)}`).join('\n'), icon: 'icon-192.png', tag: 'proiecte-hh-mesaje', requireInteraction: true });
    n.onclick = () => { window.focus(); deschideMesaje(); n.close(); };
  } catch (e) { console.warn(e); }
}
function marcheazaCitite(lista) {
  const L = lista.filter(m => !m.citit); if (!L.length) return;
  const la = acum(), b = nor.db.batch();
  for (const m of L) { m.citit = la; b.update(nor.db.doc('mesaje/' + m.id), { citit: la }); }
  renderMesaje();
  b.commit().catch(e => console.warn('mesaje citit', e.code || e));
}

/* contextul mesajului: proiectul (codul portocaliu) și sarcina; editorii îl pot deschide */
function ctxMesaj(m, faraClick) {
  if (!m.proiect && !m.sarcina) return '';
  const cl = !faraClick && MOD === 'editor' && ((m.tid && S.sarcini.some(t => t.id === m.tid)) || (m.pid && proiectDupaId(m.pid)));
  const pr = m.cod != null ? `${m.cod ? `<span class="cod">${esc(m.cod)}</span>` : ''}${esc(m.pnume || '')}` : esc(m.proiect || '');
  return `<div class="ms-c ${cl ? 'cl' : ''}" ${cl ? `data-act="msgCtx" data-id="${m.id}"` : ''}>${pr || '<span class="mut2">fără proiect</span>'}${m.sarcina ? `<span class="ms-s">${esc(m.sarcina)}</span>` : ''}</div>`;
}
function cardMesaj(m, opt) {
  const primit = nor.user && m.catre === nor.user.uid, nou = primit && (!m.citit || msg.evid.has(m.id)), toate = [...msg.primite, ...msg.trimise];
  const orig = m.raspunsLa && toate.find(x => x.id === m.raspunsLa);
  const stare = primit ? '' : m.citit ? `<span class="ms-v ok">✓ Văzut ${esc(cand(m.citit))}</span>` : `<span class="ms-v">Nevăzut încă</span><button class="lnk" data-act="msgRetrage" data-id="${m.id}" title="Șterge mesajul; destinatarul nu-l mai vede">Retrage</button>`;
  return `<div class="ms ${primit ? 'in' : 'out'} ${nou ? 'nou' : ''}">
    <div class="nv-h"><b>${primit ? esc(m.deNume || 'Cineva') : `Tu <span class="ms-sg">→</span> ${esc(m.catreNume || '')}`}</b><span>${esc(cand(m.la))}</span>${nou ? '<i>nou</i>' : ''}</div>
    ${ctxMesaj(m)}
    ${orig ? `<div class="ms-q">Răspuns la: „${esc(orig.text.length > 90 ? orig.text.slice(0, 90) + '…' : orig.text)}”</div>` : ''}
    <div class="ms-t">${esc(m.text)}</div>
    <div class="ms-f">${primit ? `${opt && opt.citit && !m.citit ? `<button class="btn sm" data-act="msgCitit" data-id="${m.id}">Am citit</button>` : ''}<button class="btn sm ${opt && opt.citit ? 'pri' : ''}" data-act="msgRaspunde" data-id="${m.id}">Răspunde</button>` : stare}</div></div>`;
}
let msgPanouDeschis = false;
function deschideMesaje(reimprospatare) {
  if (!ONLINE || !nor.user || MOD === 'anon') return;
  if (reimprospatare !== true) msg.evid = new Set();
  necititeM().forEach(m => msg.evid.add(m.id));
  const L = [...msg.primite, ...msg.trimise].sort(dupaLa).slice(0, 80);
  const perm = 'Notification' in window ? Notification.permission : 'nu', ed = MOD === 'editor';
  const sy = $('#modal .ml') ? $('#modal .ml').scrollTop : 0;
  msgPanouDeschis = true;
  intreaba('Mesaje', `
    <div class="ml-top"><p class="mut">${ed ? 'Mesajele trimise responsabililor și răspunsurile lor' : 'Mesajele primite despre proiecte și răspunsurile tale'}, cele mai noi primele.</p>
      ${ed ? `<button class="btn sm pri" data-act="msgNou">${ICON.plus}Mesaj nou</button>` : ''}</div>
    ${perm === 'default' ? '<div class="nv-perm"><span>Vrei notificare pe ecran când primești un mesaj, cât aplicația e deschisă (și minimizată)?</span><button class="btn sm pri" data-act="msgPermisiune">Activează</button></div>' : ''}
    ${perm === 'denied' ? '<p class="note">Notificările pe ecran sunt blocate pentru această pagină din setările browserului.</p>' : ''}
    <div class="nvl ml">${L.length ? L.map(m => cardMesaj(m)).join('') : `<div class="empty">${ed ? 'Niciun mesaj deocamdată. Scrie-le responsabililor din fișa proiectului sau a sarcinii, ori cu „Mesaj nou”.' : 'Niciun mesaj deocamdată.'}</div>`}</div>`,
    [['ok', 'Închide', 'pri']], 'lat').then(() => { if ($('#modal').hidden || !$('#modal .ml')) msgPanouDeschis = false; });
  const ml = $('#modal .ml'); if (ml) ml.scrollTop = sy;
  marcheazaCitite(msg.primite);
}
function reimprospateazaMesaje() {                         // panoul deschis se actualizează când sosește ceva
  if (msgPanouDeschis && $('#modal .ml') && !$('#modal').hidden) deschideMesaje(true);
}
async function msgPermisiune() {
  try { const r = await Notification.requestPermission(); toast(r === 'granted' ? 'Notificările pe ecran sunt active.' : 'Notificările pe ecran nu au fost permise.', r === 'granted' ? '' : 'err'); }
  catch (e) { toast('Browserul nu permite notificări.', 'err'); }
  deschideMesaje();
}
function msgCtx(el) {
  const m = [...msg.primite, ...msg.trimise].find(x => x.id === el.dataset.id); if (!m || MOD !== 'editor') return;
  inchideModal('ok');
  if (m.tid && S.sarcini.some(t => t.id === m.tid)) deschideFisaT(m.tid);
  else if (m.pid && proiectDupaId(m.pid)) deschideFisa(m.pid, null);
}
async function msgRetrage(el) {
  const m = msg.trimise.find(x => x.id === el.dataset.id); if (!m) return;
  if (m.citit) return toast('Mesajul a fost deja văzut.', 'err');
  try { await nor.db.doc('mesaje/' + m.id).delete(); toast('Am retras mesajul.'); }
  catch (e) { toast('Nu am putut retrage mesajul (' + (e.code || e.message) + ').', 'err'); }
}
function msgCitit(el) { const m = msg.primite.find(x => x.id === el.dataset.id); if (m) { marcheazaCitite([m]); if (MOD === 'colab') render(); } }

/* scrierea unui mesaj (editori): destinatarii sunt conturile din aplicație, cu responsabilii proiectului primii */
function destinatariProiect(pid) {
  const eu = nor.user.uid, ts = pid ? S.sarcini.filter(t => t.proiect === pid && deschisa(t)) : [];
  const L = conturiMesaje().filter(c => c.uid !== eu).map(c => ({ c, n: ts.filter(t => (contDupaResp(t.resp) || {}).uid === c.uid).length }))
    .sort((a, b) => b.n - a.n || a.c.nume.localeCompare(b.c.nume, 'ro'));
  const faraCont = [...new Set(ts.map(t => t.resp).filter(r => r && !contDupaResp(r)))];
  return { L, faraCont };
}
function htmlDestinatari(pid, bifa) {
  const { L, faraCont } = destinatariProiect(pid);
  return L.map(x => `<label class="md"><input type="checkbox" value="${x.c.uid}" ${bifa.has(x.c.uid) ? 'checked' : ''}><span><b>${esc(x.c.nume)}</b>${x.n ? `<small>responsabil la ${x.n} ${x.n === 1 ? 'sarcină deschisă' : 'sarcini deschise'} din proiect</small>` : ''}</span></label>`).join('')
    + (faraCont.length ? `<p class="note md-f">Fără cont în aplicație: ${faraCont.map(esc).join(', ')}. Lor le poți scrie pe WhatsApp.</p>` : '');
}
function optSarciniMesaj(pid, tid) {
  if (!pid) return '<option value="">—</option>';
  const ts = S.sarcini.filter(t => t.proiect === pid), d = ts.filter(deschisa), f = ts.filter(t => !deschisa(t));
  const o = t => `<option value="${t.id}" ${t.id === tid ? 'selected' : ''}>${esc(t.nume)}${t.resp ? ' — ' + esc(t.resp) : ''}</option>`;
  return `<option value="">— proiectul în general —</option>${d.map(o).join('')}${f.length ? `<optgroup label="Finalizate">${f.map(o).join('')}</optgroup>` : ''}`;
}
async function mesajNou(o) {
  if (MOD !== 'editor' || !nor.user) return;
  if (ui.drawer && ui.drawer.dirty) return toast('Salvează întâi modificările din formular.', 'err');
  o = o || {};
  const eu = nor.user.uid, t0 = o.tid ? S.sarcini.find(x => x.id === o.tid) : null;
  const pid = t0 ? t0.proiect || '' : o.pid || '';
  const bifa = new Set();
  if (o.dest) o.dest.forEach(u => bifa.add(u));
  else if (t0) { const c = contDupaResp(t0.resp); if (c && c.uid !== eu) bifa.add(c.uid); }
  else if (pid) { const L = destinatariProiect(pid).L.filter(x => x.n); if (L.length === 1) bifa.add(L[0].c.uid); }
  const pr = S.proiecte.filter(p => p.faza !== 'Finalizat' || p.id === pid);
  setTimeout(() => {
    const sp = $('#mPr'), ss = $('#mSc'), sd = $('#mDest'), tx = $('#mTxt'); if (!sp) return;
    const bifati = () => new Set($$('#mDest input:checked').map(i => i.value));
    sp.onchange = () => { const b = bifati(); ss.innerHTML = optSarciniMesaj(sp.value, ''); ss.disabled = !sp.value; sd.innerHTML = htmlDestinatari(sp.value, b); };
    ss.onchange = () => { const t = S.sarcini.find(x => x.id === ss.value), c = t && contDupaResp(t.resp); if (c && c.uid !== eu) { const i = sd.querySelector(`input[value="${c.uid}"]`); if (i) i.checked = true; } };
    if (tx) { if (o.text) tx.value = o.text; tx.focus(); }
  }, 30);
  const r = await intreaba('Mesaj către responsabili', `<form class="f" onsubmit="return false">
      <label>Către</label><div class="mdest" id="mDest">${htmlDestinatari(pid, bifa)}</div>
      <div class="r2"><div><label>Proiect</label><select class="in" id="mPr"><option value="">— fără proiect —</option>${pr.map(p => `<option value="${p.id}" ${p.id === pid ? 'selected' : ''}>${esc([p.cod, p.nume].filter(Boolean).join(' · '))}</option>`).join('')}</select></div>
        <div><label>Sarcina</label><select class="in" id="mSc" ${pid ? '' : 'disabled'}>${optSarciniMesaj(pid, t0 ? t0.id : '')}</select></div></div>
      <label>Mesaj</label><textarea class="in" id="mTxt" rows="5" maxlength="${TEXT_MAX}" placeholder="ex. Te rog să trimiți planșele pentru aviz până vineri."></textarea></form>
    <p class="note">Destinatarul vede mesajul ca notificare în Proiecte HH și îți poate răspunde. Ctrl+Enter trimite.</p>`, [['ok', 'Trimite', 'pri'], ['nu', 'Renunță']], 'lat');
  if (r !== 'ok') return;
  const dest = $$('#mDest input:checked').map(i => i.value), p = proiectDupaId(($('#mPr') || {}).value || ''), t = S.sarcini.find(x => x.id === (($('#mSc') || {}).value || ''));
  const text = (($('#mTxt') || {}).value || '').trim();
  if (!dest.length || !text) {                              // păstrez ce a scris: redeschid cu textul și alegerile lui
    toast(!dest.length ? 'Alege cel puțin un destinatar.' : 'Mesajul e gol.', 'err');
    return mesajNou({ pid: p ? p.id : '', tid: t ? t.id : '', text, dest });
  }
  return trimiteMesaje(dest.map(uid => ({ catre: uid, catreNume: (conturiMesaje().find(c => c.uid === uid) || {}).nume || '' })), {
    pid: p ? p.id : '', proiect: p ? [p.cod, p.nume].filter(Boolean).join(' · ') : '', cod: p ? p.cod || '' : '', pnume: p ? p.nume || '' : '',
    tid: t ? t.id : '', sarcina: t ? t.nume : '', text: text.slice(0, TEXT_MAX) });
}
async function trimiteMesaje(dest, m) {
  const b = nor.db.batch(), la = acum();
  for (const d of dest) b.set(nor.db.collection('mesaje').doc(), Object.assign({ de: nor.user.uid, deEmail: nor.user.email || '', deNume: numeMeu(), la, citit: '' }, m, d));
  try { await b.commit(); toast(dest.length === 1 ? `Am trimis mesajul către ${dest[0].catreNume}.` : `Am trimis mesajul către ${dest.length} persoane.`); return true; }
  catch (e) { toast('Nu am putut trimite mesajul (' + (e.code || e.message) + ').', 'err'); return false; }
}
async function msgRaspunde(el) {
  const m = msg.primite.find(x => x.id === el.dataset.id); if (!m) return;
  const dinPanou = msgPanouDeschis && !!$('#modal .ml');
  marcheazaCitite([m]);
  setTimeout(() => { const x = $('#mTxt'); if (x) x.focus(); }, 30);
  const r = await intreaba(`Răspuns către ${m.deNume}`, `<div class="ms in">${ctxMesaj(m, true)}<div class="ms-t">${esc(m.text)}</div></div>
    <form class="f" onsubmit="return false"><label>Răspunsul tău</label><textarea class="in" id="mTxt" rows="4" maxlength="${TEXT_MAX}"></textarea></form>
    <p class="note">Ctrl+Enter trimite.</p>`, [['ok', 'Trimite', 'pri'], ['nu', 'Renunță']], 'lat');
  const text = r === 'ok' ? (($('#mTxt') || {}).value || '').trim() : '';
  if (r === 'ok' && !text) toast('Răspunsul e gol.', 'err');
  if (text) await trimiteMesaje([{ catre: m.de, catreNume: m.deNume }], { pid: m.pid || '', proiect: m.proiect || '', cod: m.cod || '', pnume: m.pnume || '', tid: m.tid || '', sarcina: m.sarcina || '', text: text.slice(0, TEXT_MAX), raspunsLa: m.id });
  if (dinPanou) deschideMesaje(); else if (MOD === 'colab') render();
}

/* colaboratorii: mesajele necitite stau sus în „Sarcinile mele”, până le citesc sau le răspund */
function mesajeColabHTML() {
  const L = necititeM(); if (!L.length) return '';
  return `<section class="msb"><div class="msb-h">${ICON.mesaj}<b>${L.length === 1 ? 'Mesaj nou' : L.length + ' mesaje noi'}</b><button class="lnk" data-act="mesaje">Toate mesajele</button></div>
    <div class="msb-l">${L.map(m => cardMesaj(m, { citit: true })).join('')}</div></section>`;
}
