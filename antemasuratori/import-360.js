/* =====================================================================
   Import din 360 Desktop (fișier .sqlite exportat de 360 Desktop)
   ---------------------------------------------------------------------
   Investiția devine un proiect în librărie (un folder), iar fiecare deviz
   al fiecărui obiect devine o listă (.json) în acel folder:
     - articolele, cu cantitatea și prețul unitar pe a) materiale,
       b) manoperă, c) utilaj, d) transport, calculate din resursele lor;
     - resursele fiecărui articol (rețeta) rămân în articol, ca detaliu;
     - recapitulațiile (CAM, cheltuieli indirecte, profit) devin procentele listei;
     - textele cu diacritice stricate (mojibake) sunt reparate.
   Se încarcă înaintea scriptului principal; acesta îi dă funcțiile lui
   (librăria, proiectNou, articolNou etc.) prin window.Import360(api). Citirea bazei de date: sql.js
   (sql-wasm-inline.js, licență MIT), încărcat doar la import.
   ===================================================================== */
(function () {
  'use strict';

  /* ---------- reparația diacriticelor ----------
     În 360 Desktop textele au trecut prin conversii greșite: UTF-8 citit ca Windows-1252,
     apoi rezultatul citit încă o dată ca CP850, de ex. „Zidărie” → „Zid├äãÆrie”.
     Facem conversiile în sens invers, câte un pas, doar cât timp rezultatul e UTF-8 valid. */
  const CP850 = 'ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜø£Ø×ƒáíóúñÑªº¿®¬½¼¡«»░▒▓│┤ÁÂÀ©╣║╗╝¢¥┐└┴┬├─┼ãÃ╚╔╩╦╠═╬¤ðÐÊËÈıÍÎÏ┘┌█▄¦Ì▀ÓßÔÒõÕµþÞÚÛÙýÝ¯´­±‗¾¶§÷¸°¨·¹³²■ ';
  const CP1252 = '€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ';
  const mapa = (tabel, latin1) => {
    const m = new Map();
    for (let i = 0; i < tabel.length; i++) m.set(tabel[i], 0x80 + i);
    if (latin1) for (let b = 0xa0; b < 0x100; b++) m.set(String.fromCharCode(b), b);
    return m;
  };
  const M850 = mapa(CP850, false), M1252 = mapa(CP1252, true);
  const UTF8 = new TextDecoder('utf-8', { fatal: true });
  function inapoi(s, m) {           // textul → octeții codificării greșite → UTF-8; null dacă nu se poate
    const b = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      if (c < 0x80) b[i] = c; else { const x = m.get(s[i]); if (x == null) return null; b[i] = x; }
    }
    try { return UTF8.decode(b); } catch (e) { return null; }
  }
  function repara(s) {
    if (s == null) return '';
    s = String(s);
    for (let k = 0; k < 4 && /[^\x00-\x7f]/.test(s); k++) {
      const t = inapoi(s, M850) || inapoi(s, M1252);
      if (!t || t === s) break;
      s = t;
    }
    return s;
  }

  /* ---------- numere ----------
     360 ține multe cantități ca float32 (0.9100000262 în loc de 0.91): păstrăm cea mai
     scurtă zecimală care dă același float32. */
  function curat(x) {
    x = +x || 0;
    if (Math.fround(x) === x) for (let d = 0; d <= 8; d++) { const v = +x.toFixed(d); if (Math.fround(v) === Math.fround(x)) return v; }
    return +x.toFixed(6);
  }
  const zec = (v) => { const s = String(v); const i = s.indexOf('.'); return i < 0 ? 0 : s.length - i - 1; };
  const r4 = (x) => Math.round((+x || 0) * 10000) / 10000;
  const TIP = { 1: 'M', 2: 'O', 3: 'U', 4: 'T' };          // ProvenienceType al resursei
  const CHEIE = { M: 'a', O: 'b', U: 'c', T: 'd' };        // preturi.a..d din aplicație

  /* ---------- citirea bazei ---------- */
  function randuri(db, sql, par) {
    const st = db.prepare(sql); const out = [];
    try { if (par) st.bind(par); while (st.step()) out.push(st.getAsObject()); } finally { st.free(); }
    return out;
  }
  function areTabel(db, t) { return randuri(db, "select name from sqlite_master where type='table' and name=?", [t]).length > 0; }
  const nesters = (r) => !(+r.Deleted);

  /* recapitulațiile: randurile investiției (EstimateId 0) și cele ale devizului, care le înlocuiesc pe cele de același tip */
  function procente(rev, estId, avert, eticheta) {
    const pe = (r) => (+r.EstimateId || 0);
    const proprii = rev.filter((r) => pe(r) === estId);
    const tipuri = new Set(proprii.map((r) => +r.Type || 0));
    const rr = rev.filter((r) => pe(r) === 0 && !tipuri.has(+r.Type || 0)).concat(proprii);
    const p = { cas: 0, somaj: 0, risc: 0, alte: 0, indirecte: 0, profit: 0 };
    const detalii = [];
    for (const r of rr.sort((a, b) => (+a.Position || 0) - (+b.Position || 0))) {
      const nume = repara(r.Name); const v = +r.Value || 0; const tip = +r.Type || 0; const apl = String(r.Aplied || '');
      detalii.push({ nume, valoare: v, unitate: r.ValueType || '', tip, aplicat: apl });
      if (r.ValueType && r.ValueType !== '%') { avert.push(`${eticheta}: recapitulația „${nume}” e o sumă fixă (${v} ${r.ValueType}); n-am preluat-o, aplicația lucrează doar cu procente.`); continue; }
      if (tip === 0) {
        if (apl !== '2') avert.push(`${eticheta}: „${nume}” (${v}%) se aplica în 360 pe „${apl}”; aici l-am pus la contribuții, care se aplică doar pe manoperă.`);
        p.cas += v;
      } else if (tip === 1) {
        if (apl !== '1234') avert.push(`${eticheta}: cheltuielile indirecte se aplicau în 360 pe „${apl}”; aici se aplică pe tot.`);
        p.indirecte += v;
      } else if (tip === 2) {
        if (apl !== '1234') avert.push(`${eticheta}: profitul se aplica în 360 pe „${apl}”; aici se aplică pe tot.`);
        p.profit += v;
      } else avert.push(`${eticheta}: n-am recunoscut recapitulația „${nume}” (tip ${tip}, ${v}%); n-am preluat-o.`);
    }
    p.cas = r4(p.cas); p.indirecte = r4(p.indirecte); p.profit = r4(p.profit);
    return { p, detalii };
  }

  /* un articol 360 (cu resursele lui) → un articol al aplicației */
  function articol(a, res, avert, eticheta, poz) {
    const cine = `poz. ${poz} (${repara(a.Symbol).trim()})`;
    const sum = { M: 0, O: 0, U: 0, T: 0 }, pct = { M: 0, O: 0, U: 0, T: 0 };
    const reteta = [];
    for (const r of res) {
      const t = TIP[+r.ProvenienceType] || null;
      const um = repara(r.MeasureUnit).trim(); const q = curat(r.Quantity); const p = r4(r.Price);
      const x = { tip: t || '?', simbol: repara(r.Symbol), denumire: repara(r.Name), um, cons: q, pret: p };
      if (r.Supplier) x.furnizor = repara(r.Supplier);
      if (r.Provenience === 'L') { x.lista = repara(r.ProvenienceName); if (!(+r.Price)) x.necompletat = true; }
      if (+r.Weight) x.greutate = curat(r.Weight);
      reteta.push(x);
      if (!t) { avert.push(`${eticheta}, ${cine}: resursa ${x.simbol} are un tip necunoscut (${r.ProvenienceType}); n-am inclus-o în preț.`); continue; }
      if (um === '%') pct[t] += +r.Quantity || 0;          // „Material mărunt 10 %” = 10 % din celelalte resurse de același tip
      else sum[t] += (+r.Quantity || 0) * (+r.Price || 0);
    }
    let pr = null;
    if (res.length) { pr = {}; for (const t of ['M', 'O', 'U', 'T']) pr[CHEIE[t]] = r4(sum[t] * (1 + pct[t] / 100)); }
    const rs = { a: +a.RSMaterialsOP || 0, b: +a.RSLaborOP || 0, c: +a.RSEquipmentsOP || 0, d: +a.RSTransportsOP || 0 };
    const totRs = rs.a + rs.b + rs.c + rs.d;
    if (!pr) {
      if (totRs > 0) pr = { a: r4(rs.a), b: r4(rs.b), c: r4(rs.c), d: r4(rs.d) };
      else {
        const t = TIP[+a.ProvenienceType];                // resursă pusă direct ca poziție în deviz
        pr = { a: 0, b: 0, c: 0, d: 0 }; pr[t ? CHEIE[t] : 'a'] = r4(a.Price);
        if (!t && +a.Price) avert.push(`${eticheta}, ${cine}: nu are defalcarea prețului; am pus tot prețul (${r4(a.Price)}) la materiale.`);
      }
    }
    const totPr = pr.a + pr.b + pr.c + pr.d;
    if (+a.Price && Math.abs(totPr - +a.Price) > Math.max(0.01, 1e-4 * +a.Price)) avert.push(`${eticheta}, ${cine}: prețul unitar din 360 e ${r4(a.Price)}, iar din resurse reiese ${r4(totPr)}.`);
    for (const x of reteta) if (x.necompletat) avert.push(`${eticheta}, ${cine}: resursa din listă „${x.lista || x.denumire}” e necompletată și fără preț în 360.`);

    const q = curat(a.Quantity); const um = repara(a.MeasureUnit).trim();
    const linie = linieNoua(um);
    linie.expr = String(q).replace('.', ',');
    const o = {
      simbol: repara(a.Symbol).trim(), denumire: repara(a.Name).replace(/\s+/g, ' ').trim(), um,
      linii: [linie], zecimale: Math.max(2, Math.min(4, zec(q))), preturi: pr, pretSursa: 'manual',
      sursa360: { id: +a.ArticleId, pret: r4(a.Price) }, reteta360: reteta
    };
    if (a.Formula) o.sursa360.formula = repara(a.Formula);
    return articolNou(o);
  }

  /* citirea întregului fișier: investiții → obiecte → devize → articole */
  function citesteDb(db) {
    for (const t of ['_estimationinvestments', '_estimationobjects', '_estimationestimates', '_estimationarticles'])
      if (!areTabel(db, t)) throw new Error('Fișierul nu pare un export 360 Desktop (lipsește tabelul ' + t + ').');
    const rev = areTabel(db, '_estimationrevisions') ? randuri(db, 'select * from _estimationrevisions').filter(nesters) : [];
    const inv = randuri(db, 'select * from _estimationinvestments order by Position, InvestmentId').filter(nesters);
    const out = [];
    for (const I of inv) {
      const avert = [];
      const it = { nume: repara(I.Name).trim() || 'Investiție ' + I.InvestmentId, simbol: repara(I.Symbol), data: I.Date || '', tva: +I.VAT || 0,
        moneda: I.AltCurrencyName ? { nume: repara(I.AltCurrencyName), curs: +I.AltCurrencyRate || 0, data: I.AltCurrencyDate || '' } : null,
        obiecte: [], avert };
      const revI = rev.filter((r) => +r.InvestmentId === +I.InvestmentId);
      for (const O of randuri(db, 'select * from _estimationobjects where InvestmentId=? order by Position, ObjectId', [I.InvestmentId]).filter(nesters)) {
        const ob = { nume: repara(O.Name).trim() || 'Obiect ' + O.ObjectId, simbol: repara(O.Symbol), devize: [] };
        for (const E of randuri(db, 'select * from _estimationestimates where ObjectId=? order by Position, EstimateId', [O.ObjectId]).filter(nesters)) {
          const nume = repara(E.Name).trim() || 'Deviz ' + E.EstimateId;
          const et = ob.nume + ' / ' + nume;
          const toate = randuri(db, 'select * from _estimationarticles where EstimateId=? order by Position, PositionInArticle, ArticleId', [E.EstimateId]).filter(nesters);
          const copii = new Map();
          for (const r of toate) if (+r.ParentArticleId) { if (!copii.has(+r.ParentArticleId)) copii.set(+r.ParentArticleId, []); copii.get(+r.ParentArticleId).push(r); }
          const elemente = [];
          for (const a of toate) {
            if (+a.ParentArticleId) continue;
            if (!['A', 'AR', 'L'].includes(a.Provenience)) avert.push(`${et}: poziția ${repara(a.Symbol)} are proveniența „${a.Provenience}”, pe care n-o cunosc; am preluat-o ca articol.`);
            elemente.push(articol(a, copii.get(+a.ArticleId) || [], avert, et, elemente.length + 1));
          }
          const orfane = toate.filter((r) => +r.ParentArticleId && !toate.some((a) => +a.ArticleId === +r.ParentArticleId));
          if (orfane.length) avert.push(`${et}: ${orfane.length} resurse nu aparțin niciunui articol din deviz; le-am lăsat deoparte.`);
          let v360 = null;
          try { const av = JSON.parse(E.ArticlesValues || '{}'); const d0 = av.deduction0 || Object.values(av)[0]; if (d0) v360 = { total: +d0.Total || 0, valoare: +d0.Value || 0, M: +d0.Materials || 0, O: +d0.Labor || 0, U: +d0.Equipments || 0, T: +d0.Transports || 0 }; } catch (e) {}
          const pc = procente(revI, +E.EstimateId, avert, et);
          ob.devize.push({ nume, simbol: repara(E.Symbol), data: E.Date || '', tva: +E.VAT || 0, elemente, procente: pc.p, recapitulatii: pc.detalii, v360, id: +E.EstimateId });
        }
        it.obiecte.push(ob);
      }
      const nOrf = randuri(db, 'select count(*) n from _estimationarticles where EstimateId=0 and Deleted=0')[0].n;
      if (nOrf) avert.push(`${nOrf} poziții din fișier nu aparțin niciunui deviz (resturi sau articole de bibliotecă din 360); nu le-am importat.`);
      const nr = new Map(); for (const a of avert) nr.set(a, (nr.get(a) || 0) + 1);
      it.avert = [...nr].map(([a, n]) => (n > 1 ? a + ` (de ${n} ori)` : a));
      out.push(it);
    }
    return out;
  }

  /* un deviz → o listă a aplicației (același format ca un .json salvat de aplicație) */
  function listaDinDeviz(it, ob, dv, antetBaza) {
    const p = proiectNou();
    if (antetBaza) ['adresa', 'proiectant', 'inregistrare', 'semnatura', 'proiectantAntem'].forEach((k) => { if (antetBaza[k] != null) p.antet[k] = antetBaza[k]; });
    const cat = dv.nume.toLocaleUpperCase('ro-RO');
    p.antet.obiectiv = it.nume; p.antet.obiect = 'Obiectul: ' + ob.nume; p.antet.categorie = cat; p.antet.titluAntem = 'ANTEMĂSURĂTOARE ' + cat;
    Object.assign(p.procente, dv.procente);
    p.elemente = dv.elemente;
    p.import360 = { data: new Date().toISOString(), investitie: it.nume, obiect: ob.nume, deviz: dv.nume, idDeviz: dv.id, dataDeviz: dv.data, tva: dv.tva || it.tva, recapitulatii: dv.recapitulatii, valori360: dv.v360 };
    return p;
  }

  /* ---------- legarea în aplicație ----------
     Scriptul aplicației e închis într-o funcție, așa că îi dă acestui fișier, la pornire,
     funcțiile de care are nevoie: window.Import360(api) întoarce { importa, retetaHtml }. */
  const NUME_TIP = { M: 'Material', O: 'Manoperă', U: 'Utilaj', T: 'Transport' };
  const lei = (x) => (x == null ? '—' : (+x).toLocaleString('ro-RO', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  const fmtN = (x) => (+x).toLocaleString('ro-RO', { maximumFractionDigits: 6 });

  function leaga(A) {
    proiectNou = A.proiectNou; articolNou = A.articolNou; linieNoua = A.linieNoua; nid = A.nid;
    const esc = A.esc;

    async function incarcaSql() {
      if (!window.initSqlJs) await A.loadScript('sql-wasm-inline.js');
      if (!window.__sql360) window.__sql360 = await window.initSqlJs();
      return window.__sql360;
    }
    async function importa(file) {
      const libDir = A.libDir();
      if (!libDir || A.libStare() !== 'ok') { A.alertModal('Alege întâi librăria', '<p>Importul din 360 Desktop creează un proiect nou în librărie, cu câte o listă pentru fiecare deviz. Alege întâi folderul librăriei.</p>'); return; }
      A.toast('Citesc ' + file.name + '…', 5000);
      const SQL = await incarcaSql();
      const db = new SQL.Database(new Uint8Array(await file.arrayBuffer()));
      let inv;
      try { inv = citesteDb(db); } finally { db.close(); }
      if (!inv.length) { A.alertModal('Nimic de importat', '<p>Fișierul nu conține nicio investiție.</p>'); return; }
      const rapoarte = [];
      for (const it of inv) {
        const numeDir = await A.numeLiber(libDir, A.numeSigur(it.nume) || 'Import 360', '');
        const dir = await libDir.getDirectoryHandle(numeDir, { create: true });
        const multe = it.obiecte.length > 1;
        const liste = [];
        for (const ob of it.obiecte) for (const dv of ob.devize) {
          const p = listaDinDeviz(it, ob, dv, null);
          const fis = await A.numeLiber(dir, A.numeSigur((multe ? ob.nume + ' - ' : '') + dv.nume) || 'Deviz', '.json');
          await A.scrieFisier(dir, fis, JSON.stringify(p, null, 1));
          const rez = A.rezumaLista(JSON.parse(JSON.stringify(p))) || {};
          liste.push({ fis, ob: ob.nume, dv: dv.nume, art: p.elemente.length, res: p.elemente.reduce((n, e) => n + (e.reteta360 || []).length, 0), vo: rez.vo || 0, v360: dv.v360 ? dv.v360.valoare : null, procente: dv.procente });
        }
        await A.scrieFisier(dir, '_import-360.json', JSON.stringify({ sursa: file.name, data: new Date().toISOString(), investitie: { nume: it.nume, simbol: it.simbol, data: it.data, tva: it.tva, moneda: it.moneda }, liste, avertismente: it.avert }, null, 1));
        A.deschideInLib(numeDir);
        rapoarte.push({ it, numeDir, liste });
      }
      await A.libCiteste();
      if (rapoarte.length === 1) { try { await A.setPrCur(rapoarte[0].numeDir, true); } catch (e) { console.warn(e); } }
      A.renderLib();
      arataRaport(file.name, rapoarte);
      return rapoarte;
    }

    function arataRaport(numeFis, rapoarte) {
      const t = document.querySelector('#toast'); if (t) t.classList.remove('show');
      let h = '';
      for (const { it, numeDir, liste } of rapoarte) {
        h += `<p>Din <b>${esc(numeFis)}</b> am creat proiectul <b>${esc(numeDir)}</b>, cu ${liste.length} ${liste.length === 1 ? 'listă' : 'liste'}:</p>`;
        h += `<table class="imp360"><thead><tr><th>Listă</th><th class="n">Art.</th><th class="n">Resurse</th><th class="n">Valoare 360</th><th class="n">Valoare aici</th></tr></thead><tbody>`;
        for (const L of liste) {
          const dif = L.v360 != null ? L.vo - L.v360 : null;
          h += `<tr><td>${esc(L.fis.replace(/\.json$/i, ''))}<div class="mut">CAM ${lei(L.procente.cas)}% · indirecte ${lei(L.procente.indirecte)}% · profit ${lei(L.procente.profit)}%</div></td><td class="n">${L.art}</td><td class="n">${L.res}</td><td class="n">${lei(L.v360)}</td><td class="n">${lei(L.vo)}${dif != null && Math.abs(dif) >= 0.01 ? `<div class="mut">${dif > 0 ? '+' : ''}${lei(dif)}</div>` : ''}</td></tr>`;
        }
        h += '</tbody></table>';
        h += '<p class="mut">Valorile sunt fără TVA. Diferențele mici vin din rotunjirea prețurilor unitare la 2 zecimale, pe care o face aplicația. Prețurile articolelor sunt marcate „manual”, ca să nu fie înlocuite cu prețurile WinDoc.</p>';
        if (it.avert.length) h += `<p><b>De verificat (${it.avert.length}):</b></p><ul>${it.avert.slice(0, 40).map((a) => `<li>${esc(a)}</li>`).join('')}${it.avert.length > 40 ? `<li>… și încă ${it.avert.length - 40}; lista întreagă e în _import-360.json din folderul proiectului.</li>` : ''}</ul>`;
      }
      A.alertModal('Import din 360 Desktop', h);
    }

    // rețeta 360 a articolului, ca detaliu sub denumire (doar citire)
    function retetaHtml(e) {
      if (!e.reteta360 || !e.reteta360.length) return '';
      const rows = e.reteta360.map((r) => `<tr class="${r.necompletat ? 'lip' : ''}"><td>${esc(NUME_TIP[r.tip] || r.tip)}</td><td>${esc(r.simbol)}</td><td>${esc(r.denumire)}${r.lista && r.lista !== r.denumire ? ` <span class="mut">(listă: ${esc(r.lista)})</span>` : ''}</td><td>${esc(r.um)}</td><td class="n">${fmtN(r.cons)}</td><td class="n">${r.um === '%' ? '' : fmtN(r.pret)}</td></tr>`).join('');
      return `<details class="r360"><summary>Rețeta din 360 Desktop: ${e.reteta360.length} resurse</summary><table><thead><tr><th>Tip</th><th>Cod</th><th>Denumire</th><th>UM</th><th class="n">Consum</th><th class="n">Preț</th></tr></thead><tbody>${rows}</tbody></table></details>`;
    }

    const css = document.createElement('style');
    css.textContent = `
      .imp360 { border-collapse: collapse; width: 100%; margin: 6px 0 10px; font-size: 12.5px; }
      .imp360 th, .imp360 td { border-bottom: 1px solid var(--line); padding: 4px 6px; text-align: left; vertical-align: top; }
      .imp360 .n { text-align: right; white-space: nowrap; }
      details.r360 { margin: 4px 0 6px; font-size: 12px; }
      details.r360 summary { cursor: pointer; opacity: .75; }
      details.r360 table { border-collapse: collapse; width: 100%; margin-top: 4px; }
      details.r360 td, details.r360 th { padding: 2px 6px; border-bottom: 1px solid var(--line); text-align: left; }
      details.r360 .n { text-align: right; white-space: nowrap; }
      details.r360 .lip { color: #d9822b; }`;
    document.head.appendChild(css);

    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = '.sqlite,.sqlite3,.db'; inp.hidden = true; inp.id = 'fImport360';
    document.body.appendChild(inp);
    inp.addEventListener('change', async () => {
      const f = inp.files[0]; inp.value = ''; if (!f) return;
      try { await importa(f); } catch (e) { console.error(e); A.alertModal('Importul nu a reușit', '<p>' + esc(e.message) + '</p>'); }
    });

    return { importa, retetaHtml, alege: () => inp.click() };
  }

  // funcțiile aplicației, primite la legare
  let proiectNou, articolNou, linieNoua, nid;

  if (typeof window === 'undefined') {   // pentru teste în Node
    globalThis.IMP360 = { repara, curat, citesteDb, listaDinDeviz, setModel: (m) => { proiectNou = m.proiectNou; articolNou = m.articolNou; linieNoua = m.linieNoua; nid = m.nid; } };
    return;
  }
  window.Import360 = leaga;
  window.IMP360 = { repara, curat, citesteDb, listaDinDeviz };
})();
