#!/usr/bin/env node
/* Raportul săptămânal Proiecte HH (pentru e-mail).
   Citește copia pentru raport din Firestore (raport/<cheie>, fără telefoane și fără verificări), face calculele cu funcțiile aplicației
   (sursa/src/app.js, încărcat fără browser) și scrie:
     <dir>/raport.html   e-mailul: sumarul sus, situația completă dedesubt
     <dir>/raport.txt    varianta text a sumarului
   și tipărește un JSON { subiect, html, text, octeti }.
   Folosire: node sursa/raport.js <dir> <cheie>   (cheia e în config/raport; o știu editorii și rutina de duminică)   */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const URL_DOC = 'https://firestore.googleapis.com/v1/projects/project-hq-hh/databases/(default)/documents/raport/';
const LINK = 'https://bulbucila.github.io/project-hq/';

function incarcaAplicatia() {
  /* DOM minimal: app.js se încarcă fără browser. Fiecare element „gol” acceptă apelurile obișnuite (inclusiv dataset, folosit de temă
     prin document.documentElement), ca raportul să nu se oprească la fiecare funcție nouă de interfață din aplicație. */
  const noop = () => {};
  const element = () => ({ addEventListener: noop, removeEventListener: noop, querySelector: () => null, querySelectorAll: () => [],
    classList: { toggle: noop, add: noop, remove: noop, contains: () => false }, dataset: {}, style: {},
    setAttribute: noop, getAttribute: () => null, removeAttribute: noop, appendChild: noop, remove: noop });
  const doc = Object.assign(element(), { body: element(), head: element(), documentElement: element(), title: '', createElement: () => element() });
  const ctx = { console, document: doc, localStorage: { getItem: () => null, setItem: noop }, navigator: { onLine: true },
    setInterval: noop, setTimeout: noop, clearTimeout: noop, location: {}, FIREBASE_CONFIG: { raport: true }, DATE_INITIALE: null, REGISTRE_INITIALE: null, pornesteOnline: noop };
  ctx.window = ctx; ctx.addEventListener = noop;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, 'src', 'app.js'), 'utf8'), ctx, { filename: 'app.js' });
  return ctx;
}

(async () => {
  const dir = path.resolve(process.argv[2] || '.'), cheie = (process.argv[3] || process.env.PHQ_CHEIE || '').trim();
  if (!/^[0-9a-f]{20,}$/.test(cheie)) throw new Error('Lipsește cheia copiei pentru raport (al doilea argument).');
  const r = await fetch(URL_DOC + cheie);
  if (!r.ok) throw new Error('Nu pot citi datele din Firestore (HTTP ' + r.status + ')');
  const doc = await r.json();
  const f = doc.fields || {};                                                   // peste 700 KB copia e comprimată (gzip + base64, câmpul z)
  const date = JSON.parse(f.z ? require('zlib').gunzipSync(Buffer.from(f.z.stringValue, 'base64')).toString('utf8') : f.json.stringValue);
  const ctx = incarcaAplicatia();
  ctx.__date = date;
  const rez = vm.runInContext('(' + construieste.toString() + ')(__date, ' + JSON.stringify(LINK) + ')', ctx);
  fs.mkdirSync(dir, { recursive: true });
  const fh = path.join(dir, 'raport.html'), ft = path.join(dir, 'raport.txt');
  fs.writeFileSync(fh, rez.html); fs.writeFileSync(ft, rez.text);
  console.log(JSON.stringify({ subiect: rez.subiect, html: fh, text: ft, octeti: Buffer.byteLength(rez.html) }));
})().catch(e => { console.error('EROARE: ' + e.message); process.exit(1); });

/* rulează în contextul aplicației: are acces la S, calcP, kpi, progresT, flux etc. */
function construieste(date, LINK) {
  S = normalizeaza(date);
  const a = azi(), a7 = plus(a, 7), cu7 = plus(a, -7), k = kpi();
  const h = s => esc(s == null ? '' : s);
  const zileTxt = z => z == null ? '' : z < 0 ? `întârziat ${-z} ${-z === 1 ? 'zi' : 'zile'}` : z === 0 ? 'azi' : `în ${z} ${z === 1 ? 'zi' : 'zile'}`;
  const COL = { 'Depășit': 'rd', 'În întârziere': 'am', 'În lucru': 'gr', 'Suspendat': 'gy', 'Finalizat': 'gy' };
  const sit = s => `<span class="c ${COL[s] || 'gy'}">${h(s)}</span>`;
  const stareT = t => { const f = flux(t); return f && t.stare !== 'Finalizat' ? `${f.et} ${stadiuTxt(t[f.k])}` : t.stare; };
  const codNume = p => (p.cod ? `<span class="cod">${h(p.cod)}</span> ` : '') + h(p.nume);
  const P = S.proiecte.map(p => ({ p, c: calcP(p) }));
  const ordine = ['Depășit', 'În întârziere', 'În lucru', 'Suspendat', 'Finalizat'];
  const nSit = Object.fromEntries(ordine.map(s => [s, P.filter(x => x.c.sit === s).length]));
  const deschise = S.sarcini.filter(deschisa);
  const intarz = dupaTermen().filter(t => t.termen && t.termen < a);
  const urm7 = dupaTermen().filter(t => t.termen && t.termen >= a && t.termen <= a7);
  const fin7 = S.sarcini.filter(t => t.stare === 'Finalizat' && t.fin && t.fin > cu7 && t.fin <= a).sort((x, y) => x.fin < y.fin ? 1 : -1);
  const deUrmarit = P.filter(x => ['Depășit', 'În întârziere'].includes(x.c.sit)).sort((x, y) => ordine.indexOf(x.c.sit) - ordine.indexOf(y.c.sit) || (x.p.termen < y.p.termen ? -1 : 1));
  const faraTermen = P.filter(x => !x.p.termen && !['Finalizat', 'Suspendat'].includes(x.p.faza));
  const progGen = deschise.length + k.fin ? Math.round(S.sarcini.reduce((s, t) => s + progresT(t), 0) / Math.max(1, S.sarcini.length)) : 0;
  const titluZi = fmtL(a);
  const subiect = `Proiecte HH · situația la ${fmtSc(a)}`;

  const tabelSarcini = (arr, cuProiect, cuFin) => `<table class="t"><tr><th>Termen</th><th>Sarcină</th>${cuProiect ? '<th>Proiect</th>' : ''}<th>Responsabil</th><th>${cuFin ? 'Finalizată' : 'Stare'}</th></tr>
    ${arr.map(t => `<tr><td class="nw${!cuFin && t.termen && t.termen < a ? ' rd' : ''}">${t.termen ? fmt(t.termen) : '—'}${!cuFin && t.termen ? `<br><small>${zileTxt(zileRamase(t))}</small>` : ''}</td><td><b>${h(t.nume)}</b>${t.cat ? `<br><small>${h(t.cat)}</small>` : ''}</td>${cuProiect ? `<td>${h(numeProiect(t.proiect) || '—')}</td>` : ''}<td>${h(t.resp || '—')}</td><td class="nw">${cuFin ? fmt(t.fin) : h(stareT(t))}</td></tr>`).join('')}</table>`;

  // ---------- SUMAR ----------
  const kp = (l, v, s, cls) => `<td class="k ${cls || ''}"><div class="kl">${l}</div><div class="kv">${v}</div><div class="ks">${s}</div></td>`;
  let sumar = `<table class="kp"><tr>
    ${kp('Proiecte active', k.pa, `din ${k.pt} în total`)}
    ${kp('Sarcini deschise', k.desch, `${k.lucru} în lucru`)}
    ${kp('Întârziate', k.intarz, 'sarcini cu termen depășit', k.intarz ? 'rd' : 'gr')}
    ${kp('În 7 zile', k.s7, 'sarcini scadente', k.s7 ? 'am' : '')}
    ${kp('Finalizate', fin7.length, 'în ultimele 7 zile', 'gr')}
  </tr></table>
  <p class="m">Proiecte: ${ordine.filter(s => nSit[s]).map(s => `${sit(s)} ${nSit[s]}`).join(' &nbsp; ')} &nbsp;·&nbsp; progres general al sarcinilor ${progGen}%${faraTermen.length ? ` &nbsp;·&nbsp; ${faraTermen.length} ${faraTermen.length === 1 ? 'proiect activ nu are' : 'proiecte active nu au'} termen final` : ''}</p>`;
  sumar += `<h3>Proiecte de urmărit</h3>` + (deUrmarit.length
    ? `<table class="t"><tr><th>Proiect</th><th>Situație</th><th>Progres</th><th>Termen final</th><th>Urm. termen</th></tr>${deUrmarit.map(({ p, c }) => `<tr><td><b>${codNume(p)}</b>${p.faza ? `<br><small>${h(p.faza)}</small>` : ''}</td><td>${sit(c.sit)}</td><td class="nw">${c.prog == null ? '—' : pct(c.prog)}</td><td class="nw">${p.termen ? fmt(p.termen) + `<br><small>${zileTxt(c.zr)}</small>` : '—'}</td><td class="nw">${c.urm ? fmt(c.urm) : '—'}</td></tr>`).join('')}</table>`
    : '<p class="m">Niciun proiect depășit sau în întârziere.</p>');
  sumar += `<h3>Sarcini întârziate (${intarz.length})</h3>` + (intarz.length ? tabelSarcini(intarz, true) : '<p class="m">Nicio sarcină întârziată.</p>');
  sumar += `<h3>Scadente în următoarele 7 zile (${urm7.length})</h3>` + (urm7.length ? tabelSarcini(urm7, true) : '<p class="m">Nicio sarcină cu termen în următoarele 7 zile.</p>');
  sumar += `<h3>Finalizate în ultimele 7 zile (${fin7.length})</h3>` + (fin7.length ? tabelSarcini(fin7.slice(0, 30), true, true) + (fin7.length > 30 ? `<p class="m">și încă ${fin7.length - 30} — le găsești în situația completă, la fiecare proiect.</p>` : '') : '<p class="m">Nicio sarcină finalizată în ultimele 7 zile.</p>');

  // ---------- SITUAȚIA COMPLETĂ ----------
  const ordP = fixateSus(P, x => x.p).sort((x, y) => (['Finalizat', 'Suspendat'].includes(x.p.faza) ? 1 : 0) - (['Finalizat', 'Suspendat'].includes(y.p.faza) ? 1 : 0));
  let complet = '';
  for (const { p, c } of ordP) {
    const ts = sarciniProiect(p.id), desch = ts.filter(deschisa).sort((x, y) => (x.termen || '9999') < (y.termen || '9999') ? -1 : (x.termen || '9999') > (y.termen || '9999') ? 1 : 0), fin = ts.filter(t => !deschisa(t));
    complet += `<div class="p"><div class="ph">${p.fixat ? '📌 ' : ''}<b>${codNume(p)}</b> ${sit(c.sit)}</div>
      <div class="pm">${[p.faza && 'Fază: ' + h(p.faza), p.benef && 'Beneficiar: ' + h(p.benef), p.loc && h(p.loc), 'Progres: ' + (c.prog == null ? '—' : pct(c.prog)), 'Termen final: ' + (p.termen ? fmt(p.termen) + ' (' + zileTxt(c.zr) + ')' : '—'), `${desch.length} deschise, ${fin.length} finalizate`].filter(Boolean).join(' · ')}</div>
      ${desch.length ? `<table class="t"><tr><th>Sarcină</th><th>Responsabil</th><th>Stare</th><th>Progres</th><th>Termen</th></tr>${desch.map(t => `<tr><td>${h(t.nume)}${t.cat ? ` <small>· ${h(t.cat)}</small>` : ''}</td><td>${h(t.resp || '—')}</td><td class="nw">${h(stareT(t))}</td><td class="nw">${progresT(t)}%</td><td class="nw${t.termen && t.termen < a ? ' rd' : ''}">${t.termen ? fmt(t.termen) : '—'}</td></tr>`).join('')}</table>` : '<p class="m">Nicio sarcină deschisă.</p>'}
      ${fin.length ? `<p class="f">Finalizate: ${fin.map(t => h(t.nume) + (t.fin ? ` (${fmt(t.fin).slice(0, 5)})` : '')).join(', ')}</p>` : ''}</div>`;
  }
  const fara = S.sarcini.filter(t => !proiectDupaId(t.proiect));
  if (fara.length) complet += `<div class="p"><div class="ph"><b>Sarcini fără proiect</b></div>${tabelSarcini(fara.filter(deschisa), false)}${fara.some(t => !deschisa(t)) ? `<p class="f">Finalizate: ${fara.filter(t => !deschisa(t)).map(t => h(t.nume)).join(', ')}</p>` : ''}</div>`;

  const css = `body{margin:0;background:#f4f4f5;font:14px/1.45 Arial,Helvetica,sans-serif;color:#1f2937}
.w{max-width:860px;margin:0 auto;background:#fff;padding:22px 24px}
h1{font-size:20px;margin:0 0 2px} h2{font-size:16px;margin:26px 0 8px;padding-bottom:5px;border-bottom:2px solid #44b67b} h3{font-size:14px;margin:18px 0 6px}
.s{color:#6b7280;font-size:13px;margin:0 0 14px} .m{color:#4b5563;margin:6px 0} small{color:#6b7280;font-size:11.5px}
table{border-collapse:collapse;width:100%} .t th{background:#f3f4f6;color:#4b5563;font-size:11px;text-transform:uppercase;text-align:left;padding:5px 7px}
.t td{padding:5px 7px;border-bottom:1px solid #e5e7eb;vertical-align:top;font-size:13px} .nw{white-space:nowrap} .rd{color:#b91c1c}
.kp td.k{border:1px solid #e5e7eb;padding:8px 10px;width:20%;vertical-align:top} .kl{font-size:10.5px;text-transform:uppercase;color:#6b7280;font-weight:bold}
.kv{font-size:22px;font-weight:bold;margin-top:2px} .ks{font-size:11.5px;color:#6b7280} .k.rd .kv{color:#b91c1c} .k.am .kv{color:#b45309} .k.gr .kv{color:#15803d}
.c{display:inline-block;padding:1px 7px;border-radius:3px;font-size:11.5px;font-weight:bold;white-space:nowrap} .c.rd{background:#fee2e2;color:#b91c1c} .c.am{background:#fef3c7;color:#a16207} .c.gr{background:#dcfce7;color:#15803d} .c.gy{background:#eeeeee;color:#525252}
.cod{color:#c2410c;font-weight:bold} .p{border:1px solid #e5e7eb;border-radius:6px;padding:10px 12px;margin:0 0 12px} .ph{font-size:14.5px} .pm{color:#4b5563;font-size:12.5px;margin:3px 0 6px}
.f{color:#6b7280;font-size:12px;margin:6px 0 0} .ft{color:#9ca3af;font-size:11.5px;margin-top:22px}`;
  const html = `<!DOCTYPE html><html lang="ro"><head><meta charset="utf-8"><style>${css}</style></head><body><div class="w">
<h1>Proiecte HH · situația săptămânală</h1><p class="s">${h(titluZi)} · <a href="${LINK}">deschide aplicația</a></p>
<h2>Sumar</h2>${sumar}
<h2>Situația completă</h2>${complet || '<p class="m">Niciun proiect.</p>'}
<p class="ft">Generat automat din Proiecte HH. Situația unui proiect: „În întârziere” = progres sub 70% și termen final în cel mult 14 zile; „Depășit” = termenul final a trecut. Telefoanele și verificările nu sunt incluse.</p>
</div></body></html>`;

  const L = [`Proiecte HH · situația la ${titluZi}`, '',
    `Proiecte active: ${k.pa} din ${k.pt} · Sarcini deschise: ${k.desch} (${k.lucru} în lucru) · Întârziate: ${k.intarz} · În 7 zile: ${k.s7} · Finalizate în ultimele 7 zile: ${fin7.length}`,
    'Situația proiectelor: ' + ordine.filter(s => nSit[s]).map(s => `${s} ${nSit[s]}`).join(', '), '',
    'Proiecte de urmărit:', ...(deUrmarit.length ? deUrmarit.map(({ p, c }) => `- ${p.cod ? p.cod + ' ' : ''}${p.nume}: ${c.sit}, progres ${c.prog == null ? '—' : pct(c.prog)}, termen ${p.termen ? fmt(p.termen) : '—'}`) : ['- niciunul']), '',
    'Sarcini întârziate:', ...(intarz.length ? intarz.map(t => `- ${fmt(t.termen)} ${t.nume} (${numeProiect(t.proiect) || 'fără proiect'})${t.resp ? ' · ' + t.resp : ''}`) : ['- niciuna']), '',
    'Scadente în următoarele 7 zile:', ...(urm7.length ? urm7.map(t => `- ${fmt(t.termen)} ${t.nume} (${numeProiect(t.proiect) || 'fără proiect'})${t.resp ? ' · ' + t.resp : ''}`) : ['- niciuna']), '',
    'Situația completă pe proiecte e în varianta HTML a e-mailului.', LINK];
  return { subiect, html, text: L.join('\n') };
}
