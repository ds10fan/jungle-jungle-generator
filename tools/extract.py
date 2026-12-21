#!/usr/bin/env python3
"""Write the page's script to tools/page.js so that the checks can load it in Node.
Usage: python3 tools/extract.py [--baseline]   (--baseline also saves it as tools/baseline.js, the version the checks compare against)"""
import pathlib, re, sys
here = pathlib.Path(__file__).resolve().parent
html = (here.parent / 'index.html').read_text()
js = re.search(r'<script>\n(.*)</script>', html, re.S).group(1)
(here / 'page.js').write_text(js)
if '--baseline' in sys.argv: (here / 'baseline.js').write_text(js)
print('page.js written,', len(js), 'characters' + (' (and baseline.js)' if '--baseline' in sys.argv else ''))
