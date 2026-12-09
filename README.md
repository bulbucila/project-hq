# Proiecte HH

Aplicația web (fostă Project HQ) pentru proiectele și sarcinile HH Architects: https://bulbucila.github.io/project-hq/

- Pagina conține doar programul; datele stau în Firebase (proiectul `project-hq-hh`, Europa).
- Linkul e privat: fără cont se vede doar ecranul de autentificare.
- Colaboratorii (Marian Rodu, Andrei Popovici) văd doar sarcinile lor (`colab/<uid>`) și propun modificări (`propuneri/`), pe care le validează Dorin la „De validat”. Își fixează sarcini sus (doar pentru ei) și primesc notificare la o sarcină nouă cât aplicația e deschisă (`personal/<uid>`: fixate, văzute, citit). La **Noutăți** văd ce au schimbat editorii la sarcinile lor (`noutati/<uid>/intrari`, scris de editori la salvare). Un colaborator nou: cont în Firebase Authentication, UID-ul în `COLABORATORI` (online.js) și în `colaborator()` din regulile Firestore.
- Se poate instala ca aplicație (Edge/Chrome → Instalează); `manifest.webmanifest` și iconițele `icon-*.png` sunt în rădăcină.
- Editorii (Dorin, Ciprian, arh. Elena Hison) văd și modifică tot; regulile Firestore permit scrierea doar acestor conturi. Un editor nou: cont în Firebase Authentication, e-mailul în `EDITORI` și UID-ul în `EDITORI_CONTURI` (online.js), apoi UID-ul în `editorUid()` din regulile Firestore.

## Mesaje către responsabili

- Butonul **Mesaj** din fișa proiectului, fișa sarcinii și formularul proiectului (și „Mesaj nou” din panoul **Mesaje**) trimite un mesaj despre proiect sau o sarcină. Destinatarii sunt conturile din aplicație, cu responsabilii proiectului primii; responsabilii fără cont apar ca listă, pentru WhatsApp.
- Destinatarul vede mesajul ca notificare: insigna de pe butonul **Mesaje**, numărul pe fila browserului, anunț pe ecran și notificarea sistemului cât aplicația e deschisă (și minimizată). Dacă aplicația era închisă, îl vede la următoarea deschidere. Colaboratorii au mesajele necitite sus în „Sarcinile mele”, cu „Am citit” și „Răspunde”.
- Expeditorul vede „Văzut” sau „Nevăzut încă”; un mesaj nevăzut se poate retrage. Colaboratorii scriu doar editorilor (răspunsuri).
- Date: `mesaje/<auto>` `{ de, deEmail, deNume, catre, catreNume, pid, proiect, cod, pnume, tid, sarcina, text, la, citit, raspunsLa }`; le citesc doar expeditorul și destinatarul. Conturile editorilor (UID și cuvintele după care sunt găsiți în lista de responsabili) sunt în `EDITORI_CONTURI` (online.js).
- `sursa/firestore.rules` e copia regulilor publicate în Firebase (Firestore → Rules); la o modificare se actualizează în ambele locuri.

## Ștergerea proiectelor, sarcinilor și înregistrărilor din registre

- Ciprian și Elena nu pot șterge direct proiectele și sarcinile create de Dorin (nici un proiect al lor care are sarcini create de Dorin, dacă le șterge împreună cu sarcinile). „Șterge” trimite o cerere de ștergere (`stergere: { de, nume, la, sarcini }` pe proiect sau sarcină); elementul rămâne, cu eticheta „ștergere cerută”, până decide Dorin.
- Dorin vede cererile la **De validat** și în fișa de editare („Aprobă ștergerea” / „Respinge”); cererile apar și la **Noutăți**. Cine a cerut își poate retrage cererea.
- Autorul stă în `creatDe` (e-mail) și `creatLa`, puse automat la creare (`modifica`). Tot ce exista înainte să se noteze autorii (proiecte, sarcini, înregistrări, verificări) a fost trecut o singură dată pe numele lui Dorin (`setari.autoriDorin`, la Dorin a cerut-o); un element fără `creatDe` (de exemplu creat offline) e tot al lui Dorin.
- **Registre** (înregistrări și verificări): aceeași regulă. Ciprian și Elena adaugă și modifică liber și își șterg direct înregistrările și verificările lor; cele făcute de Dorin (sau o înregistrare a lor care are verificări adăugate de Dorin) se șterg doar prin cerere de ștergere, aprobată de Dorin. Ștergerea unei înregistrări șterge și verificările ei.
- **Cine a făcut înregistrările:** fiecare înregistrare și verificare nouă primește `creatDe` / `creatLa`, iar la orice modificare reală `modificatDe` / `modificatLa` (puse automat în `modifica`; cererea de ștergere nu contează ca modificare). Se văd în fișa înregistrării, în fereastra verificării și ca „de Ciprian” / „de Dorin” sub dată, în tabele. La Noutăți, schimbările din registre apar pe rând (până la 5 deodată), cu link spre înregistrare / verificare.
- Protecția e în aplicație, nu în regulile Firestore: toate datele stau într-un singur document (`hq/privat`), pe care regulile nu-l pot verifica pe bucăți. Rămân copiile zilnice (`backup/`) și jurnalul.

## Proiecte finalizate

- Butonul „Finalizează proiectul” (în fișa proiectului și bifa de pe rândul din Proiecte, la trecerea cu mouse-ul) sau faza „Finalizat” în fișa de editare trec proiectul pe „Finalizat” și finalizează toate sarcinile deschise (avizele trec pe „predat”, specialitățile pe „finalizat”), și la un proiect care era deja „Finalizat”. „Redeschide proiectul” îl readuce la faza de dinainte; sarcinile rămân finalizate.
- Când se finalizează ultima sarcină deschisă a unui proiect, proiectul trece singur pe „Finalizat” (anunțul are butonul „Nu-l finaliza”); dacă primește din nou o sarcină deschisă, revine la faza de dinainte (`fazaAnt`).
- Un proiect fără sarcini deschise are progresul 100%.
- La prima deschidere după actualizare (dec. 2026), proiectele care aveau deja toate sarcinile finalizate au trecut o singură dată pe „Finalizat” (`setari.finalizareAuto`).

## Noutăți și raportul săptămânal

- La fiecare salvare online, aplicația scrie în `jurnal/` ce s-a schimbat; editorii văd modificările celorlalți la **Noutăți** (cât e deschisă aplicația, și notificare pe ecran). `citit/<uid>` ține minte ce a văzut fiecare.
- `node sursa/raport.js <dir> <cheie>` face e-mailul săptămânal (sumar + situația completă) din copia `raport/<cheie>` (cheia e în `config/raport`); îl trimite o rutină Claude duminica seara.

## Sursa

`sursa/sigla-hh.png` e sigla originală; în pagină semnul HH e redesenat vectorial (SVG) după ea.

`sursa/src/` conține codul (app.js, online.js, app.css, shell.html) și fontul Inter (`src/fonts/`, inclus în pagină la build). Aspectul (dec. 2026): trei teme, alese din josul meniului și ținute minte pe fiecare dispozitiv — **Închisă** (implicit; fundaluri gri închis, ușor reci) și **Luminoasă** (ardezie, turcoaz pentru stări active și grafice, portocaliu doar pentru butoanele principale și notificări) și **Clasică** (paleta de dinainte: gri închis și portocaliu). La tipărire se folosește mereu fundalul alb. `python3 sursa/build.py` produce `sursa/dist/web/index.html`, care se copiază ca `index.html` în rădăcina depozitului. Datele nu fac parte din depozit.
