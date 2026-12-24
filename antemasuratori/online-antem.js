/* =====================================================================
   Antemăsurători online — conectarea și baza WinDoc din Firebase
   ---------------------------------------------------------------------
   - Contul e același ca în Proiecte HH (Firebase Authentication, proiectul project-hq-hh).
   - Baza WinDoc (articole, rețete, prețuri) stă în Firestore, în colecția windoc/:
       windoc/meta            { fisiere: { 'date-articole.js': { v, n, marime }, … }, la, de }
       windoc/<cheie>-<k>     { t: bucata k din textul fișierului }   (cheie: articole / retete / preturi)
     Se descarcă o singură dată și se păstrează în browser (IndexedDB) până apare o versiune nouă.
   - Doar Dorin încarcă o versiune nouă a bazei (butonul „Baza WinDoc” din bara de sus).
   Pagina îl încarcă înaintea scriptului principal: acesta pornește abia după ONLINE.gata.
   ===================================================================== */
(function () {
  'use strict';
  const CFG = window.FIREBASE_CONFIG_ANTEM;
  const ADMIN = 'yLty755U1KNSSyVdXolvaJdh6Ex2';                 // Dorin: singurul care modifică baza WinDoc
  const FISIERE = { 'date-articole.js': 'articole', 'date-retete.js': 'retete', 'date-preturi.js': 'preturi' };
  const BUCATA = 900000;                                        // sub limita de 1 MB a unui document Firestore
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  let auth = null, db = null, user = null, metaP = null;
  let gataRes, gataRej;
  const gata = new Promise((res, rej) => { gataRes = res; gataRej = rej; });

  /* ---------- copia din browser (IndexedDB) ---------- */
  function idb() {
    return new Promise((res, rej) => {
      const r = indexedDB.open('antem-online', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
  }
  async function cacheGet(k) { try { const d = await idb(); return await new Promise((res) => { const q = d.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result); q.onerror = () => res(null); }); } catch (e) { return null; } }
  async function cacheSet(k, v) { try { const d = await idb(); await new Promise((res) => { const t = d.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = res; t.onerror = res; }); } catch (e) { console.warn('cache', e); } }

  /* ---------- baza WinDoc ---------- */
  const meta = () => (metaP = metaP || db.doc('windoc/meta').get().then((s) => (s.exists ? s.data() : null)));
  async function textFisier(nume) {
    const m = await meta();
    const f = m && m.fisiere && m.fisiere[nume];
    if (!f) throw new Error('Baza WinDoc nu e încă încărcată online (' + nume + '). ' + (esteAdmin() ? 'Încarc-o cu butonul de mai jos (sau, mai târziu, din meniul contului: numele tău, sus în dreapta).' : 'Roagă-l pe Dorin s-o încarce.'));
    const c = await cacheGet('windoc:' + nume);
    if (c && c.v === f.v && typeof c.t === 'string') return c.t;
    stare('Descarc baza WinDoc (' + FISIERE[nume] + ')… o singură dată pe acest calculator');
    const cheie = FISIERE[nume];
    const parti = await Promise.all(Array.from({ length: f.n }, (_, k) => db.doc('windoc/' + cheie + '-' + k).get()));
    const t = parti.map((s) => { if (!s.exists) throw new Error('Lipsește o bucată din baza WinDoc (' + s.id + ').'); return s.data().t; }).join('');
    if (f.marime && t.length !== f.marime) throw new Error('Baza WinDoc descărcată e incompletă (' + nume + ').');
    await cacheSet('windoc:' + nume, { v: f.v, t });
    return t;
  }
  function ruleaza(text, nume) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(new Blob([text], { type: 'text/javascript' }));
      const s = document.createElement('script'); s.src = url; s.dataset.sursa = nume;
      s.onload = () => { URL.revokeObjectURL(url); res(); };
      s.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Nu am putut rula ' + nume)); };
      document.head.appendChild(s);
    });
  }
  const incarcate = new Map();
  function incarcaFisier(nume) {
    if (!incarcate.has(nume)) incarcate.set(nume, textFisier(nume).then((t) => ruleaza(t, nume)).catch((e) => { incarcate.delete(nume); throw e; }));
    return incarcate.get(nume);
  }

  /* Dorin: o versiune nouă a bazei, din fișierele generate (date-articole.js, date-retete.js, date-preturi.js) */
  async function incarcaBaza(files) {
    if (!esteAdmin()) throw new Error('Doar Dorin poate încărca baza WinDoc.');
    const alese = [...files].filter((f) => FISIERE[f.name]);
    if (!alese.length) throw new Error('Alege fișierele date-articole.js, date-retete.js și/sau date-preturi.js.');
    const m = (await db.doc('windoc/meta').get()).data() || { fisiere: {} };
    m.fisiere = m.fisiere || {};
    for (const f of alese) {
      const t = await f.text(); const cheie = FISIERE[f.name];
      const n = Math.ceil(t.length / BUCATA);
      for (let k = 0; k < n; k++) {
        stare(`Încarc ${f.name}: ${k + 1} din ${n}…`);
        await db.doc('windoc/' + cheie + '-' + k).set({ t: t.slice(k * BUCATA, (k + 1) * BUCATA) });
      }
      const vechi = m.fisiere[f.name];
      if (vechi && vechi.n > n) for (let k = n; k < vechi.n; k++) await db.doc('windoc/' + cheie + '-' + k).delete();
      m.fisiere[f.name] = { v: new Date().toISOString() + '-' + t.length, n, marime: t.length, fisier: f.name, modificat: new Date(f.lastModified).toISOString() };
    }
    m.la = new Date().toISOString(); m.de = user.email || '';
    await db.doc('windoc/meta').set(m);
    metaP = null; stare('');
    return alese.map((f) => f.name);
  }


  /* =====================================================================
     Librăria în Firestore, prin aceleași „foldere” și „fișiere” pe care aplicația le folosea pe NAS
     ---------------------------------------------------------------------
     rădăcina            proiectele la care ai acces (acces/<pid>, scrise de Proiecte HH)
     <proiect>/          antem/<pid>            { fisiere: { <id>: { nume, mtime, size, de } } }
     <proiect>/<listă>   antem/<pid>/liste/<id> { nume, t, mtime, de }
     _Coș/<proiect>/…    antem/<pid>/copii/…    (listele șterse și versiunile anterioare)
     _materiale-proprii.json   materiale/proprii   { t, mtime }  — o scrie doar Dorin; ceilalți trimit propuneri
     ===================================================================== */
  const COS = '_Coș', MP_FIS = '_materiale-proprii.json';
  const COPIE_LA = 60 * 60 * 1000;                     // versiunea anterioară a unei liste se păstrează cel mult o dată pe oră
  const idFis = (nume) => encodeURIComponent(nume).replace(/\./g, '%2E');
  const negasit = (n) => { const e = new Error('Nu există: ' + n); e.name = 'NotFoundError'; return e; };
  const numeDir = (a) => String([a.cod, a.nume].filter(Boolean).join(' ') || a.pid).replace(/[\\/:*?"<>|\x00-\x1f]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/[. ]+$/, '');
  const fv = () => firebase.firestore.FieldValue;
  /* listele se păstrează comprimate (gzip + base64, câmpul z): o listă mare de 5–7 MB încape în limita de 1 MB a unui document */
  async function gz(t) {
    const b = new Uint8Array(await new Response(new Blob([t]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
    let x = ''; for (let i = 0; i < b.length; i += 0x8000) x += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
    return btoa(x);
  }
  async function ungz(z) {
    const b = Uint8Array.from(atob(z), (c) => c.charCodeAt(0));
    return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  }
  const textDin = (o) => (o && o.z != null ? ungz(o.z) : Promise.resolve((o && o.t) || ''));
  async function continut(t) {
    const z = await gz(t);
    if (z.length > 1000000) throw new Error('Lista e prea mare pentru un document online (' + Math.round(t.length / 1e6) + ' MB). Împarte-o în două liste.');
    return { z };
  }

  function fisierV(dir, nume) {
    return {
      kind: 'file', name: nume, _dir: dir,
      async getFile() {
        const m = await dir._meta(nume); if (!m) throw negasit(nume);
        let text = null; const citeste = async () => { if (text == null) { text = await dir._citeste(nume, r); } return text; };
        const r = { name: nume, lastModified: m.mtime || 0, de: numeDe(m.de), size: m.size || 0, type: 'application/json', text: citeste,
          arrayBuffer: async () => new TextEncoder().encode(await citeste()).buffer };
        return r;   // după citire, lastModified și „de” sunt ale versiunii citite (indexul poate fi cu câteva secunde în urmă)
      },
      async createWritable(o) {
        const parti = [];
        return {
          async write(d) { if (d && d.type === 'write') d = d.data; parti.push(typeof d === 'string' ? d : d instanceof Blob ? await d.text() : new TextDecoder().decode(d)); },
          async close() { this.mtime = await dir._scrie(nume, parti.join(''), 0, o); },
          async abort() {}
        };
      },
      async isSameEntry(o) { return !!o && o._dir === dir && o.name === nume; },
      async queryPermission() { return 'granted'; }, async requestPermission() { return 'granted'; }
    };
  }

  function dirProiect(a) {
    const ref = () => db.doc('antem/' + a.pid);
    let idx = null, idxLa = 0;                          // indexul listelor; recitit dacă e mai vechi de 3 s (ca să se vadă salvările colegilor)
    const d = {
      kind: 'directory', name: a.dir, pid: a.pid,
      async _index(proaspat) { const l = viu && viu.idx.get(a.pid); if (l) { await l.prima; if (l.f) { idx = l.f; idxLa = Date.now(); return idx; } } if (!idx || proaspat || Date.now() - idxLa > 3000) { const x = await ref().get(); idx = (x.exists && x.data().fisiere) || {}; idxLa = Date.now(); } return idx; },
      async _meta(nume) { const i = await d._index(); return i[idFis(nume)] || null; },
      async _citeste(nume, f) { const x = await ref().collection('liste').doc(idFis(nume)).get(); if (!x.exists) throw negasit(nume); const o = x.data(); if (f && o.mtime) { f.lastModified = o.mtime; f.de = numeDe(o.de); } return textDin(o); },
      /* opt.asteptat: versiunea (mtime) peste care scriu; dacă un coleg a salvat între timp, nu scriu nimic și arunc SchimbatError.
         opt.conflict: am înlocuit o valoare a colegului, deci versiunea lui se păstrează în copii */
      async _scrie(nume, t, mtime, opt) {
        if (viu) viu.idx.delete(a.pid);                 // de aici indexul îl țin eu, din tranzacție
        const id = idFis(nume), de = (user && user.email) || '', c = await continut(t), lista = ref().collection('liste').doc(id), o = opt || {};
        const copie = ref().collection('copii').doc();
        const r = await db.runTransaction(async (tx) => {
          const x = await tx.get(ref()), fis = (x.exists && x.data().fisiere) || {}, vechi = fis[id];
          if (o.asteptat != null && ((vechi && vechi.mtime) || 0) !== o.asteptat) return { schimbat: true, fis };
          const acum = mtime || Math.max(Date.now(), ((vechi && vechi.mtime) || 0) + 1);
          const pastrez = !!vechi && (acum - (vechi.copie || 0) > COPIE_LA || (vechi.de !== de && (o.asteptat == null || !!o.conflict)));   // versiunea de dinainte: o dată pe oră și când înlocuiesc ce a salvat un coleg
          const y = pastrez ? await tx.get(lista) : null;
          if (y && y.exists) { const v = y.data(); tx.set(copie, Object.assign(v.z != null ? { z: v.z } : { t: v.t || '' }, { nume, mtime: vechi.mtime || 0, de: vechi.de || '', motiv: 'versiune' })); }
          tx.set(lista, Object.assign({ nume, mtime: acum, de }, c));
          const m = { nume, mtime: acum, size: t.length, de, copie: vechi && !pastrez ? vechi.copie || acum : acum };
          tx.set(ref(), { fisiere: { [id]: m }, cod: a.cod || '', nume: a.nume || '' }, { merge: true });
          return { m, fis };
        });
        idxLa = Date.now();
        if (r.schimbat) { idx = r.fis; const e = new Error('Un coleg a salvat între timp: ' + nume); e.name = 'SchimbatError'; throw e; }
        idx = Object.assign({}, r.fis, { [id]: r.m });
        return r.m.mtime;
      },
      async *entries() { const i = await d._index(true); for (const m of Object.values(i)) yield [m.nume, fisierV(d, m.nume)]; },
      async *values() { for await (const [, h] of d.entries()) yield h; },
      async *keys() { for await (const [n] of d.entries()) yield n; },
      async getFileHandle(nume, o) { if (!(o && o.create) && !(await d._meta(nume))) throw negasit(nume); return fisierV(d, nume); },
      async getDirectoryHandle(nume) { throw negasit(nume); },
      async removeEntry(nume) {
        if (viu) viu.idx.delete(a.pid);
        const id = idFis(nume), b = db.batch();
        b.delete(ref().collection('liste').doc(id));
        b.set(ref(), { fisiere: { [id]: fv().delete() } }, { merge: true });
        await b.commit(); if (idx) delete idx[id];
      },
      async queryPermission() { return 'granted'; }, async requestPermission() { return 'granted'; }
    };
    return d;
  }

  /* _Coș/<proiect>: listele șterse ajung în antem/<pid>/copii, cu motivul „șters” */
  function dirCos(proiecte) {
    return {
      kind: 'directory', name: COS,
      async getDirectoryHandle(nume) {
        const p = proiecte().find((x) => x.dir === nume); if (!p) throw negasit(nume);
        const ref = db.collection('antem/' + p.pid + '/copii');
        const d = { kind: 'directory', name: nume,
          async getFileHandle(n, o) { if (!(o && o.create)) throw negasit(n); return { kind: 'file', name: n, async createWritable() { const parti = []; return { async write(x) { parti.push(typeof x === 'string' ? x : await new Blob([x]).text()); }, async close() { await ref.add(Object.assign({ nume: n, mtime: Date.now(), de: (user && user.email) || '', motiv: 'șters' }, await continut(parti.join('')))); } }; } }; },
          async getDirectoryHandle(n) { throw negasit(n); },
          async *entries() {}
        };
        return d;
      },
      async getFileHandle(n) { throw negasit(n); },
      async *entries() {}
    };
  }

  /* materialele proprii: Dorin le scrie direct; un coleg trimite materialele noi ca propuneri */
  function fisierMateriale() {
    const ref = db.doc('materiale/proprii');
    return {
      kind: 'file', name: MP_FIS,
      async getFile() {
        const x = await ref.get(); const o = x.exists ? x.data() : null; if (!o) throw negasit(MP_FIS);
        return { name: MP_FIS, lastModified: o.mtime || 0, size: (o.t || '').length, text: async () => o.t || '' };
      },
      async createWritable() {
        const parti = [];
        return { async write(d) { parti.push(typeof d === 'string' ? d : await new Blob([d]).text()); },
          async close() {
            const t = parti.join('');
            if (esteAdmin()) { await ref.set({ t, mtime: Date.now(), de: user.email || '' }); return; }
            let noi = [];
            try {
              const x = await ref.get(); const vechi = new Set(((x.exists && JSON.parse(x.data().t || '{}').materiale) || []).map((m) => String(m.c).toLowerCase()));
              noi = (JSON.parse(t).materiale || []).filter((m) => m && m.c && !vechi.has(String(m.c).toLowerCase()) && !propuse.has(String(m.c).toLowerCase()));
            } catch (e) { console.warn(e); }
            for (const m of noi) { propuse.add(String(m.c).toLowerCase()); await db.collection('propuneriMateriale').add({ uid: user.uid, email: user.email || '', material: m, la: new Date().toISOString() }); }
          } };
      },
      async queryPermission() { return 'granted'; }
    };
  }
  const propuse = new Set();

  let proiecteAcces = [];
  const proiecteleMele = () => (esteAdmin() ? db.collection('acces') : db.collection('acces').where('uids', 'array-contains', user.uid));
  /* de la conectare până la 4 secunde după deschidere, proiectele și indexul listelor lor se urmăresc live: se citesc cât se încarcă baza de articole
     (sau cât pagina pregătită din timp așteaptă), iar la deschidere sunt deja aici, la zi. La o eroare rămâne citirea obișnuită. */
  let viu = null;
  function urmareste() {
    const v = viu = { docs: null, idx: new Map(), stop: new Map() };
    v.prima = new Promise((gataPrima) => {
      v.stop.set('', proiecteleMele().onSnapshot((q) => {
        v.docs = q.docs;
        const pid = new Set(q.docs.map((s) => s.id));
        for (const [p, stop] of v.stop) if (p && !pid.has(p)) { stop(); v.stop.delete(p); v.idx.delete(p); }
        for (const p of pid) if (!v.stop.has(p)) {
          const l = { f: null }; v.idx.set(p, l);
          l.prima = new Promise((r) => { v.stop.set(p, db.doc('antem/' + p).onSnapshot((x) => { l.f = (x.exists && x.data().fisiere) || {}; r(); }, () => { l.f = null; r(); })); });
        }
        gataPrima();
      }, (e) => { console.warn('acces', e.code || e); v.docs = null; gataPrima(); }));
    });
  }
  function nuMaiUrmari() { const v = viu; viu = null; if (v) for (const stop of v.stop.values()) stop(); }
  async function citesteProiecte() {
    if (viu) await viu.prima;
    const docs = (viu && viu.docs) || (await proiecteleMele().get()).docs;
    const L = docs.map((s) => Object.assign({ pid: s.id }, s.data())).filter((a) => a.nume || a.cod);
    const vazute = new Map();
    for (const a of L) { a.dir = numeDir(a); const k = a.dir.toLowerCase(); if (vazute.has(k)) a.dir += ' (' + a.pid.slice(-4) + ')'; vazute.set(a.dir.toLowerCase(), a); }
    proiecteAcces = L;
    return L;
  }
  const dirs = new Map();
  const dirPentru = (a) => { if (!dirs.has(a.pid) || dirs.get(a.pid).name !== a.dir) dirs.set(a.pid, dirProiect(a)); return dirs.get(a.pid); };
  const radacina = {
    kind: 'directory', name: 'Proiecte HH',
    async *entries() { for (const a of await citesteProiecte()) yield [a.dir, dirPentru(a)]; },
    async *values() { for await (const [, h] of radacina.entries()) yield h; },
    async *keys() { for await (const [n] of radacina.entries()) yield n; },
    async getDirectoryHandle(nume, o) {
      if (nume === COS) return dirCos(() => proiecteAcces);
      let a = proiecteAcces.find((x) => x.dir === nume);
      if (!a) a = (await citesteProiecte()).find((x) => x.dir === nume);
      if (a) return dirPentru(a);
      if (o && o.create) throw new Error('Proiectele noi se creează în Proiecte HH. Acolo îi dai cuiva sarcina „Liste de cantități de lucrări”, iar proiectul apare aici.');
      throw negasit(nume);
    },
    async getFileHandle(nume, o) {
      if (nume === MP_FIS) { const h = fisierMateriale(); if (!(o && o.create)) await h.getFile(); return h; }
      throw negasit(nume);
    },
    async removeEntry() { throw new Error('Proiectele se șterg din Proiecte HH.'); },
    async resolve(h) { return h && h._dir && h._dir.pid ? [h._dir.name, h.name] : null; },
    async queryPermission() { return 'granted'; }, async requestPermission() { return 'granted'; }
  };
  /* proiectul cerut din Proiecte HH */
  function proiectCerut() {
    const pidCerut = window.ANTEM_CERUT;                         // citit la deschiderea paginii (build-online.py)
    const a = pidCerut && proiecteAcces.find((x) => x.pid === pidCerut);
    if (pidCerut && !a) {
      const e = document.createElement('div'); e.id = 'on-fara'; e.className = 'on-anunt';
      e.innerHTML = 'Nu ai acces la listele acestui proiect. Le deschid doar Dorin și cine are în proiect sarcina „Liste de cantități de lucrări” sau o sarcină din categoria „Cantități (F3) / Devize”. Dacă abia ți s-a dat sarcina, așteaptă ca Proiecte HH să salveze și reîncarcă pagina. <button class="ghost">Închide</button>';
      e.querySelector('button').onclick = () => e.remove(); document.body.appendChild(e);
    }
    return a ? a.dir : null;
  }

  /* cine mai lucrează la lista deschisă: antem/<pid>/blocari/<lista> {u: {<uid>: {cine, la}}}, reîmprospătat la 2 minute.
     Nu blochează nimic: arată doar un avertisment, iar la salvare modificările se îmbină. */
  const ACTIV = 5 * 60 * 1000;
  let bloc = null;
  function elibereaza() {
    if (!bloc) return; const b = bloc; bloc = null;
    clearInterval(b.t); b.stop && b.stop(); arataAlti([]);
    b.ref.set({ u: { [user.uid]: fv().delete() } }, { merge: true }).catch(() => {});
  }
  function arataAlti(alti) {
    let e = document.querySelector('#on-alti');
    if (!alti.length) { if (e) e.remove(); return; }
    if (!e) { e = document.createElement('div'); e.id = 'on-alti'; document.body.appendChild(e); }
    const ora = (t) => new Date(t).toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' });
    e.innerHTML = `⚠ Lista e deschisă acum și de <b>${alti.map((o) => esc(o.cine) + ' (activ la ' + ora(o.la) + ')').join(', ')}</b>. Puteți lucra amândoi: la salvare, modificările se îmbină, iar dacă ați schimbat aceeași valoare, alegi ce rămâne.`;
  }
  async function deschisa(pid, fisier) {
    if (bloc && bloc.pid === pid && bloc.fisier === fisier) return;
    elibereaza();
    if (!pid || !fisier || !user) return;
    const ref = db.doc('antem/' + pid + '/blocari/' + idFis(fisier));
    const b = bloc = { pid, fisier, ref };
    const scrie = () => ref.set({ u: { [user.uid]: { cine: numeCont(), la: Date.now() } } }, { merge: true }).catch((e) => console.warn(e));
    await scrie(); if (bloc !== b) return;
    b.t = setInterval(scrie, 2 * 60 * 1000);
    b.stop = ref.onSnapshot((x) => {
      const u = (x.exists && x.data().u) || {};
      arataAlti(Object.entries(u).filter(([k, o]) => k !== user.uid && o && Date.now() - (o.la || 0) < ACTIV).map(([, o]) => o));
    }, () => {});
  }
  window.addEventListener('pagehide', elibereaza);

  /* ---------- meniul contului: ieșire; pentru Dorin baza WinDoc și importul librăriei de pe disc; pentru toți copia pe disc ---------- */
  function fereastra(titlu, corp, butoane, cls) {
    return new Promise((res) => {
      const bg = document.createElement('div'); bg.className = 'modal-bg';
      bg.innerHTML = `<div class="modal ${cls || ''}"><h3>${esc(titlu)}</h3>${corp}<div class="mact">${butoane.map(([v, t, c]) => `<button class="${c || ''}" data-m="${v}">${t}</button>`).join('')}</div></div>`;
      bg.addEventListener('click', (e) => { const b = e.target.closest('button[data-m]'); if (b && b.closest('.mact')) { const v = b.dataset.m; const o = { v, el: bg }; bg.remove(); res(o); } });
      document.body.appendChild(bg);
    });
  }
  async function meniuCont() {
    const corp = `<p class="on-mut">${esc(user.email || '')}</p><div class="on-meniu">
      ${esteAdmin() ? '<button data-n="baza">Încarcă o versiune nouă a bazei WinDoc…</button><button data-n="import">Importă librăria de pe disc (NAS)…</button>' : ''}
      <button data-n="export">Salvează pe disc o copie a listelor…</button></div>`;
    const bg = document.createElement('div'); bg.className = 'modal-bg';
    bg.innerHTML = `<div class="modal"><h3>${esc(numeCont())}</h3>${corp}<div class="mact"><button class="danger" data-n="iesi">Ieși din cont</button><button class="ghost" data-n="x">Închide</button></div></div>`;
    document.body.appendChild(bg);
    const v = await new Promise((res) => bg.addEventListener('click', (e) => { const b = e.target.closest('button[data-n]'); if (b) res(b.dataset.n); else if (e.target === bg) res('x'); }));
    bg.remove();
    if (v === 'iesi') auth.signOut().then(() => location.reload());
    else if (v === 'baza') document.querySelector('#on-baza-f').click();
    else if (v === 'import') importLibrarie().catch((e) => { if (e.name !== 'AbortError') alert('Importul nu a reușit: ' + e.message); });
    else if (v === 'export') exportLibrarie().catch((e) => { if (e.name !== 'AbortError') alert('Copia nu a reușit: ' + e.message); });
  }
  const cheie = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  function potrivire(folder, proiecte) {                 // „HH 12 Hotel Dorna”, „HH12 - Dorna” → proiectul cu codul HH 12; altfel după nume
    const f = cheie(folder), fc = f.replace(/ /g, '');
    let a = proiecte.find((p) => p.cod && (fc.startsWith(cheie(p.cod).replace(/ /g, '')) && !/^\d/.test(fc.slice(cheie(p.cod).replace(/ /g, '').length))));
    if (!a) a = proiecte.find((p) => p.nume && cheie(p.nume) === f);
    if (!a) a = proiecte.find((p) => p.nume && cheie(p.nume).length > 3 && (f.includes(cheie(p.nume)) || cheie(p.nume).includes(f)));
    return a || null;
  }
  async function importLibrarie() {
    if (!window.showDirectoryPicker) throw new Error('importul cere Chrome sau Edge pe calculator.');
    const src = await window.showDirectoryPicker({ id: 'antem-import' });
    stare('Citesc folderul…');
    const foldere = []; let mp = null;
    for await (const [n, h] of src.entries()) {
      if (h.kind === 'file' && n === MP_FIS) mp = h;
      if (h.kind !== 'directory' || n === COS || n.startsWith('.')) continue;
      const f = []; for await (const [fn, fh] of h.entries()) if (fh.kind === 'file' && /\.json$/i.test(fn)) f.push(fh);
      if (f.length) foldere.push({ n, f });
    }
    stare('');
    foldere.sort((x, y) => x.n.localeCompare(y.n, 'ro'));
    if (!foldere.length && !mp) { alert('În folderul ales nu am găsit proiecte cu liste (.json).'); return; }
    const proiecte = (await citesteProiecte()).slice().sort((x, y) => x.dir.localeCompare(y.dir, 'ro'));
    const opt = (sel) => '<option value="">— nu importa —</option>' + proiecte.map((p) => `<option value="${esc(p.pid)}"${sel && sel.pid === p.pid ? ' selected' : ''}>${esc(p.dir)}</option>`).join('');
    const rand = foldere.map((d, i) => `<tr><td>${esc(d.n)}</td><td class="on-c">${d.f.length}</td><td><select data-i="${i}">${opt(potrivire(d.n, proiecte))}</select></td></tr>`).join('');
    const r = await fereastra('Importă librăria de pe disc',
      `<p>Alege proiectul din Proiecte HH în care intră listele fiecărui folder. Am potrivit după cod și nume; verifică. Folderele fără proiect nu se importă (proiectul se creează întâi în Proiecte HH).</p>
      <div class="on-tabel"><table><thead><tr><th>Folder</th><th>Liste</th><th>Proiect în Proiecte HH</th></tr></thead><tbody>${rand}</tbody></table></div>
      ${mp ? '<label class="on-bifa"><input type="checkbox" id="on-imp-mp" checked> Adaugă și materialele proprii din <b>' + MP_FIS + '</b> (doar codurile care lipsesc)</label>' : ''}
      <label class="on-bifa"><input type="checkbox" id="on-imp-supr"> Înlocuiește listele care există deja online cu același nume (versiunea online trece în copii)</label>`,
      [['nu', 'Renunță', 'ghost'], ['da', 'Importă', 'primary']], 'on-imp');
    if (r.v !== 'da') return;
    const alese = [...r.el.querySelectorAll('select[data-i]')].map((x) => ({ d: foldere[+x.dataset.i], a: proiecte.find((p) => p.pid === x.value) })).filter((x) => x.a);
    const supr = r.el.querySelector('#on-imp-supr').checked, cuMp = mp && r.el.querySelector('#on-imp-mp') && r.el.querySelector('#on-imp-mp').checked;
    const rez = { liste: 0, sarite: 0, erori: [] , mp: 0 };
    const total = alese.reduce((s, x) => s + x.d.f.length, 0); let k = 0;
    for (const { d, a } of alese) {
      const dir = dirPentru(a), idx = await dir._index(true);
      for (const fh of d.f) {
        k++; stare(`Import ${k}/${total}: ${a.dir} › ${fh.name}`);
        try {
          if (idx[idFis(fh.name)] && !supr) { rez.sarite++; continue; }
          const f = await fh.getFile();
          await dir._scrie(fh.name, await f.text(), f.lastModified || Date.now());
          rez.liste++;
        } catch (e) { rez.erori.push(a.dir + ' › ' + fh.name + ': ' + e.message); }
      }
    }
    if (cuMp) {
      try {
        const nou = JSON.parse(await (await mp.getFile()).text()), ref = db.doc('materiale/proprii'), x = await ref.get();
        const vechi = x.exists ? JSON.parse(x.data().t || '{}') : {}; const L = Array.isArray(vechi.materiale) ? vechi.materiale : [];
        const are = new Set(L.map((m) => String(m.c).toLowerCase()));
        for (const m of (nou.materiale || [])) if (m && m.c && !are.has(String(m.c).toLowerCase())) { L.push(m); are.add(String(m.c).toLowerCase()); rez.mp++; }
        if (rez.mp) await ref.set({ t: JSON.stringify(Object.assign({}, nou, vechi, { materiale: L }), null, 1), mtime: Date.now(), de: user.email || '' });
      } catch (e) { rez.erori.push(MP_FIS + ': ' + e.message); }
    }
    stare('');
    await fereastra('Import terminat', `<p>Am importat <b>${rez.liste}</b> ${rez.liste === 1 ? 'listă' : 'liste'}${rez.sarite ? `; ${rez.sarite} existau deja online și le-am lăsat neschimbate` : ''}${cuMp ? `; ${rez.mp === 1 ? 'un material propriu nou' : rez.mp + ' materiale proprii noi'}` : ''}.</p>
      ${rez.erori.length ? `<p>Nu am putut importa:</p><ul>${rez.erori.map((e) => '<li>' + esc(e) + '</li>').join('')}</ul>` : ''}`, [['ok', 'Bine', 'primary']]);
    const b = document.querySelector('[data-l=refresh]'); if (b) b.click();
  }
  /* copia pe disc: aceeași structură ca librăria locală (un folder pe proiect, listele .json), deci se deschide și cu aplicația de pe calculator */
  async function exportLibrarie() {
    if (!window.showDirectoryPicker) throw new Error('copia pe disc cere Chrome sau Edge pe calculator.');
    const dest = await window.showDirectoryPicker({ id: 'antem-export', mode: 'readwrite' });
    const d = new Date(), z = (x) => String(x).padStart(2, '0');
    const rad = await dest.getDirectoryHandle(`Antemăsurători online ${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}-${z(d.getMinutes())}`, { create: true });
    let n = 0, np = 0;
    for (const a of await citesteProiecte()) {
      const dir = dirPentru(a), idx = await dir._index(true), L = Object.values(idx);
      if (!L.length) continue;
      const out = await rad.getDirectoryHandle(a.dir, { create: true }); np++;
      for (const m of L) {
        stare(`Copie: ${a.dir} › ${m.nume}`);
        const w = await (await out.getFileHandle(m.nume, { create: true })).createWritable(); await w.write(await dir._citeste(m.nume)); await w.close(); n++;
      }
    }
    try { const x = await db.doc('materiale/proprii').get(); if (x.exists) { const w = await (await rad.getFileHandle(MP_FIS, { create: true })).createWritable(); await w.write(x.data().t || ''); await w.close(); } } catch (e) {}
    stare('');
    await fereastra('Copie salvată', `<p>Am salvat ${n} ${n === 1 ? 'listă' : 'liste'} din ${np} ${np === 1 ? 'proiect' : 'proiecte'} în folderul <b>${esc(rad.name)}</b>.</p>`, [['ok', 'Bine', 'primary']]);
  }

  /* salvarea online: la 10 minute (dacă lista din librărie are modificări) sau la „Salvează” */
  setInterval(() => {
    const d = document.querySelector('#dirty'), f = document.querySelector('#fname'), b = document.querySelector('#bSalveaza');
    if (!user || !d || !b || !/nesalvat/.test(d.textContent || '')) return;
    if (!f || !/^Librărie/.test(f.title || '')) return;                  // doar listele care sunt deja în librărie
    if (document.querySelector('.modal-bg')) return;                       // nu în mijlocul unei ferestre
    b.click();
  }, window.ANTEM_SALVARE_MS || 10 * 60 * 1000);

  /* ---------- conectarea ---------- */
  const esteAdmin = () => !!(user && user.uid === ADMIN);
  let ecran = null;
  function stare(t) { const e = ecran && ecran.querySelector('.on-stare'); if (e) e.textContent = t; const b = document.querySelector('#on-bara-stare'); if (b) b.textContent = t; if (t && window.incPagina) window.incPagina.text(t); }
  /* animația de la deschiderea paginii (incarcare.html) ține până pornește aplicația sau până apare conectarea / o eroare */
  function paginaInc(t) { if (!window.incarcare) return; if (window.incPagina) window.incPagina.text(t); else window.incPagina = window.incarcare(t, { plin: true, acum: true }); }
  function arataEcran(html) {
    if (window.incPagina) { window.incPagina(); window.incPagina = null; }
    if (!ecran) {
      ecran = document.createElement('div'); ecran.id = 'on-ecran';
      document.body.appendChild(ecran);
    }
    ecran.innerHTML = `<div class="on-card"><div class="on-sigla">Antemăsurători și F3</div>${html}<div class="on-stare"></div></div>`;
    ecran.hidden = false;
  }
  function ecranConectare(eroare) {
    arataEcran(`<p class="on-sub">Conectează-te cu contul din Proiecte HH.</p>
      <form id="on-form"><label>E-mail<input type="email" id="on-email" autocomplete="username" required></label>
      <label>Parola<input type="password" id="on-parola" autocomplete="current-password" required></label>
      ${eroare ? `<div class="on-err">${esc(eroare)}</div>` : ''}
      <button class="primary" type="submit">Conectează-te</button>
      <button type="button" class="ghost" id="on-uitat">Am uitat parola</button></form>`);
    ecran.querySelector('#on-form').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const e = ecran.querySelector('#on-email').value.trim(), p = ecran.querySelector('#on-parola').value;
      stare('Mă conectez…');
      try { await auth.signInWithEmailAndPassword(e, p); }
      catch (x) { ecranConectare(/password|credential|user-not-found/i.test(x.code || '') ? 'E-mailul sau parola nu sunt corecte.' : 'Nu m-am putut conecta: ' + (x.message || x.code)); }
    });
    ecran.querySelector('#on-uitat').addEventListener('click', async () => {
      const e = ecran.querySelector('#on-email').value.trim(); if (!e) { stare('Scrie întâi e-mailul.'); return; }
      try { await auth.sendPasswordResetEmail(e); stare('Ți-am trimis pe e-mail un link pentru parolă nouă.'); } catch (x) { stare('Nu am putut trimite e-mailul: ' + (x.message || x.code)); }
    });
  }
  function ecranEroare(t, poateIncarca) {
    arataEcran(`<div class="on-err">${esc(t)}</div>${poateIncarca ? '<p class="on-sub">Alege fișierele date-articole.js, date-retete.js și date-preturi.js din copia WinDoc.</p><button class="primary" id="on-inc">Încarcă baza WinDoc…</button><input type="file" id="on-inc-f" accept=".js" multiple hidden> ' : '<button class="primary" onclick="location.reload()">Încearcă din nou</button> '}<button class="ghost" id="on-iesi2">Ieși din cont</button>`);
    ecran.querySelector('#on-iesi2').onclick = () => auth.signOut();
    const bi = ecran.querySelector('#on-inc');
    if (bi) {
      const fi = ecran.querySelector('#on-inc-f'); bi.onclick = () => fi.click();
      fi.onchange = async () => { const f = [...fi.files]; fi.value = ''; if (!f.length) return; try { await incarcaBaza(f); location.reload(); } catch (e) { stare('Încărcarea nu a reușit: ' + e.message); } };
    }
  }

  /* butoanele din bara aplicației: contul (cu ieșire) și, pentru Dorin, încărcarea bazei */
  function bara() {
    const loc = document.querySelector('#hqFoot') || document.querySelector('.bar-row');   // în meniul din stânga; pe ecran îngust pagina îl mută în bara de sus
    if (!loc || document.querySelector('#on-cont')) return;
    const w = document.createElement('span'); w.className = 'on-bara';
    w.innerHTML = `<span id="on-bara-stare" class="on-mut"></span>${esteAdmin() ? '<input type="file" id="on-baza-f" accept=".js" multiple hidden>' : ''}<button id="on-cont" class="ghost stat ok" data-act="cont" title="Contul tău: ieșire, copie pe disc${esteAdmin() ? ', baza WinDoc, import librărie' : ''}"><i></i><span>${esc(numeCont())}<small>${esc((user && user.email) || '')}</small></span></button>`;
    loc.appendChild(w);
    w.querySelector('#on-cont').addEventListener('click', meniuCont);
    const fi = w.querySelector('#on-baza-f');
    if (fi) {
      fi.addEventListener('change', async () => {
        const f = [...fi.files]; fi.value = ''; if (!f.length) return;
        try { const n = await incarcaBaza(f); stare(''); alert('Am încărcat online: ' + n.join(', ') + '. Colegii primesc versiunea nouă la următoarea deschidere a paginii.'); }
        catch (e) { stare(''); alert('Încărcarea nu a reușit: ' + e.message); }
      });
    }
  }
  const NUME = { 'dragoi.dorin@gmail.com': 'Dorin', 'ciprian@hison.ro': 'Ciprian', 'elena@hison.ro': 'Elena', 'marianrodu@gmail.com': 'Marian', 'popoviciandreiarh@gmail.com': 'Andrei' };
  const numeDe = (e) => (e && (NUME[String(e).toLowerCase()] || e)) || '';
  const numeCont = () => (user && (NUME[(user.email || '').toLowerCase()] || user.email)) || '';

  /* pagina pregătită din timp de Proiecte HH (prerender) se conectează și încarcă baza de articole, apoi așteaptă să fie deschisă:
     cât așteaptă, proiectele se urmăresc live (urmareste), deci la deschidere sunt cele de acum */
  const deschisaPagina = () => (document.prerendering ? new Promise((r) => document.addEventListener('prerenderingchange', r, { once: true })) : Promise.resolve());

  function porneste() {
    if (!CFG || typeof firebase === 'undefined') { arataEcran('<div class="on-err">Nu am putut încărca Firebase. Verifică conexiunea la internet și reîncarcă pagina.</div>'); return; }
    firebase.initializeApp(CFG);
    auth = firebase.auth(); db = firebase.firestore();
    if (window.ANTEM_EMULATOR) { auth.useEmulator('http://127.0.0.1:9099', { disableWarnings: true }); db.useEmulator('127.0.0.1', 8080); }
    let pornit = false;
    auth.onAuthStateChanged(async (u) => {
      user = u;
      if (!u) { HQ.tineMeniul(null); nuMaiUrmari(); if (pornit) location.reload(); else ecranConectare(); return; }
      if (pornit) return;
      if (ecran) ecran.hidden = true;
      paginaInc('Se încarcă baza de articole…');
      try {
        if (document.querySelector('#hqNav')) urmareste();             // nu și în căutarea de articole
        await incarcaFisier('date-articole.js');
        await deschisaPagina(); if (pornit || !user || user.uid !== u.uid) return;   // cât a așteptat, contul s-a schimbat în Proiecte HH
        setTimeout(nuMaiUrmari, 4000);
        pornit = true; bara(); gataRes({ user: u });
      } catch (e) {
        console.error(e); nuMaiUrmari();
        ecranEroare(e.code === 'permission-denied' ? 'Contul ' + (u.email || '') + ' nu are acces la antemăsurători.' : e.message, esteAdmin() && /nu e încă încărcată/.test(e.message));
      }
    });
  }

  const css = document.createElement('style');
  css.textContent = `
    #on-ecran { position: fixed; inset: 0; z-index: 1000; display: flex; align-items: center; justify-content: center; background: var(--bg, #16191F); }
    #on-ecran[hidden] { display: none; }
    #on-ecran .on-card { width: min(380px, calc(100% - 32px)); background: var(--panel, #252930); color: var(--tx, #F1F5F9); border: 1px solid var(--line, #353941); border-radius: 14px; padding: 24px; box-shadow: var(--sh4); }
    #on-ecran .on-sigla { font-size: 18px; font-weight: 700; margin-bottom: 4px; }
    #on-ecran .on-sub { color: var(--mut, #9BA4B1); margin: 0 0 16px; }
    #on-ecran form { display: flex; flex-direction: column; gap: 10px; }
    #on-ecran label { display: flex; flex-direction: column; gap: 4px; font-size: 12.5px; color: var(--mut, #9BA4B1); }
    #on-ecran input { padding: 8px 10px; border-radius: 8px; border: 1px solid var(--line2, #464B54); background: var(--field, #191C22); color: var(--tx, #F1F5F9); font: inherit; }
    #on-ecran .on-err { color: var(--rdtx, #FCA5A5); background: var(--rdbg, rgba(248,113,113,.12)); padding: 8px 10px; border-radius: 8px; margin: 4px 0 8px; }
    #on-ecran .on-stare { margin-top: 12px; font-size: 12.5px; color: var(--mut, #9BA4B1); min-height: 1em; }
    .on-bara { display: inline-flex; align-items: center; gap: 6px; }
    .on-mut { font-size: 12px; color: var(--mut); }
    .on-meniu { display: flex; flex-direction: column; gap: 6px; margin: 8px 0 4px; }
    .on-meniu button { text-align: left; }
    .modal.on-imp { width: min(860px, calc(100vw - 40px)); max-width: none; }
    .on-tabel { max-height: 50vh; overflow: auto; border: 1px solid var(--line); border-radius: 10px; margin: 10px 0; }
    .on-tabel table { width: 100%; border-collapse: collapse; font-size: 13px; }
    .on-tabel th, .on-tabel td { padding: 6px 10px; border-bottom: 1px solid var(--line); text-align: left; }
    .on-tabel th { position: sticky; top: 0; background: var(--panel); color: var(--mut); font-weight: 600; }
    .on-tabel .on-c { text-align: right; }
    .on-tabel select { width: 100%; padding: 5px 7px; border-radius: 8px; border: 1px solid var(--line); background: var(--field); color: var(--tx); font: inherit; }
    .on-bifa { display: flex; gap: 8px; align-items: flex-start; font-size: 13px; margin: 6px 0; }
    #on-fara, #on-alti { position: fixed; left: 50%; bottom: 16px; transform: translateX(-50%); z-index: 900; max-width: min(720px, calc(100% - 32px)); padding: 10px 14px; border-radius: 10px; background: var(--panel, #252930); color: var(--tx, #F1F5F9); border: 1px solid var(--aml, #D9A441); box-shadow: var(--sh4); font-size: 13px; line-height: 1.45; }
    /* online: proiectele vin din Proiecte HH; nu se aleg foldere și nu se creează sau șterg proiecte de aici */
    [data-l="alege"], [data-l="proiect"], [data-l="sterge-pr"], [data-l="import360"] { display: none !important; }`;
  document.head.appendChild(css);

  window.ONLINE = {
    gata,
    are: (src) => !!FISIERE[String(src).split('/').pop()],
    loadScript: (src) => incarcaFisier(String(src).split('/').pop()),
    esteAdmin, incarcaBaza, radacina: () => radacina, proiectCerut,
    /* pagina Home (zona lui Dorin): baza WinDoc, importul librăriei de pe NAS, propunerile de materiale */
    alegeBaza: () => { const i = document.querySelector('#on-baza-f'); if (i) i.click(); },
    importLibrarie: () => importLibrarie().catch((e) => { if (e.name !== 'AbortError') alert('Importul nu a reușit: ' + e.message); }),
    propuneri: {
      async lista() { const x = await db.collection('propuneriMateriale').get(); return x.docs.map((d) => Object.assign({ id: d.id }, d.data())).filter((p) => p.material && p.material.c).sort((a, b) => String(a.la).localeCompare(String(b.la))); },
      async accepta(id) {
        const pr = db.collection('propuneriMateriale').doc(id), x = await pr.get(); if (!x.exists) return;
        const m = x.data().material, ref = db.doc('materiale/proprii'), y = await ref.get();
        const o = y.exists ? JSON.parse(y.data().t || '{}') : {}; const L = Array.isArray(o.materiale) ? o.materiale : [];
        if (!L.some((z) => String(z.c).toLowerCase() === String(m.c).toLowerCase())) L.push(m);
        await ref.set({ t: JSON.stringify({ app: 'antemasuratori-hh', tip: 'materiale-proprii', materiale: L }, null, 1), mtime: Date.now(), de: user.email || '' });
        await pr.delete();
      },
      async respinge(id) { await db.collection('propuneriMateriale').doc(id).delete(); }
    },
    proiect: (dir) => proiecteAcces.find((x) => x.dir === dir) || null,   // datele din Proiecte HH: cod, nume, loc, benef, faza
    deschisa: (dir, fisier) => deschisa(dir && dir.pid, fisier),
    get user() { return user; }, get db() { return db; }, get auth() { return auth; }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', porneste); else porneste();
})();
