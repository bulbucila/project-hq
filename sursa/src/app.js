'use strict';
/* =====================================================================
   Project HQ — aplicație offline (un singur fișier HTML)
   Datele: fișierul „Project HQ - date.json” din folderul ales + copie în browser.
   ===================================================================== */

const STARI = ['Neînceput', 'În lucru', 'În așteptare', 'Finalizat'];
const PRIORITATI = ['Urgent', 'Ridicată', 'Medie', 'Scăzută', 'Suspendat'];
const FAZE_SPECIALE = ['Finalizat', 'Suspendat'];
const LUNI = ['ianuarie','februarie','martie','aprilie','mai','iunie','iulie','august','septembrie','octombrie','noiembrie','decembrie'];
const LUNI_SC = ['ian.','feb.','mar.','apr.','mai','iun.','iul.','aug.','sept.','oct.','nov.','dec.'];
const ZILE_L = ['duminică','luni','marți','miercuri','joi','vineri','sâmbătă'];
const FISIER = 'Project HQ - date.json';
const LS_DATE = 'projecthq.date', LS_META = 'projecthq.meta', LS_UI = 'projecthq.ui';
const ONLINE = typeof FIREBASE_CONFIG !== 'undefined' && !!FIREBASE_CONFIG;   // varianta online (Firebase)
let MOD = 'local';                                                               // local | editor | colab | anon
let RO = false;                                                                  // doar vizualizare (vizitatori neautentificați)
const NR_ZILE = 63;
const SABLON_IMPLICIT = [
  { nume: 'Documentație avize', cat: 'Avize și autorizații' },
  { nume: 'Planșe', cat: 'Avize și autorizații' },
  { nume: 'Memoriu tehnic', cat: 'PAC' },
  { nume: 'Planșe', cat: 'PAC' },
  { nume: 'Memoriu de arhitectură', cat: 'PTE' }
];

const CL_STARE = {'Neînceput':'c-gy','În lucru':'c-or','În așteptare':'c-am','Finalizat':'c-gr'};
/* Fluxuri cu stadii: sarcinile din categoria avizelor / a specialităților au un stadiu propriu,
   iar starea generală (termene, culori, rapoarte) se pune singură din stadiu. */
const FLUX = {
  aviz: { k: 'aviz', setare: 'catAvize', titlu: 'Avize și autorizații', et: 'aviz', filtru: 'avize', filtruTxt: 'Avize',
    stadii: ['', 'în lucru', 'trimis', 'pregătit', 'predat', 'depus', 'obținut'],          // predat = predat beneficiarului (dec. 2026: ordinea nouă)
    stare: { '': 'Neînceput', 'în lucru': 'În lucru', 'trimis': 'În așteptare', 'pregătit': 'În lucru', 'predat': 'Finalizat', 'depus': 'Finalizat', 'obținut': 'Finalizat' },
    dinStare: { 'Neînceput': '', 'În lucru': 'în lucru', 'În așteptare': 'trimis', 'Finalizat': 'predat' },
    procent: { '': 0, 'în lucru': 30, 'trimis': 60, 'pregătit': 90, 'predat': 90, 'depus': 95, 'obținut': 100 },
    editabil: ['în lucru', 'trimis'],                                                          // aici progresul se poate schimba; în rest e fix
    cl: { '': 'c-gy', 'în lucru': 'c-or', 'pregătit': 'c-bl', 'depus': 'c-am', 'trimis': 'c-am', 'obținut': 'c-tl', 'predat': 'c-gr' },
    rs: { '': 'gy', 'în lucru': 'or', 'pregătit': 'bl', 'depus': 'am', 'trimis': 'am', 'obținut': 'tl', 'predat': 'gr' },
    gata: ['predat', 'depus', 'obținut'], gataTxt: 'încheiate', final: 'predat', revenire: 'în lucru' },
  spec: { k: 'spec', setare: 'catSpec', titlu: 'Specialități', et: 'spec.', filtru: 'spec', filtruTxt: 'Specialități',
    stadii: ['', 'temă transmisă', 'în lucru', 'de verificat', 'observații', 'finalizat'],
    stare: { '': 'Neînceput', 'temă transmisă': 'În așteptare', 'în lucru': 'În așteptare', 'de verificat': 'În lucru', 'observații': 'În așteptare', 'finalizat': 'Finalizat' },
    dinStare: { 'Neînceput': '', 'În lucru': 'de verificat', 'În așteptare': 'în lucru', 'Finalizat': 'finalizat' },
    cl: { '': 'c-gy', 'temă transmisă': 'c-bl', 'în lucru': 'c-am', 'de verificat': 'c-or', 'observații': 'c-vi', 'finalizat': 'c-gr' },
    rs: { '': 'gy', 'temă transmisă': 'bl', 'în lucru': 'am', 'de verificat': 'or', 'observații': 'vi', 'finalizat': 'gr' },
    procent: { '': 0, 'temă transmisă': 10, 'în lucru': 40, 'de verificat': 70, 'observații': 80, 'finalizat': 100 },
    gata: ['finalizat'], gataTxt: 'finalizate', final: 'finalizat', revenire: 'de verificat' }
};
const FLUXURI = [FLUX.aviz, FLUX.spec];
const SPECIALITATI_IMPLICITE = ['Topografie', 'Studiu geotehnic', 'Rezistență', 'Instalații sanitare', 'Instalații termice și ventilare', 'Instalații electrice', 'Instalații gaze naturale'];
const stadiuTxt = v => v || 'neînceput';
/* registrele de proiecte: Ideal Proiect și HH Architects au numerotare comună; Arhis Design are numerotarea ei */
const REGISTRE = { HH: { titlu: 'HH Architects', pref: 'HH' }, IP: { titlu: 'Ideal Proiect', pref: 'IP' }, AD: { titlu: 'Arhis Design', pref: 'AD' } };
const familie = reg => reg === 'AD' ? 'AD' : 'HH';
const nrVal = s => { const m = String(s || '').match(/^(\d+(?:\.\d+)?)/); return m ? parseFloat(m[1]) : null; };
const CL_SIT = {'În lucru':'c-gr','În întârziere':'c-am','Depășit':'c-rd','Finalizat':'c-fin','Suspendat':'c-gy'};
const CL_SEMNAL = {'Întârziat':'c-rd','Azi':'c-or','În 7 zile':'c-am','Finalizat':'c-gr'};
const COL_PRIO = {'Urgent':'#ef4444','Ridicată':'#fb923c','Medie':'#fbbf24','Scăzută':'#8a8a8a','Suspendat':'#737373'};
const SIM_PRIO = {'Urgent':'●','Ridicată':'▲','Medie':'■','Scăzută':'▽','Suspendat':'‖'};   // cerc plin, triunghi plin sus, pătrat plin, triunghi gol jos, pauză
const CL_PRIO = {'Urgent':'p-urg','Ridicată':'p-rid','Medie':'p-med','Scăzută':'p-sca','Suspendat':'p-sus'};
const COL_STARE = {'Neînceput':'#818181','În lucru':'#ff9900','În așteptare':'#fbbf24','Finalizat':'#4ade80'};

const ICON = {
  ...HQ.ICON,   // pictogramele meniului: comun/comun.js
  gata:'<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3.2 8.6l3.1 3.1 6.5-7.2"/></svg>',
  edit:'<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M11.1 2.4l2.5 2.5-8.1 8.1-3.1.6.6-3.1z"/><path d="M9.6 3.9l2.5 2.5"/></svg>',
  mesaj:'<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3.75 2.25h8.5a1.5 1.5 0 0 1 1.5 1.5v5.5a1.5 1.5 0 0 1-1.5 1.5H7.3L4.25 13.4v-2.65h-.5a1.5 1.5 0 0 1-1.5-1.5v-5.5a1.5 1.5 0 0 1 1.5-1.5z"/><path d="M5.25 5.5h5.5M5.25 7.75h3.5"/></svg>',
  clopotel:'<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11.25V7a4 4 0 0 1 8 0v4.25l1.25 1.25H2.75z"/><path d="M6.5 14.25a1.6 1.6 0 0 0 3 0"/></svg>',
  pin:'<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round"><path d="M9.6 1.8l4.6 4.6-1.4.6-2.7 2.7.2 2.8-1.1 1.1-6.9-6.9 1.1-1.1 2.8.2 2.7-2.7z"/><path d="M5.6 10.4l-3.6 3.6"/></svg>',
  wa:'<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M8 1.9a6.1 6.1 0 0 0-5.3 9.1L1.9 14.1l3.2-.8A6.1 6.1 0 1 0 8 1.9z"/><path d="M5.9 5.4c.2-.4.6-.4.8 0l.5 1.1c.1.2 0 .4-.1.6l-.4.4c.3.7.9 1.3 1.6 1.6l.4-.4c.2-.1.4-.2.6-.1l1.1.5c.4.2.4.6 0 .8-.5.4-1.2.6-1.9.3A5.2 5.2 0 0 1 5.6 7.3c-.3-.7-.1-1.4.3-1.9z" fill="currentColor" stroke="none"/></svg>',
  cal:'<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="2" y="3" width="12" height="11" rx="1.5"/><path d="M2 6.5h12M5.5 1.5v3M10.5 1.5v3"/></svg>',
  cos:'<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 4h11M6.5 4V2.5h3V4M4 4l.7 9.2c0 .7.6 1.3 1.3 1.3h4c.7 0 1.3-.6 1.3-1.3L12 4M6.8 6.8v4.7M9.2 6.8v4.7"/></svg>',
  filtru:'<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M2.5 4h11M4.5 8h7M6.5 12h3"/></svg>',
  plus:'<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M8 3v10M3 8h10"/></svg>'
};

/* ---------------- utilitare ---------------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => s == null ? '' : String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const pad = n => String(n).padStart(2, '0');
const pct = x => x == null ? '' : Math.round(x * 100) + '%';
const acum = () => new Date().toISOString();

function azi() { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
function utc(s) { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); }
function dif(a, b) { return Math.round((utc(b) - utc(a)) / 864e5); }          // b − a, în zile
function plus(s, n) { const t = new Date(utc(s) + n * 864e5); return t.getUTCFullYear() + '-' + pad(t.getUTCMonth() + 1) + '-' + pad(t.getUTCDate()); }
function plusLuni(s, n) {                                                      // aceeași zi peste n luni (31 ian. + 1 lună = 28/29 feb.)
  const [y, m, d] = s.split('-').map(Number), t = m - 1 + n, ny = y + Math.floor(t / 12), nm = ((t % 12) + 12) % 12 + 1;
  return ny + '-' + pad(nm) + '-' + pad(Math.min(d, new Date(Date.UTC(ny, nm, 0)).getUTCDate()));
}
function zs(s) { return new Date(utc(s)).getUTCDay(); }                        // 0 = duminică
function fmt(s) { if (!s) return ''; const [y, m, d] = s.split('-'); return d + '.' + m + '.' + y; }
function fmtSc(s) { if (!s) return ''; const [y, m, d] = s.split('-').map(Number); return d + ' ' + LUNI_SC[m - 1] + ' ' + y; }
function fmtL(s) { const [y, m, d] = s.split('-').map(Number); return ZILE_L[zs(s)] + ', ' + d + ' ' + LUNI[m - 1] + ' ' + y; }
function valid(y, m, d) {
  const t = new Date(Date.UTC(y, m - 1, d));
  if (t.getUTCFullYear() !== y || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) return null;
  return y + '-' + pad(m) + '-' + pad(d);
}
/* '' = gol, null = nevalid */
function parseData(txt) {
  txt = (txt || '').trim().toLowerCase();
  if (!txt) return '';
  if (txt === 'azi') return azi();
  if (txt === 'mâine' || txt === 'maine') return plus(azi(), 1);
  let m = txt.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return valid(+m[1], +m[2], +m[3]);
  m = txt.match(/^(\d{1,2})[.\/\-\s](\d{1,2})(?:[.\/\-\s](\d{2,4}))?\.?$/);
  if (m) { let y = m[3] ? +m[3] : new Date().getFullYear(); if (y < 100) y += 2000; return valid(y, +m[2], +m[1]); }
  return null;
}

/* ---------------- stare ---------------- */
let S = null;
let meta = { sync: false, dirty: false, versiuneFisier: null, ultimaSalvare: null, ziBackup: null };
let ui = { view: 'panou', fs: { q: '', proiect: '', stare: 'deschise' }, fp: { q: '', f: 'active' }, fa: { q: '', f: 'toate', faza: '', resp: '' }, sort: {}, drawer: null, raportP: '', reg: 'HH', fr: { q: '', an: '' }, fv: { q: '', an: '', ver: '', neach: false }, vsel: [], vdata: '' };
const istoric = [];

function normalizeaza(d) {
  if (!d || typeof d !== 'object' || !Array.isArray(d.proiecte) || !Array.isArray(d.sarcini)) throw new Error('fișierul nu conține date Project HQ');
  d.versiune = d.versiune || 1;
  d.liste = Object.assign({ faze: [], categorii: [] }, d.liste || {});
  for (const f of FAZE_SPECIALE) if (!d.liste.faze.includes(f)) d.liste.faze.push(f);
  if (!Array.isArray(d.liste.sablon)) d.liste.sablon = SABLON_IMPLICIT.map(x => Object.assign({}, x));
  d.liste.sablon = d.liste.sablon.filter(x => x && typeof x.nume === 'string').map(x => ({ nume: x.nume, cat: x.cat || '' }));
  d.setari = Object.assign({ autor: '', firma: '', programStart: null, ascundeFinalizate: false, doarCuDate: false, waMod: 'app', raportSarcini: true, raportFinalizate: true, sablonLuni: 1 }, d.setari || {});
  for (const p of d.proiecte) { p.id = p.id || uid('p'); for (const k of ['cod','nume','loc','benef','tel','faza','prio','inceput','termen','obs','docs']) if (p[k] == null) p[k] = ''; }
  for (const t of d.sarcini) {
    t.id = t.id || uid('t');
    for (const k of ['nume','proiect','cat','prio','inceput','termen','ore','obs']) if (t[k] == null) t[k] = '';
    if (!STARI.includes(t.stare)) t.stare = 'Neînceput';
  }
  const om = d.setari.oameni;                                 // telefonul și grupul celor care nu mai sunt nici în listă, nici la sarcini nu se păstrează
  if (om) for (const n of Object.keys(om)) if (!(d.liste.responsabili || []).includes(n) && !d.sarcini.some(t => t.resp === n)) delete om[n];
  if (d.setari.catAvize === undefined) d.setari.catAvize = d.liste.categorii.find(c => /aviz/i.test(c)) || '';
  if (d.setari.catSpec === undefined) {                       // prima dată: categoria Specialități + specialitățile uzuale în șablon
    let c = d.liste.categorii.find(x => /speciali/i.test(x));
    if (!c) { c = 'Specialități'; d.liste.categorii.push(c); }
    d.setari.catSpec = c;
    for (const n of SPECIALITATI_IMPLICITE) if (!d.liste.sablon.some(x => x.nume === n && x.cat === c)) d.liste.sablon.push({ nume: n, cat: c });
  }
  for (const t of d.sarcini) { if (t.resp == null) t.resp = ''; }
  if (!Array.isArray(d.liste.responsabili)) d.liste.responsabili = [...new Set(d.sarcini.map(t => String(t.resp || '').trim()).filter(Boolean))];
  d.liste.responsabili = d.liste.responsabili.filter(x => typeof x === 'string' && x.trim());
  if (!d.setari.avizeV3) {                  // dec. 2026: ordinea nouă (… pregătit, predat, depus, obținut); predat, depus și obținut închid sarcina
    for (const t of d.sarcini) {
      if (fluxD(t, d) !== FLUX.aviz || !t.aviz || !FLUX.aviz.stadii.includes(t.aviz)) continue;
      const ns = FLUX.aviz.stare[t.aviz]; if (ns === t.stare) continue;
      if (ns === 'Finalizat') t.fin = t.fin || azi(); else delete t.fin;
      t.stare = ns;
    }
    d.setari.avizeV2 = d.setari.avizeV3 = true;
  }
  sincFluxuri(d); legaDependente(d);
  if (!d.registre || typeof d.registre !== 'object')                 // prima dată: registrele importate din Excel
    d.registre = typeof REGISTRE_INITIALE !== 'undefined' && REGISTRE_INITIALE ? JSON.parse(JSON.stringify(REGISTRE_INITIALE)) : { intrari: [], verificari: [] };
  if (!Array.isArray(d.registre.intrari)) d.registre.intrari = [];
  if (!Array.isArray(d.registre.verificari)) d.registre.verificari = [];
  for (const e of d.registre.intrari) { e.id = e.id || uid('r'); for (const k of ['reg','nr','data','dataTxt','contract','denumire','benef','ampl','faza','obs','oar','pv','dataPred']) if (e[k] == null) e[k] = ''; if (!REGISTRE[e.reg]) e.reg = 'HH'; }
  for (const v of d.registre.verificari) { v.id = v.id || uid('v'); for (const k of ['verificator','prefix','nr','den','ben','referat','data','faza','det','achitat','dataAchitare','obs','intrare']) if (v[k] == null) v[k] = ''; }
  d.modificat = d.modificat || acum();
  return d;
}

/* ---------------- fluxuri cu stadii (avize, specialități) ---------------- */
function fluxD(t, d) { for (const f of FLUXURI) { const c = d.setari[f.setare]; if (c && t.cat === c) return f; } return null; }
const flux = t => fluxD(t, S);
const eAviz = t => flux(t) === FLUX.aviz;
const eSpec = t => flux(t) === FLUX.spec;
const inFlux = t => !!flux(t);
/* ---------- ACTE CU VALABILITATE (CU, AC, avize) ----------
   Pe sarcină: actTip, actNr, actEmis, actVal (valabil până la), actGata (nu mai urmări). Câmpurile goale nu se păstrează. */
const ACT_TIP = { CU: 'Certificat de urbanism', AC: 'Autorizație de construire', AV: 'Aviz / acord', AL: 'Alt act' };
const ACT_CHEI = ['actTip', 'actNr', 'actEmis', 'actVal', 'actGata'], ACT_ZILE = 60;   // apare pe Panou cu 60 de zile înainte
const tipAct = t => t.actTip || (/certificat(ul)?\s+de\s+urbanism|(^|[^\p{L}])CU($|[^\p{L}])/u.test(t.nume || '') || /certificat(ul)?\s+de\s+urbanism/i.test(t.nume || '') ? 'CU' : /autoriza[țţt]i[ea]i?\s+de\s+(construire|desfiin)/i.test(t.nume || '') ? 'AC' : 'AV');
function pasteOrtodox(y) {                 // Paștele ortodox, calendar gregorian (1900–2099)
  const a = y % 19, d = (19 * a + 15) % 30, e = (2 * (y % 4) + 4 * (y % 7) - d + 34) % 7, x = d + e + 114;
  return plus(y + '-' + pad(Math.floor(x / 31)) + '-' + pad(x % 31 + 1), 13);
}
const _liberi = {};
function zileLibere(y) {                   // sărbătorile legale (Codul muncii, art. 139)
  if (_liberi[y]) return _liberi[y];
  const P = pasteOrtodox(y);
  return _liberi[y] = new Set(['01-01', '01-02', '01-06', '01-07', '01-24', '05-01', '06-01', '08-15', '11-30', '12-01', '12-25', '12-26'].map(x => y + '-' + x).concat([-2, 0, 1, 49, 50].map(n => plus(P, n))));
}
const lucratoare = z => zs(z) !== 0 && zs(z) !== 6 && !zileLibere(+z.slice(0, 4)).has(z);
/* ultima zi în care se cere prelungirea CU: între ea și ziua expirării rămân 15 zile lucrătoare întregi (Legea 169/2026, art. 257 alin. 16 lit. b) */
function limitaPrelungire(val) {
  let z = val, n = 0;
  while (n < 15) { z = plus(z, -1); if (lucratoare(z)) n++; }
  do z = plus(z, -1); while (!lucratoare(z));
  return z;
}
/* starea actului: null dacă nu are dată sau nu mai e urmărit */
function stareAct(t) {
  if (!t.actVal || t.actGata) return null;
  const a = azi(), tip = tipAct(t), lim = tip === 'CU' ? limitaPrelungire(t.actVal) : t.actVal;
  const z = dif(a, lim), exp = t.actVal < a, zi = n => n + (n === 1 ? ' zi' : n % 100 > 0 && n % 100 < 20 ? ' zile' : ' de zile');
  const txt = exp ? 'expirat de ' + zi(dif(t.actVal, a)) : z < 0 ? (t.actVal === a ? 'valabil doar azi' : 'valabil încă ' + zi(dif(a, t.actVal))) + ', termenul de prelungire a trecut pe ' + fmt(lim) : tip === 'CU' ? 'cere prelungirea până la ' + fmtSc(lim) : z === 0 ? 'expiră azi' : 'expiră în ' + zi(z);
  return { tip, lim, z, exp, txt, cls: z <= 14 ? 'rd' : z <= ACT_ZILE ? 'am' : 'ok' };
}
/* actele care cer atenție; la proiectele finalizate contează doar AC, la cele suspendate toate */
const acteUrmarite = ts => ts.map(t => ({ t, s: stareAct(t) })).filter(({ t, s }) => s && (s.tip === 'AC' || (proiectDupaId(t.proiect) || {}).faza !== 'Finalizat'));
const acteDeAnuntat = ts => acteUrmarite(ts).filter(({ s }) => s.z <= ACT_ZILE).sort((x, y) => x.s.lim < y.s.lim ? -1 : x.s.lim > y.s.lim ? 1 : 0);
function notaAct(tip, val) {
  if (tip === 'CU' && val) return `Prelungirea se cere cel târziu pe <b>${fmtSc(limitaPrelungire(val))}</b> (15 zile lucrătoare înainte de expirare). Apare pe Panou cu ${ACT_ZILE} de zile înainte.`;
  if (tip === 'AC') return 'Scrie data până la care trebuie începute lucrările, iar după începere, data până la care trebuie terminate.';
  return `Data scrisă în act. Apare pe Panou cu ${ACT_ZILE} de zile înainte de expirare.`;
}
function blocAct(t) {
  const tip = tipAct(t);
  return `<details id="blocAct" class="actb" ${eAviz(t) || t.actVal || t.actNr || t.actEmis ? 'open' : ''}><summary>Act emis și valabilitate</summary>
    <div class="r2"><div><label>Fel act</label><select class="in" name="actTip">${Object.entries(ACT_TIP).map(([k, v]) => `<option value="${k}" ${k === tip ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
      <div><label>Nr. act</label><input class="in" name="actNr" value="${esc(t.actNr || '')}" placeholder="ex. 125"></div></div>
    <div class="r2"><div><label>Emis la</label>${dataIn('actEmis', t.actEmis || '')}</div><div><label>Valabil până la</label>${dataIn('actVal', t.actVal || '')}</div></div>
    <div class="actl"><span>De la emitere:</span>${[6, 12, 24, 36].map(n => `<button type="button" class="btn sm ghost" data-act="actLuni" data-n="${n}">${n} luni</button>`).join('')}</div>
    <p class="hint" id="actNota">${notaAct(tip, t.actVal)}</p>
    <label class="actg"><input type="checkbox" name="actGata" ${t.actGata ? 'checked' : ''}> Nu mai urmări valabilitatea (ex. CU după ce s-a obținut AC)</label></details>`;
}
function actNotaNoua() {
  const f = $('#frm'), v = parseData(f.elements.actVal.value);
  $('#actNota').innerHTML = notaAct(f.elements.actTip.value, v || '');
}
function panouActe(ts) {
  const l = acteDeAnuntat(ts), n = acteUrmarite(ts).length, MAX = 5, tot = (ui.pext || {}).acte;
  return `<section class="card actc"><div class="ch"><i class="ch-i" aria-hidden="true">${ICON.cal}</i><h2>Acte care expiră</h2>${l.length ? `<span class="cnt">${l.length}</span>` : ''}<span class="mut">${n ? `${n} ${n === 1 ? 'act urmărit' : 'acte urmărite'}` : ''}</span><span class="sp"></span>${RO ? '' : '<button class="lnk" data-act="actNou">+ Act</button>'}</div>
    ${l.length ? '<div class="lst">' + l.slice(0, tot ? l.length : MAX).map(({ t, s }) => { const p = proiectDupaId(t.proiect); return `<div class="prow acr" data-act="openT" data-id="${t.id}">
      <div class="pn"><span class="tn">${esc(t.nume)}${t.actNr ? ' nr. ' + esc(t.actNr) : ''}</span><small>valabil până la ${fmtSc(t.actVal)} · ${esc(p ? [p.cod, p.nume].filter(Boolean).join(' · ') : 'fără proiect')}</small></div><span class="zl ${s.cls}">${s.txt}</span></div>`; }).join('') + '</div>' + (l.length > MAX ? `<button class="lnk pmore" data-act="pExt" data-k="acte">${tot ? 'Arată mai puține' : `+ încă ${l.length - MAX}`}</button>` : '')
      : `<div class="empty">${n ? `Niciun act nu expiră în următoarele ${ACT_ZILE} de zile.` : 'Niciun act urmărit. Scrie „Valabil până la” în sarcina avizului sau adaugă un CU cu „+ Act”.'}</div>`}</section>`;
}
function sincFluxuri(d) {                  // stadiul există doar la sarcinile din flux; starea urmează stadiul
  for (const t of d.sarcini) {
    const f = fluxD(t, d);
    for (const g of FLUXURI) if (g !== f && d.setari[g.setare] && g.k in t) { delete t[g.k]; delete t[g.k + 'Ant']; }
    if (f && (!f.stadii.includes(t[f.k]) || f.stare[t[f.k]] !== t.stare)) t[f.k] = f.dinStare[t.stare] || '';
  }
}
function setStadiu(t, v, f) {
  f = f || flux(t); if (!f) return;
  t[f.k] = v; const ns = f.stare[v];
  if (ns === 'Finalizat' && t.stare !== 'Finalizat') t.fin = azi();
  if (ns !== 'Finalizat') delete t.fin;
  t.stare = ns;
}
const chipFlux = (f, v, cls) => `<span class="chip ${cls || ''} ${f.cl[v || '']}">${esc(stadiuTxt(v))}</span>`;
const chipT = t => { const f = flux(t); return f ? chipFlux(f, t[f.k]) : chipStare(t.stare); };
const gata = t => { const f = flux(t); return !!f && f.gata.includes(t[f.k]); };          // stadiu care închide sarcina
const obtinut = t => eAviz(t) && t.aviz === 'obținut';
const procentSpec = t => t.stare === 'Finalizat' ? 100 : (t.proc !== '' && t.proc != null ? +t.proc : FLUX.spec.procent[t.spec || ''] || 0);
const areProc = t => t.proc !== '' && t.proc != null && !isNaN(+t.proc);
const procFix = t => { const f = flux(t); return f && f.editabil && !f.editabil.includes(t[f.k] || '') ? f.procent[t[f.k] || ''] : null; };   // avize: progres fix în afară de „în lucru” și „trimis”
function progresAutoT(t) {                          // fără valoare manuală: după stadiu / stare
  const f = flux(t);
  if (f === FLUX.aviz) return f.procent[t.aviz || ''] || 0;
  if (t.stare === 'Finalizat') return 100;
  if (f === FLUX.spec) return FLUX.spec.procent[t.spec || ''] || 0;
  if (f) return Math.round(Math.max(0, f.stadii.indexOf(t[f.k] || '')) / (f.stadii.length - 1) * 100);
  return { 'Neînceput': 0, 'În lucru': 50, 'În așteptare': 50 }[t.stare] || 0;
}
const progresT = t => { const x = procFix(t); return x != null ? x : t.stare === 'Finalizat' ? 100 : areProc(t) ? Math.round(+t.proc) : progresAutoT(t); };
const manualT = t => procFix(t) == null && t.stare !== 'Finalizat' && areProc(t);
const progresDin = t => procFix(t) != null ? 'fix, după stadiu' : t.stare === 'Finalizat' ? 'sarcină finalizată' : areProc(t) ? 'setat manual' : inFlux(t) ? 'automat, după stadiu' : 'automat, după stare';
const celulaProgres = t => (v => `<div class="pbar ${t.stare === 'Finalizat' ? 'fin' : manualT(t) ? '' : 'auto'}" title="${v}% · ${progresDin(t)}"><i style="width:${v}%"></i></div><span class="pnum ${t.stare === 'Finalizat' || manualT(t) ? '' : 'auto'}">${v}%</span>`)(progresT(t));
const procentSpecii = arr => arr.length ? Math.round(arr.reduce((s, t) => s + procentSpec(t), 0) / arr.length) : 0;
const numeScurtSpec = n => { const x = n.replace(/^instalații\s+(de\s+)?/i, '').replace(/^studiu\s+/i, '').trim(); return x.charAt(0).toUpperCase() + x.slice(1); };
const dupaTermenStabil = arr => arr.map((t, i) => ({ t, i })).sort((x, y) => (x.t.termen || '9999') < (y.t.termen || '9999') ? -1 : (x.t.termen || '9999') > (y.t.termen || '9999') ? 1 : x.i - y.i).map(x => x.t);

/* ---------------- dependențe: o sarcină începe după ce sunt gata altele (ian. 2027) ----------------
   t.dupa     = id-uri de sarcini și / sau '*aviz' (toate avizele proiectului), '*spec' (toate specialitățile); grupurile prind și sarcinile adăugate mai târziu
   t.dupaZile = termenul, în zile calendaristice de la pornire ('' = termenul rămâne cel scris de mână)
   t.dupaSpec = 'fin': specialitățile contează abia finalizate; altfel de când sunt primite (stadiul „de verificat”)
   t.pornit   = ziua în care au fost gata toate; cât lipsește, sarcina așteaptă și nu are început (nici termen, dacă e în zile)
   Un aviz e gata doar la „obținut”, deși „predat” și „depus” închid sarcina lui. x.obtLa / x.primLa = ziua în care a ajuns acolo. */
const GR_DUPA = { '*aviz': ['Toate avizele', FLUX.aviz], '*spec': ['Toate specialitățile', FLUX.spec] };
const SPEC_PRIMITA = ['de verificat', 'observații', 'finalizat'];
const areDupa = t => Array.isArray(t.dupa) && t.dupa.length > 0;
function ajungePrinId(x, id, D, vazut = new Set()) {             // x începe (direct sau prin altele) după sarcina id? doar legăturile alese una câte una
  for (const k of x.dupa || []) { if (k === id) return true; if (vazut.has(k)) continue; vazut.add(k); const y = D.sarcini.find(z => z.id === k); if (y && ajungePrinId(y, id, D, vazut)) return true; }
  return false;
}
function membriGrup(g, t, D) {                                   // fără sarcina însăși, fără autorizația de construire și fără cele care așteaptă și ele grupul sau pe ea
  return D.sarcini.filter(x => x.id !== t.id && (x.proiect || '') === (t.proiect || '') && fluxD(x, D) === GR_DUPA[g][1] && !(g === '*aviz' && tipAct(x) === 'AC') && !(x.dupa || []).includes(g) && !(t.id && ajungePrinId(x, t.id, D)));
}
function inainteaLui(t, D = S) {                                 // sarcinile după care începe t
  const m = new Map();
  for (const k of t.dupa || []) for (const x of GR_DUPA[k] ? membriGrup(k, t, D) : D.sarcini.filter(y => y.id === k && y.id !== t.id)) m.set(x.id, x);
  return [...m.values()];
}
function ajunge(x, id, D = S, vazut = new Set()) {               // ca mai sus, dar și prin grupuri
  if (vazut.has(x.id)) return false; vazut.add(x.id);
  return inainteaLui(x, D).some(y => y.id === id || ajunge(y, id, D, vazut));
}
function gataPentru(x, t, D = S) {
  const f = fluxD(x, D);
  return f === FLUX.aviz ? x.aviz === 'obținut' : f === FLUX.spec && t.dupaSpec !== 'fin' ? SPEC_PRIMITA.includes(x.spec) : x.stare === 'Finalizat';
}
function gataLa(x, t, D = S) {                                   // de când e gata; la cele vechi, fără dată notată, ziua finalizării
  const f = fluxD(x, D);
  return (f === FLUX.aviz ? x.obtLa || x.actEmis || x.fin : f === FLUX.spec && t.dupaSpec !== 'fin' ? x.primLa || x.fin : x.fin) || azi();
}
const toateGata = (t, D = S) => { const L = inainteaLui(t, D); return L.length > 0 && L.every(x => gataPentru(x, t, D)); };
const pornesteLa = (t, D = S) => inainteaLui(t, D).map(x => gataLa(x, t, D)).sort().pop();
const asteapta = t => areDupa(t) && !t.pornit && deschisa(t);
const aZile = v => v !== '' && v != null && !isNaN(+v);
function legaDependente(D) {                                     // ține de stare, nu de eveniment: merge și după îmbinarea salvărilor a doi colegi
  const r = { pornite: [], oprite: [] }, ids = new Set(D.sarcini.map(t => t.id));
  for (const t of D.sarcini) {
    if (!('dupa' in t)) continue;
    t.dupa = Array.isArray(t.dupa) ? t.dupa.filter(k => GR_DUPA[k] || ids.has(k) && k !== t.id) : [];   // cele șterse nu mai blochează
    if (!t.dupa.length) { for (const k of ['dupa', 'dupaZile', 'dupaSpec', 'pornit']) delete t[k]; continue; }
    if (t.stare === 'Finalizat') continue;
    if (toateGata(t, D)) {
      if (t.pornit) continue;
      const d = t.pornit = pornesteLa(t, D);
      if (aZile(t.dupaZile)) { t.inceput = d; t.termen = plus(d, +t.dupaZile); } else t.inceput = t.termen && t.termen < d ? '' : d;
      r.pornite.push(t);
    } else if (!t.pornit || t.stare === 'Neînceput') {           // una s-a redeschis: dacă nu s-a apucat nimeni de lucru, așteaptă din nou
      if (t.pornit) { delete t.pornit; r.oprite.push(t); }
      t.inceput = ''; if (aZile(t.dupaZile)) t.termen = '';
    }
  }
  return r;
}
const semnGata = D => new Map(D.sarcini.map(x => [x.id, { o: x.aviz === 'obținut', p: SPEC_PRIMITA.includes(x.spec) }]));
function noteazaGata(D, inainte) {                               // ziua în care un aviz a fost obținut / o specialitate a fost primită
  for (const x of D.sarcini) {
    const v = inainte.get(x.id) || {}, f = fluxD(x, D), o = f === FLUX.aviz && x.aviz === 'obținut', p = f === FLUX.spec && SPEC_PRIMITA.includes(x.spec);
    if (!o) delete x.obtLa; else if (!v.o) x.obtLa = azi();
    if (!p) delete x.primLa; else if (!v.p) x.primLa = azi();
  }
}
function anuntaDependente(r) {
  const termen = t => t.termen ? `, termen ${fmtSc(t.termen)}` : '';
  if (r.pornite.length === 1) { const t = r.pornite[0]; toast(`„${t.nume}” poate începe${t.inceput ? `: timpul curge din ${fmtSc(t.inceput)}` : ''}${termen(t)}.`, 'brt', ['Anulează', anuleaza]); }
  else if (r.pornite.length) toast(`Pot începe ${r.pornite.length} sarcini: ${r.pornite.map(t => `„${t.nume}”${termen(t)}`).join('; ')}.`, 'brt', ['Anulează', anuleaza]);
  if (r.oprite.length) toast(`${r.oprite.map(t => `„${t.nume}”`).join(', ')} așteaptă din nou: nu mai sunt gata toate sarcinile dinaintea ${r.oprite.length === 1 ? 'ei' : 'lor'}.`, 'brt', ['Anulează', anuleaza]);
}
function estimare(t, vazut = new Set()) {                        // [început, termen] din termenele celor dinainte; null dacă una nu are termen
  if (!asteapta(t)) { const e = t.inceput || t.termen, f = t.termen || t.inceput; return e ? [e, f] : null; }
  if (vazut.has(t.id)) return null;
  const v2 = new Set(vazut).add(t.id), L = inainteaLui(t); if (!L.length) return null;
  let e = '';
  for (const x of L) {
    let d;
    if (gataPentru(x, t)) d = gataLa(x, t);
    else { const q = estimare(x, v2); if (!q) return null; d = q[1] < azi() ? azi() : q[1]; }     // ce a depășit termenul vine cel mai devreme azi
    if (d > e) e = d;
  }
  return [e, aZile(t.dupaZile) ? plus(e, +t.dupaZile) : t.termen && t.termen > e ? t.termen : e];
}
const numeDupa = (t, D = S) => (t.dupa || []).map(k => GR_DUPA[k] ? GR_DUPA[k][0].toLowerCase() : ((D.sarcini.find(x => x.id === k) || {}).nume || '')).filter(Boolean);
const dupaCe = t => { const l = numeDupa(t); return l.slice(0, 2).join(', ') + (l.length > 2 ? ` și încă ${l.length - 2}` : ''); };
const stareInainte = x => { const f = flux(x); return f ? stadiuTxt(x[f.k]) : x.stare.toLowerCase(); };
const gataDin = t => { const L = inainteaLui(t); return `${L.filter(x => gataPentru(x, t)).length} din ${L.length} gata`; };
const titluDupa = t => 'Începe după:\n' + inainteaLui(t).map(x => `${gataPentru(x, t) ? '✓' : '○'} ${x.nume} · ${stareInainte(x)}`).join('\n');

/* ---------------- calcule (aceleași reguli ca în Excel) ---------------- */
const deschisa = t => t.stare !== 'Finalizat';
const proiectDupaId = id => S.proiecte.find(p => p.id === id);
const numeProiect = id => { const p = proiectDupaId(id); return p ? p.nume : ''; };
const sarciniProiect = id => S.sarcini.filter(t => t.proiect === id);
function zileRamase(t) { return (!t.termen || t.stare === 'Finalizat') ? null : dif(azi(), t.termen); }
function semnal(t) {
  if (t.stare === 'Finalizat') return 'Finalizat';
  if (!t.termen) return '';
  const z = dif(azi(), t.termen);
  return z < 0 ? 'Întârziat' : z === 0 ? 'Azi' : z <= 7 ? 'În 7 zile' : '';
}
function calcP(p) {
  const ts = sarciniProiect(p.id), desch = ts.filter(deschisa), fin = ts.length - desch.length, a = azi();
  // media progresului sarcinilor; fără sarcini deschise (toate finalizate, sau proiect finalizat fără sarcini) e 100%, și când avizele au rămas la „predat” / „depus”
  const prog = !desch.length && (ts.length || p.faza === 'Finalizat') ? 1 : ts.length ? ts.reduce((x, t) => x + progresT(t), 0) / ts.length / 100 : null;
  const urm = desch.filter(t => t.termen).map(t => t.termen).sort()[0] || '';
  const zr = p.termen ? dif(a, p.termen) : null;
  let sit;
  if (p.faza === 'Finalizat') sit = 'Finalizat';
  else if (p.faza === 'Suspendat') sit = 'Suspendat';
  else if (p.termen && zr < 0) sit = 'Depășit';
  else if (p.termen && zr <= 14 && (prog || 0) < 0.7) sit = 'În întârziere';   // termen în cel mult 2 săptămâni și progres sub 70%
  else sit = 'În lucru';
  return { desch: desch.length, fin, prog, urm, zr, sit, lista: desch };
}
function kpi(ts) {
  const t = ts || S.sarcini, a = azi(), a7 = plus(a, 7), d = t.filter(deschisa);
  return {
    pa: S.proiecte.filter(p => p.faza !== 'Finalizat').length, pt: S.proiecte.length,
    desch: d.length, lucru: t.filter(x => x.stare === 'În lucru').length,
    ore: d.reduce((s, x) => s + (parseFloat(x.ore) || 0), 0),
    intarz: d.filter(x => x.termen && x.termen < a).length,
    s7: d.filter(x => x.termen && x.termen >= a && x.termen <= a7).length,
    azi: d.filter(x => x.termen === a).length,
    fin: t.length - d.length, tot: t.length, proc: t.length ? (t.length - d.length) / t.length : 0
  };
}
function dupaTermen(ts) {
  return (ts || S.sarcini).map((t, i) => ({ t, i })).filter(x => deschisa(x.t))
    .sort((a, b) => { const x = a.t.termen || '9999', y = b.t.termen || '9999'; return x < y ? -1 : x > y ? 1 : a.i - b.i; })
    .map(x => x.t);
}

/* ---------------- modificări + anulare ---------------- */
function modifica(fn) {
  if (RO) { toast('Doar vizualizare. Autentifică-te ca să poți modifica.'); render(); return; }
  scoateToastBara();
  istoric.push(JSON.stringify(S)); if (istoric.length > 30) istoric.shift();
  const inainte = numaraSarcini(S), reg = D => D.registre ? [...D.registre.intrari, ...D.registre.verificari] : [];
  const existente = new Set([...S.proiecte, ...S.sarcini].map(x => x.id)), regInainte = new Map(reg(S).map(x => [x.id, semnReg(x)]));
  const gataInainte = semnGata(S);
  fn(S); sincFluxuri(S);
  const eu = emailMeu();                                    // online: cine a creat proiectele, sarcinile și înregistrările noi
  if (eu) {
    const la = acum();
    for (const x of [...S.proiecte, ...S.sarcini]) if (!existente.has(x.id)) { x.creatDe = eu; x.creatLa = la; delete x.stergere; }
    for (const x of reg(S)) {                               // registre: autorul și cine a modificat ultima dată
      if (!regInainte.has(x.id)) { x.creatDe = eu; x.creatLa = la; delete x.modificatDe; delete x.modificatLa; delete x.stergere; }
      else if (regInainte.get(x.id) !== semnReg(x)) { x.modificatDe = eu; x.modificatLa = la; }
    }
  }
  const anunt = legaFinalizari(S, inainte);
  noteazaGata(S, gataInainte); const dep = legaDependente(S);
  S.modificat = acum(); salveaza(); render();
  anuntaFinalizari(anunt); anuntaDependente(dep);
}

/* ---------------- proiect finalizat ↔ sarcini finalizate (dec. 2026) ----------------
   – proiectul pus pe „Finalizat” își finalizează și sarcinile deschise (avizele trec pe „predat”, specialitățile pe „finalizat”);
   – când se finalizează ultima sarcină deschisă, proiectul trece singur pe „Finalizat”;
   – un proiect finalizat care primește din nou o sarcină deschisă (redeschisă, adăugată sau mutată la el) revine la faza de dinainte.
   Faza de dinainte stă în p.fazaAnt cât timp proiectul e finalizat. Regulile pornesc doar de la schimbarea făcută acum,
   deci un proiect scos de mână din „Finalizat” rămâne cum l-ai pus, chiar dacă are toate sarcinile încheiate.
   Butonul „Finalizează proiectul” și salvarea fișei cu faza „Finalizat” închid sarcinile deschise și când proiectul era deja „Finalizat”. */
const finalizareCeruta = new Set();                                              // id-urile proiectelor finalizate explicit în modificarea curentă
function numaraSarcini(S) {
  const m = new Map(S.proiecte.map(p => [p.id, { faza: p.faza, desch: 0, fin: 0 }]));
  for (const t of S.sarcini) { const x = m.get(t.proiect); if (x) x[t.stare === 'Finalizat' ? 'fin' : 'desch']++; }
  return m;
}
function finalizeazaSarcina(S, t) {
  if (t.stare === 'Finalizat') return false;
  const f = fluxD(t, S);
  if (f) { t[f.k + 'Ant'] = t[f.k]; setStadiu(t, f.final, f); }       // ca bifa de finalizare: stadiul de închidere, cu revenire la cel vechi
  else { t.stareAnt = t.stare; t.stare = 'Finalizat'; t.fin = azi(); }
  return true;
}
function legaFinalizari(S, inainte) {
  const dupa = numaraSarcini(S), r = { sarcini: [], auto: [], redeschise: [] };
  for (const p of S.proiecte) {
    const o = inainte.get(p.id), x = dupa.get(p.id);
    const cerut = finalizareCeruta.has(p.id);
    if (p.faza === 'Finalizat' && (!o || o.faza !== 'Finalizat' || cerut)) {               // pus acum pe „Finalizat” (sau cerut explicit)
      if (!o || o.faza !== 'Finalizat') p.fazaAnt = o ? o.faza || '' : '';
      let n = 0; for (const t of S.sarcini) if (t.proiect === p.id && finalizeazaSarcina(S, t)) n++;
      if (n) r.sarcini.push({ p, n });
    } else if (o && p.faza !== 'Finalizat' && o.faza === p.faza && o.desch > 0 && x.desch === 0 && x.fin > o.fin) {   // s-a finalizat ultima sarcină deschisă
      p.fazaAnt = p.faza || ''; p.faza = 'Finalizat'; r.auto.push(p);
    } else if (o && p.faza === 'Finalizat' && o.faza === 'Finalizat' && o.desch === 0 && x.desch > 0) {               // finalizat, dar are iar o sarcină deschisă
      p.faza = p.fazaAnt || ''; r.redeschise.push(p);
    }
    if (p.faza !== 'Finalizat') delete p.fazaAnt;
  }
  finalizareCeruta.clear();
  return r;
}
function anuntaFinalizari(r) {
  if (!r) return;
  for (const { p, n } of r.sarcini) toast(`Proiectul „${p.nume}” e finalizat: am finalizat și ${n === 1 ? 'sarcina deschisă' : `cele ${n} sarcini deschise`}.`, '', ['Anulează', anuleaza]);
  if (r.auto.length === 1) {
    const p = r.auto[0], id = p.id, faza = p.fazaAnt;
    toast(`Toate sarcinile proiectului „${p.nume}” sunt finalizate, deci l-am trecut pe „Finalizat”.`, '', ['Nu-l finaliza', () => modifica(S => { const q = S.proiecte.find(y => y.id === id); if (q && q.faza === 'Finalizat') q.faza = faza || ''; })]);
  } else if (r.auto.length) toast(`Proiectele ${r.auto.map(p => '„' + p.nume + '”').join(', ')} au toate sarcinile finalizate, deci le-am trecut pe „Finalizat”.`);
  for (const p of r.redeschise) toast(`Proiectul „${p.nume}” are din nou sarcini deschise, deci nu mai e finalizat${p.faza ? `: l-am readus la faza „${p.faza}”` : '. Alege-i faza în fișa proiectului'}.`);
}
function finalizeazaProiectul(id) {
  const p = proiectDupaId(id); if (!p) return;
  const deschise = sarciniProiect(id).some(t => t.stare !== 'Finalizat');
  finalizareCeruta.add(id);
  modifica(S => { const q = S.proiecte.find(x => x.id === id); if (q) q.faza = 'Finalizat'; });
  finalizareCeruta.clear();
  if (!deschise) toast(`Proiectul „${p.nume}” e finalizat.`, '', ['Anulează', anuleaza]);   // cu sarcini deschise anunță regula
}
function redeschideProiectul(id) {
  const p = proiectDupaId(id); if (!p || p.faza !== 'Finalizat') return;
  const faza = p.fazaAnt || '';
  modifica(S => { const q = S.proiecte.find(x => x.id === id); if (q) q.faza = faza; });
  toast(`Proiectul „${p.nume}” e redeschis${faza ? `, în faza „${faza}”` : '. Alege-i faza în fișa proiectului'}. Sarcinile rămân cum sunt.`);
}
const deFinalizat = p => p.faza !== 'Finalizat' || sarciniProiect(p.id).some(t => t.stare !== 'Finalizat');
/* o singură dată, la prima deschidere după actualizare: proiectele care au deja toate sarcinile finalizate trec pe „Finalizat” */
function finalizeazaProiecteIncheiate() {
  if (RO || !S || S.setari.finalizareAuto) return;
  const de = S.proiecte.filter(p => p.faza !== 'Finalizat' && (ts => ts.length && ts.every(t => t.stare === 'Finalizat'))(sarciniProiect(p.id)));
  const faze = new Map(de.map(p => [p.id, p.faza || '']));
  modifica(S => { S.setari.finalizareAuto = true; for (const p of S.proiecte) if (faze.has(p.id)) p.faza = 'Finalizat'; });
  if (!de.length) { istoric.pop(); return; }                                  // doar bifa setării: nu e o modificare de anulat
  toast(de.length === 1 ? `Proiectul „${de[0].nume}” are toate sarcinile finalizate, deci l-am trecut pe „Finalizat”.` : `${de.length} proiecte au toate sarcinile finalizate, deci le-am trecut pe „Finalizat”: ${de.map(p => '„' + p.nume + '”').join(', ')}.`, '',
    [de.length === 1 ? 'Nu-l finaliza' : 'Nu le finaliza', () => modifica(S => { for (const p of S.proiecte) if (faze.has(p.id) && p.faza === 'Finalizat') p.faza = faze.get(p.id); })]);
}
function anuleaza() {
  if (RO) return;
  if (!istoric.length) return toast('Nu mai am ce anula');
  scoateToastBara();
  S = JSON.parse(istoric.pop()); S.modificat = acum(); ui.lsel = {}; ui.vsel = []; salveaza(); render();
  if (ui.drawer) inchideDrawer(true);
  toast('Am anulat ultima modificare');
}
function setare(k, v) {
  if (RO) { if (SETARI_VIZUALIZARE.includes(k)) { S.setari[k] = v; render(); } return; }    // vizitatorii schimbă doar vederea, local
  S.setari[k] = v; S.modificat = acum(); salveaza(); render();
}
const SETARI_VIZUALIZARE = ['programStart', 'ascundeFinalizate', 'doarCuDate', 'raportSarcini', 'raportFinalizate'];

/* =====================================================================
   SALVARE: copie în browser (imediat) + fișier JSON în folderul ales
   ===================================================================== */
const st = { dir: null, perm: 'none', saving: false, pending: false, err: null };
const suportFS = () => typeof window.showDirectoryPicker === 'function';

function idb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open('projecthq', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
async function idbGet(k) { const db = await idb(); return new Promise((res, rej) => { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); }
async function idbSet(k, v) { const db = await idb(); return new Promise((res, rej) => { const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, k); tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); }); }

function salveazaLocal() {
  try { localStorage.setItem(LS_DATE, JSON.stringify(S)); localStorage.setItem(LS_META, JSON.stringify(meta)); }
  catch (e) { console.warn('localStorage', e); }
}
let tSalv = null;
function salveaza() {
  if (ONLINE) return salveazaOnline();
  meta.dirty = true; salveazaLocal();
  if (st.perm === 'granted') { st.pending = true; clearTimeout(tSalv); tSalv = setTimeout(scrieFisier, 350); }
  stare();
}
async function citeste(dir, nume) {
  try { const fh = await dir.getFileHandle(nume); const f = await fh.getFile(); return await f.text(); }
  catch (e) { if (e.name === 'NotFoundError') return null; throw e; }
}
async function scrie(dir, nume, continut) {
  const fh = await dir.getFileHandle(nume, { create: true });
  const w = await fh.createWritable(); await w.write(continut); await w.close();
}
async function scrieBackup(nume, text) {
  const bd = await st.dir.getDirectoryHandle('backup', { create: true });
  await scrie(bd, nume, text);
}
let lant = Promise.resolve();
function scrieFisier() { clearTimeout(tSalv); lant = lant.then(scrieAcum, scrieAcum); return lant; }
async function scrieAcum() {
  if (!st.dir || st.perm !== 'granted' || !st.pending && !meta.dirty) return;
  st.pending = false; st.saving = true; stare();
  try {
    const zi = azi();
    if (meta.ziBackup !== zi) {                       // o copie pe zi a versiunii anterioare
      const vechi = await citeste(st.dir, FISIER);
      if (vechi) await scrieBackup('Project HQ - date ' + zi + ' (inainte).json', vechi);
      meta.ziBackup = zi;
    }
    const v = S.modificat;
    await scrie(st.dir, FISIER, JSON.stringify(S, null, 1));
    meta.sync = true; meta.versiuneFisier = v; meta.ultimaSalvare = acum();
    if (S.modificat === v) meta.dirty = false;
    st.err = null; salveazaLocal();
  } catch (e) {
    console.error(e);
    if (e.name === 'NotAllowedError' || e.name === 'SecurityError') { st.perm = 'prompt'; st.err = null; }
    else st.err = e.message || String(e);
    st.pending = true;
  }
  st.saving = false; stare(); if (st.perm !== 'granted' || st.err) render();
}
async function initStocare() {
  if (!suportFS()) { st.perm = 'unsupported'; return; }
  try {
    const dir = await idbGet('dir');
    if (!dir) { st.perm = 'none'; return; }
    st.dir = dir;
    const p = await dir.queryPermission({ mode: 'readwrite' });
    if (p === 'granted') { st.perm = 'granted'; await sincronizeaza(); }
    else st.perm = 'prompt';
  } catch (e) { console.warn(e); st.perm = 'none'; }
}
async function alegeFolder() {
  if (!suportFS()) return mesaj('Browserul nu poate salva fișiere', '<p>Deschide aplicația cu <b>Microsoft Edge</b> sau <b>Google Chrome</b> (de exemplu cu „Pornește Project HQ.cmd”). Până atunci, datele rămân doar în acest browser; poți descărca oricând o copie din <b>Liste și setări</b>.</p>');
  let dir;
  try { dir = await window.showDirectoryPicker({ id: 'projecthq', mode: 'readwrite', startIn: 'documents' }); }
  catch (e) { if (e.name !== 'AbortError') toast('Nu am putut deschide folderul: ' + e.message, 'err'); return; }
  st.dir = dir; st.perm = 'granted'; st.err = null;
  try { await idbSet('dir', dir); } catch (e) { console.warn(e); }
  await sincronizeaza(true);
}
async function permiteAcces() {
  if (!st.dir) return alegeFolder();
  try {
    const p = await st.dir.requestPermission({ mode: 'readwrite' });
    st.perm = p === 'granted' ? 'granted' : 'prompt';
    if (p === 'granted') await sincronizeaza();
  } catch (e) { toast('Accesul nu a fost acordat: ' + e.message, 'err'); }
  stare(); render();
}
async function sincronizeaza(alesAcum) {
  let txt;
  try { txt = await citeste(st.dir, FISIER); }
  catch (e) { st.err = e.message; stare(); return; }
  if (txt == null) {
    meta.dirty = true; st.pending = true; await scrieFisier();
    toast('Am creat „' + FISIER + '” în folderul „' + st.dir.name + '”');
    return;
  }
  let fis;
  try { fis = normalizeaza(JSON.parse(txt)); }
  catch (e) {
    st.perm = 'none'; st.dir = null;
    return mesaj('Fișierul de date nu poate fi citit', `<p>„${esc(FISIER)}” din folderul ales pare deteriorat (${esc(e.message)}). Nu l-am modificat.</p><p>Alege alt folder sau înlocuiește fișierul cu o copie din subfolderul <b>backup</b>.</p>`);
  }
  if (meta.sync && fis.modificat === meta.versiuneFisier) {
    // fișierul n-a fost schimbat din altă parte: scriu modificările făcute între timp în browser
    if (meta.dirty) { st.pending = true; await scrieFisier(); }
  } else {
    if (meta.dirty) {
      // modificări în browser care nu ajunseseră în fișier → le păstrez ca backup, apoi încarc fișierul
      const stamp = azi() + ' ' + new Date().toTimeString().slice(0, 5).replace(':', '');
      try { await scrieBackup('Project HQ - din browser ' + stamp + '.json', JSON.stringify(S, null, 1)); } catch (e) { console.warn(e); }
      toast('Am încărcat datele din fișier. Modificările din browser care nu ajunseseră în el sunt păstrate în folderul „backup”.');
    }
    S = fis; meta.sync = true; meta.dirty = false; meta.versiuneFisier = fis.modificat; meta.ultimaSalvare = acum();
    salveazaLocal(); istoric.length = 0;
    if (alesAcum) toast('Lucrezi acum pe „' + FISIER + '” din „' + st.dir.name + '”');
  }
  stare(); render();
}
function ora(iso) { if (!iso) return ''; const d = new Date(iso); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
function infoStare() {
  if (ONLINE) return infoStareOnline();
  if (st.perm === 'unsupported') return { c: 'warn', t: 'Date doar în browser', s: 'Deschide cu Edge sau Chrome', a: 'folder' };
  if (st.perm === 'none') return { c: 'warn', t: 'Date doar în browser', s: 'Alege folderul de date', a: 'folder' };
  if (st.perm === 'prompt') return { c: 'warn', t: 'Fișierul așteaptă acces', s: 'Apasă aici → Permite', a: 'permite' };
  if (st.err) return { c: 'err', t: 'Eroare la salvare', s: st.err.slice(0, 60), a: 'salveazaAcum' };
  if (st.saving || st.pending) return { c: 'busy', t: 'Se salvează…', s: st.dir ? st.dir.name : '' };
  return { c: 'ok', t: 'Salvat în fișier' + (meta.ultimaSalvare ? ' · ' + ora(meta.ultimaSalvare) : ''), s: 'Folder: ' + (st.dir ? st.dir.name : '') };
}
function stare() {
  const el = $('#stat'); if (!el) return;
  const i = infoStare();
  el.className = 'stat ' + i.c; el.dataset.act = i.a || '';
  el.title = ONLINE ? i.title || '' : st.perm === 'granted' ? 'Datele se salvează automat în „' + FISIER + '”' : '';
  el.innerHTML = `<i></i><span>${esc(i.t)}<small>${esc(i.s)}</small></span>`;
  renderNoutati(); renderValidari(); renderMesaje();
}
function banner() {
  if (ONLINE) return bannerOnline();
  if (st.perm === 'prompt') return `<div class="banner noprint"><span>Ca aplicația să salveze în „${esc(FISIER)}”${st.dir ? ' din folderul „' + esc(st.dir.name) + '”' : ''}, trebuie să-i dai acces o dată la fiecare pornire.</span><button class="btn pri" data-act="permite">Permite accesul</button></div>`;
  if (st.perm === 'none') return `<div class="banner noprint"><span>Datele sunt deocamdată doar în browser. Alege folderul în care să le salvez (recomandat: <b>C:\\Claude\\- Status proiecte</b>).</span><button class="btn pri" data-act="folder">Alege folderul</button></div>`;
  if (st.perm === 'unsupported') return `<div class="banner noprint">Browserul acesta nu poate salva în fișiere. Deschide aplicația cu Microsoft Edge sau Google Chrome.</div>`;
  if (st.err) return `<div class="banner err noprint"><span>Nu am putut salva în fișier: ${esc(st.err)}</span><button class="btn" data-act="salveazaAcum">Încearcă din nou</button></div>`;
  return '';
}

/* =====================================================================
   RANDARE
   ===================================================================== */
let cautaCerut = location.hash === '#cauta';                    // „Caută” apăsat în antemăsurători
function render() {
  if (!S) return;
  if (MOD === 'anon') ui.view = 'login'; else if (MOD === 'colab') { if (ui.view !== 'antem' || !proiecteAntem().length) ui.view = 'colab'; } else if (ui.view === 'login' || ui.view === 'colab') ui.view = 'panou';
  if (ui.view === 'antem' && !ONLINE) ui.view = 'panou';
  if (RO && ui.view === 'liste') ui.view = 'panou';
  document.body.classList.toggle('ro', RO);
  const m = $('#main');
  const act = document.activeElement, idA = act && act.id, selA = act && act.selectionStart, selB = act && act.selectionEnd;
  const sy = m.scrollTop, gw = $('.gw'), gx = gw ? gw.scrollLeft : null, gy = gw ? gw.scrollTop : null;
  renderNav();
  if (cautaCerut && poateCauta()) { cautaCerut = false; history.replaceState(history.state, '', location.pathname); setTimeout(cautareRapida, 0); }
  // fișa proiectului / sarcinii: fereastră plutitoare peste pagina din care a fost deschisă
  const fe = $('#fisa'), fy = fe.hidden ? 0 : fe.scrollTop;
  let fisaHtml = '';
  if (ui.view === 'fisaP' || ui.view === 'fisaT') { const tip = ui.view; fisaHtml = VIEWS[tip](); if (ui.view !== tip) fisaHtml = ''; }   // proiectul / sarcina nu mai există: fișa se închide
  const fundal = fisaHtml ? ((ui.fisaDin || {}).v || (ui.view === 'fisaT' ? 'sarcini' : 'proiecte')) : ui.view;
  m.innerHTML = banner() + (VIEWS[fundal] || VIEWS.panou)();
  const cl = 'fw ' + (ui.view === 'fisaP' ? 'fw-p' : 'fw-t'), fw = !fe.hidden && $('#fisa>.fw');
  if (fisaHtml) { if (fw) { fw.className = cl + (fw.classList.contains('anim') ? ' anim' : ''); fw.innerHTML = fisaHtml; } else fe.innerHTML = `<div class="${cl} anim" role="dialog" aria-modal="true">${fisaHtml}</div>`; fe.hidden = false; fe.scrollTop = fy; document.body.classList.add('cu-fisa'); }
  else if (!fe.hidden) { fe.hidden = true; fe.innerHTML = ''; document.body.classList.remove('cu-fisa'); }
  if (ui.view === 'fisaP' && ui.fisaT) { const r = $(`.dark-r tr[data-t="${ui.fisaT}"]`); if (r) r.classList.add('hl'); }
  m.scrollTop = sy; sagetiProgram();
  const g2 = $('.gw'); if (g2 && gx != null) { g2.scrollLeft = gx; g2.scrollTop = gy; }
  else if (g2 && ui.view === 'program') g2.scrollLeft = 0;
  if (idA) { const e = document.getElementById(idA); if (e && e !== document.activeElement) { e.focus(); try { e.setSelectionRange(selA, selB); } catch (_) {} } }
  if (ui.drawer && ui.drawer.tip === 'proiect' && !ui.drawer.nou) { const l = $('#dsarcini'); if (l) l.innerHTML = listaSarciniProiect(ui.drawer.id); }
  actStergereDrawer();
  try { localStorage.setItem(LS_UI, JSON.stringify({ view: ui.view, fs: ui.fs, fp: ui.fp, sort: ui.sort, raportP: ui.raportP, restranse: ui.restranse || {}, reg: ui.reg })); } catch (_) {}
}
function renderNav() {
  const k = kpi();
  const nr = { proiecte: [S.proiecte.length], sarcini: [k.desch, k.intarz] };
  const it = MOD === 'anon' ? [] : MOD === 'colab' ? [['colab', 'Sarcinile mele', colab.sarcini.filter(t => t.stare !== 'Finalizat').length], ...(proiecteAntem().length ? [['antem', 'Antemăsurători']] : [])]
    : HQ.MENIU.filter(([v]) => ONLINE || v !== 'antem').map(([v, t]) => [v, t, ...(nr[v] || [])]);
  const m = { cauta: poateCauta(), it }, eFisa = ui.view === 'fisaP' || ui.view === 'fisaT';
  $('#navl').innerHTML = HQ.meniu(m, eFisa ? (ui.fisaDin || {}).v || (ui.view === 'fisaT' ? 'sarcini' : 'proiecte') : ui.view === 'astept' ? 'sarcini' : ui.view);
  if (ONLINE) HQ.tineMeniul(MOD === 'anon' ? null : m);          // același meniu în antemăsurători
  HQ.temaUI();
  $('#brand-sub').textContent = MOD === 'anon' || MOD === 'colab' ? 'HH Architects' : S.setari.firma || 'proiecte și sarcini';
  stare();
}
const VIEWS = {};

/* ---------- elemente comune ---------- */
const chip = (t, cls) => t ? `<span class="chip ${cls || ''}">${esc(t)}</span>` : '';
const chipStare = s => chip(s, CL_STARE[s]);
const chipSit = s => chip(s, CL_SIT[s]);
const chipSemnal = s => chip(s, CL_SEMNAL[s]);
/* fixare (pin): proiectele și sarcinile fixate stau primele în liste; se salvează în date (le văd toți) */
const fixat = x => !!(x && x.fixat);
const fixateSus = (arr, get) => { const g = get || (x => x); return [...arr.filter(x => fixat(g(x))), ...arr.filter(x => !fixat(g(x)))]; };
function butonFix(tip, x) {
  if (RO) return x.fixat ? `<span class="rb pin on" title="Fixat sus">${ICON.pin}</span>` : '';
  return `<button class="rb pin ${x.fixat ? 'on' : ''}" data-act="fixeaza" data-tip="${tip}" data-id="${x.id}" title="${x.fixat ? 'Desprinde (nu mai stă primul în listă)' : 'Fixează sus, primul în listă'}">${ICON.pin}</button>`;
}
const prio = p => p ? `<span class="pr ${CL_PRIO[p] || ''}"><i>${SIM_PRIO[p] || '•'}</i>${esc(p)}</span>` : '';
const urgenteSus = (arr, get) => { const g = get || (x => x); return [...arr.filter(x => g(x).prio === 'Urgent'), ...arr.filter(x => g(x).prio !== 'Urgent')]; };   // urgentele (sarcini sau proiecte) stau mereu primele
/* proiect suspendat: sarcinile lui deschise trec pe „Suspendat” și își țin minte prioritatea (prioInainte);
   când proiectul iese din „Suspendat”, o primesc înapoi. Întoarce câte sarcini s-au schimbat. */
function propagaSuspendare(S, p, prioVeche) {
  if (!p || p.prio === prioVeche || (p.prio !== 'Suspendat' && prioVeche !== 'Suspendat')) return 0;
  let n = 0;
  for (const t of S.sarcini) {
    if (t.proiect !== p.id || t.stare === 'Finalizat') continue;
    if (p.prio === 'Suspendat') { if (t.prio !== 'Suspendat') { t.prioInainte = t.prio || ''; t.prio = 'Suspendat'; n++; } }
    else if (t.prio === 'Suspendat' && 'prioInainte' in t) { t.prio = t.prioInainte; delete t.prioInainte; n++; }
  }
  return n;
}
const prioPentru = (pid, prio) => (proiectDupaId(pid) || {}).prio === 'Suspendat' ? { prio: 'Suspendat', prioInainte: prio || '' } : { prio: prio || '' };   // sarcină nouă într-un proiect suspendat
function anuntaSuspendare(p, n) {
  if (!n || !p) return;
  toast(p.prio === 'Suspendat' ? `Am suspendat și ${n === 1 ? 'sarcina deschisă' : `cele ${n} sarcini deschise`} ale proiectului.` : `${n === 1 ? 'Sarcina proiectului și-a' : `Cele ${n} sarcini ale proiectului și-au`} primit înapoi prioritatea de dinainte.`);
}
function optiuniPrio(val) {
  const l = val && !PRIORITATI.includes(val) ? [...PRIORITATI, val] : PRIORITATI;
  return '<option value="">—</option>' + l.map(p => `<option value="${esc(p)}" ${p === val ? 'selected' : ''}>${SIM_PRIO[p] || '•'} ${esc(p)}</option>`).join('');
}
function dataScurta(d) { if (!d) return ''; const [y, m, z] = d.split('-').map(Number); return z + ' ' + LUNI_SC[m - 1] + (String(y) === azi().slice(0, 4) ? '' : ' ' + y); }
function zile(z) {
  if (z == null || z === '') return '';
  const c = z < 0 ? 'z-rd' : z === 0 ? 'z-or' : z <= 7 ? 'z-am' : '';
  return `<span class="z ${c}">${z}</span>`;
}
function progres(x) {
  if (x == null) return '<span class="mut2">fără sarcini</span>';
  return `<div class="prog"><div class="tr"><i style="width:${Math.round(x * 100)}%"></i></div><span>${pct(x)}</span></div>`;
}
function dataIn(name, val, extra) {
  return `<span class="dw ${extra || ''}"><input class="in datein" name="${name}" ${extra === 'inl' ? `id="${name}"` : ''} value="${fmt(val)}" placeholder="zz.ll.aaaa" autocomplete="off"><button type="button" class="db" data-act="cal" tabindex="-1" title="Calendar">${ICON.cal}</button></span>`;
}
function optiuni(lista, val, gol) {
  let h = gol != null ? `<option value="">${esc(gol)}</option>` : '';
  const l = val && !lista.includes(val) ? [...lista, val] : lista;
  return h + l.map(x => `<option ${x === val ? 'selected' : ''}>${esc(x)}</option>`).join('');
}
/* ---------- responsabilii: din birou sau din afară ----------
   S.setari.oameni[nume] = { grup: 'birou' | 'extern', tel, scris }; fără grup ales: cine are cont în aplicație e din birou, restul din afară */
const omul = n => (S.setari.oameni || {})[n] || {};
const eBirou = n => omul(n).grup ? omul(n).grup === 'birou' : !!(ONLINE && contDupaResp(n));
function scrieOm(S, n, v) { const o = S.setari.oameni = S.setari.oameni || {}; o[n] = Object.assign({}, o[n], v); }
function grupeResp(L, o) {                                 // <optgroup> Birou / Din afară
  const b = L.filter(eBirou), e = L.filter(n => !eBirou(n)), g = (et, l) => l.length ? `<optgroup label="${et}">${l.map(o).join('')}</optgroup>` : '';
  return b.length && e.length ? g('Birou', b) + g('Din afara biroului', e) : L.map(o).join('');
}
function optiuniResp(val, numeT, gol) {
  const L = S.liste.responsabili, k = cheieText(numeT || '');
  const lucrat = k ? L.filter(r => S.sarcini.some(t => t.resp === r && cheieText(t.nume) === k)) : [];   // au mai avut specialitatea asta
  const rest = L.filter(r => !lucrat.includes(r));
  const o = r => `<option value="${esc(r)}" ${r === val ? 'selected' : ''}>${esc(r)}</option>`;
  let h = `<option value="">${gol || '— nealocat —'}</option>`;
  if (val && !L.includes(val)) h += `<option value="${esc(val)}" selected>${esc(val)} (nu e în listă)</option>`;
  h += lucrat.length ? `<optgroup label="Au mai lucrat la ${esc(numeT)}">${lucrat.map(o).join('')}</optgroup>${!rest.length ? '' : rest.some(eBirou) && !rest.every(eBirou) ? grupeResp(rest, o) : `<optgroup label="Ceilalți">${rest.map(o).join('')}</optgroup>`}` : grupeResp(rest, o);
  return h + '<option value="__nou">+ Adaugă un nume nou…</option>';
}
async function respNou() {
  setTimeout(() => { const i = $('#respNume'); if (i) i.focus(); }, 30);
  const r = await intreaba('Responsabil nou', `<form class="f" onsubmit="return false"><label>Nume</label><input class="in" id="respNume" data-enter="ok" placeholder="ex. ing. Ionescu (rezistență)"><label>Unde lucrează</label><select class="in" id="respGrup"><option value="extern">Din afara biroului</option><option value="birou">În birou</option></select></form><p class="note">Se adaugă și în lista „Responsabili specialități” din Liste și setări.</p>`, [['ok', 'Adaugă', 'pri'], ['nu', 'Renunță']]);
  const v = r === 'ok' && $('#respNume') ? $('#respNume').value.trim().replace(/\s+/g, ' ') : '';
  if (!v) return '';
  const ex = S.liste.responsabili.find(x => cheieText(x) === cheieText(v)), grup = $('#respGrup').value;
  if (ex) return ex;
  modifica(S => { S.liste.responsabili.push(v); scrieOm(S, v, { grup }); });
  return v;
}
function optiuniProiecte(val) {
  return `<option value="">— fără proiect —</option>` + S.proiecte.map(p => `<option value="${p.id}" ${p.id === val ? 'selected' : ''}>${esc(p.nume)}${p.cod ? ' · ' + esc(p.cod) : ''}</option>`).join('');
}
function th(view, k, t, cls) {
  const s = ui.sort[view];
  const ar = s && s.k === k ? `<span class="ar">${s.d > 0 ? '▲' : '▼'}</span>` : '';
  return `<th class="s ${cls || ''}" data-act="sort" data-view="${view}" data-k="${k}">${t}${ar}</th>`;
}
function sortSpan(view, k, t) {                                // două sortări în același cap de coloană (Nr. / Data)
  return th(view, k, t).replace(/^<th/, '<span').replace(/<\/th>$/, '</span>');
}
function sorteaza(view, arr, getters) {
  const s = ui.sort[view]; if (!s || !getters[s.k]) return arr;
  const g = getters[s.k];
  return arr.map((x, i) => ({ x, i, v: g(x) })).sort((a, b) => {
    const ea = a.v == null || a.v === '', eb = b.v == null || b.v === '';
    if (ea || eb) return ea && eb ? a.i - b.i : ea ? 1 : -1;
    const r = typeof a.v === 'number' && typeof b.v === 'number' ? a.v - b.v : String(a.v).localeCompare(String(b.v), 'ro');
    return r ? r * s.d : a.i - b.i;
  }).map(o => o.x);
}

/* ---------- AUTENTIFICARE (linkul e privat) ---------- */
VIEWS.colab = () => vColab();
VIEWS.antem = () => vAntem();
VIEWS.login = () => `<div class="login"><div class="lg-c"><div class="lg-logo">${$('.brand .logo') ? $('.brand .logo').innerHTML : ''}</div>
  <h1>Proiecte HH</h1><p class="mut">Proiectele, sarcinile și registrele HH Architects. Aplicația e privată: intră în cont ca să vezi datele.</p>
  <button class="btn pri" data-act="cont">Intră în cont</button></div></div>`;

/* ---------- PANOU ---------- */
/* evoluția pe ultimele 8 săptămâni, din termene și din data finalizării (t.fin); ultimul punct = azi */
function evolutiePanou(ts) {
  const a = azi(), N = 8, zile = Array.from({ length: N }, (_, i) => plus(a, -7 * (N - 1 - i)));
  const deschisaLa = (t, D) => t.stare !== 'Finalizat' || (!!t.fin && t.fin > D);                        // finalizată fără dată: nu o socotesc
  return {
    intarz: zile.map(D => ts.filter(t => t.termen && t.termen < D && deschisaLa(t, D)).length),
    fin: zile.map(D => ts.filter(t => t.stare === 'Finalizat' && t.fin && t.fin > plus(D, -7) && t.fin <= D).length),
    urm: Array.from({ length: 8 }, (_, i) => { const z = plus(a, i); return { z, n: ts.filter(t => deschisa(t) && t.termen === z).length }; })
  };
}
const SAGEATA = { sus: '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M6 9.5V2.5M2.75 5.75 6 2.5l3.25 3.25" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  jos: '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M6 2.5v7M2.75 6.25 6 9.5l3.25-3.25" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  egal: '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 6h7" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>' };
const insigna = (cls, sageata, text, titlu) => `<span class="ktr ${cls}"${titlu ? ` title="${esc(titlu)}"` : ''}>${sageata ? SAGEATA[sageata] : ''}${text}</span>`;
function sparkline(v, id, eticheta) {                      // linie cu umplere; se întinde pe lățimea cardului
  const W = 200, H = 44, max = Math.max(...v, 1), n = v.length;
  const p = v.map((y, i) => [i * W / (n - 1), H - 4 - (y / max) * (H - 12)]);
  const d = p.map((q, i) => (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join(' ');
  const u = p[n - 1];
  return `<div class="kspark" title="${esc(eticheta)}"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="currentColor" stop-opacity=".2"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>
    <path d="${d} L${W} ${H} L0 ${H}Z" fill="url(#${id})"/><path d="${d}" fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round"/></svg>
    <i class="kdot" style="top:${(u[1] / H * 100).toFixed(1)}%"></i></div>`;
}
VIEWS.panou = () => {
  const resp = ui.pResp && S.sarcini.some(t => t.resp === ui.pResp) ? ui.pResp : '';
  const ts = resp ? S.sarcini.filter(t => t.resp === resp) : S.sarcini;
  const k = kpi(ts), ev = evolutiePanou(ts), a = azi(), a7 = plus(a, 7), MAXG = 6;
  const ora_ = new Date().getHours(), salut = ora_ < 11 ? 'Bună dimineața' : ora_ < 18 ? 'Bună ziua' : 'Bună seara';
  const cine = ONLINE && nor.user && !RO ? numeEditor(nor.user.email) : '';
  // indicatori
  const activ = p => !['Finalizat', 'Suspendat'].includes(p.faza);
  const proiecteActive = S.proiecte.filter(p => p.faza !== 'Finalizat' && (!resp || ts.some(t => t.proiect === p.id && deschisa(t))));
  const sit = { ok: 0, risc: 0, dep: 0 }, progr = [];
  proiecteActive.filter(activ).forEach(p => { const c = calcP(p); if (c.sit === 'Depășit') sit.dep++; else if (c.sit === 'În întârziere') sit.risc++; else sit.ok++; if (c.prog != null) progr.push(c.prog); });
  const progMed = progr.length ? Math.round(progr.reduce((x, y) => x + y, 0) / progr.length * 100) : null;
  const nSit = sit.ok + sit.risc + sit.dep;
  const finS = ev.fin[7], finA = ev.fin[6], dI = ev.intarz[7] - ev.intarz[6];
  const ZI_INI = ['D', 'L', 'M', 'M', 'J', 'V', 'S'], maxU = Math.max(...ev.urm.map(x => x.n), 1);
  const kc = (l, v, extra, badge, viz, nota, f, kid) => `<button class="kpi" data-k="${kid}" data-act="go" data-v="${f[0]}" ${f[1] ? `data-f="${f[1]}"` : ''}${resp && f[0] === 'sarcini' ? ` data-q="${esc(resp)}"` : ''}>
    <div class="k-h"><span class="k-l">${l}</span>${badge}</div>
    <div class="k-in"><div class="k-v"><b>${v}</b>${extra ? `<span>${extra}</span>` : ''}</div>
    <div class="k-viz">${viz}</div><div class="k-n">${nota}</div></div></button>`;
  const kpis = [
    kc('Proiecte active', proiecteActive.length, resp ? `cu sarcinile lui ${esc(resp.split(' ').slice(-1)[0])}` : `din ${k.pt}`,
      progMed == null ? '' : insigna('neutru', '', `Ø ${progMed}% progres`, 'Progresul mediu al proiectelor active'),
      `<div class="kseg">${nSit ? `<i class="ok" style="flex:${sit.ok}"></i><i class="am" style="flex:${sit.risc}"></i><i class="rd" style="flex:${sit.dep}"></i>` : '<i style="flex:1"></i>'}</div>`,
      `<span class="lg ok" title="În lucru">${sit.ok} în lucru</span><span class="lg am" title="În întârziere">${sit.risc} întârziere</span><span class="lg rd" title="Depășite">${sit.dep} ${sit.dep === 1 ? 'depășit' : 'depășite'}</span>`, ['proiecte'], 'p'),
    kc('Sarcini deschise', k.desch, `${k.lucru} în lucru`,
      insigna(finS >= finA && finS ? 'bine' : 'neutru', finS > finA ? 'sus' : finS < finA ? 'jos' : '', `${finS} ${finS === 1 ? 'finalizată' : 'finalizate'}`, `${finS} finalizate în ultimele 7 zile · în săptămâna dinainte: ${finA}`),
      sparkline(ev.fin, 'spk-fin', 'Sarcini finalizate pe săptămână: ' + ev.fin.join(', ')), 'Finalizate pe săptămână', ['sarcini', 'deschise'], 'd'),
    kc('Întârziate', k.intarz, k.intarz ? 'cu termenul depășit' : 'nimic întârziat',
      insigna(dI < 0 ? 'bine' : dI > 0 ? 'rau' : 'neutru', dI < 0 ? 'jos' : dI > 0 ? 'sus' : '', dI ? `${dI > 0 ? '+' : '−'}${Math.abs(dI)} în 7 zile` : 'neschimbat', `acum 7 zile: ${ev.intarz[6]} · azi: ${ev.intarz[7]}`),
      sparkline(ev.intarz, 'spk-int', 'Sarcini întârziate la sfârșitul fiecărei săptămâni: ' + ev.intarz.join(', ')), 'Evoluția în ultimele 8 săptămâni', ['sarcini', 'intarziate'], k.intarz ? 'i' : 'i0'),
    kc('În următoarele 7 zile', k.s7, 'cu termen',
      k.azi ? insigna('atent', '', `${k.azi} azi`, 'Sarcini cu termen azi') : insigna('neutru', '', 'nimic azi'),
      `<div class="kbars">${ev.urm.map((x, i) => `<span class="${i === 0 ? 'az' : ''} ${zs(x.z) === 0 || zs(x.z) === 6 ? 'we' : ''}" title="${esc(fmtL(x.z))}: ${x.n} ${x.n === 1 ? 'sarcină' : 'sarcini'}"><i style="height:${x.n ? Math.max(14, Math.round(x.n / maxU * 100)) : 0}%"></i></span>`).join('')}</div>`,
      `<span class="kdays">${ev.urm.map((x, i) => `<b class="${i === 0 ? 'az' : ''}">${i === 0 ? 'azi' : ZI_INI[zs(x.z)]}</b>`).join('')}</span>`, ['sarcini', '7zile'], 's')
  ];
  // Săptămâna aceasta: întârziate, urgente, cu termen în 7 zile, fixate (fiecare sarcină o singură dată)
  const desch = dupaTermen(ts), vazut = new Set();
  const grupa = (titlu, cls, f, filtru) => { const l = desch.filter(x => !vazut.has(x.id) && f(x)); l.forEach(x => vazut.add(x.id)); return { titlu, cls, ts: l, filtru }; };
  const grupe = [
    grupa('Întârziate', 'rd', x => x.termen && x.termen < a, 'intarziate'),
    grupa('Urgente', 'rd', x => x.prio === 'Urgent', 'deschise'),
    grupa('Termen în următoarele 7 zile', 'am', x => x.termen && x.termen >= a && x.termen <= a7, '7zile'),
    grupa('Fixate', '', x => fixat(x), 'deschise')
  ].filter(g => g.ts.length);
  const zileS = z => z == null ? '' : z < 0 ? `<span class="zl rd">întârziată ${-z} ${-z === 1 ? 'zi' : 'zile'}</span>` : z === 0 ? '<span class="zl or">azi</span>' : `<span class="zl ${z <= 7 ? 'am' : ''}">${z} ${z === 1 ? 'zi' : 'zile'}</span>`;
  const randS = x => `<div class="sr" data-act="openT" data-id="${x.id}"><div class="sr-n">${x.prio === 'Urgent' || x.prio === 'Ridicată' ? `<i class="psym ${CL_PRIO[x.prio]}" title="${x.prio}">${SIM_PRIO[x.prio]}</i>` : ''}<span class="tn">${esc(x.nume)}</span>${x.fixat ? `<i class="sr-pin" title="Fixată">${ICON.pin}</i>` : ''}<small>${esc(numeProiect(x.proiect) || 'fără proiect')}</small></div>
    <div class="sr-t">${chipT(x)}<span class="sr-d">${x.termen ? dataScurta(x.termen) : ''}${zileS(zileRamase(x))}</span></div></div>`;
  const saptamana = grupe.length ? grupe.map(g => `<div class="sg-h ${g.cls}">${g.titlu} <em>${g.ts.length}</em></div><div class="lst">${g.ts.slice(0, (ui.pext || {})['sapt-' + g.filtru + '-' + g.cls] ? g.ts.length : MAXG).map(randS).join('')}</div>${g.ts.length > MAXG ? `<button class="lnk pmore" data-act="pExt" data-k="sapt-${g.filtru}-${g.cls}">${(ui.pext || {})['sapt-' + g.filtru + '-' + g.cls] ? 'Arată mai puține' : `+ încă ${g.ts.length - MAXG}`}</button>` : ''}`).join('')
    : '<div class="empty">Nimic întârziat, urgent sau cu termen în următoarele 7 zile.</div>';
  // Proiecte de urmărit: depășite, în întârziere, urgente, fixate (doar cele active)
  const ORD = { 'Depășit': 0, 'În întârziere': 1 };
  const urm = proiecteActive.filter(activ).map(p => ({ p, c: calcP(p) }))
    .filter(({ p, c }) => c.sit in ORD || p.prio === 'Urgent' || p.fixat)
    .sort((x, y) => ((x.c.sit in ORD ? ORD[x.c.sit] : x.p.prio === 'Urgent' ? 2 : 3) - (y.c.sit in ORD ? ORD[y.c.sit] : y.p.prio === 'Urgent' ? 2 : 3)) || ((x.p.termen || '9999') < (y.p.termen || '9999') ? -1 : 1));
  const randP = ({ p, c }) => `<div class="pu" data-act="openP" data-id="${p.id}"><div class="pu-h"><span class="pu-n">${p.cod ? `<span class="cod">${esc(p.cod)}</span> ` : ''}${p.prio === 'Urgent' ? `<i class="psym p-urg" title="Urgent">●</i>` : ''}<span class="tn">${esc(p.nume)}</span>${p.fixat ? `<i class="sr-pin" title="Fixat">${ICON.pin}</i>` : ''}</span>${chipSit(c.sit)}</div>
    <div class="mbar pu-bar ${c.sit === 'Depășit' ? 'rd' : c.sit === 'În întârziere' ? 'am' : ''}"><i style="width:${Math.round((c.prog || 0) * 100)}%"></i></div>
    <div class="pu-s"><b>${c.prog == null ? 'fără sarcini' : pct(c.prog)}</b> · ${p.termen ? `termen ${dataScurta(p.termen)}, ${c.zr < 0 ? `<span class="late">depășit cu ${-c.zr} ${-c.zr === 1 ? 'zi' : 'zile'}</span>` : c.zr === 0 ? 'azi' : `${c.zr} ${c.zr === 1 ? 'zi' : 'zile'}`}` : 'fără termen final'} · ${c.desch} ${c.desch === 1 ? 'sarcină deschisă' : 'sarcini deschise'}</div></div>`;
  // filtrul după responsabil (doar pentru Panou)
  const persoane = [...new Set([...S.liste.responsabili, ...S.sarcini.map(t => t.resp).filter(Boolean)])].filter(n => S.sarcini.some(t => t.resp === n && deschisa(t)));
  const filtru = persoane.length ? `<label class="btn fbtn ${resp ? 'on' : ''}" title="Arată Panoul doar pentru sarcinile unui responsabil">${ICON.filtru}<span>${resp ? esc(resp) : 'Toți responsabilii'}</span><svg class="car" viewBox="0 0 10 6" aria-hidden="true"><path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
    <select data-chg="panouResp" aria-label="Filtrează Panoul după responsabil"><option value="">Toți responsabilii</option>${persoane.map(n => `<option ${n === resp ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>${resp ? `<button class="btn ghost sm fclr" data-act="panouResp" title="Renunță la filtru">✕</button>` : ''}` : '';
  const rezumat = k.intarz || k.s7 ? `${k.intarz ? `<b class="late">${k.intarz} ${k.intarz === 1 ? 'sarcină întârziată' : 'sarcini întârziate'}</b>` : 'Nicio sarcină întârziată'}${k.s7 ? ` și ${k.s7} cu termen în următoarele 7 zile` : ''}${resp ? ` pentru ${esc(resp)}` : ''}.` : `Nimic întârziat și niciun termen în următoarele 7 zile${resp ? ` pentru ${esc(resp)}` : ''}.`;
  const nAct = acteDeAnuntat(ts).length, rezActe = nAct ? ` <b class="late">${nAct} ${nAct === 1 ? 'act expiră curând sau a expirat' : 'acte expiră curând sau au expirat'}.</b>` : '';
  return `<div class="panou">
  <header class="ph"><div><div class="eyebrow">${fmtL(a)}${S.setari.firma ? ' · ' + esc(S.setari.firma) : ''}</div><h1>${cine ? `${salut}, ${esc(cine)}` : 'Panou de proiecte'}</h1><div class="sub">${rezumat}${rezActe}</div></div>
    <div class="ph-a">${filtru}<button class="btn pri" data-act="nouT">${ICON.plus}Sarcină nouă</button></div></header>
  <section class="kpis k4">${kpis.join('')}</section>
  <div class="grid2 pgrid">
    <section class="card"><div class="ch"><i class="ch-i" aria-hidden="true">${ICON.sarcini}</i><h2>Săptămâna aceasta</h2><span class="sp"></span><button class="lnk" data-act="go" data-v="sarcini" data-f="deschise"${resp ? ` data-q="${esc(resp)}"` : ''}>Toate sarcinile →</button></div>${saptamana}</section>
    <section class="card"><div class="ch"><i class="ch-i" aria-hidden="true">${ICON.proiecte}</i><h2>Proiecte de urmărit</h2>${urm.length ? `<span class="cnt">${urm.length}</span>` : ''}<span class="sp"></span><button class="lnk" data-act="go" data-v="proiecte">Toate proiectele →</button></div>
      ${urm.length ? urm.map(randP).join('') : '<div class="empty">Niciun proiect depășit, în întârziere, urgent sau fixat.</div>'}</section>
  </div>
  ${panouActe(ts)}
  ${panouFluxuri(ts)}
</div>`;
};

/* Panou: avize, specialități, responsabili */
function panouFluxuri(ts) {
  ts = ts || S.sarcini;
  const MAX = 5, a = azi();
  const cod = t => { const p = proiectDupaId(t.proiect); return p ? (p.cod || p.nume) : 'fără proiect'; };
  const codNume = t => { const p = proiectDupaId(t.proiect); return p ? [p.cod, p.nume].filter(Boolean).join(' · ') : 'fără proiect'; };   // cod, apoi titlul proiectului
  const ext = ui.pext || {}, cate = (k, n) => ext[k] ? n : MAX;
  const sumar = (f, ts, fara) => `<div class="psum">${f.stadii.filter(v => !fara.includes(v)).map(v => [v, ts.filter(t => (t[f.k] || '') === v).length]).filter(([, n]) => n)
    .map(([v, n]) => `<span class="chip xs ${f.cl[v]}">${esc(stadiuTxt(v))} <b>${n}</b></span>`).join('')}</div>`;
  const maiMulte = (k, n) => n > MAX ? `<button class="lnk pmore" data-act="pExt" data-k="${k}">${ext[k] ? 'Arată mai puține' : `+ încă ${n - MAX}`}</button>` : '';
  const carduri = [];
  if (S.setari.catAvize) {
    const av = dupaTermenStabil(ts.filter(t => eAviz(t) && t.stare !== 'Finalizat'));
    carduri.push(`<section class="card"><div class="ch"><i class="ch-i" aria-hidden="true">${ICON.registre}</i><h2>Avize și autorizații</h2><span class="mut">${av.length} deschise</span><span class="sp"></span><button class="lnk" data-act="go" data-v="sarcini" data-f="avize">Toate →</button></div>
      ${av.length ? sumar(FLUX.aviz, av, FLUX.aviz.gata) + '<div class="lst">' + av.slice(0, cate('av', av.length)).map(t => { const z = zileRamase(t); return `<div class="prow" data-act="openT" data-id="${t.id}">
        <div class="pn"><span class="tn">${esc(t.nume)}</span><small>${esc(codNume(t))}${t.termen ? ' · termen ' + fmtSc(t.termen) : ''}</small></div>${chipFlux(FLUX.aviz, t.aviz, 'xs')}<span class="pz">${zile(z)}</span></div>`; }).join('') + '</div>' + maiMulte('av', av.length)
        : '<div class="empty">Niciun aviz în lucru.</div>'}</section>`);
  }
  if (S.setari.catSpec) {
    const rang = t => ({ 'de verificat': 0, 'observații': 1 })[t.spec] ?? 2;
    const sp = dupaTermenStabil(ts.filter(t => eSpec(t) && t.stare !== 'Finalizat')).map((t, i) => ({ t, i })).sort((x, y) => rang(x.t) - rang(y.t) || x.i - y.i).map(x => x.t);
    const med = sp.length ? Math.round(sp.reduce((x, t) => x + progresT(t), 0) / sp.length) : 0;
    carduri.push(`<section class="card"><div class="ch"><i class="ch-i" aria-hidden="true">${ICON.liste}</i><h2>Specialități</h2><span class="mut">${sp.length ? `${sp.length} deschise · progres mediu ${med}%` : ''}</span><span class="sp"></span><button class="lnk" data-act="go" data-v="sarcini" data-f="spec">Toate →</button></div>
      ${sp.length ? sumar(FLUX.spec, sp, ['finalizat']) + '<div class="lst">' + sp.slice(0, cate('sp', sp.length)).map(t => `<div class="prow" data-act="openT" data-id="${t.id}">
        <div class="pn"><span class="tn">${esc(t.nume)}</span><small>${esc(codNume(t))} · ${t.resp ? esc(t.resp) : '<i>fără responsabil</i>'}</small></div>${chipFlux(FLUX.spec, t.spec, 'xs')}<span class="pp">${progresT(t)}%</span></div>`).join('') + '</div>' + maiMulte('sp', sp.length)
        : '<div class="empty">Nicio specialitate în lucru.</div>'}</section>`);
  }
  // responsabili: sarcinile deschise ale fiecăruia
  const desch = ts.filter(t => t.stare !== 'Finalizat' && t.resp);
  const nume = ts !== S.sarcini ? [...new Set(desch.map(t => t.resp))] : [...S.liste.responsabili, ...new Set(desch.map(t => t.resp).filter(r => !S.liste.responsabili.includes(r)))];   // cu filtru: doar cine apare în sarcinile filtrate
  const rand = nume.map(n => { const ts = dupaTermenStabil(desch.filter(t => t.resp === n)); return { n, ts, intarz: ts.filter(t => t.termen && t.termen < a).length, urm: ts.find(t => t.termen), med: ts.length ? Math.round(ts.reduce((x, t) => x + progresT(t), 0) / ts.length) : 0 }; });
  const cu = rand.filter(x => x.ts.length).sort((x, y) => y.intarz - x.intarz || (x.urm ? x.urm.termen : '9') .localeCompare(y.urm ? y.urm.termen : '9')), fara = rand.filter(x => !x.ts.length);
  const nealoc = S.setari.catSpec && ts === S.sarcini ? S.sarcini.filter(t => eSpec(t) && t.stare !== 'Finalizat' && !t.resp).length : 0;
  const randR = x => `<div class="prow" data-act="go" data-v="sarcini" data-f="deschise" data-q="${esc(x.n)}" title="Arată sarcinile deschise ale lui ${esc(x.n)}">
      <div class="pn"><span class="tn">${esc(x.n)}</span><small>${x.ts.length} ${x.ts.length === 1 ? 'sarcină deschisă' : 'sarcini deschise'}${x.urm ? ` · următorul termen ${fmtSc(x.urm.termen)} (${esc(x.urm.nume)}, ${esc(cod(x.urm))})` : ''}</small></div>
      ${x.intarz ? `<span class="chip xs z-rd">${x.intarz} întârziat${x.intarz === 1 ? 'ă' : 'e'}</span>` : '<span></span>'}<span class="pp" title="progres mediu">${x.med}%</span></div>`;
  const grupR = (k, et, l) => l.length ? `<div class="sg-h">${et}<em>${l.length}</em></div><div class="lst">${l.slice(0, cate(k, l.length)).map(randR).join('')}</div>${maiMulte(k, l.length)}` : '';
  carduri.push(`<section class="card"><div class="ch"><i class="ch-i" aria-hidden="true">${ICON.mesaj}</i><h2>Responsabili</h2><span class="sp"></span><button class="lnk" data-act="go" data-v="astept">Ce așteptăm →</button></div>
    ${cu.length ? grupR('rs', 'Din afara biroului', cu.filter(x => !eBirou(x.n))) + grupR('rb', 'Birou', cu.filter(x => eBirou(x.n))) : `<div class="empty">${nume.length ? 'Niciun responsabil nu are sarcini deschise.' : 'Adaugă responsabilii în Liste și setări, apoi alege-i la sarcini.'}</div>`}
    ${fara.length ? `<p class="pnote" title="${fara.map(x => esc(x.n)).join(', ')}">${fara.length} ${fara.length === 1 ? 'responsabil' : 'responsabili'} fără sarcini deschise</p>` : ''}
    ${nealoc ? `<p class="pnote"><button class="lnk" data-act="go" data-v="sarcini" data-f="spec">${nealoc} ${nealoc === 1 ? 'specialitate deschisă nu are' : 'specialități deschise nu au'} responsabil →</button></p>` : ''}</section>`);
  return `<div class="grid3">${carduri.join('')}</div>`;
}

/* ---------- PROIECTE ---------- */
/* coloana „Sarcini și avize”: sarcinile deschise cu starea lor, apoi avizele cu stadiul lor */
function detaliiProiect(p) {
  const a = azi();
  const sarc = dupaTermen().filter(x => x.proiect === p.id && !inFlux(x));
  const av = sarciniProiect(p.id).filter(eAviz).map((x, i) => ({ x, i }))
    .sort((u, v) => (gata(u.x) - gata(v.x)) || ((u.x.termen || '9999') < (v.x.termen || '9999') ? -1 : (u.x.termen || '9999') > (v.x.termen || '9999') ? 1 : u.i - v.i)).map(o => o.x);
  const sp = sarciniProiect(p.id).filter(eSpec);
  const termen = x => { const s = eAviz(x) && stareAct(x); return s && s.cls !== 'ok' ? `<span class="pt ${s.cls === 'rd' ? 'late' : ''}" title="${esc(s.txt)}">exp. ${dataScurta(x.actVal)}</span>` : termen0(x); };
  const termen0 = x => x.termen && x.stare !== 'Finalizat' ? `<span class="pt ${x.termen < a ? 'late' : ''}">${dataScurta(x.termen)}</span>` : '<span class="pt"></span>';
  const rand = (x, chip) => `<div class="pd-r" data-act="openT" data-id="${x.id}"><span class="pd-n" title="${esc(x.nume)}">${x.prio === 'Urgent' || x.prio === 'Ridicată' ? `<i class="psym ${CL_PRIO[x.prio]}">${SIM_PRIO[x.prio]}</i>` : ''}${esc(x.nume)}</span>${chip}${termen(x)}</div>`;
  const col = (titlu, corp) => `<div class="pd-c"><div class="pd-h">${titlu}</div>${corp}</div>`;
  return `<div class="pd">
    ${col(`Sarcini deschise · ${sarc.length}`, sarc.length ? sarc.map(x => rand(x, `<span class="chip xs ${CL_STARE[x.stare]}">${esc(x.stare)}</span>`)).join('') : '<div class="pd-gol">nicio sarcină deschisă</div>')}
    ${col(`Avize · ${av.filter(obtinut).length} din ${av.length} obținute`, av.length ? av.map(x => rand(x, chipFlux(FLUX.aviz, x.aviz, 'xs'))).join('') : '<div class="pd-gol">fără avize</div>')}
    ${col(`Specialități · ${sp.filter(gata).length} din ${sp.length} finalizate${sp.length ? ' · ' + procentSpecii(sp) + '%' : ''}`, sp.length ? `<div class="spp-w">${sp.map(x => { const pr = procentSpec(x); return `<span class="spp ${FLUX.spec.cl[x.spec || '']}" data-act="openT" data-id="${x.id}" title="${esc(x.nume)} — ${esc(stadiuTxt(x.spec))}, ${pr}%${x.resp ? ' · ' + esc(x.resp) : ''}${x.termen && x.stare !== 'Finalizat' ? ' · termen ' + fmt(x.termen) : ''}">${esc(numeScurtSpec(x.nume))}<b>${x.stare === 'Finalizat' ? '✓' : pr + '%'}</b></span>`; }).join('')}</div>` : '<div class="pd-gol">fără specialități</div>')}
  </div>`;
}
VIEWS.proiecte = () => {
  const q = ui.fp.q.trim().toLowerCase(), f = ui.fp.f, a = azi();
  let lista = S.proiecte.map(p => ({ p, c: calcP(p) }));
  const inchis = p => ['Finalizat', 'Suspendat'].includes(p.faza);
  const n = { toate: lista.length, active: 0, risc: 0, inchise: 0, faraTermen: 0 };
  lista.forEach(({ p, c }) => { if (inchis(p)) n.inchise++; else { n.active++; if (!p.termen) n.faraTermen++; } if (['În întârziere', 'Depășit'].includes(c.sit)) n.risc++; });
  lista = lista.filter(({ p, c }) => {
    if (f === 'active' && inchis(p)) return false;
    if (f === 'risc' && !['În întârziere', 'Depășit'].includes(c.sit)) return false;
    if (f === 'inchise' && !inchis(p)) return false;
    if (q && ![p.cod, p.nume, p.loc, p.benef, p.faza, p.obs].join(' ').toLowerCase().includes(q)) return false;
    return true;
  });
  lista = sorteaza('proiecte', lista, {
    cod: x => x.p.cod, nume: x => x.p.nume, benef: x => x.p.benef, faza: x => x.p.faza, prio: x => x.p.prio ? PRIORITATI.indexOf(x.p.prio) : null,
    termen: x => x.p.termen, zile: x => x.c.zr, desch: x => x.c.desch, prog: x => x.c.prog, urm: x => x.c.urm,
    sit: x => ['Depășit', 'În întârziere', 'În lucru', 'Suspendat', 'Finalizat'].indexOf(x.c.sit)
  });
  lista = urgenteSus(fixateSus(lista, x => x.p), x => x.p);
  const desf = ui.pdesf || {}, nCol = 9;
  const segb = (v, t, c) => `<button class="${f === v ? 'on' : ''}" data-act="fp" data-v="${v}">${t}${c == null ? '' : `<em>${c}</em>`}</button>`;
  const zl = (z, fin) => fin || z == null ? '' : z < 0 ? `<div class="zl rd">depășit cu ${-z} ${-z === 1 ? 'zi' : 'zile'}</div>` : z === 0 ? '<div class="zl or">azi</div>' : `<div class="zl ${z <= 14 ? 'am' : ''}">${z} ${z === 1 ? 'zi' : 'zile'}</div>`;
  const rand = ({ p, c }) => {
    const av = sarciniProiect(p.id).filter(eAviz), sp = sarciniProiect(p.id).filter(eSpec), d = !!desf[p.id], fin = p.faza === 'Finalizat';
    const sub = [p.faza, p.benef].filter(Boolean).map(esc).join(' · ');
    return `<tr class="cl ${fin ? 'fin' : ''} ${p.fixat ? 'fixat' : ''} ${p.prio === 'Urgent' && !fin ? 'urg' : ''} ${p.prio === 'Suspendat' && !fin ? 'susp' : ''} ${d ? 'desf' : ''}" data-act="openP" data-id="${p.id}">
    <td class="chv"><button class="chvb" data-act="pDesf" data-id="${p.id}" title="${d ? 'Ascunde detaliile' : 'Arată sarcinile, avizele și specialitățile'}">${d ? '▾' : '▸'}</button></td>
    <td class="pnc"><div class="pnl">${p.cod ? `<span class="cod">${esc(p.cod)}</span>` : ''}<span class="tn">${esc(p.nume)}</span>${chipSterg(p)}</div>${sub ? `<div class="sline" title="${sub}">${sub}</div>` : ''}</td>
    <td><select class="rsel psel ${p.prio ? CL_PRIO[p.prio] || '' : 'gol'}" data-act="stop" data-chg="prioP" data-id="${p.id}" title="Prioritate">${optiuniPrio(p.prio || '')}</select></td>
    <td>${progres(c.prog)}${c.desch || c.fin ? `<div class="zl">${c.desch ? `${c.desch} ${c.desch === 1 ? 'deschisă' : 'deschise'}` : 'toate finalizate'}</div>` : ''}</td>
    <td class="avc">${av.length ? `avize ${av.filter(obtinut).length}/${av.length}` : '<span class="mut2">—</span>'}${sp.length ? `<div class="zl">spec. ${sp.filter(gata).length}/${sp.length} · ${procentSpecii(sp)}%</div>` : ''}</td>
    <td class="tmc">${p.termen ? `<span class="${c.zr < 0 && !fin ? 'late' : ''}">${dataScurta(p.termen)}</span>${zl(c.zr, fin)}` : '<span class="mut2">—</span>'}</td>
    <td>${chipSit(c.sit)}</td>
    <td class="obc"><div class="obs" ${p.obs ? `title="${esc(p.obs)}"` : ''}>${esc(p.obs)}</div></td>
    <td class="acr">${RO ? '' : `${deFinalizat(p) ? `<button class="rb rb-gata" data-act="finalizeazaP" data-id="${p.id}" title="${fin ? 'Finalizează sarcinile rămase' : 'Finalizează proiectul și toate sarcinile lui'}">${ICON.gata}</button>` : ''}<button class="rb" data-act="openP" data-id="${p.id}" title="Editează proiectul">${ICON.edit}</button>`}${butonFix('p', p)}</td></tr>
    ${d ? `<tr class="pdet"><td></td><td colspan="${nCol - 1}">${detaliiProiect(p)}</td></tr>` : ''}`;
  };
  return `
  <header class="ph"><div><h1>Proiecte</h1><div class="sub">${n.active} active · <span class="${n.risc ? 'late' : ''}">${n.risc} în întârziere sau depășite</span>${n.faraTermen ? ` · ${n.faraTermen} fără termen final` : ''}</div></div>
    <button class="btn pri" data-act="nouP">${ICON.plus}Proiect nou</button></header>
  <div class="tb">
    <label class="srch">${ICON.cauta}<input class="in" id="qp" placeholder="Caută proiect, cod, localitate…" value="${esc(ui.fp.q)}"></label>
    <div class="seg">${segb('active', 'Active', n.active)}${segb('risc', 'În întârziere / depășite', n.risc)}${segb('inchise', 'Finalizate / suspendate', n.inchise)}${segb('toate', 'Toate')}</div>
    ${lista.length ? `<button class="btn sm ghost" data-act="pDesfTot" data-v="${lista.every(({ p }) => desf[p.id]) ? 0 : 1}">${lista.every(({ p }) => desf[p.id]) ? 'Restrânge tot' : 'Desfășoară tot'}</button>` : ''}
  </div>
  ${f !== 'active' || q ? `<div class="fbar"><span>Afișez <b>${lista.length}</b> din ${S.proiecte.length} proiecte · filtre active</span><button class="btn sm" data-act="fpReset">✕ Arată proiectele active</button></div>` : ''}
  <div class="tw"><table class="t tp2"><thead><tr><th class="w-chv"></th>
    ${th('proiecte', 'nume', 'Proiect', 'w-p')}${th('proiecte', 'prio', 'Prioritate', 'w-pr')}${th('proiecte', 'prog', 'Progres', 'w-pg')}<th class="w-av">Avize · spec.</th>${th('proiecte', 'termen', 'Termen final', 'w-tm')}${th('proiecte', 'sit', 'Situație', 'w-si')}<th class="w-o">Observații</th><th class="w-acr"></th></tr></thead><tbody>
  ${lista.map(rand).join('') || `<tr><td colspan="${nCol}" class="empty">${S.proiecte.length ? 'Niciun proiect nu se potrivește filtrului.' : 'Niciun proiect încă — apasă „+ Proiect nou”.'}</td></tr>`}
  </tbody></table></div>
  <p class="hint">Click pe un rând deschide fișa proiectului; creionul din dreapta (la trecerea cu mouse-ul) îl editează; săgeata din stânga arată sarcinile, avizele și specialitățile lui. Scurtătură: <kbd>N</kbd> = proiect nou.</p>`;
};

/* ---------- SARCINI ---------- */
function filtruSarcini(t, f, a) {
  switch (f) {
    case 'deschise': return deschisa(t);
    case 'intarziate': return deschisa(t) && t.termen && t.termen < a;
    case '7zile': return deschisa(t) && t.termen && t.termen >= a && t.termen <= plus(a, 7);
    case 'toate': return true;
    case 'avize': return eAviz(t);
    case 'spec': return eSpec(t);
    case 'dupa': return asteapta(t);
    default: return t.stare === f;
  }
}
function randSarcina(t, cuProiect) {
  const fin = t.stare === 'Finalizat', z = zileRamase(t), f = flux(t), pr = progresT(t);
  const sub = [cuProiect ? (t.proiect && numeProiect(t.proiect) ? numeProiect(t.proiect) : 'fără proiect') : '', t.cat, asteapta(t) ? 'după ' + dupaCe(t) : ''].filter(Boolean).map(esc).join(' · ');
  const cod = (proiectDupaId(t.proiect) || {}).cod;
  const zl = fin || z == null ? '' : z < 0 ? `<div class="zl rd">întârziată ${-z} ${-z === 1 ? 'zi' : 'zile'}</div>` : z === 0 ? '<div class="zl or">azi</div>' : `<div class="zl ${z <= 7 ? 'am' : ''}">${z} ${z === 1 ? 'zi' : 'zile'}</div>`;
  return `<tr class="cl ${fin ? 'fin' : ''} ${t.fixat ? 'fixat' : ''} ${t.prio === 'Urgent' && !fin ? 'urg' : ''} ${t.prio === 'Suspendat' && !fin ? 'susp' : ''}" data-act="openT" data-id="${t.id}">
    <td class="ckc"><button class="ck ${fin ? 'on' : ''}" data-act="toggleFin" data-id="${t.id}" title="${fin ? 'Redeschide' : 'Marchează finalizată'}">✓</button></td>
    <td class="snc"><div class="pnl">${cuProiect && cod ? `<span class="cod">${esc(cod)}</span>` : ''}<span class="tn">${esc(t.nume)}</span>${chipSterg(t)}</div>${sub ? `<div class="sline" title="${sub}">${sub}</div>` : ''}</td>
    <td><select class="rsel psel ${t.prio ? CL_PRIO[t.prio] || '' : 'gol'}" data-act="stop" data-chg="prio" data-id="${t.id}" title="Prioritate">${optiuniPrio(t.prio || '')}</select></td>
    <td title="${pr}% · ${esc(progresDin(t))}">${progres(pr / 100)}</td>
    <td><select class="rsel ${t.resp ? '' : 'gol'}" data-act="stop" data-chg="resp" data-id="${t.id}" title="Responsabil">${optiuniResp(t.resp || '', t.nume, '—')}</select></td>
    <td class="tmc">${t.termen ? `<span class="${!fin && z < 0 ? 'late' : ''}">${dataScurta(t.termen)}</span>${zl}` : asteapta(t) ? `<span class="dep-a" title="${esc(titluDupa(t))}">așteaptă</span><div class="zl">${gataDin(t)}</div>` : '<span class="mut2">—</span>'}</td>
    <td class="stc">${f
      ? `<select class="chs ${f.cl[t[f.k] || '']}" data-act="stop" data-chg="stadiu" data-id="${t.id}" title="Stadiu ${f.et}">${f.stadii.map(v => `<option value="${v}" ${v === (t[f.k] || '') ? 'selected' : ''}>${f.et}: ${stadiuTxt(v)}</option>`).join('')}</select>`
      : `<select class="chs ${CL_STARE[t.stare]}" data-act="stop" data-chg="stare" data-id="${t.id}">${STARI.map(s => `<option ${s === t.stare ? 'selected' : ''}>${s}</option>`).join('')}</select>`}</td>
    <td class="obc"><div class="obs" ${t.obs ? `title="${esc(t.obs)}"` : ''}>${esc(t.obs)}</div></td>
    <td class="acr">${RO ? '' : `<button class="rb" data-act="openT" data-id="${t.id}" title="Editează sarcina">${ICON.edit}</button>`}${butonFix('t', t)}</td></tr>`;
}
/* =====================================================================
   CE AȘTEPTĂM: sarcinile deschise, grupate pe omul de la care le așteptăm
   ===================================================================== */
const nZile = n => n + (n === 1 ? ' zi' : n % 100 > 0 && n % 100 < 20 ? ' zile' : ' de zile');
const inLucruT = t => { const p = proiectDupaId(t.proiect); return deschisa(t) && !asteapta(t) && t.prio !== 'Suspendat' && !(p && (p.prio === 'Suspendat' || ['Finalizat', 'Suspendat'].includes(p.faza))); };
const deCand = t => { const d = t.inceput || (t.creatLa || '').slice(0, 10); return d ? dif(d, azi()) : null; };   // zile de la începutul sarcinii (sau de când a fost scrisă)
const numeCod = id => { const p = proiectDupaId(id); return p ? [p.cod, p.nume].filter(Boolean).join(' · ') : 'Fără proiect'; };
function oameniAsteptati() {
  const a = azi(), m = new Map();
  for (const t of dupaTermen(S.sarcini.filter(inLucruT))) { const r = t.resp || ''; if (!m.has(r)) m.set(r, []); m.get(r).push(t); }
  return [...m].map(([n, ts]) => ({ n, ts, int: ts.filter(t => t.termen && t.termen < a).length, vechi: Math.max(0, ...ts.map(t => deCand(t) || 0)) }))
    .sort((x, y) => y.int - x.int || (x.ts[0].termen || '9999').localeCompare(y.ts[0].termen || '9999') || y.vechi - x.vechi);
}
VIEWS.astept = () => {
  const toti = oameniAsteptati(), fara = toti.find(x => !x.n), cu = toti.filter(x => x.n), ext = ui.pext || {}, MAX = 6;
  const af = cu.filter(x => !eBirou(x.n)), bi = cu.filter(x => eBirou(x.n)), v = ui.ast === 'birou' ? 'birou' : 'extern', L = v === 'birou' ? bi : af;
  const dupaA = S.sarcini.filter(asteapta).length, sus = S.sarcini.filter(t => deschisa(t) && !inLucruT(t)).length - dupaA, euUid = ONLINE && nor.user ? nor.user.uid : '';
  const rand = (t, al) => {
    const z = zileRamase(t), d = deCand(t);
    const sub = [esc(numeCod(t.proiect)), t.spec || t.aviz ? esc(stadiuTxt(t.spec || t.aviz)) : t.stare !== 'Neînceput' ? esc(t.stare.toLowerCase()) : '', d > 0 ? `<span title="${t.inceput ? 'De la data începerii din fișa sarcinii' : 'De când a fost scrisă sarcina'}">${t.inceput ? 'începută' : 'scrisă'} acum ${nZile(d)}</span>` : ''].filter(Boolean).join(' · ');
    const zl = z == null ? '<div class="zl">fără termen</div>' : `<div class="zl ${z < 0 ? 'rd' : z <= 7 ? 'am' : ''}">${z < 0 ? 'întârziată ' + nZile(-z) : z === 0 ? 'azi' : 'în ' + nZile(z)}<small>${fmtSc(t.termen)}</small></div>`;
    return `<div class="prow asr ${al ? 'al' : ''}" data-act="openT" data-id="${t.id}"><div class="pn"><span class="tn">${esc(t.nume)}</span><small>${sub}</small></div>${zl}${al && !RO ? `<select class="rsel gol" data-act="stop" data-chg="resp" data-id="${t.id}" title="Alege responsabilul">${optiuniResp('', t.nume, 'Alege…')}</select>` : ''}</div>`;
  };
  const lista = (k, ts, al) => `<div class="lst">${ts.slice(0, ext[k] ? ts.length : MAX).map(t => rand(t, al)).join('')}</div>${ts.length > MAX ? `<button class="lnk pmore" data-act="pExt" data-k="${esc(k)}">${ext[k] ? 'Arată mai puține' : `+ încă ${ts.length - MAX}`}</button>` : ''}`;
  const nS = n => `${n} ${n === 1 ? 'sarcină' : n % 100 > 0 && n % 100 < 20 ? 'sarcini' : 'de sarcini'}`;
  const card = x => {
    const c = ONLINE ? contDupaResp(x.n) : null, eu = c && c.uid === euUid, scris = omul(x.n).scris;
    return `<section class="card asc"><div class="ch"><h2>${esc(x.n)}${eu ? ' <span class="mut2">(tu)</span>' : ''}</h2>${x.int ? `<span class="chip xs z-rd">${x.int} întârziat${x.int === 1 ? 'ă' : 'e'}</span>` : ''}<span class="sp"></span>
      ${RO || eu ? '' : `${c && MOD === 'editor' ? `<button class="btn sm" data-act="msgOm" data-n="${esc(x.n)}" title="Mesaj în aplicație">${ICON.mesaj}Mesaj</button>` : ''}<button class="btn sm wa" data-act="waOm" data-n="${esc(x.n)}">${ICON.wa}WhatsApp</button>`}</div>
      <p class="asn">${nS(x.ts.length)}${scris ? ` · WhatsApp deschis ultima dată pe ${fmtSc(scris)}` : ''}</p>${lista('as:' + x.n, x.ts)}</section>`;
  };
  const segb = (k, t, l) => `<button class="${v === k ? 'on' : ''}" data-act="astept" data-v="${k}">${t}<em>${l.length}</em></button>`;
  const nT = L.reduce((s, x) => s + x.ts.length, 0), nI = L.reduce((s, x) => s + x.int, 0);
  return `<header class="ph"><div><h1>Ce așteptăm</h1><div class="sub">${v === 'birou' ? 'În birou' : 'Din afara biroului'}: ${nS(nT)} la ${L.length} ${L.length === 1 ? 'om' : 'oameni'}${nI ? ` · <span class="late">${nI} ${nI === 1 ? 'întârziată' : 'întârziate'}</span>` : ''}</div></div>
    <button class="btn ghost" data-act="go" data-v="sarcini">Toate sarcinile</button></header>
  <div class="tb"><div class="seg">${segb('extern', 'Din afara biroului', af)}${segb('birou', 'Birou', bi)}</div><span class="sp"></span>${RO ? '' : '<button class="lnk" data-act="go" data-v="liste">Cine e din birou →</button>'}</div>
  ${fara ? `<section class="card asc"><div class="ch"><h2>Fără responsabil</h2><span class="mut">${nS(fara.ts.length)}</span></div>${lista('as:', fara.ts, true)}</section>` : ''}
  ${L.length ? `<div class="asg">${L.map(card).join('')}</div>` : `<section class="card"><div class="empty">${v === 'birou' ? 'Nimeni din birou nu are sarcini deschise.' : 'Nu așteptăm nimic din afara biroului.'}</div></section>`}
  ${sus ? `<p class="pnote">${nS(sus)} ${sus === 1 ? 'suspendată sau de la un proiect închis nu apare' : 'suspendate sau de la proiecte închise nu apar'} aici.</p>` : ''}
  ${dupaA ? `<p class="pnote">${nS(dupaA)} ${dupaA === 1 ? 'nu apare' : 'nu apar'} încă: ${dupaA === 1 ? 'începe' : 'încep'} după alte sarcini. <button class="lnk" data-act="go" data-v="sarcini" data-f="dupa">Arată-le</button></p>` : ''}`;
};
function textOm(n, o) {                                     // mesajul către un om: ce are de predat, pe proiecte
  let ts = (oameniAsteptati().find(x => x.n === n) || { ts: [] }).ts;
  if (o.int) ts = ts.filter(t => t.termen && t.termen < azi());
  const L = [eBirou(n) ? 'Salut,' : 'Bună ziua,', '', eBirou(n) ? 'Ai de predat:' : ts.length === 1 ? 'Vă rog să-mi spuneți în ce stadiu este:' : 'Vă rog să-mi spuneți în ce stadiu sunt:'];
  for (const id of [...new Set(ts.map(t => t.proiect || ''))]) {
    L.push('', `*${proiectDupaId(id) ? numeProiect(id) : 'Alte sarcini'}*`);
    for (const t of ts.filter(x => (x.proiect || '') === id)) {
      const z = zileRamase(t);
      L.push(`• ${t.nume}${t.termen ? `, termen ${fmt(t.termen)}${z < 0 ? ` (depășit cu ${nZile(-z)})` : ''}` : ''}`);
      if (o.obs && t.obs) L.push(`   _${t.obs.replace(/\s+/g, ' ').trim()}_`);
    }
  }
  L.push('', eBirou(n) ? 'Mulțumesc!' : 'Mulțumesc,');
  const sem = [S.setari.autor, S.setari.firma].filter(Boolean).join(', ');
  if (sem && !eBirou(n)) L.push(sem);
  return L.join('\n');
}
function deschideWAOm(n) {
  const x = oameniAsteptati().find(q => q.n === n); if (!x) return;
  const prim = S.setari.waMod === 'web' ? 'web' : 'app';
  wa = { om: n };
  intreaba('Mesaj către ' + n, `
    <p class="mut">Mesajul se deschide în WhatsApp gata scris; îl trimiți tu de acolo.</p>
    <div class="f"><label>Telefon WhatsApp (se ține minte)</label><input class="in" id="watel" value="${esc(omul(n).tel || '')}" placeholder="ex. 0745 123 456 (gol = alegi contactul în WhatsApp)">
      <div class="waopt">${x.int && x.int < x.ts.length ? '<label class="tgl"><input type="checkbox" id="waint" data-chg="waOpt">Doar cele întârziate</label>' : ''}
        <label class="tgl"><input type="checkbox" id="waobs" data-chg="waOpt">Observațiile sarcinilor</label></div>
      <label>Mesaj (îl poți modifica înainte de trimitere)</label><textarea class="in" id="watxt" rows="13">${esc(textOm(n, {}))}</textarea></div>
    <div class="acts wa-acts"><button class="btn ${prim === 'app' ? 'pri' : ''}" data-act="waTrimite" data-m="app">${ICON.wa}Deschide în WhatsApp</button>
      <button class="btn ${prim === 'web' ? 'pri' : ''}" data-act="waTrimite" data-m="web">WhatsApp Web</button>
      <button class="btn" data-act="waCopiaza">Copiază textul</button><span class="sp"></span><button class="btn ghost" data-modal="nu">Închide</button></div>`, [], 'lat');
}

VIEWS.sarcini = () => {
  const a = azi(), q = ui.fs.q.trim().toLowerCase(), fp = ui.fs.proiect, f = ui.fs.stare, gr = !!ui.fs.grupat;
  const baza = S.sarcini.filter(t => !fp || (fp === '-' ? !t.proiect : t.proiect === fp));
  const cnt = v => baza.filter(t => filtruSarcini(t, v, a)).length;
  let lista = baza.filter(t => filtruSarcini(t, f, a) && (!q || [t.nume, numeProiect(t.proiect), t.cat, t.obs, t.resp].join(' ').toLowerCase().includes(q)));
  lista = sorteaza('sarcini', lista, {
    nume: t => t.nume, proiect: t => numeProiect(t.proiect), cat: t => t.cat, resp: t => t.resp || null, prio: t => t.prio ? PRIORITATI.indexOf(t.prio) : null,
    stare: t => STARI.indexOf(t.stare), prog: t => progresT(t), inceput: t => t.inceput, termen: t => t.termen, zile: t => zileRamase(t),
    ore: t => t.ore === '' ? null : +t.ore, semnal: t => ['Întârziat', 'Azi', 'În 7 zile', 'Finalizat'].indexOf(semnal(t)) + 1 || null
  });
  lista = urgenteSus(fixateSus(lista));
  const nCol = 9;
  const segb = (v, t, faraNr) => `<button class="${f === v ? 'on' : ''}" data-act="fs" data-v="${v}">${t}${faraNr ? '' : `<em>${cnt(v)}</em>`}</button>`;
  const ALTE = [...STARI.filter(s => s !== 'Finalizat').map(s => [s, s]), ...(S.setari.catAvize ? [['avize', 'Avize']] : []), ...(S.setari.catSpec ? [['spec', 'Specialități']] : []), ['dupa', 'Așteaptă alte sarcini']];
  let corp;
  if (!lista.length) corp = `<tr><td colspan="${nCol}" class="empty">${S.sarcini.length ? 'Nicio sarcină nu se potrivește filtrului.' : 'Nicio sarcină încă.'}</td></tr>`;
  else if (!gr) corp = lista.map(t => randSarcina(t, true)).join('');
  else {
    const rs = ui.restranse || {};
    const grupuri = [...urgenteSus(fixateSus(S.proiecte)).map(p => ({ id: p.id, p })), { id: '', p: null }];
    corp = grupuri.map(g => {
      const ts = lista.filter(t => g.p ? t.proiect === g.id : !proiectDupaId(t.proiect));
      if (!ts.length) return '';
      const toate = g.p ? sarciniProiect(g.id) : S.sarcini.filter(t => !proiectDupaId(t.proiect));
      const desch = toate.filter(deschisa).length, inchis = !!rs[g.id || '-'];
      return `<tr class="grp ${inchis ? 'inchis' : ''}"><td colspan="${nCol}"><div class="gh">
        <button class="gt" data-act="grupToggle" data-g="${g.id || '-'}" title="${inchis ? 'Arată sarcinile' : 'Ascunde sarcinile'}">${inchis ? '▸' : '▾'}</button>
        ${g.p ? `<span class="cod">${esc(g.p.cod)}</span><span class="gn" data-act="openP" data-id="${g.id}">${esc(g.p.nume)}</span>${g.p.loc ? `<span class="mut2">${esc(g.p.loc)}</span>` : ''}` : '<span class="gn mut">Fără proiect</span>'}
        <span class="gc">${ts.length !== toate.length ? `${ts.length} afișate din ${toate.length}` : `${toate.length} ${toate.length === 1 ? 'sarcină' : 'sarcini'}`} · ${desch} ${desch === 1 ? 'deschisă' : 'deschise'}</span>
        <span class="sp"></span>${g.p ? `<button class="btn sm ghost" data-act="nouT" data-p="${g.id}">+ Sarcină</button>` : ''}</div></td></tr>
        ${inchis ? '' : ts.map(t => randSarcina(t, false)).join('')}`;
    }).join('');
  }
  return `
  <header class="ph"><div><h1>Sarcini</h1><div class="sub">${cnt('deschise')} deschise · <span class="${cnt('intarziate') ? 'late' : ''}">${cnt('intarziate')} întârziate</span> · ${cnt('7zile')} în următoarele 7 zile</div></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn ghost" data-act="go" data-v="astept">Ce așteptăm</button><button class="btn ghost" data-act="bulk">+ Mai multe deodată</button><button class="btn pri" data-act="nouT">${ICON.plus}Sarcină nouă</button></div></header>
  <div class="tb">
    <label class="srch">${ICON.cauta}<input class="in" id="qs" placeholder="Caută sarcină, proiect, observații…" value="${esc(ui.fs.q)}"></label>
    <div class="seg">${segb('deschise', 'Deschise')}${segb('intarziate', 'Întârziate')}${segb('7zile', 'În 7 zile')}${segb('Finalizat', 'Finalizate')}${segb('toate', 'Toate', true)}</div>
    <select class="in fsel ${ALTE.some(([v]) => v === f) ? 'on' : ''}" data-chg="fstare" title="Filtrează după stare sau tip"><option value="">Stare / tip…</option>${ALTE.map(([v, et]) => `<option value="${v}" ${v === f ? 'selected' : ''}>${et} (${cnt(v)})</option>`).join('')}</select>
    <select class="in" id="fpr" data-chg="fproiect" style="max-width:240px"><option value="">Toate proiectele</option><option value="-" ${fp === '-' ? 'selected' : ''}>— fără proiect —</option>${S.proiecte.map(p => `<option value="${p.id}" ${p.id === fp ? 'selected' : ''}>${esc(p.nume)}</option>`).join('')}</select>
    <label class="tgl"><input type="checkbox" data-chg="grupat" ${gr ? 'checked' : ''}>Grupează pe proiecte</label>
    ${gr ? `<button class="btn sm ghost" data-act="grupTot" data-v="1">Restrânge tot</button><button class="btn sm ghost" data-act="grupTot" data-v="0">Extinde tot</button>` : ''}
  </div>
  ${(() => {
    const fl = [];
    if (fp) fl.push(fp === '-' ? 'fără proiect' : 'proiect „' + esc(numeProiect(fp)) + '”');
    if (f !== 'deschise') fl.push('„' + esc({ toate: 'Toate', Finalizat: 'Finalizate', deschise: 'Deschise', intarziate: 'Întârziate', '7zile': 'În 7 zile', avize: 'Avize', spec: 'Specialități', dupa: 'Așteaptă alte sarcini' }[f] || f) + '”');
    if (q) fl.push('căutare „' + esc(ui.fs.q.trim()) + '”');
    return fl.length ? `<div class="fbar"><span>Afișez <b>${lista.length}</b> din ${S.sarcini.length} sarcini · filtre active: ${fl.join(', ')}</span><button class="btn sm" data-act="fsReset">✕ Arată toate sarcinile</button></div>` : '';
  })()}
  <div class="tw"><table class="t ts2 ${gr ? 'grupat' : ''}"><thead><tr><th class="w-ck"></th>
    ${th('sarcini', 'nume', 'Sarcină', 'w-s')}${th('sarcini', 'prio', 'Prioritate', 'w-pr')}${th('sarcini', 'prog', 'Progres', 'w-pg')}${th('sarcini', 'resp', 'Responsabil', 'w-rs')}${th('sarcini', 'termen', 'Termen', 'w-tm')}${th('sarcini', 'stare', 'Stare', 'w-st')}<th class="w-o">Observații</th><th class="w-acr"></th></tr></thead><tbody>
  ${corp}
  </tbody></table></div>
  <p class="hint">Scurtături: <kbd>N</kbd> sarcină nouă · <kbd>/</kbd> căutare · <kbd>Ctrl</kbd>+<kbd>Z</kbd> anulează ultima modificare (și o ștergere).${gr ? ' Sortarea după coloane se aplică în interiorul fiecărui proiect.' : ''}</p>`;
};

/* ---------- PROGRAM (Gantt) ---------- */
function startImplicit() { const a = azi(); return plus(a, -((zs(a) + 6) % 7) - 7); }   // lunea săptămânii trecute
function startProgram() { return S.setari.programStart || startImplicit(); }
const lunDin = d => plus(d, -((zs(d) + 6) % 7));                                  // lunea săptămânii
function perioadaProgram() {
  const z = (ui.prog || {}).zoom === 'luni' ? 'luni' : 'sapt', st = startProgram();
  if (z === 'sapt') { const s0 = lunDin(st); return { z, s0, n: NR_ZILE }; }
  const s0 = st.slice(0, 8) + '01', f = plusLuni(s0, 6);
  return { z, s0, n: dif(s0, f) };
}
/* ---------------- termene în calendar: link Google Calendar pe sarcină și export .ics ---------------- */
const zileCal = s => s.replace(/-/g, '');
function titluCal(t) { const p = proiectDupaId(t.proiect); return (p ? (p.cod ? p.cod + ' ' : '') + p.nume + ' – ' : '') + t.nume; }
function detaliiCal(t) { return [t.resp ? 'Responsabil: ' + t.resp : '', t.cat ? 'Categorie: ' + t.cat : '', t.obs || '', 'Proiecte HH'].filter(Boolean).join('\n'); }
function linkGCal(t) {
  if (!t.termen) return '';
  const q = new URLSearchParams({ action: 'TEMPLATE', text: 'Termen: ' + titluCal(t), dates: zileCal(t.termen) + '/' + zileCal(plus(t.termen, 1)), details: detaliiCal(t) });
  return 'https://calendar.google.com/calendar/render?' + q.toString();
}
function exportIcs() {
  const resp = (ui.prog || {}).resp || '';
  const esci = s => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  const fold = l => { const r = []; while (l.length > 74) { r.push(l.slice(0, 74)); l = ' ' + l.slice(74); } r.push(l); return r.join('\r\n'); };
  const st = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const ev = (uidE, rez, desc, zi) => ['BEGIN:VEVENT', 'UID:' + uidE + '@proiecte-hh', 'DTSTAMP:' + st, 'DTSTART;VALUE=DATE:' + zileCal(zi), 'DTEND;VALUE=DATE:' + zileCal(plus(zi, 1)), 'SUMMARY:' + esci(rez), 'DESCRIPTION:' + esci(desc), 'TRANSP:TRANSPARENT', 'END:VEVENT'];
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//HH Architects//Proiecte HH//RO', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Termene Proiecte HH'];
  let n = 0;
  for (const t of S.sarcini) if (t.termen && t.stare !== 'Finalizat' && (!resp || t.resp === resp)) { L.push(...ev(t.id, 'Termen: ' + titluCal(t), detaliiCal(t), t.termen)); n++; }
  if (!resp) for (const p of S.proiecte) if (p.termen && p.faza !== 'Finalizat') { L.push(...ev(p.id, 'Termen final: ' + (p.cod ? p.cod + ' ' : '') + p.nume, 'Termenul final al proiectului\nProiecte HH', p.termen)); n++; }
  L.push('END:VCALENDAR');
  if (!n) return toast('Nu sunt termene deschise de exportat.');
  descarca(new Blob([L.map(fold).join('\r\n') + '\r\n'], { type: 'text/calendar;charset=utf-8' }), `Termene Proiecte HH${resp ? ' - ' + resp : ''} ${azi()}.ics`);
  toast(`Am exportat ${n} ${n === 1 ? 'termen' : 'termene'}. În Google Calendar: Setări → Import și export → Importă fișierul. La un import nou, termenele deja importate se actualizează.`);
}

/* sarcinile deschise fără nicio dată: nu au bară, așa că stau într-o listă scurtă deasupra calendarului, unde li se pot pune datele.
   Cele completate acum rămân în listă (ui.prog.fdPuse) până se închide lista, ca să se poată pune și a doua dată. */
function listaFaraDate(resp) {
  const P = ui.prog, puse = P.fdPuse || {}, ord = new Map(urgenteSus(fixateSus(S.proiecte)).map((p, i) => [p.id, i]));
  const inchis = t => { const p = proiectDupaId(t.proiect); return p && ['Finalizat', 'Suspendat'].includes(p.faza); };
  const L = S.sarcini.filter(t => deschisa(t) && (!resp || t.resp === resp) && (puse[t.id] || !t.inceput && !t.termen && !asteapta(t)) && !(S.setari.ascundeFinalizate && inchis(t)));
  const n = L.filter(t => !t.inceput && !t.termen).length;
  if (!n && !(P.fd && L.length)) return '';
  const o = t => ord.has(t.proiect) ? ord.get(t.proiect) : 1e6;
  L.sort((x, y) => o(x) - o(y));
  const camp = (t, k) => RO ? '' : `<span class="dw"><input class="in datein" id="fd-${k}-${t.id}" data-chg="fdData" data-id="${t.id}" data-k="${k}" value="${fmt(t[k])}" placeholder="${innerWidth <= 900 ? (k === 'inceput' ? 'început' : 'termen') : 'zz.ll.aaaa'}" autocomplete="off" aria-label="${k === 'inceput' ? 'Început' : 'Termen'}: ${esc(t.nume)}"><button type="button" class="db" data-act="cal" tabindex="-1" title="Calendar">${ICON.cal}</button></span>`;
  const rand = t => { const p = proiectDupaId(t.proiect), gata = t.inceput || t.termen;
    return `<div class="fdr ${gata ? 'gata' : ''}"><div class="fdn" data-act="openT" data-id="${t.id}" title="Deschide sarcina"><span class="tn">${gata ? '<b class="fdok">✓</b> ' : ''}${t.prio === 'Urgent' || t.prio === 'Ridicată' ? `<i class="psym ${CL_PRIO[t.prio]}">${SIM_PRIO[t.prio]}</i>` : ''}${esc(t.nume)}</span><small>${p ? `${p.cod ? `<span class="cod">${esc(p.cod)}</span>` : ''}<span class="fdp">${esc(p.nume)}</span>` : '<span class="fdp">Fără proiect</span>'}</small></div><div class="fdz">${t.resp ? esc(t.resp) : '<span class="mut2">nealocată</span>'}</div>${camp(t, 'inceput')}${camp(t, 'termen')}</div>`; };
  return `<section class="fd ${P.fd ? 'desch' : ''}"><button class="fdh" data-act="progFd" aria-expanded="${!!P.fd}"><span class="fdc">${P.fd ? '▾' : '▸'}</span><b>${n ? `${n} ${n === 1 ? 'sarcină' : 'sarcini'} fără date` : 'Toate sarcinile au date'}</b><span>${n ? (RO ? 'nu apar în calendar' : 'pune-le un termen ca să apară în calendar') : 'le vezi acum în calendar'}</span></button>
    ${P.fd ? `<div class="fdl"><div class="fdr cap"><div>Sarcină</div><div>Responsabil</div>${RO ? '' : '<div>Început</div><div>Termen</div>'}</div>${L.map(rand).join('')}</div>` : ''}</section>`;
}
function puneData(id, k, el) {
  const v = parseData(el.value), t = S.sarcini.find(x => x.id === id); if (!t) return;
  if (v === null) { el.classList.add('bad'); return toast('Data „' + el.value + '” nu e validă. Scrie-o ca zz.ll.aaaa.', 'err'); }
  if (v === (t[k] || '')) { el.classList.remove('bad'); el.value = fmt(v); return; }
  const e = k === 'inceput' ? v : t.inceput, f = k === 'termen' ? v : t.termen;
  if (e && f && e > f) { el.classList.add('bad'); return toast('Termenul e înaintea datei de început.', 'err'); }
  (ui.prog.fdPuse = ui.prog.fdPuse || {})[id] = 1;
  modifica(S => { const x = S.sarcini.find(y => y.id === id); if (x) x[k] = v; });
  toast(`${t.nume}: ${k === 'inceput' ? 'început' : 'termen'} ${v ? fmtSc(v) : 'șters'}`, 'brt', ['Anulează', anuleaza]);
}

VIEWS.program = () => {
  const P = ui.prog = Object.assign({ zoom: 'sapt', resp: '', desf: {} }, ui.prog || {});
  const { z, s0, n } = perioadaProgram(), a = azi(), fin_ = plus(s0, n - 1);
  const ascF = S.setari.ascundeFinalizate, doarD = S.setari.doarCuDate;
  const poz = d => Math.max(0, Math.min(100, dif(s0, d) / n * 100));
  const latime = (e, f) => Math.max(100 / n, poz(plus(f, 1)) - poz(e));
  const interval = t => { let e = t.inceput || t.termen, f = t.termen || t.inceput; if (e && f && e > f) [e, f] = [f, e]; return [e, f]; };
  // sarcina care așteaptă altele: bară întreruptă, estimată din termenele lor; fără mânere, pentru că datele se pun singure
  const baraDupa = x => { const q = estimare(x), ti = `${x.nume} · ${gataDin(x)}\n${titluDupa(x)}`; return q && inView(q[0], q[1])
    ? bara(q[0], q[1], 'gest', null, ti + `\nEstimat: ${fmt(q[0])} → ${fmt(q[1])}`) + langa(q[0], q[1], `<b>${gataDin(x)}</b><span>estimat ${dataScurta(q[1])}</span>`)
    : `<span class="gout" title="${esc(ti)}">${q ? (q[1] < s0 ? '◄ ' : '') + 'estimat ' + fmt(q[0]) + (q[0] > fin_ ? ' ►' : '') : `după ${esc(dupaCe(x))} · ${gataDin(x)}`}</span>`; };
  const incep = x => asteapta(x) ? (estimare(x) || [])[0] : interval(x)[0];
  const culoare = (t, f) => t.stare === 'Finalizat' ? 'gr' : f && f < a ? 'rd' : t.stare === 'În lucru' ? 'or' : t.stare === 'În așteptare' ? 'am' : 'gy';
  const inView = (e, f) => e && f && f >= s0 && e <= fin_;
  const umplut = (e, f, prog) => { const ve = e < s0 ? s0 : e, vf = f > fin_ ? fin_ : f, tot = dif(e, f) + 1, pz = dif(e, ve) + (prog / 100) * tot - dif(e, ve); const vis = dif(ve, vf) + 1, uz = (prog / 100) * tot - dif(e, ve); return Math.max(0, Math.min(100, uz / vis * 100)); };   // progresul pe durata întreagă, nu doar pe partea vizibilă
  // progresul și data de sfârșit, scrise lângă bară (sau în capătul ei, când nu mai e loc în dreapta)
  const langa = (e, f, txt, rosu) => { if (!inView(e, f) || !txt) return ''; const cap = poz(plus(f, 1)), in_ = cap > 86; return `<span class="gtx ${in_ ? 'cap' : ''} ${rosu ? 'rd' : ''}" style="${in_ ? `right:${100 - cap}%` : `left:${cap}%`}">${txt}</span>`; };
  const etich = (prog, f, gata) => `${gata ? '<b>✓</b>' : prog != null ? `<b>${prog}%</b>` : ''}${f ? `<span>${dataScurta(f)}</span>` : ''}`;
  // termenele sarcinilor deschise, ca semne sub bara proiectului; cele din aceeași zi (în „Luni”: aceeași săptămână) se adună într-un semn cu număr
  const semne = (ts, id, deschis) => {
    const gr = {}, v = [];
    for (const x of ts) if (deschisa(x) && x.termen && x.termen <= fin_) { const t = x.termen, k = t < s0 ? (t < a ? '<r' : '<') : (z === 'luni' ? lunDin(t) : t) + (t < a ? 'r' : ''); if (!gr[k]) v.push(gr[k] = { l: [], r: t < a, inainte: t < s0, d: t }); gr[k].l.push(x); if (t < gr[k].d) gr[k].d = t; }
    return v.map(g => { const l = g.l.sort((x, y) => x.termen < y.termen ? -1 : 1), nr = l.length;
      const titlu = l.slice(0, 12).map(x => `${fmt(x.termen)} · ${x.nume}${x.resp ? ' · ' + x.resp : ''}${x.termen < a ? ' · depășit' : ''}`).join('\n') + (nr > 12 ? `\n… și încă ${nr - 12}` : '');
      return `<button class="gsm ${g.r ? 'rd' : g.d === a ? 'azi' : ''} ${g.inainte ? 'st' : nr > 1 ? 'nr' : ''}" ${nr === 1 ? `data-act="openT" data-id="${l[0].id}"` : deschis ? '' : `data-act="progDesf" data-id="${id || '-'}"`} ${g.inainte ? '' : `style="left:${poz(g.d) + 100 / n / 2}%"`} title="${esc(titlu)}">${g.inainte ? '◄ ' + nr : nr > 1 ? nr : ''}</button>`; }).join('');
  };
  const bara = (e, f, cls, prog, titlu) => inView(e, f) ? `<div class="gb ${cls} ${e < s0 ? 'cst' : ''} ${f > fin_ ? 'cdr' : ''}" style="left:${poz(e)}%;width:${latime(e < s0 ? s0 : e, f > fin_ ? fin_ : f)}%" title="${esc(titlu)}">${prog != null ? `<i style="width:${umplut(e, f, prog)}%"></i>` : ''}</div>`
    : e && f ? `<span class="gout">${f < s0 ? '◄ ' + fmt(f) : fmt(e) + ' ►'}</span>` : '<span class="gout">fără date</span>';
  // mânerele de tragere (doar pentru cine poate modifica): mijlocul mută bara, capetele schimbă începutul / termenul
  const manere = (e, f, tip, id, titlu) => { if (RO || !inView(e, f)) return ''; const h = (m, st, t) => `<i class="gtr ${m}" data-dr="${m}" data-tip="${tip}" data-id="${id}" data-e="${e}" data-f="${f}" style="${st}" title="${esc(t)}"></i>`;
    return h('mv', `left:${poz(e)}%;width:${latime(e < s0 ? s0 : e, f > fin_ ? fin_ : f)}%`, titlu + '\nTrage ca să o muți') + (tip === 't' && e >= s0 ? h('st', `left:${poz(e)}%`, 'Trage ca să schimbi începutul') : '') + (f <= fin_ ? h('dr', `left:${poz(plus(f, 1))}%`, tip === 'p' ? 'Trage ca să schimbi termenul final' : 'Trage ca să schimbi termenul') : ''); };
  const resp = P.resp, desf = P.desf || {};
  const respuri = [...new Set(S.sarcini.filter(deschisa).map(x => x.resp).filter(Boolean))].sort((x, y) => x.localeCompare(y, 'ro'));
  const grup = [...urgenteSus(fixateSus(S.proiecte)).map(p => ({ p, id: p.id })), { p: null, id: '' }];
  let rows = '', nrT = 0, nrP = 0;
  const pers = P.mod === 'pers';
  if (pers) {                                                 // pe persoane: sarcinile deschise ale fiecăruia, cu încărcarea pe săptămâni
    const pe = new Map(); for (const x of S.sarcini) if (deschisa(x)) { const r = x.resp || ''; if (!pe.has(r)) pe.set(r, []); pe.get(r).push(x); }
    const opr = x => { const p = proiectDupaId(x.proiect); return x.prio === 'Suspendat' || p && (p.prio === 'Suspendat' || ['Finalizat', 'Suspendat'].includes(p.faza)); };
    const sapt = []; for (let d = lunDin(s0); d <= fin_; d = plus(d, 7)) sapt.push(d);
    const inc = ts => sapt.map(d => ts.filter(x => { if (opr(x)) return false; let [e, f] = interval(x); if (!e) return false; if (f < a) f = a; return e <= plus(d, 6) && f >= d; }));   // o sarcină depășită încarcă până azi
    const lista = [...pe].map(([r, ts]) => ({ r, ts, inc: inc(ts) })).sort((x, y) => !x.r - !y.r || eBirou(y.r) - eBirou(x.r) || y.ts.length - x.ts.length || x.r.localeCompare(y.r, 'ro'));
    const cuNume = lista.filter(x => x.r), medie = sapt.map((_, i) => cuNume.reduce((s, x) => s + x.inc[i].length, 0) / (cuNume.length || 1)), max = Math.max(1, ...lista.flatMap(x => x.inc.map(l => l.length)));
    for (const g of lista) {
      if (resp && g.r !== resp) continue;
      const ts = (doarD ? g.ts.filter(x => x.inceput || x.termen || asteapta(x) && estimare(x)) : g.ts).sort((x, y) => (x.termen || '9999') < (y.termen || '9999') ? -1 : (x.termen || '9999') > (y.termen || '9999') ? 1 : 0);
      if (!ts.length) continue;
      nrP++;
      const k = 'r:' + g.r, deschis = resp ? desf[k] !== false : !!desf[k], dep = ts.filter(x => x.termen && x.termen < a).length;
      const col = g.inc.map((l, i) => { const v = l.length, d = sapt[i], st = poz(d), lat = poz(plus(d, 7)) - st, peste = g.r && cuNume.length > 1 && v >= 5 && v >= medie[i] * 1.5;
        return v ? `<div class="gic ${peste ? 'peste' : ''}" style="left:${st}%;width:${lat}%" title="${esc(`${fmtSc(d)} – ${fmtSc(plus(d, 6))}: ${v} ${v === 1 ? 'sarcină' : 'sarcini'} (media echipei ${String(Math.round(medie[i] * 10) / 10).replace('.', ',')})\n` + l.slice(0, 12).map(x => { const p = proiectDupaId(x.proiect); return x.nume + (p ? ' · ' + (p.cod || p.nume) : ''); }).join('\n') + (v > 12 ? `\n… și încă ${v - 12}` : ''))}"><b>${v}</b><i style="height:${Math.round(3 + v / max * 27)}px"></i></div>` : ''; }).join('');
      rows += `<div class="grw gp gpr"><div class="gl"><button class="chvb" data-act="progDesf" data-id="${esc(k)}" title="${deschis ? 'Ascunde sarcinile' : 'Arată sarcinile'}">${deschis ? '▾' : '▸'}</button>
        <div class="gln" data-act="progDesf" data-id="${esc(k)}"><div class="pnl"><span class="tn ${g.r ? '' : 'mut'}">${g.r ? esc(g.r) : 'Nealocate'}</span></div><small>${ts.length} ${ts.length === 1 ? 'deschisă' : 'deschise'}${dep ? ` · <span class="late">${dep} ${dep === 1 ? 'depășită' : 'depășite'}</span>` : ''}</small></div></div>
        <div class="gt">${col}${semne(ts, esc(k), deschis)}</div></div>`;
      if (deschis) for (const x of ts) {
        nrT++; const [e, f] = interval(x), p = proiectDupaId(x.proiect);
        rows += `<div class="grw gk" data-act="openT" data-id="${x.id}"><div class="gl"><span class="tn" title="${esc(x.nume)}">${x.prio === 'Urgent' || x.prio === 'Ridicată' ? `<i class="psym ${CL_PRIO[x.prio]}">${SIM_PRIO[x.prio]}</i>` : ''}${esc(x.nume)}</span><small class="gkp" title="${p ? esc(p.nume) : ''}">${p ? `${p.cod ? `<b>${esc(p.cod)}</b> ` : ''}${esc(p.nume)}` : 'Fără proiect'}</small></div>
        <div class="gt">${asteapta(x) ? baraDupa(x) : (e ? bara(e, f, 'b-' + culoare(x, f), progresT(x), '') + langa(e, f, etich(progresT(x), f), culoare(x, f) === 'rd') + manere(e, f, 't', x.id, `${x.nume} · ${fmt(e)}${f !== e ? ' → ' + fmt(f) : ''} · ${x.stare} · ${progresT(x)}%`) : '<span class="gout">fără date</span>')}</div></div>`;
      }
    }
  } else for (const g of grup) {
    if (g.p && ascF && ['Finalizat', 'Suspendat'].includes(g.p.faza)) continue;
    let ts = S.sarcini.filter(x => g.p ? x.proiect === g.id : !proiectDupaId(x.proiect));
    if (ascF) ts = ts.filter(deschisa);
    if (doarD) ts = ts.filter(x => x.inceput || x.termen || asteapta(x) && estimare(x));
    if (resp) ts = ts.filter(x => x.resp === resp);
    if (!ts.length && (resp || !g.p)) continue;
    { const k = new Map(ts.map(x => [x.id, incep(x) || '9999'])); ts.sort((x, y) => k.get(x.id) < k.get(y.id) ? -1 : k.get(x.id) > k.get(y.id) ? 1 : 0); }
    nrP++;
    const deschis = resp ? desf[g.id || '-'] !== false : !!desf[g.id || '-'];
    const pe = [g.p && g.p.inceput, ...ts.map(x => interval(x)[0])].filter(Boolean).sort()[0] || (g.p && g.p.termen);
    const pf = (g.p && g.p.termen) || ts.map(x => interval(x)[1]).filter(Boolean).sort().pop() || pe;
    const c = g.p ? calcP(g.p) : null, sitCls = c ? ({ 'Depășit': 'rd', 'În întârziere': 'am', 'Finalizat': 'gr', 'Suspendat': 'gy' })[c.sit] || 'ac' : 'gy';
    const dl = g.p && g.p.termen && g.p.termen >= s0 && g.p.termen <= fin_ ? `<span class="gdl" style="left:${poz(g.p.termen) + 100 / n / 2}%" title="Termen final proiect: ${fmt(g.p.termen)}">◆</span>` : '';
    const sm = semne(ts, g.id, deschis), pp = c && c.prog != null ? Math.round(c.prog * 100) : null, gataP = g.p && g.p.faza === 'Finalizat';
    rows += `<div class="grw gp ${g.p && g.p.prio === 'Urgent' ? 'urg' : ''} ${g.p && g.p.fixat ? 'fixat' : ''}">
      <div class="gl"><button class="chvb" data-act="progDesf" data-id="${g.id || '-'}" title="${deschis ? 'Ascunde sarcinile' : 'Arată sarcinile'}">${deschis ? '▾' : '▸'}</button>
        <div class="gln" ${g.p ? `data-act="openP" data-id="${g.p.id}" title="${esc(g.p.nume)}"` : ''}><div class="pnl">${g.p ? `${g.p.cod ? `<span class="cod">${esc(g.p.cod)}</span>` : ''}<span class="tn">${esc(g.p.nume)}</span>` : '<span class="tn mut">Fără proiect</span>'}</div><small>${ts.filter(deschisa).length} deschise${c ? ' · ' + chipSit(c.sit) : ''}</small></div></div>
      <div class="gt ${sm ? 'cus' : ''}">${pe ? bara(pe, pf, 'gbp ' + sitCls, pp, `${g.p ? g.p.nume : 'Fără proiect'} · ${fmt(pe)} → ${fmt(pf)}${c ? ' · ' + c.sit + (c.prog != null ? ' · ' + pct(c.prog) : '') : ''}`) : '<span class="gout">fără date</span>'}${dl}${pe ? langa(pe, pf, etich(pp, pf, gataP), sitCls === 'rd') : ''}${pe && g.p && !gataP ? manere(pe, pf, 'p', g.id, `${g.p.nume} · ${fmt(pe)} → ${fmt(pf)} · ${c.sit}${pp != null ? ' · ' + pp + '%' : ''}`) : ''}${sm}</div></div>`;
    if (deschis) for (const x of ts) {
      nrT++;
      const [e, f] = interval(x);
      rows += `<div class="grw gk ${x.stare === 'Finalizat' ? 'fin' : ''}" data-act="openT" data-id="${x.id}">
        <div class="gl"><span class="tn" title="${esc(x.nume)}">${x.prio === 'Urgent' || x.prio === 'Ridicată' ? `<i class="psym ${CL_PRIO[x.prio]}">${SIM_PRIO[x.prio]}</i>` : ''}${esc(x.nume)}</span>${x.resp && !resp ? `<small>${esc(x.resp)}</small>` : ''}</div>
        <div class="gt">${asteapta(x) ? baraDupa(x) : (e ? bara(e, f, 'b-' + culoare(x, f), x.stare === 'Finalizat' ? null : progresT(x), `${x.nume} · ${fmt(e)}${f !== e ? ' → ' + fmt(f) : ''} · ${flux(x) ? stadiuTxt(x[flux(x).k]) : x.stare} · ${progresT(x)}%${x.resp ? ' · ' + x.resp : ''}`) : '<span class="gout">fără date</span>') + (e ? langa(e, f, etich(progresT(x), f, x.stare === 'Finalizat'), culoare(x, f) === 'rd') : '') + (e && x.stare !== 'Finalizat' ? manere(e, f, 't', x.id, `${x.nume} · ${fmt(e)}${f !== e ? ' → ' + fmt(f) : ''} · ${x.stare} · ${progresT(x)}%${x.resp ? ' · ' + x.resp : ''}`) : '')}</div></div>`;
    }
  }
  // fundal: weekenduri (săptămâni) sau granițe de lună (luni), linia „azi”
  let fundal = '', antet = '';
  if (z === 'sapt') {
    for (let i = 0; i < n; i++) { const d = plus(s0, i), w = zs(d);
      if (w === 6) fundal += `<i class="gwe" style="left:${i / n * 100}%;width:${2 / n * 100}%"></i>`;
      if (w === 1) { fundal += `<i class="gln2" style="left:${i / n * 100}%"></i>`; antet += `<span class="gh-w ${i / 7 % 3 ? 'rar' : ''}" style="left:${i / n * 100}%">${fmtSc(d).replace(/ \d{4}$/, '')}</span>`; }
      antet += `<span class="gh-d ${(i % 7) % 2 || i % 7 === 6 ? 'alt' : ''} ${w === 0 || w === 6 ? 'we' : ''} ${d === a ? 'td' : ''}" style="left:${i / n * 100}%;width:${100 / n}%">${+d.slice(8)}</span>`; }
  } else {
    for (let d = s0; d <= fin_; d = plusLuni(d, 1)) { const i = dif(s0, d); fundal += `<i class="gln2 m" style="left:${i / n * 100}%"></i>`; antet += `<span class="gh-w ${(+d.slice(5, 7) - +s0.slice(5, 7) + 12) % 3 ? 'rar' : ''}" style="left:${i / n * 100}%">${LUNI[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}</span>`; }
    for (let d = lunDin(plus(s0, 6)); d <= fin_; d = plus(d, 7)) { const i = dif(s0, d); if (i >= 0) antet += `<span class="gh-d m" style="left:${i / n * 100}%">${+d.slice(8)}</span>`; }
  }
  const azil = a >= s0 && a <= fin_ ? `<i class="gaz" style="left:${(dif(s0, a) + 0.5) / n * 100}%" title="Azi"></i>` : '';
  const pas = z === 'sapt' ? 'o săptămână' : 'o lună';
  return `
  <header class="ph"><div><h1>Program</h1><div class="sub">${fmtSc(s0)} – ${fmtSc(fin_)} · ${nrP} ${pers ? (nrP === 1 ? 'persoană' : 'persoane') : nrP === 1 ? 'proiect' : 'proiecte'}${resp ? ' · ' + esc(resp) : ''}</div></div>
    <div class="seg"><button class="${pers ? '' : 'on'}" data-act="progMod" data-v="">Proiecte</button><button class="${pers ? 'on' : ''}" data-act="progMod" data-v="pers">Persoane</button></div></header>
  <div class="tb">
    <div class="seg"><button class="${z === 'sapt' ? 'on' : ''}" data-act="progZoom" data-v="sapt">Săptămâni</button><button class="${z === 'luni' ? 'on' : ''}" data-act="progZoom" data-v="luni">Luni</button></div>
    <button class="btn sm" data-act="progMuta" data-n="-1" title="Înapoi ${pas}">◄</button><button class="btn sm" data-act="progImplicit" title="Perioada implicită">Azi</button><button class="btn sm" data-act="progMuta" data-n="1" title="Înainte ${pas}">►</button>
    <select class="in" data-chg="progResp" style="width:auto"><option value="">Toți responsabilii</option>${grupeResp(respuri, r => `<option ${r === resp ? 'selected' : ''}>${esc(r)}</option>`)}</select>
    <button class="btn sm ghost" data-act="progDesfTot" data-v="${Object.values(desf).some(Boolean) ? 0 : 1}">${Object.values(desf).some(Boolean) ? 'Restrânge tot' : 'Desfășoară tot'}</button>
    <span class="sp"></span>
    <button class="btn sm" data-act="exportIcs" title="Descarcă termenele deschise${resp ? ' ale lui ' + esc(resp) : ''} ca fișier de calendar (.ics), pentru Google Calendar sau Outlook">${ICON.cal}Export calendar</button>
    ${pers ? '' : `<label class="tgl"><input type="checkbox" data-chg="setareBool" data-k="ascundeFinalizate" ${ascF ? 'checked' : ''}>Ascunde finalizate</label>`}
    <label class="tgl"><input type="checkbox" data-chg="setareBool" data-k="doarCuDate" ${doarD ? 'checked' : ''}>Doar cu date</label>
  </div>
  ${listaFaraDate(resp)}
  ${rows ? `<div class="gant ${z}"><div class="gxh"><div class="gl">${pers ? 'Persoană' : 'Proiect'} / sarcină</div><div class="gt">${antet}</div></div>
    <div class="gbody"><div class="gbg">${fundal}</div>${rows}<div class="gbg gbz">${azil}</div></div></div>` : '<div class="card empty">Nimic de afișat cu filtrele alese.</div>'}
  <p class="hint">${pers ? 'Coloanele arată câte sarcini deschise are fiecare în acea săptămână, fără cele suspendate sau fără date; o sarcină depășită se numără până azi. Galben = cel puțin 5 sarcini și de cel puțin 1,5 ori media echipei din acea săptămână. Punctele de jos sunt termenele, roșii dacă sunt depășite. Click pe un rând deschide fișa sarcinii.' : `Bara proiectului merge de la primul început până la termenul final și e umplută cu progresul; culoarea arată situația. ◆ = termenul final. Punctele de sub bară sunt termenele sarcinilor deschise, roșii dacă sunt depășite; un număr înseamnă mai multe sarcini. Bara întreruptă = sarcina așteaptă altele și e pusă acolo unde ar începe după termenele lor; săgețile leagă sarcinile. Click pe un rând deschide fișa.`}${RO ? '' : ' Cu mouse-ul: trage o bară ca să o muți sau de capăt ca să schimbi termenul; <kbd>Esc</kbd> renunță, <kbd>Ctrl</kbd>+<kbd>Z</kbd> anulează.'}</p>`;
};

/* săgețile dintre sarcini: de la capătul fiecărei sarcini dinainte la începutul celei care o urmează, doar între rândurile care au bară pe ecran */
function sagetiProgram() {
  const gb = $('#main .gbody'); if (!gb) return;
  const vechi = gb.querySelector('.gsag'); if (vechi) vechi.remove();
  const rand = new Map(); for (const e of gb.querySelectorAll('.gk[data-id]')) { const b = e.querySelector('.gb'); if (b) rand.set(e.dataset.id, b); }
  const cu = [...rand.keys()].map(id => S.sarcini.find(t => t.id === id)).filter(t => t && areDupa(t) && deschisa(t)); if (!cu.length) return;
  const o = gb.getBoundingClientRect(), loc = b => { const q = b.getBoundingClientRect(); return { st: q.left - o.left, dr: q.right - o.left, y: q.top - o.top + q.height / 2 }; };
  let d = '';
  for (const t of cu) for (const x of inainteaLui(t)) {
    if (!rand.has(x.id)) continue;
    const a = loc(rand.get(x.id)), b = loc(rand.get(t.id)), jos = b.y > a.y ? 1 : -1, x1 = a.dr + 7, x2 = b.st - 9;
    const drum = x2 >= x1 ? `M${a.dr} ${a.y}H${x1}V${b.y}H${b.st - 2}` : `M${a.dr} ${a.y}H${x1}V${b.y - jos * 13}H${x2}V${b.y}H${b.st - 2}`;
    d += `<path class="${gataPentru(x, t) ? 'ok' : ''}" d="${drum}"/><path class="v ${gataPentru(x, t) ? 'ok' : ''}" d="M${b.st - 6} ${b.y - 3.5}L${b.st - 1} ${b.y}L${b.st - 6} ${b.y + 3.5}"/>`;
  }
  if (d) gb.insertAdjacentHTML('beforeend', `<svg class="gsag" width="${o.width}" height="${o.height}" aria-hidden="true">${d}</svg>`);
}

/* tragerea barelor din Program: mută sau lungește o sarcină / un proiect; datele se scriu abia la eliberarea mouse-ului */
let tragB = null, tragClic = false;
const scoateToastBara = () => $$('#toast .brt').forEach(x => x.remove());   // „Anulează” rămâne doar pentru ultima modificare
const zileTxt = n => `${n > 0 ? '+' : '−'}${Math.abs(n)} ${Math.abs(n) === 1 ? 'zi' : 'zile'}`;
document.addEventListener('pointerdown', ev => {
  const h = ev.target.closest && ev.target.closest('.gtr'); if (!h || RO || ev.button !== 0 || ev.pointerType === 'touch') return;
  ev.preventDefault();
  const { s0, n } = perioadaProgram(), gt = h.closest('.gt');
  tragB = { m: h.dataset.dr, tip: h.dataset.tip, id: h.dataset.id, e: h.dataset.e, f: h.dataset.f, e2: h.dataset.e, f2: h.dataset.f, x: ev.clientX, zi: gt.getBoundingClientRect().width / n, s0, n, gt, h, pid: ev.pointerId, d: 0, activ: false };
});
function mutaBara(ev) {
  const t = tragB; if (!t) return;
  if (!t.activ) {
    if (Math.abs(ev.clientX - t.x) < 4) return;
    t.activ = true; document.body.classList.add('trage-b', 'trage-' + t.m); t.gt.classList.add('trg');
    try { t.h.setPointerCapture(t.pid); } catch (_) {}
    t.gb = t.gt.querySelector('.gb'); t.dl = t.gt.querySelector('.gdl');
    if (t.gb) { t.umbra = t.gb.cloneNode(true); t.umbra.classList.add('umbra'); t.gt.insertBefore(t.umbra, t.gb); }
    t.fant = document.createElement('div'); t.fant.className = 'dghost'; document.body.appendChild(t.fant);
  }
  let d = Math.round((ev.clientX - t.x) / t.zi); const lung = dif(t.e, t.f);
  if (t.m === 'dr') d = Math.max(d, -lung); else if (t.m === 'st') d = Math.min(d, lung);      // cel puțin o zi
  t.d = d; t.e2 = t.m === 'dr' ? t.e : plus(t.e, d); t.f2 = t.m === 'st' ? t.f : plus(t.f, d);
  const pz = x => Math.max(0, Math.min(100, x / t.n * 100)), a = dif(t.s0, t.e2), b = dif(t.s0, t.f2) + 1;
  if (t.gb) { t.gb.style.left = pz(a) + '%'; t.gb.style.width = (pz(b) - pz(a)) + '%'; t.gb.classList.toggle('cst', a < 0); t.gb.classList.toggle('cdr', b > t.n); t.gb.style.visibility = b <= 0 || a >= t.n ? 'hidden' : ''; }
  if (t.dl) { t.dl.style.left = ((b - 0.5) / t.n * 100) + '%'; t.dl.style.visibility = b <= 0 || b > t.n ? 'hidden' : ''; }
  t.fant.innerHTML = `<b>${t.m === 'st' ? 'Început ' + fmtSc(t.e2) : t.m === 'dr' ? 'Termen ' + fmtSc(t.f2) : fmtSc(t.e2) + ' → ' + fmtSc(t.f2)}</b><span>${d ? zileTxt(d) : 'neschimbat'}</span>`;
  t.fant.style.left = Math.min(ev.clientX + 14, innerWidth - t.fant.offsetWidth - 8) + 'px'; t.fant.style.top = Math.min(ev.clientY + 16, innerHeight - 44) + 'px';
}
function opresteBara(aplica) {
  const t = tragB; if (!t) return; tragB = null;
  if (!t.activ) return;                                       // simplu click: deschide fișa, ca înainte
  tragClic = true; setTimeout(() => { tragClic = false; }, 0);
  document.body.classList.remove('trage-b', 'trage-' + t.m); t.fant.remove();
  render();                                                   // bara revine la datele salvate
  if (aplica && t.d) aplicaBara(t);
}
async function aplicaBara(t) {
  const L = t.tip === 'p' ? 'proiecte' : 'sarcini', gas = D => D[L].find(x => x.id === t.id), x0 = gas(S); if (!x0) return toast('Între timp a fost ștearsă.', 'err');
  const muta = (x, d) => { for (const k of ['inceput', 'termen']) if (x[k]) x[k] = plus(x[k], d); };
  const inv = (x, y) => x.inceput && x.termen && x.inceput > x.termen ? [x.termen, x.inceput] : [x.inceput || y, x.termen || y];
  if (t.tip === 't') {
    const [e, f] = inv(x0, x0.inceput || x0.termen); if (e !== t.e || f !== t.f) return toast('Datele sarcinii s-au schimbat între timp. Încearcă din nou.', 'err');
    modifica(S => { const x = gas(S); if (t.m === 'mv') muta(x, t.d); else { if (t.m === 'st' || x.inceput) x.inceput = t.e2; if (t.m === 'dr' || x.termen) x.termen = t.f2; } });
    return toast(`${x0.nume}: ${t.m === 'mv' ? fmtSc(t.e2) + ' → ' + fmtSc(t.f2) : t.m === 'st' ? 'începe ' + fmtSc(t.e2) : 'termen ' + fmtSc(t.f2)} (${zileTxt(t.d)})`, 'brt', ['Anulează', anuleaza]);
  }
  const des = D => D.sarcini.filter(x => x.proiect === t.id && deschisa(x) && (x.inceput || x.termen));
  if (t.m === 'dr') {
    if (x0.termen && x0.termen !== t.f) return toast('Termenul proiectului s-a schimbat între timp. Încearcă din nou.', 'err');
    modifica(S => { gas(S).termen = t.f2; });
    const n = des(S).filter(x => x.termen > t.f2).length;
    return toast(`${x0.nume}: termen final ${fmtSc(t.f2)} (${zileTxt(t.d)})${n ? `. ${n === 1 ? 'O sarcină deschisă are' : n + ' sarcini deschise au'} termenul după această dată.` : ''}`, 'brt', ['Anulează', anuleaza]);
  }
  const n = des(S).length, are = !!(x0.inceput || x0.termen); let cu = !are;
  if (n && are) {
    const r = await intreaba(`Muți proiectul cu ${zileTxt(t.d)}?`, `<p><b>${esc(x0.nume)}</b>${x0.termen ? `<br>Termen final: ${fmtSc(x0.termen)} → <b>${fmtSc(plus(x0.termen, t.d))}</b>` : ''}</p><p>${n === 1 ? 'Are o sarcină deschisă' : `Are ${n} sarcini deschise`} cu date${(ui.prog || {}).resp ? ', la toți responsabilii' : ''}. Cele finalizate rămân pe loc.</p>`, [['tot', n === 1 ? 'Mută și sarcina' : 'Mută și sarcinile', 'pri'], ['doar', 'Doar proiectul'], ['nu', 'Renunță']]);
    if (r !== 'tot' && r !== 'doar') return; cu = r === 'tot';
  }
  if (!gas(S)) return toast('Între timp a fost ștearsă.', 'err');
  const m = cu ? des(S).length : 0;
  modifica(S => { muta(gas(S), t.d); if (cu) des(S).forEach(x => muta(x, t.d)); });
  toast(`${x0.nume}: mutat cu ${zileTxt(t.d)}${m ? `, împreună cu ${m === 1 ? 'o sarcină' : m + ' sarcini'}` : ''}`, 'brt', ['Anulează', anuleaza]);
}
document.addEventListener('pointermove', ev => { if (tragB) { ev.preventDefault(); mutaBara(ev); } });
document.addEventListener('pointerup', () => opresteBara(true));
document.addEventListener('pointercancel', () => opresteBara(false));
document.addEventListener('click', ev => { if (tragClic) { ev.preventDefault(); ev.stopPropagation(); } }, true);   // eliberarea barei nu deschide fișa

/* ---------- REGISTRE (Ideal Proiect / HH Architects, Arhis Design) + VERIFICĂRI ---------- */
const intrariReg = reg => S.registre.intrari.filter(e => e.reg === reg);
const intrareDupaId = id => S.registre.intrari.find(e => e.id === id);
const verifIntrare = id => S.registre.verificari.filter(v => v.intrare === id);
const verScurt = n => { const p = String(n || '').trim().split(/\s+/); return p[p.length - 1] || n; };
const anDin = e => (e.data || '').slice(0, 4) || ((e.dataTxt || '').match(/(19|20)\d\d/) || [''])[0];
function codIntrare(e) { return REGISTRE[e.reg].pref + ' ' + e.nr; }
function proiectLegat(e) {
  if (!e.nr) return null;
  const fam = familie(e.reg);
  return S.proiecte.find(p => { const m = String(p.cod || '').match(/^(HH|IP|AD)\s*([\d.]+)/i); return m && familie(m[1].toUpperCase()) === fam && m[2] === e.nr; }) || null;
}
function nrUrmator(reg) {
  const fam = familie(reg), max = Math.max(0, ...S.registre.intrari.filter(e => familie(e.reg) === fam).map(e => Math.floor(nrVal(e.nr) || 0)));
  return String(max + 1);
}
function legaVerificare(v) {                     // găsește înregistrarea după prefix + număr (cea mai recentă dinaintea verificării)
  const fam = familie(v.prefix), cand = S.registre.intrari.filter(e => familie(e.reg) === fam && e.nr === v.nr);
  if (!cand.length) return '';
  const inainte = cand.filter(e => e.data && v.data && e.data <= v.data).sort((a, b) => a.data < b.data ? 1 : -1);
  return (inainte[0] || cand[cand.length - 1]).id;
}
const CL_OBS = [[/^predat|^terminat/i, 'o-gr'], [/^obținut|^obtinut/i, 'o-tl'], [/^în lucru|^in lucru/i, 'o-or'], [/^depus/i, 'o-am'], [/^reziliat|^anulat/i, 'o-gy']];
const obsCls = t => { for (const [re, c] of CL_OBS) if (re.test(t || '')) return c; return ''; };
const achitat = v => v.achitat === 'DA';
const neachitat = v => v.achitat === 'NU' || !v.achitat;                 // necompletat se socotește tot neachitat
const achTxt = v => v.achitat === 'DA' ? 'achitat' : v.achitat === 'NU' ? 'neachitat' : v.achitat === 'N.A.' ? 'n.a.' : v.achitat ? v.achitat.toLowerCase() : '—';
const achCls = v => v.achitat === 'DA' ? 'c-gr' : v.achitat === 'NU' ? 'c-am' : !v.achitat || v.achitat === 'N.A.' ? 'c-gy' : 'c-bl';
const chipAch = v => `<span class="chip xs ${achCls(v)}" title="${v.achitat && !['DA', 'NU'].includes(v.achitat) ? 'altă stare' : ''}">${esc(achTxt(v))}</span>`;
const alteStari = () => [...new Set(S.registre.verificari.map(v => v.achitat).filter(a => a && !['DA', 'NU', 'N.A.'].includes(a)))].sort((a, b) => a.localeCompare(b, 'ro'));
function chipVerif(v) {
  const t = `${v.verificator} · ref. ${v.referat || '—'} · ${v.data ? fmt(v.data) : '—'}${v.faza ? ' · ' + v.faza : ''} · ${achitat(v) ? 'achitat' + (v.dataAchitare ? ' ' + (v.dataAchitare.match(/^\d{4}-/) ? fmt(v.dataAchitare) : v.dataAchitare) : '') : achTxt(v)}`;
  return `<span class="vchip ${achitat(v) ? 'ok' : neachitat(v) ? 'no' : v.achitat === 'N.A.' ? 'na' : 'alt'}" title="${esc(t)}" data-act="openV" data-id="${v.id}">${esc(verScurt(v.verificator))}${v.faza ? ` · ${esc(v.faza)}` : ''}${achitat(v) ? ' ✓' : ''}</span>`;
}
VIEWS.registre = () => {
  const tab = RO && ui.reg === 'VER' ? 'HH' : ui.reg || 'HH';
  const nNeach = S.registre.verificari.filter(neachitat).length;
  const segb = (v, t, c, x) => `<button class="${tab === v ? 'on' : ''}" data-act="regTab" data-v="${v}">${t}<em>${c}</em>${x || ''}</button>`;
  const cap = `<header class="ph"><div><h1>Registru proiecte</h1><div class="sub">${RO ? 'Registrele de proiecte ale birourilor.' : 'Registrele de proiecte ale birourilor, cu verificările fiecărui proiect.'}</div></div>
    ${tab === 'VER' ? `<button class="btn pri" data-act="nouV">${ICON.plus}Verificare</button>` : `<button class="btn pri" data-act="nouR">${ICON.plus}Înregistrare nouă · nr. ${esc(nrUrmator(tab))}</button>`}</header>`;
  const birouri = `<div class="seg">${segb('HH', 'HH Architects', intrariReg('HH').length)}${segb('IP', 'Ideal Proiect', intrariReg('IP').length)}${segb('AD', 'Arhis Design', intrariReg('AD').length)}${RO ? '' : segb('VER', 'Verificări', S.registre.verificari.length, nNeach ? `<span class="bd rd" title="neachitate">${nNeach}</span>` : '')}</div>`;   // stă pe același rând cu căutarea, ca filtrele din Proiecte
  return cap + (tab === 'VER' ? vVerificari(birouri) : vRegistru(tab, birouri));
};
const STARI_REG = [['lucru', 'În lucru', /^(în|in) lucru/i, 'o-or'], ['predat', 'Predate', /^predat/i, 'o-gr'], ['terminat', 'Terminate', /^terminat/i, 'o-gr'], ['neinceput', 'Neîncepute', /^ne[îi]nceput/i, 'o-gy2'],
  ['obtinut', 'Obținute', /^ob[țt]inut/i, 'o-tl'], ['depus', 'Depuse', /^depus/i, 'o-am'], ['reziliat', 'Reziliate / anulate', /^(reziliat|anulat)/i, 'o-gy']];
const stareReg = e => { for (const s of STARI_REG) if (s[2].test((e.obs || '').trim())) return s; return null; };
/* contractul se ține într-un singur text („216 / 10.04.2026”); aici îl desfac în număr și dată. Fără dată la final, tot textul e numărul. */
function contractParti(e) {
  const c = (e.contract || '').trim(), m = c.match(/^(?:(.*\D))?(\d{1,2}\.\d{1,2}\.\d{4})\.?$/s), data = m && parseData(m[2]);
  return data ? { nr: (m[1] || '').replace(/\s*(?:\/|–|-|,|\bdin\b)?\s*$/i, '').trim(), data } : { nr: c, data: '' };
}
const contractText = (nr, data) => [nr, data ? fmt(data) : ''].filter(Boolean).join(' / ');
const contractRedundant = e => { const c = (e.contract || '').replace(/\s/g, ''); return !c || c === (String(e.nr) + '/' + (e.data ? fmt(e.data) : e.dataTxt || '')).replace(/\s/g, ''); };
function vRegistru(reg, birouri) {
  const q = ui.fr.q.trim().toLowerCase(), an = ui.fr.an, toate = intrariReg(reg), anCurent = +azi().slice(0, 4);
  const cuStare = toate.filter(e => (e.obs || '').trim()).length && toate.filter(stareReg).length >= toate.filter(e => (e.obs || '').trim()).length * 0.6;   // coloana ține starea lucrării
  const fs = ui.fr.st || '';
  const ani = [...new Set(toate.map(anDin).filter(Boolean))].sort().reverse();
  let lista = toate.filter(e => (!an || anDin(e) === an) && (!q || [e.nr, e.contract, e.denumire, e.benef, e.ampl, e.faza, e.obs, e.oar, e.pv].join(' ').toLowerCase().includes(q)));
  const nSt = {}; if (cuStare) for (const e of lista) { const s = stareReg(e); const k = s ? s[0] : 'fara'; nSt[k] = (nSt[k] || 0) + 1; }
  if (cuStare && fs) lista = lista.filter(e => { const s = stareReg(e); return fs === 'fara' ? !s : s && s[0] === fs; });
  const g = { nr: e => nrVal(e.nr), data: e => e.data || null, denumire: e => e.denumire, benef: e => e.benef, ctrNr: e => { const n = contractParti(e).nr; return n ? (/^\d/.test(n) ? nrVal(n) : n) : null; }, ctrData: e => contractParti(e).data || null, faza: e => e.faza, obs: e => e.obs, ver: e => verifIntrare(e.id).length || null };
  lista = ui.sort.registre ? sorteaza('registre', lista, g) : lista.map((e, i) => ({ e, i })).sort((a, b) => ((nrVal(b.e.nr) || 0) - (nrVal(a.e.nr) || 0)) || ((b.e.data || '') < (a.e.data || '') ? -1 : (b.e.data || '') > (a.e.data || '') ? 1 : b.i - a.i)).map(x => x.e);
  const ad = reg === 'AD', nCol = 6 + (ad ? 0 : 1) + (RO ? 0 : 1);
  const desf = ui.regAni || {}, deschis = y => (reg + y) in desf ? desf[reg + y] : (+y >= anCurent - 1 || !!q || !!an || !!fs);
  const dataC = e => e.data ? fmt(e.data) : `<span class="mut2">${esc(e.dataTxt)}</span>`;
  const rand = e => { const pl = proiectLegat(e), vs = verifIntrare(e.id), st = stareReg(e), sub = [e.benef, e.ampl].filter(x => x && x.trim() && x.trim() !== '-').join(' · ');
    const ctr = contractParti(e), alt = !contractRedundant(e) ? { nr: ctr.nr !== String(e.nr), data: !!ctr.data && ctr.data !== e.data } : {};   // diferit de proiect: evidențiat
    return `<tr class="cl" data-act="openR" data-id="${e.id}">
    <td class="nrc"><span class="cod">${esc(e.nr) || '—'}</span><div class="nrd">${dataC(e)}</div></td>
    <td class="rnc"><span class="tn">${esc(e.denumire)}</span>${e.stergere ? ` ${chipSterg(e)}` : ''}<div class="slr">${sub ? `<div class="slt" title="${esc(sub)}">${esc(sub)}</div>` : ''}${subAutor(e, 'Înregistrată')}</div></td>
    <td class="ctr${alt.nr ? ' alt' : ''}"${alt.nr && ctr.nr ? ' title="Numărul contractului diferă de numărul proiectului"' : ''}>${esc(ctr.nr) || '<span class="mut2">—</span>'}</td>
    <td class="ctr ctd${alt.data ? ' alt' : ''}"${alt.data ? ' title="Data contractului diferă de data proiectului"' : ''}>${ctr.data ? fmt(ctr.data) : '<span class="mut2">—</span>'}</td>
    ${ad ? '' : `<td class="fzc">${esc(e.faza) || '<span class="mut2">—</span>'}</td>`}
    <td class="rstc">${e.obs ? (cuStare && st ? `<span class="chip xs rst ${st[3]}" title="${esc(e.obs)}">${esc(e.obs)}</span>` : `<span class="robs3" title="${esc(e.obs)}">${esc(e.obs)}</span>`) : ''}</td>
    ${RO ? '' : `<td class="vcol">${vs.map(chipVerif).join('')}</td>`}
    <td class="acr">${pl ? `<button class="rb" data-act="fisaP" data-id="${pl.id}" title="Proiect activ: ${esc(pl.nume)}">${ICON.proiecte}</button>` : ''}</td></tr>`; };
  const grupe = []; for (const e of lista) { const y = anDin(e) || '—'; let gr = grupe.find(x => x.y === y); if (!gr) grupe.push(gr = { y, l: [] }); gr.l.push(e); }
  if (!ui.sort.registre || ui.sort.registre.k === 'nr' || ui.sort.registre.k === 'data') grupe.sort((a, b) => (a.y === '—') - (b.y === '—') || (ui.sort.registre && ui.sort.registre.d > 0 ? (a.y < b.y ? -1 : 1) : (a.y < b.y ? 1 : -1)));   // fără an, la coadă
  let randuri = 0;
  const corp = grupe.map(gr => { const d = deschis(gr.y); const r = d ? gr.l.slice(0, Math.max(0, 400 - randuri)) : []; randuri += r.length;
    return `<tr class="ry ${d ? '' : 'inchis'}"><td colspan="${nCol}"><button class="ryb" data-act="regAnToggle" data-k="${esc(reg + gr.y)}" data-v="${d ? 0 : 1}">${d ? '▾' : '▸'} <b>${gr.y === '—' ? 'Fără dată' : esc(gr.y)}</b> <span>${gr.l.length} ${gr.l.length === 1 ? 'înregistrare' : 'înregistrări'}</span></button></td></tr>${r.map(rand).join('')}`; }).join('');
  const nToate = toate.filter(e => (!an || anDin(e) === an)).length;
  const selSt = cuStare ? `<select class="in" data-chg="regSt" style="width:auto" title="Starea lucrării"><option value="">Toate stările (${lista.length && !fs ? lista.length : nToate})</option>${[...STARI_REG.filter(x => nSt[x[0]] || fs === x[0]).map(x => [x[0], x[1], nSt[x[0]] || 0]), ...(nSt.fara || fs === 'fara' ? [['fara', 'Fără stare', nSt.fara || 0]] : [])]
    .map(([v, et, n]) => `<option value="${v}" ${fs === v ? 'selected' : ''}>${et} (${n})</option>`).join('')}</select>` : '';
  const fl = [];
  if (q) fl.push('căutare „' + esc(ui.fr.q.trim()) + '”'); if (an) fl.push('anul ' + an); if (fs) fl.push('stare „' + esc((STARI_REG.find(s => s[0] === fs) || [0, 'Fără stare'])[1]) + '”');
  return `<div class="tb">
      <label class="srch sreg">${ICON.cauta}<input class="in" id="qr" placeholder="Caută nr., proiect, beneficiar, localitate…" value="${esc(ui.fr.q)}"></label>
      ${birouri}${selSt}
      <select class="in" data-chg="regAn" style="width:auto"><option value="">Toți anii</option>${ani.map(a => `<option ${a === an ? 'selected' : ''}>${a}</option>`).join('')}</select></div>
    ${fl.length ? `<div class="fbar"><span>Afișez <b>${lista.length}</b> din ${toate.length} înregistrări · filtre active: ${fl.join(', ')}</span><button class="btn sm" data-act="frReset">✕ Arată toate</button></div>` : ''}
    <div class="tw"><table class="t treg2"><thead><tr>
      <th class="w-nr">${sortSpan('registre', 'nr', 'Nr.')}<i>/</i>${sortSpan('registre', 'data', 'Data')}</th>${th('registre', 'denumire', 'Proiect', 'w-p')}${th('registre', 'ctrNr', 'Nr. contract', 'w-ctr')}${th('registre', 'ctrData', 'Data contract', 'w-ctr')}${ad ? '' : th('registre', 'faza', 'Fază')}
      ${th('registre', 'obs', cuStare ? 'Stare' : 'Observații')}${RO ? '' : th('registre', 'ver', 'Verificări')}<th class="w-acr"></th></tr></thead><tbody>
    ${corp || `<tr><td colspan="${nCol}" class="empty">Nicio înregistrare${toate.length ? ' pentru filtrele alese' : ''}.</td></tr>`}
    </tbody></table></div>
    <p class="hint">Click pe un rând ca să editezi înregistrarea (inclusiv nr. contract${ad ? ', dovada OAR, nr. P.V. și data predării' : ''}) și verificările ei. Butonul cu dosar, din dreapta, deschide proiectul activ cu același cod.</p>`;
}
function vVerificari(birouri) {
  const f = ui.fv, q = f.q.trim().toLowerCase(), toate = S.registre.verificari;
  const verificatori = [...new Set(toate.map(v => v.verificator).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ro'));
  const ani = [...new Set(toate.map(v => (v.data || '').slice(0, 4)).filter(Boolean))].sort().reverse();
  const info = v => { const e = intrareDupaId(v.intrare); return { e, den: e ? e.denumire : v.den, ben: e ? e.benef : v.ben }; };
  let lista = toate.filter(v => (!f.ver || v.verificator === f.ver) && (!f.neach || neachitat(v)) && (!f.an || (v.data || '').startsWith(f.an))
    && (!q || [v.prefix + ' ' + v.nr, info(v).den, info(v).ben, v.referat, v.faza, v.det, v.obs, v.verificator].join(' ').toLowerCase().includes(q)));
  lista = ui.sort.verificari ? sorteaza('verificari', lista, { ver: v => v.verificator, nr: v => nrVal(v.nr), data: v => v.data || null, ach: v => achitat(v) ? 0 : v.achitat === 'NU' ? 1 : !v.achitat ? 2 : v.achitat === 'N.A.' ? 3 : 4, referat: v => +v.referat || null })
    : lista.slice().sort((a, b) => (b.data || '') < (a.data || '') ? -1 : (b.data || '') > (a.data || '') ? 1 : 0);
  const vizibile = lista.map(v => v.id);
  ui.vsel = ui.vsel.filter(id => vizibile.includes(id));              // bifele rămân doar pe rândurile afișate
  vOrdine = vizibile;
  const bifata = id => ui.vsel.includes(id), neachViz = lista.filter(neachitat);
  const toateBifate = neachViz.length > 0 && neachViz.every(v => bifata(v.id));
  const sum = verificatori.map(n => { const vs = toate.filter(v => v.verificator === n); return { n, tot: vs.length, na: vs.filter(neachitat).length }; });
  const fl = [];
  if (f.ver) fl.push('verificator ' + esc(f.ver)); if (f.neach) fl.push('neachitate'); if (f.an) fl.push('anul ' + f.an); if (q) fl.push('căutare „' + esc(f.q.trim()) + '”');
  const carduri = `<div class="vsum">${sum.map(x => `<button class="vcard ${f.ver === x.n ? 'on' : ''}" data-act="verFiltru" data-v="${esc(x.n)}"><b>${esc(x.n)}</b><span>${x.tot} verificări</span>${x.na ? `<span class="na">${x.na} neachitate</span>` : '<span class="ok">toate achitate</span>'}</button>`).join('')}</div>`;
  return `<div class="tb">
      <label class="srch sreg">${ICON.cauta}<input class="in" id="qv" placeholder="Caută proiect, referat, beneficiar…" value="${esc(f.q)}"></label>
      ${birouri}
      <select class="in" data-chg="verVer" style="width:auto"><option value="">Toți verificatorii</option>${verificatori.map(n => `<option ${n === f.ver ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
      <select class="in" data-chg="verAn" style="width:auto"><option value="">Toți anii</option>${ani.map(a => `<option ${a === f.an ? 'selected' : ''}>${a}</option>`).join('')}</select>
      <label class="tgl"><input type="checkbox" data-chg="verNeach" ${f.neach ? 'checked' : ''}>Doar neachitate</label></div>
    ${carduri}
    ${fl.length ? `<div class="fbar"><span>Afișez <b>${lista.length}</b> din ${toate.length} verificări · filtre active: ${fl.join(', ')}</span><button class="btn sm" data-act="fvReset">✕ Arată toate</button></div>` : ''}
    ${barAchitare(lista, neachViz)}
    <div class="tw"><table class="t tver"><thead><tr>${th('verificari', 'nr', 'Nr.', 'w-nr')}<th class="w-p">Proiect</th>${th('verificari', 'ver', 'Verificator')}${th('verificari', 'referat', 'Referat')}
      <th>Fază</th>${th('verificari', 'data', 'Data verificării')}<th>Cerințe / amplasament</th>${th('verificari', 'ach', `<label class="vck" data-act="stop" title="Bifează / debifează toate neachitatele afișate"><input type="checkbox" class="vselAll" ${toateBifate ? 'checked' : ''} ${neachViz.length ? '' : 'disabled'}></label>Achitat`, 'w-ach')}<th>Observații</th></tr></thead><tbody>
    ${lista.map(v => { const i = info(v); return `<tr class="cl${bifata(v.id) ? ' sel' : ''}" data-act="openV" data-id="${v.id}">
      <td class="nrc">${i.e ? `<button class="cod" data-act="openR" data-id="${i.e.id}" title="Deschide înregistrarea din registru">${esc(v.prefix)} ${esc(v.nr)}</button>` : `<span class="cod">${esc(v.prefix)} ${esc(v.nr)}</span> <span class="late" title="Nu am găsit numărul în registru">?</span>`}</td>
      <td class="rnc"><span class="tn">${esc(i.den)}</span>${chipSterg(v)}${i.ben ? `<div class="sline" title="${esc(i.ben)}">${esc(i.ben)}</div>` : ''}</td>
      <td class="nowrap">${esc(v.verificator)}</td><td class="nowrap">${esc(v.referat)}</td><td class="fzc">${esc(v.faza)}</td>
      <td class="tmc">${v.data ? fmt(v.data) : ''}${subAutor(v, 'Adăugată')}</td><td class="mut dtc">${esc(v.det)}</td>
      <td class="ach"><label class="vck" data-act="stop" title="Bifează ca s-o achiți împreună cu altele (Shift+click = interval)"><input type="checkbox" class="vsel" data-id="${v.id}" ${bifata(v.id) ? 'checked' : ''}></label>${chipAch(v)}${v.dataAchitare ? `<div class="zl" title="Data achitării">${/^\d{4}-/.test(v.dataAchitare) ? fmt(v.dataAchitare) : esc(v.dataAchitare)}</div>` : ''}</td>
      <td class="obc"><div class="obs" ${v.obs ? `title="${esc(v.obs)}"` : ''}>${esc(v.obs)}</div></td></tr>`; }).join('') || '<tr><td colspan="9" class="empty">Nicio verificare pentru filtrele alese.</td></tr>'}
    </tbody></table></div>
    <p class="hint">Verificările apar și în registre, la proiectul lor (coloana Verificări). Un „?” lângă număr înseamnă că numărul nu există în registru; deschide verificarea și corectează-l.</p>`;
}
/* achitarea mai multor verificări deodată */
let vOrdine = [], ultimaBifaV = null;
function barAchitare(lista, neachViz) {
  const sel = lista.filter(v => ui.vsel.includes(v.id));
  if (!sel.length) return `<div class="lbar gol"><span>Când achiți mai multe verificări deodată, bifează-le în coloana <b>Achitat</b> (Shift+click pentru un interval), alege data și apasă „Marchează achitate”.</span>${neachViz.length ? `<button class="lnk" data-act="vBifeazaNeach">Bifează toate neachitatele afișate (${neachViz.length})</button>` : ''}</div>`;
  const pe = {}; sel.forEach(v => { pe[v.verificator] = (pe[v.verificator] || 0) + 1; });
  const dejaAch = sel.filter(achitat).length;
  return `<div class="lbar vbar"><b>${sel.length} ${sel.length === 1 ? 'verificare bifată' : 'verificări bifate'}</b>
    <span class="mut">${Object.entries(pe).map(([n, k]) => `${esc(n)} × ${k}`).join(' · ')}${dejaAch ? ` · ${dejaAch} deja ${dejaAch === 1 ? 'achitată' : 'achitate'}` : ''}</span>
    <span class="sp"></span><span class="lbl">Data achitării</span>${dataIn('vDataAch', parseData(ui.vdata) || azi(), 'inl')}
    <button class="btn sm pri" data-act="vAchita">✓ Marchează achitate</button>
    <button class="btn sm" data-act="vNeachita" title="Pentru o achitare trecută din greșeală">Marchează neachitate</button>
    <select class="in sm vsta" data-chg="vAltaStare" title="Altă stare pentru verificările bifate"><option value="">Altă stare…</option><option value="N.A.">n.a.</option>${alteStari().map(a => `<option value="${esc(a)}">${esc(a.toLowerCase())}</option>`).join('')}<option value="__alt">scriu altă stare…</option></select>
    <button class="btn sm ghost" data-act="vDesel">Renunță</button></div>`;
}
function bifeazaV(el, shift) {
  const id = el.dataset.id, set = new Set(ui.vsel);
  if (shift && ultimaBifaV && vOrdine.includes(ultimaBifaV)) {
    const [a, b] = [vOrdine.indexOf(ultimaBifaV), vOrdine.indexOf(id)].sort((x, y) => x - y);
    for (let k = a; k <= b; k++) { if (el.checked) set.add(vOrdine[k]); else set.delete(vOrdine[k]); }
  } else if (el.checked) set.add(id); else set.delete(id);
  ultimaBifaV = id; ui.vsel = [...set]; render();
}
function bifeazaNeach(bifeaza) {
  const neach = vOrdine.filter(id => { const v = S.registre.verificari.find(x => x.id === id); return v && neachitat(v); });
  ui.vsel = bifeaza ? [...new Set([...ui.vsel, ...neach])] : ui.vsel.filter(id => !neach.includes(id)); render();
}
async function altaStareBifate(el) {
  let v = el.value; el.value = ''; if (!v) return;
  if (v === '__alt') {
    setTimeout(() => { const i = $('#altSt'); if (i) i.focus(); }, 30);
    const r = await intreaba('Altă stare', `<form class="f" onsubmit="return false"><label>Starea plății</label><input class="in" id="altSt" data-enter="ok" placeholder="ex. contract separat, bonus, netransmis"></form>`, [['ok', 'Aplică', 'pri'], ['nu', 'Renunță']]);
    v = r === 'ok' && $('#altSt') ? $('#altSt').value.trim().toUpperCase() : '';
    if (!v) return;
  }
  const ids = ui.vsel.slice(); if (!ids.length) return;
  modifica(S => { for (const x of S.registre.verificari) if (ids.includes(x.id)) { x.achitat = v; x.dataAchitare = ''; } });
  ui.vsel = []; render();
  toast(`${ids.length} ${ids.length === 1 ? 'verificare trecută' : 'verificări trecute'} la „${v === 'N.A.' ? 'n.a.' : v.toLowerCase()}”`, '', ['Anulează', anuleaza]);
}
function achitaBifate(da) {
  const ids = ui.vsel.slice(); if (!ids.length) return;
  let d = '';
  if (da) {
    const inp = $('#vDataAch'); d = parseData(inp ? inp.value : ui.vdata);
    if (d === null) { if (inp) inp.classList.add('bad'); return toast('Data achitării nu e validă.', 'err'); }
  }
  modifica(S => { for (const v of S.registre.verificari) if (ids.includes(v.id)) { v.achitat = da ? 'DA' : 'NU'; v.dataAchitare = da ? d : ''; } });
  ui.vsel = []; ui.vdata = da ? fmt(d) : ui.vdata; render();
  toast(da ? `Am marcat ${ids.length} ${ids.length === 1 ? 'verificare achitată' : 'verificări achitate'}${d ? ' la ' + fmt(d) : ''}` : `${ids.length} ${ids.length === 1 ? 'verificare trecută' : 'verificări trecute'} ca neachitate`, '', ['Anulează', anuleaza]);
}

/* fișa unei înregistrări din registru */
function deschideIntrare(id, reg) {
  if (RO) return;
  const nou = !id, e = id ? intrareDupaId(id) : { reg: reg || 'HH', nr: nrUrmator(reg || 'HH'), data: azi(), dataTxt: '', contract: '', denumire: '', benef: '', ampl: '', faza: '', obs: '', oar: '', pv: '', dataPred: '' };
  if (!e) return;
  if (nou) e.contract = e.nr + ' / ' + fmt(e.data);
  ui.drawer = { tip: 'intrare', id, nou, dirty: false, contractAuto: nou };
  const ad = e.reg === 'AD', pl = !nou && proiectLegat(e), vs = nou ? [] : verifIntrare(e.id);
  const obsUzuale = ['Predat', 'În lucru', 'Neînceput', 'Depus', 'Obținut', 'Terminat', 'Reziliat', 'Anulat', 'n.a.'];
  deschideDrawer(`
    <div class="dh"><i class="ch-i" aria-hidden="true">${ICON.registre}</i><div><div class="dk">${nou ? 'Înregistrare nouă' : 'Registru ' + REGISTRE[e.reg].titlu}</div><h2>${esc(e.denumire || (nou ? 'Proiect nou în registru' : codIntrare(e)))}</h2></div><button class="x" data-act="inchide" title="Închide (Esc)">×</button></div>
    ${nou ? '' : `<div class="dacts">${pl ? `<button class="btn sm" data-act="fisaP" data-id="${pl.id}">${ICON.proiecte}Proiectul activ: ${esc(pl.cod)}</button>` : `<button class="btn sm" data-act="proiectDinRegistru" data-id="${e.id}" title="Creează proiectul în pagina Proiecte, cu datele din registru">${ICON.proiecte}Creează în Proiecte</button>`}</div>`}
    <div class="db-body">${nou ? '' : `${linieAutor(e, 'Înregistrată')}<div id="delnota">${notaStergere('r', e)}</div>`}<form class="f" id="frm" autocomplete="off" onsubmit="return false">
      <div class="r3"><div><label>Registru</label>${ad ? '<input class="in" value="Arhis Design" disabled><input type="hidden" name="reg" value="AD">' : `<select class="in" name="reg">${['HH', 'IP'].map(r => `<option value="${r}" ${r === e.reg ? 'selected' : ''}>${REGISTRE[r].titlu}</option>`).join('')}</select>`}</div>
        <div><label>Nr. proiect</label><input class="in" name="nr" value="${esc(e.nr)}"></div>
        <div><label>Data</label>${dataIn('data', e.data)}${e.dataTxt ? `<div class="hint">în Excel: „${esc(e.dataTxt)}”</div>` : ''}</div></div>
      <div class="r2"><div><label>Nr. contract</label><input class="in" name="ctrNr" value="${esc(contractParti(e).nr)}"></div><div><label>Data contractului</label>${dataIn('ctrData', contractParti(e).data)}</div></div>
      <label>Denumire proiect</label><textarea class="in" name="denumire" rows="2">${esc(e.denumire)}</textarea>
      <div class="r2"><div><label>Beneficiar</label><input class="in" name="benef" value="${esc(e.benef)}"></div>
        <div><label>${ad ? 'Localitate' : 'Amplasament'}</label><input class="in" name="ampl" value="${esc(e.ampl)}"></div></div>
      <label>Adresa beneficiarului</label><textarea class="in" name="benefAdr" rows="2" placeholder="str. …, nr. …,&#10;mun. Suceava, jud. Suceava">${esc(e.benefAdr || '')}</textarea>
      <div class="r2">${ad ? '' : `<div><label>Fază</label><input class="in" name="faza" value="${esc(e.faza)}" list="dlFaze"></div>`}
        <div><label>Observații / stare</label><input class="in" name="obs" value="${esc(e.obs)}" list="dlObs"></div></div>
      ${ad ? `<div class="r3"><div><label>Dovadă OAR</label><input class="in" name="oar" value="${esc(e.oar)}"></div><div><label>Nr. P.V.</label><input class="in" name="pv" value="${esc(e.pv)}"></div>
        <div><label>Data predării</label><input class="in" name="dataPred" value="${esc(/^\d{4}-/.test(e.dataPred) ? fmt(e.dataPred) : e.dataPred)}" placeholder="zz.ll.aaaa"></div></div>` : ''}
      <datalist id="dlObs">${obsUzuale.map(x => `<option value="${x}">`).join('')}</datalist>
      <datalist id="dlFaze">${['D.T.A.C.', 'P.Th.', 'D.T.A.C. + P.Th.', 'P.T.E.', 'S.F.', 'D.A.L.I.', 'P.U.Z.', 'P.U.D.', 'D.T.A.D.', 'Releveu', 'Amenajare'].map(x => `<option value="${x}">`).join('')}</datalist>
    </form>
    ${nou ? '<p class="hint">Numărul următor și contractul se completează automat; le poți schimba.</p>' : `<div class="ds"><div class="dsh"><h3>Verificări</h3><span class="mut">${vs.length ? `${vs.length} · ${vs.filter(achitat).length} achitate` : ''}</span><span class="sp"></span><button class="btn sm" data-act="nouV" data-intrare="${e.id}">+ Verificare</button></div>
      ${vs.map(v => `<div class="tl vl" data-act="openV" data-id="${v.id}"><span class="tn">${esc(v.verificator)}<small class="tc">ref. ${esc(v.referat || '—')} · ${v.data ? fmt(v.data) : '—'}${v.faza ? ' · ' + esc(v.faza) : ''}${v.det ? ' · ' + esc(v.det) : ''}</small></span>${chipSterg(v)}${chipAch(v)}</div>`).join('') || '<p class="mut" style="margin:6px 0">Nicio verificare.</p>'}</div>`}
    </div>
    <div class="df"><button class="btn pri" data-act="salveaza">Salvează</button><button class="btn" data-act="inchide">Anulează</button><span class="sp"></span>
      ${nou ? '' : `<span id="dfdel" class="dfdel">${butoaneStergere('r', e)}</span>`}</div>`);
}
function salveazaIntrare(d, o) {
  if (!o.nr) { toast('Completează numărul proiectului.', 'err'); return false; }
  if (o.dataPred) { const dp = parseData(o.dataPred); if (dp) o.dataPred = dp; }
  const dub = S.registre.intrari.find(e => e.id !== d.id && familie(e.reg) === familie(o.reg) && e.nr === o.nr);
  if (dub && d.nou) toast(`Atenție: nr. ${o.nr} există deja („${dub.denumire.slice(0, 40)}”).`, 'err');
  if (!d.nou) { const e = intrareDupaId(d.id), x = Object.assign({}, e, o); if (o.data) x.dataTxt = ''; if (e && semnReg(x) === semnReg(e)) return true; }   // nimic schimbat: nu o marchez ca modificată
  modifica(S => {
    if (d.nou) S.registre.intrari.push(Object.assign({ id: uid('r'), dataTxt: '', oar: '', pv: '', dataPred: '', faza: '' }, o));
    else { const e = S.registre.intrari.find(x => x.id === d.id); if (o.data) o.dataTxt = ''; Object.assign(e, o); }
  });
  if (d.nou) ui.reg = o.reg;
  toast(d.nou ? `Am adăugat nr. ${o.nr} în registrul ${REGISTRE[o.reg].titlu}` : 'Înregistrare salvată');
  return true;
}
async function stergeIntrare() {
  const d = ui.drawer, e = intrareDupaId(d.id); if (!e) return;
  const vs = verifIntrare(e.id);
  if (protejat(e) || vs.some(protejat)) return cereStergereReg('r', e, protejat(e) ? '' : 'Unele verificări ale înregistrării au fost adăugate');   // a lui Dorin (sau cu verificări de-ale lui): doar cu aprobarea lui
  if (vs.length) { const r = await intreaba(`Ștergi nr. ${e.nr} din registru?`, `<p>Are ${vs.length} ${vs.length === 1 ? 'verificare' : 'verificări'}. Le șterg și pe ele?</p>`, [['tot', 'Șterge tot', 'danger'], ['nu', 'Renunță']]); if (r !== 'tot') return; }
  modifica(S => { S.registre.intrari = S.registre.intrari.filter(x => x.id !== e.id); S.registre.verificari = S.registre.verificari.filter(v => v.intrare !== e.id); });
  inchideDrawer(true); toast(`Am șters nr. ${e.nr} din registru`, '', ['Anulează', anuleaza]);
}
function proiectDinRegistru(el) {
  const e = intrareDupaId(el.dataset.id); if (!e) return;
  if (ui.drawer && ui.drawer.dirty) return toast('Salvează întâi modificările.', 'err');
  const cod = codIntrare(e).replace(/^IP /, 'HH ');
  if (S.proiecte.some(p => p.nume.toLowerCase() === (e.denumire || cod).toLowerCase())) return toast('Există deja un proiect cu această denumire.', 'err');
  const nid = uid('p');
  modifica(S => S.proiecte.push({ id: nid, cod, nume: e.denumire || cod, loc: e.ampl, benef: e.benef, tel: '', faza: '', prio: 'Medie', inceput: e.data, termen: '', obs: '' }));
  inchideDrawer(true); toast(`Am creat proiectul ${cod} în Proiecte`);
  ui.view = 'proiecte'; render(); deschideProiect(nid);
}
/* fereastra unei verificări */
let verCtx = null;
function deschideVerif(id, intrareId) {
  if (RO) return;
  const v = id ? S.registre.verificari.find(x => x.id === id) : null;
  const e = v ? intrareDupaId(v.intrare) : intrareId ? intrareDupaId(intrareId) : null;
  const o = v || { verificator: '', prefix: e ? (e.reg === 'AD' ? 'AD' : e.reg === 'IP' ? 'IP' : 'HH') : 'HH', nr: e ? e.nr : '', referat: '', data: azi(), faza: e ? e.faza : '', det: '', achitat: 'NU', dataAchitare: '', obs: '' };
  verCtx = { id, intrare: v ? v.intrare : intrareId || '', dinFisa: ui.drawer && ui.drawer.tip === 'intrare' ? ui.drawer.id : null };
  const verificatori = [...new Set(S.registre.verificari.map(x => x.verificator).filter(Boolean))];
  intreaba(id ? 'Verificare' : 'Verificare nouă', `
    ${e ? `<p class="mut">${esc(codIntrare(e))} · ${esc(e.denumire)}${e.benef ? ' · ' + esc(e.benef) : ''}</p>` : ''}
    ${v ? `${linieAutor(v, 'Adăugată')}<div id="vdelnota">${notaStergere('v', v)}</div>` : ''}
    <form class="f" id="vfrm" autocomplete="off" onsubmit="return false">
      <div class="r2"><div><label>Verificator</label><input class="in" name="verificator" value="${esc(o.verificator)}" list="dlVer" placeholder="ex. M. Cloșcă"><datalist id="dlVer">${verificatori.map(n => `<option value="${esc(n)}">`).join('')}</datalist></div>
        <div><label>Nr. proiect</label><div class="vnr"><select class="in" name="prefix">${['HH', 'IP', 'AD'].map(p => `<option ${p === o.prefix ? 'selected' : ''}>${p}</option>`).join('')}</select><input class="in" name="nr" value="${esc(o.nr)}"></div></div></div>
      <div class="r3"><div><label>Nr. referat</label><input class="in" name="referat" value="${esc(o.referat)}"></div><div><label>Data verificării</label>${dataIn('data', o.data)}</div>
        <div><label>Fază</label><input class="in" name="faza" value="${esc(o.faza)}" list="dlFazeV"><datalist id="dlFazeV">${['D.T.A.C.', 'P.Th.', 'D.T.A.C. + P.Th.', 'D.T.A.D.', 'P.T.E.'].map(x => `<option value="${x}">`).join('')}</datalist></div></div>
      <label>Cerințe / amplasament</label><input class="in" name="det" value="${esc(o.det)}" placeholder="ex. BDEF">
      ${(() => { const alt = o.achitat && !['DA', 'NU', 'N.A.'].includes(o.achitat); const sel = alt ? 'ALT' : o.achitat;
        return `<label>Plata</label><div class="stseg ach4">${[['DA', 'achitat', 'c-gr'], ['NU', 'neachitat', 'c-am'], ['N.A.', 'n.a.', 'c-gy'], ['ALT', 'altele', 'c-bl']].map(([v2, t, c]) => `<label><input type="radio" name="achitatSel" value="${v2}" ${sel === v2 ? 'checked' : ''}><span class="${c}">${t}</span></label>`).join('')}</div>
        <div id="altW" ${alt ? '' : 'hidden'}><input class="in" name="achitatAlt" value="${alt ? esc(o.achitat) : ''}" list="dlAlt" placeholder="scrie starea, ex. contract separat"><datalist id="dlAlt">${alteStari().map(a => `<option value="${esc(a)}">`).join('')}</datalist></div>`; })()}
      <div class="r2"><div><label>Data achitării</label><input class="in" name="dataAchitare" value="${esc(/^\d{4}-/.test(o.dataAchitare) ? fmt(o.dataAchitare) : o.dataAchitare)}" placeholder="zz.ll.aaaa"></div><div></div></div>
      <label>Observații</label><textarea class="in" name="obs" rows="2">${esc(o.obs)}</textarea>
    </form>
    <div class="acts"><button class="btn pri" data-act="verSalveaza">Salvează</button><button class="btn" data-modal="nu">Închide</button><span class="sp"></span>${v ? `<span id="vfdel" class="dfdel">${butoaneStergere('v', v)}</span>` : ''}</div>`, [], 'lat');
  setTimeout(() => { const i = $('#vfrm [name="verificator"]'); if (i && !id) i.focus(); }, 30);
}
function verSalveaza() {
  if (!verCtx) return;
  const f = $('#vfrm'), o = {};
  for (const el of f.elements) { if (!el.name) continue; if (el.type === 'radio') { if (el.checked) o[el.name] = el.value; continue; } o[el.name] = el.value.trim(); }
  o.achitat = o.achitatSel === 'ALT' ? (o.achitatAlt || '').toUpperCase() : o.achitatSel || '';
  if (o.achitatSel === 'ALT' && !o.achitat) { f.elements.achitatAlt.classList.add('bad'); return toast('Scrie starea plății (de exemplu „contract separat”).', 'err'); }
  delete o.achitatSel; delete o.achitatAlt;
  if (!o.verificator) { f.elements.verificator.classList.add('bad'); return toast('Completează verificatorul.', 'err'); }
  if (!o.nr) { f.elements.nr.classList.add('bad'); return toast('Completează numărul proiectului.', 'err'); }
  const d = parseData(o.data); if (d === null) { f.elements.data.classList.add('bad'); return toast('Data verificării nu e validă.', 'err'); } o.data = d;
  const da = parseData(o.dataAchitare); if (da) o.dataAchitare = da;
  const ctx = verCtx, ex = ctx.id ? S.registre.verificari.find(x => x.id === ctx.id) : null;
  const legat = ctx.intrare && (() => { const e = intrareDupaId(ctx.intrare); return e && familie(e.reg) === familie(o.prefix) && e.nr === o.nr; })();
  o.intrare = legat ? ctx.intrare : legaVerificare(o);
  if (!o.intrare) toast(`Nu am găsit ${o.prefix} ${o.nr} în registru; verificarea rămâne nelegată.`, 'err');
  const e = intrareDupaId(o.intrare); if (e) { o.den = e.denumire; o.ben = e.benef; }
  inchideModal('ok'); verCtx = null;
  if (ex && semnReg(Object.assign({}, ex, o)) === semnReg(ex)) { if (ctx.dinFisa && intrareDupaId(ctx.dinFisa)) { ui.drawer = null; deschideIntrare(ctx.dinFisa); } return; }   // nimic schimbat
  modifica(S => { if (ex) Object.assign(S.registre.verificari.find(x => x.id === ex.id), o); else S.registre.verificari.push(Object.assign({ id: uid('v'), den: '', ben: '' }, o)); });
  toast(ex ? 'Verificare salvată' : 'Verificare adăugată');
  if (ctx.dinFisa && intrareDupaId(ctx.dinFisa)) { ui.drawer = null; deschideIntrare(ctx.dinFisa); }
}
async function verSterge() {
  if (!verCtx || !verCtx.id) return;
  if (protejat(elementSterg('v', verCtx.id))) {           // verificare a lui Dorin: cerere de ștergere, apoi revin la verificare
    const id = verCtx.id, v = elementSterg('v', id); if (!v) return;
    await cereStergereReg('v', v);
    if (elementSterg('v', id)) deschideVerif(id);
    return;
  }
  const ctx = verCtx; inchideModal('ok'); verCtx = null;
  modifica(S => { S.registre.verificari = S.registre.verificari.filter(v => v.id !== ctx.id); });
  toast('Verificare ștearsă', '', ['Anulează', anuleaza]);
  if (ctx.dinFisa && intrareDupaId(ctx.dinFisa)) { ui.drawer = null; deschideIntrare(ctx.dinFisa); }
}

/* pagina de raport a proiectului, deschisă din Proiecte, Sarcini (cu sarcina evidențiată) sau Registre */
function deschideFisa(pid, tid) {
  if (ui.drawer) { if (ui.drawer.dirty) return inchideDrawer(); inchideDrawer(true); }
  if (ui.view !== 'fisaP' && ui.view !== 'fisaT') ui.fisaDin = { v: ui.view, scroll: $('#main').scrollTop };
  ui.fisaP = ui.raportP = pid; ui.fisaT = tid; ui.view = 'fisaP'; render();
  const r = tid && $(`.dark-r tr[data-t="${tid}"]`);
  if (r) r.scrollIntoView({ block: 'center' }); else $('#fisa').scrollTop = 0;
}

/* ---------- FIȘA UNEI SARCINI (doar sarcina: stare, stadiu, responsabil, termene, progres) ---------- */
function deschideFisaT(tid) {
  if (!S.sarcini.some(t => t.id === tid)) return;
  if (ui.drawer) { if (ui.drawer.dirty) return inchideDrawer(); inchideDrawer(true); }
  if (ui.view !== 'fisaP' && ui.view !== 'fisaT') ui.fisaDin = { v: ui.view, scroll: $('#main').scrollTop };
  if (ui.view === 'sarcini') ui.fisaLista = $$('#main tbody tr[data-act="openT"]').map(r => r.dataset.id);
  if (!(ui.fisaLista || []).includes(tid)) ui.fisaLista = [tid];
  ui.fisaT = tid; ui.view = 'fisaT'; render(); $('#fisa').scrollTop = 0;
}
const progresSarcina = t => ({ p: progresT(t), din: progresDin(t) });
const CUL_STARE = { 'Neînceput': 'gy', 'În lucru': 'or', 'În așteptare': 'am', 'Finalizat': 'gr' };
VIEWS.fisaT = () => {
  const t = S.sarcini.find(x => x.id === ui.fisaT);
  if (!t) { const d = ui.fisaDin || { v: 'sarcini' }; ui.view = d.v; ui.fisaDin = null; return (VIEWS[ui.view] || VIEWS.sarcini)(); }
  const p = proiectDupaId(t.proiect), f = flux(t), a = azi(), fin = t.stare === 'Finalizat';
  const l = ui.fisaLista || [t.id], i = l.indexOf(t.id);
  const z = zileRamase(t), sem = semnal(t), pr = progresSarcina(t), cs = CUL_STARE[t.stare] || 'gy';
  const inapoi = ({ proiecte: 'Proiecte', sarcini: 'Sarcini', registre: 'Registru proiecte', panou: 'Panou' })[(ui.fisaDin || {}).v] || 'Sarcini';
  // timpul scurs între început și termen
  let timp = '';
  if (t.inceput && t.termen && t.termen >= t.inceput) {
    const tot = Math.max(1, dif(t.inceput, t.termen)), pana = fin && t.fin ? t.fin : a, sc = dif(t.inceput, pana);
    const proc = Math.max(0, Math.min(100, Math.round(sc / tot * 100)));
    const txt = sc < 0 ? `începe ${sc === -1 ? 'mâine' : 'în ' + -sc + ' zile'}` : fin ? `finalizată în ${sc} din ${tot} ${tot === 1 ? 'zi' : 'zile'}` : sc > tot ? `termen depășit cu ${sc - tot} ${sc - tot === 1 ? 'zi' : 'zile'}` : `${sc} din ${tot} ${tot === 1 ? 'zi' : 'zile'}`;
    timp = `<div class="tf-row tf-timp"><span>Timp scurs</span><div class="tf-bar sub ${!fin && sc > tot ? 'rd' : ''}"><i style="width:${proc}%"></i></div><b class="${!fin && sc > tot ? 'rd' : ''}">${txt}</b></div>`;
  }
  // stadiile (avize / specialități)
  const pas = f ? (() => { const k = f.stadii.indexOf(t[f.k] || ''); return `<div class="tf-sec"><h2>Stadiu ${f === FLUX.aviz ? 'aviz' : 'specialitate'}</h2><div class="tf-steps">${f.stadii.map((v, j) =>
    `<div class="tf-step ${j < k ? 'gata' : j === k ? 'cur' : ''}"><i class="${j === k ? f.cl[v] : ''}">${j < k ? '✓' : j + 1}</i><span>${esc(stadiuTxt(v))}${f.procent ? `<small>${f.procent[v]}%</small>` : ''}</span></div>`).join('')}</div></div>`; })() : '';
  const cel = (k, v, cls) => `<div class="${cls || ''}"><span>${k}</span><b>${v || '<em>—</em>'}</b></div>`;
  return `
  <div class="rtools noprint">
    ${l.length > 1 ? `<button class="btn sm" data-act="fisaNavT" data-n="-1" ${i > 0 ? '' : 'disabled'} title="Sarcina anterioară din listă">◄</button><span class="mut">${i + 1} / ${l.length}</span>
    <button class="btn sm" data-act="fisaNavT" data-n="1" ${i < l.length - 1 ? '' : 'disabled'} title="Sarcina următoare din listă">►</button>` : ''}
    <span class="sp"></span>
    ${ONLINE && MOD === 'editor' ? `<button class="btn" data-act="msgNou" data-t="${t.id}" title="${t.resp ? 'Mesaj către ' + esc(t.resp) + '; îl primește ca notificare în aplicație' : 'Mesaj despre această sarcină'}">${ICON.mesaj}Mesaj</button>` : ''}
    ${t.termen && !fin ? `<a class="btn" href="${esc(linkGCal(t))}" target="_blank" rel="noopener noreferrer" title="Adaugă termenul în Google Calendar (se deschide o filă nouă, tu confirmi)">${ICON.cal}Google Calendar</a>` : ''}
    <button class="btn" data-act="toggleFin" data-id="${t.id}">${fin ? '↺ Redeschide' : '✓ Marchează finalizată'}</button>
    <button class="btn pri" data-act="openT" data-id="${t.id}">Editează sarcina</button>
    <button class="x" data-act="fisaInapoi" title="Închide și revino la ${inapoi} (Esc)" aria-label="Închide">×</button></div>
  ${p && typeof antemRezumatHTML === 'function' && eSarcinaAntem(t) ? antemRezumatHTML(p.id) : ''}
  <div class="tf tf-${cs}">
    <div class="tf-h"><i class="ch-i" aria-hidden="true">${ICON.sarcini}</i><div class="tf-tit">
        <div class="tf-kick">${f === FLUX.aviz ? 'Aviz' : f === FLUX.spec ? 'Specialitate' : 'Sarcină'}${t.cat ? ' · ' + esc(t.cat) : ''}</div>
        <h1>${esc(t.nume) || '<em>fără nume</em>'}</h1>
        <div class="tf-pr">${p ? `${p.cod ? `<span class="cod">${esc(p.cod)}</span>` : ''}${esc(p.nume)}` : '<span class="mut2">— fără proiect —</span>'}</div></div>
      <div class="tf-st"><div class="tf-stl"><span class="tf-lbl">Stadiu sarcină:</span><span class="tf-stare tf-${cs}">${esc(t.stare)}</span></div>
        ${f ? `<div class="tf-stl"><span class="tf-lbl">Stadiu ${f === FLUX.aviz ? 'aviz' : 'specialitate'}:</span><span class="chip tf-flux ${f.cl[t[f.k] || '']}">${esc(stadiuTxt(t[f.k]))}</span></div>` : ''}
        ${sem && sem !== 'Finalizat' ? `<span class="tf-sem ${sem === 'Întârziat' ? 'rd' : 'am'}">${sem === 'Întârziat' ? `întârziată ${-z} ${-z === 1 ? 'zi' : 'zile'}` : sem === 'Azi' ? 'termen azi' : `termen în ${z} ${z === 1 ? 'zi' : 'zile'}`}</span>` : ''}</div></div>
    <div class="tf-prog">
      <div class="tf-row"><span>Progres</span><div class="tf-bar"><i style="width:${pr.p}%"></i></div><b class="tf-pct">${pr.p}%</b></div>
      <div class="tf-din">${pr.din}</div>
      ${timp}
    </div>
    ${pas}
    <div class="tf-grid">
      ${cel('Responsabil', esc(t.resp))}
      ${cel('Prioritate', prio(t.prio))}
      ${cel('Început', t.inceput ? fmtSc(t.inceput) : '')}
      ${cel('Termen', t.termen ? fmtSc(t.termen) : '', !fin && z != null && z < 0 ? 'rd' : '')}
      ${cel(fin ? 'Finalizată' : z != null && z < 0 ? 'Întârziere' : 'Zile rămase', fin ? (t.fin ? fmtSc(t.fin) : '') : z == null ? '' : z < 0 ? `${-z} ${-z === 1 ? 'zi' : 'zile'}` : z === 0 ? 'termen azi' : `${z} ${z === 1 ? 'zi' : 'zile'}`, !fin && z != null && z < 0 ? 'rd' : '')}
      ${cel('Ore estimate', t.ore !== '' && t.ore != null ? esc(t.ore) : '')}
    </div>
    ${t.actVal || t.actNr || t.actEmis ? (() => { const s = stareAct(t); return `<div class="tf-grid tf-act">
      ${cel(ACT_TIP[tipAct(t)], t.actNr ? 'nr. ' + esc(t.actNr) : '')}
      ${cel('Emis la', t.actEmis ? fmtSc(t.actEmis) : '')}
      ${cel('Valabil până la', t.actVal ? fmtSc(t.actVal) : '', s && s.cls === 'rd' ? 'rd' : '')}
      ${cel('Valabilitate', t.actGata ? 'nu se mai urmărește' : s ? s.txt : '', s && s.cls === 'rd' ? 'rd' : '')}
    </div>`; })() : ''}
    ${(() => { const rd = (x, ok) => `<div class="prow" data-act="fisaT" data-id="${x.id}"><i class="dep-i ${ok ? 'ok' : ''}">${ok ? '✓' : ''}</i><div class="pn"><span class="tn">${esc(x.nume)}</span></div><span class="zl">${esc(stareInainte(x))}${x.termen && !ok ? ` · ${fmtSc(x.termen)}` : ''}</span></div>`;
      const L = areDupa(t) ? inainteaLui(t) : [], U = S.sarcini.filter(x => areDupa(x) && inainteaLui(x).some(y => y.id === t.id)), q = asteapta(t) && estimare(t);
      return (areDupa(t) ? `<div class="tf-sec dep-f"><h2>Începe după <small>${L.length ? gataDin(t) : 'nicio sarcină în grup deocamdată'}${t.pornit ? ` · timpul curge din ${fmtSc(t.pornit)}` : q ? ` · estimat ${fmtSc(q[0])}${q[1] !== q[0] ? ' → ' + fmtSc(q[1]) : ''}` : ''}${aZile(t.dupaZile) ? ` · termen la ${nZile(+t.dupaZile)}` : ''}</small></h2>${L.map(x => rd(x, gataPentru(x, t))).join('')}</div>` : '')
        + (U.length ? `<div class="tf-sec dep-f"><h2>Urmează după ea</h2>${U.map(x => rd(x, !deschisa(x))).join('')}</div>` : ''); })()}
    ${t.obs ? `<div class="tf-obs"><span>Observații</span>${esc(t.obs)}</div>` : ''}
  </div>`;
};

/* ---------- RAPORT ---------- */
function raportHTML() {
  const k = kpi(), a = azi();
  const rs = s => `<span class="rs rs-${{ 'În lucru': 'gr', 'În întârziere': 'am', 'Depășit': 'rd', 'Finalizat': 'gy', 'Suspendat': 'gy' }[s]}">${s}</span>`;
  const rst0 = s => `<span class="rs rs-${{ 'Neînceput': 'gy', 'În lucru': 'or', 'În așteptare': 'am', 'Finalizat': 'gr' }[s]}">${s}</span>`;
  const rst = (s, t) => { const f = t && flux(t); return f ? `<span class="rs rs-${f.rs[t[f.k] || '']}">${f.et}: ${stadiuTxt(t[f.k])}</span>` : rst0(s); };
  const desch = dupaTermen();
  const cuS = S.setari.raportSarcini !== false, cuF = S.setari.raportFinalizate !== false;
  return `<div class="paper" id="raport">
    <div class="rh"><div><h1>Raport status proiecte și sarcini</h1><div class="s">${esc([S.setari.firma, S.setari.autor].filter(Boolean).join(' · '))}</div></div>
      <div class="gen">Generat: <b>${fmtL(a)}</b></div></div>
    <div class="rk"><div><span>Proiecte active</span><b>${k.pa}</b></div><div><span>Sarcini deschise</span><b>${k.desch}</b></div>
      <div><span>Întârziate</span><b class="${k.intarz ? 'rd' : ''}">${k.intarz}</b></div><div><span>Scadente în 7 zile</span><b>${k.s7}</b></div><div><span>Sarcini finalizate</span><b>${pct(k.proc)}</b></div></div>
    <h2>Proiecte</h2>
    <table class="r ${cuS ? 'rp-t' : ''}"><thead><tr><th>Proiect</th><th>Localitate</th><th>Fază</th><th class="c">Deschise</th><th class="c">Finalizate</th><th>Progres</th><th class="c">Urm. termen</th><th class="c">Termen final</th><th class="c">Situație</th><th>Observații</th></tr></thead>
    ${S.proiecte.map(p => { const c = calcP(p); return `<tbody class="pg"><tr class="pr-row"><td class="b">${esc(p.nume)}${p.benef ? `<div class="rbn">Beneficiar: ${esc(p.benef)}</div>` : ''}</td><td class="m">${esc(p.loc)}</td><td>${esc(p.faza)}</td><td class="c">${c.desch}</td><td class="c">${c.fin}</td>
      <td>${c.prog == null ? '' : `<div class="rp"><i style="width:${Math.max(3, Math.round(c.prog * 50))}px"></i>${pct(c.prog)}</div>`}</td>
      <td class="c">${c.urm ? fmtSc(c.urm) : '—'}</td><td class="c">${p.termen ? fmtSc(p.termen) : '—'}</td><td class="c">${rs(c.sit)}</td><td class="o">${esc(p.obs)}</td></tr>
      ${cuS ? `<tr class="pr-sub"><td colspan="10">${sarciniRaport(p, cuF, rst)}</td></tr>` : ''}</tbody>`; }).join('') || '<tbody><tr><td colspan="10">Niciun proiect.</td></tr></tbody>'}
    </table>
    <h2>Sarcini deschise — după termen (cele fără termen la final)</h2>
    <table class="r"><thead><tr><th>Sarcină</th><th class="c">Termen</th><th>Proiect</th><th class="c">Stare</th><th class="c">Zile</th><th>Categorie</th><th>Prioritate</th><th>Observații</th></tr></thead><tbody>
    ${desch.map(t => { const z = zileRamase(t); return `<tr><td class="b">${esc(t.nume)}</td><td class="c">${t.termen ? fmtSc(t.termen) : '<span class="m">fără termen</span>'}</td><td>${esc(numeProiect(t.proiect))}</td><td class="c">${rst(t.stare, t)}</td>
      <td class="c ${z != null && z < 0 ? 'rz-rd' : z != null && z <= 7 ? 'rz-am' : ''}">${z == null ? '' : z}</td><td class="m">${esc(t.cat)}</td><td>${esc(t.prio)}</td><td class="o">${esc(t.obs)}</td></tr>`; }).join('') || '<tr><td colspan="8">Nicio sarcină deschisă — totul e la zi.</td></tr>'}
    </tbody></table></div>`;
}
/* documentele și linkurile proiectului (p.docs: câte unul pe rând, „nume | adresă” sau doar adresa) */
function documenteProiect(p) {
  return String(p.docs || '').split('\n').map(r => r.trim()).filter(Boolean).map(r => {
    const i = r.lastIndexOf(' | '), nume = i > 0 ? r.slice(0, i).trim() : '', adr = (i > 0 ? r.slice(i + 3) : r).trim().replace(/^"(.*)"$/, '$1');   // „Copiere ca o cale” din Windows pune ghilimele
    const web = /^https?:\/\//i.test(adr);
    let et = nume;
    if (!et) { try { et = web ? new URL(adr).hostname.replace(/^www\./, '') + (/drive\.google|docs\.google/.test(adr) ? ' (Google)' : '') : adr.split(/[\\/]/).filter(Boolean).pop() || adr; } catch (e) { et = adr; } }
    return { nume: et, adr, web, cale: /^([a-z]:[\\/]|\\\\[^\\])/i.test(adr) };
  });
}
/* Folderele de pe NAS se deschid prin programul „Foldere HH” (explorer/Instaleaza-foldere-HH.cmd), instalat o dată pe fiecare calculator.
   El ignoră litera din cale și caută folderul pe unitățile de rețea ale calculatorului. Browserul nu ne spune dacă e instalat, așa că ținem minte aici. */
const LS_FOLDERE = 'projecthq.foldere';
const PE_WINDOWS = /Windows NT/.test(navigator.userAgent);
const foldereInstalat = () => { try { return localStorage.getItem(LS_FOLDERE) === '1'; } catch (_) { return false; } };
function pornesteFolder(cale) {
  let f = $('#folderFrame');   // într-un iframe: schimbarea adresei paginii ar porni avertizarea „ai modificări nesalvate”
  if (!f) { f = document.createElement('iframe'); f.id = 'folderFrame'; f.hidden = true; document.body.appendChild(f); }
  f.src = 'hh-folder:' + encodeURIComponent(cale);
}
async function deschideFolder(cale, intreabaIar) {
  if (foldereInstalat() && !intreabaIar) { pornesteFolder(cale); toast('Deschid folderul în Explorer…', '', ['Nu s-a deschis?', () => deschideFolder(cale, true)]); return; }
  const r = await intreaba('Deschide folderele direct în Explorer', `<p>E nevoie de un program mic, instalat <b>o singură dată pe fiecare calculator</b>:</p>
    <ol class="fold-pasi"><li><a href="explorer/Instaleaza-foldere-HH.cmd" download>Descarcă „Instaleaza-foldere-HH.cmd”</a> și pornește-l. Dacă Windows avertizează, alege „Mai multe informații”, apoi „Executare oricum”.</li>
    <li>Apasă aici pe <b>L-am instalat, deschide</b>. Când întreabă browserul, bifează să permită mereu.</li></ol>
    <p class="note">Litera unității poate fi alta pe fiecare calculator: programul caută folderul pe unitățile de rețea de aici. Dacă apare un mesaj că nu îl găsește, verifică dacă NAS-ul e conectat.</p>`,
    [['copiaza', 'Copiază calea'], ['inchide', 'Închide'], ['deschide', 'L-am instalat, deschide', 'pri']]);
  if (r === 'copiaza') ACT.copiazaCale({ dataset: { v: cale } });
  if (r === 'deschide') { try { localStorage.setItem(LS_FOLDERE, '1'); } catch (_) {} deschideFolder(cale); }
}
function documenteHTML(p) {
  const L = documenteProiect(p); if (!L.length) return '';
  return `<div class="doc-rez noprint"><span class="an-t">Documente</span>${L.map(d => d.web
    ? `<a class="btn sm" href="${esc(d.adr)}" target="_blank" rel="noopener noreferrer" title="${esc(d.adr)}">${esc(d.nume)} ↗</a>`
    : d.cale && PE_WINDOWS ? `<span class="doc-fold"><button class="btn sm" data-act="deschideFolder" data-v="${esc(d.adr)}" title="${esc(d.adr)} — clic: deschide în Explorer">${esc(d.nume)} ↗</button><button class="btn sm" data-act="copiazaCale" data-v="${esc(d.adr)}" title="Copiază calea" aria-label="Copiază calea: ${esc(d.nume)}">⧉</button></span>`
    : `<button class="btn sm" data-act="copiazaCale" data-v="${esc(d.adr)}" title="${esc(d.adr)} — clic: copiază calea, apoi lipește-o în Explorer">${esc(d.nume)} ⧉</button>`).join('')}</div>`;
}
VIEWS.fisaP = () => {
  const p = proiectDupaId(ui.fisaP);
  if (!p) { ui.view = 'proiecte'; return VIEWS.proiecte(); }
  const i = S.proiecte.indexOf(p), n = S.proiecte.length;
  return `
  <div class="rtools noprint">
    <button class="btn sm" data-act="fisaNav" data-n="-1" ${i > 0 ? '' : 'disabled'} title="Proiectul anterior">◄</button>
    <span class="mut">${i + 1} / ${n}</span>
    <button class="btn sm" data-act="fisaNav" data-n="1" ${i < n - 1 ? '' : 'disabled'} title="Proiectul următor">►</button>
    <span class="sp"></span>
    ${RO ? '' : deFinalizat(p) ? `<button class="btn" data-act="finalizeazaP" data-id="${p.id}" title="Trece proiectul pe „Finalizat” și finalizează toate sarcinile lui">${ICON.gata}${p.faza === 'Finalizat' ? 'Finalizează sarcinile rămase' : 'Finalizează proiectul'}</button>`
      : `<button class="btn" data-act="redeschideP" data-id="${p.id}" title="Scoate proiectul din „Finalizat”${p.fazaAnt ? ` și îl readuce în faza „${esc(p.fazaAnt)}”` : ''}; sarcinile rămân finalizate">Redeschide proiectul</button>`}
    <button class="btn" data-act="openP" data-id="${p.id}">Editează proiectul</button>
    ${butonAntem(p.id)}
    ${RO ? '' : `<button class="btn" data-act="piese" data-id="${p.id}" title="Foaia de capăt și borderourile, în Word, din datele proiectului">Piese scrise</button>`}
    ${ONLINE && MOD === 'editor' ? `<button class="btn" data-act="msgNou" data-p="${p.id}" title="Mesaj către responsabilii proiectului; îl primesc ca notificare în aplicație">${ICON.mesaj}Mesaj</button>` : ''}
    <button class="btn wa" data-act="waP" data-id="${p.id}">${ICON.wa}WhatsApp</button>
    <button class="btn pri" data-act="raportP" data-id="${p.id}" title="Varianta albă, pentru tipărire">${ICON.raport}Raport PDF</button>
    <button class="x" data-act="fisaInapoi" title="Închide și revino la ${({ proiecte: 'Proiecte', sarcini: 'Sarcini', registre: 'Registru proiecte', panou: 'Panou' })[(ui.fisaDin || {}).v] || 'Proiecte'} (Esc)" aria-label="Închide">×</button></div>
  ${typeof antemRezumatHTML === 'function' ? antemRezumatHTML(p.id) : ''}
  ${documenteHTML(p)}
  <div class="dark-r">${raportProiectHTML(p, true)}</div>`;
};
VIEWS.raport = () => {
  const p = ui.raportP ? proiectDupaId(ui.raportP) : null;
  if (ui.raportP && !p) ui.raportP = '';
  return `
  <div class="rtools noprint"><div><h1 style="font-size:22px">Raport PDF</h1><div class="sub mut">Previzualizare A4 orizontal. „Salvează PDF” deschide fereastra de tipărire: alege <b>Salvare ca PDF</b>.</div></div>
    <span class="sp"></span>
    <select class="in" id="rsel" data-chg="raportP" style="width:auto;max-width:320px"><option value="">Raport general — toate proiectele</option>
      ${S.proiecte.map(x => `<option value="${x.id}" ${p && x.id === p.id ? 'selected' : ''}>Proiect: ${esc(x.nume)}${x.cod ? ' · ' + esc(x.cod) : ''}</option>`).join('')}</select>
    ${p ? `<button class="btn wa" data-act="waP" data-id="${p.id}">${ICON.wa}Trimite pe WhatsApp</button>` : `
    <label class="tgl"><input type="checkbox" data-chg="setareBool" data-k="raportSarcini" ${S.setari.raportSarcini !== false ? 'checked' : ''}>Sarcinile la fiecare proiect</label>
    <label class="tgl" ${S.setari.raportSarcini === false ? 'style="opacity:.45"' : ''}><input type="checkbox" data-chg="setareBool" data-k="raportFinalizate" ${S.setari.raportFinalizate !== false ? 'checked' : ''} ${S.setari.raportSarcini === false ? 'disabled' : ''}>inclusiv finalizate</label>`}
    <button class="btn pri" data-act="print">Salvează PDF</button></div>
  ${p ? raportProiectHTML(p) : raportHTML()}`;
};
/* sarcinile unui proiect, sub rândul lui din raportul general: deschise după termen, apoi finalizate */
function sarciniRaport(p, cuF, rst) {
  const a = azi(), toate = sarciniProiect(p.id);
  const desch = dupaTermen().filter(t => t.proiect === p.id), fin = cuF ? toate.filter(t => t.stare === 'Finalizat') : [];
  if (!desch.length && !fin.length) return `<div class="rt-gol">${toate.length ? 'Toate sarcinile sunt finalizate.' : 'Nicio sarcină.'}</div>`;
  return `<table class="rt">${[...desch, ...fin].map(t => {
    const f = t.stare === 'Finalizat', z = f || !t.termen ? null : dif(a, t.termen);
    const cz = z == null ? '' : z < 0 ? 'rz-rd' : z <= 7 ? 'rz-am' : '';
    const data = f ? (t.fin ? 'finalizată ' + fmtSc(t.fin) : '') : t.termen ? 'termen ' + fmtSc(t.termen) : 'fără termen';
    return `<tr class="${f ? 'f' : ''}"><td class="rt-n">${f ? '✓' : '○'} ${esc(t.nume)}</td><td class="rt-s">${rst(t.stare, t)}</td><td class="rt-d">${data}</td><td class="rt-z ${cz}">${z == null ? '' : zileText(z)}</td><td class="rt-c">${esc(t.cat)}</td></tr>`;
  }).join('')}</table>`;
}
function raportProiectHTML(p, intern) {
  const c = calcP(p), a = azi(), ts = sarciniProiect(p.id);
  const desch = dupaTermen().filter(t => t.proiect === p.id && !inFlux(t)), fin = ts.filter(t => t.stare === 'Finalizat' && !inFlux(t));
  const av = dupaTermenStabil(ts.filter(eAviz)), sp = ts.filter(eSpec);
  const rs = s => `<span class="rs rs-${{ 'În lucru': 'gr', 'În întârziere': 'am', 'Depășit': 'rd', 'Finalizat': 'gy', 'Suspendat': 'gy' }[s]}">${s}</span>`;
  const rst = s => `<span class="rs rs-${{ 'Neînceput': 'gy', 'În lucru': 'or', 'În așteptare': 'am', 'Finalizat': 'gr' }[s]}">${s}</span>`;
  const termenFinal = p.termen ? fmtSc(p.termen) + (c.zr < 0 ? ` <small class="rz-rd">depășit cu ${-c.zr} ${-c.zr === 1 ? 'zi' : 'zile'}</small>` : ` <small>${c.zr === 0 ? 'azi' : 'în ' + c.zr + (c.zr === 1 ? ' zi' : ' zile')}</small>`) : '—';
  const info = [['Cod', p.cod], ['Localitate', p.loc], ['Beneficiar', p.benef], intern ? ['Telefon', p.tel] : null, ['Prioritate', p.prio], ['Început', p.inceput ? fmtSc(p.inceput) : '']].filter(x => x && x[1]);
  const cuResp = desch.some(t => t.resp);
  return `<div class="paper" id="raport">
    <div class="rh"><i class="ch-i" aria-hidden="true">${ICON.proiecte}</i><div><div class="rkick">Raport proiect</div><h1>${esc(p.nume)}</h1>
      <div class="s">${info.map(([k, v]) => `${k}: <b>${esc(v)}</b>`).join(' &nbsp;·&nbsp; ')}</div></div>
      <div class="gen">Generat: <b>${fmtL(a)}</b><div>${esc([S.setari.firma, S.setari.autor].filter(Boolean).join(' · '))}</div></div></div>
    <div class="rk txt"><div><span>Fază</span><b>${esc(p.faza) || '—'}</b></div><div><span>Situație</span><b>${rs(c.sit)}</b></div>
      <div><span>Progres</span><b>${c.prog == null ? 'fără sarcini' : `${pct(c.prog)}${c.fin + c.desch ? ` <small>· ${c.fin} din ${c.fin + c.desch} sarcini finalizate</small>` : ''}`}</b></div>
      <div><span>Termen final</span><b>${termenFinal}</b></div><div><span>Următorul termen</span><b>${c.urm ? fmtSc(c.urm) : '—'}</b></div></div>
    ${p.obs ? `<div class="robs"><span>Observații</span>${esc(p.obs)}</div>` : ''}
    ${intern ? predariHTML(p) : ''}
    ${av.length ? `<h2>Avize și autorizații (${av.filter(obtinut).length} din ${av.length} obținute)</h2>
    <table class="r"><thead><tr><th>Aviz</th><th class="c">Stadiu</th><th class="c">Termen</th><th class="c">Zile</th><th>Observații</th></tr></thead><tbody>
    ${av.map(t => { const z = gata(t) ? null : zileRamase(t); return `<tr data-t="${t.id}"><td class="b">${gata(t) ? '✓' : '○'} ${esc(t.nume)}</td><td class="c"><span class="rs rs-${FLUX.aviz.rs[t.aviz || '']}">${stadiuTxt(t.aviz)}</span></td>
      <td class="c">${t.termen ? fmtSc(t.termen) : '—'}</td><td class="c ${z != null && z < 0 ? 'rz-rd' : z != null && z <= 7 ? 'rz-am' : ''}">${z == null ? '' : z}</td><td class="o">${esc(t.obs)}</td></tr>`; }).join('')}
    </tbody></table>` : ''}
    ${sp.length ? `<h2>Specialități (${sp.filter(gata).length} din ${sp.length} finalizate · progres ${procentSpecii(sp)}%)</h2>
    <table class="r"><thead><tr><th>Specialitate</th><th>Responsabil</th><th class="c">Stadiu</th><th>Progres</th><th class="c">Termen</th><th class="c">Zile</th><th>Observații</th></tr></thead><tbody>
    ${sp.map(t => { const pr = procentSpec(t), z = gata(t) ? null : zileRamase(t); return `<tr data-t="${t.id}"><td class="b">${gata(t) ? '✓' : '○'} ${esc(t.nume)}</td><td>${esc(t.resp)}</td>
      <td class="c"><span class="rs rs-${FLUX.spec.rs[t.spec || '']}">${stadiuTxt(t.spec)}</span></td>
      <td><div class="rp"><i style="width:${Math.max(3, Math.round(pr * 0.5))}px"></i>${pr}%</div></td>
      <td class="c">${t.termen ? fmtSc(t.termen) : '—'}</td><td class="c ${z != null && z < 0 ? 'rz-rd' : z != null && z <= 7 ? 'rz-am' : ''}">${z == null ? '' : z}</td><td class="o">${esc(t.obs)}</td></tr>`; }).join('')}
    </tbody></table>` : ''}
    <h2>Sarcini deschise (${desch.length})</h2>
    ${desch.length ? `<table class="r"><thead><tr><th>Sarcină</th><th>Categorie</th>${cuResp ? '<th>Responsabil</th>' : ''}<th class="c">Stare</th><th class="c">Început</th><th class="c">Termen</th><th class="c">Zile</th><th>Prioritate</th><th class="c">Ore est.</th><th>Observații</th></tr></thead><tbody>
    ${desch.map(t => { const z = zileRamase(t); return `<tr data-t="${t.id}"><td class="b">${esc(t.nume)}</td><td class="m">${esc(t.cat)}</td>${cuResp ? `<td>${esc(t.resp)}</td>` : ''}<td class="c">${rst(t.stare)}</td>
      <td class="c">${t.inceput ? fmtSc(t.inceput) : '—'}</td><td class="c">${t.termen ? fmtSc(t.termen) : '<span class="m">fără termen</span>'}</td>
      <td class="c ${z != null && z < 0 ? 'rz-rd' : z != null && z <= 7 ? 'rz-am' : ''}">${z == null ? '' : z}</td><td>${esc(t.prio)}</td><td class="c">${esc(t.ore)}</td><td class="o">${esc(t.obs)}</td></tr>`; }).join('')}
    </tbody></table>` : '<p class="rgol">Nicio sarcină deschisă.</p>'}
    ${fin.length ? `<h2>Sarcini finalizate (${fin.length})</h2>
    <table class="r"><thead><tr><th>Sarcină</th><th>Categorie</th><th class="c">Finalizată</th><th>Observații</th></tr></thead><tbody>
    ${fin.map(t => `<tr data-t="${t.id}"><td class="b">✓ ${esc(t.nume)}</td><td class="m">${esc(t.cat)}</td><td class="c">${t.fin ? fmtSc(t.fin) : '—'}</td><td class="o">${esc(t.obs)}</td></tr>`).join('')}
    </tbody></table>` : ''}
  </div>`;
}

/* ---------- LISTE ȘI SETĂRI ---------- */
function editorLista(cheie, titlu, folosire) {
  const l = S.liste[cheie];
  return `<section class="card"><h2>${titlu}</h2>${barLista(cheie)}
    <div class="lst" data-l="${cheie}">${l.map((x, i) => { const sp = cheie === 'faze' && FAZE_SPECIALE.includes(x); const n = folosire(x); return `<div class="lr ${selectata(cheie, i) ? 'sel' : ''}" data-i="${i}">
      ${capRand(cheie, i)}
      <input class="in" value="${esc(x)}" title="${esc(x)}" data-chg="redenumeste" data-l="${cheie}" data-i="${i}" ${sp ? 'disabled title="Folosit de calculul situației — nu se redenumește"' : ''}>
      ${cheie === 'responsabili' ? `<select class="rsel omg ${eBirou(x) ? 'bir' : ''}" data-chg="omGrup" data-n="${esc(x)}" title="Lucrează în birou sau e din afară"><option value="birou" ${eBirou(x) ? 'selected' : ''}>Birou</option><option value="extern" ${eBirou(x) ? '' : 'selected'}>Din afară</option></select>` : ''}
      <span class="cnt" title="folosit de ${n}">${n || ''}</span>
      <button class="ib del" data-act="listaSterge" data-l="${cheie}" data-i="${i}" ${sp ? 'disabled' : ''} title="Șterge">✕</button></div>`; }).join('')}</div>
    <div class="lr"><span class="lpad"></span><input class="in" placeholder="+ Adaugă și apasă Enter" data-add="${cheie}"></div>
    ${(() => { const n = valoriOrfane(cheie).length; return `<div class="acts"><button class="btn sm ${n ? 'pri' : ''}" data-act="actualizeaza" data-l="${cheie}">⟳ Actualizează ${cheie === 'faze' ? 'proiectele' : 'sarcinile'}${n ? ` · ${n} ${n === 1 ? 'valoare' : 'valori'} de potrivit` : ''}</button></div>`; })()}
    ${cheie === 'responsabili' ? '<p class="note">Specialiștii cu care lucrezi; poți scrie și specialitatea lângă nume, ex. „ing. Ionescu (rezistență)”. Îi alegi în fișa sarcinii sau direct în coloana Responsabil din tabelul Sarcini. Cifra arată câte sarcini are fiecare; redenumirea de aici se aplică la toate sarcinile. „Birou” / „Din afară” îi separă în liste, pe Panou și în pagina „Ce așteptăm”.</p>' : cheie === 'faze' ? '<p class="note">„Finalizat” și „Suspendat” sunt folosite de calculul situației proiectului, deci rămân fixe. Un proiect pus pe „Finalizat” își finalizează și sarcinile deschise; când se finalizează ultima sarcină a unui proiect, el trece singur pe „Finalizat” (cu progres 100%), iar dacă primește din nou o sarcină deschisă, revine la faza de dinainte. Când redenumești o fază aici, se schimbă automat la toate proiectele. Butonul de mai sus potrivește proiectele care au rămas cu faze scoase din listă și mută proiectele dintr-o fază în alta.</p>' : '<p class="note">Cifra din dreapta arată câte sarcini folosesc categoria. Când redenumești o categorie aici, se schimbă automat la toate sarcinile și în șablon. Butonul de mai sus potrivește sarcinile rămase cu categorii scoase din listă și mută sarcinile dintr-o categorie în alta.</p>'}
  </section>`;
}
/* ---------- reordonare: bife (Shift = interval), bară de mutare, tragere cu mânerul ⠿ ---------- */
ui.lsel = {};
const selectie = l => (ui.lsel[l] || []).filter(i => i < (S.liste[l] || []).length);
const selectata = (l, i) => selectie(l).includes(i);
const capRand = (l, i) => `<input type="checkbox" class="lsel" data-l="${l}" data-i="${i}" ${selectata(l, i) ? 'checked' : ''} title="Selectează (Shift+click = interval)"><span class="hdl" title="Trage ca să muți${selectata(l, i) ? ' (se mută toate rândurile bifate)' : ''}">⠿</span>`;
function barLista(l) {
  const n = selectie(l).length, tot = (S.liste[l] || []).length;
  if (!n) return `<div class="lbar gol"><span>Trage de <b>⠿</b> ca să muți un rând. Ca să muți mai multe deodată, bifează-le (Shift+click pentru un interval).</span>${tot ? `<button class="lnk" data-act="lTot" data-l="${l}">Bifează tot</button>` : ''}</div>`;
  return `<div class="lbar"><b>${n} ${n === 1 ? 'rând bifat' : 'rânduri bifate'}</b>
    <button class="btn sm" data-act="lMuta" data-l="${l}" data-d="top" title="Mută la început">⇈ Sus de tot</button>
    <button class="btn sm" data-act="lMuta" data-l="${l}" data-d="up" title="Un rând mai sus">▲</button>
    <button class="btn sm" data-act="lMuta" data-l="${l}" data-d="down" title="Un rând mai jos">▼</button>
    <button class="btn sm" data-act="lMuta" data-l="${l}" data-d="bottom" title="Mută la final">⇊ Jos de tot</button>
    <span class="sp"></span><button class="btn sm danger" data-act="lSterge" data-l="${l}">✕ Șterge</button><button class="btn sm ghost" data-act="lDesel" data-l="${l}">Renunță</button></div>`;
}
let ultimaBifa = {};
function bifeaza(el, shift) {
  const l = el.dataset.l, i = +el.dataset.i, set = new Set(selectie(l));
  if (shift && ultimaBifa[l] != null) { const [a, b] = [Math.min(ultimaBifa[l], i), Math.max(ultimaBifa[l], i)]; for (let k = a; k <= b; k++) { if (el.checked) set.add(k); else set.delete(k); } }
  else if (el.checked) set.add(i); else set.delete(i);
  ultimaBifa[l] = i; ui.lsel[l] = [...set].sort((a, b) => a - b); render();
}
/* mută elementele de la indicii `sel` astfel încât să înceapă la poziția `k` din lista celorlalte */
function rearanjeaza(l, sel, k) {
  const a = S.liste[l], s = [...sel].sort((x, y) => x - y), rest = a.filter((_, i) => !s.includes(i));
  const nou = [...rest.slice(0, k), ...s.map(i => a[i]), ...rest.slice(k)];
  if (nou.every((x, i) => x === a[i])) return false;
  modifica(S => { S.liste[l] = nou; });
  return true;
}
function lMuta(el) {
  const l = el.dataset.l, d = el.dataset.d, sel = selectie(l), a = S.liste[l]; if (!sel.length) return;
  let pozitii;
  if (d === 'top' || d === 'bottom') {
    const k = d === 'top' ? 0 : a.length - sel.length;
    if (!rearanjeaza(l, sel, k)) return;
    pozitii = sel.map((_, j) => k + j);
  } else {
    const ord = a.map((_, i) => i), bif = new Set(sel);
    if (d === 'up') { for (let p = 1; p < ord.length; p++) if (bif.has(ord[p]) && !bif.has(ord[p - 1])) [ord[p - 1], ord[p]] = [ord[p], ord[p - 1]]; }
    else { for (let p = ord.length - 2; p >= 0; p--) if (bif.has(ord[p]) && !bif.has(ord[p + 1])) [ord[p + 1], ord[p]] = [ord[p], ord[p + 1]]; }
    if (ord.every((x, i) => x === i)) return;
    modifica(S => { S.liste[l] = ord.map(i => a[i]); });
    pozitii = ord.map((x, i) => bif.has(x) ? i : -1).filter(i => i >= 0);
  }
  ui.lsel[l] = pozitii; render();
}
async function lSterge(el) {
  const l = el.dataset.l, sel = selectie(l), a = S.liste[l]; if (!sel.length) return;
  if (l !== 'sablon') {
    const fol = folosireValori(l), spec = sel.filter(i => l === 'faze' && FAZE_SPECIALE.includes(a[i])), folos = sel.filter(i => fol.get(a[i]));
    if (spec.length) return toast('„Finalizat” și „Suspendat” nu se pot șterge. Debifează-le.', 'err');
    if (folos.length) return mesaj('Unele valori sunt folosite', `<p>${folos.map(i => `„${esc(a[i])}” (${textFolosire(l, fol.get(a[i]))})`).join(', ')} ${folos.length === 1 ? 'e folosită' : 'sunt folosite'}. Șterge-le pe rând cu ✕, ca să alegi ce se întâmplă cu ${l === 'faze' ? 'proiectele' : 'sarcinile'} respective, sau debifează-le.</p>`);
  }
  const n = sel.length;
  modifica(S => { S.liste[l] = S.liste[l].filter((_, i) => !sel.includes(i)); });
  ui.lsel[l] = []; render();
  toast(`Am șters ${n} ${n === 1 ? 'rând' : 'rânduri'} din listă`, '', ['Anulează', anuleaza]);
}
/* tragere cu mouse-ul */
let trag = null;
document.addEventListener('pointerdown', e => {
  const h = e.target.closest('.hdl'); if (!h || e.button !== 0) return;
  const rand = h.closest('.lr'), box = rand.closest('.lst'), l = box.dataset.l, i = +rand.dataset.i;
  e.preventDefault();
  const sel = selectata(l, i) ? selectie(l) : [i];
  const randuri = [...box.querySelectorAll('.lr[data-i]')];
  randuri.forEach(r => { if (sel.includes(+r.dataset.i)) r.classList.add('drg'); });
  const ind = document.createElement('div'); ind.className = 'dropind'; box.appendChild(ind);
  const fant = document.createElement('div'); fant.className = 'dghost';
  const nume = x => typeof x === 'string' ? x : x.nume;
  fant.textContent = nume(S.liste[l][sel[0]]) + (sel.length > 1 ? `  + încă ${sel.length - 1}` : '');
  document.body.appendChild(fant);
  trag = { l, sel, box, randuri, ind, fant, k: null, eraSel: selectata(l, i) };
  document.body.classList.add('trage');
  try { h.setPointerCapture(e.pointerId); } catch (_) {}
  mutaTrag(e);
});
function mutaTrag(e) {
  if (!trag) return;
  trag.fant.style.left = (e.clientX + 14) + 'px'; trag.fant.style.top = (e.clientY + 10) + 'px';
  const rest = trag.randuri.filter(r => !trag.sel.includes(+r.dataset.i));
  let k = rest.findIndex(r => { const b = r.getBoundingClientRect(); return e.clientY < b.top + b.height / 2; });
  if (k < 0) k = rest.length;
  trag.k = k;
  const boxTop = trag.box.getBoundingClientRect().top;
  let y;
  if (k < rest.length) y = rest[k].getBoundingClientRect().top - boxTop - 3;
  else { const ult = trag.randuri[trag.randuri.length - 1].getBoundingClientRect(); y = ult.bottom - boxTop + 1; }
  trag.ind.style.top = y + 'px';
  const m = $('#main'), mb = m.getBoundingClientRect();
  if (e.clientY < mb.top + 50) m.scrollTop -= 14; else if (e.clientY > mb.bottom - 50) m.scrollTop += 14;
}
function opresteTrag(aplica) {
  if (!trag) return;
  const t = trag; trag = null;
  document.body.classList.remove('trage'); t.ind.remove(); t.fant.remove(); t.randuri.forEach(r => r.classList.remove('drg'));
  if (!aplica || t.k == null) return;
  if (rearanjeaza(t.l, t.sel, t.k)) { ui.lsel[t.l] = t.eraSel ? t.sel.map((_, j) => t.k + j) : []; render(); }
}
document.addEventListener('pointermove', e => { if (trag) { e.preventDefault(); mutaTrag(e); } });
document.addEventListener('pointerup', () => opresteTrag(true));
document.addEventListener('pointercancel', () => opresteTrag(false));

/* ---------- potrivirea fazelor / categoriilor / responsabililor folosiți cu listele ---------- */
const CUV = {
  faze: { ce: 'proiectele', pl: 'faze', art: 'faza', Art: 'Faza', din: 'o fază', alta: 'altă fază', fara: 'fără fază', muta: 'Mută dintr-o fază în alta' },
  categorii: { ce: 'sarcinile', pl: 'categorii', art: 'categoria', Art: 'Categoria', din: 'o categorie', alta: 'altă categorie', fara: 'fără categorie', muta: 'Mută dintr-o categorie în alta' },
  responsabili: { ce: 'sarcinile', pl: 'nume', art: 'responsabilul', Art: 'Responsabilul', din: 'un responsabil', alta: 'alt responsabil', fara: 'nealocat', muta: 'Mută sarcinile de la un responsabil la altul' }
};
function folosireValori(cheie) {                         // valoare → { n: proiecte/sarcini, s: în șablon }
  const m = new Map(), add = (v, k) => { if (!v) return; const o = m.get(v) || { n: 0, s: 0 }; o[k]++; m.set(v, o); };
  if (cheie === 'faze') S.proiecte.forEach(p => add(p.faza, 'n'));
  else if (cheie === 'responsabili') S.sarcini.forEach(t => add(t.resp, 'n'));
  else { S.sarcini.forEach(t => add(t.cat, 'n')); S.liste.sablon.forEach(x => add(x.cat, 's')); }
  return m;
}
const valoriOrfane = cheie => [...folosireValori(cheie)].filter(([v]) => !S.liste[cheie].includes(v));
const cheieText = v => v.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
function textFolosire(cheie, o) {
  const a = [];
  if (o.n) a.push(cheie === 'faze' ? `${o.n} ${o.n === 1 ? 'proiect' : 'proiecte'}` : `${o.n} ${o.n === 1 ? 'sarcină' : 'sarcini'}`);
  if (o.s) a.push(`${o.s} în șablon`);
  return a.join(', ');
}
function aplicaInlocuiri(cheie, harta) {                 // harta: [[vechi, nou]], nou '' = golește
  let n = 0;
  modifica(S => {
    for (const [vechi, nou] of harta) {
      if (cheie === 'faze') S.proiecte.forEach(p => { if (p.faza === vechi) { p.faza = nou; n++; } });
      else if (cheie === 'responsabili') S.sarcini.forEach(t => { if (t.resp === vechi) { t.resp = nou; n++; } });
      else { S.sarcini.forEach(t => { if (t.cat === vechi) { t.cat = nou; n++; } }); S.liste.sablon.forEach(x => { if (x.cat === vechi) x.cat = nou; }); }
    }
  });
  return n;
}
async function deschideActualizare(cheie) {
  const eF = cheie === 'faze', eR = cheie === 'responsabili', w = CUV[cheie], lista = S.liste[cheie], ce = w.ce, ceva = w.art;
  const fol = folosireValori(cheie), orf = valoriOrfane(cheie);
  const opt = (sel) => lista.map(x => `<option value="${esc(x)}" ${x === sel ? 'selected' : ''}>${esc(x)}</option>`).join('');
  const ghici = v => lista.find(x => cheieText(x) === cheieText(v)) || '';
  const r = await intreaba(`Actualizează ${ce}`, `
    ${orf.length ? `<p>Aceste ${w.pl} sunt folosite, dar nu ${eR ? 'sunt' : 'mai există'} în listă. Alege cu ce le înlocuiesc:</p>
      ${orf.map(([v, o], i) => `<div class="arow"><div><b>„${esc(v)}”</b><small>${textFolosire(cheie, o)}</small></div><span class="mut">→</span>
        <select class="in" data-orf="${i}"><option value="__">lasă așa</option><option value="">— golește —</option>${opt(ghici(v))}</select></div>`).join('')}`
      : `<p class="okmsg">✓ Toate ${ce} folosesc ${w.pl} din listă. Redenumirile din listă s-au aplicat deja automat.</p>`}
    <h4 class="mh">${w.muta}</h4>
    <div class="arow"><select class="in" id="actDin"><option value="">— alege ${ceva} —</option>${[...fol].filter(([, o]) => o.n || o.s).map(([v, o]) => `<option value="${esc(v)}">${esc(v)} (${textFolosire(cheie, o)})</option>`).join('')}</select>
      <span class="mut">→</span><select class="in" id="actIn"><option value="__">— alege —</option><option value="">— golește —</option>${opt('')}</select></div>
    <p class="note">De exemplu, mută toate ${ce} ${eR ? 'lui' : 'din'} „${esc(lista[0] || '…')}” ${eR ? 'la' : 'în'} ${w.alta}${eF || eR ? '' : ' (se schimbă și în șablon)'}. Dacă nu alegi nimic aici, rămân cum sunt.</p>`,
    [['ok', 'Aplică', 'pri'], ['nu', 'Renunță']], 'lat');
  if (r !== 'ok') return;
  const harta = [];
  orf.forEach(([v], i) => { const el = $(`[data-orf="${i}"]`); if (el && el.value !== '__') harta.push([v, el.value]); });
  const din = $('#actDin') ? $('#actDin').value : '', in_ = $('#actIn') ? $('#actIn').value : '__';
  if (din && in_ !== '__' && din !== in_) harta.push([din, in_]);
  if (!harta.length) return toast('Nu am avut nimic de schimbat.');
  const n = aplicaInlocuiri(cheie, harta);
  toast(`Am actualizat ${n} ${eF ? (n === 1 ? 'proiect' : 'proiecte') : (n === 1 ? 'sarcină' : 'sarcini')}`, '', ['Anulează', anuleaza]);
}
async function stergeDinLista(l, i) {
  ui.lsel[l] = [];
  const v = S.liste[l][i];
  if (l === 'sablon') return modifica(S => S.liste[l].splice(i, 1));
  const o = folosireValori(l).get(v);
  if (!o) return modifica(S => S.liste[l].splice(i, 1));
  const eF = l === 'faze', eR = l === 'responsabili', w = CUV[l], alte = S.liste[l].filter(x => x !== v);
  const r = await intreaba(`Ștergi „${v}” din listă?`, `<p>${w.Art} e ${eR ? 'trecut' : 'folosită'} la ${textFolosire(l, o)}. Ce fac cu ele?</p>
    <div class="arow"><span class="mut">${eR ? 'Trece-le la' : 'Mută-le în'}</span><select class="in" id="stInlocuire"><option value="__">lasă valoarea veche</option><option value="">— golește —</option>${alte.map(x => `<option>${esc(x)}</option>`).join('')}</select></div>`,
    [['ok', 'Șterge din listă', 'pri'], ['nu', 'Renunță']]);
  if (r !== 'ok') return;
  const nou = $('#stInlocuire') ? $('#stInlocuire').value : '__';
  modifica(S => {
    S.liste[l].splice(S.liste[l].indexOf(v), 1);
    if (nou !== '__') {
      if (eF) S.proiecte.forEach(p => { if (p.faza === v) p.faza = nou; });
      else if (eR) S.sarcini.forEach(t => { if (t.resp === v) t.resp = nou; });
      else { S.sarcini.forEach(t => { if (t.cat === v) t.cat = nou; }); S.liste.sablon.forEach(x => { if (x.cat === v) x.cat = nou; }); }
    }
  });
  toast(nou === '__' ? `Am scos „${v}” din listă; ${textFolosire(l, o)} au păstrat valoarea veche.` : `Am scos „${v}” din listă și am mutat ${textFolosire(l, o)} ${eR ? 'la' : 'în'} „${nou || w.fara}”.`, '', ['Anulează', anuleaza]);
}

VIEWS.liste = () => {
  const i = infoStare();
  return `
  <header class="ph"><div><h1>Liste și setări</h1><div class="sub">Listele din care alegi faza, categoria etc. și locul unde se salvează datele.</div></div></header>
  <div class="cols3">
    ${ONLINE ? `<section class="card"><h2>Datele aplicației</h2>
      <div class="kv"><span>Stocare</span><b>Online (Firebase, Europa)</b>
        <span>Cont</span><span>${esc(nor.user ? nor.user.email || '' : '')}</span>
        <span>Ultima salvare</span><span>${meta.ultimaSalvare ? fmt(meta.ultimaSalvare.slice(0, 10)) + ' ' + ora(meta.ultimaSalvare) : '—'}</span>
        <span>Link public</span><span><a href="${esc(location.origin + location.pathname)}" target="_blank" rel="noopener">${esc((location.host + location.pathname).replace(/\/$/, ''))}</a></span></div>
      <div class="acts">
        <button class="btn" data-act="exportXlsx">Exportă în Excel (.xlsx)</button>
        <button class="btn" data-act="exportJson">Descarcă o copie (.json)</button>
        <button class="btn" data-act="importJson">Încarcă dintr-o copie…</button>
      </div>
      <div class="acts"><button class="btn" data-act="copiiCloud">Copii zilnice…</button><button class="btn" data-act="cont">Contul meu / ieșire</button></div>
      <p class="note">Datele se salvează online după fiecare modificare. La prima modificare din fiecare zi păstrez versiunea de dinainte (butonul „Copii zilnice”). Cine are linkul vede proiectele, sarcinile și registrele, fără telefoane și fără verificări, și nu poate modifica nimic.</p>
    </section>` : `    <section class="card"><h2>Datele aplicației</h2>
      <div class="kv"><span>Stare</span><b>${esc(i.t)}</b>
        <span>Fișier</span><span>${esc(FISIER)}</span>
        <span>Folder</span><span>${st.dir ? esc(st.dir.name) : '<span class="mut2">neales</span>'}</span>
        <span>Ultima modificare</span><span>${S.modificat ? fmt(S.modificat.slice(0, 10)) + ' ' + ora(S.modificat) : ''}</span></div>
      <div class="acts">
        ${st.perm === 'prompt' ? '<button class="btn pri" data-act="permite">Permite accesul</button>' : ''}
        <button class="btn ${st.perm === 'none' ? 'pri' : ''}" data-act="folder">${st.dir ? 'Schimbă folderul' : 'Alege folderul'}</button>
        <button class="btn" data-act="salveazaAcum" ${st.perm === 'granted' ? '' : 'disabled'}>Salvează acum</button>
      </div>
      <div class="acts">
        <button class="btn" data-act="exportXlsx">Exportă în Excel (.xlsx)</button>
        <button class="btn" data-act="exportJson">Descarcă o copie (.json)</button>
        <button class="btn" data-act="importJson">Încarcă dintr-o copie…</button>
      </div>
      <p class="note">Aplicația salvează automat, după fiecare modificare, în fișierul <b>${esc(FISIER)}</b> din folderul ales, și ține o copie și în browser. În subfolderul <b>backup</b> păstrează câte o copie pe zi a versiunii anterioare. Exportul Excel se salvează în același folder.</p>
    </section>`}
    <section class="card"><h2>Antet</h2>
      <div class="f"><label>Nume</label><input class="in" value="${esc(S.setari.autor)}" data-chg="setareText" data-k="autor">
      <label>Firmă</label><input class="in" value="${esc(S.setari.firma)}" data-chg="setareText" data-k="firma"></div>
      <p class="note">Apar pe Panou și în raportul PDF.</p>
      <h2 style="margin-top:18px">Prioritate și stări</h2>
      <p style="margin:10px 0 6px">${PRIORITATI.map(prio).join(' &nbsp; ')}</p>
      <p style="margin:6px 0">${STARI.map(chipStare).join(' ')}</p>
      <p class="note">Acestea sunt fixe: de ele depind calculele, culorile și programul.</p>
    </section>
    ${editorLista('faze', 'Faze proiect', x => S.proiecte.filter(p => p.faza === x).length)}
    ${editorLista('categorii', 'Categorii sarcini', x => S.sarcini.filter(t => t.cat === x).length)}
    ${editorSablon()}
    ${FLUXURI.map(f => `<section class="card"><h2>${f.titlu}</h2>
      <div class="f"><label>Categoria ${f === FLUX.aviz ? 'avizelor' : 'specialităților'}</label><select class="in" data-chg="catFlux" data-k="${f.setare}">${optiuni(S.liste.categorii, S.setari[f.setare], '— niciuna (fără stadii) —')}</select></div>
      <p class="note">Sarcinile din această categorie au, în loc de stare, un <b>stadiu</b>, pe care îl schimbi din tabelul Sarcini sau din fișa sarcinii. Starea generală (folosită la termene, culori și rapoarte) se pune singură:</p>
      <div class="stmap">${f.stadii.map(v => `<div>${chipFlux(f, v)}${f.procent ? `<span class="mut2">${f.procent[v]}%</span>` : ''}<span>→</span>${chipStare(f.stare[v])}</div>`).join('')}</div>
      <p class="note">${f === FLUX.aviz ? 'Bifa de finalizare pune stadiul „predat”. Avizele apar separat în tabelul Proiecte, în fișa proiectului, în raportul proiectului și în mesajul de WhatsApp.'
        : 'Bifa de finalizare pune stadiul „finalizat”. Procentul fiecărei specialități vine din stadiu (cifrele de mai sus); îl poți potrivi și cu cursorul „Progres” din fișa sarcinii, de exemplu 60% când specialistul îți spune cât a lucrat. Responsabilul fiecărei specialități îl alegi din lista „Responsabili specialități”. Specialitățile uzuale sunt în Șablon sarcini, ca să le bifezi la fiecare proiect.'}</p>
    </section>`).join('')}
    ${editorLista('responsabili', 'Responsabili specialități', x => S.sarcini.filter(t => t.resp === x).length)}
    <section class="card"><h2>Scurtături</h2><div class="sc" style="margin-top:10px">
      <span><kbd>N</kbd></span><span>proiect nou (în Proiecte) / sarcină nouă (în rest)</span>
      <span><kbd>/</kbd></span><span>căutare</span>
      <span><kbd>Ctrl</kbd>+<kbd>Z</kbd></span><span>anulează ultima modificare</span>
      <span><kbd>Ctrl</kbd>+<kbd>Enter</kbd></span><span>salvează formularul deschis</span>
      <span><kbd>Ctrl</kbd>+<kbd>P</kbd></span><span>raportul PDF</span>
      <span><kbd>Esc</kbd></span><span>închide calendarul / formularul</span>
      <span><kbd>1</kbd> … <kbd>7</kbd></span><span>schimbă pagina</span></div>
      <p class="note">În câmpurile de dată poți scrie și direct: <b>14.01.2027</b>, <b>14.1</b> (anul curent), <b>azi</b>, <b>mâine</b>.</p></section>
  </div>`;
};

/* =====================================================================
   PANOUL LATERAL (formulare)
   ===================================================================== */
function actProc(src) {                             // cursorul de progres din fișa sarcinii
  const f = $('#frm'); if (!f || !f.elements.procR) return;
  const r = f.elements.procR, h = f.elements.proc;
  if (src === r) h.value = r.value;
  const val = n => { const e = [...f.querySelectorAll(`input[name="${n}"]`)].find(x => x.checked); return e ? e.value : ''; };
  const cat = f.elements.cat ? f.elements.cat.value : '', fo = fluxD({ cat }, S);
  const t2 = { cat, stare: fo ? fo.stare[val(fo.k)] : val('stare') }; if (fo) t2[fo.k] = val(fo.k);
  const fix = procFix(t2), fin = t2.stare === 'Finalizat', man = h.value !== '', auto = progresAutoT(t2);
  const v = fix != null ? fix : fin ? 100 : man ? +h.value : auto, blocat = fix != null || fin;
  r.value = v; r.disabled = blocat; r.style.setProperty('--p', v + '%');
  $('#procVal').textContent = v + '%';
  $('#procMod').textContent = fix != null ? 'fix la acest stadiu (se poate schimba doar la „în lucru” și „trimis”)' : fin ? 'sarcina e finalizată' : man ? 'setat manual' : fo ? 'automat, după stadiu' : 'automat, după stare';
  $('#procAuto').hidden = !man || blocat;
  r.classList.toggle('auto', !man || blocat);
}
function deschideDrawer(html) {
  inchideCal();
  $('#scrim').hidden = false;
  const d = $('#drawer'); d.className = 'dr-' + ui.drawer.tip + (ui.drawer.nou ? ' nou' : ''); d.hidden = false; d.innerHTML = html;
  const f = $('#frm'); if (f) f.addEventListener('input', ev => {
    if (!ui.drawer || (ev.target.name === 'resp' && ev.target.value === '__nou')) return;
    ui.drawer.dirty = true;
    if (ui.drawer.tip === 'sarcina') actProc(ev.target);
    if (ui.drawer.tip === 'intrare' && ui.drawer.contractAuto) {
      if (ev.target.name === 'ctrNr' || ev.target.name === 'ctrData') ui.drawer.contractAuto = false;
      else if (ev.target.name === 'nr' || ev.target.name === 'data' || ev.target.name === 'reg') { const dt = parseData(f.elements.data.value); f.elements.ctrNr.value = f.elements.nr.value.trim(); f.elements.ctrData.value = dt ? fmt(dt) : ''; }
    }
    if (ui.drawer.tip === 'intrare' && ui.drawer.nou && ev.target.name === 'reg') { f.elements.nr.value = nrUrmator(ev.target.value); ev.target.dispatchEvent(new Event('input', { bubbles: true })); }
  });
  actProc();
  const first = $('#drawer [name="nume"]'); if (first) setTimeout(() => { first.focus(); if (ui.drawer && ui.drawer.nou) first.select(); }, 30);
}
async function inchideDrawer(fortat) {
  if (!fortat && ui.drawer && ui.drawer.dirty) {
    const r = await intreaba('Ai modificări nesalvate', '<p>Închizi formularul fără să salvezi?</p>', [['salv', 'Salvează', 'pri'], ['da', 'Renunță la modificări', 'danger'], ['nu', 'Continui editarea']]);
    if (r === 'salv') return salveazaDrawer();
    if (r !== 'da') return;
  }
  ui.drawer = null; inchideCal();
  $('#drawer').hidden = true; $('#drawer').innerHTML = ''; $('#scrim').hidden = true;
}
function deschideProiect(id) {
  if (RO) return;
  const p = id ? proiectDupaId(id) : { cod: '', nume: '', loc: '', faza: '', prio: 'Medie', inceput: '', termen: '', obs: '' };
  if (!p) return;
  ui.drawer = { tip: 'proiect', id, nou: !id, dirty: false };
  const c = id ? calcP(p) : null;
  deschideDrawer(`
    <div class="dh"><i class="ch-i" aria-hidden="true">${ICON.proiecte}</i><div><div class="dk">${id ? 'Proiect' : 'Proiect nou'}</div><h2>${esc(p.nume || 'Proiect nou')}</h2></div><button class="x" data-act="inchide" title="Închide (Esc)">×</button></div>
    ${id ? `<div class="dacts">${butonAntem(id, 'sm')}<button class="btn sm" data-act="piese" data-id="${id}">Piese scrise</button><button class="btn sm" data-act="raportP" data-id="${id}">${ICON.raport}Raport PDF</button><button class="btn sm wa" data-act="waP" data-id="${id}">${ICON.wa}Trimite pe WhatsApp</button>${ONLINE && MOD === 'editor' ? `<button class="btn sm" data-act="msgNou" data-p="${id}">${ICON.mesaj}Mesaj către responsabili</button>` : ''}</div>` : ''}
    <div class="db-body"><div id="delnota">${id ? notaStergere('p', p) : ''}</div><form class="f" id="frm" autocomplete="off" onsubmit="return false">
      <div class="r2"><div><label>Cod</label><input class="in" name="cod" value="${esc(p.cod)}" placeholder="ex. HH 459"></div>
        <div><label>Localitate</label><input class="in" name="loc" value="${esc(p.loc)}"></div></div>
      <label>Proiect</label><input class="in" name="nume" value="${esc(p.nume)}" placeholder="ex. Locuință Popescu – Suceava">
      <div class="r2"><div><label>Beneficiar</label><input class="in" name="benef" value="${esc(p.benef)}"></div>
        <div><label>Telefon WhatsApp</label><input class="in" name="tel" value="${esc(p.tel)}" placeholder="ex. 0745 123 456"></div></div>
      <label>Adresa beneficiarului</label><textarea class="in" name="benefAdr" rows="2" placeholder="str. …, nr. …,&#10;mun. Suceava, jud. Suceava">${esc(id ? adresaBenef(p) : '')}</textarea>
      <p class="hint">Apare pe foaia de capăt. Dacă e scrisă în Registru, se preia de acolo.</p>
      <div class="r2"><div><label>Fază</label><select class="in" name="faza" title="„Finalizat” închide proiectul și toate sarcinile lui">${optiuni(S.liste.faze, p.faza, '—')}</select></div>
        <div><label>Prioritate</label><select class="in" name="prio">${optiuni(PRIORITATI, p.prio, '—')}</select></div></div>
      <p class="hint">Faza „Finalizat” închide proiectul și finalizează toate sarcinile lui.</p>
      <div class="r2"><div><label>Început</label>${dataIn('inceput', p.inceput)}</div><div><label>Termen final</label>${dataIn('termen', p.termen)}</div></div>
      <label>Observații</label><textarea class="in" name="obs" rows="4">${esc(p.obs)}</textarea>
      <label>Documente și linkuri</label><textarea class="in" name="docs" rows="3" placeholder="câte unul pe rând, ex.&#10;Planșe | https://drive.google.com/…&#10;Folder NAS | \\\\NAS\\Proiecte\\HH 459">${esc(p.docs || '')}</textarea>
      <p class="hint">Câte un document pe rând: „nume | adresă” sau doar adresa. Linkurile web se deschid din fișa proiectului; folderele de pe NAS se deschid în Explorer. Lipește calea așa cum o vezi pe calculatorul tău: litera unității nu contează.</p>
      ${c ? `<p class="hint">Situație: ${chipSit(c.sit)} &nbsp; Progres: ${pct(c.prog) || '—'} &nbsp; ${c.urm ? 'Următorul termen: ' + fmt(c.urm) : ''}</p>` : ''}
    </form>
    ${id ? `<div class="ds"><div class="dsh"><h3>Sarcini</h3><span class="mut nowrap" id="dscnt"></span><span class="sp"></span><button class="btn sm ghost" data-act="go" data-v="sarcini" data-p="${id}">vezi în Sarcini →</button></div>
      <div class="dsa"><button class="btn sm" data-act="sablon" data-id="${id}" title="Creează sarcinile standard din Liste și setări → Șablon sarcini proiect">+ Sarcini din șablon</button><span class="mut">alegi din ${S.liste.sablon.filter(x => x.nume.trim()).length} sarcini standard</span></div>
      <div id="dsarcini">${listaSarciniProiect(id)}</div>
      <div class="qadd"><input class="in" id="qadd" placeholder="+ Sarcină nouă: scrie și apasă Enter"></div>
      <p class="hint">Bifarea și sarcinile adăugate aici se salvează imediat.</p></div>` : `<label class="tgl" style="margin-top:16px"><input type="checkbox" name="cuSablon" form="frm">După salvare, alege sarcini din șablon (${S.liste.sablon.filter(x => x.nume.trim()).length} disponibile)</label>
      <p class="hint">După ce salvezi proiectul, îi poți adăuga și alte sarcini de aici.</p>`}
    </div>
    <div class="df"><button class="btn pri" data-act="salveaza">Salvează</button><button class="btn" data-act="inchide">Anulează</button><span class="sp"></span>
      ${id ? `<span id="dfdel" class="dfdel">${butoaneStergere('p', p)}</span>` : ''}</div>`);
}
function listaSarciniProiect(id) {
  const ts = sarciniProiect(id);
  const c = $('#dscnt'); if (c) c.textContent = ts.length ? `${ts.filter(deschisa).length} deschise · ${ts.length - ts.filter(deschisa).length} finalizate` : '';
  if (!ts.length) return '<p class="mut" style="margin:6px 0">Nicio sarcină încă.</p>';
  return ts.map(t => `<div class="tl ${t.stare === 'Finalizat' ? 'fin' : ''}"><button class="del" data-act="delT" data-id="${t.id}" title="Șterge sarcina">${ICON.cos}</button><button class="ck ${t.stare === 'Finalizat' ? 'on' : ''}" data-act="toggleFin" data-id="${t.id}">✓</button>
    <span class="tn" data-act="openT" data-id="${t.id}">${esc(t.nume)}${t.cat ? `<small class="tc">${esc(t.cat)}</small>` : ''}${chipSterg(t)}</span>${inFlux(t) ? chipT(t) : t.stare !== 'Finalizat' ? chipStare(t.stare) : ''}<span class="mut">${t.termen ? fmt(t.termen) : ''}</span></div>`).join('');
}
/* ---------- șablonul de sarcini ---------- */
const lunaText = n => n === 1 ? '1 lună' : n + ' luni';
function sarciniDinSablon(pid) {
  const exist = sarciniProiect(pid);
  return S.liste.sablon.filter(x => x.nume.trim() && !exist.some(t => t.nume.trim().toLowerCase() === x.nume.trim().toLowerCase() && (t.cat || '') === (x.cat || '')));
}
let sabCtx = null;
function alegeDinSablon(pid) {
  const p = proiectDupaId(pid); if (!p) return;
  const sab = S.liste.sablon.map((x, i) => Object.assign({ i }, x)).filter(x => x.nume.trim());
  if (!sab.length) return mesaj('Șablonul e gol', '<p>Adaugă sarcinile standard în <b>Liste și setări → Șablon sarcini proiect</b>.</p>');
  const exist = sarciniProiect(pid);
  const are = x => exist.some(t => t.nume.trim().toLowerCase() === x.nume.trim().toLowerCase() && (t.cat || '') === (x.cat || ''));
  const grupuri = [], gm = new Map();
  sab.forEach(x => { const k = x.cat || ''; if (!gm.has(k)) { gm.set(k, []); grupuri.push(k); } gm.get(k).push(x); });
  const a = azi(), tf = plusLuni(a, S.setari.sablonLuni || 1), libere = sab.filter(x => !are(x)).length;
  sabCtx = { pid };
  intreaba('Sarcini din șablon: ' + p.nume, `
    <p class="mut">Bifează sarcinile pe care vrei să le adaugi la proiect.${libere < sab.length ? ' Cele pe care proiectul le are deja apar gri.' : ''}</p>
    <div class="sabsel-top"><button class="btn sm ghost" data-act="sabToate">Bifează tot</button><button class="btn sm ghost" data-act="sabNiciuna">Debifează tot</button></div>
    <div class="sabsel">${grupuri.map((g, gi) => `<div class="sg">
      <label class="sgh"><input type="checkbox" data-chg="sabGrup" data-g="${gi}" ${gm.get(g).every(are) ? 'disabled' : ''}>${esc(g || 'Fără categorie')}</label>
      ${gm.get(g).map(x => are(x)
        ? `<label class="si dis"><input type="checkbox" checked disabled>${esc(x.nume)}<small>există deja</small></label>`
        : `<label class="si"><input type="checkbox" data-chg="sabSel" data-g="${gi}" value="${x.i}">${esc(x.nume)}</label>`).join('')}</div>`).join('')}</div>
    <div class="f r2"><div><label>Început</label>${dataIn('sabInceput', a)}</div><div><label>Termen</label>${dataIn('sabTermen', tf)}</div></div>
    <p class="hint">Se adaugă ca <b>neîncepute</b>, cu prioritate <b>scăzută</b>. Termenul implicit (peste ${lunaText(S.setari.sablonLuni || 1)}) se schimbă din Liste și setări.</p>
    <div class="acts"><button class="btn pri" id="sabBtn" data-act="sabAplica" disabled>Adaugă sarcinile</button><button class="btn" data-modal="nu">Renunță</button></div>`, [], 'lat');
}
function sabNumara() {
  const toate = $$('#modal input[data-chg="sabSel"]'), bif = toate.filter(e => e.checked);
  $$('#modal input[data-chg="sabGrup"]').forEach(g => {
    const copii = toate.filter(e => e.dataset.g === g.dataset.g), n = copii.filter(e => e.checked).length;
    g.checked = copii.length > 0 && n === copii.length; g.indeterminate = n > 0 && n < copii.length;
  });
  const b = $('#sabBtn'); if (!b) return;
  b.disabled = !bif.length;
  b.textContent = bif.length ? `Adaugă ${bif.length} ${bif.length === 1 ? 'sarcină' : 'sarcini'}` : 'Adaugă sarcinile';
}
function sabBifeaza(v) { $$('#modal input[data-chg="sabSel"]').forEach(e => { e.checked = v; }); sabNumara(); }
function sabAplica() {
  if (!sabCtx) return;
  const sel = $$('#modal input[data-chg="sabSel"]:checked').map(e => +e.value);
  if (!sel.length) return toast('Bifează cel puțin o sarcină.', 'err');
  const iIn = $('#modal input[name="sabInceput"]'), tIn = $('#modal input[name="sabTermen"]'), ti = parseData(iIn.value), tf = parseData(tIn.value);
  if (ti === null) { iIn.classList.add('bad'); return toast('Data de început nu e validă (zz.ll.aaaa).', 'err'); }
  if (tf === null) { tIn.classList.add('bad'); return toast('Termenul nu e o dată validă (zz.ll.aaaa).', 'err'); }
  if (ti && tf && ti > tf) { tIn.classList.add('bad'); return toast('Termenul e înaintea datei de început.', 'err'); }   // termenul poate fi și în trecut
  const pid = sabCtx.pid, sab = S.liste.sablon;
  inchideModal('ok'); sabCtx = null;
  modifica(S => sel.forEach(i => { const x = sab[i]; if (x) S.sarcini.push({ id: uid('t'), nume: x.nume.trim(), proiect: pid, cat: x.cat, ...prioPentru(pid, 'Scăzută'), stare: 'Neînceput', inceput: ti, termen: tf, ore: '', obs: '' }); }));
  toast(`Am adăugat ${sel.length} ${sel.length === 1 ? 'sarcină' : 'sarcini'} din șablon${tf ? ', cu termen ' + fmt(tf) : ''}`, '', ['Anulează', anuleaza]);
}
function editorSablon() {
  const l = S.liste.sablon, cats = S.liste.categorii, n = S.setari.sablonLuni || 1;
  return `<section class="card sab"><h2>Șablon sarcini proiect</h2>
    <p class="note" style="margin:4px 0 10px">Butonul <b>+ Sarcini din șablon</b> din fișa proiectului îți arată sarcinile de mai jos și le adaugă pe cele pe care le bifezi: <b>neîncepute</b>, prioritate <b>scăzută</b>, cu începutul în ziua creării și termen implicit peste
      <input class="in mini" type="number" min="1" max="24" value="${n}" data-chg="sablonLuni"> ${n === 1 ? 'lună' : 'luni'}. Cele pe care proiectul le are deja (aceeași denumire și categorie) nu se dublează.</p>
    ${barLista('sablon')}
    <div class="lst" data-l="sablon">${l.map((x, i) => `<div class="lr ${selectata('sablon', i) ? 'sel' : ''}" data-i="${i}">
      ${capRand('sablon', i)}<span class="nr">${i + 1}.</span><input class="in" value="${esc(x.nume)}" data-chg="sabNume" data-i="${i}">
      <select class="in sc" data-chg="sabCat" data-i="${i}">${optiuni(cats, x.cat, '— fără categorie —')}</select>
      <button class="ib del" data-act="listaSterge" data-l="sablon" data-i="${i}" title="Șterge">✕</button></div>`).join('') || '<p class="mut">Șablonul e gol.</p>'}</div>
    <div class="lr"><span class="lpad"></span><span class="nr">+</span><input class="in" id="sabNou" placeholder="Sarcină nouă în șablon (Enter)"><select class="in sc" id="sabNouCat">${optiuni(cats, '', '— categorie —')}</select>
      <button class="btn sm" data-act="sabAdauga">Adaugă</button></div>
  </section>`;
}
function sabAdauga() {
  const inp = $('#sabNou'), nume = inp.value.trim(), cat = $('#sabNouCat').value;
  if (!nume) { inp.focus(); return; }
  if (S.liste.sablon.some(x => x.nume.toLowerCase() === nume.toLowerCase() && x.cat === cat)) return toast('Sarcina există deja în șablon.', 'err');
  modifica(S => S.liste.sablon.push({ nume, cat }));
  setTimeout(() => { const n = $('#sabNou'), c = $('#sabNouCat'); if (c) c.value = cat; if (n) n.focus(); }, 0);
}

function deschideSarcina(id, implicit) {
  if (RO) return;
  const t = id ? S.sarcini.find(x => x.id === id) : Object.assign({ nume: '', proiect: '', cat: '', prio: '', stare: 'Neînceput', inceput: '', termen: '', ore: '', obs: '' }, implicit || {});
  if (!t) return;
  if (!id && !t.prio && (proiectDupaId(t.proiect) || {}).prio === 'Suspendat') t.prio = 'Suspendat';   // sarcină nouă într-un proiect suspendat
  ui.drawer = { tip: 'sarcina', id, nou: !id, dirty: false, inapoi: ui.drawer && ui.drawer.tip === 'proiect' ? ui.drawer.id : null };
  deschideDrawer(`
    <div class="dh"><i class="ch-i" aria-hidden="true">${ICON.sarcini}</i><div><div class="dk">${id ? 'Sarcină' : 'Sarcină nouă'}</div><h2>${esc(t.nume || 'Sarcină nouă')}</h2></div><button class="x" data-act="inchide" title="Închide (Esc)">×</button></div>
    <div class="db-body"><div id="delnota">${id ? notaStergere('t', t) : ''}</div><form class="f" id="frm" autocomplete="off" onsubmit="return false">
      <label>Sarcină</label><input class="in" name="nume" value="${esc(t.nume)}" placeholder="ex. De pregătit PAC">
      <label>Proiect</label><select class="in" name="proiect">${optiuniProiecte(t.proiect)}</select>
      <div class="r2"><div><label>Categorie</label><select class="in" name="cat">${optiuni(S.liste.categorii, t.cat, '—')}</select></div>
        <div><label>Prioritate</label><select class="in" name="prio">${optiuni(PRIORITATI, t.prio, '—')}</select></div></div>
      ${campPred(t)}
      <label>Responsabil</label><select class="in" name="resp" data-prev="${esc(t.resp || '')}">${optiuniResp(t.resp || '', t.nume)}</select>
      <div id="blocStare" ${inFlux(t) ? 'hidden' : ''}><label>Stare</label><div class="stseg">${STARI.map(s => `<label><input type="radio" name="stare" value="${s}" ${s === t.stare ? 'checked' : ''}><span class="${CL_STARE[s]}">${s}</span></label>`).join('')}</div></div>
      ${FLUXURI.map(f => `<div id="bloc-${f.k}" class="blocflux" ${flux(t) === f ? '' : 'hidden'}><label>Stadiu ${f === FLUX.aviz ? 'aviz' : 'specialitate'}</label><div class="stseg av">${f.stadii.map(v => `<label><input type="radio" name="${f.k}" value="${v}" ${v === (f.stadii.includes(t[f.k]) ? t[f.k] : f.dinStare[t.stare]) ? 'checked' : ''}><span class="${f.cl[v]}">${stadiuTxt(v)}</span></label>`).join('')}</div>
        <p class="hint">${f === FLUX.aviz ? 'Starea sarcinii se pune singură: trimis = în așteptare; predat (beneficiarului), depus și obținut = încheiată, nu mai e deschisă; restul = în lucru. Progres: 0% neînceput, 30% în lucru, 60% trimis (aceste două se pot schimba), 90% pregătit și predat, 95% depus, 100% obținut.' : 'Starea sarcinii se pune singură: temă transmisă / în lucru / observații = în așteptare (la specialist), de verificat = în lucru (la tine), finalizat = finalizată.'}</p></div>`).join('')}
      ${blocAct(t)}
      <div id="blocProc" class="procw"><label>Progres <b id="procVal"></b><small id="procMod"></small><button type="button" class="lnk" id="procAuto" data-act="procAuto" hidden>↺ înapoi la automat</button></label>
        <input type="range" class="prange" name="procR" min="0" max="100" step="5" value="${progresT(t)}">
        <div class="procticks"><span>0</span><span>25</span><span>50</span><span>75</span><span>100%</span></div>
        <input type="hidden" name="proc" value="${areProc(t) ? Math.round(+t.proc) : ''}"></div>
      <details id="blocDep" class="actb" ${areDupa(t) ? 'open' : ''}><summary>Începe după alte sarcini</summary><div id="depCorp"></div></details>
      <div class="r3"><div><label>Început</label>${dataIn('inceput', t.inceput)}</div><div><label>Termen</label>${dataIn('termen', t.termen)}</div>
        <div><label>Ore estimate</label><input class="in" name="ore" value="${esc(t.ore)}" inputmode="decimal" placeholder="—"></div></div>
      <label>Observații</label><textarea class="in" name="obs" rows="6">${esc(t.obs)}</textarea>
      ${id && t.fin ? `<p class="hint">Finalizată pe ${fmt(t.fin)}.</p>` : ''}
    </form></div>
    <div class="df"><button class="btn pri" data-act="salveaza">Salvează</button><button class="btn" data-act="inchide">Anulează</button><span class="sp"></span>
      ${id ? `<button class="btn ghost" data-act="duplica">Duplică</button><span id="dfdel" class="dfdel">${butoaneStergere('t', t)}</span>` : ''}</div>`);
  ui.drawer.dep = { dupa: [...(t.dupa || [])], zile: aZile(t.dupaZile) ? +t.dupaZile : t.inceput && t.termen && t.termen >= t.inceput ? dif(t.inceput, t.termen) : '', spec: t.dupaSpec || '', pornit: t.pornit || '', schimbat: false };
  depDeseneaza();
}
/* formularul sarcinii: după ce sarcini începe și în câte zile are termen; alegerile stau în ui.drawer.dep până la salvare */
const depSarcina = () => { const f = $('#frm').elements, d = ui.drawer.dep; return { id: ui.drawer.id || '', nume: f.nume.value, cat: f.cat.value, proiect: f.proiect.value, actTip: f.actTip.value, stare: 'Neînceput', dupa: d.dupa, dupaZile: d.zile, dupaSpec: d.spec }; };
function depDeseneaza() {
  const c = $('#depCorp'); if (!c) return;
  const d = ui.drawer.dep, t = depSarcina();
  const pot = S.sarcini.filter(x => x.id !== t.id && (x.proiect || '') === t.proiect || d.dupa.includes(x.id)).filter(x => d.dupa.includes(x.id) || !(t.id && ajunge(x, t.id)));
  const gr = [['*aviz', pot.filter(eAviz)], ['*spec', pot.filter(eSpec)], ['', pot.filter(x => !inFlux(x))]].filter(([g, l]) => l.length || d.dupa.includes(g));
  const ales = new Set(inainteaLui(t).map(x => x.id)), rand = (x, g) => `<label class="si"><input type="checkbox" data-chg="depSel" data-g="${g}" value="${x.id}" ${ales.has(x.id) ? 'checked' : ''}><span>${esc(x.nume)}</span><small>${esc(stareInainte(x))}</small></label>`;
  const sus = c.querySelector('.sabsel'), sc = sus ? sus.scrollTop : 0;
  c.innerHTML = gr.length ? `<div class="sabsel">${gr.map(([g, l]) => `<div class="sg">${g ? `<label class="sgh"><input type="checkbox" data-chg="depGrup" value="${g}" ${d.dupa.includes(g) ? 'checked' : ''}>${GR_DUPA[g][0]}<small>și cele adăugate mai târziu</small></label>` : '<div class="sgh">Alte sarcini</div>'}${l.map(x => rand(x, g)).join('')}</div>`).join('')}</div>
    <div class="dep-z"><label>Termen la <input class="in" id="depZile" data-chg="depZile" inputmode="numeric" value="${d.zile}" placeholder="—"> zile după ce sunt gata toate</label>
      <label id="depSpecW">Specialitățile contează când sunt <select class="in" data-chg="depSpec"><option value="">primite (de verificat)</option><option value="fin" ${d.spec === 'fin' ? 'selected' : ''}>finalizate</option></select></label></div>
    <p class="hint" id="depNota"></p>` : `<p class="hint">${t.proiect ? 'Proiectul nu are alte sarcini.' : 'Alege întâi proiectul; aici apar celelalte sarcini ale lui.'}</p>`;
  const nou = c.querySelector('.sabsel'); if (nou) nou.scrollTop = sc;
  depDate();
}
function depDate() {                                             // câmpurile Început / Termen: goale cât așteaptă, completate când toate sunt gata
  const d = ui.drawer.dep, t = depSarcina(), f = $('#frm').elements, are = d.dupa.length > 0, L = inainteaLui(t), gata = are && toateGata(t), ast = are && !gata && !d.pornit, zl = aZile(d.zile);
  const pune = (el, bl, v) => { if (bl && !el.disabled) el.dataset.vechi = el.value; if (!bl && el.disabled) el.value = el.dataset.vechi || ''; el.disabled = bl; if (bl) { el.value = ''; el.classList.remove('bad'); } else if (v != null) el.value = fmt(v); el.placeholder = bl ? 'se pune singur' : 'zz.ll.aaaa'; const b = el.parentElement.querySelector('.db'); if (b) b.disabled = bl; };
  const p = gata && d.schimbat ? pornesteLa(t) : null;
  pune(f.inceput, ast, p); pune(f.termen, ast && zl, p && zl ? plus(p, +d.zile) : null);
  const sw = $('#depSpecW'), n = $('#depNota'); if (sw) sw.hidden = !L.some(eSpec); if (!n) return;
  const q = ast && estimare(Object.assign(t, { termen: parseData(f.termen.value) || '' }));
  n.innerHTML = !are ? 'Bifează sarcinile care trebuie să fie gata întâi. Până atunci sarcina nu are termen și nu apare ca întârziată.'
    : !L.length ? 'Proiectul nu are încă sarcini în grupul ales; sarcina așteaptă până apar și sunt gata.'
    : gata ? `Toate sunt gata din <b>${fmtSc(pornesteLa(t))}</b>, deci timpul curge de atunci. Poți schimba datele mai jos.`
    : d.pornit ? `Timpul curge din <b>${fmtSc(d.pornit)}</b>, deși nu mai sunt gata toate.`
    : `Gata: <b>${L.filter(x => gataPentru(x, t)).length} din ${L.length}</b>. ${zl ? 'Începutul și termenul se pun singure' : 'Începutul se pune singur, iar termenul rămâne cel scris de tine'} când e gata și ultima.${q ? ` Estimat: ${fmtSc(q[0])}${q[1] !== q[0] ? ' → ' + fmtSc(q[1]) : ''}.` : ''}${L.some(eAviz) ? ' Un aviz e gata când e „obținut”, nu la „depus”.' : ''}`;
}
function depSchimba(el, k) {
  const d = ui.drawer && ui.drawer.dep; if (!d) return;
  if (k === 'depZile') { const v = el.value.trim(); if (v !== '' && !/^\d{1,4}$/.test(v)) { el.classList.add('bad'); return toast('Scrie numărul de zile (ex. 10).', 'err'); } el.classList.remove('bad'); d.zile = v === '' ? '' : +v; }
  else if (k === 'depSpec') d.spec = el.value;
  else if (k === 'depGrup') { const m = new Set(S.sarcini.filter(x => fluxD(x, S) === GR_DUPA[el.value][1]).map(x => x.id)); d.dupa = d.dupa.filter(x => x !== el.value && !m.has(x)); if (el.checked) d.dupa.push(el.value); }
  else if (el.checked) d.dupa.push(el.value);
  else if (d.dupa.includes(el.value)) d.dupa = d.dupa.filter(x => x !== el.value);
  else { const g = el.dataset.g, m = membriGrup(g, depSarcina(), S).map(x => x.id); d.dupa = [...new Set([...d.dupa.filter(x => x !== g), ...m])].filter(x => x !== el.value); }   // scoasă din „toate”: rămân celelalte, alese una câte una
  d.schimbat = true; d.pornit = ''; ui.drawer.dirty = true;
  if (k === 'depZile' || k === 'depSpec') depDate(); else depDeseneaza();
}
function citesteForm() {
  const f = $('#frm'); const o = {};
  for (const el of f.elements) {
    if (!el.name) continue;
    if (el.type === 'radio') { if (el.checked) o[el.name] = el.value; continue; }
    if (el.type === 'checkbox') { o[el.name] = el.checked; continue; }
    o[el.name] = el.value.trim();
  }
  for (const k of ['inceput', 'termen', 'actEmis', 'actVal']) if (k in o) {
    const v = parseData(o[k]); const el = f.elements[k];
    if (v === null) { el.classList.add('bad'); el.focus(); if (el.closest('details')) el.closest('details').open = true; toast('Data „' + o[k] + '” nu e validă. Scrie-o ca zz.ll.aaaa.', 'err'); return null; }
    el.classList.remove('bad'); o[k] = v;
  }
  if (!o.nume) { f.elements.nume.classList.add('bad'); f.elements.nume.focus(); toast('Completează denumirea.', 'err'); return null; }
  if (o.inceput && o.termen && o.inceput > o.termen) { f.elements.termen.classList.add('bad'); toast('Termenul e înaintea datei de început.', 'err'); return null; }
  if (o.tel && normTel(o.tel) === null) { f.elements.tel.classList.add('bad'); f.elements.tel.focus(); toast('Numărul de telefon nu pare valid (ex. 0745 123 456).', 'err'); return null; }
  if (o.actEmis && o.actVal && o.actEmis > o.actVal) { f.elements.actVal.classList.add('bad'); toast('Actul ar expira înainte de data emiterii.', 'err'); return null; }
  if ('actVal' in o && !o.actNr && !o.actEmis && !o.actVal) { o.actTip = ''; o.actGata = ''; }   // fără date: nimic de păstrat
  delete o.procR;
  if ('proc' in o && o.proc !== '') { const n = Math.round(+o.proc); o.proc = isNaN(n) ? '' : Math.max(0, Math.min(100, n)); }
  if ('ore' in o && o.ore !== '') { const n = parseFloat(o.ore.replace(',', '.')); if (isNaN(n) || n < 0) { f.elements.ore.classList.add('bad'); toast('Orele estimate trebuie să fie un număr.', 'err'); return null; } o.ore = n; }
  return o;
}
function salveazaDrawer() {
  const d = ui.drawer; if (!d) return;
  if (d.tip === 'piese') { psSalveaza(); return; }
  if (d.tip === 'intrare') {
    const f = $('#frm'), o = {};
    for (const el of f.elements) { if (el.name) o[el.name] = el.value.trim(); }
    const dt = parseData(o.data); if (dt === null) { f.elements.data.classList.add('bad'); return toast('Data nu e validă.', 'err'); } o.data = dt;
    const cd = parseData(o.ctrData); if (cd === null) { f.elements.ctrData.classList.add('bad'); return toast('Data contractului nu e validă.', 'err'); }
    const ei = d.nou ? { contract: '' } : intrareDupaId(d.id) || { contract: '' }, cv = contractParti(ei);
    o.contract = cv.nr === o.ctrNr && cv.data === cd ? ei.contract : contractText(o.ctrNr, cd);   // neschimbat: rămâne textul original
    delete o.ctrNr; delete o.ctrData; if (!o.benefAdr && ei.benefAdr == null) delete o.benefAdr;
    if (salveazaIntrare(d, o)) inchideDrawer(true);
    return;
  }
  const o = citesteForm(); if (!o) return;
  if (d.tip === 'proiect') {
    if (S.proiecte.some(p => p.id !== d.id && p.nume.toLowerCase() === o.nume.toLowerCase())) { toast('Există deja un proiect cu numele acesta.', 'err'); return; }
    const cuSablon = o.cuSablon; delete o.cuSablon;
    const nid = d.nou ? uid('p') : d.id;
    let nSusp = 0;
    if (!d.nou && o.faza === 'Finalizat') finalizareCeruta.add(d.id);           // salvat cu „Finalizat”: închide și sarcinile rămase deschise
    modifica(S => { if (d.nou) S.proiecte.push(Object.assign({ id: nid }, o)); else { const p = S.proiecte.find(x => x.id === d.id), v = p.prio, adr = o.benefAdr; delete o.benefAdr; Object.assign(p, o); puneAdresaBenef(p, adr); nSusp = propagaSuspendare(S, p, v); } });
    anuntaSuspendare(proiectDupaId(d.nou ? nid : d.id), nSusp);
    toast(d.nou ? 'Proiect adăugat' : 'Proiect salvat');
    if (d.nou && cuSablon) setTimeout(() => alegeDinSablon(nid), 0);
  } else {
    const dz = $('#depZile'); if (dz && dz.value.trim() !== String(d.dep.zile)) { depSchimba(dz, 'depZile'); if (dz.classList.contains('bad')) return; o.inceput = parseData($('#frm').elements.inceput.value) || ''; o.termen = parseData($('#frm').elements.termen.value) || ''; }
    const D = d.dep, cuDupa = D.dupa.length > 0;
    if (cuDupa) { o.dupa = D.dupa; o.dupaZile = D.zile; if (D.spec) o.dupaSpec = D.spec; }
    const pornit = !cuDupa ? '' : D.pornit || (toateGata(depSarcina()) ? pornesteLa(depSarcina()) : '');      // gata deja: rămân datele din formular
    if (pornit) o.pornit = pornit;
    const faraDep = t => { for (const k of ['dupa', 'dupaZile', 'dupaSpec', 'pornit']) delete t[k]; };
    const fo = fluxD({ cat: o.cat }, S);
    for (const g of FLUXURI) if (g !== fo) delete o[g.k];
    const faraGoale = t => { for (const k of ACT_CHEI) if (!t[k]) delete t[k]; if (!t.pred) delete t.pred; };
    if (fo) o.stare = fo.stare[o[fo.k] || ''];
    modifica(S => {
      if (d.nou) { const t = Object.assign({ id: uid('t') }, o); if (t.stare === 'Finalizat') t.fin = azi(); if (t.prio === 'Suspendat' && (proiectDupaId(t.proiect) || {}).prio === 'Suspendat') t.prioInainte = ''; faraGoale(t); S.sarcini.push(t); }
      else { const t = S.sarcini.find(x => x.id === d.id); if (o.stare === 'Finalizat' && t.stare !== 'Finalizat') t.fin = azi(); if (o.stare !== 'Finalizat') delete t.fin; faraDep(t); Object.assign(t, o); faraGoale(t); if (t.prio !== 'Suspendat') delete t.prioInainte; }
    });
    toast(d.nou ? 'Sarcină adăugată' : 'Sarcină salvată');
    if (d.inapoi && proiectDupaId(d.inapoi)) { ui.drawer = null; return deschideProiect(d.inapoi); }
  }
  inchideDrawer(true);
}
function toggleFinalizat(id) {
  modifica(S => {
    const t = S.sarcini.find(x => x.id === id); if (!t) return;
    const f = flux(t);
    if (f) { const ant = t[f.k + 'Ant']; if (t.stare === 'Finalizat') setStadiu(t, ant && f.stare[ant] !== 'Finalizat' ? ant : f.revenire, f); else { t[f.k + 'Ant'] = t[f.k]; setStadiu(t, f.final, f); } return; }
    if (t.stare === 'Finalizat') { t.stare = t.stareAnt && t.stareAnt !== 'Finalizat' ? t.stareAnt : 'În lucru'; delete t.fin; }
    else { t.stareAnt = t.stare; t.stare = 'Finalizat'; t.fin = azi(); }
  });
}
async function stergeProiect() {
  const d = ui.drawer, p = proiectDupaId(d.id), ts = sarciniProiect(d.id);
  if (!p) return;
  if (p.stergere && !esteValidator()) return toast(`Ștergerea proiectului e deja cerută; așteaptă răspunsul lui ${numeDorin()}.`);
  let mod = 'tot';
  if (ts.length) {
    mod = await intreaba('Ștergi proiectul „' + p.nume + '”?', `<p>Proiectul are ${ts.length} ${ts.length === 1 ? 'sarcină' : 'sarcini'}. Ce fac cu ${ts.length === 1 ? 'ea' : 'ele'}?</p>`,
      [['tot', 'Șterge și sarcinile', 'danger'], ['pastreaza', 'Păstrează sarcinile (fără proiect)'], ['nu', 'Renunță']]);
    if (!mod || mod === 'nu') return;
  }
  const prot = protejat(p) ? 'p' : mod === 'tot' && ts.some(protejat) ? 't' : '';
  if (prot) {                                              // creat de Dorin (sau are sarcini create de el): doar cu aprobarea lui
    const r = await intreaba('Ștergi proiectul „' + p.nume + '”?', `<p>${prot === 'p' ? 'Proiectul a fost creat' : 'Unele sarcini ale proiectului au fost create'} de ${esc(numeDorin())}, deci se șterge doar cu aprobarea lui. Îi trimit cererea de ștergere${ts.length ? mod === 'tot' ? ' (proiectul împreună cu sarcinile)' : ' (sarcinile rămân, fără proiect)' : ''}?</p>`,
      [['da', 'Trimite cererea', 'pri'], ['nu', 'Renunță']]);
    if (r !== 'da') return;
    cereStergere('p', p.id, ts.length ? { sarcini: mod } : null);
    return toast(`Am trimis cererea. Proiectul se șterge după ce o aprobă ${numeDorin()}.`, '', ['Anulează', anuleaza]);
  }
  modifica(S => {
    S.proiecte = S.proiecte.filter(x => x.id !== d.id);
    if (mod === 'tot') S.sarcini = S.sarcini.filter(t => t.proiect !== d.id);
    else S.sarcini.forEach(t => { if (t.proiect === d.id) t.proiect = ''; });
  });
  inchideDrawer(true);
  toast('Proiectul a fost șters', '', ['Anulează', anuleaza]);
}
function stergeSarcina() {
  const d = ui.drawer, t = S.sarcini.find(x => x.id === d.id); if (!t) return;
  if (protejat(t)) return cereStergereSarcina(t);
  modifica(S => { S.sarcini = S.sarcini.filter(t => t.id !== d.id); });
  inchideDrawer(true);
  toast('Sarcina a fost ștearsă', '', ['Anulează', anuleaza]);
}
function duplica() {
  const d = ui.drawer; const t = S.sarcini.find(x => x.id === d.id); if (!t) return;
  const c = Object.assign({}, t, { nume: t.nume + ' (copie)', stare: 'Neînceput' }); delete c.id; delete c.fin; delete c.stareAnt; delete c.avizAnt; delete c.specAnt; delete c.pornit; delete c.obtLa; delete c.primLa; for (const k of ACT_CHEI) delete c[k]; if ('aviz' in c) c.aviz = ''; if ('spec' in c) c.spec = ''; c.proc = '';
  ui.drawer = null; deschideSarcina(null, c); ui.drawer.dirty = true;
}

/* ---------- proiectele și sarcinile create de Dorin (dec. 2026) ----------
   Ceilalți editori (Ciprian, Elena) nu le șterg direct: trimit o cerere de ștergere (x.stergere = { de, nume, la, sarcini? }),
   pe care Dorin o aprobă sau o respinge la „De validat” sau în fișa de editare. Autorul stă în x.creatDe (e-mail), pus la creare;
   elementele fără creatDe (create înainte de dec. 2026 sau offline) sunt ale lui Dorin. La proiect, „sarcini” spune ce se face cu sarcinile: 'tot' sau 'pastreaza'. */
const emailMeu = () => ((nor.user && nor.user.email) || '').toLowerCase();
const numeDorin = () => numeEditor(VALIDATORI[0]);
const creatDeDorin = x => !x.creatDe || VALIDATORI.includes(String(x.creatDe).toLowerCase());
const protejat = x => !!x && MOD === 'editor' && !!nor.user && !esteValidator() && creatDeDorin(x);
const listaSterg = (D, tip) => tip === 'p' ? D.proiecte : tip === 't' ? D.sarcini : tip === 'r' ? D.registre.intrari : D.registre.verificari;   // r = înregistrare, v = verificare
const elementSterg = (tip, id) => listaSterg(S, tip).find(x => x.id === id);
function cereStergere(tip, id, extra) {
  modifica(S => { const x = listaSterg(S, tip).find(y => y.id === id); if (x) x.stergere = Object.assign({ de: emailMeu(), nume: numeEditor(emailMeu()), la: acum() }, extra || {}); });
}
async function cereStergereReg(tip, x, motiv) {             // înregistrare ('r') sau verificare ('v') din registre
  if (x.stergere) { toast(`Ștergerea e deja cerută; așteaptă răspunsul lui ${numeDorin()}.`); return false; }
  const r = await intreaba(tip === 'r' ? `Ștergi nr. ${x.nr} din registru?` : 'Ștergi verificarea?', `<p>${motiv || (tip === 'r' ? 'Înregistrarea a fost făcută' : 'Verificarea a fost adăugată')} de ${esc(numeDorin())}, deci se șterge doar cu aprobarea lui. Îi trimit cererea de ștergere a ${esc(ceSeSterge(tip, x))}?</p>`,
    [['da', 'Trimite cererea', 'pri'], ['nu', 'Renunță']]);
  if (r !== 'da') return false;
  cereStergere(tip, x.id);
  toast(`Am trimis cererea. ${tip === 'r' ? 'Înregistrarea' : 'Verificarea'} se șterge după ce o aprobă ${numeDorin()}.`, '', ['Anulează', anuleaza]);
  return true;
}
const momentAut = iso => { const d = iso ? new Date(iso) : null; if (!d || isNaN(d)) return ''; const z = n => String(n).padStart(2, '0'); return `${z(d.getDate())}.${z(d.getMonth() + 1)}.${d.getFullYear()}, ${z(d.getHours())}:${z(d.getMinutes())}`; };
function linieAutor(x, ce) {                                // „Înregistrată de Ciprian · 09.12.2026, 16:20 · modificată ultima dată de Elena …”
  const a = `${ce} de <b>${esc(numeEditor(x.creatDe || VALIDATORI[0]))}</b>${x.creatLa ? ' · ' + momentAut(x.creatLa) : ''}`;
  const m = x.modificatDe ? ` · modificată ultima dată de <b>${esc(numeEditor(x.modificatDe))}</b>${x.modificatLa ? ' · ' + momentAut(x.modificatLa) : ''}` : '';
  return `<p class="aut">${a}${m}</p>`;
}
const subAutor = (x, ce) => { const n = esc(numeEditor(x.creatDe || VALIDATORI[0]));
  return `<div class="rsub raut" title="${ce} de ${n}${x.creatLa ? ', ' + momentAut(x.creatLa) : ''}${x.modificatDe ? ` · modificată ultima dată de ${esc(numeEditor(x.modificatDe))}${x.modificatLa ? ', ' + momentAut(x.modificatLa) : ''}` : ''}">de ${n}</div>`; };
async function cereStergereSarcina(t) {
  if (t.stergere) return toast(`Ștergerea sarcinii e deja cerută; așteaptă răspunsul lui ${numeDorin()}.`);
  const r = await intreaba('Ștergi sarcina „' + t.nume + '”?', `<p>Sarcina a fost creată de ${esc(numeDorin())}, deci se șterge doar cu aprobarea lui. Îi trimit cererea de ștergere?</p>`,
    [['da', 'Trimite cererea', 'pri'], ['nu', 'Renunță']]);
  if (r !== 'da') return;
  cereStergere('t', t.id);
  toast(`Am trimis cererea. Sarcina se șterge după ce o aprobă ${numeDorin()}.`, '', ['Anulează', anuleaza]);
}
const cereriStergere = () => !S ? [] : ['p', 't', 'r', 'v'].flatMap(tip => listaSterg(S, tip).filter(x => x.stergere).map(x => ({ tip, x })))
  .sort((a, b) => (a.x.stergere.la || '') < (b.x.stergere.la || '') ? -1 : 1);
function titluSterg(tip, x) {                               // în „De validat”
  if (tip === 'p') return `Proiectul „${esc(x.nume)}”`;
  if (tip === 't') { const p = proiectDupaId(x.proiect); return `Sarcina „${esc(x.nume)}”${p ? ` <small>${esc(p.nume)}</small>` : ''}`; }
  if (tip === 'r') return `Registrul ${esc((REGISTRE[x.reg] || {}).titlu || x.reg)} · nr. ${esc(x.nr)} <small>${esc(x.denumire)}</small>`;
  const e = intrareDupaId(x.intrare); return `Verificarea ${esc(x.verificator)} · ${esc(x.prefix)} ${esc(x.nr)}${e ? ` <small>${esc(e.denumire)}</small>` : ''}`;
}
function ceSeSterge(tip, x) {                               // „proiectului, împreună cu cele 3 sarcini” etc.
  if (tip === 't') return 'sarcinii';
  if (tip === 'r') { const n = verifIntrare(x.id).length; return `înregistrării nr. ${x.nr} din registrul ${(REGISTRE[x.reg] || {}).titlu || x.reg}` + (n ? `, împreună cu ${n === 1 ? 'verificarea ei' : `cele ${n} verificări ale ei`}` : ''); }
  if (tip === 'v') return `verificării ${x.verificator}${x.referat ? ` (ref. ${x.referat})` : ''} la ${x.prefix} ${x.nr}`;
  const n = sarciniProiect(x.id).length, m = (x.stergere || {}).sarcini;
  return 'proiectului' + (!n ? '' : m === 'pastreaza' ? `; ${n === 1 ? 'sarcina lui rămâne' : `cele ${n} sarcini ale lui rămân`} fără proiect` : `, împreună cu ${n === 1 ? 'sarcina lui' : `cele ${n} sarcini ale lui`}`);
}
const chipSterg = x => x.stergere ? ` <span class="chip xs c-del" title="Ștergere cerută de ${esc(x.stergere.nume || '')}, ${esc(cand(x.stergere.la))}">ștergere cerută</span>` : '';
function notaStergere(tip, x) {
  const c = x.stergere; if (!c) return '';
  return `<div class="del-n"><b>${esc(c.nume || 'Cineva')}</b> cere ștergerea ${esc(ceSeSterge(tip, x))}.<small>${esc(cand(c.la))} · ${esteValidator() ? 'Aprobi sau respingi din butoanele de jos.' : `Așteaptă aprobarea lui ${esc(numeDorin())}.`}</small></div>`;
}
function butoaneStergere(tip, x) {
  const c = x.stergere, a = `data-tip="${tip}" data-id="${x.id}"`;
  if (c && esteValidator()) return `<button class="btn" data-act="stRespinge" ${a}>Respinge</button><button class="btn danger" data-act="stAproba" ${a}>Aprobă ștergerea</button>`;
  if (c) return (c.de || '') === emailMeu() ? `<button class="btn" data-act="stRetrage" ${a}>Retrage cererea</button>` : '';
  if (tip === 'r' || tip === 'v') return `<button class="btn danger" data-act="${tip === 'r' ? 'stergeIntrare' : 'verSterge'}"${protejat(x) ? ` title="${tip === 'r' ? 'Făcută' : 'Adăugată'} de ${esc(numeDorin())}: se șterge doar cu aprobarea lui"` : ''}>Șterge</button>`;
  const titlu = protejat(x) ? ` title="Creat${tip === 't' ? 'ă' : ''} de ${esc(numeDorin())}: se șterge doar cu aprobarea lui"` : '';
  return tip === 'p' ? `<button class="btn danger" data-act="stergeProiect"${titlu}>Șterge proiectul</button>` : `<button class="btn danger" data-act="stergeSarcina"${titlu}>Șterge</button>`;
}
function actStergereDrawer() {                              // nota și butoanele din fișa de editare / fereastra verificării, după orice modificare (și cele venite online)
  const d = ui.drawer, tip = d && !d.nou && { proiect: 'p', sarcina: 't', intrare: 'r' }[d.tip], x = tip && elementSterg(tip, d.id);
  if (x) { const n = $('#delnota'), b = $('#dfdel'); if (n) n.innerHTML = notaStergere(tip, x); if (b) b.innerHTML = butoaneStergere(tip, x); }
  const v = verCtx && verCtx.id && elementSterg('v', verCtx.id);
  if (v) { const n = $('#vdelnota'), b = $('#vfdel'); if (n) n.innerHTML = notaStergere('v', v); if (b) b.innerHTML = butoaneStergere('v', v); }
}
async function aprobaStergere(tip, x) {
  const id = x.id;
  if (tip === 'r') {
    const nv = verifIntrare(id).length;
    if (nv) { const r = await intreaba(`Ștergi nr. ${x.nr} din registru?`, `<p>${esc(x.stergere.nume || 'Cineva')} cere ștergerea ${esc(ceSeSterge('r', x))}.</p>`, [['da', 'Șterge tot', 'danger'], ['nu', 'Renunță']]); if (r !== 'da') return false; }
    modifica(S => { S.registre.intrari = S.registre.intrari.filter(e => e.id !== id); S.registre.verificari = S.registre.verificari.filter(v => v.intrare !== id); });
    if (ui.drawer && ui.drawer.id === id) inchideDrawer(true);
    toast(`Am șters nr. ${x.nr} din registru`, '', ['Anulează', anuleaza]);
    return true;
  }
  if (tip === 'v') {
    const ctx = verCtx && verCtx.id === id ? verCtx : null;
    if (ctx) { inchideModal('ok'); verCtx = null; }
    modifica(S => { S.registre.verificari = S.registre.verificari.filter(v => v.id !== id); });
    toast('Verificare ștearsă', '', ['Anulează', anuleaza]);
    if (ctx && ctx.dinFisa && intrareDupaId(ctx.dinFisa)) { ui.drawer = null; deschideIntrare(ctx.dinFisa); }
    return true;
  }
  if (tip === 'p') {
    const ts = sarciniProiect(id), mod = x.stergere.sarcini === 'pastreaza' ? 'pastreaza' : 'tot';
    const r = await intreaba('Ștergi proiectul „' + x.nume + '”?', `<p>${esc(x.stergere.nume || 'Cineva')} cere ștergerea ${esc(ceSeSterge('p', x))}.</p>`, [['da', 'Șterge proiectul', 'danger'], ['nu', 'Renunță']]);
    if (r !== 'da') return false;
    modifica(S => {
      S.proiecte = S.proiecte.filter(p => p.id !== id);
      if (mod === 'tot') S.sarcini = S.sarcini.filter(t => t.proiect !== id); else S.sarcini.forEach(t => { if (t.proiect === id) t.proiect = ''; });
    });
  } else modifica(S => { S.sarcini = S.sarcini.filter(t => t.id !== id); });
  if (ui.drawer && ui.drawer.id === id) inchideDrawer(true);
  toast(tip === 'p' ? 'Proiectul a fost șters' : 'Sarcina a fost ștearsă', '', ['Anulează', anuleaza]);
  return true;
}
async function decideStergere(el, ce) {                     // ce: 'aproba' | 'respinge' (Dorin) | 'retrage' (cine a cerut)
  const tip = el.dataset.tip, id = el.dataset.id, panou = !!el.closest('#modal .vl'), x = elementSterg(tip, id);
  if (!x || !x.stergere) { toast('Cererea de ștergere nu mai există.'); if (panou) deschideValidari(); return; }
  if (ce !== 'retrage' && !esteValidator()) return;
  if (ce === 'retrage' && (x.stergere.de || '') !== emailMeu()) return;
  if (ce === 'aproba') await aprobaStergere(tip, x);
  else {
    modifica(S => { const y = listaSterg(S, tip).find(z => z.id === id); if (y) delete y.stergere; });
    toast(ce === 'respinge' ? 'Am respins cererea de ștergere.' : 'Am retras cererea de ștergere.');
  }
  if (panou) deschideValidari();
}
function adaugaRapid(inp) {
  const nume = inp.value.trim(); if (!nume || !ui.drawer) return;
  const pid = ui.drawer.id;
  modifica(S => S.sarcini.push({ id: uid('t'), nume, proiect: pid, cat: '', ...prioPentru(pid, ''), stare: 'Neînceput', inceput: '', termen: '', ore: '', obs: '' }));
  inp.value = ''; inp.focus();
}

/* ---------- mai multe sarcini deodată (ex. copiate din Google Keep) ---------- */
function deschideBulk() {
  const pid = ui.fs.proiect && ui.fs.proiect !== '-' ? ui.fs.proiect : '';
  mesaj('Adaugă mai multe sarcini', `
    <p class="mut">Lipește lista (de exemplu din Google Keep): fiecare rând devine o sarcină. Bulinele și bifele de la început se șterg singure.</p>
    <form class="f" id="bulkf" onsubmit="return false">
      <textarea class="in" id="bulktxt" rows="8" placeholder="De pregătit PAC&#10;De pregătit avize&#10;Cerere AC"></textarea>
      <div class="r2"><div><label>Proiect</label><select class="in" id="bulkp">${optiuniProiecte(pid)}</select></div>
        <div><label>Categorie</label><select class="in" id="bulkc">${optiuni(S.liste.categorii, '', '—')}</select></div></div>
    </form>`, [['ok', 'Adaugă sarcinile', 'pri'], ['nu', 'Renunță']]).then(r => {
    if (r !== 'ok') return;
    const linii = ($('#bulktxt').value || '').split(/\r?\n/).map(l => l.replace(/^\s*(?:[-*•○●◦☐☑✔✓]|\[[ xX]?\])\s*/, '').trim()).filter(Boolean);
    if (!linii.length) return toast('Nu am găsit niciun rând.', 'err');
    const p = $('#bulkp').value, c = $('#bulkc').value;
    modifica(S => linii.forEach(n => S.sarcini.push({ id: uid('t'), nume: n, proiect: p, cat: c, ...prioPentru(p, ''), stare: 'Neînceput', inceput: '', termen: '', ore: '', obs: '' })));
    toast(`Am adăugat ${linii.length} ${linii.length === 1 ? 'sarcină' : 'sarcini'}`);
  });
  setTimeout(() => { const t = $('#bulktxt'); if (t) t.focus(); }, 30);
}

/* =====================================================================
   WHATSAPP — mesaj text cu raportul proiectului
   ===================================================================== */
function normTel(s) {
  let t = (s || '').replace(/[\s\-.()\/]/g, '');
  if (!t) return '';
  if (t.startsWith('+')) t = t.slice(1); else if (t.startsWith('00')) t = t.slice(2); else if (/^0\d{9}$/.test(t)) t = '4' + t;
  return /^\d{10,15}$/.test(t) ? t : null;
}
function zileText(z) { return z === 0 ? 'azi' : z < 0 ? `întârziată ${-z} ${-z === 1 ? 'zi' : 'zile'}` : `în ${z} ${z === 1 ? 'zi' : 'zile'}`; }
function textWA(p, o) {
  const c = calcP(p), a = azi(), ts = sarciniProiect(p.id), L = [];
  const curat = s => String(s || '').replace(/\s*\n\s*/g, ' ').trim();
  const [y, m, d] = a.split('-').map(Number);
  L.push(`*Raport proiect: ${p.nume}*${p.cod ? ` (${p.cod})` : ''}`);
  L.push(`_Situația la ${d} ${LUNI[m - 1]} ${y}_`);
  L.push('');
  if (p.loc) L.push(`Localitate: ${p.loc}`);
  if (p.faza) L.push(`Fază: ${p.faza}`);
  L.push(`Situație: ${c.sit}`);
  if (c.prog != null) L.push(`Progres: ${pct(c.prog)}${c.fin + c.desch ? ` (${c.fin} din ${c.fin + c.desch} sarcini finalizate)` : ''}`);
  if (p.termen) L.push(`Termen final: ${fmt(p.termen)}${c.zr < 0 ? ` (depășit cu ${-c.zr} ${-c.zr === 1 ? 'zi' : 'zile'})` : ` (${c.zr === 0 ? 'azi' : 'mai sunt ' + c.zr + (c.zr === 1 ? ' zi' : ' zile')})`}`);
  if (c.urm) L.push(`Următorul termen: ${fmt(c.urm)}`);
  const av = ts.filter(t => eAviz(t));
  if (av.length) {
    L.push(''); L.push(`*Avize și autorizații (${av.filter(obtinut).length} din ${av.length} obținute):*`);
    for (const t of av) {
      L.push(`${gata(t) ? '✓' : '•'} ${t.nume} — ${stadiuTxt(t.aviz)}${!gata(t) && t.termen ? `, termen ${fmt(t.termen)} (${zileText(dif(a, t.termen))})` : ''}`);
      if (o.obsT && t.obs) L.push(`   _${curat(t.obs)}_`);
    }
  }
  const sp = ts.filter(eSpec);
  if (sp.length) {
    L.push(''); L.push(`*Specialități (${sp.filter(gata).length} din ${sp.length} finalizate, progres ${procentSpecii(sp)}%):*`);
    for (const t of sp) {
      L.push(`${gata(t) ? '✓' : '•'} ${t.nume} — ${stadiuTxt(t.spec)}${gata(t) ? '' : `, ${procentSpec(t)}%`}${t.resp ? ` (${t.resp})` : ''}${!gata(t) && t.termen ? `, termen ${fmt(t.termen)}` : ''}`);
      if (o.obsT && t.obs) L.push(`   _${curat(t.obs)}_`);
    }
  }
  const desch = dupaTermen().filter(t => t.proiect === p.id && !inFlux(t));
  L.push('');
  L.push(`*Sarcini deschise (${desch.length}):*`);
  if (!desch.length) L.push('• nicio sarcină deschisă');
  for (const t of desch) {
    const x = [];
    if (t.stare !== 'Neînceput') x.push(t.stare.toLowerCase());
    if (t.termen) x.push(`termen ${fmt(t.termen)} (${zileText(dif(a, t.termen))})`);
    L.push(`• ${t.nume}${x.length ? ' — ' + x.join(', ') : ''}`);
    if (o.obsT && t.obs) L.push(`   _${curat(t.obs)}_`);
  }
  const fin = ts.filter(t => t.stare === 'Finalizat' && !inFlux(t));
  if (o.fin && fin.length) {
    L.push(''); L.push(`*Sarcini finalizate (${fin.length}):*`);
    for (const t of fin) { L.push(`✓ ${t.nume}${t.fin ? ` (${fmt(t.fin)})` : ''}`); if (o.obsT && t.obs) L.push(`   _${curat(t.obs)}_`); }
  }
  if (o.obsP && p.obs) { L.push(''); L.push(`*Observații:* ${curat(p.obs)}`); }
  const sem = [S.setari.autor, S.setari.firma].filter(Boolean).join(', ');
  if (sem) { L.push(''); L.push(`— ${sem}`); }
  return L.join('\n');
}
let wa = null;
function deschideWA(pid) {
  const p = proiectDupaId(pid); if (!p) return;
  wa = { pid, fin: false, obsT: false, obsP: true };
  const prim = S.setari.waMod === 'web' ? 'web' : 'app';
  intreaba('Trimite pe WhatsApp', `
    <p class="mut">${esc(p.nume)}: mesajul se deschide în WhatsApp gata scris. Cu număr de telefon se deschide direct conversația; fără număr, alegi tu contactul. Apoi apeși Trimite.</p>
    <div class="f">
      <label>Telefon WhatsApp</label><input class="in" id="watel" value="${esc(p.tel)}" placeholder="ex. 0745 123 456 (gol = alegi contactul în WhatsApp)">
      <div class="waopt">
        <label class="tgl"><input type="checkbox" id="waobsp" data-chg="waOpt" checked>Observațiile proiectului</label>
        <label class="tgl"><input type="checkbox" id="wafin" data-chg="waOpt">Sarcinile finalizate</label>
        <label class="tgl"><input type="checkbox" id="waobs" data-chg="waOpt">Observațiile sarcinilor</label></div>
      <label>Mesaj (îl poți modifica înainte de trimitere)</label><textarea class="in" id="watxt" rows="13">${esc(textWA(p, wa))}</textarea>
    </div>
    <p class="hint">Prin link, WhatsApp primește doar text, nu și fișiere. Dacă vrei să trimiți și PDF-ul, salvează-l cu „Raport PDF” și trage fișierul în conversație.</p>
    <div class="acts wa-acts"><button class="btn ${prim === 'app' ? 'pri' : ''}" data-act="waTrimite" data-m="app">${ICON.wa}Deschide în WhatsApp</button>
      <button class="btn ${prim === 'web' ? 'pri' : ''}" data-act="waTrimite" data-m="web">WhatsApp Web</button>
      <button class="btn" data-act="waCopiaza">Copiază textul</button><span class="sp"></span><button class="btn ghost" data-modal="nu">Închide</button></div>`, [], 'lat');
}
function waOptiuni() {
  if (!wa) return;
  if (wa.om) { $('#watxt').value = textOm(wa.om, { int: !!($('#waint') || {}).checked, obs: $('#waobs').checked }); return; }
  const p = proiectDupaId(wa.pid); if (!p) return;
  wa.fin = $('#wafin').checked; wa.obsT = $('#waobs').checked; wa.obsP = $('#waobsp').checked;
  $('#watxt').value = textWA(p, wa);
}
function waTrimite(el) {
  if (!wa) return;
  const p = proiectDupaId(wa.pid), telRaw = $('#watel').value.trim(), tel = normTel(telRaw), txt = $('#watxt').value.trim(), mod = el.dataset.m;
  if (tel === null) { $('#watel').classList.add('bad'); return toast('Numărul de telefon nu pare valid (ex. 0745 123 456).', 'err'); }
  if (!txt) return toast('Mesajul e gol.', 'err');
  const t = encodeURIComponent(txt);
  const url = mod === 'app' ? `whatsapp://send?${tel ? 'phone=' + tel + '&' : ''}text=${t}`
    : tel ? `https://web.whatsapp.com/send?phone=${tel}&text=${t}` : `https://wa.me/?text=${t}`;
  if (mod === 'app') { const a = document.createElement('a'); a.href = url; document.body.appendChild(a); a.click(); a.remove(); }
  else window.open(url, '_blank', 'noopener');
  const pid = wa.pid, om = wa.om;
  inchideModal('trimis'); wa = null;
  if (om) modifica(S => { scrieOm(S, om, { tel: telRaw, scris: azi() }); S.setari.waMod = mod; });
  else if (telRaw !== (p.tel || '') || S.setari.waMod !== mod) modifica(S => { const x = S.proiecte.find(q => q.id === pid); if (x) x.tel = telRaw; S.setari.waMod = mod; });
  toast(mod === 'app' ? 'Am deschis WhatsApp. Dacă nu apare nimic, încearcă „WhatsApp Web”.' : 'Am deschis WhatsApp Web');
}
async function waCopiaza() {
  const txt = $('#watxt').value;
  try { await navigator.clipboard.writeText(txt); }
  catch (e) { const ta = $('#watxt'); ta.select(); document.execCommand('copy'); }
  toast('Textul a fost copiat. Îl poți lipi în orice conversație (Ctrl+V).');
}

/* =====================================================================
   CALENDAR (dublu-click din Excel → aici click pe câmpul de dată)
   ===================================================================== */
let cal = null;
function deschideCal(inp) {
  const v = parseData(inp.value); const b = v || azi();
  cal = { inp, luna: b.slice(0, 8) + '01' }; renderCal();
}
function inchideCal() { cal = null; const c = $('#cal'); if (c) { c.hidden = true; c.innerHTML = ''; } }
function renderCal() {
  const box = $('#cal'); if (!cal) return;
  const [y, m] = cal.luna.split('-').map(Number), a = azi();
  const sel = parseData(cal.inp.value);
  const start = plus(cal.luna, -((zs(cal.luna) + 6) % 7));
  let g = '';
  for (let i = 0; i < 42; i++) {
    const d = plus(start, i), w = zs(d), c = [];
    if (+d.slice(5, 7) !== m) c.push('o'); else if (w === 0 || w === 6) c.push('we');
    if (d === a) c.push('t'); if (d === sel) c.push('s');
    g += `<button type="button" class="${c.join(' ')}" data-cal="zi" data-d="${d}">${+d.slice(8)}</button>`;
  }
  box.innerHTML = `<div class="cal-h"><button type="button" data-cal="prev" title="Luna anterioară">◄</button><span>${LUNI[m - 1]} ${y}</span><button type="button" data-cal="next" title="Luna următoare">►</button></div>
    <div class="cal-w">${'LMMJVSD'.split('').map((z, i) => `<span class="${i > 4 ? 'we' : ''}">${z}</span>`).join('')}</div><div class="cal-g">${g}</div>
    <div class="cal-f"><button type="button" class="pri" data-cal="azi">Azi</button><button type="button" data-cal="sterge">Șterge</button><button type="button" data-cal="inchide">Închide</button></div>`;
  box.hidden = false;
  const r = cal.inp.getBoundingClientRect(), h = box.offsetHeight, w = box.offsetWidth;
  let top = r.bottom + 4; if (top + h > innerHeight - 8) top = Math.max(8, r.top - h - 4);
  box.style.top = top + 'px'; box.style.left = Math.max(8, Math.min(r.left, innerWidth - w - 8)) + 'px';
}
function alegeData(d) {
  const inp = cal.inp; inp.value = d ? fmt(d) : ''; inp.classList.remove('bad');
  inchideCal();
  inp.dispatchEvent(new Event('input', { bubbles: true }));
  inp.dispatchEvent(new Event('change', { bubbles: true }));
}

/* =====================================================================
   MODAL + TOAST
   ===================================================================== */
let modalRez = null;
function intreaba(titlu, corp, butoane, cls) {
  return new Promise(res => {
    if (modalRez) modalRez(null);
    modalRez = res;
    const m = $('#modal'); m.hidden = false;
    m.innerHTML = `<div class="mb ${cls || ''}" role="dialog"><h3>${esc(titlu)}</h3>${corp}${butoane.length ? `<div class="acts">${butoane.map(([v, t, c]) => `<button class="btn ${c || ''}" data-modal="${v}">${t}</button>`).join('')}</div>` : ''}</div>`;
    const p = m.querySelector('.btn.pri') || m.querySelector('.btn'); if (p && !m.querySelector('textarea, input')) p.focus();
  });
}
const mesaj = (titlu, corp, butoane) => intreaba(titlu, corp, butoane || [['ok', 'Am înțeles', 'pri']]);
function inchideModal(v) { const m = $('#modal'); const r = modalRez; modalRez = null; wa = null; if (v !== 'ok') sabCtx = null; m.hidden = true; if (r) r(v); setTimeout(() => { if (!modalRez) m.innerHTML = ''; }, 0); }
function toast(text, tip, actiune) {
  const box = $('#toast'), el = document.createElement('div');
  el.className = 'ts ' + (tip || '');
  el.innerHTML = `<span>${esc(text)}</span>`;
  if (actiune) { const b = document.createElement('button'); b.className = 'btn sm'; b.textContent = actiune[0]; b.onclick = () => { el.remove(); actiune[1](); }; el.appendChild(b); }
  box.appendChild(el);
  setTimeout(() => el.remove(), actiune ? 7000 : tip === 'err' ? 5000 : 2600);
}

/* =====================================================================
   EXPORT: Excel (.xlsx scris direct, fără biblioteci), JSON, PDF
   ===================================================================== */
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(b) { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function zip(files, mime) {
  const enc = new TextEncoder(), parts = [], cen = []; let off = 0;
  const d = new Date(), dt = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), dd = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  for (const f of files) {
    const nm = enc.encode(f.name), data = typeof f.data === 'string' ? enc.encode(f.data) : f.data, crc = crc32(data);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
    h.setUint16(10, dt, true); h.setUint16(12, dd, true); h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true);
    h.setUint16(26, nm.length, true); h.setUint16(28, 0, true);
    parts.push(new Uint8Array(h.buffer), nm, data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
    c.setUint16(12, dt, true); c.setUint16(14, dd, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true);
    c.setUint16(28, nm.length, true); c.setUint32(42, off, true);
    cen.push(new Uint8Array(c.buffer), nm);
    off += 30 + nm.length + data.length;
  }
  const cs = cen.reduce((s, a) => s + a.length, 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cs, true); e.setUint32(16, off, true);
  return new Blob([...parts, ...cen, new Uint8Array(e.buffer)], { type: mime });
}
const xe = s => String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const colL = i => { let s = ''; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
const serial = iso => (utc(iso) - Date.UTC(1899, 11, 30)) / 864e5;
function foaie(cols, rows) {
  let x = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">';
  x += '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>';
  x += '<cols>' + cols.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c[1]}" customWidth="1"/>`).join('') + '</cols><sheetData>';
  x += '<row r="1">' + cols.map((c, i) => `<c r="${colL(i)}1" t="inlineStr" s="1"><is><t>${xe(c[0])}</t></is></c>`).join('') + '</row>';
  rows.forEach((r, ri) => {
    x += `<row r="${ri + 2}">`;
    r.forEach((v, ci) => {
      if (v == null || v === '') return;
      const ref = colL(ci) + (ri + 2), tip = cols[ci][2];
      if (tip === 'd' && /^\d{4}-\d{2}-\d{2}$/.test(v)) x += `<c r="${ref}" s="2"><v>${serial(v)}</v></c>`;
      else if (tip === 'd') x += `<c r="${ref}" t="inlineStr" s="0"><is><t>${xe(v)}</t></is></c>`;
      else if (tip === 'p') x += `<c r="${ref}" s="3"><v>${v}</v></c>`;
      else if (typeof v === 'number') x += `<c r="${ref}" s="0"><v>${v}</v></c>`;
      else x += `<c r="${ref}" t="inlineStr" s="4"><is><t xml:space="preserve">${xe(v)}</t></is></c>`;
    });
    x += '</row>';
  });
  return x + `</sheetData><autoFilter ref="A1:${colL(cols.length - 1)}${rows.length + 1}"/><pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/></worksheet>`;
}
function xlsxBlob() {
  const P = [['Cod', 10], ['Proiect', 30], ['Beneficiar', 24], ['Localitate', 14], ['Telefon', 14], ['Fază', 24], ['Prioritate', 11], ['Început', 12, 'd'], ['Termen final', 12, 'd'], ['Zile rămase', 11], ['Deschise', 9], ['Finalizate', 10], ['Progres', 9, 'p'], ['Următorul termen', 15, 'd'], ['Situație', 12], ['Sarcini aferente', 46], ['Observații', 46]];
  const prs = S.proiecte.map(p => { const c = calcP(p); return [p.cod, p.nume, p.benef, p.loc, p.tel, p.faza, p.prio, p.inceput, p.termen, c.zr, c.desch, c.fin, c.prog, c.urm, c.sit, c.lista.map(t => '○ ' + t.nume).join('\n'), p.obs]; });
  const T = [['✔', 4], ['Sarcină', 40], ['Proiect', 28], ['Categorie', 20], ['Prioritate', 11], ['Stare', 13], ['Stadiu (aviz / specialitate)', 16], ['Responsabil', 18], ['Progres', 10, 'p'], ['Început', 12, 'd'], ['Termen', 12, 'd'], ['Zile rămase', 11], ['Ore est.', 9], ['Semnal', 11], ['Observații', 60]];
  const trs = S.sarcini.map(t => [t.stare === 'Finalizat' ? '✔' : '○', t.nume, numeProiect(t.proiect), t.cat, t.prio, t.stare, flux(t) ? stadiuTxt(t[flux(t).k]) : '', t.resp || '', progresT(t) / 100, t.inceput, t.termen, zileRamase(t), t.ore === '' ? '' : +t.ore, semnal(t), t.obs]);
  const dd = x => x && /^\d{4}-\d{2}-\d{2}$/.test(x) ? x : '';
  const RC = [['Nr.', 8], ['Data', 12, 'd'], ['Data (text)', 10], ['Nr. contract / data', 20], ['Denumire proiect', 50], ['Beneficiar', 30], ['Amplasament / localitate', 22], ['Fază', 14], ['Observații', 22], ['Dovadă OAR', 14], ['Nr. P.V.', 10], ['Data predării', 13], ['Verificări', 50]];
  const regRows = reg => intrariReg(reg).map(e => [e.nr, dd(e.data), e.dataTxt, e.contract, e.denumire, e.benef, e.ampl, e.faza, e.obs, e.oar, e.pv, e.dataPred, verifIntrare(e.id).map(v => `${v.verificator} · ref. ${v.referat} · ${v.data ? fmt(v.data) : ''} · ${achTxt(v)}`).join('\n')]);
  const VC = [['Verificator', 16], ['Prefix', 7], ['Nr. proiect', 10], ['Denumire proiect', 46], ['Beneficiar', 28], ['Nr. referat', 11], ['Data verificării', 13, 'd'], ['Fază', 14], ['Cerințe / amplasament', 18], ['Achitat', 9], ['Data achitării', 13], ['Observații', 40]];
  const vrs = S.registre.verificari.map(v => { const e = intrareDupaId(v.intrare); return [v.verificator, v.prefix, v.nr, e ? e.denumire : v.den, e ? e.benef : v.ben, v.referat, dd(v.data), v.faza, v.det, v.achitat, /^\d{4}-/.test(v.dataAchitare) ? fmt(v.dataAchitare) : v.dataAchitare, v.obs]; });
  const foi = [['Proiecte', P, prs], ['Sarcini', T, trs], ['Registru HH Architects', RC, regRows('HH')], ['Registru Ideal Proiect', RC, regRows('IP')], ['Registru Arhis Design', RC, regRows('AD')], ['Verificări', VC, vrs]];
  const ns = 'xmlns="http://schemas.openxmlformats.org/package/2006/relationships"';
  const fisiere = [
    { name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' + foi.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('') + '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>' },
    { name: '_rels/.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships ${ns}><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
    { name: 'xl/workbook.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${foi.map(([n], i) => `<sheet name="${xe(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets><definedNames>${foi.map(([n, c, r], i) => `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${xe(n)}'!$A$1:$${colL(c.length - 1)}$${r.length + 1}</definedName>`).join('')}</definedNames></workbook>` },
    { name: 'xl/_rels/workbook.xml.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships ${ns}>${foi.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${foi.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>` },
    { name: 'xl/styles.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd.mm.yyyy"/></numFmts><fonts count="2"><font><sz val="10"/><name val="Arial"/></font><font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Arial"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF262626"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top"/></xf><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center"/></xf><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="center" vertical="top"/></xf><xf numFmtId="9" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>' },
    ...foi.map(([, c, r], i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, data: foaie(c, r) }))
  ];
  return zip(fisiere, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
}
function descarca(blob, nume) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nume;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}
async function exportXlsx() {
  const nume = 'Proiecte HH - export ' + azi() + '.xlsx', blob = xlsxBlob();
  if (st.perm === 'granted') {
    try { await scrie(st.dir, nume, blob); return toast('Am salvat „' + nume + '” în folderul „' + st.dir.name + '”'); }
    catch (e) { console.warn(e); }
  }
  descarca(blob, nume); toast('Am descărcat „' + nume + '”');
}
function exportJson() { descarca(new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' }), 'Proiecte HH - copie ' + azi() + '.json'); }
function importJson() {
  const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json';
  i.onchange = async () => {
    const f = i.files[0]; if (!f) return;
    let d; try { d = normalizeaza(JSON.parse(await f.text())); } catch (e) { return mesaj('Copia nu poate fi încărcată', `<p>${esc(e.message)}</p>`); }
    const r = await intreaba('Înlocuiești datele actuale?', `<p>Copia „${esc(f.name)}” are ${d.proiecte.length} proiecte și ${d.sarcini.length} sarcini. Datele actuale (${S.proiecte.length} proiecte, ${S.sarcini.length} sarcini) vor fi înlocuite${st.perm === 'granted' ? '; păstrez o copie a lor în folderul „backup”' : ''}.</p>`, [['da', 'Înlocuiește', 'pri'], ['nu', 'Renunță']]);
    if (r !== 'da') return;
    if (st.perm === 'granted') { try { await scrieBackup('Project HQ - inainte de import ' + azi() + '.json', JSON.stringify(S, null, 1)); } catch (e) { console.warn(e); } }
    modifica(s => { Object.keys(s).forEach(k => delete s[k]); Object.assign(s, d); });
    toast('Datele au fost încărcate din copie');
  };
  i.click();
}
let titluVechi = null;
function pregatesteTiparire() {
  if (ui.view !== 'raport') { ui.view = 'raport'; render(); }
  titluVechi = document.title;
  const p = ui.raportP ? proiectDupaId(ui.raportP) : null;
  document.title = (p ? 'Raport ' + [p.cod, p.nume].filter(Boolean).join(' ') + ' ' + azi() : 'Raport status proiecte ' + azi()).replace(/[\\/:*?"<>|]/g, '-');
}
function tipareste() { pregatesteTiparire(); setTimeout(() => window.print(), 60); }

/* =====================================================================
   EVENIMENTE
   ===================================================================== */

/* ---------------- căutare rapidă (Ctrl+K): proiecte, sarcini, înregistrări, verificări ---------------- */
const ck = { r: [], i: 0 };
const poateCauta = () => !!S && MOD !== 'anon' && MOD !== 'colab';
function cautareRapida() {
  if (!poateCauta()) return;
  if (ui.drawer) { if (ui.drawer.dirty) return inchideDrawer(); inchideDrawer(true); }
  intreaba('Caută', `<label class="srch ck-q">${ICON.cauta}<input class="in" id="ckq" placeholder="Proiect, cod, sarcină, responsabil, nr. înregistrare, beneficiar…" autocomplete="off"></label><div id="ckr" class="ck-r"></div><p class="ck-h"><kbd>↑</kbd> <kbd>↓</kbd> alegi · <kbd>Enter</kbd> deschizi · <kbd>Esc</kbd> închizi</p>`, [], 'cautq');
  const q = $('#ckq'); ck.i = 0; ckCauta(''); q.focus();
  q.addEventListener('input', () => { ck.i = 0; ckCauta(q.value); });
  q.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); if (ck.r.length) { ck.i = (ck.i + (e.key === 'ArrowDown' ? 1 : -1) + ck.r.length) % ck.r.length; ckArata(); } }
    else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); ckDeschide(ck.i); }
  });
}
function ckCauta(text) {
  const cuv = cheieText(text || '').split(' ').filter(Boolean), r = [];
  const potriveste = (...campuri) => { const t = ' ' + cheieText(campuri.filter(Boolean).join(' ')); return cuv.every(c => t.includes(' ' + c) || t.includes(c)); };
  const scor = (x, prim) => cuv.length && cheieText(prim || '').startsWith(cuv[0]) ? 0 : 1;
  if (!cuv.length) {                                   // fără text: proiectele active, cele mai recente primele
    for (const p of S.proiecte.filter(p => p.faza !== 'Finalizat').slice(-8).reverse()) r.push({ tip: 'p', id: p.id, t: (p.cod ? p.cod + ' · ' : '') + p.nume, s: [p.loc, p.benef, p.faza].filter(Boolean).join(' · '), o: 0 });
  } else {
    for (const p of S.proiecte) if (potriveste(p.cod, p.nume, p.loc, p.benef, p.faza, p.obs)) r.push({ tip: 'p', id: p.id, t: (p.cod ? p.cod + ' · ' : '') + p.nume, s: [p.loc, p.benef, p.faza].filter(Boolean).join(' · '), o: scor(p, p.cod) && scor(p, p.nume) });
    for (const t of S.sarcini) { const pr = proiectDupaId(t.proiect); if (potriveste(t.nume, t.resp, t.cat, t.obs, pr && pr.cod, pr && pr.nume)) r.push({ tip: 't', id: t.id, t: t.nume, s: [pr ? (pr.cod ? pr.cod + ' ' : '') + pr.nume : 'fără proiect', t.resp, t.stare, t.termen && t.stare !== 'Finalizat' ? 'termen ' + fmt(t.termen) : ''].filter(Boolean).join(' · '), o: 2 + scor(t, t.nume) }); }
    if (!RO) {
      for (const e of S.registre.intrari) if (potriveste(e.reg + e.nr, e.reg + ' ' + e.nr, e.contract, e.denumire, e.benef, e.ampl, e.faza)) r.push({ tip: 'r', id: e.id, t: `${e.reg} ${e.nr} · ${e.denumire || ''}`, s: [e.benef, e.ampl, e.faza, e.data ? fmt(e.data) : e.dataTxt].filter(Boolean).join(' · '), o: 4 });
      for (const v of S.registre.verificari) if (potriveste(v.verificator, v.prefix + v.nr, v.den, v.ben, v.referat, v.det)) r.push({ tip: 'v', id: v.id, t: `Verificare ${v.verificator || ''} · ${v.den || ''}`, s: [v.prefix + ' ' + v.nr, v.referat ? 'referat ' + v.referat : '', v.achitat === 'DA' ? 'achitat' : 'neachitat'].filter(Boolean).join(' · '), o: 5 });
    }
    r.sort((a, b) => a.o - b.o);
  }
  ck.r = r.slice(0, 40); ckArata(cuv.length);
}
const CK_TIP = { p: 'Proiect', t: 'Sarcină', r: 'Registru', v: 'Verificare' };
function ckArata(cuText) {
  const box = $('#ckr'); if (!box) return;
  box.innerHTML = ck.r.length ? ck.r.map((x, i) => `<button class="ck-i ${i === ck.i ? 'on' : ''}" data-ck="${i}"><span class="ck-t">${CK_TIP[x.tip]}</span><span class="ck-n"><b>${esc(x.t)}</b><small>${esc(x.s)}</small></span></button>`).join('')
    : `<div class="ck-gol">${cuText === 0 ? 'Scrie ce cauți.' : 'Nu am găsit nimic.'}</div>`;
  const on = box.querySelector('.ck-i.on'); if (on) on.scrollIntoView({ block: 'nearest' });
}
function ckDeschide(i) {
  const x = ck.r[i]; if (!x) return;
  inchideModal(null);
  if (x.tip === 'p') return deschideFisa(x.id);
  if (x.tip === 't') return deschideFisaT(x.id);
  if (x.tip === 'r') { ui.view = 'registre'; render(); return deschideIntrare(x.id); }
  if (x.tip === 'v') { ui.view = 'registre'; ui.reg = 'VER'; render(); return deschideVerif(x.id); }
}
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-ck]'); if (b) { e.preventDefault(); ckDeschide(+b.dataset.ck); } });

const ACT = {
  exportIcs: () => exportIcs(),
  cautare: () => cautareRapida(),
  deschideFolder: el => deschideFolder(el.dataset.v || ''),
  copiazaCale: el => { const v = el.dataset.v || ''; (navigator.clipboard ? navigator.clipboard.writeText(v) : Promise.reject()).then(() => toast('Am copiat calea. Lipește-o în bara de adrese din Explorer (Ctrl+V).'), () => intreaba('Calea documentului', `<input class="in" value="${esc(v)}" readonly onfocus="this.select()">`, [['ok', 'Închide', 'pri']])); },
  go: el => { if (ui.drawer && ui.drawer.dirty) return inchideDrawer(); ui.view = el.dataset.v; if (el.dataset.f) { ui.fs.stare = el.dataset.f; ui.fs.q = ''; ui.fs.proiect = ''; } if (el.dataset.p) { ui.fs.proiect = el.dataset.p; ui.fs.stare = 'toate'; ui.fs.q = ''; } if (el.dataset.q != null) ui.fs.q = el.dataset.q; if (ui.drawer) inchideDrawer(true); render(); $('#main').scrollTop = 0; },
  openP: el => deschideProiect(el.dataset.id),
  openT: el => { if (ui.drawer && ui.drawer.dirty) return toast('Salvează sau anulează întâi modificările din formular.', 'err'); deschideSarcina(el.dataset.id); },
  nouP: () => deschideProiect(null),
  actNou: () => deschideSarcina(null, Object.assign({ nume: ACT_TIP.CU, cat: S.setari.catAvize || '', stare: 'Finalizat', actTip: 'CU' }, S.setari.catAvize ? { aviz: 'obținut' } : {})),
  actLuni: el => {
    const f = $('#frm'), e = parseData(f.elements.actEmis.value);
    if (!e) { f.elements.actEmis.focus(); return toast('Scrie întâi data emiterii.', 'err'); }
    f.elements.actVal.value = fmt(plusLuni(e, +el.dataset.n)); f.elements.actVal.classList.remove('bad'); if (ui.drawer) ui.drawer.dirty = true; actNotaNoua();
  },
  nouT: el => deschideSarcina(null, { proiect: el && el.dataset && el.dataset.p ? el.dataset.p : ui.fs.proiect && ui.fs.proiect !== '-' ? ui.fs.proiect : '' }),
  toggleFin: el => toggleFinalizat(el.dataset.id),
  fixeaza: el => modifica(S => { const x = S[el.dataset.tip === 'p' ? 'proiecte' : 'sarcini'].find(y => y.id === el.dataset.id); if (!x) return; if (x.fixat) delete x.fixat; else x.fixat = true; }),
  delT: el => {
    const t = S.sarcini.find(x => x.id === el.dataset.id); if (!t) return;
    if (protejat(t)) return cereStergereSarcina(t);
    modifica(S => { S.sarcini = S.sarcini.filter(x => x.id !== t.id); });
    toast(`Am șters „${t.nume.length > 40 ? t.nume.slice(0, 40) + '…' : t.nume}”`, '', ['Anulează', anuleaza]);
  },
  grupToggle: el => { ui.restranse = ui.restranse || {}; const g = el.dataset.g; if (ui.restranse[g]) delete ui.restranse[g]; else ui.restranse[g] = 1; render(); },
  grupTot: el => { ui.restranse = {}; if (el.dataset.v === '1') { S.proiecte.forEach(p => { ui.restranse[p.id] = 1; }); ui.restranse['-'] = 1; } render(); },
  inchide: () => inchideDrawer(), salveaza: () => salveazaDrawer(),
  stergeProiect, stergeSarcina, duplica, bulk: deschideBulk,
  sort: el => { const v = el.dataset.view, k = el.dataset.k, s = ui.sort[v]; ui.sort[v] = !s || s.k !== k ? { k, d: 1 } : s.d > 0 ? { k, d: -1 } : null; render(); },
  fs: el => { ui.fs.stare = el.dataset.v; render(); },
  fsReset: () => { ui.fs.q = ''; ui.fs.proiect = ''; ui.fs.stare = 'deschise'; render(); },
  fpReset: () => { ui.fp.q = ''; ui.fp.f = 'active'; render(); },
  panouResp: () => { ui.pResp = ''; render(); },
  pExt: el => { ui.pext = ui.pext || {}; const k = el.dataset.k; if (ui.pext[k]) delete ui.pext[k]; else ui.pext[k] = true; render(); },
  pDesf: el => { ui.pdesf = ui.pdesf || {}; const id = el.dataset.id; if (ui.pdesf[id]) delete ui.pdesf[id]; else ui.pdesf[id] = true; render(); },
  pDesfTot: el => { ui.pdesf = {}; if (el.dataset.v === '1') for (const r of $$('#main tr[data-act="openP"]')) ui.pdesf[r.dataset.id] = true; render(); },
  fp: el => { ui.fp.f = el.dataset.v; render(); },
  fa: el => { ui.fa.f = el.dataset.v; render(); },
  faReset: () => { ui.fa = { q: '', f: 'toate', faza: '', resp: '' }; render(); },
  folder: () => alegeFolder(), permite: () => permiteAcces(),
  mesaje: () => deschideMesaje(), msgRaspunde: el => msgRaspunde(el), msgCitit: el => msgCitit(el), msgRetrage: el => msgRetrage(el), msgCtx: el => msgCtx(el), msgPermisiune: () => msgPermisiune(),
  msgNou: el => { const panou = !!$('#modal .ml') && !$('#modal').hidden; mesajNou({ pid: el.dataset.p || '', tid: el.dataset.t || '' }).then(() => { if (panou) deschideMesaje(); }); },
  noutati: () => deschideNoutati(), validari: () => deschideValidari(), valAproba: el => valDecide(el, true), valRespinge: el => valDecide(el, false),
  valFisa: el => { inchideModal('ok'); deschideFisaT(el.dataset.id); },
  stAproba: el => decideStergere(el, 'aproba'), stRespinge: el => decideStergere(el, 'respinge'), stRetrage: el => decideStergere(el, 'retrage'),
  stDeschide: el => deschideElement(el.dataset.tip, el.dataset.id),
  colabPropune: el => colabPropune(el), colabAnuleaza: el => colabAnuleaza(el), colabFixeaza: el => colabFixeaza(el), colabNotif: () => colabNotif(), colabFin: () => { colab.fin = !colab.fin; render(); }, nvDeschide: el => nvDeschide(el), nvPermisiune: () => nvPermisiune(),
  cont: () => cont(), reincearca: () => ONLINE ? reincarcaFaraCache() : location.reload(), copiiCloud: () => copiiCloud(), copieDescarca: el => copieDescarca(el),
  salveazaAcum: () => { if (ONLINE) { nor.err = null; nor.pending = true; return scrieCloud(); } st.err = null; st.pending = true; meta.dirty = true; scrieFisier().then(() => { if (st.perm === 'granted' && !st.err) toast('Salvat în „' + FISIER + '”'); }); },
  exportXlsx, exportJson, importJson, print: tipareste, undo: anuleaza,
  progMuta: el => { const { z, s0 } = perioadaProgram(); setare('programStart', z === 'luni' ? plusLuni(s0, +el.dataset.n) : plus(s0, 7 * +el.dataset.n)); },
  progZoom: el => { ui.prog = Object.assign(ui.prog || {}, { zoom: el.dataset.v }); render(); },
  progMod: el => { ui.prog = Object.assign(ui.prog || {}, { mod: el.dataset.v, desf: {} }); render(); },
  progDesf: el => { ui.prog = ui.prog || {}; const d = ui.prog.desf = ui.prog.desf || {}, k = el.dataset.id, acum_ = ui.prog.resp ? d[k] !== false : !!d[k]; d[k] = !acum_; render(); },
  progFd: () => { ui.prog.fd = !ui.prog.fd; ui.prog.fdPuse = {}; render(); },
  progDesfTot: el => { ui.prog = ui.prog || {}; ui.prog.desf = {}; if (el.dataset.v === '1') for (const b of $$('#main [data-act="progDesf"]')) ui.prog.desf[b.dataset.id] = true; else if (ui.prog.resp) for (const b of $$('#main [data-act="progDesf"]')) ui.prog.desf[b.dataset.id] = false; render(); },
  progImplicit: () => { const z = (ui.prog || {}).zoom; setare('programStart', z === 'luni' ? plusLuni(azi().slice(0, 8) + '01', -1) : null); },
  lMuta, lSterge,
  lDesel: el => { ui.lsel[el.dataset.l] = []; render(); },
  lTot: el => { const l = el.dataset.l; ui.lsel[l] = S.liste[l].map((_, i) => i); render(); },
  listaSterge: el => stergeDinLista(el.dataset.l, +el.dataset.i),
  actualizeaza: el => deschideActualizare(el.dataset.l),
  sablon: el => { if (ui.drawer && ui.drawer.dirty) return toast('Salvează întâi modificările proiectului.', 'err'); alegeDinSablon(el.dataset.id); },
  sabAplica, sabToate: () => sabBifeaza(true), sabNiciuna: () => sabBifeaza(false),
  sabAdauga,
  antemP: el => deschideAntem(el.dataset.id),
  antemTot: () => deschideAntem(''),
  waP: el => { if (ui.drawer && ui.drawer.dirty) return toast('Salvează întâi modificările proiectului.', 'err'); deschideWA(el.dataset.id); },
  waTrimite, waCopiaza,
  waOm: el => deschideWAOm(el.dataset.n),
  msgOm: el => { const c = contDupaResp(el.dataset.n); if (c) mesajNou({ dest: [c.uid] }); },
  astept: el => { ui.ast = el.dataset.v; render(); $('#main').scrollTop = 0; },
  regTab: el => { ui.reg = el.dataset.v; ui.fr.st = ''; render(); $('#main').scrollTop = 0; },
  openR: el => { if (ui.drawer && ui.drawer.dirty) return toast('Salvează sau anulează întâi modificările din formular.', 'err'); if (!$('#modal').hidden) inchideModal(null); deschideIntrare(el.dataset.id); },
  nouR: () => deschideIntrare(null, ui.reg === 'VER' ? 'HH' : ui.reg),
  openV: el => deschideVerif(el.dataset.id),
  nouV: el => deschideVerif(null, el.dataset.intrare || ''),
  verSalveaza, verSterge, stergeIntrare, proiectDinRegistru,
  frReset: () => { ui.fr = { q: '', an: '', st: '' }; render(); },
  regAnToggle: el => { ui.regAni = ui.regAni || {}; ui.regAni[el.dataset.k] = el.dataset.v === '1'; render(); },
  fvReset: () => { ui.fv = { q: '', an: '', ver: '', neach: false }; render(); },
  vAchita: () => achitaBifate(true), vNeachita: () => achitaBifate(false),
  vDesel: () => { ui.vsel = []; render(); }, vBifeazaNeach: () => bifeazaNeach(true),
  verFiltru: el => { ui.fv.ver = ui.fv.ver === el.dataset.v ? '' : el.dataset.v; render(); },
  fisaP: el => deschideFisa(el.dataset.id, null),
  finalizeazaP: el => finalizeazaProiectul(el.dataset.id),
  redeschideP: el => redeschideProiectul(el.dataset.id),
  fisaT: el => deschideFisaT(el.dataset.id),
  procAuto: () => { const f = $('#frm'); if (!f || !f.elements.proc) return; f.elements.proc.value = ''; if (ui.drawer) ui.drawer.dirty = true; actProc(); },
  fisaNavT: el => { const l = ui.fisaLista || [], i = l.indexOf(ui.fisaT) + +el.dataset.n; if (l[i]) { ui.fisaT = l[i]; render(); $('#fisa').scrollTop = 0; } },
  fisaInapoi: () => { const d = ui.fisaDin || { v: 'proiecte', scroll: 0 }; ui.fisaDin = null; ui.fisaT = null; ui.view = d.v; render(); $('#main').scrollTop = d.scroll; },
  fisaNav: el => { const i = S.proiecte.findIndex(p => p.id === ui.fisaP) + +el.dataset.n, p = S.proiecte[i]; if (!p) return; ui.fisaP = ui.raportP = p.id; ui.fisaT = null; render(); $('#fisa').scrollTop = 0; },
  raportP: el => { if (ui.drawer && ui.drawer.dirty) return toast('Salvează întâi modificările proiectului.', 'err'); if (ui.drawer) inchideDrawer(true); ui.raportP = el.dataset.id; ui.view = 'raport'; render(); $('#main').scrollTop = 0; },
  cal: el => { const inp = el.parentElement.querySelector('input'); if (cal && cal.inp === inp) inchideCal(); else { deschideCal(inp); } },
  stop: () => {}
};
/* ---------- trecerile cu zoom între pagini, în toate temele ----------
   Din Panou, cardul paginii alese crește până devine pagina; înapoi, pagina se strânge în cardul ei. Un rând se deschide la fel în fișa lui.
   Paginile fără card pe Panou cresc dinspre rândul din meniu. „Mișcare redusă” și browserele fără View Transitions: schimbare directă, ca înainte. */
let zoomNr = 0, zoomCu = [], zoomCard = null, zoomRand = null, zoomT = null;
const miscareRedusa = matchMedia('(prefers-reduced-motion:reduce)'), poateZoom = () => !!document.startViewTransition && !miscareRedusa.matches;
const clasaZoom = () => document.documentElement.classList.toggle('cu-zoom', poateZoom()); clasaZoom(); miscareRedusa.addEventListener('change', clasaZoom);   // cu zoom, fișa nu mai are și animația ei de deschidere
const eFisa = v => v === 'fisaP' || v === 'fisaT';
const seVede = e => { if (!e) return false; const r = e.getBoundingClientRect(), m = $('#main').getBoundingClientRect(); return r.width > 0 && r.bottom > m.top + 8 && r.top < m.bottom - 8; };
const cardPanou = v => $$('#main .kpi').find(e => e.dataset.v === v) || ($(`#main .card>.ch .lnk[data-v="${v}"]`) || { closest: () => null }).closest('.card');
const randFisa = id => id && $$('#main [data-id]').find(e => e.dataset.id === id && ['openP', 'openT', 'fisaP', 'fisaT'].includes(e.dataset.act) && e.tagName !== 'BUTTON' && seVede(e));
function cuZoom(a, el, f) {
  const din = ui.view, R = document.documentElement, main = $('#main');
  if (!poateZoom() || (ui.drawer && ui.drawer.dirty)) return f();
  if (a === 'go' && el.dataset.v === din) return f();
  const nr = ++zoomNr;
  const curata = () => { zoomCu.forEach(e => { e.style.viewTransitionName = ''; }); zoomCu = []; R.classList.remove('zoom', 'zoom-inapoi', 'zoom-lin', 'zoom-fisa'); };
  const nume = (e, n) => { e.style.viewTransitionName = n; zoomCu.push(e); };
  const spre = (e, k) => {                                       // punctul spre care se apropie „camera”, în pagina din spate
    const r = e.getBoundingClientRect(), m = main.getBoundingClientRect();
    R.style.setProperty('--zx', (r.left + r.width / 2 - m.left) + 'px'); R.style.setProperty('--zy', (r.top + r.height / 2 - m.top) + 'px'); R.style.setProperty('--zs', k || Math.min(2.4, m.width / r.width).toFixed(2));
  };
  curata(); R.classList.add('zoom');
  if (a === 'go') {
    const card = din === 'panou' && (el.closest('#main .kpi,#main .card') || cardPanou(el.dataset.v));
    if (din === 'panou') zoomCard = card ? { v: el.dataset.v, k: card.dataset.k } : null;
    if (el.dataset.v === 'panou') { nume(main, 'hq-card'); R.classList.add('zoom-inapoi'); }
    else { nume(main, 'hq-pag'); if (seVede(card)) { nume(card, 'hq-card'); spre(card); } else { spre(el, 1.04); R.classList.add('zoom-lin'); } }
  } else if (a === 'fisaInapoi') R.classList.add('zoom-fisa', 'zoom-inapoi');   // .fw își ia numele din CSS: rămâne și dacă fișa se redesenează între timp
  else if (!eFisa(din)) { R.classList.add('zoom-fisa'); zoomRand = el.dataset.id; const r = el.closest('tr,.sr,.prow,.pu,.grw') || el; if (seVede(r)) nume(r, 'hq-card'); }
  const t = zoomT = document.startViewTransition(() => {
    f();
    if (nr !== zoomNr) return;                                   // între timp s-a cerut altă pagină
    const cresteDinCard = zoomCu.some(e => e !== main && e.style.viewTransitionName === 'hq-card');
    zoomCu.forEach(e => { e.style.viewTransitionName = ''; }); zoomCu = [];
    if (a === 'go') {
      if (ui.view === 'panou') {
        const z = zoomCard && zoomCard.v === din ? zoomCard : { v: din }, card = (z.k && $(`#main .kpi[data-k="${z.k}"]`)) || cardPanou(din);
        nume(main, 'hq-pag'); if (seVede(card)) { nume(card, 'hq-card'); spre(card); } else spre(el, 1.04);
      } else nume(main, cresteDinCard ? 'hq-card' : 'hq-nou');
    } else if (eFisa(ui.view)) R.classList.add('zoom-fisa');
    else { const r = randFisa(zoomRand); if (r) nume(r, 'hq-card'); }
  });
  t.ready.catch(() => {});                                       // animația sărită (filă ascunsă, alt clic): pagina e oricum schimbată
  t.finished.catch(() => {}).then(() => { if (nr === zoomNr) { zoomT = null; curata(); } });
}
/* clic în timpul zoomului: browserul îl dă paginii întregi; sar peste restul animației și îl dau elementului de sub cursor */
document.addEventListener('click', e => {
  if (!zoomT || !e.isTrusted || e.target !== document.documentElement) return;
  e.stopPropagation(); const t = zoomT; t.skipTransition();
  t.finished.catch(() => {}).then(() => { const x = document.elementFromPoint(e.clientX, e.clientY); if (!x) return; if (x.matches('input,select,textarea')) x.focus(); x.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window, clientX: e.clientX, clientY: e.clientY, shiftKey: e.shiftKey, ctrlKey: e.ctrlKey })); });
}, true);
const CU_ZOOM = ['go', 'fisaP', 'fisaT', 'fisaInapoi'];
const inchideFisa = () => cuZoom('fisaInapoi', null, () => ACT.fisaInapoi());
document.addEventListener('click', e => {
  const c = e.target.closest('[data-cal]');
  if (c && cal) {
    e.preventDefault();
    const a = c.dataset.cal, [y, m] = cal.luna.split('-').map(Number);
    if (a === 'prev') { cal.luna = m === 1 ? (y - 1) + '-12-01' : y + '-' + pad(m - 1) + '-01'; renderCal(); }
    else if (a === 'next') { cal.luna = m === 12 ? (y + 1) + '-01-01' : y + '-' + pad(m + 1) + '-01'; renderCal(); }
    else if (a === 'zi') alegeData(c.dataset.d);
    else if (a === 'azi') alegeData(azi());
    else if (a === 'sterge') alegeData('');
    else inchideCal();
    return;
  }
  const mb = e.target.closest('[data-modal]'); if (mb) return inchideModal(mb.dataset.modal);
  if (e.target.id === 'modal') return inchideModal(null);
  if (e.target.id === 'scrim') return inchideDrawer();
  if (e.target.id === 'fisa') return inchideFisa();          // click în afara fișei o închide
  if (e.target.classList && e.target.classList.contains('lsel')) return bifeaza(e.target, e.shiftKey);
  if (RO && e.target.classList && (e.target.classList.contains('vsel') || e.target.classList.contains('vselAll') || e.target.classList.contains('lsel'))) return;
  if (e.target.classList && e.target.classList.contains('vsel')) return bifeazaV(e.target, e.shiftKey);
  if (e.target.classList && e.target.classList.contains('vselAll')) return bifeazaNeach(e.target.checked);
  if (e.target.classList && e.target.classList.contains('datein')) { if (!cal || cal.inp !== e.target) deschideCal(e.target); return; }
  const el = e.target.closest('[data-act]');
  if (!el || !el.dataset.act) return;
  let a = el.dataset.act;
  if (!RO && (a === 'openT' || a === 'openP') && el.tagName !== 'BUTTON' && el.closest('#main, #fisa')) a = a === 'openT' ? 'fisaT' : 'fisaP';   // rândul deschide fișa
  if (RO) { a = ({ openT: 'fisaT', openP: 'fisaP' })[a] || a; if (!ACT_VIZUALIZARE.includes(a)) return; }
  const f = ACT[a]; if (f) { if (a !== 'stop') e.preventDefault(); if (CU_ZOOM.includes(a)) cuZoom(a, el, () => f(el)); else f(el); }
});
const ACT_VIZUALIZARE = ['astept', 'exportIcs', 'cautare', 'copiazaCale', 'deschideFolder', 'antemP', 'antemTot', 'go', 'panouResp', 'fisaP', 'fisaT', 'fisaInapoi', 'fisaNav', 'fisaNavT', 'fs', 'fsReset', 'fp', 'fpReset', 'fa', 'faReset', 'pDesf', 'pDesfTot', 'pExt', 'regAnToggle', 'colabPropune', 'colabAnuleaza', 'colabFin', 'colabFixeaza', 'colabNotif', 'frReset', 'grupToggle', 'grupTot', 'regTab',
  'raportP', 'print', 'sort', 'stop', 'cal', 'inchide', 'progMuta', 'progImplicit', 'progZoom', 'progDesf', 'progDesfTot', 'progFd', 'progMod', 'cont', 'reincearca', 'noutati', 'nvPermisiune', 'mesaje', 'msgRaspunde', 'msgCitit', 'msgRetrage', 'msgPermisiune'];
document.addEventListener('mousedown', e => {
  if (cal && !e.target.closest('#cal') && e.target !== cal.inp && !e.target.closest('.db')) inchideCal();
});
document.addEventListener('change', async e => {
  const el = e.target, k = el.dataset && el.dataset.chg;
  if (el.name === 'achitatSel') { const w = $('#altW'); if (w) { w.hidden = el.value !== 'ALT'; if (el.value === 'ALT') w.querySelector('input').focus(); } return; }
  if (RO && el.closest('#main, #fisa') && !['fproiect', 'fstare', 'progResp', 'panouResp', 'faFaza', 'faResp', 'grupat', 'raportP', 'regAn', 'regSt', 'setareBool'].includes(k) && el.name !== 'progstart' && !['qs', 'qp', 'qa', 'qr', 'qv'].includes(el.id)) return render();
  if (el.name === 'resp' && el.closest('#drawer')) {
    if (el.value !== '__nou') { el.dataset.prev = el.value; return; }
    const v = await respNou(), nume = $('#frm [name="nume"]');
    el.innerHTML = optiuniResp(v || el.dataset.prev || '', nume ? nume.value : '');
    if (v) { el.dataset.prev = v; el.dispatchEvent(new Event('input', { bubbles: true })); }
    return;
  }
  if (k === 'prioP') { const id = el.dataset.id; let n = 0; modifica(S => { const p = S.proiecte.find(x => x.id === id); if (p) { const v = p.prio; p.prio = el.value; n = propagaSuspendare(S, p, v); } }); anuntaSuspendare(proiectDupaId(id), n); return; }
  if (k === 'prio') { const id = el.dataset.id; modifica(S => { const t = S.sarcini.find(x => x.id === id); if (t) { t.prio = el.value; if (t.prio !== 'Suspendat') delete t.prioInainte; } }); return; }
  if (k === 'faFaza' || k === 'faResp') { ui.fa[k === 'faFaza' ? 'faza' : 'resp'] = el.value; render(); return; }
  if (k === 'panouResp') { ui.pResp = el.value; render(); return; }
  if (k === 'fdData') { const id = el.dataset.id, c = el.dataset.k; setTimeout(() => puneData(id, c, el), 0); return; }   // după ce Tab a mutat focusul, ca să nu se piardă la redesenare
  if (k === 'progResp') { ui.prog = Object.assign(ui.prog || {}, { resp: el.value, desf: {} }); render(); return; }
  if (k === 'fstare') { ui.fs.stare = el.value || 'deschise'; render(); return; }
  if (k === 'resp') {
    const id = el.dataset.id;
    const v = el.value === '__nou' ? await respNou() : el.value;
    if (el.value === '__nou' && !v) return render();
    modifica(S => { const t = S.sarcini.find(x => x.id === id); if (t) t.resp = v; });
    return;
  }
  if (el.name === 'progstart') {
    const v = parseData(el.value);
    if (v === null) { el.classList.add('bad'); return toast('Dată nevalidă', 'err'); }
    return setare('programStart', v || null);
  }
  if (el.name === 'cat' && el.closest('#drawer') && $('#blocStare')) {
    const f = fluxD({ cat: el.value }, S);
    $$('#drawer .blocflux').forEach(b => { b.hidden = b.id !== 'bloc-' + (f && f.k); });
    $('#blocStare').hidden = !!f; if (f === FLUX.aviz) $('#blocAct').open = true; actProc(); depDeseneaza(); return;
  }
  if (el.name === 'actTip' && el.closest('#drawer')) {
    const n = $('#frm').elements.nume; if (!n.value.trim() || Object.values(ACT_TIP).includes(n.value.trim())) n.value = ACT_TIP[el.value];
    return actNotaNoua();
  }
  if (el.classList.contains('datein') && (ui.drawer || el.closest('#modal'))) {
    const v = parseData(el.value); el.classList.toggle('bad', v === null); if (v) el.value = fmt(v); if (el.name === 'actVal') actNotaNoua(); return;
  }
  if (el.name === 'proiect' && ui.drawer && ui.drawer.dep) { const d = ui.drawer.dep; d.dupa = d.dupa.filter(x => GR_DUPA[x]); d.schimbat = true; d.pornit = ''; return depDeseneaza(); }   // alt proiect: alte sarcini dinainte
  if (!k) return;
  if (k.startsWith('dep')) return depSchimba(el, k);
  if (k === 'stadiu') {
    const id = el.dataset.id, v = el.value;
    modifica(S => { const t = S.sarcini.find(x => x.id === id); if (t) setStadiu(t, v); });
  } else if (k === 'catFlux') {
    const cheie = el.dataset.k, alta = FLUXURI.find(g => g.setare !== cheie);
    if (el.value && S.setari[alta.setare] === el.value) { el.value = S.setari[cheie]; return toast('Categoria e folosită deja pentru ' + alta.titlu.toLowerCase() + '.', 'err'); }
    modifica(S => { S.setari[cheie] = el.value; });
  } else if (k === 'stare') {
    const id = el.dataset.id, v = el.value;
    modifica(S => { const t = S.sarcini.find(x => x.id === id); if (v === 'Finalizat' && t.stare !== 'Finalizat') { t.stareAnt = t.stare; t.fin = azi(); } if (v !== 'Finalizat') delete t.fin; t.stare = v; });
  } else if (k === 'fproiect') { ui.fs.proiect = el.value; render(); }
  else if (k === 'raportP') { ui.raportP = el.value; render(); }
  else if (k === 'regAn') { ui.fr.an = el.value; render(); }
  else if (k === 'regSt') { ui.fr.st = el.value; render(); }
  else if (k === 'verVer') { ui.fv.ver = el.value; render(); }
  else if (k === 'verAn') { ui.fv.an = el.value; render(); }
  else if (k === 'verNeach') { ui.fv.neach = el.checked; render(); }
  else if (k === 'vAltaStare') altaStareBifate(el);
  else if (k === 'grupat') { ui.fs.grupat = el.checked; render(); }
  else if (k === 'sabNume') { const i = +el.dataset.i, v = el.value.trim(); if (!v) { el.value = S.liste.sablon[i].nume; return toast('Denumirea nu poate fi goală. Pentru a scoate sarcina din șablon folosește ✕.', 'err'); } modifica(S => { S.liste.sablon[i].nume = v; }); }
  else if (k === 'sabCat') { const i = +el.dataset.i; modifica(S => { S.liste.sablon[i].cat = el.value; }); }
  else if (k === 'sablonLuni') { const v = Math.max(1, Math.min(24, parseInt(el.value, 10) || 1)); setare('sablonLuni', v); }
  else if (k === 'waOpt') waOptiuni();
  else if (k === 'sabSel') sabNumara();
  else if (k === 'psSursa') psCopiaza(el);
  else if (k === 'sabGrup') { $$(`#modal input[data-chg="sabSel"][data-g="${el.dataset.g}"]`).forEach(e => { e.checked = el.checked; }); sabNumara(); }
  else if (k === 'setareBool') setare(el.dataset.k, el.checked);
  else if (k === 'setareText') setare(el.dataset.k, el.value.trim());
  else if (k === 'omGrup') modifica(S => scrieOm(S, el.dataset.n, { grup: el.value }));
  else if (k === 'redenumeste') {
    const l = el.dataset.l, i = +el.dataset.i, vechi = S.liste[l][i], nou = el.value.trim();
    if (!nou || nou === vechi) { el.value = vechi; return; }
    if (S.liste[l].includes(nou)) { el.value = vechi; return toast('Există deja „' + nou + '” în listă.', 'err'); }
    if (l === 'faze' && FAZE_SPECIALE.includes(nou)) { el.value = vechi; return toast('„' + nou + '” e rezervat.', 'err'); }
    modifica(S => {
      S.liste[l][i] = nou;
      if (l === 'faze') S.proiecte.forEach(p => { if (p.faza === vechi) p.faza = nou; });
      else if (l === 'responsabili') { const g = eBirou(vechi) ? 'birou' : 'extern'; S.sarcini.forEach(t => { if (t.resp === vechi) t.resp = nou; }); scrieOm(S, nou, Object.assign({}, omul(vechi), { grup: g })); delete S.setari.oameni[vechi]; }
      else { S.sarcini.forEach(t => { if (t.cat === vechi) t.cat = nou; }); S.liste.sablon.forEach(x => { if (x.cat === vechi) x.cat = nou; }); FLUXURI.forEach(g => { if (S.setari[g.setare] === vechi) S.setari[g.setare] = nou; }); }
    });
  }
});
document.addEventListener('input', e => {
  const el = e.target;
  if (el.id === 'qs') { ui.fs.q = el.value; render(); }
  else if (el.id === 'qp') { ui.fp.q = el.value; render(); }
  else if (el.id === 'qa') { ui.fa.q = el.value; render(); }
  else if (el.id === 'qr') { ui.fr.q = el.value; render(); }
  else if (el.id === 'qv') { ui.fv.q = el.value; render(); }
  else if (el.id === 'vDataAch') { ui.vdata = el.value; el.classList.remove('bad'); }
  else if (cal && el === cal.inp) { const v = parseData(el.value); if (v) { cal.luna = v.slice(0, 8) + '01'; } renderCal(); }
});
document.addEventListener('keydown', e => {
  const t = e.target, tag = t.tagName, inField = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
  if (e.key === 'Escape') {
    if (trag) { opresteTrag(false); return; }
    if (tragB) { opresteBara(false); return; }
    if (cal) { inchideCal(); return; }
    if (!$('#modal').hidden) { inchideModal(null); return; }
    if (ui.drawer) { inchideDrawer(); return; }
    if (ui.view === 'fisaP' || ui.view === 'fisaT') { inchideFisa(); return; }
  }
  if (!$('#modal').hidden) {
    if (e.key === 'Enter' && (e.ctrlKey || (t.dataset && t.dataset.enter))) { e.preventDefault(); const p = $('#modal .btn.pri'); if (p) p.click(); }
    return;
  }
  if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k') { e.preventDefault(); if (cal) inchideCal(); return cautareRapida(); }
  if (RO && ((e.ctrlKey || e.metaKey) && 'zs'.includes(e.key.toLowerCase()) || (!inField && !e.ctrlKey && (e.key === 'n' || e.key === 'N' || e.key === '7')))) return;
  if (e.key === 'Enter' && t.id === 'qadd') { e.preventDefault(); return adaugaRapid(t); }
  if (e.key === 'Enter' && (t.id === 'sabNou' || t.id === 'sabNouCat')) { e.preventDefault(); return sabAdauga(); }
  if (e.key === 'Enter' && t.dataset && t.dataset.add) {
    e.preventDefault(); const l = t.dataset.add, v = t.value.trim(); if (!v) return;
    if (S.liste[l].includes(v)) return toast('Există deja în listă.', 'err');
    modifica(S => { if (l === 'faze') { const i = S.liste.faze.indexOf('Finalizat'); S.liste.faze.splice(i < 0 ? S.liste.faze.length : i, 0, v); } else S.liste[l].push(v); });
    setTimeout(() => { const n = $(`[data-add="${l}"]`); if (n) n.focus(); }, 0); return;
  }
  if (e.key === 'Enter' && !e.ctrlKey && t.classList.contains('datein')) { e.preventDefault(); if (cal) inchideCal(); t.dispatchEvent(new Event('change', { bubbles: true })); return; }
  if (e.key === 'Enter' && e.ctrlKey && ui.drawer) { e.preventDefault(); if (cal) inchideCal(); return salveazaDrawer(); }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); if (ui.drawer) return salveazaDrawer(); return ACT.salveazaAcum(); }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') { e.preventDefault(); if (ui.drawer) inchideDrawer(true); return tipareste(); }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !inField) { e.preventDefault(); return anuleaza(); }
  if (inField || e.ctrlKey || e.altKey || e.metaKey || ui.drawer) return;
  if (e.key === 'n' || e.key === 'N') { e.preventDefault(); return ui.view === 'proiecte' ? deschideProiect(null) : ui.view === 'registre' ? (ui.reg === 'VER' ? deschideVerif(null, '') : deschideIntrare(null, ui.reg)) : ACT.nouT(); }
  if (e.key === '/') { const s = $('#qs') || $('#qp') || $('#qa') || $('#qr') || $('#qv'); if (s) { e.preventDefault(); s.focus(); } return; }
  const v = ['panou', 'proiecte', 'sarcini', 'program', 'raport', 'liste', 'registre'][+e.key - 1];
  if (v) { ui.view = v; render(); }
});
window.addEventListener('beforeprint', () => { if (ui.view !== 'raport' || !titluVechi) pregatesteTiparire(); });
window.addEventListener('afterprint', () => { if (titluVechi) { document.title = titluVechi; titluVechi = null; } });
window.addEventListener('beforeunload', e => { if (ONLINE ? nor.pending || nor.scrie : st.perm === 'granted' && (st.pending || st.saving)) { if (!ONLINE) scrieFisier(); e.preventDefault(); e.returnValue = ''; } });
document.addEventListener('visibilitychange', () => { if (document.hidden && st.pending) scrieFisier(); });
window.addEventListener('resize', () => { if (cal) renderCal(); sagetiProgram(); });
document.addEventListener('scroll', () => { if (cal) renderCal(); }, true);
let ziCurenta = azi();
setInterval(() => { if (azi() !== ziCurenta) { ziCurenta = azi(); render(); } }, 60000);

/* =====================================================================
   PORNIRE
   ===================================================================== */
(async function porneste() {
  if (ONLINE) return pornesteOnline();
  try { const m = JSON.parse(localStorage.getItem(LS_META) || 'null'); if (m) meta = Object.assign(meta, m); } catch (_) {}
  try { const u = JSON.parse(localStorage.getItem(LS_UI) || 'null'); if (u) Object.assign(ui, { view: u.view || 'panou', fs: Object.assign(ui.fs, { grupat: !!(u.fs && u.fs.grupat) }), sort: u.sort || {}, raportP: u.raportP || '', restranse: u.restranse || {}, reg: u.reg || 'HH' }); } catch (_) {}   // filtrele nu se păstrează de la o pornire la alta
  let local = null;
  try { local = JSON.parse(localStorage.getItem(LS_DATE) || 'null'); } catch (_) {}
  try { S = normalizeaza(local || JSON.parse(JSON.stringify(DATE_INITIALE))); }
  catch (e) { S = normalizeaza(JSON.parse(JSON.stringify(DATE_INITIALE))); }
  if (!local) { meta.dirty = false; salveazaLocal(); }
  render();
  await initStocare();
  stare(); render();
  finalizeazaProiecteIncheiate();
})();
function citesteUI() {
  try { const u = JSON.parse(localStorage.getItem(LS_UI) || 'null'); if (u) Object.assign(ui, { view: u.view || 'panou', fs: Object.assign(ui.fs, { grupat: !!(u.fs && u.fs.grupat) }), sort: u.sort || {}, raportP: u.raportP || '', restranse: u.restranse || {}, reg: u.reg || 'HH' }); } catch (_) {}
}

/* acces pentru testare */
window.__phq = { get S() { return S; }, st, meta, xlsxBlob, sincronizeaza, async folderTest(dir) { st.dir = dir; st.perm = 'granted'; st.err = null; await sincronizeaza(true); }, scrieFisier };
