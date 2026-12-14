# Adding results in bulk (federation record sheets, competition results tables)

## The quick way: ask Claude
Send Claude the results table or record sheet (PDF, spreadsheet, screenshot or web link) and say which competition
or federation it's from. Claude converts it to an import file in `TEMPLATE.csv` format, runs
`scripts/check_import.py` on it, and tells you about anything doubtful and anything already on the site.

## Bringing the file into the sheet
1. In the results Google Sheet, open the **Import** tab.
2. **File → Import → Upload** the CSV. Choose **Replace current sheet**. (Or paste the rows under the headings.)
3. **Kettlebell Records menu → Import rows from the Import tab.**
   - Results already in the sheet are skipped (the message and the **Import log** tab list them).
   - Results that fail the sense checks go in with `Hold - check: …` in **Site status**. Clear it or type `OK` once checked.
   - Each row is marked `Import: <Source>` in **Submitted via**.
4. The website shows them within 30 minutes. Lifters can then add any missing video, club or bodyweight themselves
   with **Add missing info** on each result.

## Values the columns expect
Leave anything unknown blank. Only **Source, Lift, First name, Surname, Gender** and a score are needed.

| Column | Use |
|---|---|
| Source | Where the rows came from, e.g. `IUKL World Championship 2026 results table` |
| Lift | One of: `Double Long Cycle`, `One Arm Long Cycle`, `Double Jerks`, `One Arm Jerks`, `One Arm Snatch`, `Double Snatch`, `One Arm Half Snatch`, `Double Half Snatch`, `Double Long Cycle Push Press`, `Double Strict Push Press`, `Biathlon (10' Double Jerks + 10' Snatch one hand change)`, `Single Bell Biathlon (One Arm Jerks + Snatch)`, `Pentathlon`, `Double Bell Pentathlon`, `MarathLon (Double Jerks 30' + Snatch 30')` |
| Gender | `Female` or `Male` |
| Duration (minutes) | e.g. `10` (blank for biathlon and pentathlon) |
| Weight of each kettlebell (kg) | e.g. `24` |
| Reps | reps, never points. Biathlon: `Jerk reps` and `Snatch reps`. Pentathlon: the five `KB weight for …` and `… - Reps` columns, or `Pentathlon Points with no breakdown` |
| Hand changes | `One Hand Change`, `Multi-switch` or `One arm only (left arm only or right arm only)` |
| Select one of the following: | bodyweight sign: `<` for a class like −68, `>` for +95. **Leave it blank for an actual bodyweight**: the import fills in `=` (typed into a sheet, a bare `=` turns into #ERROR!) |
| Bodyweight (Kg) | the number, e.g. `68` |
| Select one option: | `Give exact age` or `Select an age category (Open / Junior / Vet)` |
| Age group (if age not given above) | `Adult / Open`, `Veteran / Masters` or `Junior` |
| Minimum age for veteran category… / Maximum age for junior category… | e.g. `40` / `18` |
| Nationality | as on the form, e.g. `UK - England`, `Norway` |
| Competition or training / test set? | `International level competition`, `National level competition`, `Online competition` or `Test set` |
| Record ratified? / Ratified by who? | `Yes` and e.g. `IUKL` when the source is an official results table |
| URL for competition results table | the link to the official table, if there is one |
