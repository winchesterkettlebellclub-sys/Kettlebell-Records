# Kettlebell Sport Records (kettlebellrecords.org)

A static website on GitHub Pages. All the results stay in the existing Google Sheet; the site reads one tab
of it (**Form responses 1**) and does all the filtering itself, so the 90-odd per-lift tabs are no longer needed
by the website (they can stay in the sheet: nothing here touches them).

```
index.html        Home: featured lift, browse by lift, just added, hall of fame
records.html      Record finder (also England records, and the embed used by the EKA site)
athletes.html     Hall of Fame, and every lifter's profile (athletes.html?a=Name)
submit.html       Submit a result (five steps, live sense checks, certificate and photo upload)
england.html      Old address: forwards to the England records
about / privacy / contact / 404
assets/           styles, scripts, fonts, kettlebell artwork, certificates
data/results.json     built from the sheet (don't edit by hand)
data/athletes.json    built from the sheet (don't edit by hand)
data/ranked-athletes-local.csv   hall of fame entries kept in this repo (certificates in assets/certificates)
scripts/build_data.py turns the sheet into the two JSON files, with the sense checks and duplicate merging
scripts/check_import.py checks a bulk import file before it goes into the sheet
import/               TEMPLATE.csv and HOW-TO-IMPORT.md for results tables and record sheets
apps-script/Code.gs   the sheet side: website submissions, additional info, bulk import, nightly duplicate check
.github/workflows/update-data.yml   refreshes the data every 30 minutes
```

## Going live (once)

### 1. Put these files in the repository
Replace the old site's files with these (keep the `CNAME` file if the repo has one). In GitHub:
**Settings → Pages → Build and deployment → Source: Deploy from a branch → `main` / root.**

### 2. Publish the sheet's data tabs as CSV
In the Google Sheet: **File → Share → Publish to web**.
1. Under *Link*, choose **Form responses 1** and **Comma-separated values (.csv)**. Publish, copy the link.
2. Do the same for the **Ranked athletes** tab (the Apps Script setup creates it), and copy that link.
3. Under *Published content & settings* make sure **Automatically republish when changes are made** is ticked.

> **Never publish the “Private – contact details” tab.** It holds lifters' email addresses.

### 3. Tell GitHub where the data is
In the repository: **Settings → Secrets and variables → Actions → Variables → New repository variable**
- `RESULTS_CSV_URL` = the Form responses 1 CSV link
- `ATHLETES_CSV_URL` = the Ranked athletes CSV link

Then **Actions → Update results data → Run workflow** to check it works. From then on it runs every 30 minutes
and only commits when a result has changed.

### 4. Switch on the website's own submit form
Follow the steps at the top of `apps-script/Code.gs` (about 10 minutes), then paste the web app URL into
`assets/js/config.js` (`scriptUrl`). Until then, the submit page collects the answers and sends lifters on to the
existing Google Form, so nothing breaks in the meantime.

Optional: for results to appear within about 10 minutes instead of 30, create a fine-grained GitHub token for this
repository with *Contents: read and write*, add it in Apps Script under **Project Settings → Script properties** as
`GITHUB_TOKEN`, and set `githubRepo` in `SETTINGS`.

## Looking after it

| Job | Where |
|---|---|
| Add a results table or record sheet | Send it to Claude, then import the file Claude gives you: see `import/HOW-TO-IMPORT.md`. |
| A lifter fills in a missing video, club, bodyweight… | It waits on the **Additional info** tab. Set Status to `Approved`: the blank cells of that result's row are filled in (filled cells are never overwritten). |
| A result is wrong | Fix it in **Form responses 1**. The site updates within 30 minutes (its link stays the same). |
| A correction comes in | It arrives as a held row of its own, and the email lists what changed. Type `OK` in its **Site status** cell: the changes are copied into the original row, and the correction's row stays on Hold. Old values are kept on the **Corrections log** tab (don't edit that tab or publish it). |
| Hide a result | Type `Hold` in its **Site status** cell. |
| A result is marked “Check” but it's right | Type `OK` in its **Site status** cell. |
| A held submission is fine | Clear the **Site status** cell (or type `OK`). |
| Approve a certificate or photo | **Ranked athletes** tab: set Status to `Approved`. |
| Add a photo for a ranked athlete yourself | Put the photo in `assets/athletes/`, add a row to `data/ranked-athletes-local.csv` with Status `Approved`, the name, `assets/athletes/<file>.jpg` in the Photo column, and `Yes` under Photo consent. |

**Duplicates** are caught four ways: the submit form warns a lifter who enters a result that's already on the site;
the sheet refuses to add the same result twice (any new details go to Additional info); bulk imports skip results
already there; and every night the sheet marks any remaining spare copy `Hold - duplicate of row N` (and emails you).
The website also shows each result only once, filling gaps from both copies. A duplicate is the same lifter, lift,
time, kettlebell and score, in the same year (or with the year missing from one).

**Rules the website applies:**
- A score of 0 isn't shown.
- Test sets without a video are kept but not ranked: they don't count as records or appear on leaderboards unless a
  visitor ticks “Include test sets without video”. Adding a video (via Add missing info) makes them count.
- The sense checks flag a result when its pace is faster than anyone can lift: the usual cause is IKMF points
  typed into the reps box. The limits sit well above the best real paces, so genuine record holders aren't caught.
  Long marathons (Andreas Jakobsen's extreme sets) are fine.

## Competition calendar (Events tab)

The Calendar page and the Lift finder's "Next events" come from an **Events** tab in the results Google Sheet.

**Setting it up (once)**
1. Paste the new `apps-script/Code.gs` into Extensions › Apps Script, Save, choose **setup** and Run (it adds the Events tab, with drop-down lists for Level and Date status). Then Deploy › Manage deployments › pencil › Version: **New version** › Deploy, so the website's "Add an event" form works.
2. Fill the tab: open `import/EVENTS-SEED.csv`, select everything except the heading row, copy, and paste it into the Events tab under its headings (or File › Import › Upload › "Append to current sheet").
3. File › Share › Publish to web: choose the **Events** tab, **Comma-separated values (.csv)**, Publish, copy the link.
4. On GitHub: Settings › Secrets and variables › Actions › **Variables** tab › New repository variable: name `EVENTS_CSV_URL`, value the link. The next refresh (within 30 minutes, or Actions › Update results data › Run workflow) updates `data/events.json`.

**Looking after it**
- One row per event. **Everything on the Events tab is public**, so don't put private notes there.
- Site status: blank or OK = shown; anything starting "Hold" = hidden. Events sent in from the website arrive as "Hold - new event": check them, then clear the cell. The sender's email goes on the private tab.
- Date status "Provisional" shows the month only: put the 1st of the month as the start date until the dates are known.
- **Lift codes** tell the Lift finder which lifts an event offers, separated by spaces: `LC10 OALC10 J10 OAJ10 SN10 SN12 BI`, `OAJ30 OALC30 SN30 OAHS30 J30 LC30 DHS30`, `OAJ60 OALC60 SN60 OAHS60`, `OAHS10 DHS10 DSPP10 LCPP10` (IKMF Games), `LC5 J5 SN5`, `PEN DPEN`, or `ALL`. Leave it empty if the lifts aren't announced yet: the Lift finder then says so.
- Past events move to "Past events" by themselves.

## Showing the records on another site (e.g. the EKA website)

```html
<iframe id="kbr" src="https://www.kettlebellrecords.org/records.html?embed=1&nat=UK%20-%20England&lock=nat"
        title="England kettlebell sport records" style="width:100%;border:0;min-height:900px" loading="lazy"></iframe>
<script>
  window.addEventListener('message', function (e) {
    if (e.origin === 'https://www.kettlebellrecords.org' && e.data && e.data.kbrHeight)
      document.getElementById('kbr').style.height = e.data.kbrHeight + 'px';
  });
</script>
```
Any filter can be set in the address (`d=Snatch`, `g=F`, `kb=24`, `dur=10`, `ag=Vet`, `set=comp`…), and `lock=` hides
the filters you've fixed.

## After changing a .css or .js file
Run `python3 scripts/set_version.py` (or ask Claude to). It stamps the pages' links to the styles and scripts with a new
version, so visitors' browsers fetch the new files at once instead of a stored old copy. Upload the changed pages too.

## Preview on your own computer
```
python3 scripts/build_data.py --xlsx "Kettlebell Sport Results.xlsx"   # optional: rebuild the data from a download
python3 -m http.server 8000                                           # then open http://localhost:8000
```

## Kettlebell graphics
Every kettlebell on the site uses the outline traced from a Wolverson GS (competition) kettlebell, in
`assets/img/gs-kettlebell.svg` and `KB_PATH` in `assets/js/common.js`. Don't swap it for a fitness or hard-style bell.
Weight colours follow the competition colour code (8 pink, 12 blue, 16 yellow, 20 purple, 24 green, 28 orange, 32 red,
36 grey, 40 white, 44 silver, 48 gold). The 2kg steps (14, 18, 22...) take the colour of the next 4kg bell up, with black
stripes on the handle: 14 is yellow like the 16, 22 is green like the 24.
