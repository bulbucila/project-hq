import json, pathlib
root = pathlib.Path(__file__).parent
src = root / "src"
shell = (src / "shell.html").read_text(encoding="utf-8")
css = (src / "app.css").read_text(encoding="utf-8")
import base64
font = lambda n: "data:font/woff2;base64," + base64.b64encode((src / "fonts" / n).read_bytes()).decode()   # Inter, inclus în pagină (fără cereri externe)
css = css.replace("__INTER_LATIN__", font("inter-latin.woff2")).replace("__INTER_RO__", font("inter-ro.woff2"))
css = css.replace("__MONO_LATIN__", font("geist-mono-latin.woff2")).replace("__MONO_RO__", font("geist-mono-ro.woff2"))   # Geist Mono (OFL): textul secundar din tema închisă
js = (src / "online.js").read_text(encoding="utf-8") + "\n" + (src / "app.js").read_text(encoding="utf-8")
esc = lambda t: t.replace("</", "<\\/")
SDK = "12.16.0"

def construieste(online):
    html = shell.replace("/*__CSS__*/", css)
    html = html.replace("<!--__INCARCARE__-->", (root / "antemasuratori" / "incarcare.html").read_text(encoding="utf-8"))   # animația de încărcare, aceeași ca în antemăsurători
    if online:
        cfg = json.loads((root / "firebase-config.json").read_text(encoding="utf-8"))
        tags = "\n".join(f'<script src="https://www.gstatic.com/firebasejs/{SDK}/firebase-{m}-compat.js"></script>' for m in ("app", "auth", "firestore"))
        html = html.replace("<!--__FIREBASE_SDK__-->", tags)
        html = html.replace("/*__FIREBASE__*/", json.dumps(cfg))
        html = html.replace("/*__DATE__*/", "null").replace("/*__REGISTRE__*/", "null")     # online: datele vin din Firebase, nu din pagină
        html = html.replace('<meta name="viewport"', '<meta name="robots" content="noindex">\n<meta name="viewport"')
        html = html.replace('</title>', '</title>\n<link rel="manifest" href="manifest.webmanifest">\n<link rel="apple-touch-icon" href="apple-touch-icon.png">\n<meta name="theme-color" content="#0A0B0D">', 1)   # instalare ca aplicație (manifest + iconițe în rădăcina depozitului)
    else:
        data = json.loads((root / "data.json").read_text(encoding="utf-8"))
        html = html.replace("<!--__FIREBASE_SDK__-->", "")
        html = html.replace("/*__FIREBASE__*/", "null")
        html = html.replace("/*__DATE__*/", esc(json.dumps(data, ensure_ascii=False)))
        html = html.replace("/*__REGISTRE__*/", esc((root / "imp" / "registre.json").read_text(encoding="utf-8")))
    return html.replace("/*__JS__*/", js)

out = root / "dist" / "Project HQ.html"; out.parent.mkdir(exist_ok=True)
if (root / "data.json").exists() and (root / "imp" / "registre.json").exists():   # varianta offline: doar cu datele locale
    out.write_text(construieste(False), encoding="utf-8"); print(out, out.stat().st_size)
web = root / "dist" / "web" / "index.html"; web.parent.mkdir(exist_ok=True)
w = construieste(True)
import hashlib
ver = hashlib.sha1(w.encode('utf-8')).hexdigest()[:12]          # versiunea paginii: pagina o compară cu cea publicată și se actualizează singură
w = w.replace("/*__VERSIUNE__*/''", repr(ver), 1).replace('<meta charset="utf-8">', f'<meta charset="utf-8">\n<meta name="versiune" content="{ver}">', 1)
assert f'<meta name="versiune" content="{ver}">' in w[:600] and f"const VERSIUNE = '{ver}'" in w
assert "intrari" not in w.split("const FIREBASE_CONFIG")[1].split("</script>")[0], "date în pagina publică!"
web.write_text(w, encoding="utf-8"); print(web, web.stat().st_size)
