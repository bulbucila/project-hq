import json, pathlib
root = pathlib.Path(__file__).parent
src = root / "src"
shell = (src / "shell.html").read_text(encoding="utf-8")
css = (src / "app.css").read_text(encoding="utf-8")
js = (src / "online.js").read_text(encoding="utf-8") + "\n" + (src / "app.js").read_text(encoding="utf-8")
esc = lambda t: t.replace("</", "<\\/")
SDK = "12.16.0"

def construieste(online):
    html = shell.replace("/*__CSS__*/", css)
    if online:
        cfg = json.loads((root / "firebase-config.json").read_text(encoding="utf-8"))
        tags = "\n".join(f'<script src="https://www.gstatic.com/firebasejs/{SDK}/firebase-{m}-compat.js"></script>' for m in ("app", "auth", "firestore"))
        html = html.replace("<!--__FIREBASE_SDK__-->", tags)
        html = html.replace("/*__FIREBASE__*/", json.dumps(cfg))
        html = html.replace("/*__DATE__*/", "null").replace("/*__REGISTRE__*/", "null")     # online: datele vin din Firebase, nu din pagină
        html = html.replace('<meta name="viewport"', '<meta name="robots" content="noindex">\n<meta name="viewport"')
        html = html.replace('</title>', '</title>\n<link rel="manifest" href="manifest.webmanifest">\n<link rel="apple-touch-icon" href="apple-touch-icon.png">\n<meta name="theme-color" content="#1b1b1b">', 1)   # instalare ca aplicație (manifest + iconițe în rădăcina depozitului)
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
assert "intrari" not in w.split("const FIREBASE_CONFIG")[1].split("</script>")[0], "date în pagina publică!"
web.write_text(w, encoding="utf-8"); print(web, web.stat().st_size)
