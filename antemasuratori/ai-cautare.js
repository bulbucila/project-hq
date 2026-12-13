/* =====================================================================
   Căutare de articole WinDoc cu AI (Claude, prin cheia API a biroului)
   Folosit de antemasuratoare.html și de cautare-articole.html.

   Cum lucrează:
   1. AI-ul împarte descrierea în lucrări și propune cuvinte-cheie (rădăcini) pentru fiecare;
   2. pagina caută local, în toate cele ~234.000 de articole, candidații cei mai potriviți;
   3. AI-ul alege din candidați articolele potrivite (exact sau de asimilat) și spune de ce.
   Baza de articole nu pleacă din calculator: la AI ajung doar descrierea și câteva zeci
   de denumiri candidate pentru fiecare lucrare.
   ===================================================================== */
(function () {
  'use strict';
  const API = 'https://api.anthropic.com/v1/messages';
  const MODELE = {
    'claude-sonnet-5-5': { n: 'Claude Sonnet 5.5 (recomandat)', in: 2, out: 10 },
    'claude-haiku-5-5': { n: 'Claude Haiku 5.5 (mai ieftin, mai puțin atent)', in: 0.10, out: 0.50 },
    'claude-opus-5-5': { n: 'Claude Opus 5.5 (cel mai atent, mai scump)', in: 4, out: 20 }
  };
  const K_CHEIE = 'ai-cheie', K_MODEL = 'ai-model', K_TEXT = 'ai-ultimul-text';
  const ls = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
    del(k) { try { localStorage.removeItem(k); } catch (e) {} }
  };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const DIA = { 'ă': 'a', 'â': 'a', 'î': 'i', 'ș': 's', 'ş': 's', 'ț': 't', 'ţ': 't', 'á': 'a', 'é': 'e', 'í': 'i', 'ó': 'o', 'ö': 'o', 'ú': 'u', 'ü': 'u' };
  const norm = (s) => String(s || '').toLowerCase().replace(/[^\x00-\x7f]/g, (c) => DIA[c] || c);

  let cfg = null;          // { date(), insereaza(arts)|null, poateInsera(), tinta(), adauga(art)|null, arata(simbol)|null }
  let ultim = null;        // ultimul rezultat: { lucrari:[{lucrare, nota, articole:[{i, potrivire, motiv}]}], cost, model }
  let ctrl = null;         // AbortController pentru căutarea în curs
  let root = null;

  /* ---------------- stil ---------------- */
  const CSS = `
  .aic [hidden] { display: none !important; }
  .aic-bg { position: fixed; inset: 0; background: var(--scrim2, rgba(15,23,42,.5)); z-index: 80; display: flex; align-items: center; justify-content: center; }
  .aic { background: var(--panel, #fff); color: var(--tx, #111); border: 1px solid var(--line, #ddd); border-radius: 14px; box-shadow: var(--sh4, 0 20px 50px rgba(0,0,0,.3)); width: min(1000px, calc(100% - 32px)); max-height: 90vh; display: flex; flex-direction: column; font-size: 13.5px; }
  .aic-h { display: flex; align-items: center; gap: 10px; padding: 14px 18px 10px; border-bottom: 1px solid var(--line, #ddd); }
  .aic-h h3 { margin: 0; font-size: 16px; font-weight: 650; }
  .aic-h .aic-sp { flex: 1; }
  .aic-h .aic-mod { color: var(--mut, #666); font-size: 12.5px; }
  .aic-b { padding: 12px 18px; overflow: auto; flex: 1; min-height: 0; }
  .aic-f { display: flex; align-items: center; gap: 10px; padding: 10px 18px 14px; border-top: 1px solid var(--line, #ddd); flex-wrap: wrap; }
  .aic-f .aic-sp { flex: 1; }
  .aic textarea { width: 100%; box-sizing: border-box; min-height: 84px; resize: vertical; border: 1px solid var(--line, #ccc); border-radius: var(--rb, 8px); padding: 9px 11px; background: var(--field, #fff); color: var(--tx, #111); font: inherit; font-size: 14px; line-height: 1.4; }
  .aic textarea:focus, .aic input:focus, .aic select:focus { outline: none; border-color: var(--acc3, #14b8a6); box-shadow: var(--ring, 0 0 0 3px rgba(20,184,166,.25)); }
  .aic-run { display: flex; gap: 10px; align-items: center; margin: 10px 0 4px; flex-wrap: wrap; }
  .aic-st { color: var(--mut, #666); font-size: 13px; }
  .aic-st.err { color: var(--rdtx, #b91c1c); }
  .aic-hint { color: var(--mut, #666); font-size: 12.5px; margin: 6px 0 0; line-height: 1.45; }
  .aic-l { margin: 14px 0 6px; border: 1px solid var(--line, #ddd); border-radius: 10px; overflow: hidden; }
  .aic-l > .aic-lt { display: flex; gap: 8px; align-items: baseline; padding: 8px 12px; background: var(--panel2, #f6f6f6); font-weight: 600; }
  .aic-l > .aic-lt .aic-n { color: var(--mut, #666); font-weight: 600; }
  .aic-l > .aic-nota { padding: 6px 12px; color: var(--amtx, #92400e); background: var(--ambg, #fffbeb); font-size: 12.5px; border-top: 1px solid var(--line, #ddd); }
  .aic-a { display: grid; grid-template-columns: 22px 104px minmax(0, 1fr) 44px auto; gap: 4px 10px; align-items: start; padding: 8px 12px; border-top: 1px solid var(--line, #ddd); }
  .aic-a:hover { background: var(--hover, #f3f4f6); }
  .aic-a input { margin-top: 3px; }
  .aic-a .aic-s { font-weight: 700; word-break: break-word; }
  .aic-a .aic-d { line-height: 1.35; }
  .aic-a .aic-m { grid-column: 3 / 6; color: var(--mut, #666); font-size: 12.5px; }
  .aic-a .aic-u { color: var(--tx2, #333); }
  .aic-a .aic-act { display: flex; gap: 4px; }
  .aic-a .aic-act button { padding: 2px 8px; font-size: 12.5px; }
  .aic-tag { display: inline-block; font-size: 11px; font-weight: 600; border-radius: 999px; padding: 0 7px; margin-right: 6px; vertical-align: 1px; }
  .aic-tag.ex { color: var(--grtx, #166534); background: var(--grbg, #dcfce7); border: 1px solid var(--grl, #bbf7d0); }
  .aic-tag.as { color: var(--amtx, #92400e); background: var(--ambg, #fffbeb); border: 1px solid var(--aml, #fde68a); }
  .aic-ed { color: var(--mut, #666); font-size: 11.5px; }
  .aic-set label { display: flex; flex-direction: column; gap: 4px; margin: 10px 0; font-size: 12.5px; color: var(--mut, #666); }
  .aic-set input, .aic-set select { border: 1px solid var(--line, #ccc); border-radius: var(--rb, 8px); padding: 7px 9px; background: var(--field, #fff); color: var(--tx, #111); font: inherit; font-size: 14px; }
  .aic-set ol { margin: 6px 0; padding-left: 20px; line-height: 1.5; }
  .aic-set .aic-ok { color: var(--grtx, #166534); }
  .aic-tinta { color: var(--mut, #666); font-size: 12.5px; }
  .aic-spin { display: inline-block; width: 14px; height: 14px; border: 2px solid var(--line2, #ccc); border-top-color: var(--acc, #14b8a6); border-radius: 50%; animation: aicrot .8s linear infinite; vertical-align: -2px; }
  @keyframes aicrot { to { transform: rotate(360deg); } }
  `;
  function stil() {
    if (document.getElementById('aic-css')) return;
    const s = document.createElement('style'); s.id = 'aic-css'; s.textContent = CSS; document.head.appendChild(s);
  }

  /* ---------------- apelul la API ---------------- */
  function eroareAPI(status, j) {
    const m = (j && j.error && j.error.message) || '';
    if (status === 401) return 'Cheia API nu e valabilă (poate a fost ștearsă sau copiată greșit). Verific-o în Setări.';
    if (status === 403) return 'Cheia nu are drept de acces la acest model. ' + m;
    if (status === 404) return 'Modelul ales nu e disponibil pentru cheia ta. Alege alt model în Setări. ' + m;
    if (status === 400 && /credit/i.test(m)) return 'Contul API nu mai are credit. Adaugă credit în Claude Console (Billing).';
    if (status === 429) return 'Limita de cereri a contului a fost atinsă. Încearcă din nou peste un minut.';
    if (status === 529 || status >= 500) return 'Serviciul AI e suprasolicitat momentan. Încearcă din nou peste puțin timp.';
    return 'Eroare de la serviciul AI (' + status + '): ' + m;
  }
  async function apel(system, user, maxTok, cost) {
    const cheie = ls.get(K_CHEIE, ''); const model = ls.get(K_MODEL, 'claude-sonnet-5-5');
    let r;
    try {
      r = await fetch(API, {
        method: 'POST', signal: ctrl && ctrl.signal,
        headers: { 'x-api-key': cheie, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true', 'content-type': 'application/json' },
        body: JSON.stringify({ model, max_tokens: maxTok, system, messages: [{ role: 'user', content: user }] })
      });
    } catch (e) {
      if (e.name === 'AbortError') throw e;
      throw new Error('Nu pot ajunge la api.anthropic.com. Verifică legătura la internet (sau dacă firewall-ul biroului blochează adresa).');
    }
    let j = null; try { j = await r.json(); } catch (e) {}
    if (!r.ok) throw new Error(eroareAPI(r.status, j));
    const u = j.usage || {}; const p = MODELE[model] || MODELE['claude-sonnet-5-5'];
    cost.in += u.input_tokens || 0; cost.out += u.output_tokens || 0;
    cost.usd += ((u.input_tokens || 0) * p.in + (u.output_tokens || 0) * p.out) / 1e6;
    const text = (j.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('');
    const a = text.indexOf('{'), b = text.lastIndexOf('}');
    if (a < 0 || b < a) throw new Error('Răspunsul AI nu a putut fi citit. Încearcă din nou.');
    try { return JSON.parse(text.slice(a, b + 1)); } catch (e) { throw new Error('Răspunsul AI nu a putut fi citit' + (j.stop_reason === 'max_tokens' ? ' (prea lung — împarte descrierea în mai puține lucrări).' : '. Încearcă din nou.')); }
  }

  const SYS1 = `Ești inginer devizier în România. Cunoști normele de deviz românești (indicatoarele republicane: C, Ts, RpC, Iz, S, I, E, D, AC etc.) și felul în care sunt formulate denumirile articolelor de deviz în baza WinDoc. Utilizatorul (proiectant) descrie una sau mai multe lucrări. Tu pregătești căutări de cuvinte-cheie în denumirile articolelor.
Reguli:
- Împarte textul în lucrări distincte (cel mult 8). O lucrare = o operație de deviz (de ex. „tencuieli interioare” și „glet” sunt două lucrări). Păstrează ordinea din text.
- Pentru fiecare lucrare dai 3–5 căutări. O căutare are 2–4 rădăcini de cuvinte care apar în denumirea articolului; prima rădăcină e felul lucrării, cuvântul cu care începe de obicei denumirea (de ex. „tencuiel”, „zugrav”, „beton”, „placaj”, „pardoseal”, „sapatur”). Rădăcinile: litere mici, fără diacritice, trunchiate la rădăcină (de ex. „tencuiel”, „interioar”, „zugrav”, „lavabil”, „beton”, „armatur”, „cofraj”, „hidroizol”, „termoizol”, „polistiren”, „gresie”, „pardoseal”).
- Fără cuvinte de legătură, fără unități de măsură, fără cifre și dimensiuni.
- Variază căutările: termenul tehnic, sinonime, formulări vechi din norme (de ex. „glet” / „gletuire”, „sapa” / „sape”, „invelitoare” / „acoperis”).
- „prefixe” e opțional: începuturi de simbol (de ex. „CA02”, „TSA”), numai dacă ești sigur.
Răspunde DOAR cu JSON, fără alt text:
{"lucrari":[{"lucrare":"descriere scurtă în română","cautari":[["rad1","rad2"],["rad3","rad4","rad5"]],"prefixe":[]}]}`;

  const SYS2 = `Ești inginer devizier în România și alegi articole de deviz din baza WinDoc pentru lista de cantități (formularul F3). Pentru fiecare lucrare primești articole candidate numerotate: număr, simbol, UM, denumire, apoi capitolul și ediția normei. Alegi DOAR din candidații lucrării respective.
Reguli:
- Pentru fiecare lucrare alege 1–4 articole, cel mai potrivit primul. Dacă lucrarea cuprinde mai multe operații distincte (de ex. amorsare + glet + vopsire), poți alege câte un articol pentru fiecare operație.
- „potrivire”: „exact” dacă articolul descrie chiar lucrarea; „asimilat” dacă e doar cel mai apropiat și proiectantul îl va asimila. La „asimilat” spune în „motiv” ce diferă.
- „motiv”: o propoziție scurtă, în română, despre de ce se potrivește.
- La articole echivalente preferă ediția folosită de proiectant (e precizată în mesaj) și unitatea de măsură firească pentru lucrare.
- Dacă niciun candidat nu se potrivește, lasă „articole” gol și scrie în „nota” ce ar trebui căutat manual (cuvinte sau indicator).
- „nota” poate avea și o observație scurtă utilă (de ex. ce operații mai trebuie adăugate). Altfel lasă-l gol.
Răspunde DOAR cu JSON, fără alt text:
{"lucrari":[{"lucrare":"...","articole":[{"nr":12,"simbol":"CA02B1","potrivire":"exact","motiv":"..."}],"nota":""}]}`;

  /* ---------------- căutarea locală a candidaților ---------------- */
  const ED = ['2006', '1999', '1991', '1981', 'tehn. noi', 'muncă'];
  const ED_LUNG = ['Republicane 2006 (simboluri cu %)', 'Republicane 1999 (simboluri cu #)', 'Republicane 1991', 'Republicane 1981 (simboluri fără sufix)', 'Tehnologii noi (simboluri cu +)', 'Muncă'];
  function candidati(D, lucrari, editii) {
    const ed = editii && editii.length ? editii : [3];
    const n = D.SIM.length;
    const stems = new Map();   // stem -> { hits: Uint8Array, df }
    const curata = (s) => norm(s).replace(/[^a-z0-9]/g, '');
    for (const L of lucrari) for (const q of L.cautari) for (const s of q) {
      const t = curata(s); if (t.length < 2 || stems.has(t)) continue;
      const h = new Uint8Array(n); let df = 0;
      for (let i = 0; i < n; i++) if (D.TXT[i].indexOf(t) !== -1) { h[i] = 1; df++; }
      stems.set(t, { h, df, idf: Math.log((n + 1) / (df + 1)) });
    }
    const META = window.WINDOC_META || {};
    return lucrari.map((L) => {
      const sc = new Map();
      const prefixe = (L.prefixe || []).map(curata).filter((p) => p.length >= 2);
      const cautari = L.cautari.map((q) => q.map(curata).filter((t) => stems.has(t)));
      // o căutare suplimentară, largă: toate rădăcinile lucrării, cel puțin două potrivite
      const toate = [...new Set(cautari.flat())];
      for (const [qi, q] of cautari.concat([toate]).entries()) {
        if (!q.length) continue;
        const larga = qi === cautari.length;
        const min = larga ? Math.min(2, q.length) : (q.length >= 3 ? q.length - 1 : q.length);
        const H = q.map((t) => stems.get(t).h), IDF = q.map((t) => stems.get(t).idf), nq = q.length;
        const sumIdf = IDF.reduce((s, x) => s + x, 0) || 1;
        for (let i = 0; i < n; i++) {
          let m = 0, s = 0;
          for (let k = 0; k < nq; k++) if (H[k][i]) { m++; s += IDF[k]; }
          if (m < min) continue;
          let v = s / sumIdf * (larga ? 0.85 : 1);
          // denumirile WinDoc încep cu felul lucrării: bonus dacă denumirea începe cu primul cuvânt al căutării
          if (!larga && H[0][i]) { const p0 = D.TXT[i].indexOf(q[0]) - D.SIMN[i].length - 1; if (p0 === 0) v += 0.35; else if (p0 > 0 && p0 < 25) v += 0.1; }
          if (prefixe.length && prefixe.some((p) => D.SIMN[i].startsWith(p))) v += 0.25;
          if (D.COL[i] === ed[0]) v += 0.06; else if (ed.includes(D.COL[i])) v += 0.03;
          v -= Math.min(D.DEN[i].length, 400) / 40000;   // la egalitate, denumirile mai scurte (mai generale) întâi
          if (!sc.has(i) || sc.get(i) < v) sc.set(i, v);
        }
      }
      // denumirile identice (de ex. același articol în RPC și RCS) intră de cel mult două ori
      const ord = [...sc.entries()].sort((a, b) => b[1] - a[1]); const top = []; const dup = new Map();
      // același articol în mai multe ediții (CF08B, CF08B#, CF08B%) intră o singură dată, din ediția preferată
      const baze = new Set();
      for (const [i] of ord) {
        const k = D.TXT[i].slice(D.SIMN[i].length); const c = dup.get(k) || 0; if (c >= 2) continue;
        const b = D.SIMN[i].replace(/[\s%#+]/g, ''); if (baze.has(b)) continue;
        dup.set(k, c + 1); baze.add(b);
        top.push(i); if (top.length >= 60) break;
      }
      return top.map((i) => {
        const cap = D.CAP && D.CAP[i] >= 0 && META.capitole ? META.capitole[D.CAP[i]] : null;
        const ind = cap && META.indicatoare ? META.indicatoare[cap[2]] : null;
        return { i, scor: sc.get(i), cap: cap ? (ind ? ind[0] + ' – ' : '') + cap[1] : '', ed: D.COL[i] >= 0 ? ED[D.COL[i]] || '' : '' };
      });
    });
  }

  /* ---------------- fluxul complet ---------------- */
  async function cauta(text) {
    const D = cfg.date(); if (!D) throw new Error('Articolele WinDoc încă se încarcă. Încearcă din nou peste câteva secunde.');
    const cost = { in: 0, out: 0, usd: 0 };
    stare('<span class="aic-spin"></span> Pasul 1 din 2: AI-ul citește descrierea și alege cuvintele-cheie…');
    const r1 = await apel(SYS1, 'Lucrările de căutat:\n' + text, 2000, cost);
    const lucrari = (r1.lucrari || []).filter((L) => L && Array.isArray(L.cautari)).slice(0, 8)
      .map((L) => ({ lucrare: String(L.lucrare || ''), cautari: L.cautari.filter(Array.isArray).map((q) => q.map(String)), prefixe: Array.isArray(L.prefixe) ? L.prefixe.map(String) : [] }));
    if (!lucrari.length) throw new Error('AI-ul nu a recunoscut nicio lucrare în text. Descrie lucrarea mai concret.');
    stare('<span class="aic-spin"></span> Caut în baza de articole…');
    await new Promise((r) => setTimeout(r, 20));
    const pref = (cfg.editii && cfg.editii()) || [];
    const cand = candidati(D, lucrari, pref);
    let msg = 'Descrierea proiectantului:\n' + text + '\n';
    msg += 'Ediția de norme folosită de proiectant: ' + ED_LUNG[pref.length ? pref[0] : 3] + '. La articole echivalente, alege din această ediție.\n';
    lucrari.forEach((L, k) => {
      msg += `\nLucrarea ${k + 1}: ${L.lucrare}\nCandidați:\n`;
      if (!cand[k].length) msg += '(niciun candidat găsit)\n';
      cand[k].forEach((c, j) => { msg += `${j + 1}. ${D.SIM[c.i]} | ${D.UM[c.i]} | ${D.DEN[c.i].slice(0, 260)} | ${c.cap}${c.ed ? ' | ed. ' + c.ed : ''}\n`; });
    });
    stare('<span class="aic-spin"></span> Pasul 2 din 2: AI-ul alege articolele potrivite dintre ' + cand.reduce((s, c) => s + c.length, 0) + ' candidați…');
    const r2 = await apel(SYS2, msg, 4000, cost);
    const out = lucrari.map((L, k) => {
      const x = (r2.lucrari || [])[k] || {};
      const arts = []; const vazut = new Set();
      for (const a of (x.articole || [])) {
        let c = cand[k][(+a.nr || 0) - 1];
        if (!c || (a.simbol && norm(D.SIM[c.i]).replace(/\s/g, '') !== norm(a.simbol).replace(/\s/g, ''))) c = cand[k].find((y) => norm(D.SIM[y.i]).replace(/\s/g, '') === norm(a.simbol || '').replace(/\s/g, '')) || null;
        if (!c || vazut.has(c.i)) continue; vazut.add(c.i);
        arts.push({ i: c.i, ed: c.ed, potrivire: /asimil/i.test(a.potrivire || '') ? 'asimilat' : 'exact', motiv: String(a.motiv || '') });
      }
      return { lucrare: x.lucrare || L.lucrare, nota: String(x.nota || ''), articole: arts, nCand: cand[k].length };
    });
    return { lucrari: out, cost, model: ls.get(K_MODEL, 'claude-sonnet-5-5') };
  }

  /* ---------------- interfața ---------------- */
  function stare(h, err) { const s = root && root.querySelector('.aic-st'); if (s) { s.innerHTML = h; s.classList.toggle('err', !!err); } }
  function inchide() { if (ctrl) { ctrl.abort(); ctrl = null; } if (root) { root.remove(); root = null; } document.removeEventListener('keydown', taste, true); }
  function taste(ev) { if (ev.key === 'Escape' && root) { ev.stopPropagation(); inchide(); } }
  const fmtUsd = (x) => x < 0.01 ? 'sub 1 cent' : '≈ ' + x.toLocaleString('ro-RO', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' $';

  function deschide() {
    if (!cfg) return;
    stil(); inchide();
    root = document.createElement('div'); root.className = 'aic-bg';
    root.addEventListener('mousedown', (ev) => { if (ev.target === root) inchide(); });
    document.body.appendChild(root);
    document.addEventListener('keydown', taste, true);
    if (!ls.get(K_CHEIE, '')) setari(true); else principal();
  }
  function cadru(titlu, corp, subsol) {
    const model = MODELE[ls.get(K_MODEL, 'claude-sonnet-5-5')];
    root.innerHTML = `<div class="aic" role="dialog" aria-label="${esc(titlu)}"><div class="aic-h"><h3>${esc(titlu)}</h3><span class="aic-mod">${esc(model ? model.n.replace(/ \(.*/, '') : '')}</span><span class="aic-sp"></span><button class="ghost" data-x="setari" title="Cheia API și modelul">Setări</button><button class="ghost" data-x="inchide" title="Închide (Esc)">✕</button></div><div class="aic-b">${corp}</div><div class="aic-f">${subsol || ''}</div></div>`;
    root.querySelector('[data-x=inchide]').addEventListener('click', inchide);
    root.querySelector('[data-x=setari]').addEventListener('click', () => setari(false));
  }

  function principal() {
    const text = ls.get(K_TEXT, '');
    const poate = cfg.insereaza && cfg.poateInsera();
    cadru('Caută articole cu AI',
      `<textarea id="aicText" placeholder="Descrie lucrările în cuvinte, câte una pe rând. De exemplu:&#10;tencuieli interioare la pereți cu mortar var-ciment&#10;glet de ipsos și zugrăveli lavabile la tavane&#10;plintă din gresie h = 10 cm">${esc(text)}</textarea>
       <div class="aic-run"><button class="primary" id="aicGo">Caută</button><button id="aicStop" hidden>Oprește</button><span class="aic-st"></span></div>
       <div class="aic-hint">AI-ul propune articole din baza WinDoc: <span class="aic-tag ex">exact</span> când articolul descrie lucrarea, <span class="aic-tag as">asimilat</span> când e doar cel mai apropiat. Verifică întotdeauna alegerea. Ctrl+Enter pornește căutarea.</div>
       <div id="aicRez"></div>`,
      `<span class="aic-tinta" id="aicTinta"></span><span class="aic-sp"></span>${cfg.adauga ? '<button id="aicAdd">Adaugă bifate în lista F3</button>' : ''}${cfg.insereaza ? `<button class="primary" id="aicIns"${poate ? '' : ' disabled'}>Inserează bifate în antemăsurătoare</button>` : ''}`);
    const ta = root.querySelector('#aicText');
    ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
    ta.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) { ev.preventDefault(); porneste(); } });
    root.querySelector('#aicGo').addEventListener('click', porneste);
    root.querySelector('#aicStop').addEventListener('click', () => { if (ctrl) ctrl.abort(); });
    const ins = root.querySelector('#aicIns'); if (ins) ins.addEventListener('click', () => trimite('ins', bifate()));
    const add = root.querySelector('#aicAdd'); if (add) add.addEventListener('click', () => trimite('add', bifate()));
    root.querySelector('#aicRez').addEventListener('click', (ev) => {
      const b = ev.target.closest('button[data-a]'); if (!b) return;
      const i = +b.closest('[data-i]').dataset.i;
      if (b.dataset.a === 'arata') { cfg.arata(i); inchide(); } else trimite(b.dataset.a, [i]);
    });
    actualizeazaTinta();
    if (ultim) arataRezultat(ultim);
  }
  function actualizeazaTinta() {
    const t = root && root.querySelector('#aicTinta'); if (!t) return;
    if (!cfg.insereaza) { t.textContent = ''; return; }
    const poate = cfg.poateInsera();
    t.textContent = poate ? 'Se inserează ' + cfg.tinta() + '.' : 'Pentru inserare, deschide căutarea din aplicația de antemăsurători.';
    const ins = root.querySelector('#aicIns'); if (ins) ins.disabled = !poate;
  }
  const bifate = () => [...root.querySelectorAll('#aicRez input[type=checkbox]:checked')].map((c) => +c.closest('[data-i]').dataset.i);
  function trimite(ce, idx) {
    if (!idx.length) { stare('Bifează întâi articolele.', true); return; }
    const D = cfg.date(); const arts = idx.map((i) => ({ s: D.SIM[i], d: D.DEN[i], u: D.UM[i] }));
    if (ce === 'ins') { if (!cfg.poateInsera()) { actualizeazaTinta(); return; } cfg.insereaza(arts); }
    else cfg.adauga(arts);
    setTimeout(actualizeazaTinta, 300);
  }

  async function porneste() {
    const text = root.querySelector('#aicText').value.trim();
    if (!text) { stare('Scrie întâi ce lucrări cauți.', true); return; }
    if (!ls.get(K_CHEIE, '')) { setari(true); return; }
    ls.set(K_TEXT, text);
    ctrl = new AbortController();
    const go = root.querySelector('#aicGo'), st = root.querySelector('#aicStop');
    go.disabled = true; st.hidden = false; root.querySelector('#aicRez').innerHTML = '';
    try {
      ultim = await cauta(text);
      if (!root) return;
      arataRezultat(ultim);
    } catch (e) {
      if (!root) return;
      if (e.name === 'AbortError') stare('Căutarea a fost oprită.'); else { console.warn(e); stare(esc(e.message), true); }
    } finally {
      ctrl = null;
      if (root && root.querySelector('#aicGo')) { root.querySelector('#aicGo').disabled = false; root.querySelector('#aicStop').hidden = true; }
    }
  }
  function arataRezultat(R) {
    const D = cfg.date(); if (!D) return;
    const poate = cfg.insereaza && cfg.poateInsera();
    let h = '';
    R.lucrari.forEach((L, k) => {
      h += `<div class="aic-l"><div class="aic-lt"><span class="aic-n">${k + 1}.</span><span>${esc(L.lucrare)}</span></div>`;
      L.articole.forEach((a, j) => {
        const i = a.i;
        h += `<div class="aic-a" data-i="${i}"><input type="checkbox"${j === 0 ? ' checked' : ''} title="Bifează pentru inserare">
          <div class="aic-s">${esc(D.SIM[i])}<div class="aic-ed">${a.ed ? 'ed. ' + esc(a.ed) : ''}</div></div>
          <div class="aic-d"><span class="aic-tag ${a.potrivire === 'exact' ? 'ex' : 'as'}">${a.potrivire}</span>${esc(D.DEN[i])}</div>
          <div class="aic-u">${esc(D.UM[i])}</div>
          <div class="aic-act">${cfg.insereaza ? `<button data-a="ins" title="Inserează acest articol în antemăsurătoare"${poate ? '' : ' disabled'}>↳</button>` : ''}${cfg.adauga ? '<button data-a="add" title="Adaugă în lista F3">+</button>' : ''}${cfg.arata ? '<button data-a="arata" title="Arată articolul în lista de căutare, cu consumurile">Vezi</button>' : ''}</div>
          ${a.motiv ? `<div class="aic-m">${esc(a.motiv)}</div>` : ''}</div>`;
      });
      if (!L.articole.length && !L.nota) L.nota = L.nCand ? 'Niciun candidat nu s-a potrivit. Încearcă altă formulare.' : 'Nu am găsit candidați în bază pentru această lucrare. Încearcă altă formulare.';
      if (L.nota) h += `<div class="aic-nota">${esc(L.nota)}</div>`;
      h += `</div>`;
    });
    root.querySelector('#aicRez').innerHTML = h;
    const n = R.lucrari.reduce((s, L) => s + L.articole.length, 0);
    stare(`${n} articole propuse pentru ${R.lucrari.length} ${R.lucrari.length === 1 ? 'lucrare' : 'lucrări'} · cost ${fmtUsd(R.cost.usd)} (${(R.cost.in + R.cost.out).toLocaleString('ro-RO')} tokeni)`);
  }

  function setari(prima) {
    const cheie = ls.get(K_CHEIE, ''); const model = ls.get(K_MODEL, 'claude-sonnet-5-5');
    const opt = Object.entries(MODELE).map(([k, v]) => `<option value="${k}"${k === model ? ' selected' : ''}>${esc(v.n)}</option>`).join('');
    cadru('Setări pentru căutarea cu AI', `<div class="aic-set">
      ${prima ? '<p>Căutarea cu AI folosește <b>Claude</b> printr-o cheie API a biroului. Contul API se plătește separat de abonamentul Claude, după consum: o căutare costă de obicei 1–5 cenți cu modelul recomandat.</p>' : ''}
      <p><b>Cum obții cheia</b> (o singură dată):</p>
      <ol><li>Intră pe <b>platform.claude.com</b> (Claude Console) cu contul biroului și adaugă credit la <b>Billing</b> (merge și o sumă mică; poți pune și o limită lunară de cheltuieli).</li>
      <li>La <b>Settings → API keys</b> (platform.claude.com/settings/keys) apasă <b>Create key</b>, dă-i un nume (de ex. „Antemăsurători HH”) și copiaz-o pe loc: cheia întreagă se arată o singură dată.</li>
      <li>Lipește-o mai jos. Cheia rămâne doar în acest browser, pe acest calculator; nu o trimite pe e-mail și nu o pune în fișiere comune.</li></ol>
      <label>Cheia API${cheie ? ` <span class="aic-ok">(salvată: ${esc(cheie.slice(0, 10))}…${esc(cheie.slice(-4))})</span>` : ''}<input type="password" id="aicKey" placeholder="${cheie ? 'Lasă gol ca să o păstrezi pe cea salvată' : 'sk-ant-…'}" autocomplete="off" spellcheck="false"></label>
      <label>Modelul<select id="aicModel">${opt}</select></label>
      <div class="aic-st"></div></div>`,
      `${cheie ? '<button class="ghost" id="aicDel">Șterge cheia de pe acest calculator</button>' : ''}<span class="aic-sp"></span>${cheie ? '<button id="aicBack">Înapoi</button>' : ''}<button id="aicTest">Testează</button><button class="primary" id="aicSave">Salvează</button>`);
    const salv = () => {
      const k = root.querySelector('#aicKey').value.trim();
      if (k) { if (!/^sk-ant-/.test(k)) { stare('Cheia ar trebui să înceapă cu „sk-ant-”. Verifică dacă ai copiat-o întreagă.', true); return false; } ls.set(K_CHEIE, k); }
      ls.set(K_MODEL, root.querySelector('#aicModel').value);
      if (!ls.get(K_CHEIE, '')) { stare('Lipește cheia API.', true); return false; }
      return true;
    };
    root.querySelector('#aicSave').addEventListener('click', () => { if (salv()) principal(); });
    root.querySelector('#aicTest').addEventListener('click', async () => {
      if (!salv()) return;
      stare('<span class="aic-spin"></span> Verific cheia…');
      ctrl = new AbortController();
      try { const c = { in: 0, out: 0, usd: 0 }; await apel('Răspunde doar cu JSON.', 'Scrie {"ok":true}', 20, c); stare('<span class="aic-ok">Cheia merge.</span> Modelul răspunde.'); }
      catch (e) { stare(esc(e.message), true); }
      finally { ctrl = null; }
    });
    const del = root.querySelector('#aicDel'); if (del) del.addEventListener('click', () => { ls.del(K_CHEIE); setari(true); stare('Am șters cheia de pe acest calculator.'); });
    const back = root.querySelector('#aicBack'); if (back) back.addEventListener('click', principal);
    const k = root.querySelector('#aicKey'); k.focus();
    k.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && salv()) principal(); });
  }

  window.AICautare = {
    init(c) { cfg = c; },
    deschide,
    actualizeazaTinta() { if (root) actualizeazaTinta(); },
    _candidati: candidati, _norm: norm
  };
})();
