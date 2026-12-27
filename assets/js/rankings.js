/* Rankings page: federation rank tables (data/ranks.json, built by scripts/build_ranks.py),
   the "what rank is my result?" calculator, the rank ladder, the table explorer and the effort comparison. */
(function () {
  'use strict';
  var K = window.KBR, esc = K.esc;
  var FEDS = ['IUKL', 'WKSF', 'IKMF', 'IKO'];
  var FED_NAME = { IUKL: 'International Union of Kettlebell Lifting', WKSF: 'World Kettlebell Sport Federation',
    IKMF: 'International Kettlebell Marathon Federation', IKO: 'International Kettlebell Organization' };
  // tier of each rank name: higher is better
  var TIER = { MSWC: 6, MSIC: 6, MS: 5, CMS: 4, 'Rank 1': 3, National: 3, 'Rank 2': 2, 'Rank 3': 1, 'Youth 1': 0.9, 'Youth 2': 0.8, 'Youth 3': 0.7 };
  var FED_RANK = {
    IUKL: { MSIC: 'MSIC · I Professional', MS: 'MS · II Professional', CMS: 'CMS · III Professional', 'Rank 1': 'I Amateur', 'Rank 2': 'II Amateur', 'Rank 3': 'III Amateur', 'Youth 1': 'I Youth', 'Youth 2': 'II Youth', 'Youth 3': 'III Youth' },
    WKSF: { MSIC: 'MSEC' }, IKMF: { National: 'National Rank' }, IKO: {}
  };
  function rankName(fed, r) { return (FED_RANK[fed] && FED_RANK[fed][r]) || r; }
  function shortRank(fed, r) { return fed === 'WKSF' && r === 'MSIC' ? 'MSEC' : r === 'National' ? 'National' : r; }
  var AGE_LABEL = { Open: 'Open', V1: 'Veteran 40–49', V2: 'Veteran 50+', Youth: 'Youth (under 16)', L50: 'Legends 50+', L60: 'Legends 60+' };

  /* ---------------- performance model ----------------
     Factors are exchange rates between lifts, calibrated by scripts/build_ranks.py so that the federations' elite ranks
     (MSIC / MSEC / MSWC) score the same in every lift. They say how many reps an equally good lifter manages, not how
     hard a single rep is: a long cycle rep is slower than a snatch rep, so it's worth more. */
  var FAC = { short: {}, long: {} }, SWITCH = 1.29, TECH = {};
  var coef = K.ikmfCoef;
  function factor(t) {
    var grp = (t.dur === 30 || t.dur === 60) ? 'long' : 'short', k = t.lift + '|' + (t.sw === 'multi' ? 'free' : 'one');
    var f = FAC[grp][k]; if (f == null) f = FAC.short[k];
    return f == null ? null : f;
  }
  function workMin(t) { return t.lift === 'BI' ? 20 : t.dur; }
  function repBw(c) { return c.hi ? c.hi : Math.round(c.lo * 1.1); }
  function pipBar(n) { return '<span class="rk-pips" aria-label="Technical demand ' + n + ' of 6">' + [1, 2, 3, 4, 5, 6].map(function (i) { return '<i' + (i <= n ? ' class="on"' : '') + '></i>'; }).join('') + '</span>'; }
  function pips(lift, sw) {
    var n = TECH[lift]; if (!n) return '';
    return '<span class="rk-pips" title="Technical demand ' + n + ' of 6' + (sw === 'multi' ? ', a little less with free hand switches' : '') + '">' +
      [1, 2, 3, 4, 5, 6].map(function (i) { return '<i' + (i <= n ? ' class="on"' : '') + '></i>'; }).join('') + '</span>';
  }

  var LIFTN = { LC: 'Long Cycle', OALC: 'One Arm Long Cycle', J: 'Jerk', OAJ: 'One Arm Jerk', SN: 'Snatch', OAHS: 'One Arm Half Snatch', DHS: 'Double Half Snatch',
    DSPP: 'Double Strict Push Press', LCPP: 'Long Cycle Push Press', BI: 'Biathlon', PEN: 'Pentathlon', DPEN: 'Double Bell Pentathlon' };
  function liftKey(t) { return t.lift + '|' + (t.dur || ''); }
  function liftLabel(k) {
    var p = k.split('|'), l = p[0], d = p[1];
    var name = LIFTN[l] || l;
    if (l === 'SN' && d === '12') name = 'Snatch 12′ (free hand switch)';
    else if (l === 'BI') name = 'Biathlon (10′ jerk + 10′ snatch)' + (d === '5' ? ', 5′ sets' : '');
    else if (l === 'PEN' || l === 'DPEN') name += ' (points)';
    else if (d) name += ' ' + d + '′';
    return name;
  }
  var LIFT_ORDER = ['LC', 'OALC', 'J', 'OAJ', 'SN', 'BI', 'OAHS', 'DHS', 'LCPP', 'DSPP', 'PEN', 'DPEN'];
  function liftSort(a, b) {
    var A = a.split('|'), B = b.split('|');
    return (LIFT_ORDER.indexOf(A[0]) - LIFT_ORDER.indexOf(B[0])) || ((+A[1] || 0) - (+B[1] || 0));
  }
  function scoreUnit(lift) { return lift === 'BI' ? 'points' : (lift === 'PEN' || lift === 'DPEN') ? 'points' : 'reps'; }

  /* ---------------- table helpers ---------------- */
  var T = [], RESULTS = [];
  function bellsOf(t) { return t.unit === 'ikmf' ? t.kbs : t.kb ? [t.kb] : []; }
  function classFor(t, bw) {
    for (var i = 0; i < t.classes.length; i++) {
      var c = t.classes[i];
      if ((c.lo == null || bw > c.lo) && (c.hi == null || bw <= c.hi)) return i;
    }
    return -1;
  }
  function classLabel(c) { return c.hi == null ? 'Over ' + c.lo + 'kg' : c.lo == null ? 'Up to ' + c.hi + 'kg' : c.lo + '–' + c.hi + 'kg'; }
  // threshold in the lift's own unit (reps, or biathlon/pentathlon points) for a given bell
  function need(t, x, kb) { return x == null ? null : t.unit === 'ikmf' ? Math.ceil(x / coef(kb) - 1e-9) : x; }
  function ageOk(t, age) {
    if (t.age === 'Open') return true;
    if (age == null || isNaN(age)) return false;
    if (t.age === 'V1') return age >= 40 && age < 50;
    if (t.age === 'V2') return age >= 50;
    if (t.age === 'L50') return age >= 50;
    if (t.age === 'L60') return age >= 60;
    if (t.age === 'Youth') return age < 16;
    return false;
  }
  function bellsLabel(t, kb) { return (t.nb === 2 ? '2 × ' : '') + kb + 'kg'; }

  /* ---------------- calculator ---------------- */
  var C = { g: 'M', lift: 'SN|10', kb: 24 };
  function seg(id, cb) {
    var el = document.getElementById(id);
    el.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      el.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      cb(b.getAttribute('data-v'));
    });
  }
  function setSeg(id, v) { document.querySelectorAll('#' + id + ' button').forEach(function (x) { x.setAttribute('aria-pressed', x.getAttribute('data-v') === String(v) ? 'true' : 'false'); }); }
  function kbPick(el, bells, cur, cb) {
    el.innerHTML = bells.map(function (k) { return '<button type="button" data-kb="' + k + '" aria-pressed="' + (k === cur) + '" title="' + k + 'kg">' + K.kb(k, 'kb-sm') + '</button>'; }).join('');
    el.onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return;
      el.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      cb(+b.getAttribute('data-kb'));
    };
  }
  function liftOptions(filter) {
    var seen = {};
    T.forEach(function (t) { if (filter(t)) seen[liftKey(t)] = 1; });
    return Object.keys(seen).sort(liftSort);
  }

  function calcSetup() {
    seg('c-g', function (v) { C.g = v; var bw = document.getElementById('c-bw'); if (v === 'F' && +bw.value === 80) bw.value = 63; if (v === 'M' && +bw.value === 63) bw.value = 80; calcLifts(); });
    document.getElementById('c-lift').addEventListener('change', function (e) { C.lift = e.target.value; calcBells(); });
    ['c-bw', 'c-age', 'c-score'].forEach(function (id) { document.getElementById(id).addEventListener('input', calcRun); });
    calcLifts();
  }
  function calcLifts() {
    var sel = document.getElementById('c-lift');
    var opts = liftOptions(function (t) { return t.g === C.g; });
    if (opts.indexOf(C.lift) < 0) C.lift = opts.indexOf('SN|10') >= 0 ? 'SN|10' : opts[0];
    sel.innerHTML = opts.map(function (k) { return '<option value="' + k + '"' + (k === C.lift ? ' selected' : '') + '>' + esc(liftLabel(k)) + '</option>'; }).join('');
    calcBells();
  }
  function calcTables() { return T.filter(function (t) { return t.g === C.g && liftKey(t) === C.lift; }); }
  function calcBells() {
    var lift = C.lift.split('|')[0], pen = lift === 'PEN' || lift === 'DPEN';
    var set = {};
    calcTables().forEach(function (t) { bellsOf(t).forEach(function (k) { set[k] = 1; }); });
    var bells = Object.keys(set).map(Number).sort(function (a, b) { return a - b; });
    var box = document.getElementById('c-kb'), field = box.parentNode;
    field.style.display = pen ? 'none' : '';
    if (bells.length && bells.indexOf(C.kb) < 0) C.kb = bells.indexOf(C.g === 'M' ? 24 : 16) >= 0 ? (C.g === 'M' ? 24 : 16) : bells[bells.length - 1];
    kbPick(box, bells, C.kb, function (k) { C.kb = k; calcRun(); });
    document.getElementById('c-scorelab').textContent = lift === 'BI' ? 'Biathlon points (jerks + snatches ÷ 2)' : pen ? 'Pentathlon points' : 'Reps';
    calcRun();
  }
  function calcRun() {
    var out = document.getElementById('c-out');
    var bw = parseFloat(document.getElementById('c-bw').value), age = parseInt(document.getElementById('c-age').value, 10);
    var score = parseFloat(document.getElementById('c-score').value);
    var lift = C.lift.split('|')[0], dur = +C.lift.split('|')[1] || null, pen = lift === 'PEN' || lift === 'DPEN';
    var unit = scoreUnit(lift);
    if (!bw) { out.innerHTML = '<p class="muted">Enter your bodyweight to see the ranks for your class.</p>'; return; }
    var cards = FEDS.map(function (fed) {
      var all = calcTables().filter(function (t) { return t.fed === fed; });
      if (!all.length) return '<div class="rk-fed rk-none"><h3>' + fed + '</h3><p>No ' + fed + ' ranks for this lift.</p></div>';
      var tabs = all.filter(function (t) { return ageOk(t, age) && (pen || bellsOf(t).indexOf(C.kb) >= 0); });
      if (!tabs.length) {
        var kbs = {}; all.filter(function (t) { return ageOk(t, age); }).forEach(function (t) { bellsOf(t).forEach(function (k) { kbs[k] = 1; }); });
        var list = Object.keys(kbs).map(Number).sort(function (a, b) { return a - b; });
        return '<div class="rk-fed rk-none"><h3>' + fed + '</h3><p>' + (list.length ? 'No ' + fed + ' ranks with ' + C.kb + 'kg. Ranks are given with ' + list.map(function (k) { return k + 'kg'; }).join(', ') + '.' : 'No ' + fed + ' ranks for this age.') + '</p></div>';
      }
      // best rank achieved across the tables that apply, and the next rank to aim for
      var best = null, next = null, rows = [];
      tabs.forEach(function (t) {
        var ci = classFor(t, bw); if (ci < 0) return;
        var kb = pen ? null : C.kb;
        var vals = t.v[ci];
        t.ranks.forEach(function (r, i) {
          var n = pen ? vals[i] : need(t, vals[i], kb); if (n == null) return;
          var o = { t: t, r: r, n: n, tier: TIER[r], cls: t.classes[ci] };
          rows.push(o);
          if (!isNaN(score) && score >= n) { if (!best || o.tier > best.tier) best = o; }
        });
      });
      if (!rows.length) return '<div class="rk-fed rk-none"><h3>' + fed + '</h3><p>No ' + fed + ' class for ' + bw + 'kg.</p></div>';
      var above = rows.filter(function (o) { return (!best || o.tier > best.tier) && (isNaN(score) || o.n > score); }).sort(function (a, b) { return a.tier - b.tier || a.n - b.n; });
      next = above[0];
      var top = rows.slice().sort(function (a, b) { return b.tier - a.tier; })[0];
      var h = '<div class="rk-fed' + (best ? ' rk-got' : '') + '"><h3>' + fed + '</h3>';
      if (isNaN(score)) h += '<p class="muted">Enter your ' + unit + ' to see your rank.</p>';
      else if (best) h += '<div class="rk-badge" data-tier="' + Math.round(best.tier) + '">' + esc(rankName(fed, best.r)) + '</div>' +
        '<p class="small muted">' + esc(classLabel(best.cls)) + (best.t.age !== 'Open' ? ' · ' + AGE_LABEL[best.t.age] + ' table' : '') + ' · needs ' + best.n + ' ' + unit + '</p>';
      else h += '<div class="rk-badge rk-badge-none">No rank yet</div>';
      if (next) {
        var gap = isNaN(score) ? null : Math.max(0, Math.ceil(next.n - score));
        h += '<p class="rk-next">Next: <strong>' + esc(rankName(fed, next.r)) + '</strong> at ' + next.n + ' ' + unit + (gap != null ? ' <span class="muted">(' + gap + ' more)</span>' : '') +
          (next.t.age !== 'Open' ? '<br><span class="small muted">' + AGE_LABEL[next.t.age] + ' table</span>' : '') +
          (!pen && dur && unit === 'reps' ? '<br><span class="small muted">' + paceText(next.n, dur) + '</span>' : '') + '</p>';
      } else if (best && top && best.tier >= top.tier) {
        var heavier = all.filter(function (t) { return ageOk(t, age) && t.ranks.some(function (r) { return TIER[r] > best.tier; }); });
        h += '<p class="rk-next">' + (heavier.length ? 'Top rank with this bell. Higher ranks need ' + uniq(heavier.map(function (t) { return bellsOf(t).join('/') + 'kg'; })).join(' or ') + '.' : 'The top rank in this table. 🎉') + '</p>';
      }
      return h + '</div>';
    });
    var effort = '';
    if (!isNaN(score) && unit === 'reps' && dur && C.kb) {
      var moved = score * C.kb * (K.LIFT[lift] ? K.LIFT[lift][2] : 1);
      effort = '<p class="rk-calc-foot small">Your set: ' + paceText(score, dur) + ' · ' + tonnes(moved) + ' tonnes moved, ' + Math.round(moved / bw) + ' × your bodyweight</p>';
    }
    out.innerHTML = '<div class="rk-feds">' + cards.join('') + '</div>' + effort;
  }
  function uniq(a) { return a.filter(function (x, i) { return a.indexOf(x) === i; }); }
  function paceText(reps, dur) {
    var spr = dur * 60 / reps;
    return (Math.round(reps / dur * 10) / 10) + ' reps a minute, one every ' + (spr >= 10 ? Math.round(spr) : Math.round(spr * 10) / 10) + ' seconds';
  }
  function tonnes(kg) { return (Math.round(kg / 100) / 10).toLocaleString('en-GB'); }

  /* ---------------- ladder ---------------- */
  var LADDER = [
    [6, 'Elite', ['MSIC', 'MSEC', 'MSWC', 'MSIC'], 'World class. The level of medallists at international championships: a full set with the heaviest bells at a pace few people on earth can hold, with near-perfect efficiency in every rep, breath and rest. Usually the result of many years of specialised training.'],
    [5, 'Master of Sport', ['MS', 'MS', 'MS', 'MS'], 'National champion level. Strong in the rack and overhead, every rep fixed cleanly, the pace held steady from the first minute to the last, and the breathing and grip to finish a hard set without slowing.'],
    [4, 'Candidate for Master', ['CMS', 'CMS', 'CMS', 'CMS'], 'National team level, and the first of the "master" ranks. Sound, economical technique with competition bells; the lifter can rest in the rack or overhead, pace a set by the clock, and keep good form while tired.'],
    [3, 'Rank 1', ['I Amateur', 'Rank 1', 'National Rank', 'Rank I'], 'A strong, experienced club lifter. Comfortable completing a full competition set at a steady pace, with consistent lockouts and a planned hand switch.'],
    [2, 'Rank 2', ['II Amateur', 'Rank 2', '–', 'Rank II'], 'A committed club lifter. Can complete the set without setting the bells down and keep a steady rhythm for most of it.'],
    [1, 'Rank 3', ['III Amateur', 'Rank 3', '–', 'Rank III'], 'The first rank: a complete, legal set with steady technique. Proof that the lifter has learned the lift and can keep going under a clock.']
  ];
  function ladder() {
    var grid = document.getElementById('ladder-grid');
    var h = '<div class="rk-lrow rk-lhead"><div></div>' + FEDS.map(function (f) { return '<div title="' + esc(FED_NAME[f]) + '">' + f + '</div>'; }).join('') + '<div>What it represents</div></div>';
    LADDER.forEach(function (row) {
      h += '<div class="rk-lrow" data-tier="' + row[0] + '"><div class="rk-ltier"><b>' + row[1] + '</b></div>' + FEDS.map(function (f, i) {
        var nm = row[2][i];
        if (nm === '–') return '<div class="rk-lcell rk-empty"><span class="rk-fedlab">' + f + '</span>–</div>';
        var bells = { M: {}, F: {} };
        T.forEach(function (t) {
          if (t.fed !== f || t.age !== 'Open' || t.unit === 'pen') return;
          if (!t.ranks.some(function (r) { return Math.round(TIER[r]) === row[0]; })) return;
          if (t.unit === 'ikmf') bells[t.g].pts = 1; else bells[t.g][t.kb] = 1;
        });
        function show(g) {
          if (bells[g].pts) return '<span class="rk-pts">points</span>';
          var ks = Object.keys(bells[g]).map(Number).sort(function (a, b) { return b - a; });
          if (ks.length > 3) return K.kb(ks[0], 'kb-sm') + '<span class="rk-to">to</span>' + K.kb(ks[ks.length - 1], 'kb-sm');
          return ks.map(function (k) { return K.kb(k, 'kb-sm'); }).join('');
        }
        return '<div class="rk-lcell"><span class="rk-fedlab">' + f + '</span><b>' + esc(nm) + '</b><span class="rk-lbells"><span class="rk-gl">Men</span>' + show('M') + '</span><span class="rk-lbells"><span class="rk-gl">Women</span>' + show('F') + '</span></div>';
      }).join('') + '<div class="rk-ldesc">' + row[3] + '</div></div>';
    });
    grid.innerHTML = h;
  }

  /* ---------------- explorer ---------------- */
  var X = { fed: 'WKSF', g: 'M', lift: 'SN|10', age: 'Open', kb: null, view: 'reps' };
  function explorerSetup() {
    var fs = document.getElementById('x-fed');
    fs.innerHTML = FEDS.map(function (f) { return '<button type="button" data-v="' + f + '" aria-pressed="' + (f === X.fed) + '">' + f + '</button>'; }).join('');
    seg('x-fed', function (v) { X.fed = v; xLifts(); });
    seg('x-g', function (v) { X.g = v; xLifts(); });
    document.getElementById('x-lift').addEventListener('change', function (e) { X.lift = e.target.value; xAges(); });
    document.getElementById('x-age').addEventListener('change', function (e) { X.age = e.target.value; xBells(); });
    document.getElementById('x-view').addEventListener('change', function (e) { X.view = e.target.value; xRender(); });
    xLifts();
  }
  function xLifts() {
    var opts = liftOptions(function (t) { return t.fed === X.fed && t.g === X.g; });
    if (opts.indexOf(X.lift) < 0) X.lift = opts[0];
    document.getElementById('x-lift').innerHTML = opts.map(function (k) { return '<option value="' + k + '"' + (k === X.lift ? ' selected' : '') + '>' + esc(liftLabel(k)) + '</option>'; }).join('');
    xAges();
  }
  function xTabs() { return T.filter(function (t) { return t.fed === X.fed && t.g === X.g && liftKey(t) === X.lift; }); }
  function xAges() {
    var ages = uniq(xTabs().map(function (t) { return t.age; }));
    if (ages.indexOf(X.age) < 0) X.age = ages[0];
    document.getElementById('x-age').innerHTML = ages.map(function (a) { return '<option value="' + a + '"' + (a === X.age ? ' selected' : '') + '>' + AGE_LABEL[a] + '</option>'; }).join('');
    xBells();
  }
  function xBells() {
    var tabs = xTabs().filter(function (t) { return t.age === X.age; });
    var set = {}; tabs.forEach(function (t) { bellsOf(t).forEach(function (k) { set[k] = 1; }); });
    var bells = Object.keys(set).map(Number).sort(function (a, b) { return a - b; });
    var box = document.getElementById('x-kb');
    box.parentNode.style.display = bells.length ? '' : 'none';
    if (bells.indexOf(X.kb) < 0) X.kb = bells.length ? bells[bells.length - 1] : null;
    kbPick(box, bells, X.kb, function (k) { X.kb = k; xRender(); });
    xRender();
  }
  function bestOnSite(t, kb) {
    var lift = t.lift, nb = t.nb;
    var pool = RESULTS.filter(function (r) { return r.lift === lift && r.g === t.g && (lift === 'BI' || r.dur === t.dur) && K.trusted(r); });
    if (t.unit === 'ikmf') {     // compare in IKMF points, any bell
      var b = 0; pool.forEach(function (r) { var c = coef(r.kb); if (c && r.score * c > b) b = r.score * c; });
      return b ? { v: b, pts: true } : null;
    }
    var m = 0; pool.forEach(function (r) { if (r.kb === kb && r.score > m) m = r.score; });
    return m ? { v: m } : null;
  }
  function xRender() {
    var tabs = xTabs().filter(function (t) { return t.age === X.age && (X.kb == null || bellsOf(t).indexOf(X.kb) >= 0); });
    var box = document.getElementById('x-table'), note = document.getElementById('x-note');
    if (!tabs.length) { box.innerHTML = '<p class="muted">No table.</p>'; note.textContent = ''; return; }
    var t = tabs[0], kb = X.kb, lift = t.lift, unit = scoreUnit(lift);
    var f = factor(t), bells = K.LIFT[lift] ? K.LIFT[lift][2] : 1;
    var best = (X.view === 'best') ? bestOnSite(t, kb) : null;
    var ref = refFor(t.g, groupOf(t.dur));
    var notes = [];
    if (t.unit === 'ikmf') notes.push('IKMF sets these ranks in points (shown in brackets); the main number is the reps needed with ' + bellsLabel(t, kb) + '.');
    if (lift === 'BI') notes.push('Biathlon points are jerks + snatches ÷ 2.');
    if (t.sw === 'multi' && t.dur > 10) notes.push('Hands may be switched as often as you like.');
    if (t.games) notes.push('IKMF Games event: the bells may be put down during the set.');
    if (t.military) notes.push('IKMF Military Snatch: 12 minutes, free hand switches.');
    if (X.view === 'best') notes.push(best ? 'Compared with the best ' + (best.pts ? 'result in IKMF points (' + Math.round(best.v) + ')' : 'result with ' + bellsLabel(t, kb) + ' (' + best.v + ' ' + unit + ')') + ' on this site, any bodyweight.' : 'No results on this site to compare with yet.');
    if (X.view === 'eff') notes.push('Difficulty index: 100 is the middle CMS for ' + (t.g === 'F' ? 'women' : 'men') + ' at this set length.');
    if ((X.view === 'ton' || X.view === 'xbw') && lift === 'BI') notes.push('Not shown for biathlon: the points don’t say how many jerks and snatches were lifted.');
    if (t.unit === 'pen') notes.push('Pentathlon points are reps × the bell weight ÷ 8 across the five events.');
    note.textContent = notes.join(' ');
    var h = '<table class="rk-table"><thead><tr><th>Bodyweight</th>' + t.ranks.map(function (r) { return '<th data-tier="' + Math.round(TIER[r]) + '">' + esc(shortRank(t.fed, r)) + '</th>'; }).join('') + '</tr></thead><tbody>';
    t.classes.forEach(function (c, ci) {
      h += '<tr><th>' + esc(classLabel(c)) + '</th>' + t.ranks.map(function (r, ri) {
        var x = t.v[ci][ri]; if (x == null) return '<td>–</td>';
        var n = t.unit === 'pen' ? x : need(t, x, kb), bw = repBw(c), cell;
        switch (X.view) {
          case 'rpm': cell = t.dur && unit === 'reps' ? (Math.round(n / t.dur * 10) / 10) : '–'; break;
          case 'spr': cell = t.dur && unit === 'reps' ? (Math.round(t.dur * 60 / n * 10) / 10) + 's' : '–'; break;
          case 'ton': cell = unit === 'reps' && kb ? tonnes(n * kb * bells) : '–'; break;
          case 'xbw': cell = unit === 'reps' && kb ? Math.round(n * kb * bells / bw) + '×' : '–'; break;
          case 'eff': cell = f && kb ? Math.round(n * coef(kb) * f / workMin(t) / bw / ref * 100) : '–'; break;
          case 'best': cell = best ? Math.round((best.pts ? x : n) / best.v * 100) + '%' : '–'; break;
          default: cell = (Math.round(n * 100) / 100) + (t.unit === 'ikmf' ? ' <small>(' + Math.round(x) + ' pts)</small>' : '');
        }
        return '<td>' + cell + '</td>';
      }).join('') + '</tr>';
    });
    box.innerHTML = h + '</tbody></table>';
  }

  /* ---------------- comparison ---------------- */
  var V = { g: 'M', dur: '10', rank: 'CMS', bw: 80 };
  var STD = { M: { 12: 24, 30: 32, 60: 24, 10: 24 }, F: { 12: 16, 30: 20, 60: 16, 10: 16 } };
  function groupOf(d) { return d === 30 ? '30' : d === 60 ? '60' : '10'; }
  var REF = {};
  // reference: the median CMS effort density (open tables, every class) for each gender and set length
  function refFor(g, grp) {
    var k = g + grp; if (REF[k]) return REF[k];
    var a = [];
    T.forEach(function (t) {
      if (t.g !== g || t.age !== 'Open' || !factor(t) || groupOf(t.dur) !== grp || (t.dur === 5)) return;
      var i = t.ranks.indexOf('CMS'); if (i < 0) return;
      var kb = t.unit === 'ikmf' ? STD[g][t.dur] || t.kbs[0] : t.kb;
      t.classes.forEach(function (c, ci) { var n = need(t, t.v[ci][i], kb); if (n) a.push(n * coef(kb) * factor(t) / workMin(t) / repBw(c)); });
    });
    a.sort(function (x, y) { return x - y; });
    return (REF[k] = a.length ? a[Math.floor(a.length / 2)] : 1);
  }
  function compareSetup() {
    seg('v-g', function (v) { V.g = v; var b = document.getElementById('v-bw'); if (v === 'F' && +b.value === 80) b.value = 63; if (v === 'M' && +b.value === 63) b.value = 80; V.bw = +b.value; compare(); });
    seg('v-dur', function (v) { V.dur = v; compare(); });
    document.getElementById('v-rank').addEventListener('change', function (e) { V.rank = e.target.value; compare(); });
    document.getElementById('v-bw').addEventListener('input', function (e) { V.bw = +e.target.value; compare(); });
    compare();
  }
  function compare() {
    var bw = V.bw || (V.g === 'M' ? 80 : 63), ref = refFor(V.g, V.dur), bars = [];
    T.forEach(function (t) {
      if (t.g !== V.g || t.age !== 'Open' || !factor(t) || groupOf(t.dur) !== V.dur || t.dur === 5) return;
      var want = V.rank === 'Rank 1' ? ['Rank 1', 'National'] : [V.rank];
      var i = -1; t.ranks.forEach(function (r, j) { if (want.indexOf(r) >= 0) i = j; }); if (i < 0) return;
      var ci = classFor(t, bw); if (ci < 0) return;
      var kb = t.unit === 'ikmf' ? (STD[V.g][t.dur] || t.kbs[0]) : t.kb, n = need(t, t.v[ci][i], kb); if (!n) return;
      var idx = n * coef(kb) * factor(t) / workMin(t) / bw / ref * 100;
      bars.push({ t: t, kb: kb, n: n, idx: idx, cls: t.classes[ci] });
    });
    bars.sort(function (a, b) { return a.idx - b.idx; });
    var max = Math.max.apply(null, bars.map(function (b) { return b.idx; }).concat([130]));
    var el = document.getElementById('v-chart');
    if (!bars.length) { el.innerHTML = '<p class="muted">No tables for this choice.</p>'; document.getElementById('v-take').innerHTML = ''; return; }
    el.innerHTML = '<div class="rk-axis"><span style="left:' + (100 / max * 100) + '%">100</span></div>' + bars.map(function (b) {
      var t = b.t, unit = scoreUnit(t.lift);
      return '<div class="rk-bar" title="' + esc(t.fed + ' ' + liftLabel(liftKey(t)) + ', ' + bellsLabel(t, b.kb) + ', ' + classLabel(b.cls) + ': ' + b.n + ' ' + unit) + '">' +
        '<div class="rk-barlab"><span class="rk-fedtag" data-fed="' + t.fed + '">' + t.fed + '</span> ' + esc(liftLabel(liftKey(t))) + ' ' + pips(t.lift, t.sw) + ' <span class="muted">' + bellsLabel(t, b.kb) + (t.unit === 'ikmf' ? ' (or any bell, in points)' : '') + ' · ' + b.n + ' ' + unit + '</span></div>' +
        '<div class="rk-bartrack"><div class="rk-barfill" style="width:' + (b.idx / max * 100) + '%;background:' + K.kbColor(b.kb) + '"></div><b>' + Math.round(b.idx) + '</b><i style="left:' + (100 / max * 100) + '%"></i></div></div>';
    }).join('');
    var lo = bars[0], hi = bars[bars.length - 1];
    document.getElementById('v-take').innerHTML = '<p><strong>Easiest ' + esc(V.rank === 'Rank 1' ? 'Rank 1 / National Rank' : V.rank) + ' here:</strong> ' + esc(lo.t.fed + ' ' + liftLabel(liftKey(lo.t))) + ' with ' + bellsLabel(lo.t, lo.kb) + ' (' + Math.round(lo.idx) + '). ' +
      '<strong>Hardest:</strong> ' + esc(hi.t.fed + ' ' + liftLabel(liftKey(hi.t))) + ' with ' + bellsLabel(hi.t, hi.kb) + ' (' + Math.round(hi.idx) + '), about ' + (Math.round(hi.idx / lo.idx * 10) / 10) + ' times as demanding for the same rank.</p>';
  }

  /* ---------------- method dialog ---------------- */
  var FROWS = [['SN|one', 'Snatch, one hand change'], ['SN|free', 'Snatch, free hand switches'], ['OAJ|one', 'One arm jerk, one hand change'], ['OAJ|free', 'One arm jerk, free hand switches'],
    ['OALC|one', 'One arm long cycle, one hand change'], ['OALC|free', 'One arm long cycle, free hand switches'], ['OAHS|free', 'One arm half snatch, free hand switches'],
    ['J|one', 'Jerk (two bells)'], ['LC|one', 'Long cycle (two bells)'], ['DHS|one', 'Double half snatch'], ['DSPP|one', 'Double strict push press'], ['LCPP|one', 'Long cycle push press'], ['BI|one', 'Biathlon, per point']];
  function method() {
    document.getElementById('m-factors').innerHTML = FROWS.map(function (r) {
      var k = r[0], s = FAC.short[k], l = FAC.long[k] != null ? FAC.long[k] : FAC.long[k.replace('|one', '|free')];
      if (k === 'BI|one' || k === 'DSPP|one' || k === 'LCPP|one') l = null;
      if (k === 'SN|one' || k === 'OAJ|one' || k === 'OALC|one') l = null;
      return '<tr><td>' + r[1] + '</td><td>' + (s != null ? s.toFixed(2) : '–') + '</td><td>' + (l != null ? l.toFixed(2) : '–') + '</td></tr>';
    }).join('');
    document.querySelectorAll('.rk-pipdemo').forEach(function (el) { el.innerHTML = pipBar(+el.getAttribute('data-n')); });
    document.getElementById('m-switch').textContent = Math.round((SWITCH - 1) * 100);
    document.querySelectorAll('[data-method]').forEach(function (b) { b.addEventListener('click', function () { var d = document.getElementById('method'); if (d.showModal) d.showModal(); else d.setAttribute('open', ''); }); });
    document.getElementById('m-close').addEventListener('click', function () { document.getElementById('method').close(); });
  }

  function example() {
    // a worked example from a real table: WKSF men's 10' snatch CMS, 24kg, up to 87kg
    var t = T.filter(function (t) { return t.fed === 'WKSF' && t.lift === 'SN' && t.dur === 10 && t.g === 'M' && t.kb === 24; })[0];
    if (!t) return;
    var ci = classFor(t, 87), n = t.v[ci][t.ranks.indexOf('CMS')], kb = 24;
    document.getElementById('example').innerHTML = '<h3>Example: WKSF CMS, snatch, 24kg</h3><div class="rk-exkb">' + K.kb(24, 'kb-lg') + '<div><b>' + n + ' reps</b> in 10 minutes, one hand change, for a man up to 87kg.</div></div>' +
      '<ul class="rk-exlist"><li><b>' + (n / 10) + '</b> reps a minute: one every <b>' + (Math.round(600 / n * 10) / 10) + ' seconds</b>, for ten minutes.</li>' +
      '<li><b>' + tonnes(n * kb) + ' tonnes</b> swung from between the knees to overhead: <b>' + Math.round(n * kb / 87) + ' times</b> his bodyweight.</li>' +
      '<li>About <b>' + Math.round(n / 2) + '</b> reps on each hand without letting go, so grip and breathing matter as much as strength.</li>' +
      '</ul>';
  }

  /* ---------------- start ---------------- */
  Promise.all([
    fetch('data/ranks.json?v=' + Math.floor(Date.now() / 86400000)).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }),
    K.load().catch(function () { return { results: [] }; })
  ]).then(function (res) {
    T = res[0].tables; RESULTS = res[1].results || [];
    FAC = res[0].factors || FAC; SWITCH = res[0].switch || SWITCH; TECH = res[0].tech || {};
    method(); calcSetup(); ladder(); explorerSetup(); compareSetup(); example();
  }).catch(function () {
    document.getElementById('c-out').innerHTML = '<p class="muted">The rank tables couldn’t load. Please refresh the page.</p>';
  });
})();
