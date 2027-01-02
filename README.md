# Proiecte HH

Aplicația web (fostă Project HQ) pentru proiectele și sarcinile HH Architects: https://bulbucila.github.io/project-hq/

- Pagina conține doar programul; datele stau în Firebase (proiectul `project-hq-hh`, Europa).
- Linkul e privat: fără cont se vede doar ecranul de autentificare.
- Colaboratorii (Marian Rodu, Andrei Popovici) văd doar sarcinile lor (`colab/<uid>`) și propun modificări (`propuneri/`), pe care le validează Dorin la „De validat”. Își fixează sarcini sus (doar pentru ei) și primesc notificare la o sarcină nouă cât aplicația e deschisă (`personal/<uid>`: fixate, văzute, citit). La **Noutăți** văd ce au schimbat editorii la sarcinile lor (`noutati/<uid>/intrari`, scris de editori la salvare). Un colaborator nou: cont în Firebase Authentication, UID-ul în `COLABORATORI` (online.js) și în `colaborator()` din regulile Firestore.
- Se poate instala ca aplicație (Edge/Chrome → Instalează); `manifest.webmanifest` și iconițele `icon-*.png` sunt în rădăcină.
- Editorii (Dorin, Ciprian, arh. Elena Hison) văd și modifică tot; regulile Firestore permit scrierea doar acestor conturi. Un editor nou: cont în Firebase Authentication, e-mailul în `EDITORI` și UID-ul în `EDITORI_CONTURI` (online.js), apoi UID-ul în `editorUid()` din regulile Firestore.

## Salvarea când lucrează mai mulți deodată

- Salvarea online se face într-o tranzacție. Dacă altcineva a salvat după ce ai încărcat datele, aplicația îmbină cele două variante în loc să o suprascrie pe a celuilalt (`imbina` în online.js, îmbinare în trei: ce ai încărcat, ce ai modificat tu, ce e acum online).
- Proiectele, sarcinile, înregistrările și verificările se îmbină element cu element și câmp cu câmp: modificările amândurora rămân, la fel elementele adăugate și ștergerile. Listele simple (faze, categorii, responsabili, șablon) păstrează adăugările și ștergerile amândurora.
- Doar când amândoi ați schimbat același câmp al aceluiași element rămâne varianta celui care salvează al doilea; anunțul spune câte astfel de câmpuri au fost. Un element șters de unul și modificat de celălalt rămâne.
- Fără internet, salvarea așteaptă conexiunea; la o eroare de rețea reîncearcă singură la 5 secunde.

## Căutare rapidă

- **Ctrl+K** (sau „Caută” din meniu) deschide căutarea în proiecte (cod, nume, localitate, beneficiar), sarcini (nume, responsabil, categorie, proiect) și, la editori, în Registru proiecte și verificări. Fără diacritice, cuvintele în orice ordine; ↑ ↓ și Enter deschid fișa. Fără text arată proiectele active recente.
## Documente pe proiect

- În fișa de editare a proiectului, câmpul **Documente și linkuri** (`docs`): câte unul pe rând, „nume | adresă” sau doar adresa. În fișa proiectului apar ca butoane: linkurile web (Drive, Dropbox, site-uri) se deschid într-o filă nouă; căile de pe NAS (`\\NAS\…`, `Z:\…`) se deschid în Explorer pe Windows, iar ⧉ copiază calea (pe telefon sau Mac, clicul doar copiază). Nu intră în copia pentru raportul săptămânal.
### Foldere HH (deschiderea în Explorer)

- Browserul nu poate deschide Explorer, așa că `explorer/Instaleaza-foldere-HH.cmd` instalează un program mic, o dată pe fiecare calculator, fără drepturi de administrator: compilează codul C# din fișier în `%LOCALAPPDATA%\FoldereHH` și înregistrează linkurile `hh-folder:` pentru utilizatorul curent. Se scoate din Setări → Aplicații → „Foldere HH”.
- Litera din cale nu contează: restul căii se caută pe toate unitățile de rețea ale calculatorului, întâi întreg, apoi fără primele foldere (dacă unitatea e montată mai jos). Nu e nimic de configurat și nicio cale reală nu e în cod.
- Limite, ca un link străin să nu facă rău: deschide doar ce există pe unitățile de rețea ale calculatorului, un fișier e doar arătat în folderul lui, iar un `\\server` din link nu e accesat direct.
- Fișierul `.cmd` trebuie să rămână ASCII, cu rânduri CRLF (`.gitattributes`).
## Piese scrise (Word)

- **Piese scrise** din fișa proiectului face foaia de capăt, borderoul PAC și borderoul PTE ca fișiere Word, după modelele biroului. Numărul, denumirea, amplasamentul și beneficiarul vin din proiect și din Registru; adresa beneficiarului, din câmpul `benefAdr` al proiectului sau, dacă e gol, al înregistrării din Registru; restul (planșele, ce se schimbă acolo) stă în `p.piese`. Codul: `sursa/src/piese.js`.
- Modelele sunt în `piese/*.docx`, cu semne `{{DENUMIRE}}`, `{{NR}}`, `{{PLANSA}}`… în locul datelor. Se pot modifica în Word, cât timp semnele rămân întregi. Depozitul e public: în modele nu se pun date ale clienților.
- Imaginea de pe foaia de capăt (fișierul și decupajul ales) rămâne doar în browserul calculatorului pe care a fost aleasă.

## Termene în calendar

- Fișa unei sarcini deschise cu termen are butonul **Google Calendar**: deschide Google Calendar cu evenimentul completat (toată ziua, în ziua termenului), iar tu îl confirmi.
- **Program → Export calendar** descarcă un fișier `.ics` cu termenele sarcinilor deschise (și termenele finale ale proiectelor), filtrat după responsabilul ales. În Google Calendar: Setări → Import și export. Fiecare termen are un UID stabil (id-ul sarcinii), deci un import nou actualizează termenele deja importate.
## Acte cu valabilitate (CU, AC, avize)

- În formularul sarcinii, blocul **Act emis și valabilitate**: felul actului, numărul, „Emis la”, „Valabil până la” (câmpurile `actTip`, `actNr`, `actEmis`, `actVal`; `actGata` = nu se mai urmărește). La avize e deschis, la restul sarcinilor e pliat. Nu apare în copiile colaboratorilor.
- **Panou → Acte care expiră** arată actele cu 60 de zile înainte de limită și pe cele expirate. „+ Act” adaugă direct un act deja obținut. La CU, limita e ultima zi în care se cere prelungirea: 15 zile lucrătoare înainte de expirare (Legea 169/2026, art. 257 alin. 16), cu sărbătorile legale. La proiectele finalizate se urmăresc doar autorizațiile de construire.
## Dependențe între sarcini
- În fereastra de editare a sarcinii, **Începe după alte sarcini**: se bifează sarcini din același proiect sau grupurile „Toate avizele” / „Toate specialitățile”, care prind și sarcinile adăugate mai târziu. „Termen la N zile” se numără (calendaristic) din ziua în care e gata ultima.
- Cât așteaptă, sarcina nu are început și nici termen, deci nu apare ca întârziată și nici în „Ce așteptăm”. În Program are o bară întreruptă, estimată din termenele celor dinainte, și săgeți.
- Un aviz e gata la „obținut” (nu la „predat” sau „depus”), o specialitate când e primită („de verificat”) sau, la alegere, finalizată. Dacă una se redeschide și sarcina e încă neîncepută, așteaptă din nou.
- Date: `dupa` (id-uri, `*aviz`, `*spec`), `dupaZile`, `dupaSpec`, `pornit`; pe aviz `obtLa`, pe specialitate `primLa`. Regulile sunt în `legaDependente` (app.js), rulate la fiecare modificare și după îmbinarea salvărilor.

## Situația predărilor (PAC, PTE)
- Fișa proiectului arată separat ce mai e de finalizat până la predarea PAC și până la predarea PTE, cu responsabil, stadiu, termen și întârzieri. Nu apare la proiectele finalizate și nici în Raport PDF.
- Încadrarea e automată (`predAuto` din `sursa/src/predari.js`), în ordinea: PAC / PTE în denumire, categoria, apoi avizele și studiile topo / geo la PAC, celelalte specialități la ambele, cantitățile și devizele la PTE. Autorizația de construire nu ține de nicio predare. Ce nu se poate deduce apare la „De încadrat”.
- Alegerea de mână („Contează la predarea” din formularul sarcinii) stă în `pred`: `PAC`, `PTE`, `PAC+PTE` sau `-`. Fără `pred`, rămâne automat.
- Un aviz e gata la „obținut”, nu la „predat” sau „depus”; restul sarcinilor, când sunt finalizate.

## Ce așteptăm (pe oameni)
Pagina se deschide din Sarcini sau din cardul „Responsabili” de pe Panou. Arată sarcinile deschise grupate pe om, separat „Din afara biroului” și „Birou”, cu cele fără responsabil sus. Sarcinile suspendate sau de la proiecte închise nu apar.

- Grupul fiecărui om se alege în Liste și setări. Fără alegere, cine are cont în aplicație e din birou, restul din afară.
- „WhatsApp” deschide un mesaj gata scris, cu toate sarcinile omului pe proiecte; îl trimiți tu din WhatsApp.
- Datele stau în `setari.oameni[nume]`: `grup` (`birou` / `extern`), `tel`, `scris` (ultima zi în care s-a deschis WhatsApp). Se mută la redenumire și se curăță când numele nu mai e folosit.

## Fără internet

- `sw.js` (în rădăcină) păstrează pagina și Firebase SDK pe calculator: pagina se ia întâi de pe internet, iar fără internet din copie. Firestore are copia locală pornită (`enablePersistence`), așa că aplicația pornește și fără internet, cu datele de la ultima conectare.
- Modificările făcute fără internet stau și în `localStorage` (`hq-nesalvat:<uid>`, cu versiunea de la care au plecat). Se salvează când revine conexiunea; dacă pagina se închide înainte, la următoarea deschidere se îmbină cu ce e online (ca la salvările simultane) și se salvează.

## Limita de 1 MB

- Un document Firestore are cel mult 1 MB. Când datele depășesc 700 KB, `hq/privat` și copia zilnică `backup/<zi>` se scriu comprimate (gzip + base64 în câmpul `z` în loc de `json`, ca listele de antemăsurători); textul JSON se comprimă de 5–8 ori. Sub prag rămân ca înainte.
- Avertismentul pentru împărțirea în mai multe documente apare abia peste ~6 MB necomprimate.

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

## Noutăți

- La fiecare salvare online, aplicația scrie în `jurnal/` ce s-a schimbat; editorii văd modificările celorlalți la **Noutăți** (cât e deschisă aplicația, și notificare pe ecran). `citit/<uid>` ține minte ce a văzut fiecare.

## Sursa

`sursa/sigla-hh.png` e sigla originală; în pagină semnul HH e redesenat vectorial (SVG) după ea.

`sursa/src/` conține codul (app.js, online.js, app.css, shell.html). Aspectul (dec. 2026): trei teme, alese din josul meniului și ținute minte pe fiecare dispozitiv — **Închisă** (implicit; fundaluri gri închis, ușor reci) și **Luminoasă** (ardezie, turcoaz pentru stări active și grafice, portocaliu doar pentru butoanele principale și notificări) și **Clasică** (paleta de dinainte: gri închis și portocaliu). La tipărire se folosește mereu fundalul alb. `python3 sursa/build.py` produce `sursa/dist/web/index.html`, care se copiază ca `index.html` în rădăcina depozitului. Datele nu fac parte din depozit.

### Partea comună cu antemăsurătorile (`sursa/comun/`)

Cele două pagini arată ca o singură aplicație. Fonturile, culorile celor trei teme, meniul din stânga, comutatorul de teme și butonul principal stau o singură dată, în `sursa/comun/` (`comun.css`, `comun.js`, `sigla.svg`, `temasel.html`, `fonts/`); `comun.py` le pune în fiecare pagină la build. După o modificare acolo se rulează ambele build-uri: `sursa/build.py` și `build-online.py`.

- **Meniul.** Proiecte HH notează meniul contului (rânduri și numere) în `localStorage['projecthq.meniu']`, iar antemăsurătorile îl desenează la fel, de la primul moment. Se șterge la ieșirea din cont. „Caută” și Ctrl+K merg și din antemăsurători (`../#cauta`).
- **Încărcarea din timp.** Când deschizi secțiunea Antemăsurători sau ajungi cu mouse-ul pe un buton care duce acolo, `pregatesteAntem()` (online.js) încarcă pagina ascunsă (prerender, Speculation Rules): conectarea, baza de articole și lista proiectelor, urmărită live până la deschidere. Browserele fără prerender descarcă doar pagina din timp. După 5 minute nefolosită, se eliberează.
- **Proiectul cerut** se transmite prin `localStorage['projecthq.antem']` (`proiect-cerut.html`), pentru că pagina pregătită e aceeași pentru orice proiect; `?p=<pid>` merge în continuare.

## Antemăsurători (`antemasuratori/`)

Aplicația de antemăsurători și F3 rulează online la `…/project-hq/antemasuratori/`, cu același cont ca Proiecte HH. Se deschide din fișa proiectului (butonul **Antemăsurători**) sau, la colaboratori, de la sarcina de cantități.

- **Cine vede ce.** Baza WinDoc (articole, rețete, prețuri) o citesc toți cei cinci; o versiune nouă o încarcă doar Dorin (meniul contului). Listele unui proiect le deschid doar Dorin și cine are în proiect sarcina „Liste de cantități de lucrări” sau o sarcină din categoria „Cantități (F3) / Devize”. Lista conturilor (`acces/<pid>`) o scrie Proiecte HH la salvarea unui editor.
- **Unde stau datele.** Toate în Firestore, niciuna în depozit: `windoc/*` (baza WinDoc, în bucăți), `antem/<pid>` (indexul listelor), `antem/<pid>/liste/*` (listele, comprimate gzip), `antem/<pid>/copii/*` (versiuni anterioare și listele șterse), `antem/<pid>/blocari/*` (cine are lista deschisă), `materiale/proprii`, `propuneriMateriale/*`. Regulile sunt în `sursa/firestore.rules`.
- **Salvare.** La „Salvează” sau automat la 10 minute, dacă lista are modificări. Între salvări lista se păstrează și în browser.
- **Import și copie.** Dorin importă librăria de pe NAS din meniul contului (folderele se potrivesc cu proiectele după cod și nume). Oricine poate salva pe disc o copie a listelor la care are acces, în aceeași structură de foldere.
- **Caută în listă.** Butonul **⌕ Caută în listă** din bara listei deschise (sau Ctrl+F) caută printre articolele, materialele și capitolele listei după nr., simbol, denumire, explicații și descrierea rândurilor de calcul (fără diacritice, cuvintele în orice ordine). Sare la primul rezultat; Enter / ↓ următorul, Shift+Enter / ↑ anteriorul, clic pe un rezultat din listă, Esc închide. Cardurile găsite sunt conturate.
- **Observații pe F3.** Rândurile de explicații / observații de sub denumirea unui articol apar și în F3, sub denumire (pe ecran, la tipar, în PDF și în Excel, unde celula denumirii le leagă din foaia Antemasuratoare).
- **Importă articole… (în lista deschisă).** Copiază unul sau mai multe articole (cu materialele, rândurile de calcul și prețurile lor) dintr-o altă listă a oricărui proiect la care ai acces sau dintr-un `.json`. Se bifează articole sau capitole întregi (capitolul vine cu titlul lui doar când toate articolele lui sunt bifate), cu filtru după simbol / denumire; se inserează după articolul selectat sau la final, opțional fără cantități. Articolele primesc id-uri noi; formulele dintre articolele importate împreună se păstrează, iar un rând care se referea la un articol rămas în sursă sau la `[*]{cheie}` primește valoarea calculată acolo. Cod: `sursa/antemasuratori/articole-din-alta.js`, adăugat de `build-online.py`.
- **Devize (dec. 2026).** Tabul „Devize” are în stânga arborele proiectului: F1 deviz general → F2 obiecte (devize pe obiect) → F3 antemăsurători / F4 utilaje, echipamente și dotări, plus graficul (toate obiectele). Aceleași date au două prezentări, după faza din Date proiect: **SF / DALI / PAC** = devize (deviz general, devize pe obiect, liste de achiziții cu TVA și curs euro, eșalonarea costurilor pe luni, devizele eligibil / neeligibil pe categoriile Bz / Cn / Ind) și **PTE** = formularele F1, F2, F4, F6. Obiectivul, adresa, beneficiarul și faza se iau automat din **Registru proiecte** (înregistrarea cu același cod ca proiectul, cea mai recentă: denumire, amplasament, beneficiar) și, unde registrul nu are, din fișa proiectului (`acces/<pid>` are `loc`, `benef`, `faza` și `reg`). Câmpurile urmează registrul cât timp nu le schimbi de mână (ultima valoare preluată e în `_proiect.json` → `phq`); „Preia din registru” suprascrie tot.
- **Formulare economice (dec. 2026).** Partea de antemăsurători se numește acum „Formulare economice” și are trei niveluri: **Home** (cardurile proiectelor cu faza, totalul devizului general, numărul de liste și avertismentele, listele lucrate recent, zona de administrare: baza WinDoc, import NAS, propuneri de materiale, materiale proprii) → **pagina proiectului** (ținta linkului din Proiecte HH; arborele din stânga: Date proiect, Structura proiectului — singurul loc unde se modifică obiectele și listele F3/F4, cu „+ Listă” la fiecare obiect —, Devize SF / DALI / PAC și Formulare F1–F6 PTE) → **lista deschisă** în mod concentrat (sumarul proiectului, butoanele Home / Devize / Centralizatoare, Salvează, ↶ ↷, Importă listă…, meniul ⋯; taburile Antemăsurătoare, F3, Tipărire, Setări listă). Procentele F3 (CAS, indirecte, profit…) sunt pe proiect, în Date proiect (`procente`), cu procente proprii pe o listă (`procListe`); `_proiect.json` păstrează și un `rezumat` pentru Home.
- **Devize (dec. 2026).** Componența pe proiect (`dg.comp`: complet sau doar devizul general); **Evaluări** (rânduri de obiect cu sursa „Evaluare”: poziții cantitate × preț, sumă fixă, % din cele de deasupra, subtitluri; tipar și foaia Excel „Evaluari”); eligibil bifat pe rând (`dg.elig.e`) cu cheie opțională Bz / Cn / Ind (`dg.elig.k`); **Verificări** (`dg.fin`: buget eligibil, surse de finanțare, reguli de tip „3.5 ≤ 10% din 4.1”, seturi pe program PNRR / FEADR / AFIR salvate local în `fe-seturi`); **Import din Excel** de forma „Devize PTh” (deviz general, devize pe obiect, liste de achiziții, evaluări, grafic, eligibilitate, buget și surse).
- **În Proiecte HH.** Fișa proiectului (și fișa sarcinii de cantități) arată, pentru cine are acces la antemăsurătorile proiectului, un rând cu numărul de liste, ultima modificare și cine a făcut-o, devizul general fără TVA (cu TVA la trecerea mouse-ului), C+M, numărul de obiecte și ce e de verificat (liste lipsă, fără prețuri, neîncadrate). Datele vin din `antem/<pid>` și din rezumatul din `_proiect.json`, recitite cel mult o dată pe minut.
- **Build.** Pagina se construiește din `antemasuratoare.html` (folderul local WinDoc-copie) cu `sursa/antemasuratori/build-online.py`, care adaugă `online-antem.js` (conectarea, baza WinDoc și librăria din Firebase). Fișierele `date-*.js` nu intră niciodată în depozit.
