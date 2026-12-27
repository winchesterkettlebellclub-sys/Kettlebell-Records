/**
 * Kettlebell Sport Records: the Google Sheet side of the website.
 *
 * WHAT IT DOES
 *  - Website submissions: adds each result as a new row of "Form responses 1", in the same columns the
 *    Google Form uses, so every existing tab and formula keeps working. A result we already have is not
 *    added twice: any new details it brings (video, club…) go to "Additional info" instead.
 *  - Sense checks: results that fail them (e.g. IKMF points typed as reps) and corrections get
 *    "Hold - ..." in the "Site status" column and stay off the website until you clear the cell or type OK.
 *  - Corrections: a correction arrives as a held row of its own. Type OK in its Site status and the changed
 *    details are copied into the ORIGINAL result's row; the correction's row then stays on Hold. What changed,
 *    with the old values, is kept on the "Corrections log" tab.
 *  - Additional info: lifters can fill gaps in a result (video, club, bodyweight…) from the website. Their
 *    suggestions wait on the "Additional info" tab. Set Status to "Approved" and the blank cells of that
 *    result's row are filled in for you.
 *  - Bulk import: paste or import results tables into the "Import" tab, then
 *    Kettlebell Records menu > Import rows from the Import tab. Duplicates are skipped, a log is kept.
 *  - Duplicates: every night (and from the menu) the results tab is checked for the same result entered
 *    twice. The spare copy is marked "Hold - duplicate of row N"; the row with more details is kept.
 *  - Certificates and photos go to a private Drive folder and the "Ranked athletes" tab as "Pending".
 *    Set Status to "Approved" and the files are shared so the website can show them.
 *  - Competition calendar: the "Events" tab holds the calendar shown on the website (publish it as CSV too).
 *    Events sent in from the website arrive with "Hold - new event" in Site status: check them, then clear
 *    the cell or type OK and they appear. Everything on the Events tab is public: the sender's email goes to
 *    the private tab instead.
 *  - Lifters' email addresses go on the "Private - contact details" tab. NEVER publish that tab.
 *
 * HOW TO SET IT UP (about 10 minutes, once)
 *  1. Open the results Google Sheet. Extensions > Apps Script. Delete what's there, paste this file, Save.
 *  2. Fill in SETTINGS below (at least notifyEmail). Save.
 *  3. Choose "setup" in the toolbar and click Run. Approve the permissions Google asks for.
 *  4. Deploy > New deployment > Select type: Web app. Execute as: Me. Who has access: Anyone. Deploy.
 *  5. Copy the Web app URL (ends in /exec). On GitHub, edit assets/js/config.js and paste it between the
 *     quotes of scriptUrl: ''. Commit. The website's own forms are now switched on.
 *  6. File > Share > Publish to web: publish the "Ranked athletes" tab as CSV too (see the README).
 *  7. Send a test result from the website, check it arrives, then delete the test row.
 *
 * If you change this script later: paste, Save, then Deploy > Manage deployments > pencil >
 * Version: New version > Deploy, so the same URL keeps working.
 */

var SETTINGS = {
  resultsTab: 'Form responses 1',
  athletesTab: 'Ranked athletes',
  infoTab: 'Additional info',
  importTab: 'Import',
  importLogTab: 'Import log',
  privateTab: 'Private - contact details',
  correctionsTab: 'Corrections log',
  eventsTab: 'Events',
  uploadsFolder: 'Kettlebell Sport Records uploads',
  notifyEmail: 'winchesterkettlebellclub@gmail.com',           // gets a short note of every submission and of nightly duplicates ('' for none)
  holdFlagged: true,         // true: results that fail the sense checks wait for you
  githubRepo: 'winchesterkettlebellclub-sys/Kettlebell-Records',            // optional, e.g. 'yourname/kettlebellrecords': refreshes the site within minutes.
                             // Also add a Script property GITHUB_TOKEN (Project Settings > Script properties).
};

var ATHLETE_HEADERS = ['Status', 'Received', 'Name', 'Gender', 'Nationality', 'Club', 'Rank', 'Federation', 'Lift', 'Year',
  'Certificate', 'Photo', 'Photo consent', 'Note', 'Result row'];
var INFO_HEADERS = ['Status', 'Received', 'Sheet row', 'Result ID', 'Lifter', 'Result', 'Video', 'Club', 'Coach',
  'Bodyweight', 'Age', 'Nationality', 'Competition', 'Results table', 'Federation', 'Note', 'Sent by'];
var INFO_FIELDS = { video: 'Video', club: 'Club', coach: 'Coach', bw: 'Bodyweight', age: 'Age', nat: 'Nationality',
  comp: 'Competition', table: 'Results table', fed: 'Federation' };
// Which results column each kind of extra info fills
var INFO_TARGET = { Video: 'Video URL, e.g. YouTube link / Facebook page', Club: 'Club', Coach: 'Coach', Nationality: 'Nationality',
  Competition: 'Name and location of competition, e.g. WKSF World Championship - Hungary', 'Results table': 'URL for competition results table',
  Federation: 'Federation rules applied (if known)' };
// Reps a minute nobody can sustain (short sets / 30 minutes and longer). Mirrors the website's checks.
var CEILING = { 'double long cycle': [19, 14], 'one arm long cycle': [21, 19], 'double jerks': [27, 21], 'one arm jerks': [35, 33],
  'one arm snatch': [33, 31], 'double snatch': [22, 19], 'one arm half snatch': [31, 27], 'double half snatch': [17, 16],
  'double long cycle push press': [15, 13], 'double strict push press': [17, 14] };
var IMPORT_EXTRA = ['Source'];
var CORRECTION_HEADERS = ['Status', 'Received', 'Lifter', 'Correction row', 'Original row', 'Result ID', 'Changes (old → new)', 'Applied on', 'For the script: don\'t edit'];
// A correction can never change these columns
var CORRECTION_NEVER = /^(timestamp|result number|duplicate check|site status|submitted via|record ratified.*|ratified by.*)$/;
var EVENT_HEADERS = ['Site status', 'Event name', 'Start date', 'End date', 'Date status', 'Level', 'Federation', 'Venue', 'Town or city',
  'Country', 'Lifts', 'Lift codes', 'Entry fees', 'Entry closes', 'Event link', 'Entry link', 'Organiser', 'Received', 'Submitted via'];
var EVENT_LEVELS = ['International championship', 'International competition', 'National championship', 'Domestic competition', 'Online competition'];
var EVENT_DATE_STATUS = ['Confirmed', 'Provisional', 'Postponed', 'Cancelled'];

/* ------------------------------------------------------------------ setup and menu */

function setup() {
  var ss = SpreadsheetApp.getActive();
  var res = ss.getSheetByName(SETTINGS.resultsTab);
  if (!res) throw new Error('No tab called "' + SETTINGS.resultsTab + '"');
  ensureColumn_(res, 'Site status');
  ensureColumn_(res, 'Submitted via');
  tab_(SETTINGS.athletesTab, ATHLETE_HEADERS, ['Pending', 'Approved', 'Rejected']);
  tab_(SETTINGS.infoTab, INFO_HEADERS, ['Pending', 'Approved', 'Rejected', 'Applied']);
  var heads = res.getRange(1, 1, 1, res.getLastColumn()).getValues()[0]
    .filter(function (h) { return !/^(timestamp|result number|duplicate check|site status|submitted via)$/i.test(String(h).trim()) && String(h).trim(); });
  tab_(SETTINGS.importTab, IMPORT_EXTRA.concat(heads));
  tab_(SETTINGS.importLogTab, ['When', 'Source', 'Added', 'Held for checking', 'Skipped as duplicates', 'Details']);
  setupEvents_();
  var p = tab_(SETTINGS.privateTab, ['Received', 'Name', 'Email', 'About', 'Sheet row']);
  p.setTabColor('#d7262e');
  folder_();
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (['onEditApprove', 'nightlyDuplicateCheck'].indexOf(t.getHandlerFunction()) > -1) ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('onEditApprove').forSpreadsheet(ss).onEdit().create();
  ScriptApp.newTrigger('nightlyDuplicateCheck').timeBased().everyDays(1).atHour(3).create();
  return 'Ready. Now deploy as a web app (Deploy > New deployment).';
}

/** Creates the Events tab (and the private contact tab) if they're missing. Safe to run again. */
function setupEvents_() {
  var ev = tab_(SETTINGS.eventsTab, EVENT_HEADERS);
  var eh = headers_(ev);
  [['level', EVENT_LEVELS], ['date status', EVENT_DATE_STATUS]].forEach(function (x) {
    var c = eh.indexOf(x[0]) + 1;
    if (c && ev.getMaxRows() > 1) ev.getRange(2, c, ev.getMaxRows() - 1, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(x[1], true).setAllowInvalid(true).build());
  });
  ev.getRange('C:D').setNumberFormat('yyyy-mm-dd'); ev.getRange('N:N').setNumberFormat('yyyy-mm-dd');
  tab_(SETTINGS.privateTab, ['Received', 'Name', 'Email', 'About', 'Sheet row']).setTabColor('#d7262e');
  return ev;
}

/** Menu: Kettlebell Records > Set up the Events tab */
function setupEventsFromMenu() {
  var ui = SpreadsheetApp.getUi();
  try {
    var ev = setupEvents_();
    SpreadsheetApp.getActive().setActiveSheet(ev);
    ui.alert('The Events tab is ready.\n\nPaste the rows of EVENTS-SEED.csv under the headings (or use File > Import > Upload > "Insert new sheet(s)" and copy them across), then publish this tab as CSV.');
  } catch (err) {
    ui.alert('Couldn\'t set up the Events tab: ' + err.message);
  }
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Kettlebell Records')
    .addItem('Import rows from the Import tab', 'importFromTab')
    .addItem('Check for duplicate results now', 'checkDuplicatesNow')
    .addItem('Apply all approved additional info', 'applyApprovedInfo')
    .addSeparator()
    .addItem('Set up the Events tab', 'setupEventsFromMenu')
    .addToUi();
}

/* ------------------------------------------------------------------ website */

function doGet() { return json_({ ok: true, service: 'Kettlebell Sport Records submissions' }); }

function doPost(e) {
  var data;
  try { data = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'Could not read the form.' }); }
  if (data.website) return json_({ ok: true, status: 'live' });   // a bot filled the hidden field
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    return json_(data.type === 'info' ? addInfo_(data) : data.type === 'event' ? addEvent_(data) : addResult_(data));
  } catch (err) {
    return json_({ ok: false, error: 'The sheet couldn’t be updated. Please try again later.' });
  } finally {
    lock.releaseLock();
  }
}

function addResult_(data) {
  var row = data.row || {};
  if (!row['Lift'] || !row['Surname'] || !row['First name']) return { ok: false, error: 'Lift and name are needed.' };
  var ss = SpreadsheetApp.getActive();
  var sh = ss.getSheetByName(SETTINGS.resultsTab);
  var name = row['First name'] + ' ' + row['Surname'];

  // Already have it? Don't add it twice; keep any new details it brings.
  var existing = findResult_(sh, row);
  if (existing && !data.fix) {
    var extra = {};
    var have = existing.values;
    [['video', 'Video URL, e.g. YouTube link / Facebook page'], ['club', 'Club'], ['coach', 'Coach'], ['nat', 'Nationality'],
     ['comp', 'Name and location of competition, e.g. WKSF World Championship - Hungary'], ['table', 'URL for competition results table'],
     ['fed', 'Federation rules applied (if known)']].forEach(function (p) {
      var v = row[p[1]];
      if (v && !have[norm_(p[1])]) extra[p[0]] = v;
    });
    if (row['Bodyweight (Kg)'] && !have[norm_('Bodyweight (Kg)')]) extra.bw = (row['Select one of the following:'] || '') + row['Bodyweight (Kg)'];
    if (row['Age (at the time of this result)'] && !have[norm_('Age (at the time of this result)')]) extra.age = row['Age (at the time of this result)'];
    if (Object.keys(extra).length) addInfo_({ row: existing.row, name: name, lift: row['Lift'], score: row['Reps'] || '', fields: extra, note: 'From a repeat submission', who: 'Website form', email: data.email });
    return { ok: true, status: 'duplicate', row: existing.row, added_info: Object.keys(extra).length > 0 };
  }

  var problems = (data.checks || []).slice().concat(senseCheck_(row));
  var status = '';
  if (data.fix) status = 'Hold - correction to result ' + String(data.fix).slice(0, 12);
  else if (problems.length && SETTINGS.holdFlagged) status = 'Hold - check: ' + problems[0].slice(0, 120);
  var rowNum = appendResult_(sh, row, status, 'Website');

  var fix = data.fix ? recordCorrection_(sh, data, row, rowNum, name) : null;
  if (fix) status = fix.status;

  if (data.email) ss.getSheetByName(SETTINGS.privateTab).appendRow([new Date(), name, String(data.email).slice(0, 200), row['Lift'], rowNum].map(plain_));

  var cert = saveFile_(data.cert, name + ' - certificate'), photo = saveFile_(data.photo, name + ' - photo');
  if (row['Rank achieved'] || cert || photo) {
    ss.getSheetByName(SETTINGS.athletesTab).appendRow(['Pending', new Date(), name, String(row['Gender'] || '').charAt(0),
      row['Nationality'] || '', row['Club'] || '', row['Rank achieved'] || '', row['Federation rules applied (if known)'] || '',
      row['Lift'] + (row['Duration (minutes)'] ? ' ' + row['Duration (minutes)'] + "'" : ''), row['Year (for this result)'] || '',
      cert ? cert.getUrl() : '', photo ? photo.getUrl() : '', photo ? 'Yes' : '', '', rowNum].map(plain_));
  }
  notify_((status ? '[Check] ' : '') + (fix ? 'Correction: ' : 'New result: ') + name + ', ' + row['Lift'],
    name + '\n' + row['Lift'] + (row['Duration (minutes)'] ? ', ' + row['Duration (minutes)'] + ' min' : '') + ', ' + (row['Weight of each kettlebell (kg)'] || '') + 'kg\n' +
    'Reps: ' + (row['Reps'] || [row['Jerk reps'], row['Snatch reps']].filter(String).join(' + ')) + '\n' +
    (fix ? '\n' + fix.message + '\n' : status ? '\n' + status + '\nClear the Site status cell (row ' + rowNum + ') or type OK to publish it.\n' : '') +
    (cert || photo ? '\nA certificate or photo is waiting on the "' + SETTINGS.athletesTab + '" tab.\n' : ''));
  if (!status) refreshSite_();
  return { ok: true, status: status ? 'held' : 'live', row: rowNum };
}

/** A lifter (or coach…) fills gaps in a result from the website. Waits on the Additional info tab. */
/** An event sent in from the website's calendar page: added to the Events tab, held until you check it. */
function addEvent_(data) {
  var e = data.event || {};
  var name = String(e.name || '').trim(), start = String(e.start || '').trim();
  if (!name || !/^\d{4}-\d{2}-\d{2}$/.test(start)) return { ok: false, error: 'An event name and start date are needed.' };
  var ss = SpreadsheetApp.getActive();
  var sh = ss.getSheetByName(SETTINGS.eventsTab) || tab_(SETTINGS.eventsTab, EVENT_HEADERS);
  var heads = headers_(sh);
  var clean = function (v) { return String(v == null ? '' : v).replace(/^[=+\-@]/, "'$&").slice(0, 500); };   // never a formula
  var vals = { 'site status': 'Hold - new event', 'event name': name, 'start date': start, 'end date': e.end, 'date status': e.dateStatus || 'Confirmed',
    'level': e.level, 'federation': e.fed, 'venue': e.venue, 'town or city': e.town, 'country': e.country, 'lifts': e.lifts,
    'lift codes': e.codes, 'entry fees': e.fees, 'entry closes': e.closes, 'event link': e.link, 'entry link': e.entry,
    'organiser': e.org, 'received': new Date(), 'submitted via': 'Website' };
  var row = heads.map(function (h) { var v = vals[h]; return v instanceof Date ? v : clean(v); });
  sh.appendRow(row);
  var r = sh.getLastRow();
  var c = data.contact || {};
  if (c.email) ss.getSheetByName(SETTINGS.privateTab).appendRow([new Date(), clean(c.name), clean(c.email), 'Event: ' + clean(name), SETTINGS.eventsTab + ' row ' + r]);
  notify_('New event for the calendar: ' + name, name + ' (' + start + ')\nIt is on hold on the Events tab, row ' + r + '. Clear "Site status" or type OK to show it.');
  return { ok: true, status: 'held' };
}

function addInfo_(data) {
  var f = data.fields || {};
  var ss = SpreadsheetApp.getActive();
  var sh = ss.getSheetByName(SETTINGS.infoTab);
  var vals = INFO_HEADERS.map(function (h) {
    if (h === 'Status') return 'Pending';
    if (h === 'Received') return new Date();
    if (h === 'Sheet row') return Number(data.row) || '';
    if (h === 'Result ID') return String(data.id || '').slice(0, 12);
    if (h === 'Lifter') return String(data.name || '').slice(0, 100);
    if (h === 'Result') return (String(data.lift || '') + (data.score ? ': ' + data.score : '')).slice(0, 120);
    if (h === 'Note') return String(data.note || '').slice(0, 1000);
    if (h === 'Sent by') return String(data.who || '').slice(0, 60);
    for (var k in INFO_FIELDS) if (INFO_FIELDS[k] === h) return String(f[k] || '').slice(0, 500);
    return '';
  });
  sh.appendRow(vals.map(plain_));   // never a formula
  if (data.email) ss.getSheetByName(SETTINGS.privateTab).appendRow([new Date(), String(data.name || '').slice(0, 100), String(data.email).slice(0, 200), 'Additional info: ' + String(data.lift || '').slice(0, 120), Number(data.row) || ''].map(plain_));
  if (data.note !== 'From a repeat submission')
    notify_('Additional info for ' + (data.name || 'a result'), (data.lift || '') + '\n' + Object.keys(f).map(function (k) { return INFO_FIELDS[k] + ': ' + f[k]; }).join('\n') +
      (data.note ? '\nNote: ' + data.note : '') + '\n\nApprove it on the "' + SETTINGS.infoTab + '" tab (Status > Approved).');
  return { ok: true, status: 'pending' };
}

/* ------------------------------------------------------------------ approving */

/** Runs on every edit: approving a certificate, photo, additional info or correction puts it into effect. */
function onEditApprove(e) {
  var sh = e.range.getSheet();
  if (sh.getName() === SETTINGS.resultsTab) { correctionApproved_(e, sh); return; }
  if (e.range.getColumn() !== 1 || e.range.getRow() < 2) return;
  var approved = String(e.value || '').toLowerCase() === 'approved';
  if (sh.getName() === SETTINGS.athletesTab) {
    var vals = sh.getRange(e.range.getRow(), 1, 1, ATHLETE_HEADERS.length).getValues()[0];
    [vals[10], vals[11]].forEach(function (url) {
      var m = String(url || '').match(/[-\w]{25,}/);
      if (!m) return;
      try { DriveApp.getFileById(m[0]).setSharing(approved ? DriveApp.Access.ANYONE_WITH_LINK : DriveApp.Access.PRIVATE, DriveApp.Permission.VIEW); }
      catch (err) { /* a link added by hand to someone else's file: leave it */ }
    });
    if (approved) refreshSite_();
  }
  if (sh.getName() === SETTINGS.infoTab && approved) { applyInfoRow_(sh, e.range.getRow()); refreshSite_(); }
}

/** Menu: apply every additional-info row set to Approved (e.g. after approving several by pasting). */
function applyApprovedInfo() {
  var sh = SpreadsheetApp.getActive().getSheetByName(SETTINGS.infoTab);
  var n = 0, last = sh.getLastRow();
  for (var r = 2; r <= last; r++) if (String(sh.getRange(r, 1).getValue()).toLowerCase() === 'approved') { applyInfoRow_(sh, r); n++; }
  SpreadsheetApp.getUi().alert(n + ' approved row' + (n === 1 ? '' : 's') + ' applied. See the Status column for each.');
  if (n) refreshSite_();
}

/** Fill the blank cells of the result's row with the approved info. Filled cells are never overwritten. */
function applyInfoRow_(infoSheet, r) {
  var info = rowObject_(infoSheet, r, INFO_HEADERS);
  var res = SpreadsheetApp.getActive().getSheetByName(SETTINGS.resultsTab);
  var target = Number(info['Sheet row']);
  var heads = headers_(res);
  var col = function (h) { var i = heads.indexOf(norm_(h)); return i < 0 ? 0 : i + 1; };
  var ok = target >= 2 && target <= res.getLastRow();
  if (ok) {
    var first = res.getRange(target, col('First name')).getValue(), last = res.getRange(target, col('Surname')).getValue();
    ok = nameKey_(first + ' ' + last) === nameKey_(info['Lifter']);
  }
  if (!ok) { infoSheet.getRange(r, 1).setValue('Couldn’t find the result: add by hand'); return; }
  var done = [], skipped = [];
  function fill(header, value) {
    var c = col(header); if (!c || value === '' || value == null) return;
    var cell = res.getRange(target, c), cur = cell.getValue();
    if (cur === '' || cur == null) { cell.setValue(plain_(value)); done.push(header.split(',')[0]); }
    else if (header.indexOf('Video URL') === 0 && String(cur).indexOf(value) < 0) { cell.setValue(plain_(cur + ' ' + value)); done.push('Video (added)'); }
    else skipped.push(header.split(',')[0]);
  }
  Object.keys(INFO_TARGET).forEach(function (k) { fill(INFO_TARGET[k], info[k]); });
  if (info['Bodyweight']) {
    var bw = String(info['Bodyweight']).toLowerCase(), num = parseFloat(bw.replace(/[^\d.]/g, ''));
    var op = /under|<|^-|−/.test(bw) ? '<' : /over|>|^\+/.test(bw) ? '>' : '=';
    if (num) { fill('Bodyweight (Kg)', num); if (done.indexOf('Bodyweight (Kg)') > -1) fill('Select one of the following:', op); }
  }
  if (info['Age'] && Number(info['Age'])) {
    fill('Age (at the time of this result)', Number(info['Age']));
    if (done.indexOf('Age (at the time of this result)') > -1) res.getRange(target, col('Select one option:')).setValue('Give exact age');
  }
  infoSheet.getRange(r, 1).setValue('Applied');
  if (skipped.length) infoSheet.getRange(r, INFO_HEADERS.indexOf('Note') + 1).setValue(plain_((info['Note'] ? info['Note'] + ' | ' : '') + 'Already filled, not changed: ' + skipped.join(', ')));
}

/* ------------------------------------------------------------------ corrections */

/** A correction has arrived as row rowNum: find the original, note what the lifter changed, and log it.
 *  data.was = the form as it was filled in from the website before the lifter changed anything. */
function recordCorrection_(sh, data, row, rowNum, name) {
  var heads = headers_(sh), was = data.was, statusCol = ensureColumn_(sh, 'Site status');
  var origRow = was && typeof was === 'object' ? findOriginal_(sh, was, Number(data.fixRow), rowNum) : 0;
  if (!origRow) {
    return { status: 'Hold - correction to result ' + String(data.fix).slice(0, 12),
      message: 'This is a correction, but the original result couldn’t be matched. Edit the original row by hand and leave the correction (row ' + rowNum + ') on Hold.' };
  }
  var changed = {}, now = byHeading_(row), before = byHeading_(was);
  heads.forEach(function (h) {
    if (!h || CORRECTION_NEVER.test(h) || !(h in now || h in before)) return;
    if (!sameValue_(now[h], before[h])) changed[h] = now[h] == null ? '' : now[h];
  });
  var orig = resultRow_(sh, origRow), text = changesText_(heads, orig, changed);
  var log = tab_(SETTINGS.correctionsTab, CORRECTION_HEADERS);
  log.appendRow(['Waiting', new Date(), plain_(name), rowNum, origRow, plain_(String(data.fix).slice(0, 12)), plain_(text || 'No changes'), '',
    JSON.stringify({ correction: rowKey_(resultRow_(sh, rowNum)), original: rowKey_(orig), changed: changed })]);
  var status = 'Hold - correction to row ' + origRow;
  sh.getRange(rowNum, statusCol).setValue(status);
  return { status: status, message: 'Correction to row ' + origRow + ':\n' + (text || 'No changes') +
    '\n\nTo accept it, type OK in Site status on row ' + rowNum + '. Row ' + origRow + ' is then updated for you.\nTo turn it down, leave row ' + rowNum + ' on Hold.' };
}

/** Someone edited the results tab. If a correction's Site status is now OK (or its Hold was cleared), apply it. */
function correctionApproved_(e, sh) {
  var c1 = e.range.getColumn(), c2 = e.range.getLastColumn(), statusCol = headers_(sh).indexOf('site status') + 1;
  if (!statusCol || statusCol < c1 || statusCol > c2) return;
  var r1 = Math.max(e.range.getRow(), 2), r2 = Math.min(e.range.getLastRow(), sh.getLastRow());
  if (r2 < r1) return;
  var single = c1 === c2 && e.range.getRow() === e.range.getLastRow();
  var wasFix = single && /^hold - correction/i.test(String(e.oldValue || ''));
  var values = sh.getRange(r1, statusCol, r2 - r1 + 1, 1).getValues();
  var rows = [];
  values.forEach(function (v, i) { v = String(v[0]).trim(); if (/^ok\b/i.test(v) || (wasFix && v === '')) rows.push(r1 + i); });
  if (!rows.length) return;
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  var applied = 0;
  try {
    rows.forEach(function (r) {
      var result = applyCorrection_(sh, r, statusCol);
      if (result === 'applied') applied++;
      else if (result === 'none' && wasFix) sh.getRange(r, statusCol).setValue(NOT_FOUND);
    });
  } finally { lock.releaseLock(); }
  if (applied) {
    SpreadsheetApp.getActive().toast(applied === 1 ? 'The original result has been updated.' : applied + ' original results have been updated.', 'Correction applied');
    refreshSite_();
  }
}
var NOT_FOUND = 'Hold - original not found: edit the original row by hand and leave this one on Hold';

/** Copy a correction's changes into the original row. Returns 'applied', 'failed', or 'none' if row r isn't a waiting correction. */
function applyCorrection_(sh, r, statusCol) {
  var log = SpreadsheetApp.getActive().getSheetByName(SETTINGS.correctionsTab);
  if (!log || log.getLastRow() < 2) return 'none';
  var corr = resultRow_(sh, r), key = rowKey_(corr), entry = null, logRow = 0;
  log.getRange(2, 1, log.getLastRow() - 1, CORRECTION_HEADERS.length).getValues().forEach(function (v, i) {
    if (v[0] !== 'Waiting') return;
    var d; try { d = JSON.parse(v[8]); } catch (err) { return; }
    if (d.correction === key) { entry = d; entry.hint = Number(v[4]); logRow = i + 2; }
  });
  if (!entry) return 'none';

  // The original may have moved if rows were deleted or sorted since: find it by its timestamp, name and lift
  var origRow = 0, last = sh.getLastRow();
  if (entry.hint >= 2 && entry.hint <= last && rowKey_(resultRow_(sh, entry.hint)) === entry.original) origRow = entry.hint;
  else {
    var hits = allRows_(sh).filter(function (x) { return rowKey_(x.values) === entry.original; });
    if (hits.length === 1) origRow = hits[0].row;
  }
  if (!origRow || origRow === r) {
    sh.getRange(r, statusCol).setValue(NOT_FOUND);
    log.getRange(logRow, 1).setValue('Original not found');
    return 'failed';
  }

  var heads = headers_(sh), orig = resultRow_(sh, origRow), changed = {};
  Object.keys(entry.changed).forEach(function (h) {
    if (heads.indexOf(h) < 0 || CORRECTION_NEVER.test(h)) return;
    // use the correction's cell, in case you tidied it before approving (unless Sheets turned the text into a date)
    changed[h] = corr[h] instanceof Date ? entry.changed[h] : corr[h];
  });
  var text = changesText_(heads, orig, changed);
  log.getRange(logRow, 5).setValue(origRow);
  log.getRange(logRow, 7).setValue(plain_(text || 'No changes'));   // the old values are safe before anything is overwritten

  // Spare copies of the old version would put the wrong details back on the site
  var oldKey = dupKey_(orig), oldYear = String(orig['year (for this result)'] || '');
  var copies = allRows_(sh).filter(function (x) {
    if (x.row === origRow || x.row === r || !x.values['surname'] || /^(hold|ok)/i.test(String(x.values['site status'] || ''))) return false;
    var y = String(x.values['year (for this result)'] || '');
    return dupKey_(x.values) === oldKey && (!y || !oldYear || y === oldYear);
  });

  Object.keys(changed).forEach(function (h) { sh.getRange(origRow, heads.indexOf(h) + 1).setValue(plain_(changed[h])); });
  sh.getRange(origRow, statusCol).setValue('OK');
  copies.forEach(function (x) { sh.getRange(x.row, statusCol).setValue('Hold - old copy of row ' + origRow); });
  sh.getRange(r, statusCol).setValue('Hold - applied to row ' + origRow);
  log.getRange(logRow, 1).setValue('Applied');
  log.getRange(logRow, 8).setValue(new Date());
  return 'applied';
}

/** The row of the result being corrected: the same lifter, lift and score as the website showed. 0 if unsure. */
function findOriginal_(sh, was, hint, skipRow) {
  var w = byHeading_(was);
  function fits(v) {
    if (nameKey_(v['first name'] + ' ' + v['surname']) !== nameKey_(w['first name'] + ' ' + w['surname'])) return false;
    if (liftKey_(v['lift']) !== liftKey_(w['lift'])) return false;
    return ['reps', 'jerk reps', 'snatch reps'].every(function (k) { return w[k] == null || w[k] === '' || sameValue_(v[k], w[k]); });
  }
  if (hint >= 2 && hint <= sh.getLastRow() && hint !== skipRow && fits(resultRow_(sh, hint))) return hint;
  var hits = allRows_(sh).filter(function (x) {
    return x.row !== skipRow && !/^hold/i.test(String(x.values['site status'] || '')) && fits(x.values) &&
      ['year (for this result)', 'duration (minutes)', 'weight of each kettlebell (kg)'].every(function (k) { return w[k] == null || w[k] === '' || sameValue_(x.values[k], w[k]); });
  });
  return hits.length === 1 ? hits[0].row : 0;
}

function liftKey_(v) { return String(v || '').toLowerCase().replace(/\s+/g, ' ').split(' (')[0].trim().replace(/s$/, ''); }
function byHeading_(o) { var out = {}; Object.keys(o || {}).forEach(function (k) { out[norm_(k)] = o[k]; }); return out; }
function resultRow_(sh, r) {
  var heads = headers_(sh), v = sh.getRange(r, 1, 1, heads.length).getValues()[0], o = {};
  heads.forEach(function (h, i) { if (h && !(h in o)) o[h] = v[i]; });
  return o;
}
function allRows_(sh) {
  var data = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getValues(), heads = data[0].map(norm_);
  return data.slice(1).map(function (v, i) {
    var o = {}; heads.forEach(function (h, j) { if (h && !(h in o)) o[h] = v[j]; });
    return { row: i + 2, values: o };
  });
}
/** Recognises a row even if it moves: when it was sent in, who by and which lift. */
function rowKey_(o) {
  var t = o['timestamp'];
  return [t instanceof Date ? t.getTime() : String(t || ''), nameKey_(o['first name'] + ' ' + o['surname']), liftKey_(o['lift'])].join('|');
}
function sameValue_(a, b) {
  a = a == null ? '' : String(a).trim(); b = b == null ? '' : String(b).trim();
  return a === b || (a !== '' && b !== '' && !isNaN(a) && !isNaN(b) && Number(a) === Number(b));
}
function changesText_(heads, orig, changed) {
  var show = function (v) { return v === '' || v == null ? '(blank)' : v instanceof Date ? Utilities.formatDate(v, 'Europe/London', 'yyyy-MM-dd') : String(v).slice(0, 300); };
  return heads.filter(function (h) { return h in changed && !sameValue_(orig[h], changed[h]); }).map(function (h) {
    return h.charAt(0).toUpperCase() + h.slice(1) + ': ' + show(orig[h]) + ' → ' + show(changed[h]);
  }).join('\n');
}
/** Text that Sheets would read as a formula is stored as plain text. */
function plain_(v) { return typeof v === 'string' && /^[=+\-@]/.test(v) ? "'" + v : v; }

/* ------------------------------------------------------------------ bulk import */

/** Menu: move the rows on the Import tab into the results, skipping duplicates. */
function importFromTab() {
  var ss = SpreadsheetApp.getActive();
  var imp = ss.getSheetByName(SETTINGS.importTab), res = ss.getSheetByName(SETTINGS.resultsTab);
  var ui = SpreadsheetApp.getUi();
  if (!imp || imp.getLastRow() < 2) { ui.alert('The Import tab is empty. Paste the results under its headings first.'); return; }
  var data = imp.getRange(1, 1, imp.getLastRow(), imp.getLastColumn()).getValues();
  var heads = data[0];
  var index = resultIndex_(res);
  var added = 0, held = 0, dups = [], source = '';
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    for (var i = 1; i < data.length; i++) {
      var row = {};
      heads.forEach(function (h, j) { if (String(h).trim() && data[i][j] !== '') row[String(h).trim()] = data[i][j]; });
      if (!row['Lift'] || !row['Surname']) continue;
      source = row['Source'] || source;
      var k = dupKey_(row), yr = String(row['Year (for this result)'] || '');
      var twin = (index[k] || []).filter(function (x) { return !x.year || !yr || x.year === yr; })[0];
      if (twin) { dups.push((row['First name'] || '') + ' ' + row['Surname'] + ' (already row ' + twin.row + ')'); continue; }
      var problems = senseCheck_(row);
      var status = problems.length && SETTINGS.holdFlagged ? 'Hold - check: ' + problems[0] : '';
      var n = appendResult_(res, row, status, 'Import' + (row['Source'] ? ': ' + String(row['Source']).slice(0, 80) : ''));
      (index[k] = index[k] || []).push({ row: n, year: yr });
      added++; if (status) held++;
    }
  } finally { lock.releaseLock(); }
  ss.getSheetByName(SETTINGS.importLogTab).appendRow([new Date(), source, added, held, dups.length, dups.join('; ').slice(0, 45000)]);
  imp.getRange(2, 1, imp.getLastRow() - 1, imp.getLastColumn()).clearContent();
  ui.alert('Imported ' + added + ' result' + (added === 1 ? '' : 's') + (held ? ' (' + held + ' held for checking: see Site status)' : '') + '.' +
    (dups.length ? '\n\nSkipped ' + dups.length + ' already on the sheet:\n' + dups.slice(0, 15).join('\n') + (dups.length > 15 ? '\n…the full list is on the Import log tab.' : '') : ''));
  if (added) refreshSite_();
}

/* ------------------------------------------------------------------ duplicates */

function nightlyDuplicateCheck() {
  var found = markDuplicates_();
  if (found.length) notify_(found.length + ' duplicate result' + (found.length === 1 ? '' : 's') + ' found', found.join('\n') +
    '\n\nThe spare copies are marked "Hold - duplicate of row N" in the Site status column. If one isn’t really a duplicate, clear its cell and type OK.');
}
function checkDuplicatesNow() {
  var found = markDuplicates_();
  SpreadsheetApp.getUi().alert(found.length ? found.length + ' duplicate' + (found.length === 1 ? '' : 's') + ' marked “Hold - duplicate of row N” in Site status:\n\n' + found.slice(0, 25).join('\n') : 'No duplicates found.');
}

/** Same lifter, lift, time, kettlebell and score, and the same year (or a year missing). The row with more
 *  details is kept; the other is marked Hold. Rows marked OK in Site status are never touched. */
function markDuplicates_() {
  var sh = SpreadsheetApp.getActive().getSheetByName(SETTINGS.resultsTab);
  var statusCol = ensureColumn_(sh, 'Site status');
  var data = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getValues();
  var heads = data[0].map(norm_);
  var groups = {};
  for (var i = 1; i < data.length; i++) {
    var st = String(data[i][statusCol - 1] || '').toLowerCase();
    if (st.indexOf('hold') === 0 || st.indexOf('ok') === 0) continue;
    var obj = {}; heads.forEach(function (h, j) { obj[h] = data[i][j]; });
    if (!obj['lift'] || !obj['surname']) continue;
    var k = dupKey_(obj);
    (groups[k] = groups[k] || []).push({ row: i + 1, year: String(obj['year (for this result)'] || ''), filled: data[i].filter(function (v) { return v !== '' && v !== null; }).length,
      label: obj['first name'] + ' ' + obj['surname'] + ', ' + obj['lift'] });
  }
  var found = [];
  Object.keys(groups).forEach(function (k) {
    var g = groups[k]; if (g.length < 2) return;
    g.sort(function (a, b) { return b.filled - a.filled || a.row - b.row; });
    var kept = [];
    g.forEach(function (x) {
      var twin = kept.filter(function (y) { return !x.year || !y.year || x.year === y.year; })[0];
      if (twin) { sh.getRange(x.row, statusCol).setValue('Hold - duplicate of row ' + twin.row); found.push('Row ' + x.row + ' = row ' + twin.row + ': ' + x.label); }
      else kept.push(x);
    });
  });
  return found;
}

function resultIndex_(sh) {
  var data = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getValues();
  var heads = data[0].map(norm_), index = {};
  for (var i = 1; i < data.length; i++) {
    var obj = {}; heads.forEach(function (h, j) { obj[h] = data[i][j]; });
    if (!obj['lift'] || !obj['surname']) continue;
    var k = dupKey_(obj);
    (index[k] = index[k] || []).push({ row: i + 1, year: String(obj['year (for this result)'] || ''), values: obj });
  }
  return index;
}
function findResult_(sh, row) {
  var index = resultIndex_(sh), yr = String(row['Year (for this result)'] || '');
  var hit = (index[dupKey_(row)] || []).filter(function (x) { return !x.year || !yr || x.year === yr; })[0];
  return hit || null;
}
/** Works on a row object keyed by the sheet's headings, in either their original or lower-case form. */
function dupKey_(row) {
  var o = {}; Object.keys(row).forEach(function (k) { o[norm_(k)] = row[k]; });
  var lift = String(o['lift'] || '').toLowerCase().replace(/\s+/g, ' ').split(' (')[0].trim();
  var score = o['reps'];
  if (!score && (o['jerk reps'] !== undefined && o['jerk reps'] !== '')) score = o['jerk reps'] + '+' + o['snatch reps'];
  if (!score && o['cleans - reps'] !== undefined && o['cleans - reps'] !== '') score = ['cleans - reps', 'long cycle press - reps', 'jerks - reps', 'half snatch - reps', 'push press - reps'].map(function (k) { return o[k]; }).join('/');
  if (!score) score = o['biathlon points with no breakdown for snatch or jerks'] || o['pentathlon points with no breakdown'] || o["reps of double jerks in 30'"] || '';
  return [nameKey_(o['first name'] + ' ' + o['surname']), lift, Number(o['duration (minutes)']) || '', Number(o['weight of each kettlebell (kg)']) || '', String(score)].join('|');
}

/* ------------------------------------------------------------------ helpers */

function appendResult_(sh, row, status, via) {
  var statusCol = ensureColumn_(sh, 'Site status'), viaCol = ensureColumn_(sh, 'Submitted via');
  var heads = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  var byHead = {}; Object.keys(row).forEach(function (k) { byHead[norm_(k)] = row[k]; });
  var out = heads.map(function (h, i) {
    var key = norm_(h);
    if (i === 0 || key === 'timestamp') return new Date();
    if (key === 'result number' || key === 'duplicate check') return '';
    return byHead.hasOwnProperty(key) && byHead[key] !== null ? byHead[key] : '';
  });
  // Bodyweight sign: blank or anything odd means an exact bodyweight, as the Google Form recorded it
  var opCol = heads.map(norm_).indexOf(norm_('Select one of the following:')), bwCol = heads.map(norm_).indexOf(norm_('Bodyweight (Kg)'));
  if (opCol > -1) {
    var op = String(out[opCol]).trim();
    if (op !== '<' && op !== '>') out[opCol] = out[bwCol] !== '' && bwCol > -1 ? '=' : '';
  }
  // Text starting with = + - or @ would be read by Sheets as a formula (shows #ERROR!): store it as plain text
  out = out.map(function (v) { return typeof v === 'string' && /^[=+\-@]/.test(v) ? "'" + v : v; });
  out[statusCol - 1] = status || '';
  out[viaCol - 1] = via;
  sh.appendRow(out);
  return sh.getLastRow();
}

function senseCheck_(row) {
  var o = {}; Object.keys(row).forEach(function (k) { o[norm_(k)] = row[k]; });
  var reps = Number(o['reps']), dur = Number(o['duration (minutes)']), lift = String(o['lift'] || '').toLowerCase().trim();
  var out = [];
  if (reps && dur && CEILING[lift]) {
    var c = CEILING[lift][dur <= 12 ? 0 : 1];
    if (reps / dur > c) out.push((reps / dur).toFixed(1) + ' reps a minute (limit ' + c + '): IKMF points typed as reps?');
  }
  return out;
}

function tab_(name, headers, statuses) {
  var ss = SpreadsheetApp.getActive();
  var sh = ss.getSheetByName(name) || ss.insertSheet(name);
  if (sh.getLastRow() === 0) { sh.appendRow(headers); sh.setFrozenRows(1); sh.getRange(1, 1, 1, headers.length).setFontWeight('bold'); }
  if (statuses) sh.getRange(2, 1, sh.getMaxRows() - 1, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(statuses, false).build());
  return sh;
}
function rowObject_(sh, r, heads) {
  var v = sh.getRange(r, 1, 1, heads.length).getValues()[0], o = {};
  heads.forEach(function (h, i) { o[h] = v[i]; });
  return o;
}
function headers_(sh) { return sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(norm_); }

function saveFile_(f, label) {
  if (!f || !f.data) return null;
  var type = /^(image\/(jpeg|png|webp|gif)|application\/pdf)$/.test(f.type) ? f.type : 'application/octet-stream';
  var bytes = Utilities.base64Decode(f.data);
  if (bytes.length > 9 * 1024 * 1024) return null;
  var ext = type === 'application/pdf' ? '.pdf' : '.jpg';
  return folder_().createFile(Utilities.newBlob(bytes, type, label + ' ' + Utilities.formatDate(new Date(), 'Europe/London', 'yyyy-MM-dd HHmm') + ext));
}
function folder_() {
  var it = DriveApp.getFoldersByName(SETTINGS.uploadsFolder);
  return it.hasNext() ? it.next() : DriveApp.createFolder(SETTINGS.uploadsFolder);
}
function ensureColumn_(sh, title) {
  var last = Math.max(sh.getLastColumn(), 1);
  var heads = sh.getRange(1, 1, 1, last).getValues()[0];
  for (var i = 0; i < heads.length; i++) if (norm_(heads[i]) === norm_(title)) return i + 1;
  sh.getRange(1, last + 1).setValue(title).setFontWeight('bold');
  return last + 1;
}
function notify_(subject, body) {
  if (SETTINGS.notifyEmail) MailApp.sendEmail(SETTINGS.notifyEmail, subject, body + '\n\n' + SpreadsheetApp.getActive().getUrl());
}

/** Ask GitHub to rebuild the site's data now, instead of waiting for the next scheduled refresh. */
function refreshSite_() {
  var token = PropertiesService.getScriptProperties().getProperty('GITHUB_TOKEN');
  if (!SETTINGS.githubRepo || !token) return;
  try {
    UrlFetchApp.fetch('https://api.github.com/repos/' + SETTINGS.githubRepo + '/dispatches', {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json' },
      payload: JSON.stringify({ event_type: 'sheet-updated' })
    });
  } catch (err) {}
}

function nameKey_(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z]+/g, ' ').trim(); }
function norm_(s) { return String(s || '').toLowerCase().replace(/\s+/g, ' ').replace(/[:?]\s*$/, '').trim(); }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
