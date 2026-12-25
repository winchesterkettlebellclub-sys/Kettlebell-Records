#!/usr/bin/env python3
"""
Check an import file (import/TEMPLATE.csv format) before it goes into the sheet.

    python3 scripts/check_import.py my-import.csv

Reports, without changing anything:
  - rows that can't be read (no lift, name or score)
  - rows that fail the sense checks (pace faster than anyone can lift: IKMF points typed as reps?)
  - rows already on the website (data/results.json), and rows repeated inside the file
  - what's missing from most rows (video, club, bodyweight…) so you know what lifters can fill in later
"""
import csv, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_data as B

def main(path):
    with open(path, encoding="utf-8-sig") as f:
        rows = list(csv.reader(f))
    head = rows[0]
    idx, pent = B.column_finder(head)
    site = json.load(open(os.path.join(B.OUT, "results.json"), encoding="utf-8"))["results"]
    have = {}
    for r in site:
        have.setdefault((B.name_key(r["name"]), r["lift"], r.get("dur"), r.get("kb"), r["score"]), []).append(r)
    bad, flagged, dup_site, dup_file, ok = [], [], [], [], []
    seen = {}
    missing = {"video": 0, "club": 0, "bw": 0, "age": 0, "comp": 0, "nat": 0}
    for n, row in enumerate(rows[1:], start=2):
        if not any(c.strip() for c in row): continue
        r = B.build_result(row, idx, pent, n)
        if not r: bad.append(n); continue
        label = f"line {n}: {r['name']}, {B.LIFT_NAMES.get(r['lift'], r['lift'])}{' ' + str(r['dur']) + chr(39) if r.get('dur') else ''}" \
                f"{' ' + str(r['kb']) + 'kg' if r.get('kb') else ''}: {r['score']}"
        k = (B.name_key(r["name"]), r["lift"], r.get("dur"), r.get("kb"), r["score"])
        twin = [x for x in have.get(k, []) if not x.get("year") or not r.get("year") or x.get("year") == r.get("year")]
        if twin: dup_site.append(label + f"  (already on the site: sheet row {twin[0]['row']})"); continue
        kf = k + (r.get("year"),)
        if kf in seen: dup_file.append(label + f"  (same as line {seen[kf]})"); continue
        seen[kf] = n
        if r.get("flags"): flagged.append(label + "  -> " + r["flags"][0][1])
        ok.append(r)
        for m in missing:
            if not r.get(m) and not (m == "video" and r.get("video")) and not (m == "age" and r.get("ag") != "Open"): missing[m] += 1
    print(f"{len(ok)} new results ready to import" + (f", {len(flagged)} of them will be held for checking" if flagged else ""))
    for title, items in (("Can't be read (missing lift, name or score)", [f"line {n}" for n in bad]),
                         ("Fail the sense checks (will be held)", flagged),
                         ("Already on the site (will be skipped)", dup_site),
                         ("Repeated in this file (will be skipped)", dup_file)):
        if items:
            print(f"\n{title}: {len(items)}")
            for i in items[:40]: print("  " + i)
            if len(items) > 40: print(f"  …and {len(items) - 40} more")
    if ok:
        print("\nMissing from the new results (lifters can add these later): " +
              ", ".join(f"{k} {v}/{len(ok)}" for k, v in missing.items() if v))

if __name__ == "__main__":
    if len(sys.argv) < 2: sys.exit(__doc__)
    main(sys.argv[1])
