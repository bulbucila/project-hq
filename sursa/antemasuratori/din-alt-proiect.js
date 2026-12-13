/* online: importă în proiect o listă dintr-un alt proiect la care ai acces sau dintr-un fișier de pe calculator (.json sau Excel) */
async function libDinAltProiect(prNume) {
  const tinta = gasestePr(prNume); if (!tinta) return;
  const surse = libProiecte.filter((p) => p !== tinta && p.liste.length);
  const optL = (p) => p.liste.map((L) => `<option value="${esc(L.nume)}">${esc(L.nume.replace(/\.json$/i, ''))}</option>`).join('');
  const r = await new Promise((res) => {
    const bg = document.createElement('div'); bg.className = 'modal-bg';
    bg.innerHTML = `<div class="modal"><h3>Importă o listă în ${esc(prNume)}</h3>
      <p><b>Dintr-un alt proiect</b> — se copiază; lista din proiectul sursă rămâne neschimbată.</p>
      ${surse.length ? `<label class="mfield">Proiectul sursă<select data-c="pr">${surse.map((p) => `<option>${esc(p.nume)}</option>`).join('')}</select></label>
      <label class="mfield">Lista<select data-c="l">${optL(surse[0])}</select></label>
      <label class="mfield">Numele în ${esc(prNume)}<input type="text" value="${esc(surse[0].liste[0].nume.replace(/\.json$/i, ''))}"></label>
      <div class="mact" style="justify-content:flex-start;margin-top:4px"><button class="primary" data-a="proiect">Copiază lista</button></div>`
      : '<p class="note">Celelalte proiecte la care ai acces nu au încă liste.</p>'}
      <p style="margin-top:16px"><b>De pe calculator</b> — o listă salvată din aplicație (.json) sau o antemăsurătoare Excel (.xlsm, .xlsx).</p>
      <div class="mact" style="justify-content:flex-start;margin-top:4px"><button data-a="fisier">Alege fișierul…</button><input type="file" accept=".json,.xlsm,.xlsx,.xls" hidden></div>
      <div class="mact"><button class="ghost" data-a="0">Renunță</button></div></div>`;
    const sp = bg.querySelector('[data-c=pr]'), sl = bg.querySelector('[data-c=l]'), inp = bg.querySelector('input[type=text]'), fi = bg.querySelector('input[type=file]');
    if (sp) {
      sp.addEventListener('change', () => { const p = surse.find((x) => x.nume === sp.value); sl.innerHTML = optL(p); inp.value = sl.value.replace(/\.json$/i, ''); });
      sl.addEventListener('change', () => { inp.value = sl.value.replace(/\.json$/i, ''); });
    }
    fi.addEventListener('change', () => { const f = fi.files[0]; if (f) { bg.remove(); res({ fisier: f }); } });
    bg.addEventListener('click', (ev) => {
      const b = ev.target.closest('button[data-a]'); if (!b) return;
      if (b.dataset.a === 'fisier') { fi.click(); return; }
      const v = b.dataset.a === 'proiect' ? { pr: sp.value, l: sl.value, nume: numeSigur(inp.value) } : null;
      if (v && !v.nume) return;
      bg.remove(); res(v);
    });
    document.body.appendChild(bg);
  });
  if (!r) return;
  if (r.fisier) {
    const f = r.fisier;
    if (/\.xls[mx]?$/i.test(f.name)) { await libImportFisier(prNume, f, true); return; }
    let obj = null; try { obj = JSON.parse(await f.text()); } catch (e) {}
    if (!obj || !Array.isArray(obj.elemente)) { alertModal('Fișierul nu e o listă', '<p><b>' + esc(f.name) + '</b> nu e o antemăsurătoare salvată din aplicație.</p>'); return; }
    const nume = await cereText('Importă lista', 'Numele în ' + prNume, numeSigur(f.name.replace(/\.json$/i, '')), 'Importă'); if (!nume) return;
    const fis = await numeLiber(tinta.dir, nume, '.json');
    await scrieFisier(tinta.dir, fis, JSON.stringify(obj, null, 1));
    libDesc.add(prNume); store.set('lib-deschise', [...libDesc]);
    await libCiteste(); toast('Am importat „' + fis.replace(/\.json$/i, '') + '” în ' + prNume);
    return;
  }
  const src = gasestePr(r.pr), L = src && src.liste.find((x) => x.nume === r.l); if (!L) return;
  const fis = await numeLiber(tinta.dir, r.nume, '.json');
  await scrieFisier(tinta.dir, fis, await (await L.handle.getFile()).text());
  libDesc.add(prNume); store.set('lib-deschise', [...libDesc]);
  await libCiteste(); toast('Am copiat „' + r.l.replace(/\.json$/i, '') + '” din ' + r.pr + ' în ' + prNume + (fis !== r.nume + '.json' ? ' ca „' + fis.replace(/\.json$/i, '') + '”' : ''));
}
