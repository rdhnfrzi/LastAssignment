import json, os
TPL = {}   # isi halaman untuk router.js (navigasi tanpa memuat ulang dokumen, agar musik tidak putus)
FONTS='<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Caveat:wght@400;600&family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">'
def page(fn, pid, title, main, cls="", scripts=("pages.js",)):
    r = "../" if fn.startswith("pages/") else ""
    sc = "".join(f'<script src="{r}js/{s}"></script>' for s in ("content.js","shell-pages.js","music.js","router.js","main.js")+tuple(scripts))
    skip = '<a class="skip" href="#main">Lewati ke konten</a>'
    nos = '<noscript><p style="padding:90px 24px">Halaman ini membutuhkan JavaScript.</p></noscript>'
    TPL[fn] = dict(id=pid, title=f"{title} · A Little Universe", cls=f"p-{pid} {cls}".strip(), root=r, scripts=list(scripts), html=f"{skip}\n{main}\n{nos}")
    html = f'''<!DOCTYPE html>
<html lang="id"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#f6efe3"><title>{title} · A Little Universe</title>{FONTS}
<link rel="stylesheet" href="{r}css/style.css"></head>
<body class="p-{pid} {cls}" data-page="{pid}" data-root="{r}">
<a class="skip" href="#main">Lewati ke konten</a>
{main}
<noscript><p style="padding:90px 24px">Halaman ini membutuhkan JavaScript.</p></noscript>
{sc}</body></html>'''
    open(fn, "w", encoding="utf-8").write(html)

page("index.html","entrance","Pintu masuk",'''<main id="main" class="page center entrance">
<button class="env" id="env" aria-label="Buka amplop"><span class="env-back"></span><span class="env-card">Untukmu</span><span class="env-front"></span><span class="env-flap"></span><span class="seal">✦</span></button>
<div id="copy" class="copy"></div></main>''')
page("pages/prelude.html","prelude","Prolog",'<main id="main" class="page"><div id="lines"></div><div id="next" class="next"></div></main>')
page("pages/museum.html","museum","Museum kecil",'''<main id="main" class="page wide">
<header class="m-head"><p class="hand">Museum kecil</p><h1>Beberapa hal yang layak dipajang</h1></header>
<div id="room-tabs" class="tabs" role="tablist" aria-label="Ruang museum"></div><div id="rooms"></div><div id="next" class="next"></div></main>''')
page("pages/noticed.html","noticed","Hal yang kuperhatikan",'''<main id="main" class="page">
<h1>Hal-hal yang kuperhatikan</h1><p class="intro">Ketuk tiap catatan untuk membukanya.</p>
<div id="notes"></div><div id="next" class="next"></div></main>''')
page("pages/letter.html","letter","Sebuah surat",'''<main id="main" class="page">
<article class="paper" aria-label="Surat"><div id="letter"></div><p id="sig"><span id="from"></span></p></article>
<div class="ltools"><button class="ghost" id="skip">Tampilkan semua</button><button class="ghost" id="again">Ketik ulang</button></div>
<div id="next" class="next"></div></main>''')
page("flower.html","garden","Taman terakhir",'''<main id="main"><canvas id="sky" aria-label="Taman bunga di bawah langit malam yang perlahan mekar" role="img"></canvas>
<div class="finale"><p class="fin-for" id="fin-for"></p><h1 class="fin-title" id="fin-title"></h1><p class="fin-sub" id="fin-sub"></p><p class="fin-line" id="fin-line"></p></div>
<p class="fin-sign" id="sign"></p><p class="fin-hint" id="hint"></p>
<div class="fin-actions" id="acts"><button class="ghost" id="replay">↺ Putar ulang bunga</button><a class="ghost" data-go href="pages/museum.html">Jelajahi lagi</a><a class="ghost" data-go href="yeaaaa/index.html">Lanjutkan kejutan →</a></div></main>''', "dark garden", ("flower.js",))
open("js/shell-pages.js","w",encoding="utf-8").write(
    "/* DIBUAT OTOMATIS oleh build.py — jangan diedit. Isi halaman untuk navigasi tanpa reload (router.js). */\n"
    "window.PAGE_TEMPLATES = " + json.dumps(TPL, ensure_ascii=False).replace("</", "<\\/") + ";\n")
