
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
  aboneazaNoutati();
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
    const inainte = nor.ultim;
    await b.commit();
    scrieJurnal(inainte, json, salvat);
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

/* =====================================================================
   NOUTĂȚI — jurnalul modificărilor, văzut doar de editori
   jurnal/<auto>  { la, de, nume, linii: [{ t, tip, id }] }   scris după fiecare salvare
   citit/<uid>    { la }                                       până unde a văzut fiecare editor
   ===================================================================== */
const EDITORI = { 'dragoi.dorin@gmail.com': 'Dorin', 'ciprian@hison.ro': 'Ciprian' };
const numeEditor = e => EDITORI[(e || '').toLowerCase()] || ((e || '').split('@')[0].replace(/^./, c => c.toUpperCase())) || 'Cineva';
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
    if (!!o.fixat !== !!p.fixat) L.push({ t: `${p.fixat ? 'a fixat sus' : 'a desprins'} ${cine}`, tip: 'p', id });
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
    if ((o.obs || '') !== (t.obs || '')) L.push({ t: `a modificat observațiile la sarcina ${cine}`, tip: 't', id });
    if (!!o.fixat !== !!t.fixat) L.push({ t: `${t.fixat ? 'a fixat sus' : 'a desprins'} sarcina ${cine}`, tip: 't', id });
  }
  for (const [id, t] of vt) if (!nt.has(id)) L.push({ t: `a șters sarcina „${t.nume}”${t.proiect && numeP(t.proiect) ? ` (${numeP(t.proiect)})` : ''}`, tip: '', id });
  const rv = v.registre || {}, rn = n.registre || {};
  for (const [k, et] of [['intrari', 'registrele de proiecte'], ['verificari', 'evidența verificărilor']]) {
    const a = ix(rv[k]), b = ix(rn[k]);
    const ad = [...b.keys()].filter(x => !a.has(x)).length, sterse = [...a.keys()].filter(x => !b.has(x)).length;
    const mod = [...b.keys()].filter(x => a.has(x) && JSON.stringify(a.get(x)) !== JSON.stringify(b.get(x))).length;
    const parti = [ad && `${ad} ${ad === 1 ? 'înregistrare adăugată' : 'înregistrări adăugate'}`, mod && `${mod} ${mod === 1 ? 'modificată' : 'modificate'}`, sterse && `${sterse} ${sterse === 1 ? 'ștearsă' : 'șterse'}`].filter(Boolean);
    if (parti.length) L.push({ t: `a lucrat în ${et}: ${parti.join(', ')}`, tip: '' });
  }
  if (JSON.stringify(v.liste) !== JSON.stringify(n.liste)) L.push({ t: 'a modificat listele (faze, categorii, responsabili sau șablonul)', tip: '' });
  return L.length > 25 ? [...L.slice(0, 24), { t: `și încă ${L.length - 24} modificări`, tip: '' }] : L;
}
function scrieJurnal(inainte, dupa, la) {
  if (!inainte || !nor.user) return;
  let linii;
  // ambele în forma curentă, ca să nu apară ca modificări conversiile automate ale datelor
  try { linii = diferente(normalizeaza(JSON.parse(inainte)), JSON.parse(dupa)); } catch (e) { return console.warn('jurnal', e); }
  if (!linii.length) return;
  nor.db.collection('jurnal').add({ la, de: nor.user.email || '', nume: numeEditor(nor.user.email), linii }).catch(e => console.warn('jurnal', e.code || e));
}
function aboneazaNoutati() {
  if (nou.unsub) { nou.unsub(); nou.unsub = null; }
  if (nou.unsubC) { nou.unsubC(); nou.unsubC = null; }
  nou.lista = []; nou.citit = ''; nou.gata = false;
  if (!nor.user) return renderNoutati();
  const eu = (nor.user.email || '').toLowerCase();
  let primul = true;
  nou.unsubC = nor.db.doc('citit/' + nor.user.uid).onSnapshot(s => { const x = s.exists && s.data().la; if (x && x > nou.citit) nou.citit = x; renderNoutati(); }, e => console.warn('citit', e.code || e));
  nou.unsub = nor.db.collection('jurnal').orderBy('la', 'desc').limit(100).onSnapshot(q => {
    const vazute = new Set(nou.lista.map(x => x.id));
    nou.lista = q.docs.map(d => Object.assign({ id: d.id }, d.data())).filter(x => (x.de || '').toLowerCase() !== eu && Array.isArray(x.linii));
    if (!primul) { const noi = nou.lista.filter(x => !vazute.has(x.id) && x.la > nou.citit); if (noi.length) anuntaNoutati(noi); }
    primul = false; nou.gata = true; renderNoutati();
  }, e => { console.warn('jurnal', e.code || e); nou.gata = false; renderNoutati(); });
}
const necitite = () => nou.lista.filter(x => x.la > nou.citit);
function renderNoutati() {
  const b = $('#nout'); if (!b) return;
  const vizibil = ONLINE && !RO && !!nor.user && nou.gata;
  b.hidden = !vizibil; if (!vizibil) return;
  const n = necitite().length;
  b.classList.toggle('are', n > 0);
  b.title = n ? `${n} ${n === 1 ? 'modificare nouă' : 'modificări noi'} făcute de alții` : 'Modificările făcute de alții';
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
  mesaj('Noutăți', `
    <p class="mut">Modificările făcute de ceilalți editori, cele mai noi primele.${perm === 'granted' ? ' Primești și notificare pe ecran cât aplicația e deschisă.' : ''}</p>
    ${perm === 'default' ? '<div class="nv-perm"><span>Vrei notificare pe ecran când cineva modifică ceva, cât aplicația e deschisă?</span><button class="btn sm pri" data-act="nvPermisiune">Activează</button></div>' : ''}
    ${perm === 'denied' ? '<p class="note">Notificările pe ecran sunt blocate pentru această pagină din setările browserului.</p>' : ''}
    <div class="nvl">${lista.length ? lista.map(x => `<div class="nv ${x.la > citit ? 'nou' : ''}"><div class="nv-h"><b>${esc(x.nume || 'Cineva')}</b><span>${esc(cand(x.la))}</span>${x.la > citit ? '<i>nou</i>' : ''}</div>
      <ul>${x.linii.map(l => `<li ${l.id && l.tip ? `data-act="nvDeschide" data-tip="${l.tip}" data-id="${esc(l.id)}" class="cl"` : ''}>${esc(l.t)}</li>`).join('')}</ul></div>`).join('')
      : '<div class="empty">Nicio modificare făcută de alții deocamdată.</div>'}</div>`, [['ok', 'Închide', 'pri']]);
  if (lista.length && lista[0].la > nou.citit) {
    nou.citit = lista[0].la; renderNoutati();
    nor.db.doc('citit/' + nor.user.uid).set({ la: lista[0].la }, { merge: true }).catch(e => console.warn('citit', e.code || e));
  }
}
function nvDeschide(el) {
  const id = el.dataset.id, tip = el.dataset.tip;
  if (tip === 'p' ? !proiectDupaId(id) : !S.sarcini.some(t => t.id === id)) return toast(tip === 'p' ? 'Proiectul nu mai există.' : 'Sarcina nu mai există.', 'err');
  inchideModal('ok');
  if (tip === 'p') deschideProiect(id); else deschideSarcina(id);
}
async function nvPermisiune() {
  try { const r = await Notification.requestPermission(); toast(r === 'granted' ? 'Notificările pe ecran sunt active.' : 'Notificările pe ecran nu au fost permise.', r === 'granted' ? '' : 'err'); }
  catch (e) { toast('Browserul nu permite notificări.', 'err'); }
  deschideNoutati();
}
