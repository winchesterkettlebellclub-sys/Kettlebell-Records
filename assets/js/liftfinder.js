/* Lift finder: for a lifter's gender, age, bodyweight and bells, every lift they can enter at IUKL, WKSF, IKMF and IKO,
   with their category, rank targets, the best results on record in that category and the next events. */
(function () {
  'use strict';
  var K = window.KBR, EV = K.EVENTS, esc = K.esc, coef = K.ikmfCoef;
  var FEDS = ['IUKL', 'WKSF', 'IKMF', 'IKO'];
  var TIER = { MSWC: 6, MSIC: 6, MS: 5, CMS: 4, 'Rank 1': 3, National: 3, 'Rank 2': 2, 'Rank 3': 1, 'Youth 1': 0.9, 'Youth 2': 0.8, 'Youth 3': 0.7 };
  var AGE_LABEL = { Open: 'Open', V1: 'Veteran 40–49', V2: 'Veteran 50+', Youth: 'Youth (under 16)', L50: 'Legends 50+', L60: 'Legends 60+' };
  var BAND_FLOOR = { V1: 40, V2: 50, L50: 50, L60: 60 };
  var DURS = [['10', '10–12 min'], ['5', '5 min'], ['30', '30 min'], ['60', '60 min'], ['pen', 'Pentathlon']];
  var NAMES = { LC: 'Double Long Cycle', OALC: 'One Arm Long Cycle', J: 'Double Jerk', OAJ: 'One Arm Jerk', SN: 'Snatch', OAHS: 'One Arm Half Snatch', DHS: 'Double Half Snatch',
    DSPP: 'Double Strict Push Press', LCPP: 'Double Long Cycle Push Press', BI: 'Biathlon', PEN: 'Pentathlon', DPEN: 'Double Bell Pentathlon' };
  var ORDER = ['LC', 'OALC', 'J', 'OAJ', 'SN', 'BI', 'OAHS', 'DHS', 'LCPP', 'DSPP', 'PEN', 'DPEN'];
  var S = { g: 'M', age: 35, bw: 80, kb: 0, feds: {}, durs: {}, nb: 0 };
  function picked(state, v) { return !Object.keys(state).length || !!state[v]; }   // nothing picked = all
  var STD = [8, 12, 16, 20, 24, 28, 32, 40];   // points tables take 2kg steps too: targets are listed for these
  var T = [], R = [], E = [], TECH = {}, OPEN = {};   // OPEN: the lifts unfolded, kept while the answers above change

  var IUKL_NAME = { MSIC: 'Pro I', MS: 'Pro II', CMS: 'Pro III', 'Rank 1': 'Amateur I', 'Rank 2': 'Amateur II', 'Rank 3': 'Amateur III', 'Youth 1': 'Youth I', 'Youth 2': 'Youth II', 'Youth 3': 'Youth III' };
  function rankLabel(fed, r) { return fed === 'IUKL' ? IUKL_NAME[r] || r : fed === 'WKSF' && r === 'MSIC' ? 'MSEC' : r; }
  function durKey(t) { return t.dur == null ? 'pen' : t.dur === 12 ? '10' : String(t.dur); }
  function liftTitle(l, d) {
    if (l === 'SN' && d === 12) return 'Snatch 12′';
    if (l === 'BI') return 'Biathlon' + (d === 5 ? ' (5′ sets)' : '');
    return NAMES[l] + (d && l !== 'PEN' && l !== 'DPEN' ? ' ' + d + '′' : '');
  }
  function bellsOf(t) { return t.unit === 'ikmf' ? t.kbs : t.kb ? [t.kb] : []; }
  function ageOk(t, age) {
    if (t.age === 'Open') return age == null || isNaN(age) || age >= 16;   // under-16s: youth tables only
    if (age == null || isNaN(age)) return false;
    return { V1: age >= 40 && age < 50, V2: age >= 50, L50: age >= 50, L60: age >= 60, Youth: age < 16 }[t.age] || false;
  }
  function classFor(t, bw) {
    for (var i = 0; i < t.classes.length; i++) { var c = t.classes[i]; if ((c.lo == null || bw > c.lo) && (c.hi == null || bw <= c.hi)) return i; }
    return -1;
  }
  function classLabel(c) { return c.hi == null ? 'over ' + c.lo + 'kg' : c.lo == null ? 'up to ' + c.hi + 'kg' : c.lo + '–' + c.hi + 'kg'; }
  function need(t, x, kb) { return x == null ? null : t.unit === 'ikmf' ? Math.ceil(x / coef(kb) - 1e-9) : x; }
  function unitOf(l) { return l === 'BI' || l === 'PEN' || l === 'DPEN' ? 'points' : 'reps'; }
  function pips(l) { var n = TECH[l]; if (!n) return ''; return '<span class="rk-pips" title="Technical demand ' + n + ' of 6">' + [1, 2, 3, 4, 5, 6].map(function (i) { return '<i' + (i <= n ? ' class="on"' : '') + '></i>'; }).join('') + '</span>'; }

  /* best result on record at this federation, in this lift, bell (or any bell for IKMF points) and bodyweight class */
  function inClass(r, c) {
    if (!r.bw) return false;
    var lo = c.lo == null ? -1 : c.lo, hi = c.hi == null ? 999 : c.hi;
    if (r.bwop === '<') return r.bw > lo && r.bw <= hi;
    if (r.bwop === '>') return c.hi == null ? r.bw >= c.lo : false;
    return r.bw > lo && r.bw <= hi;
  }
  function vetMin(r) { var m = /(\d+)\+/.exec(r.agl || ''); return r.ag === 'Vet' && m ? +m[1] : null; }
  function bestFor(t, c, kb, ageBand) {
    var pts = t.unit === 'ikmf', best = null;
    R.forEach(function (r) {
      if (r.fed !== t.fed || r.lift !== t.lift || r.g !== t.g || !K.trusted(r)) return;
      if (t.lift !== 'BI' && t.lift !== 'PEN' && t.lift !== 'DPEN' && r.dur !== t.dur) return;
      if (!pts && t.unit !== 'pen' && r.kb !== kb) return;
      if (!inClass(r, c)) return;
      if (ageBand === 'Youth') { if (r.ag !== 'Junior') return; }
      else if (ageBand) { var v = vetMin(r); if (v == null || v < BAND_FLOOR[ageBand] || v > S.age) return; }
      var v2 = pts ? r.score * (coef(r.kb) || 0) : r.score;
      if (!best || v2 > best.v) best = { r: r, v: v2 };
    });
    return best;
  }
  function recLine(b, label, t) {
    if (!b) return '';
    var r = b.r;
    return '<button type="button" class="lf-rec" data-id="' + esc(r.id) + '"><span class="lf-reclab">' + label + '</span> <b>' + esc(r.name) + '</b> ' + K.fmt(r.score) + ' ' + unitOf(r.lift) +
      (t.unit === 'ikmf' && r.kb ? ' with ' + (t.nb === 2 ? '2 × ' : '') + r.kb + 'kg' : '') + (r.year ? ', ' + r.year : '') + (r.rat ? ' <span class="tag tag-green">✓ Ratified</span>' : '') + '</button>';
  }

  function render() {
    var out = document.getElementById('lf-out'), sum = document.getElementById('lf-sum');
    var age = S.age, bw = S.bw;
    if (!bw) { out.innerHTML = ''; sum.innerHTML = '<p class="muted">Enter your bodyweight.</p>'; return; }
    // group the tables that apply by lift
    var groups = {};
    T.forEach(function (t) {
      if (t.g !== S.g || !picked(S.feds, t.fed) || !picked(S.durs, durKey(t))) return;
      if (S.nb && t.nb !== S.nb) return;
      if (!ageOk(t, age)) return;
      var key = t.lift + '|' + (t.dur || '');
      (groups[key] = groups[key] || []).push(t);
    });
    var keys = Object.keys(groups).sort(function (a, b) {
      var A = a.split('|'), B = b.split('|');
      return (ORDER.indexOf(A[0]) - ORDER.indexOf(B[0])) || ((+A[1] || 0) - (+B[1] || 0));
    });
    var cards = [], total = 0;
    keys.forEach(function (key) {
      var l = key.split('|')[0], d = +key.split('|')[1] || null, rows = [], at = [];
      FEDS.forEach(function (fed) {
        var tabs = groups[key].filter(function (t) { return t.fed === fed; });
        if (!tabs.length) return;
        var pen = l === 'PEN' || l === 'DPEN', pts = tabs[0].unit === 'ikmf', nb = tabs[0].nb;
        var all = {}; tabs.forEach(function (t) { bellsOf(t).forEach(function (k) { all[k] = 1; }); });
        var ab = Object.keys(all).map(Number).sort(function (a, b) { return b - a; });
        var bl = ab.filter(function (k) { return !S.kb || k <= S.kb; }), heavier = ab.filter(function (k) { return S.kb && k > S.kb; }).reverse();
        if (!bl.length && !pen) return;
        var std = bl.filter(function (k) { return STD.indexOf(k) >= 0; });
        // the targets for one bell (kb null: pentathlon, any bells), from every table that applies with it
        var lines = (pen ? [null] : pts && std.length ? std : bl).map(function (kb) {
          var byTier = {}, L = { kb: kb, age: 'Open' };
          tabs.forEach(function (t) {
            if (kb != null && bellsOf(t).indexOf(kb) < 0) return;
            var ci = classFor(t, bw); if (ci < 0) return;
            if (!L.cls || t.age !== 'Open') L.cls = t.classes[ci];
            if (t.age !== 'Open') L.age = t.age;
            if (!L.t || t.age === 'Open') { L.t = t; L.c = t.classes[ci]; }
            // one target per tier (the age table's if there is one)
            t.ranks.forEach(function (r, i) {
              var n = kb == null ? t.v[ci][i] : need(t, t.v[ci][i], kb), k = TIER[r];
              if (n != null && (!byTier[k] || t.age !== 'Open')) byTier[k] = { r: r, n: n, t: t };
            });
          });
          L.targets = Object.keys(byTier).map(Number).sort(function (a, b) { return a - b; }).map(function (k) { return byTier[k]; });
          return L;
        }).filter(function (L) { return L.targets.length; });
        if (!lines.length) return;
        var head = lines.filter(function (L) { return L.age !== 'Open'; })[0] || lines[0], ageTab = head.age;
        function catText(L) { return classLabel(L.cls) + (L.age !== 'Open' ? ' · ' + AGE_LABEL[L.age] : ''); }
        function bests(L, what) {
          var a = L.age;
          return (a === 'Youth' ? '' : recLine(bestFor(L.t, L.c, L.kb, null), 'Best' + what, L.t)) +
            (a !== 'Open' ? recLine(bestFor(L.t, L.c, L.kb, a), (a === 'Youth' ? 'Junior' : AGE_LABEL[a]) + ' best' + what, L.t) : '');
        }
        // points tables compare every bell, so one best covers them all; elsewhere each bell has its own
        var recs = pts || pen ? bests(head, ' on record') : lines.map(function (L) { return bests(L, ' with ' + (nb === 2 ? '2 × ' : '') + L.kb + 'kg'); }).join('');
        var evs = E.filter(function (e) { return EV.upcoming(e) && EV.fedMatch(e, fed) && EV.offers(e, l, d) !== false; });
        var listed = evs.filter(function (e) { return EV.offers(e, l, d) === true; }), maybe = evs.filter(function (e) { return EV.offers(e, l, d) === null; });
        var evHtml = listed.slice(0, 3).map(function (e) {
          return '<li><a href="calendar.html?fed=' + (/\b(IKMF|IUKL|WKSF|IKO)\b/i.test(e.fed || '') ? fed : '') + '#cal-list">' + esc(e.name) + '</a> <span class="muted">' + esc(EV.dateText(e)) + (e.country ? ', ' + esc(e.country) : '') + '</span></li>';
        }).join('') + (listed.length > 3 ? '<li class="muted">and ' + (listed.length - 3) + ' more</li>' : '') +
          (maybe.length ? '<li class="muted">' + maybe.map(function (e) { return esc(e.name); }).join(', ') + ': lifts not yet announced</li>' : '');
        at.push(fed);
        rows.push('<div class="lf-fed"><div class="lf-fedhead">' + K.fed(fed) +
          '<span class="lf-cat">' + esc(catText(head)) + '</span></div>' +
          '<div class="lf-lab">Rank targets (' + unitOf(l) + ')</div>' +
          lines.map(function (L) {
            return '<div class="lf-targets">' + (L.kb ? '<span class="lf-with">' + (nb === 2 ? '<small>2 ×</small> ' : '') + K.kb(L.kb, 'kb-sm') + '</span>' : '') +
              L.targets.map(function (x) { return '<span class="lf-t" data-tier="' + Math.round(TIER[x.r]) + '"><b>' + esc(rankLabel(x.t.fed, x.r)) + '</b> ' + K.fmt(x.n) + '</span>'; }).join('') +
              (catText(L) !== catText(head) ? '<small class="muted">' + esc(catText(L)) + (L.age === 'Open' && head.age !== 'Open' ? ', open' : '') + '</small>' : '') + '</div>';
          }).join('') +
          (pts && bl.length > lines.length ? '<p class="small muted lf-more">Bells in 2kg steps count too, from ' + bl[bl.length - 1] + ' to ' + bl[0] + 'kg.</p>' : '') +
          (heavier.length && !pen && !pts ? '<p class="small muted lf-more">Also offered with ' + heavier.map(function (k) { return k + 'kg'; }).join(' and ') + '.</p>' : '') +
          '<div class="lf-recs">' + (recs || '<span class="muted small">No ' + fed + ' results in this category on the site yet. <a href="submit.html">Be the first</a>.</span>') + '</div>' +
          '<div class="lf-evs"><span class="lf-lab">Next events</span>' + (evHtml ? '<ul>' + evHtml + '</ul>' : ' <span class="muted small">None on the <a href="calendar.html">calendar</a> yet.</span>') + '</div></div>');
      });
      if (!rows.length) return;
      total += rows.length;
      var two = K.LIFT[l] && K.LIFT[l][2] === 2, pen = l === 'PEN' || l === 'DPEN';
      var sw = two || pen || l === 'BI' ? '' : d === 12 || (d && d > 10) ? ' · free hand switches' : d === 10 ? (groups[key].some(function (t) { return t.games; }) ? ' · one hand change (IKMF Games: free switches)' : ' · one hand change') : '';
      cards.push({ key: key, html: '<summary><span class="lf-name"><h2>' + esc(liftTitle(l, d)) + '</h2><span class="muted small">' + (two ? 'two bells' : 'one bell') + sw + '</span></span>' +
        '<span class="lf-at">' + at.map(K.fed).join('') + '</span></summary><div class="lf-body">' +
        (TECH[l] ? '<p class="lf-tech"><span class="lf-lab">Technical demand</span>' + pips(l) + ' <span class="muted small">' + TECH[l] + ' of 6</span></p>' : '') +
        '<div class="lf-feds">' + rows.join('') + '</div></div></details>' });
    });
    var fedCount = {}; keys.forEach(function (k) { groups[k].forEach(function (t) { fedCount[t.fed] = 1; }); });
    sum.innerHTML = cards.length ? '<p><strong>' + cards.length + ' lift' + (cards.length === 1 ? '' : 's') + '</strong> you can enter, ' + total + ' ways across ' + Object.keys(fedCount).length + ' federation' + (Object.keys(fedCount).length === 1 ? '' : 's') + '.' +
      ' ' + (cards.length > 1 ? 'Choose one to see its rank targets, best results and next events.' : '') +
      (age < 16 ? ' Young lifters: the youth rank tables here are IUKL’s only. Other federations may have junior categories, often with lighter bells, so check the event’s rules.' : '') + '</p>' :
      '<p class="muted">Nothing matches. Try a heavier bell, or set the federations and set lengths back to All.</p>';
    out.innerHTML = cards.map(function (c) {
      return '<details class="card lf-lift" data-key="' + esc(c.key) + '"' + (OPEN[c.key] || cards.length === 1 ? ' open' : '') + '>' + c.html;
    }).join('');
  }

  function setup() {
    function seg(id, cb) {
      var el = document.getElementById(id);
      el.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; el.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); cb(b.getAttribute('data-v')); });
    }
    // "All" is on until something is picked. Picking one shows only that one; pick more to add them.
    function chipset(id, items, state) {
      var el = document.getElementById(id);
      items = items.map(function (x) { return Array.isArray(x) ? x : [x, x]; });
      el.setAttribute('role', 'group');
      el.innerHTML = [['', 'All']].concat(items).map(function (x) { return '<button type="button" class="chip" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('');
      function paint() { el.querySelectorAll('button').forEach(function (b) { var v = b.getAttribute('data-v'); b.setAttribute('aria-pressed', v ? !!state[v] : !Object.keys(state).length); }); }
      el.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        var v = b.getAttribute('data-v');
        if (v && !state[v]) state[v] = 1; else if (v) delete state[v];
        // "All", or every one picked: back to "All"
        if (!v || Object.keys(state).length === items.length) Object.keys(state).forEach(function (k) { delete state[k]; });
        paint(); render();
      });
      paint();
    }
    function bells() {
      var ks = S.g === 'M' ? [12, 16, 20, 24, 28, 32, 40] : [8, 12, 16, 20, 24, 28];
      if (ks.indexOf(S.kb) < 0) S.kb = 0;
      var el = document.getElementById('lf-kb');
      el.innerHTML = '<button type="button" class="lf-any" data-kb="0" aria-pressed="' + !S.kb + '">Any weight</button>' + ks.map(function (k) { return '<button type="button" data-kb="' + k + '" aria-pressed="' + (k === S.kb) + '">' + K.kb(k, 'kb-sm') + '</button>'; }).join('');
    }
    document.getElementById('lf-out').addEventListener('click', function (e) {
      var s = e.target.closest('summary'); if (!s) return;
      var d = s.parentNode; if (d.open) delete OPEN[d.getAttribute('data-key')]; else OPEN[d.getAttribute('data-key')] = 1;
    });
    document.getElementById('lf-kb').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      this.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
      S.kb = +b.getAttribute('data-kb'); render();
    });
    seg('lf-g', function (v) { S.g = v; var bwEl = document.getElementById('lf-bw'); if (v === 'F' && +bwEl.value === 80) { bwEl.value = 63; S.bw = 63; } if (v === 'M' && +bwEl.value === 63) { bwEl.value = 80; S.bw = 80; } bells(); render(); });
    seg('lf-nb', function (v) { S.nb = +v; render(); });
    chipset('lf-feds', FEDS, S.feds); chipset('lf-durs', DURS, S.durs);
    document.getElementById('lf-age').addEventListener('input', function (e) { S.age = parseInt(e.target.value, 10); render(); });
    document.getElementById('lf-bw').addEventListener('input', function (e) { S.bw = parseFloat(e.target.value); render(); });
    bells();
  }

  Promise.all([
    fetch('data/ranks.json?v=' + Math.floor(Date.now() / 86400000)).then(function (r) { return r.json(); }),
    K.load().catch(function () { return { results: [] }; }),
    EV.load()
  ]).then(function (res) {
    T = res[0].tables; TECH = res[0].tech || {}; R = res[1].results || []; E = res[2] || [];
    setup(); render();
  }).catch(function () { document.getElementById('lf-out').innerHTML = '<p class="muted">The tables couldn’t load. Please refresh the page.</p>'; });
})();
