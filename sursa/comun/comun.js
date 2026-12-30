/* =====================================================================
   COMUN — Proiecte HH și Antemăsurători: tema și meniul din stânga
   Stă în <head>, înaintea stilurilor: tema se pune înainte de primul desen, ca să nu clipească pagina.
   ===================================================================== */
const HQ = (() => {
  const LS_TEMA = 'projecthq.tema', LS_MENIU = 'projecthq.meniu', R = document.documentElement;
  const TEME = { inchis: '#0A0B0D', luminos: '#F8FAFC', sticla: '#274C5E', lichid: '#1A1B1E', cristal: '#0F1113' };   // tema → culoarea barei browserului
  const ia = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const pune = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* fără stocare: ține cât pagina */ } };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ---------- tema: închisă (implicit), luminoasă, Sticlă, Lichidă sau Cristal; se ține minte pe fiecare calculator ---------- */
  const eTema = (t) => Object.prototype.hasOwnProperty.call(TEME, t);
  const tema = () => (eTema(R.dataset.tema) ? R.dataset.tema : 'inchis');
  function temaUI() {
    const t = tema(), m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = TEME[t];
    document.querySelectorAll('.temasel button[data-tema-v]').forEach((b) => { const on = b.dataset.temaV === t; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    const pct = document.querySelector('.tema-pct'), alta = document.querySelector('.tema-alte button.on');   // „⋯” e aprins cât timp e aleasă o temă din meniul lui
    if (pct) { pct.classList.toggle('on', !!alta); pct.title = alta ? 'Alte teme (acum: ' + alta.textContent.trim() + ')' : 'Alte teme'; pct.setAttribute('aria-label', pct.title); }
    pastila(); restrange();
  }
  function alegeTema(t) {
    if (!eTema(t) || t === tema()) return;
    R.classList.add('tema-anim'); R.dataset.tema = t; temaUI();   // .tema-anim are stil doar în Proiecte HH: pe listele lungi din antemăsurători animarea fiecărui element bloca pagina
    setTimeout(() => R.classList.remove('tema-anim'), 320);
  }
  let t0 = ia(LS_TEMA); if (t0 === 'clasic') pune(LS_TEMA, t0 = 'sticla');   // tema clasică a fost înlocuită de Sticlă (dec. 2026)
  R.dataset.tema = eTema(t0) ? t0 : 'inchis';
  document.addEventListener('click', (ev) => { const b = ev.target.closest && ev.target.closest('.temasel button[data-tema-v]'); if (b) { alegeTema(b.dataset.temaV); pune(LS_TEMA, tema()); const m = b.closest('.tema-alte'); if (m && m.hidePopover) m.hidePopover(); } });
  /* meniul „⋯”: deasupra butonului, sau dedesubt când nu încape sus */
  document.addEventListener('toggle', (ev) => {
    const m = ev.target; if (m.id !== 'temaAlte' || ev.newState !== 'open') return;
    const r = document.querySelector('.tema-pct').getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight;
    m.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.right - w)) + 'px'; m.style.top = (r.top - h - 8 >= 8 ? r.top - h - 8 : r.bottom + 8) + 'px';
  }, true);
  window.addEventListener('storage', (ev) => { if (ev.key === LS_TEMA) alegeTema(ev.newValue); });   // schimbată în altă filă
  document.addEventListener('DOMContentLoaded', temaUI);

  /* ---------- meniul ---------- */
  const SIGLA = '__SIGLA__';
  const ICON = {
    panou: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="1.75" y="1.75" width="5.5" height="5.5" rx="1.2"/><rect x="8.75" y="1.75" width="5.5" height="3.5" rx="1.2"/><rect x="8.75" y="6.75" width="5.5" height="7.5" rx="1.2"/><rect x="1.75" y="8.75" width="5.5" height="5.5" rx="1.2"/></svg>',
    proiecte: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M1.75 3.75h4.5l1.5 1.5h6.5v7.5a1 1 0 0 1-1 1h-10.5a.5.5 0 0 1-.5-.5z"/></svg>',
    sarcini: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="1.75" y="1.75" width="12.5" height="12.5" rx="2.5"/><path d="M5 8.2l2 2 4-4.2"/></svg>',
    program: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M2 3.5h7M5 8h9M3.5 12.5h5"/></svg>',
    raport: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M3.25 1.75h6.5l3 3v9.5h-9.5z"/><path d="M9.5 1.75v3.25h3.25M5.75 8.5h4.5M5.75 11h4.5"/></svg>',
    registre: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M3 2.5h8.5a1.5 1.5 0 0 1 1.5 1.5v9.5H4.5A1.5 1.5 0 0 1 3 12z"/><path d="M3 12a1.5 1.5 0 0 1 1.5-1.5H13M6 5.5h4M6 7.5h4"/></svg>',
    antem: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="2.75" y="1.75" width="10.5" height="12.5" rx="1.5"/><path d="M5.25 4.75h5.5M5.25 8h1M7.5 8h1M9.75 8h1M5.25 10.75h1M7.5 10.75h1M9.75 10.75h1"/></svg>',
    liste: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M2 4h12M2 8h12M2 12h12"/><circle class="kn" cx="5" cy="4" r="1.6"/><circle class="kn" cx="10.5" cy="8" r="1.6"/><circle class="kn" cx="6.5" cy="12" r="1.6"/></svg>',
    cauta: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5l3.5 3.5"/></svg>'
  };
  const MENIU = [['panou', 'Panou'], ['proiecte', 'Proiecte'], ['sarcini', 'Sarcini'], ['program', 'Program'], ['raport', 'Raport PDF'], ['antem', 'Antemăsurători'], ['liste', 'Liste și setări'], ['registre', 'Registru proiecte']];
  /* m = { cauta, it: [[id, nume, număr, întârziate]] }; activ = id-ul paginii; dupa(id) = ce se pune sub un rând (listele deschise din antemăsurători) */
  function meniu(m, activ, dupa) {
    return (m.cauta ? `<button class="nb ck-nb" data-act="cautare" title="Caută în proiecte, sarcini și registre (Ctrl+K)">${ICON.cauta}<span>Caută</span><kbd>Ctrl K</kbd></button>` : '') +
      m.it.map(([v, t, n, r], i) => `${v === 'registre' && i === m.it.length - 1 ? '<div class="sep" role="separator"></div>' : ''}<button class="nb${v === activ ? ' on' : ''}" data-act="go" data-v="${esc(v)}">${(eIcon(v) && ICON[v]) || ICON.sarcini}<span>${esc(t)}</span>${r ? `<span class="bd rd" title="întârziate">${esc(r)}</span>` : n != null ? `<span class="bd">${esc(n)}</span>` : ''}</button>${dupa ? dupa(v) : ''}`).join('');
  }
  /* tema Sticlă: pastila paginii active e un singur element care alunecă; aici i se notează locul (sus / jos față de meniu) și sensul */
  function pastila() {
    const bar = document.querySelector('.nav,.hqnav'), nv = bar && bar.querySelector('nav'), on = nv && nv.querySelector('.nb.on');
    if (!on || !on.offsetHeight) { if (bar) bar.classList.remove('cu-pastila'); return; }
    const y = on.getBoundingClientRect().top - nv.getBoundingClientRect().top;
    bar.classList.toggle('pastila-jos', y > parseFloat(bar.style.getPropertyValue('--pt') || 0));
    bar.style.setProperty('--pt', y + 'px'); bar.style.setProperty('--pb', (nv.offsetHeight - y - on.offsetHeight) + 'px'); bar.classList.add('cu-pastila');
  }
  document.addEventListener('DOMContentLoaded', () => { const bar = document.querySelector('.nav,.hqnav'); if (!bar) return; new MutationObserver(pastila).observe(bar, { childList: true, subtree: true }); new ResizeObserver(pastila).observe(bar); });
  /* tema Sticlă: butonul rotund de pe marginea meniului îl restrânge la pictograme; se ține minte pe fiecare calculator */
  const LS_MIC = 'projecthq.meniumic'; R.classList.toggle('meniu-mic', ia(LS_MIC) === '1');
  function restrange() {
    const mic = R.classList.contains('meniu-mic'), b = document.querySelector('.restr'); if (!b) return;
    b.title = mic ? 'Extinde meniul' : 'Restrânge meniul'; b.setAttribute('aria-label', b.title); b.setAttribute('aria-expanded', mic ? 'false' : 'true');
    document.querySelectorAll(':is(.nav,.hqnav) :is(.nb:not(.ck-nb),.nout)').forEach((x) => { if (mic && R.dataset.tema === 'sticla') x.title = x.textContent.trim(); else if (x.classList.contains('nb')) x.removeAttribute('title'); });   // numele rândului, cât timp se vede doar pictograma
  }
  document.addEventListener('DOMContentLoaded', () => {
    const bar = document.querySelector('.nav,.hqnav'); if (!bar) return;
    bar.insertAdjacentHTML('beforeend', '<button type="button" class="restr"><svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7.4 2.6L4 6l3.400 3.400"/></svg></button>');
    bar.lastElementChild.addEventListener('click', () => { pune(LS_MIC, R.classList.toggle('meniu-mic') ? '1' : null); restrange(); });
    new MutationObserver(restrange).observe(bar, { childList: true, subtree: true }); restrange();
  });
  const eIcon = (v) => Object.prototype.hasOwnProperty.call(ICON, v);
  /* Proiecte HH notează meniul contului (rânduri și numere), ca să fie același în antemăsurători și de la primul desen; la ieșirea din cont se șterge */
  const tineMeniul = (m) => pune(LS_MENIU, m && JSON.stringify(m));
  function meniulTinut() { try { const m = JSON.parse(ia(LS_MENIU)); if (m && Array.isArray(m.it) && m.it.every(Array.isArray)) return m; } catch (e) { /* stricat: ca și cum n-ar fi */ } return null; }

  return { SIGLA, ICON, MENIU, meniu, tineMeniul, meniulTinut, temaUI };
})();
