/* Importă în lista deschisă unul sau mai multe articole (cu materialele lor) dintr-o altă antemăsurătoare:
   din oricare proiect la care ai acces sau dintr-un .json de pe calculator. Lista sursă rămâne neschimbată.
   - articolele primesc id-uri noi (lista țintă poate fi o copie a sursei, cu aceleași id-uri);
   - formulele care se referă la articole importate împreună se păstrează (referințele se mută pe id-urile noi);
   - un rând care se referă la un articol rămas în sursă sau la [*]{cheie} (toată lista) primește valoarea calculată în sursă. */
async function artCitesteLista(L) { return JSON.parse(await (await L.handle.getFile()).text()); }
/* calculează lista sursă cu motorul aplicației (ca rezumaLista), fără să atingă lista deschisă */
function artPregatesteSursa(obj) {
  const salv = P; let r;
  try {
    P = normalizeaza(JSON.parse(JSON.stringify(obj))); indexeaza(); migreazaReferinte(); calculeaza();
    r = { P, IDX, CALC };
  } finally { P = salv; indexeaza(); calculeaza(); }
  return r;
}
/* copiază elementele bifate (în ordinea din sursă) cu id-uri noi și formulele refăcute */
function artCopiaza(S, alese, cuRanduri) {
  const elId = new Map(), linId = new Map();
  const copii = alese.map((e) => JSON.parse(JSON.stringify(e)));
  const toate = []; copii.forEach((e) => { toate.push(e); (e.sub || []).forEach((s) => toate.push(s)); });
  for (const e of toate) { const n = nid(); elId.set(e.id, n); (e.linii || []).forEach((L) => { const m = nid(); linId.set(L.id, m); }); }
  let valori = 0;
  for (const e of toate) {
    const vechi = e.id; const c = S.CALC.get(vechi) || { linii: [] };
    (e.linii || []).forEach((L, k) => {
      if (L.text || !L.expr) return;
      let extern = /\[\s*\*\s*\]/.test(L.expr);
      String(L.expr).replace(/\[#([a-z0-9]+)\]/gi, (m, id) => { if (!elId.has(id)) extern = true; return m; });
      if (extern) { const v = c.linii && c.linii[k]; L.expr = v && !v.err ? fmtExpr(v.v) : '0'; valori++; return; }
      L.expr = faraChei(L.expr, (x) => x
        .replace(/\[#([a-z0-9]+)\]/gi, (m, id) => '[#' + elId.get(id) + ']')
        .replace(/r#([a-z0-9]+)/gi, (m, lid) => (linId.has(lid) ? 'r#' + linId.get(lid) : m)));
    });
    e.id = elId.get(vechi);
    (e.linii || []).forEach((L) => { L.id = linId.get(L.id) || nid(); });
    if (!cuRanduri && e.tip !== 'capitol') e.linii = [linieNoua(e.um)];
  }
  return { copii, valori };
}
async function artDinAltaLista() {
  const curent = libCur ? libCur.proiect + '/' + libCur.fisier : '';
  const surse = libProiecte.map((p) => ({ p, liste: p.liste.filter((L) => !(L.rez && L.rez.strain) && p.nume + '/' + L.nume !== curent) })).filter((x) => x.liste.length);
  const prImplicit = (libCur && libCur.proiect) || prCur;
  const existente = new Set(); for (const e of P.elemente) if (e.tip === 'articol') existente.add(norm(e.simbol) + '|' + norm(e.denumire));
  const selG = selId && gaseste(selId); const selRef = selG ? (selG.parent ? selG.parent : selG.el) : null;   // un material: după articolul lui
  const selTxt = !selRef ? '' : selRef.tip === 'capitol' ? 'După capitolul „' + (selRef.titlu || 'fără titlu') + '”' : 'După poz. ' + ((IDX.get(selRef.id) || {}).nr || '');
  if (!document.getElementById('art-imp-css')) {
    const st = document.createElement('style'); st.id = 'art-imp-css';
    st.textContent = `.modal.art-imp{max-width:920px;display:flex;flex-direction:column}
.art-imp .art-src{display:grid;grid-template-columns:1fr 1.4fr;gap:10px}
.art-imp .art-bar{display:flex;gap:8px;align-items:center;margin:4px 0 6px}.art-imp .art-bar input[type=search]{flex:1;border:1px solid var(--line);border-radius:var(--rb);padding:6px 9px;background:var(--field);color:var(--tx);font:inherit}
.art-imp .art-tab{border:1px solid var(--line);border-radius:var(--rb);overflow:auto;max-height:46vh;min-height:120px}
.art-imp table{width:100%;border-collapse:collapse;font-size:13px}.art-imp td,.art-imp th{padding:5px 7px;border-bottom:1px solid var(--line2);text-align:left;vertical-align:top}
.art-imp th{position:sticky;top:0;background:var(--panel2);font-weight:600;color:var(--mut);font-size:12px;z-index:1}
.art-imp tr.cap td{background:var(--panel2);font-weight:600}.art-imp tr.art{cursor:pointer}.art-imp tr.art:hover td{background:var(--hover)}
.art-imp tr.on td{background:var(--accs)}.art-imp td.n{text-align:right;white-space:nowrap}.art-imp td.sim{white-space:nowrap;font-family:ui-monospace,Consolas,monospace;font-size:12px}
.art-imp .mat{color:var(--mut);font-size:12px}.art-imp .deja{font-size:11px;color:var(--amtx);background:var(--ambg);border-radius:4px;padding:0 5px;margin-left:6px;white-space:nowrap}
.art-imp .art-opt{display:flex;flex-wrap:wrap;gap:6px 18px;margin:10px 0 0;font-size:13px}.art-imp .art-opt label{display:flex;gap:6px;align-items:center}
.art-imp .gol{padding:22px;text-align:center;color:var(--mut)}`;
    document.head.appendChild(st);
  }
  let S = null, rand = [], sursaNume = '';   // rand: [{ e, nr, cap: capitolul (id) sub care stă }]
  const bif = new Set();
  await new Promise((gata) => {
    const bg = document.createElement('div'); bg.className = 'modal-bg';
    const optPr = surse.map((x) => `<option value="${esc(x.p.nume)}"${x.p.nume === prImplicit ? ' selected' : ''}>${esc(x.p.nume)}</option>`).join('');
    bg.innerHTML = `<div class="modal art-imp"><h3>Importă articole din altă antemăsurătoare</h3>
      <p class="mut" style="margin:0 0 6px">Bifează articolele (sau un capitol întreg). Se copiază cu materialele, rândurile de calcul și prețurile lor; lista sursă rămâne neschimbată.</p>
      ${surse.length ? `<div class="art-src"><label class="mfield">Proiectul<select data-c="pr">${optPr}</select></label><label class="mfield">Lista<select data-c="l"></select></label></div>` : '<p class="note">Proiectele la care ai acces nu au alte liste. Poți alege un fișier de pe calculator.</p>'}
      <div class="art-bar"><input type="search" placeholder="Filtrează după simbol sau denumire…" data-c="q"><button class="sm" data-a="tot">Bifează tot ce se vede</button><button class="sm ghost" data-a="nimic">Debifează</button><button class="sm ghost" data-a="fisier" title="O listă salvată din aplicație (.json)">Din fișier .json…</button><input type="file" accept=".json" hidden></div>
      <div class="art-tab" data-c="tab"><div class="gol">Alege lista.</div></div>
      <div class="art-opt">
        <label><input type="radio" name="artpoz" value="sel"${selRef ? ' checked' : ' disabled'}> ${esc(selTxt || 'După articolul selectat (niciunul acum)')}</label>
        <label><input type="radio" name="artpoz" value="fin"${selRef ? '' : ' checked'}> La finalul listei</label>
        <label title="Debifat: articolul vine cu un singur rând gol, completezi tu cantitățile"><input type="checkbox" data-c="rd" checked> Cu rândurile de calcul (cantitățile)</label>
      </div>
      <div class="mact"><button class="ghost" data-a="0">Renunță</button><button class="primary" data-a="1" disabled>Importă</button></div></div>`;
    const $c = (k) => bg.querySelector(`[data-c=${k}]`);
    const sp = $c('pr'), sl = $c('l'), q = $c('q'), tab = $c('tab'), ok = bg.querySelector('[data-a="1"]'), fi = bg.querySelector('input[type=file]');
    const nBif = () => rand.filter((x) => x.e.tip === 'articol' && bif.has(x.e.id)).length;
    const actualizeaza = () => {
      const n = nBif(); ok.disabled = !n; ok.textContent = n ? `Importă ${n} ${n === 1 ? 'articol' : 'articole'}` : 'Importă';
      tab.querySelectorAll('tr[data-id]').forEach((tr) => { const on = bif.has(tr.dataset.id); tr.classList.toggle('on', on); const cb = tr.querySelector('input'); if (cb) cb.checked = on; });
      tab.querySelectorAll('tr.cap').forEach((tr) => { const a = rand.filter((x) => x.cap === tr.dataset.cap && x.e.tip === 'articol'); const cb = tr.querySelector('input'); if (cb) { const k = a.filter((x) => bif.has(x.e.id)).length; cb.checked = !!a.length && k === a.length; cb.indeterminate = k > 0 && k < a.length; } });
    };
    const deseneaza = () => {
      if (!S) return;
      const f = norm(q.value.trim()).split(/\s+/).filter(Boolean);
      const vede = (e) => !f.length || f.every((w) => (norm(e.simbol) + ' ' + norm(e.denumire)).includes(w));
      let h = '';
      for (const x of rand) {
        const e = x.e;
        if (e.tip === 'capitol') {
          const are = rand.some((y) => y.cap === e.id && y.e.tip === 'articol' && vede(y.e));
          if (are || !f.length) h += `<tr class="cap" data-cap="${e.id}"><td><input type="checkbox" data-cap="${e.id}"></td><td colspan="5">${esc(e.titlu || 'Capitol fără titlu')}</td></tr>`;
          continue;
        }
        if (!vede(e)) continue;
        const c = S.CALC.get(e.id) || {}; const deja = existente.has(norm(e.simbol) + '|' + norm(e.denumire));
        const mat = (e.sub || []).length ? `<div class="mat">+ ${e.sub.length} ${e.sub.length === 1 ? 'material' : 'materiale'}: ${esc(e.sub.slice(0, 3).map((s) => s.simbol || s.denumire).join(', '))}${e.sub.length > 3 ? '…' : ''}</div>` : '';
        h += `<tr class="art" data-id="${e.id}"><td><input type="checkbox"></td><td class="n">${esc(x.nr)}</td><td class="sim">${esc(e.simbol)}</td><td>${esc(e.denumire)}${deja ? '<span class="deja" title="Lista deschisă are deja un articol cu același simbol și aceeași denumire">există deja</span>' : ''}${mat}</td><td>${esc(e.um)}</td><td class="n">${c.err ? '<span title="' + esc(c.err) + '">eroare</span>' : esc(f2(c.cant || 0))}</td></tr>`;
      }
      tab.innerHTML = h ? `<table><thead><tr><th></th><th>Nr.</th><th>Simbol</th><th>Denumire</th><th>UM</th><th style="text-align:right">Cantitate</th></tr></thead><tbody>${h}</tbody></table>` : `<div class="gol">${rand.length ? 'Niciun articol nu se potrivește cu filtrul.' : 'Lista e goală.'}</div>`;
      actualizeaza();
    };
    const incarca = (obj) => {
      bif.clear(); rand = [];
      if (!obj || !Array.isArray(obj.elemente)) { S = null; tab.innerHTML = '<div class="gol">Fișierul nu e o antemăsurătoare salvată din aplicație.</div>'; actualizeaza(); return; }
      S = artPregatesteSursa(obj); let cap = '';
      for (const e of S.P.elemente) { if (e.tip === 'capitol') cap = e.id; rand.push({ e, cap: e.tip === 'capitol' ? '' : cap, nr: (S.IDX.get(e.id) || {}).nr || '' }); }
      deseneaza();
    };
    const alegeLista = async () => {
      const L = sp && (surse.find((x) => x.p.nume === sp.value) || {}).liste.find((x) => x.nume === sl.value); if (!L) return;
      tab.innerHTML = '<div class="gol">Se încarcă…</div>';
      sursaNume = sp.value + ' › ' + L.nume.replace(/\.json$/i, '');
      try { incarca(await artCitesteLista(L)); } catch (e) { S = null; rand = []; tab.innerHTML = '<div class="gol">Nu am putut citi lista: ' + esc(e.message) + '</div>'; actualizeaza(); }
    };
    const umpleListe = () => { const x = surse.find((y) => y.p.nume === sp.value); sl.innerHTML = x.liste.slice().sort((a, b) => b.mtime - a.mtime).map((L) => `<option value="${esc(L.nume)}">${esc(L.nume.replace(/\.json$/i, ''))}${L.rez && L.rez.categorie ? ' · ' + esc(L.rez.categorie) : ''}</option>`).join(''); alegeLista(); };
    if (sp) { sp.addEventListener('change', umpleListe); sl.addEventListener('change', alegeLista); umpleListe(); }
    q.addEventListener('input', deseneaza);
    fi.addEventListener('change', async () => { const f = fi.files[0]; if (!f) return; let o = null; try { o = JSON.parse(await f.text()); } catch (e) {} sursaNume = f.name; incarca(o); fi.value = ''; });
    tab.addEventListener('click', (ev) => {
      const capCb = ev.target.closest('input[data-cap]');
      if (capCb) { const ids = rand.filter((x) => x.cap === capCb.dataset.cap); const pune = capCb.checked; ids.forEach((x) => (pune ? bif.add(x.e.id) : bif.delete(x.e.id))); actualizeaza(); return; }
      const tr = ev.target.closest('tr[data-id]'); if (!tr) return;
      const id = tr.dataset.id; if (bif.has(id)) bif.delete(id); else bif.add(id);
      actualizeaza();
    });
    bg.addEventListener('click', (ev) => {
      const b = ev.target.closest('button[data-a]'); if (!b) return;
      const a = b.dataset.a;
      if (a === 'fisier') { fi.click(); return; }
      if (a === 'tot') { tab.querySelectorAll('tr[data-id]').forEach((tr) => bif.add(tr.dataset.id)); actualizeaza(); return; }
      if (a === 'nimic') { bif.clear(); actualizeaza(); return; }
      if (a === '1') {
        // un capitol vine cu titlul lui când toate articolele lui sunt bifate; ordinea e cea din sursă
        const capIntreg = (cid) => { const a = rand.filter((y) => y.cap === cid && y.e.tip === 'articol'); return a.length && a.every((y) => bif.has(y.e.id)); };
        const alese = rand.filter((x) => (x.e.tip === 'articol' ? bif.has(x.e.id) : capIntreg(x.e.id))).map((x) => x.e);
        const r = { alese, poz: (bg.querySelector('input[name=artpoz]:checked') || {}).value, rd: $c('rd').checked, sursa: sursaNume };
        bg.remove(); gata(r); importa(r); return;
      }
      bg.remove(); gata(null);
    });
    document.body.appendChild(bg);
  });
  function importa(r) {
    if (!r || !r.alese.length || !S) return;
    const { copii, valori } = artCopiaza(S, r.alese, r.rd);
    pushUndo();
    let dupa = r.poz === 'sel' && selRef && gaseste(selRef.id) ? selRef.id : null;
    for (const e of copii) { if (dupa) insereazaDupa(e, dupa); else P.elemente.push(e); dupa = e.id; }
    selId = copii[copii.length - 1].id;
    dupaSchimbare(true);
    focusEl(copii[0].id, '.sim');
    const n = copii.filter((e) => e.tip === 'articol').length;
    toast(`Am importat ${n} ${n === 1 ? 'articol' : 'articole'} din ${r.sursa}` + (valori ? `. ${valori} ${valori === 1 ? 'rând se referea' : 'rânduri se refereau'} la articole rămase acolo: au primit valoarea calculată.` : ''), valori ? 7000 : 3500);
  }
}
