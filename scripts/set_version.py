#!/usr/bin/env python3
"""Stamp every page's links to assets/css and assets/js with a new version (?v=...), so browsers fetch the
changed files at once instead of a stored copy. Run after changing any .css or .js file:
    python3 scripts/set_version.py"""
import glob, os, re, time
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
v = time.strftime("%Y%m%d%H%M")
for page in glob.glob(os.path.join(ROOT, "*.html")):
    s = open(page, encoding="utf-8").read()
    t = re.sub(r'((?:href|src)="/?assets/(?:css|js)/[\w.-]+\.(?:css|js))(?:\?v=\w+)?"', r'\1?v=' + v + '"', s)
    if t != s: open(page, "w", encoding="utf-8").write(t)
print("version", v)
