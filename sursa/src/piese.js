/* =====================================================================
   PIESE SCRISE: foaia de capăt și borderourile PAC / PTE, în Word, din datele proiectului
   Modelele biroului stau în piese/*.docx (în rădăcina depozitului), cu semne {{…}} în locul datelor; se descarcă doar la nevoie.
   Ce se completează aici stă în p.piese; un câmp egal cu valoarea din proiect / registru nu se salvează, ca să urmeze schimbările de acolo.
   ===================================================================== */
const PS_FILE = { foaie: 'Foaie de capăt', pac: 'Borderou PAC', pte: 'Borderou PTE' };
const PS_FAZE = ['P.T.E. – Proiect tehnic de execuție', 'P.A.C. – Proiect pentru Autorizarea Construirii', 'P.U.Z. – Plan Urbanistic Zonal', 'P.U.D. – Plan Urbanistic de Detaliu'];
const psFaza = f => { const k = String(f || '').replace(/[\s.]/g, '').toUpperCase(); return PS_FAZE.find(x => k.startsWith(x.slice(0, 6).replace(/\./g, ''))); };   // „P.T.E. – Proiect Tehnic”, „PTE” → varianta din listă
const PS_IMG = [1399, 787];                                  // dimensiunea imaginii din model (cadrul foii de capăt)
const PS_SCRISE = {
  pac: ['Foaie de capăt', 'Borderou', 'Deviz general', 'Lista și semnăturile proiectanților', 'Memoriu tehnic general'],
  pte: ['Foaie de capăt', 'Borderou', 'Memoriu tehnic general', 'Memoriu tehnic specialitatea arhitectură', 'Caiet de sarcini specialitatea arhitectură', 'Formularul F1 – Centralizatorul cheltuielilor pe obiectiv',
    'Formulare F2 – Centralizatoarele cheltuielilor pe categorii de lucrări pe obiecte', 'Formulare F3 – Liste cu cantități de lucrări pe categorii de lucrări - arhitectură', 'Formular F6 – Grafic de realizare a investiției', 'Program de control și urmărire a calității lucrărilor']
};
/* lista de pornire: planșele obișnuite din modelele biroului, fără cele care țin de un anumit proiect */
const PS_PLANSE = [
  ['PLANȘE ANSAMBLU', [['Plan de încadrare în teritoriu', '1 : 5000'], ['Plan de situație', '1 : 200'], ['Plan trasare axe', '1 : 200'], ['Plan sistematizare teren', '1 : 200']]],
  ['PLANURI, SECȚIUNI, FAȚADE', [['Plan parter', '1 : 50'], ['Plan etaj 1', '1 : 50'], ['Plan acoperiș', '1 : 50'], ['Secțiunea 1-1', '1 : 50'], ['Secțiunea 2-2', '1 : 50'], ['Fațada principală', '1 : 100'], ['Fațada posterioară', '1 : 100'], ['Fațada laterală dreapta', '1 : 100'], ['Fațada laterală stânga', '1 : 100']]],
  ['TABLOU DE TÂMPLĂRIE', [['Tablou de tâmplărie T1', '1 : 50']]]
];
const psRand = (n, t, f, s) => ({ id: uid('b'), n: n || '', t: t || '', f: f || '', s: s || '' });
const psGrupa = t => ({ id: uid('b'), g: 1, t: t || '' });
const psPornire = tip => PS_PLANSE.flatMap(([g, l], i) => [psGrupa((tip === 'pte' ? (i + 1) + ' - ' : '') + g), ...l.map(([t, s], j) => psRand(`A .${i + 1}.${j + 1}`, t, '', s))]);
const psScara = s => String(s || '').trim().replace(/^1\s*:\s*(\d+)$/, '1 : $1');

/* adresa beneficiarului: a proiectului (benefAdr) sau, dacă nu are, cea din Registru */
const intrareProiect = p => S.registre.intrari.filter(x => proiectLegat(x) === p).sort((a, b) => (a.data || '') < (b.data || '') ? 1 : -1)[0];   // cea mai recentă, ca la antemăsurători
const adresaReg = p => (intrareProiect(p) || {}).benefAdr || '';
const adresaBenef = p => p.benefAdr || (p.piese || {}).adr || adresaReg(p);   // piese.adr: scrisă înainte de câmpul din proiect
function puneAdresaBenef(p, v) {                             // aceeași cu cea din Registru: nu se ține de două ori, ca să urmeze schimbările de acolo
  if (v === adresaReg(p)) v = '';
  if (v) p.benefAdr = v; else delete p.benefAdr;
  if (p.piese && p.piese.adr != null) { p.piese = Object.assign({}, p.piese); delete p.piese.adr; }
}
/* valorile din proiect și din registru */
function psImplicit(p) {
  const e = intrareProiect(p), an = ((e && anDin(e)) || (p.inceput || '').slice(0, 4) || azi().slice(0, 4));
  const nr = String(p.cod || '').replace(/^(HH|IP|AD)\s*/i, '').trim();
  return { nr: nr ? nr + ' / ' + an : '', den: (e && e.denumire) || p.nume, ampl: (e && e.ampl) || p.loc, benef: p.benef || (e && e.benef) || '', adr: adresaBenef(p), intocmit: 'arh. Ciprian HISON', ex: '3',
    faza: psFaza(p.faza) || PS_FAZE[/p\.?\s*t\.?\s*h|tehnic/i.test(p.faza) ? 0 : 1] };
}
const PS_CAMPURI = ['nr', 'den', 'ampl', 'benef', 'adr', 'intocmit', 'ex', 'faza'];
function deschidePiese(id) {
  const p = proiectDupaId(id); if (RO || !p) return;
  const o = p.piese || {}, d = psImplicit(p), m = {};
  for (const k of PS_CAMPURI) m[k] = o[k] != null ? o[k] : d[k];
  m.faza = psFaza(m.faza) || m.faza; m.adr = d.adr;
  for (const t of ['pac', 'pte']) m[t] = o[t] ? { scrise: o[t].scrise || '', planse: (o[t].planse || []).map(x => Object.assign({}, x)) } : { scrise: PS_SCRISE[t].join('\n'), planse: psPornire(t), nou: true };
  ui.drawer = { tip: 'piese', id, dirty: false, tab: 'foaie', m, img: null };
  psDeseneaza();
  idbGet('piese-img:' + id).then(b => { if (b && ui.drawer && ui.drawer.tip === 'piese' && ui.drawer.id === id && !ui.drawer.img) return psPuneImg(ui.drawer, b instanceof Blob ? { b } : b); }).catch(() => {});
}
function psDeseneaza() {
  const d = ui.drawer, m = d.m, p = proiectDupaId(d.id), dirty = d.dirty, tab = d.tab;
  const camp = (k, et, extra) => `<label for="ps-${k}">${et}</label><input class="in" id="ps-${k}" name="${k}" value="${esc(m[k])}" ${extra || ''}>`;
  const foaie = () => `<div class="ps-foaie"><div>
      <div class="r2"><div>${camp('nr', 'Nr. proiect / an')}</div><div><label for="ps-ex">Exemplare</label><input class="in" id="ps-ex" name="ex" type="number" min="1" max="20" value="${esc(m.ex)}"></div></div>
      <label for="ps-den">Denumirea lucrării</label><textarea class="in" id="ps-den" name="den" rows="4">${esc(m.den)}</textarea><p class="hint">Pe foaie apare cu majuscule.</p>
      ${camp('ampl', 'Amplasament')}
      <label for="ps-faza">Faza</label><select class="in" id="ps-faza" name="faza">${[...new Set([...PS_FAZE, m.faza].filter(Boolean))].map(x => `<option ${x === m.faza ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>
      ${camp('benef', 'Beneficiar')}
      <label for="ps-adr">Adresa beneficiarului</label><textarea class="in" id="ps-adr" name="adr" rows="2" placeholder="str. …, nr. …,&#10;mun. Suceava, jud. Suceava">${esc(m.adr)}</textarea><p class="hint">Se ia din datele proiectului sau din Registru; ce scrii aici se salvează în datele proiectului.</p></div>
    <div><label>Imaginea proiectului</label><div class="ps-img" id="psImg"></div>
      <label class="ps-zoom" id="psZoomW" hidden><span>Mărire</span><input type="range" id="psZoom" min="1" max="4" step="0.01" aria-label="Mărirea imaginii"></label>
      <div class="ps-b"><button type="button" class="btn sm" data-act="psImg">Alege imaginea…</button><button type="button" class="btn sm ghost" data-act="psCentru" id="psCentru" hidden>Centrează</button><button type="button" class="btn sm ghost" data-act="psFaraImg">Scoate</button></div>
      <p class="hint">Cadrul arată exact ce apare pe copertă: trage imaginea ca s-o muți și mărește-o din cursor sau cu rotița. Rămâne doar pe acest calculator. Fără imagine apare un cadru gri, pe care îl schimbi în Word: clic dreapta, „Schimbare imagine”.</p></div></div>`;
  const bord = () => `<div class="r3"><div>${camp('nr', 'Nr. proiect / an')}</div><div>${camp('benef', 'Beneficiar')}</div><div>${camp('intocmit', 'Întocmit')}</div></div>
      <label for="ps-scrise">Piese scrise, câte una pe rând</label><textarea class="in" id="ps-scrise" name="scrise" rows="${Math.min(12, m[tab].scrise.split('\n').length + 1)}">${esc(m[tab].scrise)}</textarea>
      <div class="ps-h"><h3>Piese desenate</h3><span class="mut" id="psN"></span><span class="sp"></span>${psSurse()}
        <button type="button" class="btn sm" data-act="psNumere" title="Numerotează planșele din nou, pe grupe; o grupă care continuă numerele celei dinainte continuă în continuare">Renumerotează</button><button type="button" class="btn sm ghost" data-act="psGoleste">Golește</button></div>
      <p class="hint">Poți lipi un tabel din Word sau Excel direct într-o căsuță: rândurile se adaugă sub ea. Enter adaugă o planșă nouă.</p>
      <div class="ps-tw"><table class="ps-t ${tab}"><thead><tr><th>Nr.</th><th>Nr. planșă</th><th>Denumire planșă</th>${tab === 'pte' ? '<th>Format</th>' : ''}<th>Scara</th><th></th></tr></thead><tbody id="psRanduri"></tbody></table></div>
      <div class="ps-b"><button type="button" class="btn sm" data-act="psAdauga">+ Planșă</button><button type="button" class="btn sm" data-act="psAdauga" data-g="1">+ Grupă</button></div>`;
  deschideDrawer(`
    <div class="dh"><i class="ch-i" aria-hidden="true">${ICON.raport}</i><div><div class="dk">Piese scrise${p && p.cod ? ' · ' + esc(p.cod) : ''}</div><h2>${esc(p ? p.nume : '')}</h2></div><button class="x" data-act="inchide" title="Închide (Esc)">×</button></div>
    <div class="dacts"><div class="seg">${Object.keys(PS_FILE).map(k => `<button class="${k === tab ? 'on' : ''}" data-act="psTab" data-v="${k}">${PS_FILE[k]}</button>`).join('')}</div></div>
    <div class="db-body"><form class="f" id="frm" autocomplete="off" onsubmit="return false">${tab === 'foaie' ? foaie() : bord()}</form></div>
    <div class="df"><button class="btn pri" data-act="psWord">Descarcă Word</button><button class="btn" data-act="salveaza">Salvează</button><button class="btn" data-act="inchide">Închide</button><span class="sp"></span><span class="mut ps-nota">Descărcarea salvează și ce ai completat.</span></div>`);
  d.dirty = dirty;
  const f = $('#frm');
  f.addEventListener('input', ev => {
    const el = ev.target, k = el.name;
    if (el.dataset.k) { const r = m[tab].planse.find(x => x.id === el.closest('tr').dataset.id); if (r) r[el.dataset.k] = el.value; m[tab].nou = false; }
    else if (k === 'scrise') { m[tab].scrise = el.value; m[tab].nou = false; }
    else if (k) m[k] = el.value;
  });
  f.addEventListener('keydown', ev => {
    if (ev.key !== 'Enter' || !ev.target.dataset.k || ev.isComposing) return;
    ev.preventDefault(); psAdauga(ev.target.closest('tr').dataset.id);
  });
  f.addEventListener('paste', ev => {
    if (!ev.target.dataset.k) return;
    const t = (ev.clipboardData || window.clipboardData).getData('text/plain') || '';
    if (!/\t|\n./.test(t.trim())) return;
    ev.preventDefault(); psLipeste(t, ev.target.closest('tr').dataset.id);
  });
  if (tab === 'foaie') psArataImg(); else psRanduri();
}
/* imaginea: { b: fișierul, w, h, x, y: centrul decupajului (0–1), z: mărirea peste umplerea cadrului } */
function psTaietura(g) {                                      // partea vizibilă, ca fracții din imagine
  const k = Math.max(PS_IMG[0] / g.w, PS_IMG[1] / g.h) * g.z, vw = PS_IMG[0] / (g.w * k), vh = PS_IMG[1] / (g.h * k);
  g.x = Math.max(vw / 2, Math.min(1 - vw / 2, g.x)); g.y = Math.max(vh / 2, Math.min(1 - vh / 2, g.y));
  return { vw, vh, l: g.x - vw / 2, t: g.y - vh / 2 };
}
async function psPuneImg(d, o) {
  const b = await createImageBitmap(o.b), g = Object.assign({ x: .5, y: .5, z: 1 }, o, { w: b.width, h: b.height }); b.close();
  d.img = g; if (ui.drawer === d) psArataImg(); return g;
}
const psTineImg = d => idbSet('piese-img:' + d.id, d.img && { b: d.img.b, x: d.img.x, y: d.img.y, z: d.img.z }).catch(() => {});
function psAseaza() {
  const g = ui.drawer.img, i = $('#psImg img'); if (!g || !i) return;
  const t = psTaietura(g), pc = v => (v * 100).toFixed(3) + '%';
  Object.assign(i.style, { width: pc(1 / t.vw), height: pc(1 / t.vh), left: pc(-t.l / t.vw), top: pc(-t.t / t.vh) }); $('#psZoom').value = g.z;
}
function psArataImg() {
  const c = $('#psImg'), d = ui.drawer, g = d.img; if (!c) return;
  $('#psZoomW').hidden = $('#psCentru').hidden = !g; c.classList.toggle('cu', !!g); c.onpointerdown = c.onwheel = c.onkeydown = null;
  if (!g) { c.removeAttribute('tabindex'); c.innerHTML = '<span class="mut">nicio imagine aleasă</span>'; return; }
  const u = URL.createObjectURL(g.b), i = new Image(); i.alt = 'Imaginea proiectului'; i.draggable = false; i.onload = i.onerror = () => URL.revokeObjectURL(u); i.src = u; c.replaceChildren(i);
  c.tabIndex = 0; c.title = 'Trage ca să muți imaginea'; psAseaza();
  const muta = (dx, dy) => { const t = psTaietura(g); g.x -= dx * t.vw; g.y -= dy * t.vh; psAseaza(); };   // dx, dy: fracții din cadru
  const zoom = z => { g.z = Math.max(1, Math.min(4, z)); psAseaza(); };
  c.onpointerdown = e => {
    if (e.button) return; e.preventDefault(); c.focus({ preventScroll: true }); c.setPointerCapture(e.pointerId); let X = e.clientX, Y = e.clientY;
    c.onpointermove = m => { muta((m.clientX - X) / c.clientWidth, (m.clientY - Y) / c.clientHeight); X = m.clientX; Y = m.clientY; };
    c.onpointerup = c.onpointercancel = () => { c.onpointermove = c.onpointerup = c.onpointercancel = null; psTineImg(d); };
  };
  c.onwheel = e => { e.preventDefault(); zoom(g.z * Math.exp(-e.deltaY * (e.deltaMode ? .03 : .001))); clearTimeout(c.tine); c.tine = setTimeout(() => psTineImg(d), 400); };
  c.onkeydown = e => {
    const s = { ArrowLeft: [.02, 0], ArrowRight: [-.02, 0], ArrowUp: [0, .02], ArrowDown: [0, -.02] }[e.key];
    if (s) muta(...s); else if (e.key === '+' || e.key === '=') zoom(g.z * 1.1); else if (e.key === '-') zoom(g.z / 1.1); else return;
    e.preventDefault(); psTineImg(d);
  };
  const r = $('#psZoom'); r.oninput = e => { e.stopPropagation(); zoom(+r.value); }; r.onchange = () => psTineImg(d);   // nu e un câmp al proiectului
}
async function psDecupeaza(g) {                              // decupajul ales, la dimensiunea imaginii din model
  const b = await createImageBitmap(g.b), t = psTaietura(g), [W, H] = PS_IMG, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.imageSmoothingQuality = 'high';
  x.drawImage(b, t.l * g.w, t.t * g.h, t.vw * g.w, t.vh * g.h, 0, 0, W, H); b.close();
  return new Promise(r => c.toBlob(r, 'image/jpeg', .9));
}

/* ---------- planșele ---------- */
function psRanduri(focus) {
  const d = ui.drawer, L = d.m[d.tab].planse, pte = d.tab === 'pte', c = $('#psRanduri'); if (!c) return;
  const inp = (r, k, et) => `<input class="in" data-k="${k}" value="${esc(r[k])}" aria-label="${et}">`;
  let n = 0;
  c.innerHTML = L.map((r, i) => `<tr data-id="${r.id}" class="${r.g ? 'gr' : ''}">${r.g ? `<td></td><td colspan="${pte ? 4 : 3}">${inp(r, 't', 'Denumirea grupei')}</td>`
    : `<td class="nr">${++n}.</td><td>${inp(r, 'n', 'Nr. planșă')}</td><td>${inp(r, 't', 'Denumire planșă')}</td>${pte ? `<td>${inp(r, 'f', 'Format')}</td>` : ''}<td>${inp(r, 's', 'Scara')}</td>`}
    <td class="ps-a"><button type="button" class="rb" data-act="psMuta" data-n="-1" ${i ? '' : 'disabled'} title="Mută mai sus">↑</button><button type="button" class="rb" data-act="psMuta" data-n="1" ${i < L.length - 1 ? '' : 'disabled'} title="Mută mai jos">↓</button><button type="button" class="rb" data-act="psSterge" title="Șterge rândul">×</button></td></tr>`).join('')
    || `<tr><td colspan="${pte ? 6 : 5}" class="empty">Nicio planșă. Adaugă una cu „+ Planșă”.</td></tr>`;
  $('#psN').textContent = n === 1 ? '1 planșă' : n + (n % 100 > 0 && n % 100 < 20 || !n ? ' planșe' : ' de planșe');
  if (focus) { const x = $(`#psRanduri tr[data-id="${focus}"] input[data-k="t"]`); if (x) { x.focus(); x.scrollIntoView({ block: 'nearest' }); } }
}
function psSchimba(focus) { const d = ui.drawer; d.dirty = true; d.m[d.tab].nou = false; psRanduri(focus); }
function psUrmator(L, i) {                                   // numărul planșei puse după rândul i: A .1.3 → A .1.4; prima dintr-o grupă nouă: A .2.1
  const grupaNoua = i >= 0 && L[i].g;
  for (let j = i; j >= 0; j--) {
    if (L[j].g || !L[j].n) continue;
    const m = L[j].n.match(/^(.*?)(\d+)\.(\d+)\.?$/); if (!m) return '';
    return grupaNoua ? `${m[1]}${+m[2] + 1}.1` : `${m[1]}${m[2]}.${+m[3] + 1}`;
  }
  return 'A .1.1';
}
function psAdauga(dupa, grupa) {
  const d = ui.drawer, L = d.m[d.tab].planse, i = dupa ? L.findIndex(x => x.id === dupa) : L.length - 1;
  const r = grupa ? psGrupa('') : psRand(psUrmator(L, i), '', '', i >= 0 && !L[i].g ? L[i].s : '');
  L.splice(i + 1, 0, r); psSchimba(r.id);
}
function psNumeroteaza(L) {
  let G = 0, N = 0, nou = true, pref = 'A .';
  for (const r of L) {
    if (r.g) { nou = true; continue; }
    const m = String(r.n).match(/^(.*?)(\d+)\.(\d+)\.?$/); if (m) pref = m[1];
    if (nou && !(G && m && m[3] !== '1')) { G++; N = 0; }     // prima planșă a grupei nu e „.1”: grupa continuă numerele celei dinainte
    nou = false; r.n = `${pref}${G}.${++N}`;
  }
}
/* text copiat dintr-un tabel (coloane despărțite de Tab) sau o listă simplă de denumiri */
function psCiteste(t) {
  const linii = t.replace(/\r/g, '').split('\n').filter(x => x.trim()), tabel = linii.some(x => x.includes('\t')), R = [];
  for (const l of linii) {
    let c = l.split('\t').map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean);
    if (/^nr\.? ?crt/i.test(c[0] || '') || !c.length) continue;
    if (c.length > 1 && /^\d+\.?$/.test(c[0])) c = c.slice(1);
    if (!tabel) { R.push(psRand('', c[0])); continue; }
    const nr = /^\p{Lu}{1,4}\s*[.\-]?\s*\d+([.\-]\d+)*\.?$/u.test(c[0]) ? c.shift() : '';
    const sc = c.length > 1 && /^(1\s*:\s*\d+|%|-|–)$/.test(c[c.length - 1]) ? psScara(c.pop()) : '';
    if (!nr && !sc && c.length === 1) R.push(psGrupa(c[0])); else if (nr || c.length) R.push(psRand(nr, c[0], c[1], sc));
  }
  return R;
}
function psLipeste(t, id) {
  const d = ui.drawer, L = d.m[d.tab].planse, R = psCiteste(t); if (!R.length) return toast('Nu am găsit planșe în textul lipit.', 'err');
  let i = L.findIndex(x => x.id === id);
  const gol = !L[i].t && !L[i].f; if (gol) { if (!R[0].g && !R[0].n) R[0].n = L[i].n; L.splice(i, 1); i--; }   // lipit într-un rând gol: îl înlocuiește
  L.splice(i + 1, 0, ...R);
  R.forEach((r, k) => { if (!r.g && !r.n) r.n = psUrmator(L, i + k); });
  const n = R.filter(r => !r.g).length; psSchimba(R[0].id); toast(`Am adăugat ${n === 1 ? 'o planșă' : n + ' planșe'} din textul lipit`);
}
function psSurse() {                                         // borderouri de la care se poate porni: cealaltă fază și celelalte proiecte
  const d = ui.drawer, alta = d.tab === 'pac' ? 'pte' : 'pac', o = [];
  if (!d.m[alta].nou) o.push([d.id + ':' + alta, 'Acest proiect · ' + PS_FILE[alta]]);
  for (const p of S.proiecte) if (p.id !== d.id && p.piese) for (const t of ['pac', 'pte']) if (p.piese[t]) o.push([p.id + ':' + t, [p.cod, p.nume].filter(Boolean).join(' · ') + ' · ' + t.toUpperCase()]);
  return o.length ? `<select class="in ps-sursa" data-chg="psSursa" aria-label="Copiază planșele din alt borderou"><option value="">Copiază din…</option>${o.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join('')}</select>` : '';
}
async function psCopiaza(el) {
  const d = ui.drawer, [pid, t] = el.value.split(':'), B = d.m[d.tab]; el.value = ''; if (!t) return;
  const sursa = pid === d.id ? d.m[t].planse : ((proiectDupaId(pid) || {}).piese || {})[t].planse || [];
  if (!B.nou && B.planse.length && await intreaba('Înlocuiești planșele?', '<p>Lista de planșe de aici se înlocuiește cu cea aleasă.</p>', [['da', 'Înlocuiește', 'pri'], ['nu', 'Renunță']]) !== 'da') return;
  if (ui.drawer !== d) return;
  B.planse = sursa.map(x => Object.assign({}, x, { id: uid('b') })); psSchimba();
}

/* ---------- salvare ---------- */
function psSalveaza(tacut) {
  const d = ui.drawer, p = proiectDupaId(d.id); if (!p) { toast('Proiectul nu mai există.', 'err'); return false; }
  const im = psImplicit(p), o = {}, adr = d.m.adr.trim();
  for (const k of PS_CAMPURI) if (k !== 'adr') { const v = String(d.m[k]).trim(); if (v !== String(im[k]).trim()) o[k] = v; }
  for (const t of ['pac', 'pte']) if (!d.m[t].nou) o[t] = { scrise: d.m[t].scrise, planse: d.m[t].planse.map(x => Object.assign({}, x)) };
  if (JSON.stringify(o) !== JSON.stringify(p.piese || {}) || adr !== im.adr.trim()) modifica(S => { const x = S.proiecte.find(y => y.id === d.id); puneAdresaBenef(x, adr); if (Object.keys(o).length) x.piese = o; else delete x.piese; });
  d.dirty = false; if (!tacut) toast('Piesele scrise au fost salvate'); return true;
}

/* ---------- Word ---------- */
async function psDezarhiveaza(buf) {
  const b = new Uint8Array(buf), v = new DataView(buf), R = []; let e = b.length - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('modelul nu e un fișier Word');
  let p = v.getUint32(e + 16, true);
  for (let k = v.getUint16(e + 10, true); k > 0; k--) {
    const ln = v.getUint16(p + 28, true), name = new TextDecoder().decode(b.subarray(p + 46, p + 46 + ln)), o = v.getUint32(p + 42, true);
    const s = o + 30 + v.getUint16(o + 26, true) + v.getUint16(o + 28, true), c = b.subarray(s, s + v.getUint32(p + 20, true));
    R.push({ name, data: v.getUint16(p + 10, true) ? new Uint8Array(await new Response(new Blob([c]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()) : c });
    p += 46 + ln + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  return R;
}
/* fiecare element <w:tag> care conține semnul e înlocuit cu f(element) */
function psBloc(x, tag, semn, f) {
  let i = 0, r = '';
  for (;;) {
    const s = x.indexOf(semn, i); if (s < 0) return r + x.slice(i);
    const a = Math.max(x.lastIndexOf(`<w:${tag}>`, s), x.lastIndexOf(`<w:${tag} `, s)), z = x.indexOf(`</w:${tag}>`, s) + tag.length + 5;
    r += x.slice(i, a) + f(x.slice(a, z)); i = z;
  }
}
const psPune = (x, v) => x.replace(/\{\{([A-Z]+)\}\}/g, (t, k) => k in v ? xe(v[k]) : t);
const psLinii = t => String(t).split('\n').map(x => x.trim()).filter(Boolean);
/* caseta cu titlul: textul se micșorează doar cât să încapă în înălțimea din model, apoi caseta se strânge după text și rămâne la mijlocul locului ei */
const PS_CASETA = { h: 188.15, lat: 478, emu: 12700 };       // puncte: înălțimea din model și lățimea rândului
function psCaseta(den, ampl) {
  const c = document.createElement('canvas').getContext('2d');
  const inalt = (t, pt) => {                                  // înălțimea textului, cu Calibri aldin ca în model
    c.font = `bold ${pt * 10}px Calibri, Carlito, Arial, sans-serif`; let n = t ? 1 : 0, l = '';
    for (const w of t.split(' ')) { const u = l ? l + ' ' + w : w; if (l && c.measureText(u).width > PS_CASETA.lat * 10) { n++; l = w; } else l = u; }
    return n * pt * 1.2207;
  };
  const tot = sz => 7.2 + inalt(den, sz / 2) + inalt(ampl, 14);
  let sz = 34; while (sz > 18 && tot(sz) > PS_CASETA.h - 6) sz -= 2;
  const h = Math.min(PS_CASETA.h, tot(sz) + 26);
  return { sz, h, sus: (PS_CASETA.h - h) / 2 };
}
function psFoaieXml(x, m) {
  const den = m.den.trim().replace(/\s+/g, ' ').toLocaleUpperCase('ro'), { sz, h, sus } = psCaseta(den, m.ampl.trim().replace(/\s+/g, ' ')), cy = Math.round(h * PS_CASETA.emu);
  x = psBloc(x, 'p', '{{DENUMIRE}}', b => b.replace(/(<w:szC?s? w:val=")34"/g, (t, q) => `${q}${sz}"`));
  x = x.replace('<wp:align>top</wp:align>', `<wp:posOffset>${Math.round(sus * PS_CASETA.emu)}</wp:posOffset>`).replace(/cy="2389415"/g, `cy="${cy}"`)
    .replace('margin-top:0;width:507.45pt;height:188.15pt', `margin-top:${sus.toFixed(2)}pt;width:507.45pt;height:${h.toFixed(2)}pt`).replace('mso-position-vertical:top', 'mso-position-vertical:absolute');
  const adr = psLinii(m.adr); x = psBloc(x, 'p', '{{ADRESA}}', b => adr.map(l => psPune(b, { ADRESA: l })).join(''));
  x = psPune(x, { DENUMIRE: den, AMPLASAMENT: m.ampl.trim(), NR: m.nr.trim(), FAZA: m.faza.trim(), BENEFICIAR: m.benef.trim() });
  const a = x.indexOf('<w:body>') + 8, z = x.lastIndexOf('<w:sectPr'), foaie1 = x.slice(a, z), n = Math.max(1, Math.min(20, parseInt(m.ex, 10) || 1));
  let id = 100, r = '';
  for (let i = 1; i <= n; i++) {                              // câte o foaie pe exemplar, în același fișier
    let f = psPune(foaie1, { EXEMPLAR: `${i} din ${n}` });
    if (i > 1) f = f.replace('<w:pPr>', '<w:pPr><w:pageBreakBefore/>').replace(/(<wp:docPr id=")\d+"/g, (t, q) => `${q}${++id}"`).replace(/(o:spid="_x0000_s)(\d+)"/g, (t, q, k) => `${q}${+k + 100 * (i - 1)}"`);
    r += f;
  }
  return x.slice(0, a) + r + x.slice(z);
}
function psBorderouXml(x, B) {
  let gr = '', pl = '';
  x = psBloc(x, 'p', '{{PIESA}}', b => psLinii(B.scrise).map(l => psPune(b, { PIESA: l })).join(''));
  x = psBloc(x, 'tr', '{{GRUPA}}', b => { gr = b; return ''; });
  return psBloc(x, 'tr', '{{PLANSA}}', b => { pl = b; return B.planse.filter(r => r.t.trim() || (!r.g && r.n.trim())).map(r => r.g ? psPune(gr, { GRUPA: r.t.trim() }) : psPune(pl, { PLANSA: r.n.trim(), TITLU: r.t.trim(), FORMAT: (r.f || '').trim(), SCARA: psScara(r.s) })).join(''); });
}
async function psDocument(tab, m, img) {
  const r = await fetch(`piese/${tab === 'foaie' ? 'foaie-de-capat' : 'borderou-' + tab}.docx`, { cache: 'no-cache' }); if (!r.ok) throw new Error('modelul nu s-a putut descărca (' + r.status + ')');
  const F = await psDezarhiveaza(await r.arrayBuffer()), dec = new TextDecoder();
  for (const f of F) {
    if (f.name === 'word/document.xml') f.data = tab === 'foaie' ? psFoaieXml(dec.decode(f.data), m) : psPune(psBorderouXml(dec.decode(f.data), m[tab]), { INTOCMIT: m.intocmit.trim() });
    else if (/^word\/header\d\.xml$/.test(f.name)) f.data = psPune(dec.decode(f.data), { NR: m.nr.trim(), BENEFICIAR: m.benef.trim() });
    else if (tab === 'foaie' && img && f.name === 'word/media/image2.jpeg') f.data = new Uint8Array(await img.arrayBuffer());
  }
  for (const f of F) if (typeof f.data === 'string' && new DOMParser().parseFromString(f.data, 'application/xml').getElementsByTagName('parsererror').length) throw new Error('documentul ieșit nu e valid (' + f.name + ')');   // Word refuză un fișier cu XML greșit
  return zip(F, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
}
async function psWord() {
  const d = ui.drawer, m = d.m, tab = d.tab, lips = [];
  if (!m.nr.trim()) lips.push('numărul proiectului'); if (!m.benef.trim()) lips.push('beneficiarul');
  if (tab === 'foaie') { if (!m.ampl.trim()) lips.push('amplasamentul'); if (!m.adr.trim()) lips.push('adresa beneficiarului'); if (!d.img) lips.push('imaginea'); }
  if (tab !== 'foaie') m[tab].nou = false;                    // borderoul descărcat rămâne salvat la proiect, chiar dacă lista de pornire n-a fost schimbată
  if (!psSalveaza(true)) return;
  try {
    const cod = (proiectDupaId(d.id).cod || '').replace(/\s+/g, ''), nume = [cod, tab === 'foaie' ? '00' : '01', PS_FILE[tab].replace('ă', 'a')].filter(Boolean).join(' - ').replace(/[\\/:*?"<>|]/g, '_') + '.docx';
    descarca(await psDocument(tab, m, tab === 'foaie' && d.img ? await psDecupeaza(d.img) : null), nume);
    toast(lips.length ? `Am descărcat „${nume}”. Lipsește: ${lips.join(', ')}.` : `Am descărcat „${nume}”`);
  } catch (e) { console.error(e); toast(navigator.onLine === false ? 'Fără internet, modelul Word nu se poate descărca.' : 'Nu am putut face documentul: ' + e.message, 'err'); }
}
function psAlegeImg() {
  const d = ui.drawer, i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*';
  i.onchange = async () => {
    if (!i.files[0]) return;
    try { await psPuneImg(d, { b: i.files[0] }); psTineImg(d);
    } catch (e) { toast('Imaginea nu s-a putut citi. Alege un fișier JPG sau PNG.', 'err'); }
  };
  i.click();
}
Object.assign(ACT, {
  piese: el => { if (ui.drawer && ui.drawer.dirty) return toast('Salvează întâi modificările.', 'err'); deschidePiese(el.dataset.id); },
  psTab: el => { ui.drawer.tab = el.dataset.v; psDeseneaza(); },
  psWord: () => psWord(), psImg: () => psAlegeImg(),
  psFaraImg: () => { const d = ui.drawer; d.img = null; psTineImg(d); psArataImg(); },
  psCentru: () => { const d = ui.drawer; Object.assign(d.img, { x: .5, y: .5, z: 1 }); psAseaza(); psTineImg(d); },
  psAdauga: el => psAdauga(null, el.dataset.g),
  psNumere: () => { const d = ui.drawer; psNumeroteaza(d.m[d.tab].planse); psSchimba(); },
  psGoleste: async () => { const d = ui.drawer; if (await intreaba('Golești lista de planșe?', '<p>Rămâne un singur rând gol, în care poți lipi un tabel.</p>', [['da', 'Golește', 'danger'], ['nu', 'Renunță']]) !== 'da' || ui.drawer !== d) return; const r = psRand('A .1.1'); d.m[d.tab].planse = [r]; psSchimba(r.id); },
  psSterge: el => { const d = ui.drawer, id = el.closest('tr').dataset.id; d.m[d.tab].planse = d.m[d.tab].planse.filter(x => x.id !== id); psSchimba(); },
  psMuta: el => { const d = ui.drawer, L = d.m[d.tab].planse, tr = el.closest('tr').dataset.id, n = +el.dataset.n, i = L.findIndex(x => x.id === tr); if (!L[i + n]) return; [L[i], L[i + n]] = [L[i + n], L[i]]; psSchimba(); const b = $(`#psRanduri tr[data-id="${tr}"] [data-n="${n}"]`); if (b) b.focus(); }
});
