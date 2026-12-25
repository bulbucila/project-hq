"""Partea comună a paginilor (fonturi, teme, meniu, comutatorul de teme, butonul principal).
pune(html) înlocuiește, în orice pagină, locurile rezervate:
  /*__COMUN_CSS__*/   /*__COMUN_JS__*/   <!--__TEMASEL__-->   <!--__SIGLA__-->
"""
import base64, pathlib

AICI = pathlib.Path(__file__).parent
citeste = lambda n: (AICI / n).read_text(encoding='utf-8')
font = lambda n: 'data:font/woff2;base64,' + base64.b64encode((AICI / 'fonts' / n).read_bytes()).decode()   # în pagină, fără cereri externe

imagine = lambda n: 'data:image/webp;base64,' + base64.b64encode((AICI / (n + '.webp')).read_bytes()).decode()


def css():
    t = citeste('comun.css')
    for loc, f in (('__INTER_LATIN__', 'inter-latin'), ('__INTER_RO__', 'inter-ro'), ('__MONO_LATIN__', 'geist-mono-latin'), ('__MONO_RO__', 'geist-mono-ro')):   # Inter; Geist Mono (OFL): textul secundar din temele închisă și Sticlă
        assert t.count(loc) == 1, loc
        t = t.replace(loc, font(f + '.woff2'))
    for loc, f in ((f'__{n.upper()}{s.upper()}__'.replace('-', '_'), f'fundal-{n}{s}') for n in ('sticla', 'lichid', 'cristal') for s in ('', '-estompat')):   # fundalurile temelor de sticlă, clare și estompate
        assert t.count(loc) == 1, loc
        t = t.replace(loc, imagine(f))
    return t


def pune(html):
    parti = {'/*__COMUN_CSS__*/': css(), '/*__COMUN_JS__*/': citeste('comun.js').replace('__SIGLA__', citeste('sigla.svg').strip()),
             '<!--__TEMASEL__-->': citeste('temasel.html').strip(), '<!--__SIGLA__-->': citeste('sigla.svg').strip()}
    for loc, t in parti.items():
        assert html.count(loc) == 1 or loc == '<!--__SIGLA__-->', (html.count(loc), loc)
        html = html.replace(loc, t)
    return html
