#!/usr/bin/env python3
"""產生 assets/precache.json：進遊戲時一次抓完放進手機快取的檔案清單。
不含背景音樂（assets/audio）、幻境地圖（assets/map）和測試用檔案。新增圖檔或頁面後跑一次：python3 tools/precache.py"""
import os, json
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAGES = ['index.html', 'camp', 'character', 'battle', 'create', 'forge', 'notes', 'real', 'common', 'assets']
SKIP = ('assets/audio/', 'assets/map/', 'assets/character_test/')
EXT = ('.html', '.js', '.css', '.csv', '.json', '.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.woff', '.woff2', '.ttf', '.otf', '.txt')
out, size = [], 0
for top in PAGES:
    p = os.path.join(ROOT, top)
    files = [p] if os.path.isfile(p) else [os.path.join(d, f) for d, _, fs in os.walk(p) for f in fs]
    for f in sorted(files):
        r = os.path.relpath(f, ROOT).replace(os.sep, '/')
        if r.startswith(SKIP) or not r.lower().endswith(EXT) or r == 'assets/precache.json' or ' ' in r: continue
        out.append(r); size += os.path.getsize(f)
json.dump(out, open(os.path.join(ROOT, 'assets/precache.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(out), 'files', round(size / 1e6, 2), 'MB')
