# Federation rank tables

The source files for `data/ranks.json`, which the Rankings page reads.

| File | From |
|---|---|
| `iukl.xls` | IUKL sport ranks 2026–2030 (giri-iukl.com/docs/sport-ranks) |
| `wksf-*.pdf` | WKSF rankings (wksf.site/rankings), men and women, 10–12 and 30–60 minutes |
| `ikmf.xlsx` | IKMF ranks with rep equivalents for each bell (from IKMF's ranking spreadsheet) |
| `iko.pdf` | IKO Sport Ranking Table 2024 (kettlebellworld.org/ranking-tables) |

The `.txt` files are the PDFs' text (`pdftotext -layout file.pdf`).

To update a table: replace its file, make the `.txt` again if it's a PDF, then run
`python3 scripts/build_ranks.py` and commit `data/ranks.json`. Check the page afterwards: a federation that changes
its layout may need a small change to the script.
