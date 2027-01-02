/* ---------- SITUAȚIA PREDĂRILOR (PAC, PTE) ----------
   În fișa proiectului: ce mai e de finalizat până la predarea PAC și până la predarea PTE.
   t.pred = 'PAC' | 'PTE' | 'PAC+PTE' | '-' (nu ține de nicio predare), ales de om. Lipsește = automat, după denumire, categorie și felul sarcinii. */
const PRED_OPT = { 'PAC': 'PAC', 'PTE': 'PTE', 'PAC+PTE': 'PAC și PTE', '-': 'niciuna' };
const PRED_RE = [
  ['PAC', /(^|[^\p{L}\d])(PAC|DTAC|D\.T\.A\.C|P\.A\.C)($|[^\p{L}\d])|documenta[țţt]i[ea]i?\s+tehnic[ăa]\s+pentru\s+autoriz/iu],
  ['PTE', /(^|[^\p{L}\d])(PTE|PTH|DDE|P\.T\.E|P\.\s?TH)($|[^\p{L}\d])|proiect(ul)?\s+tehnic|detalii\s+de\s+execu/iu]
];
const predDinText = s => PRED_RE.filter(([, re]) => re.test(s || '')).map(([k]) => k).join('+');
function predAuto(t, D = S) {                                    // '' = nu se poate deduce; apare la „De încadrat”
  const n = predDinText(t.nume); if (n) return n;
  const f = fluxD(t, D);
  if ((f === FLUX.aviz || t.actTip) && tipAct(t) === 'AC') return '-';   // autorizația vine după predarea PAC
  const c = predDinText(t.cat); if (c) return c;
  if (f === FLUX.aviz) return 'PAC';
  if (f === FLUX.spec) return /topo|geoteh/i.test(t.nume) ? 'PAC' : 'PAC+PTE';
  if (/cantit[ăa][țţt]i|deviz/i.test(t.cat || '') || /liste?\s+de\s+cantit/i.test(t.nume || '')) return 'PTE';
  return '';
}
const predT = t => PRED_OPT[t.pred] ? t.pred : predAuto(t);
const tineDe = (t, k) => predT(t).split('+').includes(k);
const gataPred = t => eAviz(t) ? t.aviz === 'obținut' : t.stare === 'Finalizat';   // un aviz predat sau depus nu e încă obținut
function situatiePredare(pid, k) {
  const L = sarciniProiect(pid).filter(t => tineDe(t, k)), rest = L.filter(t => !gataPred(t));
  const cu = rest.map(t => ({ t, d: !deschisa(t) ? '' : asteapta(t) ? (estimare(t) || [])[1] || '' : t.termen || '' })).sort((x, y) => (x.d || '9999') < (y.d || '9999') ? -1 : (x.d || '9999') > (y.d || '9999') ? 1 : 0);
  const a = azi();
  return { L, rest: cu, gata: L.filter(gataPred), intarz: rest.filter(t => deschisa(t) && t.termen && t.termen < a).length, fara: cu.filter(x => !x.d && deschisa(x.t)).length, ultim: cu.reduce((m, x) => x.d > m ? x.d : m, ''),
    expirate: L.filter(gataPred).filter(t => (stareAct(t) || {}).exp) };
}
const actPred = () => RO ? 'fisaT' : 'predT';   // direct editarea, peste fișă: după salvare rămâi la situație
function cardPredare(p, k) {
  const s = situatiePredare(p.id, k), n = s.L.length, g = s.gata.length, r = s.rest.length, a = azi();
  const ic = ok => `<i class="dep-i ${ok ? 'ok' : ''}">${ok ? '✓' : ''}</i>`;
  const comun = t => predT(t) === 'PAC+PTE' ? ` · și la ${k === 'PAC' ? 'PTE' : 'PAC'}` : '';
  const rand = ({ t, d }) => { const ast = asteapta(t), z = !ast && deschisa(t) && t.termen ? dif(a, t.termen) : null;
    return `<div class="prow" data-act="${actPred()}" data-id="${t.id}">${ic(false)}<div class="pn"><span class="tn">${esc(t.nume)}</span><small>${esc([t.resp || 'fără responsabil', t.cat].filter(Boolean).join(' · '))}${comun(t)}${ast ? ` · așteaptă: ${esc(dupaCe(t))}` : ''}</small></div>
      <span class="zl ${z != null && z < 0 ? 'rd' : z != null && z <= 7 ? 'am' : ''}">${esc(stareInainte(t))}<small>${d ? (ast ? 'estimat ' : '') + fmtSc(d) + (z != null && z < 0 ? ` · ${nZile(-z)} întârziere` : '') : deschisa(t) ? 'fără termen' : 'de obținut'}</small></span></div>`; };
  const info = [s.intarz ? `<b class="rd">${s.intarz} ${s.intarz === 1 ? 'întârziată' : 'întârziate'}</b>` : '', s.ultim && s.ultim >= a ? `ultimul termen: ${fmtSc(s.ultim)}` : '', s.fara ? `${s.fara} fără termen` : ''].filter(Boolean).join(' · ');
  return `<section class="pred-c ${n && !r ? 'ok' : ''}" data-k="${k}"><div class="pred-h"><h2>Predare ${k}</h2><span class="sp"></span>${RO ? '' : `<button class="lnk" data-act="nouTPred" data-p="${p.id}" data-v="${k}">+ Sarcină</button>`}</div>
    ${!n ? `<p class="pred-v mut">Nicio sarcină pentru ${k} deocamdată.</p>` : `<p class="pred-v"><span>${r ? `Mai ${r === 1 ? 'e <b>o sarcină</b>' : `sunt <b>${nSarc(r)}</b>`} de finalizat` : `<b>Gata de predat</b>: toate sarcinile sunt finalizate`}</span><span class="mut">${g} din ${n} gata</span></p>
    <div class="pred-b"><i style="width:${Math.round(g / n * 100)}%"></i></div>
    ${info ? `<p class="pred-i">${info}</p>` : ''}
    ${s.expirate.map(t => `<p class="pred-i rd">Atenție: „${esc(t.nume)}” a expirat pe ${fmtSc(t.actVal)}.</p>`).join('')}
    <div class="pred-l">${s.rest.map(rand).join('')}</div>
    ${g ? `<details class="pred-g" data-k="${k}" ${(ui.predG || {})[k] ? 'open' : ''}><summary>Finalizate (${g})</summary>${s.gata.map(t => `<div class="prow" data-act="${actPred()}" data-id="${t.id}">${ic(true)}<div class="pn"><span class="tn">${esc(t.nume)}</span><small>${esc(t.resp || t.cat || '')}${comun(t)}</small></div><span class="zl">${esc(stareInainte(t))}</span></div>`).join('')}</details>` : ''}`}</section>`;
}
const nSarc = n => `${n} ${n === 1 ? 'sarcină' : n % 100 > 0 && n % 100 < 20 ? 'sarcini' : 'de sarcini'}`;
function predariHTML(p) {
  if (p.faza === 'Finalizat') return '';
  const ts = sarciniProiect(p.id); if (!ts.length) return '';
  const des = ts.filter(t => deschisa(t) && !predT(t)), nu = ts.filter(t => deschisa(t) && predT(t) === '-');
  return `<div class="pred noprint"><div class="pred-2">${cardPredare(p, 'PAC')}${cardPredare(p, 'PTE')}</div>
    ${des.length ? `<div class="pred-x"><b>De încadrat (${des.length})</b><span class="mut">Nu știu la ce predare țin sarcinile acestea, deci nu sunt numărate mai sus.</span>
      ${des.map(t => `<div class="pred-r"><button class="lnk" data-act="${actPred()}" data-id="${t.id}">${esc(t.nume)}</button><small>${esc(t.cat || 'fără categorie')}</small>${RO ? '' : `<span class="pred-a">${Object.entries(PRED_OPT).map(([v, e]) => `<button class="btn sm" data-act="predPune" data-id="${t.id}" data-v="${v}">${e === 'niciuna' ? 'Niciuna' : e}</button>`).join('')}</span>`}</div>`).join('')}</div>` : ''}
    ${nu.length ? `<p class="pred-n mut">Nu țin de nicio predare: ${nu.map(t => `<button class="lnk" data-act="${actPred()}" data-id="${t.id}">${esc(t.nume)}</button>`).join(', ')}</p>` : ''}</div>`;
}
/* formularul sarcinii */
const predAutoTxt = t => { const v = predAuto(t); return 'Automat: ' + (v ? PRED_OPT[v] : 'de încadrat'); };
const campPred = t => `<label>Contează la predarea</label><select class="in" name="pred"><option value="">${predAutoTxt(t)}</option>${Object.entries(PRED_OPT).map(([v, e]) => `<option value="${v}" ${t.pred === v ? 'selected' : ''}>${e}</option>`).join('')}</select>`;
document.addEventListener('change', e => {
  if (!['cat', 'nume', 'actTip'].includes(e.target.name) || !e.target.closest('#drawer')) return;
  const f = $('#frm').elements; if (f.pred) f.pred.options[0].textContent = predAutoTxt({ nume: f.nume.value, cat: f.cat.value, actTip: f.actNr.value || f.actEmis.value || f.actVal.value ? f.actTip.value : '' });
});
document.addEventListener('toggle', e => { if (e.target.matches && e.target.matches('.pred-g')) { ui.predG = ui.predG || {}; ui.predG[e.target.dataset.k] = e.target.open; } }, true);
Object.assign(ACT, {
  predT: el => deschideSarcina(el.dataset.id),
  nouTPred: el => deschideSarcina(null, { proiect: el.dataset.p, pred: el.dataset.v }),
  predPune: el => { const { id, v } = el.dataset; modifica(S => { const t = S.sarcini.find(x => x.id === id); if (t) t.pred = v; }); }
});
