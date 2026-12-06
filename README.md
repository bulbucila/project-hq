# Project HQ

Aplicația web pentru proiectele și sarcinile HH Architects: https://bulbucila.github.io/project-hq/

- Pagina conține doar programul; datele stau în Firebase (proiectul `project-hq-hh`, Europa).
- Cine are linkul vede proiectele, sarcinile și registrele (fără telefoane și fără verificări) și nu poate modifica nimic.
- Editarea cere autentificare cu contul proprietarului; regulile Firestore permit scrierea doar acestui cont.

## Sursa

`sursa/src/` conține codul (app.js, online.js, app.css, shell.html). `python3 sursa/build.py` produce `sursa/dist/web/index.html`, care se copiază ca `index.html` în rădăcina depozitului. Datele nu fac parte din depozit.
