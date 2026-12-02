#!/usr/bin/env python3
"""Génère lumi-demo-autonome.html : le site complet dans UN seul fichier
(CSS, polices en base64, textes, lumi.js et site.js intégrés).
Usage : python3 tools/build-standalone.py"""
import base64, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
html = (ROOT / 'index.html').read_text(encoding='utf-8')
css = (ROOT / 'assets/site.css').read_text(encoding='utf-8')

def font(m):
    data = (ROOT / 'assets' / m.group(1)).read_bytes()
    return 'url("data:font/woff2;base64,' + base64.b64encode(data).decode() + '")'
css = re.sub(r'url\("(fonts/[^"]+)"\)', font, css)

def js(path):
    return (ROOT / path).read_text(encoding='utf-8').replace('</script', '<\\/script')

html = re.sub(r'\s*<link rel="preload"[^>]+>', '', html)
html = html.replace('<link rel="stylesheet" href="assets/site.css">', '<style>\n' + css + '\n</style>')
scripts = ('<script src="assets/i18n.js" defer></script>\n<script src="lumi.js" charset="utf-8" defer></script>\n'
           '<script src="assets/site.js" defer></script>')
assert scripts in html, 'balises <script> introuvables'
# les scripts inline ne peuvent pas être « defer » : on les exécute après le chargement du DOM, dans l'ordre
inline = ''.join(f'<script>\n{js(p)}\n</script>\n' for p in ('assets/i18n.js', 'lumi.js'))
inline += '<script>\ndocument.addEventListener("DOMContentLoaded", function () {\n' + js('assets/site.js') + '\n});\n</script>'
html = html.replace(scripts, inline)
(ROOT / 'lumi-demo-autonome.html').write_text(html, encoding='utf-8')
print('lumi-demo-autonome.html :', round(len(html.encode()) / 1024), 'Ko')
