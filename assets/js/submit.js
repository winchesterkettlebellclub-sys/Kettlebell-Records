/* Submit a result: a five-step form with live sense checks.
   It sends one row to the results sheet in exactly the format the old Google Form used,
   so every tab and formula in the sheet keeps working. */
(function () {
  'use strict';
  var K = window.KBR, esc = K.esc, CFG = K.config;
  var root = document.getElementById('wizard');
  if (!root) return;

  // Lift names exactly as the sheet stores them
  var SHEET_LIFT = { LC: 'Double Long Cycle', OALC: 'One Arm Long Cycle', J: 'Double Jerks', OAJ: 'One Arm Jerks', SN: 'One Arm Snatch',
    DSN: 'Double Snatch', OAHS: 'One Arm Half Snatch', DHS: 'Double Half Snatch', BI: "Biathlon (10' Double Jerks + 10' Snatch one hand change)",
    SBI: 'Single Bell Biathlon (One Arm Jerks + Snatch)', PEN: 'Pentathlon', DPEN: 'Double Bell Pentathlon', LCPP: 'Double Long Cycle Push Press',
    DSPP: 'Double Strict Push Press', MAR: "MarathLon (Double Jerks 30' + Snatch 30')" };
  var IKMF = { 8: 1, 10: 1.3, 12: 1.63, 14: 1.98, 16: 2.37, 18: 2.77, 20: 3.22, 22: 3.69, 24: 4.2, 26: 4.74, 28: 5.32, 30: 5.95, 32: 6.62, 34: 7.33, 36: 8.1, 38: 8.91, 40: 9.78, 42: 10.57, 44: 11.46, 46: 12.39, 48: 13.36 };
  var CEIL = { LC: [19, 14], OALC: [21, 19], J: [27, 21], OAJ: [35, 33], SN: [33, 31], DSN: [22, 19], OAHS: [31, 27], DHS: [17, 16], LCPP: [15, 13], DSPP: [17, 14] };
  var PENT = [['Cleans', 'cleans', 120], ['Long Cycle Press', 'long cycle press', 60], ['Jerks', 'jerks', 120], ['Half Snatch', 'half snatch', 108], ['Push Press', 'push press', 120]];
  var WEIGHTS = [4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36, 38, 40, 44, 48];
  var DURS = [5, 10, 12, 30, 60, 120];
  var FEDS = ['IKMF', 'IUKL', 'WKSF', 'AKA', 'IKO', 'WAKSC', 'IKFF', 'GSU', 'EKA'];
  var RANKS = [['', 'No rank'], ['Rank 3', '3rd Rank'], ['Rank 2', '2nd Rank'], ['Rank 1', '1st Rank'], ['CMS', 'CMS – Candidate for Master of Sport'], ['MS', 'MS – Master of Sport'], ['MSIC', 'MSIC – Master of Sport International Class'], ['MSWC', 'MSWC – Master of Sport World Class'], ['World Record', 'World Record'], ['Other', 'Something else']];
  var COUNTRIES = ['UK - England', 'UK - Scotland', 'UK - Wales', 'UK - Northern Ireland', 'Afghanistan', 'Albania', 'Algeria', 'Andorra', 'Angola', 'Argentina', 'Armenia', 'Australia', 'Austria', 'Azerbaijan', 'Bahamas', 'Bahrain', 'Bangladesh', 'Barbados', 'Belarus', 'Belgium', 'Belize', 'Bolivia', 'Bosnia and Herzegovina', 'Botswana', 'Brazil', 'Bulgaria', 'Cambodia', 'Cameroon', 'Canada', 'Chile', 'China', 'Colombia', 'Costa Rica', 'Croatia', 'Cuba', 'Cyprus', 'Czech Republic', 'Denmark', 'Dominican Republic', 'Ecuador', 'Egypt', 'El Salvador', 'Estonia', 'Ethiopia', 'Fiji', 'Finland', 'France', 'Georgia', 'Germany', 'Ghana', 'Greece', 'Guatemala', 'Honduras', 'Hong Kong', 'Hungary', 'Iceland', 'India', 'Indonesia', 'Iran', 'Iraq', 'Ireland', 'Israel', 'Italy', 'Jamaica', 'Japan', 'Jordan', 'Kazakhstan', 'Kenya', 'Kosovo', 'Kuwait', 'Kyrgyzstan', 'Latvia', 'Lebanon', 'Libya', 'Liechtenstein', 'Lithuania', 'Luxembourg', 'Malaysia', 'Malta', 'Mexico', 'Moldova', 'Monaco', 'Mongolia', 'Montenegro', 'Morocco', 'Nepal', 'Netherlands', 'New Zealand', 'Nicaragua', 'Nigeria', 'North Macedonia', 'Norway', 'Oman', 'Pakistan', 'Panama', 'Paraguay', 'Peru', 'Philippines', 'Poland', 'Portugal', 'Qatar', 'Romania', 'Russia', 'Saudi Arabia', 'Serbia', 'Singapore', 'Slovakia', 'Slovenia', 'South Africa', 'South Korea', 'Spain', 'Sri Lanka', 'Sweden', 'Switzerland', 'Taiwan', 'Tajikistan', 'Thailand', 'Trinidad and Tobago', 'Tunisia', 'Turkey', 'Turkmenistan', 'Uganda', 'Ukraine', 'United Arab Emirates', 'United States', 'Uruguay', 'Uzbekistan', 'Venezuela', 'Vietnam', 'Zambia', 'Zimbabwe'];
  var STEPS = ['Lift', 'Result', 'Lifter', 'Event', 'Check & send'];

  var F = { step: 0, year: new Date().getFullYear(), set: '', ageMode: 'exact', bwMode: 'class', bwop: '<', pent: {} };
  var D = null;
  var FIX = K.qs('fix') || '', WAS = null, FIXROW = null;   // correcting a result: its id, the form as first filled in, its row
  try { var saved = JSON.parse(localStorage.getItem('kbr-lifter') || 'null'); if (saved) Object.assign(F, saved); } catch (e) {}
  if (K.qs('name')) { var nm = K.qs('name').split(' '); F.first = nm.shift(); F.last = nm.join(' '); }
  if (location.hash === '#rank') F.wantRank = true;

  /* ---------- helpers ---------- */
  function fam(code) { return code ? K.LIFT[code][1] : ''; }
  function isBi(code) { return fam(code) === 'Biathlon' || code === 'MAR'; }   // marathlon: jerk + snatch like a biathlon, 30' each
  function isPen(code) { return fam(code) === 'Pentathlon'; }
  function single(code) { return code && K.LIFT[code][2] === 1 && !isPen(code); }
  function n(v) { v = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isNaN(v) ? null : v; }
  function score() {
    if (isBi(F.lift)) { var j = n(F.jerk), s = n(F.snatch); return j != null && s != null ? j + s / 2 : null; }
    if (isPen(F.lift)) { var t = 0, ok = true; PENT.forEach(function (p) { var k = n(F.pent[p[1] + 'kb']), r = n(F.pent[p[1]]); if (k == null || r == null) ok = false; else t += r * k / 8; }); return ok ? t : null; }
    return n(F.reps);
  }
  function fullName() { return ((F.first || '').trim() + ' ' + (F.last || '').trim()).trim(); }

  /* ---------- the live sense check ---------- */
  function check() {
    var out = { msgs: [], hard: false };
    var sc = score(), dur = isBi(F.lift) || isPen(F.lift) ? null : n(F.dur), kb = n(F.kb);
    if (sc == null) return out;
    if (dur && !isBi(F.lift) && !isPen(F.lift)) {
      var rpm = sc / dur; out.rpm = rpm;
      if (kb && IKMF[kb]) out.ikmf = sc * IKMF[kb];
      var c = (CEIL[F.lift] || [33, 31])[dur <= 12 ? 0 : 1];
      if (rpm > c) {
        out.hard = true;
        var coef = IKMF[kb];
        if (coef && coef > 1.05 && (sc / coef) / dur <= c) {
          var fix = Math.round(sc / coef);
          out.msgs.push({ t: 'bad', h: '<strong>That’s ' + rpm.toFixed(1) + ' reps a minute: faster than anyone can lift.</strong> Did you type your IKMF points? ' + K.fmt(sc) + ' points ÷ ' + coef + ' (the ' + kb + 'kg coefficient) = <b>' + fix + ' reps</b>.', fix: fix });
        } else {
          out.msgs.push({ t: 'bad', h: '<strong>That’s ' + rpm.toFixed(1) + ' reps a minute: faster than anyone can sustain for this lift.</strong> Please check the reps and the time. Enter reps, not points.' });
        }
      }
    }
    if (isBi(F.lift) && F.lift !== 'MAR' && (n(F.jerk) > 270 || n(F.snatch) > 330)) { out.hard = true; out.msgs.push({ t: 'bad', h: '<strong>Those reps are more than anyone can do in 10 minutes.</strong> Please check them. Enter reps, not points.' }); }
    if (isPen(F.lift)) PENT.forEach(function (p) { if (n(F.pent[p[1]]) > p[2]) { out.hard = true; out.msgs.push({ t: 'bad', h: '<strong>' + p[0] + ':</strong> only ' + p[2] + ' reps can count in 6 minutes.' }); } });

    // where would it place?
    if (D && F.lift && !out.hard) {
      var peers = D.results.filter(function (r) { return K.trusted(r) && r.lift === F.lift && (r.dur || null) === (dur || null) && (!kb || r.kb === kb) && (!F.g || r.g === F.g); });
      if (peers.length) {
        var best = Math.max.apply(null, peers.map(function (r) { return r.score; }));
        var pos = peers.filter(function (r) { return r.score > sc; }).length + 1;
        var what = K.LIFT[F.lift][0] + (dur ? ' ' + dur + "'" : '') + (kb ? ' with ' + kb + 'kg' : '') + (F.g ? ' (' + K.gLabel(F.g, true).toLowerCase() + ')' : '');
        if (peers.length >= 3 && sc > best * 1.5) {
          out.outlier = true;
          out.msgs.push({ t: 'bad', h: '<strong>That would beat the best ' + esc(what) + ' result we have (' + K.fmt(best) + ') by ' + Math.round((sc / best - 1) * 100) + '%.</strong> Amazing if so! Please double-check it’s reps, not points, and the right kettlebell and time.' });
        } else if (pos === 1) out.msgs.push({ t: 'great', h: '<strong>★ That would be the best ' + esc(what) + ' result on the site</strong> (out of ' + peers.length + ').' });
        else out.msgs.push({ t: 'info', h: 'That would place <b>' + K.ordinal(pos) + ' of ' + (peers.length + 1) + '</b> for ' + esc(what) + '.' });
        // full category, once bodyweight and age are known
        if (F.step >= 2 && F.bw && !out.outlier) {
          var agl = ageLabel();
          var cat = peers.filter(function (r) { return r.bw && String(r.bw) === String(n(F.bw)) && r.bwop === (F.bwMode === 'actual' ? '=' : F.bwop) && r.agl === agl; });
          if (cat.length && sc > Math.max.apply(null, cat.map(function (r) { return r.score; })) || !cat.length && F.bwMode !== 'actual')
            out.msgs.push({ t: 'great', h: '<strong>★ ' + (cat.length ? 'A new best' : 'The first result') + ' in your exact category</strong> (' + esc([F.bwMode === 'actual' ? '' : (F.bwop === '<' ? 'under ' : 'over ') + n(F.bw) + 'kg', agl].filter(Boolean).join(', ')) + ').' });
        }
      }
    }
    return out;
  }
  // the same lifter, lift, time, kettlebell and score is already on the site
  function existing() {
    if (!D || !F.lift) return null;
    var key = K.slug(fullName()), sc = score(), dur = isBi(F.lift) || isPen(F.lift) ? null : n(F.dur), yr = n(F.year);
    return D.results.find(function (r) {
      return r.lift === F.lift && K.slug(r.name) === key && r.score === sc && (r.dur || null) === (dur || null) &&
        (isPen(F.lift) || !n(F.kb) || r.kb === n(F.kb)) && (!r.year || !yr || r.year === yr);
    }) || null;
  }
  function ageLabel() {
    if (F.ageMode === 'exact' && n(F.age)) { var a = n(F.age); return a >= 40 ? 'Vet ' + Math.floor(a / 10) * 10 + '+' : a < 18 ? 'Under ' + (a < 16 ? 16 : 18) : 'Open'; }
    if (F.ageGroup === 'Vet') return 'Vet ' + (F.vetMin || 40) + '+';
    if (F.ageGroup === 'Junior') return 'Under ' + (F.junMax || 18);
    return 'Open';
  }

  /* ---------- rendering ---------- */
  function chips(key, opts, big) {
    return '<div class="chips">' + opts.map(function (o) {
      return '<button type="button" class="chip' + (big ? ' chip-lg' : '') + '" data-k="' + key + '" data-v="' + esc(o[0]) + '" aria-pressed="' + (String(F[key] == null ? '' : F[key]) === String(o[0])) + '">' + o[1] + '</button>';
    }).join('') + '</div>';
  }
  function input(key, attrs, cls) { return '<input ' + (attrs || 'type="text"') + ' data-in="' + key + '" value="' + esc(F[key] == null ? '' : F[key]) + '"' + (cls ? ' class="' + cls + '"' : '') + '>'; }
  function q(label, body, help, id) { return '<div class="q"' + (id ? ' id="' + id + '"' : '') + '><div class="qlabel">' + label + '</div>' + (help ? '<div class="qhelp">' + help + '</div>' : '') + body + '</div>'; }
  function kbPicker(key) {
    return '<div class="kb-pick" role="group">' + WEIGHTS.map(function (w) {
      return '<button type="button" data-k="' + key + '" data-v="' + w + '" aria-pressed="' + (String(F[key]) === String(w)) + '" title="' + w + 'kg">' + K.kb(w) + '</button>';
    }).join('') + '</div>';
  }

  function stepLift() {
    var famOpts = K.FAMILIES.map(function (f) { return [f, f]; });
    var h = q('Which discipline?', chips('fam', famOpts, true));
    if (F.fam) {
      var codes = Object.keys(K.LIFT).filter(function (c) { return K.LIFT[c][1] === F.fam; });
      if (codes.length > 1) h += q('Which lift?', chips('lift', codes.map(function (c) { return [c, K.LIFT[c][0] + (c === 'BI' ? " (10' jerk + 10' snatch)" : c === 'SBI' ? ' (one arm)' : c === 'MAR' ? " (30' jerk + 30' snatch)" : '')]; })));
    }
    if (F.lift && !isBi(F.lift) && !isPen(F.lift)) {
      var other = F.dur && DURS.indexOf(n(F.dur)) < 0;
      h += q('How long was the set?', chips('durPick', DURS.map(function (d) { return [d, d >= 60 ? d / 60 + (d === 60 ? ' hour' : ' hours') : d + ' minutes']; }).concat([['other', 'Other']])) +
        (other || F.durPick === 'other' ? '<label class="field" style="max-width:220px"><span>Minutes</span>' + input('dur', 'type="number" inputmode="numeric" min="1" max="1440"') + '</label>' : ''));
    }
    if (single(F.lift) && !isBi(F.lift)) {
      h += q('Hand changes', chips('hc', [['One Hand Change', 'One hand change'], ['Multi-switch', 'Multi-switch'], ['One arm only (left arm only or right arm only)', 'One arm only']]));
      if (F.hc && F.hc !== 'One arm only (left arm only or right arm only)') h += q('Hand change method <span class="muted">(if you know it)</span>', chips('hcm', [['Swing change', 'Swing change'], ['Speed switch', 'Speed switch'], ['', 'Not sure']]));
    }
    return h;
  }
  function stepResult() {
    var h = '';
    if (isPen(F.lift)) {
      h += q('Each event', '<div style="display:grid;gap:.8rem">' + PENT.map(function (p) {
        return '<div class="row2"><label class="field"><span>' + p[0] + ' kettlebell (kg)</span><select data-pent="' + p[1] + 'kb"><option value="">kg</option>' + WEIGHTS.map(function (w) { return '<option' + (String(F.pent[p[1] + 'kb']) === String(w) ? ' selected' : '') + '>' + w + '</option>'; }).join('') + '</select></label>' +
          '<label class="field"><span>' + p[0] + ' reps (max ' + p[2] + ')</span><input type="number" inputmode="numeric" min="0" max="' + p[2] + '" data-pent="' + p[1] + '" value="' + esc(F.pent[p[1]] || '') + '"></label></div>';
      }).join('') + '</div>', 'Pentathlon points are worked out for you: reps × kettlebell weight ÷ 8.');
    } else {
      h += q(F.lift === 'MAR' ? 'Kettlebell weight (each bell, jerks)' : K.LIFT[F.lift][2] === 2 ? 'Kettlebell weight (each bell)' : 'Kettlebell weight', kbPicker('kb'));
      if (isBi(F.lift)) {
        h += q('Reps', '<div class="row2"><label class="field"><span>Jerk reps</span>' + input('jerk', 'type="number" inputmode="numeric" min="0"', 'big-input') + '</label><label class="field"><span>Snatch reps</span>' + input('snatch', 'type="number" inputmode="numeric" min="0"', 'big-input') + '</label></div>',
          'Enter reps, not points. Biathlon points are worked out for you: jerks + snatches ÷ 2.');
        if (F.lift === 'MAR') h += q('Snatch kettlebell (if different)', kbPicker('kb2'));
      } else {
        h += q('Reps', input('reps', 'type="number" inputmode="numeric" min="0" id="reps"', 'big-input'), 'Enter the number of reps, <b>not IKMF points</b>. We work the points out for you.');
      }
    }
    h += '<div id="live"></div>';
    return h;
  }
  function stepLifter() {
    var h = q('Name', '<div class="row2"><label class="field ac"><span>First name</span>' + input('first', 'type="text" autocomplete="given-name" id="first"') + '</label>' +
      '<label class="field ac"><span>Surname</span>' + input('last', 'type="text" autocomplete="family-name" id="last"') + '<ul class="ac-list" id="name-ac" hidden></ul></label></div><div id="name-note" class="small muted"></div>',
      'Start typing: if you’re already on the site, pick your name so your results stay together.');
    h += q('Gender', chips('g', [['F', 'Female'], ['M', 'Male'], ['X', 'Other']]));
    h += q('Nationality', '<select data-in="nat"><option value="">Choose…</option>' + COUNTRIES.map(function (c) { return '<option' + (F.nat === c ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select>');
    var bw = chips('bwMode', [['class', 'Weight class'], ['actual', 'My actual bodyweight']]);
    if (F.bwMode === 'class') bw += '<div class="row2"><label class="field"><span>Class</span><select data-in="bwop"><option value="<"' + (F.bwop === '<' ? ' selected' : '') + '>Under (e.g. −68kg)</option><option value=">"' + (F.bwop === '>' ? ' selected' : '') + '>Over (e.g. +95kg)</option></select></label><label class="field"><span>kg</span>' + input('bw', 'type="number" inputmode="decimal" min="20" max="200" step="0.1"') + '</label></div>';
    else bw += '<label class="field" style="max-width:220px"><span>Bodyweight (kg)</span>' + input('bw', 'type="number" inputmode="decimal" min="20" max="200" step="0.1"') + '</label>';
    h += q('Bodyweight', bw, 'Use the weight class you lifted in, or your weigh-in bodyweight.');
    var age = chips('ageMode', [['exact', 'My age'], ['group', 'Age group']]);
    if (F.ageMode === 'exact') age += '<label class="field" style="max-width:220px"><span>Age at the time of this result</span>' + input('age', 'type="number" inputmode="numeric" min="5" max="100"') + '</label>';
    else {
      age += chips('ageGroup', [['Adult / Open', 'Open'], ['Vet', 'Veteran'], ['Junior', 'Junior']]);
      if (F.ageGroup === 'Vet') age += '<label class="field" style="max-width:260px"><span>Veteran age group starts at</span><select data-in="vetMin">' + [35, 40, 45, 50, 55, 60, 65, 70, 75, 80].map(function (a) { return '<option' + (String(F.vetMin || 40) === String(a) ? ' selected' : '') + '>' + a + '</option>'; }).join('') + '</select></label>';
      if (F.ageGroup === 'Junior') age += '<label class="field" style="max-width:260px"><span>Junior group: under…</span>' + input('junMax', 'type="number" min="8" max="23" placeholder="e.g. 18"') + '</label>';
    }
    h += q('Age', age);
    h += '<div class="row2"><label class="field ac"><span>Club (optional)</span>' + input('club', 'type="text" id="club" autocomplete="off"') + '<ul class="ac-list" id="club-ac" hidden></ul></label><label class="field"><span>Coach (optional)</span>' + input('coach') + '</label></div>';
    h += '<div id="live"></div>';
    return h;
  }
  function stepEvent() {
    var h = q('What kind of set was it?', chips('set', [['International level competition', 'International competition'], ['National level competition', 'National competition'], ['Online competition', 'Online competition'], ['Test set', 'Test set / training']]),
      'Test sets are welcome: they’re marked as test sets and kept separate from competition results.');
    h += '<div class="row2"><label class="field"><span>Year</span>' + input('year', 'type="number" min="1980" max="' + new Date().getFullYear() + '"') + '</label>' +
      (F.set && F.set !== 'Test set' ? '<label class="field ac"><span>Competition name and place</span>' + input('comp', 'type="text" id="comp" autocomplete="off" placeholder="e.g. WKSF World Championship – Hungary"') + '<ul class="ac-list" id="comp-ac" hidden></ul></label>' : '<span></span>') + '</div>';
    h += q('Federation rules', chips('fed', FEDS.map(function (f) { return [f, f]; }).concat([['other', 'Other'], ['', 'Not sure']])) + (F.fed === 'other' ? input('fedOther', 'type="text" placeholder="Federation"') : ''));
    // a biathlon is two sets, so two videos; anything else can add a second (pentathlon, another angle)
    var twoSets = isBi(F.lift);
    h += q(twoSets ? 'Videos <span class="muted">(recommended)</span>' : 'Video link <span class="muted">(recommended)</span>',
      (twoSets ? '<div class="row2"><label class="field"><span>Jerk video</span>' + input('video', 'type="url" inputmode="url" placeholder="https://youtu.be/…"') + '</label>' +
        '<label class="field"><span>Snatch video</span>' + input('video2', 'type="url" inputmode="url" placeholder="https://youtu.be/…"') + '</label></div>'
       : input('video', 'type="url" inputmode="url" placeholder="https://youtu.be/…"') +
        (F.more2 || F.video2 ? '<label class="field" style="margin-top:.5rem"><span>Another video</span>' + input('video2', 'type="url" inputmode="url" placeholder="https://youtu.be/…"') + '</label>'
          : '<div><button type="button" class="linkish" data-k="more2" data-v="1">+ Add another video</button></div>')) +
      '<div id="vid-prev"></div>',
      'YouTube, Instagram or Facebook. A video helps get your result ratified, and lifts with videos appear in the featured lift.');
    h += '<details' + (F.table || F.rat || F.wantRank || F.rank ? ' open' : '') + ' id="rank"><summary style="cursor:pointer;font-weight:700">Ratification, rank and certificate <span class="muted">(optional)</span></summary><div style="display:grid;gap:1rem;margin-top:1rem">' +
      '<label class="field"><span>Link to the official results table</span>' + input('table', 'type="url" placeholder="https://…"') + '</label>' +
      q('Anti-doping arrangements at the event?', chips('dope', [['Yes', 'Yes'], ['No', 'No'], ['Not known', 'Not known']])) +
      '<label class="field"><span>Rank achieved with this result</span><select data-in="rank">' + RANKS.map(function (r) { return '<option value="' + r[0] + '"' + (F.rank === r[0] ? ' selected' : '') + '>' + r[1] + '</option>'; }).join('') + '</select></label>' +
      (F.rank === 'Other' ? input('rankOther', 'type="text" placeholder="e.g. IKMF Vet 1 Master of Sport"') : '') +
      (F.rank ? fileBox('cert', 'Upload your certificate', 'A photo or PDF of your certificate (up to 8MB). Approved certificates appear in the Hall of Fame.') : '') +
      fileBox('photo', 'Add a photo of yourself lifting (optional)', 'For your profile and the Hall of Fame. Only you, or someone who has agreed to it, please.') +
      (F.photo ? '<label class="check"><input type="checkbox" data-chk="photoOk"' + (F.photoOk ? ' checked' : '') + '> Everyone in this photo has agreed to it being shown on the website</label>' : '') +
      '</div></details>';
    h += '<label class="field"><span>Anything else? (optional)</span><textarea data-in="info" rows="3" placeholder="e.g. medal won, flight, conditions">' + esc(F.info || '') + '</textarea></label>';
    h += '<label class="field"><span>Your email (optional, private)</span>' + input('email', 'type="email" autocomplete="email"') + '<small class="muted" style="font-weight:400">Only used if we need to ask about this result. Never shown on the site.</small></label>';
    return h;
  }
  function fileBox(key, label, help) {
    var f = F[key];
    return '<div class="q"><div class="qlabel">' + label + '</div><div class="qhelp">' + help + '</div><label class="drop">' +
      (f && f.preview ? '<img src="' + f.preview + '" alt="">' : K.kb(0)) +
      '<span>' + (f ? '<b>' + esc(f.name) + '</b> · <button type="button" class="linkish" data-clearfile="' + key + '">remove</button>' : 'Choose a file') + '</span>' +
      '<input type="file" data-file="' + key + '" accept="image/*' + (key === 'cert' ? ',application/pdf' : '') + '" hidden></label></div>';
  }
  function stepReview() {
    var sc = score(), rows = [];
    function r(k, v) { if (v != null && v !== '') rows.push('<dt>' + k + '</dt><dd>' + v + '</dd>'); }
    r('Lift', esc(K.LIFT[F.lift][0] + (F.dur && !isBi(F.lift) && !isPen(F.lift) ? ' · ' + F.dur + ' minutes' : '')));
    if (!isPen(F.lift)) r('Kettlebell', F.kb ? K.kb(n(F.kb), 'kb-sm') + ' ' + esc(F.kb) + 'kg' + (K.LIFT[F.lift][2] === 2 ? ' each' : '') : '');
    if (isBi(F.lift)) r('Reps', esc(F.jerk + ' jerks + ' + F.snatch + ' snatches = ' + K.fmt(sc) + ' points'));
    else if (isPen(F.lift)) r('Events', PENT.map(function (p) { return esc(p[0] + ': ' + F.pent[p[1]] + ' × ' + F.pent[p[1] + 'kb'] + 'kg'); }).join('<br>') + '<br><b>' + K.fmt(sc) + ' points</b>');
    else r('Reps', '<b>' + esc(F.reps) + '</b>');
    r('Hand changes', esc([F.hc && F.hc.split(' (')[0], F.hcm].filter(Boolean).join(', ')));
    r('Lifter', esc(fullName()));
    r('Category', esc([F.g === 'F' ? 'Female' : F.g === 'M' ? 'Male' : 'Other', F.bw ? (F.bwMode === 'actual' ? F.bw + 'kg bodyweight' : (F.bwop === '<' ? 'under ' : 'over ') + F.bw + 'kg') : '', ageLabel() + (F.ageMode === 'exact' && F.age ? ' (age ' + F.age + ')' : '')].filter(Boolean).join(' · ')));
    r('Country', esc(F.nat)); r('Club', esc(F.club)); r('Coach', esc(F.coach));
    r('Set', esc(F.set === 'Test set' ? 'Test set' : F.set)); r('Event', esc([F.comp, F.year].filter(Boolean).join(', ')));
    r('Federation', esc(F.fed === 'other' ? F.fedOther : F.fed));
    var vlist = videoList();
    r(vlist.length > 1 ? 'Videos' : 'Video', vlist.length ? vlist.map(function (v) { return '<a href="' + esc(v.url) + '" target="_blank" rel="noopener">' + esc(v.label ? v.label + ': ' : '') + esc(v.url) + '</a>'; }).join('<br>')
      : '<span class="muted">None. Adding one helps your result get ratified.</span>');
    r('Rank', esc(F.rank === 'Other' ? F.rankOther : F.rank));
    r('Certificate', F.cert ? esc(F.cert.name) : ''); r('Photo', F.photo ? esc(F.photo.name) : '');
    r('Notes', esc(F.info));
    var chk = check();
    var twin = existing();
    return '<dl class="review">' + rows.join('') + '</dl>' + liveHTML(chk) +
      (twin && !K.qs('fix') ? '<div class="warn"><strong>We think we already have this result</strong>' + esc(twin.name + ', ' + K.liftLabel(twin) + ', ' + K.fmt(twin.score) + ' ' + K.unit(twin) + (twin.year ? ', ' + twin.year : '') + (twin.comp ? ', ' + twin.comp : '')) +
        '. <button type="button" class="linkish" data-id="' + twin.id + '">See it</button>. If you send this anyway, it won’t be added twice: any new details (video, club…) are passed to a volunteer to add.</div>' : '') +
      (chk.hard || chk.outlier ? '<label class="check"><input type="checkbox" data-chk="confirm"' + (F.confirm ? ' checked' : '') + '> I’ve checked: these numbers are right</label>' : '') +
      '<label class="check"><input type="checkbox" data-chk="agree"' + (F.agree ? ' checked' : '') + '> This result is true to the best of my knowledge, and I’m happy for it to be published with my name</label>' +
      '<input type="text" data-in="website" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px">';
  }

  function liveHTML(chk) {
    if (!chk || (!chk.msgs.length && chk.rpm == null)) return '';
    var bad = chk.msgs.some(function (m) { return m.t === 'bad'; }), great = !bad && chk.msgs.some(function (m) { return m.t === 'great'; });
    var metrics = [];
    var sc = score();
    if (isBi(F.lift) || isPen(F.lift)) metrics.push(['Points', K.fmt(sc)]);
    if (chk.rpm != null) metrics.push(['Reps a minute', chk.rpm.toFixed(1)]);
    if (chk.ikmf) metrics.push(['IKMF points', K.fmt(Math.round(chk.ikmf * 10) / 10)]);
    return '<div class="live' + (bad ? ' bad' : great ? ' great' : '') + '" aria-live="polite">' +
      (metrics.length ? '<div class="metrics">' + metrics.map(function (m) { return '<div><b class="num">' + m[1] + '</b><span>' + m[0] + '</span></div>'; }).join('') + '</div>' : '') +
      chk.msgs.map(function (m) { return '<div>' + m.h + (m.fix ? ' <button type="button" class="btn btn-dark btn-small" data-fix="' + m.fix + '">Use ' + m.fix + ' reps</button>' : '') + '</div>'; }).join('') + '</div>';
  }

  function valid(step) {
    if (step === 0) {
      if (!F.lift) return 'Choose the lift.';
      if (!isBi(F.lift) && !isPen(F.lift) && !(n(F.dur) > 0)) return 'Choose how long the set was.';
      if (single(F.lift) && !isBi(F.lift) && !F.hc) return 'Choose the hand changes.';
    }
    if (step === 1) {
      if (isPen(F.lift)) { for (var i = 0; i < PENT.length; i++) if (n(F.pent[PENT[i][1]]) == null || !F.pent[PENT[i][1] + 'kb']) return 'Fill in the kettlebell and reps for every event (0 is fine).'; }
      else {
        if (!F.kb) return 'Choose the kettlebell weight.';
        if (isBi(F.lift) ? (n(F.jerk) == null || n(F.snatch) == null) : !(n(F.reps) > 0)) return 'Enter the reps.';
      }
    }
    if (step === 2) {
      if (!(F.first || '').trim() || !(F.last || '').trim()) return 'Enter your first name and surname.';
      if (!F.g) return 'Choose a gender.';
      if (!F.nat) return 'Choose your nationality.';
      if (!(n(F.bw) >= 20 && n(F.bw) <= 220)) return 'Enter your bodyweight or weight class in kg.';
      if (F.ageMode === 'exact' ? !(n(F.age) >= 5 && n(F.age) <= 100) : !F.ageGroup) return 'Enter your age or age group.';
    }
    if (step === 3) {
      if (!F.set) return 'Choose what kind of set it was.';
      if (!(n(F.year) >= 1980 && n(F.year) <= new Date().getFullYear())) return 'Enter the year.';
      if (F.set !== 'Test set' && !(F.comp || '').trim()) return 'Enter the competition name and place.';
      if (F.video && !/^https?:\/\/\S+\.\S+/.test(F.video.trim())) return 'The video link should start with https://';
      if (F.video2 && !/^https?:\/\/\S+\.\S+/.test(F.video2.trim())) return 'The second video link should start with https://';
      if (F.photo && !F.photoOk) return 'Tick the box to confirm everyone in the photo has agreed, or remove the photo.';
    }
    if (step === 4) {
      var c = check();
      if ((c.hard || c.outlier) && !F.confirm) return 'Please confirm the numbers are right (or go back and change them).';
      if (!F.agree) return 'Please tick the box to confirm the result.';
    }
    return '';
  }

  function render(focusSel) {
    var fixR = FIX && D && D.byId[FIX];
    var body = [stepLift, stepResult, stepLifter, stepEvent, stepReview][F.step]();
    root.innerHTML = (fixR ? '<div class="warn" style="margin-bottom:1rem"><strong>Reporting a correction</strong>Fill in the result as it should be. We’ll replace this entry once a volunteer has checked it: ' + esc(fixR.name + ', ' + K.liftLabel(fixR) + ', ' + K.fmt(fixR.score) + ' ' + K.unit(fixR) + (fixR.year ? ', ' + fixR.year : '')) + '.</div>' : '') +
      '<ol class="steps">' + STEPS.map(function (s, i) { return '<li class="' + (i === F.step ? 'on' : i < F.step ? 'done' : '') + '">' + (i + 1) + '. ' + s + '</li>'; }).join('') + '</ol>' +
      '<div class="card panel"><h2>' + ['What did you lift?', 'Your result', 'About the lifter', 'Where and when', 'Check and send'][F.step] + '</h2>' + body +
      '<p class="err" id="err" role="alert"></p>' +
      '<div class="wiz-nav">' + (F.step ? '<button type="button" class="btn btn-ghost" data-back>← Back</button>' : '<span></span>') +
      (F.step < 4 ? '<button type="button" class="btn btn-dark" data-next>Next →</button>' : '<button type="button" class="btn btn-gold" data-send>Send my result</button>') + '</div></div>';
    updateLive();
    if (F.step === 3) videoPreview();
    if (focusSel) { var el = root.querySelector(focusSel); if (el) { el.focus(); if (el.setSelectionRange && el.type === 'text') el.setSelectionRange(el.value.length, el.value.length); } }
  }
  function updateLive() { var l = root.querySelector('#live'); if (l) l.innerHTML = liveHTML(check()); }
  function videoPreview() {
    var el = root.querySelector('#vid-prev'); if (!el) return;
    var m = (F.video || '').match(/(?:youtu\.be\/|v=|\/shorts\/|\/live\/)([A-Za-z0-9_-]{11})/);
    el.innerHTML = m ? '<div style="max-width:320px;margin-top:.5rem">' + K.videoHTML({ yt: m[1], name: 'your lift' }) + '</div>' : '';
  }

  /* ---------- autocomplete ---------- */
  function suggest(listId, items) {
    var ul = root.querySelector('#' + listId); if (!ul) return;
    if (!items.length) { ul.hidden = true; return; }
    ul.innerHTML = items.map(function (it, i) { return '<li data-pick="' + i + '">' + esc(it[0]) + (it[1] ? '<small>' + esc(it[1]) + '</small>' : '') + '</li>'; }).join('');
    ul.hidden = false; ul._items = items;
  }
  var NAMES = null, CLUBS = null, COMPS = null;
  function indexes() {
    if (NAMES || !D) return;
    var nm = {}, cl = {}, co = {};
    D.results.forEach(function (r) {
      var k = r.name.toLowerCase(); nm[k] = nm[k] || { name: r.name, n: 0, nat: r.nat, g: r.g, club: r.club }; nm[k].n++;
      if (r.club) cl[r.club] = (cl[r.club] || 0) + 1;
      if (r.comp) co[r.comp] = (co[r.comp] || 0) + 1;
    });
    NAMES = Object.keys(nm).map(function (k) { return nm[k]; });
    CLUBS = Object.keys(cl).sort(function (a, b) { return cl[b] - cl[a]; });
    COMPS = Object.keys(co).sort(function (a, b) { return co[b] - co[a]; });
  }
  function nameSuggest() {
    indexes(); if (!NAMES) return;
    var q = fullName().toLowerCase(); if (q.length < 3) { suggest('name-ac', []); return; }
    var parts = q.split(/\s+/);
    var hits = NAMES.filter(function (p) { var l = p.name.toLowerCase(); return parts.every(function (w) { return l.indexOf(w) > -1; }) && l !== q; }).slice(0, 6);
    suggest('name-ac', hits.map(function (p) { return [p.name, p.n + ' result' + (p.n > 1 ? 's' : '') + (p.nat ? ' · ' + K.nation(p.nat) : ''), p]; }));
    var exact = NAMES.find(function (p) { return p.name.toLowerCase() === q; });
    var note = root.querySelector('#name-note');
    if (note) note.innerHTML = exact ? '✓ This will be added to <a href="' + K.athleteHref(exact.name) + '" target="_blank">' + esc(exact.name) + '’s ' + exact.n + ' result' + (exact.n > 1 ? 's' : '') + '</a>.' : '';
  }
  function listSuggest(id, list, val) {
    indexes(); if (!list) return;
    var q = (val || '').toLowerCase().trim(); if (q.length < 2) { suggest(id, []); return; }
    suggest(id, list.filter(function (c) { return c.toLowerCase().indexOf(q) > -1 && c.toLowerCase() !== q; }).slice(0, 7).map(function (c) { return [c]; }));
  }

  /* ---------- files: images are shrunk in the browser before sending ---------- */
  function readFile(file, key) {
    if (file.size > 8 * 1024 * 1024) { alert('That file is over 8MB. Please choose a smaller one.'); return; }
    var isImg = /^image\/(jpeg|png|webp|gif)$/.test(file.type);
    var fr = new FileReader();
    fr.onload = function () {
      if (!isImg) { F[key] = { name: file.name, type: file.type || 'application/octet-stream', data: String(fr.result).split(',')[1] }; render(); return; }
      var img = new Image();
      img.onload = function () {
        var max = 1600, w = img.width, h = img.height, s = Math.min(1, max / Math.max(w, h));
        var c = document.createElement('canvas'); c.width = Math.round(w * s); c.height = Math.round(h * s);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        var url = c.toDataURL('image/jpeg', 0.85);
        F[key] = { name: file.name.replace(/\.[^.]+$/, '') + '.jpg', type: 'image/jpeg', data: url.split(',')[1], preview: url };
        render();
      };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  }

  // the videos, in order: for a biathlon the jerk set first, then the snatch set
  function videoList() {
    var out = [], two = isBi(F.lift);
    if ((F.video || '').trim()) out.push({ url: F.video.trim(), label: two ? 'Jerk' : '' });
    if ((F.video2 || '').trim()) out.push({ url: F.video2.trim(), label: two ? 'Snatch' : '' });
    return out;
  }
  /* ---------- the row for the sheet ---------- */
  function payload() {
    var p = {
      'Gender': F.g === 'F' ? 'Female' : F.g === 'M' ? 'Male' : 'Other',
      'Lift': SHEET_LIFT[F.lift],
      'Surname': F.last.trim(), 'First name': F.first.trim(), 'Nationality': F.nat,
      'Select one of the following:': F.bwMode === 'actual' ? '=' : F.bwop, 'Bodyweight (Kg)': n(F.bw),
      'Club': F.club || '', 'Coach': F.coach || '', 'Year (for this result)': n(F.year),
      'Competition or training / test set?': F.set, 'Name and location of competition, e.g. WKSF World Championship - Hungary': F.set === 'Test set' ? (F.comp || 'Test set') : F.comp,
      'Federation rules applied (if known)': F.fed === 'other' ? (F.fedOther || '') : (F.fed || ''),
      'Any other relevant info': F.info || '', 'Video URL, e.g. YouTube link / Facebook page': videoList().map(function (v) { return v.url + (v.label ? ' (' + v.label.toLowerCase() + ')' : ''); }).join(' / '),
      'URL for competition results table': F.table || '', 'Antidoping arrangements in place for event?': F.dope || '',
      'Rank achieved': F.rank === 'Other' ? (F.rankOther || '') : (F.rank || ''),
      'Select one option:': F.ageMode === 'exact' ? 'Give exact age' : 'Select an age category (Open / Junior / Vet)'
    };
    if (F.ageMode === 'exact') p['Age (at the time of this result)'] = n(F.age);
    else {
      p['Age group (if age not given above)'] = F.ageGroup === 'Vet' ? 'Veteran / Masters' : F.ageGroup === 'Junior' ? 'Junior' : 'Adult / Open';
      if (F.ageGroup === 'Vet') p['Minimum age for veteran category. For 40-49 enter 40, for example.'] = n(F.vetMin || 40);
      if (F.ageGroup === 'Junior' && F.junMax) p['Maximum age for junior category. For U15 age category enter 15, for example.'] = n(F.junMax);
    }
    if (isPen(F.lift)) {
      PENT.forEach(function (pp) { p['KB weight for ' + pp[1] + ' (kg)'] = n(F.pent[pp[1] + 'kb']); p[pp[0].replace('Long Cycle Press', 'Long Cycle Press') + ' - Reps'] = n(F.pent[pp[1]]); });
    } else if (F.lift === 'MAR') {
      p['Weight (kg) of each KB for Double Jerks'] = n(F.kb); p['KB Weight (kg) for Snatch'] = n(F.kb2 || F.kb);
      p["Reps of Double Jerks in 30'"] = n(F.jerk); p["Reps of Snatch in 30'"] = n(F.snatch); p['Weight of each kettlebell (kg)'] = n(F.kb);
    } else {
      p['Weight of each kettlebell (kg)'] = n(F.kb);
      if (isBi(F.lift)) { p['Jerk reps'] = n(F.jerk); p['Snatch reps'] = n(F.snatch); }
      else { p['Reps'] = n(F.reps); p['Duration (minutes)'] = n(F.dur); }
      if (single(F.lift) && !isBi(F.lift)) { p['Hand changes'] = F.hc; if (F.hcm) p['Hand change method (if known)'] = F.hcm; }
    }
    var c = check();
    return { row: p, email: F.email || '', fix: FIX, fixRow: FIXROW, was: WAS, confirmed: !!F.confirm, checks: c.msgs.filter(function (m) { return m.t === 'bad'; }).map(function (m) { return m.h.replace(/<[^>]+>/g, ''); }),
      cert: F.cert ? { name: F.cert.name, type: F.cert.type, data: F.cert.data } : null,
      photo: F.photo && F.photoOk ? { name: F.photo.name, type: F.photo.type, data: F.photo.data } : null,
      website: F.website || '' };
  }

  function send() {
    var err = valid(4); if (err) { showErr(err); return; }
    var data = payload();
    try { localStorage.setItem('kbr-lifter', JSON.stringify({ first: F.first, last: F.last, g: F.g, nat: F.nat, club: F.club, coach: F.coach, bwMode: F.bwMode, bwop: F.bwop, bw: F.bw, ageMode: F.ageMode, ageGroup: F.ageGroup, vetMin: F.vetMin })); } catch (e) {}
    if (!CFG.scriptUrl) {
      root.innerHTML = '<div class="card panel"><h2>Nearly there</h2><p>The website’s own form isn’t switched on yet, so please send this result through our Google Form. Your answers are below to copy across.</p>' +
        '<textarea rows="12" readonly style="font-family:monospace;font-size:.85rem">' + esc(Object.keys(data.row).filter(function (k) { return data.row[k] !== '' && data.row[k] != null; }).map(function (k) { return k.replace(/ \(.*| e\.g\..*|:$|\?$/g, '') + ': ' + data.row[k]; }).join('\n')) + '</textarea>' +
        '<div class="wiz-nav"><button type="button" class="btn btn-ghost" data-back>← Back</button><a class="btn btn-gold" href="' + CFG.googleFormUrl + '" target="_blank" rel="noopener">Open the Google Form ↗</a></div></div>';
      F.step = 4; return;
    }
    var btn = root.querySelector('[data-send]'); btn.disabled = true; btn.textContent = 'Sending…';
    fetch(CFG.scriptUrl, { method: 'POST', body: JSON.stringify(data) })   // plain text: no CORS pre-flight
      .then(function (r) { return r.json(); })
      .then(function (res) {
        if (!res.ok) throw new Error(res.error || 'Something went wrong');
        done(res);
      })
      .catch(function (e) { btn.disabled = false; btn.textContent = 'Send my result'; showErr('Sorry, that didn’t send: ' + (e.message === 'Failed to fetch' ? 'please check your connection and try again.' : e.message)); });
  }
  function done(res) {
    var sc = score();
    var held = res.status === 'held';
    if (res.status === 'duplicate') {
      root.innerHTML = '<div class="card done-box">' + K.kb(n(F.kb) || 16) + '<h2>We already have this one</h2>' +
        '<p class="muted" style="max-width:52ch">This result is already on the site, so it hasn’t been added twice.' + (res.added_info ? ' The new details you gave us (like a video or club) have gone to a volunteer to add.' : '') + '</p>' +
        '<div class="share-row" style="justify-content:center"><button type="button" class="btn btn-gold" data-again>Submit another result</button><a class="btn btn-ghost" href="records.html">Back to the records</a></div></div>';
      return;
    }
    var text = fullName() + ': ' + K.LIFT[F.lift][0] + (F.dur && !isBi(F.lift) && !isPen(F.lift) ? ' ' + F.dur + "'" : '') + (F.kb ? ' ' + F.kb + 'kg' : '') + ', ' + K.fmt(sc) + (isBi(F.lift) || isPen(F.lift) ? ' points' : ' reps');
    var site = location.origin + location.pathname.replace(/[^\/]*$/, '');
    root.innerHTML = '<div class="card done-box">' + K.kb(n(F.kb) || 16) + '<h2>' + (held ? 'Thanks! We’ll check it first' : 'Thanks! Your result is in') + '</h2>' +
      '<p class="muted" style="max-width:52ch">' + (held ? 'A volunteer will look at it before it goes on the site, usually within a few days.' :
        'It will appear on the site within the hour. ' + (F.cert || F.photo ? 'Certificates and photos appear once a volunteer has approved them.' : '')) + '</p>' +
      '<div class="share-row" style="justify-content:center"><a class="btn btn-dark" href="https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(site) + '" target="_blank" rel="noopener">Share on Facebook</a>' +
      '<button type="button" class="btn btn-ghost" data-copytext="' + esc(text + ' · ' + site) + '">Copy to share</button></div>' +
      '<div class="share-row" style="justify-content:center"><button type="button" class="btn btn-gold" data-again>Submit another result</button><a class="btn btn-ghost" href="records.html">Back to the records</a></div></div>';
  }
  function showErr(m) { var e = root.querySelector('#err'); if (e) e.textContent = m; }

  /* ---------- events ---------- */
  root.addEventListener('click', function (e) {
    var b = e.target.closest('[data-k]');
    if (b) {
      var k = b.getAttribute('data-k'), v = b.getAttribute('data-v');
      if (k === 'fam') { F.fam = v; var codes = Object.keys(K.LIFT).filter(function (c) { return K.LIFT[c][1] === v; }); F.lift = codes.length === 1 ? codes[0] : (codes.indexOf(F.lift) > -1 ? F.lift : ''); F.hc = ''; }
      else if (k === 'durPick') { F.durPick = v; F.dur = v === 'other' ? '' : v; }
      else F[k] = v;
      if (k === 'lift') F.hc = '';
      render(k === 'durPick' && v === 'other' ? '[data-in="dur"]' : null); return;
    }
    var pick = e.target.closest('[data-pick]');
    if (pick) {
      var ul = pick.parentNode, it = ul._items[+pick.getAttribute('data-pick')];
      if (ul.id === 'name-ac') { var p = it[2], parts = p.name.split(' '); F.first = parts.shift(); F.last = parts.join(' '); if (!F.nat && p.nat) F.nat = p.nat; if (!F.g && p.g) F.g = p.g; if (!F.club && p.club) F.club = p.club; }
      if (ul.id === 'club-ac') F.club = it[0];
      if (ul.id === 'comp-ac') F.comp = it[0];
      render(); if (ul.id === 'name-ac') nameSuggest(); return;
    }
    var fx = e.target.closest('[data-fix]');
    if (fx) { F.reps = fx.getAttribute('data-fix'); render('#reps'); return; }
    if (e.target.closest('[data-next]')) { var er = valid(F.step); if (er) { showErr(er); return; } F.step++; render(); window.scrollTo({ top: root.offsetTop - 90 }); return; }
    if (e.target.closest('[data-back]')) { F.step = Math.max(0, F.step - 1); render(); return; }
    if (e.target.closest('[data-send]')) { send(); return; }
    var cf = e.target.closest('[data-clearfile]'); if (cf) { e.preventDefault(); F[cf.getAttribute('data-clearfile')] = null; render(); return; }
    if (e.target.closest('[data-again]')) { var keep = {}; ['first', 'last', 'g', 'nat', 'club', 'coach', 'bwMode', 'bwop', 'bw', 'ageMode', 'age', 'ageGroup', 'vetMin', 'junMax', 'year', 'set', 'comp', 'fed'].forEach(function (k) { keep[k] = F[k]; }); F = Object.assign({ step: 0, pent: {} }, keep); FIX = ''; WAS = FIXROW = null; render(); return; }
    var ct = e.target.closest('[data-copytext]'); if (ct) { navigator.clipboard && navigator.clipboard.writeText(ct.getAttribute('data-copytext')).then(function () { ct.textContent = 'Copied ✓'; }); }
  });
  root.addEventListener('input', function (e) {
    var k = e.target.getAttribute('data-in');
    if (k) {
      F[k] = e.target.value;
      if (k === 'first' || k === 'last') nameSuggest();
      else if (k === 'club') listSuggest('club-ac', CLUBS, F.club);
      else if (k === 'comp') listSuggest('comp-ac', COMPS, F.comp);
      else if (k === 'video') videoPreview();
      updateLive(); showErr('');
      return;
    }
    var pk = e.target.getAttribute('data-pent'); if (pk) { F.pent[pk] = e.target.value; updateLive(); }
  });
  root.addEventListener('change', function (e) {
    var k = e.target.getAttribute('data-in');
    if (k && e.target.tagName === 'SELECT') { F[k] = e.target.value; render(); return; }
    var pk = e.target.getAttribute('data-pent'); if (pk) { F.pent[pk] = e.target.value; updateLive(); return; }
    var c = e.target.getAttribute('data-chk'); if (c) { F[c] = e.target.checked; if (c === 'photoOk') render(); showErr(''); return; }
    var f = e.target.getAttribute('data-file'); if (f && e.target.files[0]) readFile(e.target.files[0], f);
  });
  root.addEventListener('focusout', function (e) { setTimeout(function () { root.querySelectorAll('.ac-list').forEach(function (u) { var scope = u.closest('.q') || u.parentNode; if (!scope.contains(document.activeElement)) u.hidden = true; }); }, 150); });

  render();
  K.load().then(function (d) {
    D = d;
    var r = FIX && D.byId[FIX];
    if (r && F.step === 0 && !F.lift) {
      var parts = r.name.split(' ');
      Object.assign(F, { fam: K.family(r), lift: r.lift, dur: r.dur, durPick: r.dur, kb: r.kb, reps: r.unit === 'reps' ? r.score : '', g: r.g, nat: r.nat, club: r.club, coach: r.coach,
        first: parts.shift(), last: parts.join(' '), bw: r.bw, bwMode: r.bwop === '=' ? 'actual' : 'class', bwop: r.bwop === '>' ? '>' : '<', year: r.year, comp: r.comp,
        set: r.set === 'Test set' ? 'Test set' : r.set === 'National' ? 'National level competition' : r.set === 'Online' ? 'Online competition' : 'International level competition',
        fed: r.fed, video: r.video ? r.video[0] : '', video2: r.video && r.video[1] ? r.video[1] : '', age: r.age, ageMode: r.age ? 'exact' : 'group', ageGroup: r.ag === 'Vet' ? 'Vet' : r.ag === 'Junior' ? 'Junior' : 'Adult / Open', info: r.info || '', table: r.table || '', vetMin: r.ag === 'Vet' ? r.agb : F.vetMin, junMax: r.ag === 'Junior' ? r.agb : '' });
      if (r.hc) F.hc = /multi/i.test(r.hc) ? 'Multi-switch' : /arm only/i.test(r.hc) ? 'One arm only (left arm only or right arm only)' : /one hand/i.test(r.hc) ? 'One Hand Change' : '';
      if (F.hc && r.hcm) F.hcm = r.hcm;
      if (r.parts && isBi(r.lift)) { var pv = Object.keys(r.parts).map(function (k) { return r.parts[k]; }); F.jerk = pv[0]; F.snatch = pv[1]; }
      if (r.pent && r.pent.length === PENT.length) r.pent.forEach(function (x, i) { F.pent[PENT[i][1] + 'kb'] = x[1]; F.pent[PENT[i][1]] = x[2]; });
      // What the form says before anything is changed: only the differences are copied to the original result
      WAS = payload().row; FIXROW = r.row;
    }
    render();
  });
})();
