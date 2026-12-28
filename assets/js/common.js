/* Kettlebell Sport Records — shared code for every page:
   site header and footer, data loading, labels, the kettlebell badge and the result drawer. */
(function () {
  'use strict';
  var KBR = window.KBR = window.KBR || {};
  var CFG = KBR.config = Object.assign({
    scriptUrl: '',          // Google Apps Script web app URL for on-site submissions (see apps-script/README)
    googleFormUrl: 'https://docs.google.com/forms/d/e/1FAIpQLSeRfJFJeB2yPOIOzNqLDZ0vvEBaWPx0mIiYxHtg_reVrGLiVg/viewform',
    facebook: 'https://www.facebook.com/groups/kbsportresults',
    instagram: 'https://www.instagram.com/kettlebell_sport_records'
  }, window.KBR_CONFIG || {});

  /* ---------------- lifts ---------------- */
  // code: [name, family, bells]
  var LIFT = KBR.LIFT = {
    LC: ['Double Long Cycle', 'Long Cycle', 2], OALC: ['One Arm Long Cycle', 'Long Cycle', 1],
    J: ['Double Jerk', 'Jerk', 2], OAJ: ['One Arm Jerk', 'Jerk', 1],
    SN: ['Snatch', 'Snatch', 1], DSN: ['Double Snatch', 'Snatch', 2],
    OAHS: ['One Arm Half Snatch', 'Half Snatch', 1], DHS: ['Double Half Snatch', 'Half Snatch', 2],
    BI: ['Biathlon', 'Biathlon', 2], SBI: ['Single Bell Biathlon', 'Biathlon', 1], MAR: ['Marathlon', 'Marathlon', 2],
    PEN: ['Pentathlon', 'Pentathlon', 1], DPEN: ['Double Bell Pentathlon', 'Pentathlon', 2],
    LCPP: ['Double Long Cycle Push Press', 'Push Press', 2], DSPP: ['Double Strict Push Press', 'Push Press', 2]
  };
  KBR.FAMILIES = ['Long Cycle', 'Jerk', 'Snatch', 'Biathlon', 'Half Snatch', 'Pentathlon', 'Push Press'];
  KBR.RANKS = { MSWC: 'Master of Sport World Class', MSIC: 'Master of Sport International Class', MS: 'Master of Sport',
    CMS: 'Candidate for Master of Sport', 'Rank 1': '1st Rank', 'Rank 2': '2nd Rank', 'Rank 3': '3rd Rank', 'World Record': 'World Record' };
  KBR.RANK_ORDER = ['MSWC', 'MSIC', 'MS', 'CMS', 'World Record', 'Rank 1', 'Rank 2', 'Rank 3'];

  /* ---------------- kettlebell badge ---------------- */
  var KB_PATH = 'M229 0L283 9L315 17L334 26L347 34L356 43L363 51L369 60L374 68L377 77L379 86L381 94L382 103L383 111L383 120L384 128L384 137L384 146L385 154L385 163L386 171L387 180L388 188L388 197L388 205L389 214L389 222L389 231L390 240L390 248L390 257L391 265L392 274L392 282L392 291L393 300L394 308L394 317L394 325L395 334L396 342L397 351L398 359L398 368L399 376L399 385L399 394L398 402L397 411L396 419L394 428L392 436L390 445L386 454L383 462L379 471L375 479L370 488L365 496L359 505L352 513L351 520L48 516L43 507L37 498L31 490L26 481L22 473L18 464L14 456L11 447L9 438L6 430L4 421L3 413L2 404L1 396L1 387L1 379L1 370L2 362L3 353L4 344L5 336L6 327L6 319L6 310L7 302L7 293L8 284L8 276L9 267L10 259L10 250L10 242L11 233L11 225L11 216L12 208L12 199L12 190L13 182L14 173L14 165L15 156L16 148L16 139L16 130L17 122L17 113L18 105L19 96L20 88L22 79L26 71L30 62L35 54L42 45L51 36L62 28L79 19L108 11L156 2L171 0ZM215 67L260 73L286 80L297 86L304 93L308 99L311 106L312 112L313 118L312 125L312 131L311 138L311 144L310 150L308 157L306 163L302 170L298 176L290 182L279 189L129 192L116 187L107 180L101 174L96 168L93 161L91 155L90 148L89 142L88 136L88 129L88 123L87 116L88 110L90 103L94 97L98 91L106 84L121 78L152 71L185 67Z';
  // Competition colours, every 4kg. The 2kg steps between (14, 18, 22...) take the colour of the next 4kg bell up,
  // with black stripes where the handle meets the body, as on a Wolverson 22kg.
  var KB_COL = { 4: '#f7a8c8', 8: '#ec5f9e', 12: '#2b6fd6', 16: '#f2b705', 20: '#6b3fb3', 24: '#1f8a4c', 28: '#ec7a1c', 32: '#d7262e',
    36: '#80868d', 40: '#ffffff', 44: '#c6cbd1', 48: '#b8901c' };
  var KB_SHINE = { 44: ['#eef0f3', '#a4abb3'], 48: ['#ecd06c', '#a87f14'] };   // silver and gold
  // Federation label with its emblem
  var FED_FULL = { IUKL: 'International Union of Kettlebell Lifting', WKSF: 'World Kettlebell Sport Federation', IKMF: 'International Kettlebell Marathon Federation', IKO: 'International Kettlebell Organisation' };
  KBR.fed = function (f) { return '<span class="fedtag" data-fed="' + f + '" title="' + (FED_FULL[f] || f) + '"><b>' + f + '</b></span>'; };
  var kbStep = function (kg) { return kg % 4 === 2; };
  var kbBase = function (kg) { return kbStep(kg) ? +kg + 2 : +kg; };
  KBR.kbColor = function (kg) { return KB_COL[kbBase(kg)] || '#9aa1a8'; };
  var LIGHT = { 4: 1, 16: 1, 40: 1, 44: 1, 48: 1 };   // dark number on these colours
  var uid = 0;
  KBR.kb = function (kg, cls, title) {
    var id = 'kbc' + (++uid), base = kbBase(kg), step = kg && kbStep(kg), shine = KB_SHINE[base];
    var col = shine ? 'url(#' + id + 'g)' : kg ? KBR.kbColor(kg) : '#9aa1a8';
    return '<span class="kb ' + (cls || '') + (LIGHT[base] ? ' light' : '') + '" role="img" aria-label="' + (title || (kg ? kg + 'kg kettlebell' : 'kettlebell')) + '">' +
      '<svg viewBox="0 0 400 521" aria-hidden="true"><defs><clipPath id="' + id + '"><rect y="166" width="400" height="360"/></clipPath>' +
      (step ? '<clipPath id="' + id + 's"><rect y="126" width="400" height="42"/></clipPath>' : '') +
      (shine ? '<linearGradient id="' + id + 'g" x1="0" y1="0" x2="1" y2="1"><stop offset=".25" stop-color="' + shine[0] + '"/><stop offset="1" stop-color="' + shine[1] + '"/></linearGradient>' : '') + '</defs>' +
      '<path fill="' + (step ? '#85827e' : '#4b4f55') + '" fill-rule="evenodd" d="' + KB_PATH + '"/>' +
      '<path fill="' + col + '" fill-rule="evenodd" clip-path="url(#' + id + ')" d="' + KB_PATH + '"/>' +
      (step ? '<path fill="#0d0e10" fill-rule="evenodd" clip-path="url(#' + id + 's)" d="' + KB_PATH + '"/>' : '') +
      // white and silver need an edge to show up on a white page
      (base === 40 || base === 44 ? '<path class="kb-edge" fill="none" stroke="#7d848c" stroke-width="22" clip-path="url(#' + id + ')" d="' + KB_PATH + '"/>' : '') + '</svg>' +
      (kg ? '<b>' + kg + '</b>' : '') + '</span>';
  };

  /* ---------------- helpers ---------------- */
  var esc = KBR.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  KBR.fmt = function (n) { return n == null ? '' : (Math.round(n * 100) / 100).toLocaleString('en-GB'); };
  KBR.qs = function (k) { return new URLSearchParams(location.search).get(k); };
  KBR.slug = function (s) { return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); };
  KBR.shuffle = function (a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
  KBR.initials = function (n) { var p = String(n).trim().split(/\s+/); return ((p[0] || '')[0] || '') + ((p.length > 1 ? p[p.length - 1][0] : '') || ''); };
  KBR.nation = function (n) { return n ? String(n).replace(/^UK - /, '') : ''; };

  KBR.liftName = function (r) { return (LIFT[r.lift] || [r.lift])[0]; };
  KBR.family = function (r) { return (LIFT[r.lift] || ['', ''])[1]; };
  KBR.durLabel = function (r) {
    if (r.lift === 'BI' || r.lift === 'SBI') return "10' + 10'";
    if (r.lift === 'MAR') return "30' + 30'";
    if (r.lift === 'PEN' || r.lift === 'DPEN') return "5 × 6'";
    if (!r.dur) return '';
    if (r.dur >= 120 && r.dur % 60 === 0) return (r.dur / 60) + ' hours';
    return r.dur + "'";
  };
  KBR.liftLabel = function (r) { var d = KBR.durLabel(r); return KBR.liftName(r) + (d && !/^(BI|SBI|PEN|DPEN|MAR)$/.test(r.lift) ? ' ' + d : ''); };
  KBR.bellsLabel = function (r) {
    if (!r.kb) return '';
    var two = (LIFT[r.lift] || [0, 0, 1])[2] === 2;
    return (two ? '2 × ' : '') + r.kb + 'kg';
  };
  KBR.bwLabel = function (r) {
    if (!r.bw) return '';
    if (r.bwop === '<') return 'under ' + r.bw + 'kg';
    if (r.bwop === '>') return 'over ' + r.bw + 'kg';
    return r.bw + 'kg bodyweight';
  };
  KBR.bwClass = function (r) { if (!r.bw) return ''; return r.bwop === '<' ? '−' + r.bw : r.bwop === '>' ? '+' + r.bw : r.bw + 'kg BW'; };
  KBR.gLabel = function (g, plural) { return g === 'F' ? (plural ? 'Women' : 'Woman') : g === 'M' ? (plural ? 'Men' : 'Man') : 'Other'; };
  KBR.unit = function (r) { return r.unit === 'pts' ? 'points' : 'reps'; };
  KBR.where = function (r) { return [r.comp, r.year].filter(Boolean).join(', '); };
  KBR.isTest = function (r) { return r.set === 'Test set' || r.set === 'Training'; };

  /* ---------------- data ---------------- */
  var dataPromise;
  KBR.load = function () {
    if (dataPromise) return dataPromise;
    var base = KBR.base || '';
    dataPromise = Promise.all([
      // a new copy at least every 5 minutes, whatever the browser has stored
      fetch(base + 'data/results.json?t=' + Math.floor(Date.now() / 300000)).then(function (r) { if (!r.ok) throw new Error('results ' + r.status); return r.json(); }),
      fetch(base + 'data/athletes.json?t=' + Math.floor(Date.now() / 300000)).then(function (r) { return r.ok ? r.json() : { athletes: [] }; }).catch(function () { return { athletes: [] }; })
    ]).then(function (res) {
      var D = { meta: res[0].meta, results: res[0].results, ranked: res[1].athletes || [] };
      D.byId = {}; D.byName = {};
      D.results.forEach(function (r) {
        D.byId[r.id] = r;
        (r.alias || []).forEach(function (a) { D.byId[a] = r; });
        var k = r.name.toLowerCase();
        (D.byName[k] = D.byName[k] || []).push(r);
      });
      D.rankedByName = {};
      D.ranked.forEach(function (a) { D.rankedByName[a.name.toLowerCase()] = a; });
      KBR.data = D;
      return D;
    });
    return dataPromise;
  };

  /* Best result in a category, and where a score would place: used by the finder and the submit form */
  KBR.catKey = function (r) { return [r.lift, r.dur || '', r.g, r.kb || '', r.bw ? r.bwop + r.bw : '', r.agl || ''].join('|'); };
  // Test sets with no video can't be checked by visitors: they're kept, but don't count as records
  // IKMF coefficients: points per rep for each kettlebell weight (IKMF 2020 method)
  var IKMF = { 8: 1, 10: 1.3, 12: 1.63, 14: 1.98, 16: 2.37, 18: 2.77, 20: 3.22, 22: 3.69, 24: 4.2, 26: 4.74, 28: 5.32, 30: 5.95,
    32: 6.62, 34: 7.33, 36: 8.1, 38: 8.91, 40: 9.78, 42: 10.5682, 44: 11.4626, 46: 12.3942, 48: 13.363 };
  KBR.ikmfCoef = function (kg) { return IKMF[kg] || (kg && kg < 8 ? kg / 8 : null); };
  /* What the results list ranks by: IKMF points (reps × the IKMF coefficient for the kettlebell), so heavier
     kettlebells count for more. Two-bell lifts count both bells. A biathlon adds its two halves (the jerks,
     both bells for a double-bell biathlon, plus the snatches). Pentathlon points already allow for the kettlebell. */
  var TWO = { LC: 1, J: 1, DSN: 1, DHS: 1, LCPP: 1, DSPP: 1 };
  KBR.rankValue = function (r) {
    if (r._rv != null) return r._rv;
    var c = KBR.ikmfCoef(r.kb), v = r.score;
    if (r.lift === 'PEN' || r.lift === 'DPEN' || !c) v = r.score;
    else if (r.lift === 'BI' || r.lift === 'SBI' || r.lift === 'MAR') {
      var bells = r.lift === 'SBI' ? 1 : 2, p = r.parts ? Object.keys(r.parts).map(function (k) { return r.parts[k]; }) : [];
      if (p.length === 2 && p[0] != null && p[1] != null) v = p[0] * c * bells + p[1] * (KBR.ikmfCoef(r.kb2) || c);
      else v = r.score * c * 2;   // biathlon points are jerks + snatches ÷ 2, so ×2 gives jerks + snatches
    } else v = r.score * c * (TWO[r.lift] ? 2 : 1);
    return (r._rv = Math.round(v * 10) / 10);
  };
  KBR.unverified = function (r) { return KBR.isTest(r) && !r.video; };
  KBR.trusted = function (r) { return !r.flags && !KBR.unverified(r); };

  /* ---------------- video ---------------- */
  KBR.videoHTML = function (r, autoplay) {
    if (r.yt) {
      if (autoplay) return '<div class="video-box"><iframe src="https://www.youtube-nocookie.com/embed/' + r.yt + '?autoplay=1&rel=0" title="Video of ' + esc(r.name) + '" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe></div>';
      return '<div class="video-box" data-yt="' + r.yt + '"><img src="https://i.ytimg.com/vi/' + r.yt + '/hqdefault.jpg" alt="" loading="lazy">' +
        '<button class="play" type="button" aria-label="Play the video of ' + esc(r.name) + '"><span><svg viewBox="0 0 24 24"><path d="M6 4l15 8-15 8z"/></svg></span></button></div>';
    }
    if (r.video && r.video.length) {
      var host = (r.video[0].match(/\/\/(?:www\.)?([^\/]+)/) || [])[1] || 'the web';
      host = /insta/.test(host) ? 'Instagram' : /facebook|fb\./.test(host) ? 'Facebook' : host;
      return '<div class="video-box ext"><div>' + KBR.kb(r.kb, 'kb-lg') + '<p style="margin:.8rem 0 .3rem">This video is on ' + esc(host) + '.</p><a href="' + esc(r.video[0]) + '" target="_blank" rel="noopener">Watch it on ' + esc(host) + ' ↗</a></div></div>';
    }
    return '';
  };
  // every video a result has (a biathlon may have one for the jerks and one for the snatches), each labelled
  KBR.videosHTML = function (r) {
    var v = r.video || [];
    if (v.length < 2) return KBR.videoHTML(r);
    return '<div style="display:grid;gap:.8rem">' + v.map(function (u, i) {
      var id = (u.match(/(?:youtu\.be\/|v=|\/shorts\/|\/live\/|\/embed\/)([A-Za-z0-9_-]{11})/) || [])[1];
      var label = (r.vlabels && r.vlabels[i]) || 'Video ' + (i + 1);
      return '<div><span class="eyebrow">' + esc(label) + '</span>' + KBR.videoHTML({ yt: id, video: [u], kb: r.kb, name: r.name }) + '</div>';
    }).join('') + '</div>';
  };
  document.addEventListener('click', function (e) {
    var b = e.target.closest('.video-box[data-yt] .play');
    if (!b) return;
    var box = b.closest('.video-box');
    box.outerHTML = KBR.videoHTML({ yt: box.getAttribute('data-yt'), name: '' }, true);
    document.dispatchEvent(new CustomEvent('kbr:play'));
  });

  /* ---------------- result row ---------------- */
  KBR.rowHTML = function (r, pos, opts) {
    opts = opts || {};
    var tags = [];
    if (opts.record) tags.push('<span class="tag tag-gold">★ Category best</span>');
    if (r.rank) tags.push('<span class="tag tag-rank">' + esc(r.rank) + '</span>');
    if (r.video) tags.push('<span class="tag tag-dark">▶ Video</span>');
    if (r.rat) tags.push('<span class="tag tag-green">✓ Ratified</span>');
    if (KBR.isTest(r)) tags.push('<span class="tag">Test set</span>');
    if (r.from) tags.push('<span class="tag">From ' + (r.fromlift === 'MAR' ? 'marathlon' : 'biathlon') + '</span>');
    if (r.flags) tags.push('<span class="tag tag-warn">Check</span>');
    var sub = opts.sub || [KBR.nation(r.nat), KBR.where(r)].filter(Boolean).join(' · ');
    var cat = opts.cat !== false ? [KBR.liftLabel(r), KBR.gLabel(r.g, true), KBR.bwClass(r), r.agl !== 'Open' ? r.agl : ''].filter(Boolean).join(' · ') : '';
    var ikmf = opts.showIkmf && (r.unit === 'reps' || KBR.rankValue(r) !== r.score);
    var row = '<button type="button" class="rrow' + (pos === null ? ' nopos' : '') + '" data-id="' + r.id + '">' +
      (pos === null ? '' : '<span class="pos num' + (pos === 1 ? ' p1' : '') + '">' + (pos || '') + '</span>') +
      KBR.kb(r.kb) +
      '<span class="who"><strong>' + esc(opts.title || r.name) + '</strong><small>' + esc(opts.catFirst ? cat : sub) + '</small>' +
      (opts.catFirst || !cat ? '' : '<small>' + esc(cat) + '</small>') +
      (tags.length ? '<span class="tags">' + tags.join('') + '</span>' : '') + '</span>' +
      '<span class="score"><b>' + KBR.fmt(r.score) + '</b><span>' + KBR.unit(r) + '</span>' +
      (ikmf ? '<em>' + KBR.fmt(KBR.rankValue(r)) + ' IKMF pts</em>' : '') + '</span></button>';
    // the (i) sits on the card but beside the row's own button: a button can't hold another button
    return ikmf ? '<div class="rrow-i">' + row + '<button type="button" class="rk-i" data-ikmf aria-label="Why IKMF points?">i</button></div>' : row;
  };

  /* ---------------- hall of fame card ---------------- */
  KBR.hofCard = function (a) {
    var top = a.top, sub = [];
    var first = (a.ranks && a.ranks[0]) || (a.certs && a.certs[0]) || {};
    if (first.fed) sub.push(first.fed);
    if (first.lift) sub.push(LIFT[first.lift] ? LIFT[first.lift][0] + (first.dur ? ' ' + first.dur + "'" : '') : first.lift);
    var kg = (a.ranks && a.ranks[0] && a.ranks[0].kb) || 24;
    return '<a class="card hof-card" href="' + KBR.athleteHref(a.name) + '"><div class="hof-photo">' +
      (a.photo ? '<img src="' + esc(a.photo) + '" alt="' + esc(a.name) + '" loading="lazy">' : '<span class="initials">' + esc(KBR.initials(a.name)) + '</span>' + KBR.kb(kg)) +
      '<span class="rank-badge tag tag-rank">' + esc(top) + '</span></div>' +
      '<div class="hof-body"><strong>' + esc(a.name) + '</strong><small>' + esc([KBR.nation(a.nat), sub.join(' · ')].filter(Boolean).join(' · ')) + '</small>' +
      (a.certs && a.certs.some(function (c) { return c.img; }) ? '<span class="tags"><span class="tag tag-dark">Certificate</span></span>' : '') + '</div></a>';
  };

  /* ---------------- drawer ---------------- */
  var drawer, bg, lastFocus;
  function ensureDrawer() {
    if (drawer) return;
    bg = document.createElement('div'); bg.className = 'drawer-bg';
    drawer = document.createElement('aside'); drawer.className = 'drawer'; drawer.setAttribute('role', 'dialog'); drawer.setAttribute('aria-modal', 'true'); drawer.setAttribute('aria-label', 'Result details');
    document.body.append(bg, drawer);
    bg.addEventListener('click', KBR.closeDrawer);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && drawer.classList.contains('open')) KBR.closeDrawer(); });
  }
  KBR.closeDrawer = function () {
    if (!drawer) return;
    drawer.classList.remove('open'); bg.classList.remove('open');
    drawer.innerHTML = '';
    var u = new URL(location.href); if (u.searchParams.has('r')) { u.searchParams.delete('r'); history.replaceState(null, '', u); }
    if (lastFocus) lastFocus.focus();
  };
  KBR.openResult = function (id, push) {
    var D = KBR.data, r = D && D.byId[id];
    if (!r) return;
    ensureDrawer();
    lastFocus = document.activeElement;
    var facts = [];
    function f(k, v) { if (v != null && v !== '') facts.push('<dt>' + k + '</dt><dd>' + v + '</dd>'); }
    f('Lift', esc(KBR.liftName(r)));
    f('Time', esc(KBR.durLabel(r)));
    f('Kettlebell', r.kb ? KBR.kb(r.kb, 'kb-sm') + ' ' + esc(KBR.bellsLabel(r)) : '');
    if (r.parts) f('Breakdown', Object.keys(r.parts).map(function (k) { return esc(k) + ' ' + (r.parts[k] == null ? '–' : r.parts[k]); }).join(' · '));
    if (r.pent) f('Events', r.pent.map(function (p) { return esc(p[0]) + ': ' + p[2] + ' × ' + p[1] + 'kg'; }).join('<br>'));
    if (r.ikmf) f('IKMF points', KBR.fmt(r.ikmf));
    if (r.rpm) f('Pace', r.rpm + ' reps a minute');
    f('Hand changes', esc([r.hc, r.hcm].filter(Boolean).join(', ')));
    f('Category', esc([KBR.gLabel(r.g, false), KBR.bwLabel(r), r.agl + (r.age ? ' (age ' + r.age + ')' : '')].filter(Boolean).join(' · ')));
    f('Country', esc(r.nat));
    f('Club', esc(r.club)); f('Coach', esc(r.coach));
    f('Event', esc(KBR.where(r)));
    f('Set', esc(r.set));
    f('Rules', esc(r.rules || r.fed));
    f('Rank', esc(r.rank ? (KBR.RANKS[r.rank] || r.rank) + (r.rankraw ? ' (' + r.rankraw + ')' : '') : r.rankraw));
    f('Ratified', r.rat ? 'Yes' + (r.ratby ? ', by ' + esc(r.ratby) : '') : '');
    f('Anti-doping', r.dope === 'yes' ? 'In place' : '');
    f('Notes', esc(r.info));
    f('Results table', r.table ? '<a href="' + esc(r.table) + '" target="_blank" rel="noopener">Open ↗</a>' : '');

    // position in its category
    var cat = KBR.catKey(r), peers = D.results.filter(function (x) { return KBR.catKey(x) === cat && KBR.trusted(x); }).sort(function (a, b) { return b.score - a.score; });
    var pos = peers.indexOf(r) + 1;
    var standing = KBR.unverified(r) ? '<span class="tag">Not ranked: test set without video</span>' :
      pos === 1 && peers.length > 1 ? '<span class="tag tag-gold">★ Best in category (all countries)</span>' :
      pos ? '<span class="tag">' + ordinal(pos) + ' of ' + peers.length + ' worldwide in category</span>' : '';

    var others = (D.byName[r.name.toLowerCase()] || []).filter(function (x) { return x !== r && !x.from; })
      .sort(function (a, b) { return (b.year || 0) - (a.year || 0); }).slice(0, 6);
    var href = athleteHref(r.name);
    drawer.innerHTML =
      '<div class="drawer-top"><b>' + esc(KBR.liftLabel(r)) + '</b><button type="button" aria-label="Close">×</button></div>' +
      '<div class="drawer-body">' +
      KBR.videosHTML(r) +
      '<div><span class="eyebrow">' + esc([KBR.liftLabel(r), KBR.bellsLabel(r)].filter(Boolean).join(' · ')) + '</span>' +
      '<h2><a href="' + href + '">' + esc(r.name) + '</a></h2>' +
      '<div class="feat-score" style="margin-top:.6rem">' + KBR.kb(r.kb, 'kb-lg') + '<div><span class="big num">' + KBR.fmt(r.score) + '</span> <span class="unit">' + KBR.unit(r) + '</span></div></div></div>' +
      '<div class="tags">' + standing + (r.rank ? '<span class="tag tag-rank">' + esc(r.rank) + '</span>' : '') + (r.rat ? '<span class="tag tag-green">✓ Ratified</span>' : '') + (KBR.isTest(r) ? '<span class="tag">Test set</span>' : '') + '</div>' +
      KBR.partsHTML(r) +
      (r.flags ? '<div class="warn"><strong>This result needs checking</strong>' + r.flags.map(function (x) { return esc(x[1]); }).join('<br>') + '</div>' : '') +
      (r.over_ikmf_rpm ? '<p class="small muted">Faster than the IKMF maximum average of ' + r.over_ikmf_rpm + ' reps a minute, so some reps would not count under IKMF marathon rules.</p>' : '') +
      '<dl class="facts">' + facts.join('') + '</dl>' +
      KBR.missingHTML(r) +
      '<div class="share-row"><button type="button" class="btn btn-dark btn-small" data-copy>Copy link</button>' +
      '<a class="btn btn-ghost btn-small" href="' + href + '">All results for ' + esc(r.name.split(' ')[0]) + '</a>' +
      '<a class="btn btn-ghost btn-small" href="submit.html?fix=' + (r.from || r.id) + '">Report a correction</a></div>' +
      (others.length ? '<div class="others"><h3>More from ' + esc(r.name) + '</h3><div class="rlist">' + others.map(function (o) {
        return '<button type="button" class="rrow" data-id="' + o.id + '">' + KBR.kb(o.kb, 'kb-sm') + '<span class="who"><strong>' + esc(KBR.liftLabel(o)) + '</strong><small>' + esc(KBR.where(o)) + '</small></span><span class="score"><b>' + KBR.fmt(o.score) + '</b><span>' + KBR.unit(o) + '</span></span></button>';
      }).join('') + '</div></div>' : '') +
      '</div>';
    drawer.querySelector('.drawer-top button').addEventListener('click', KBR.closeDrawer);
    KBR.bindMissing(drawer, r);
    drawer.querySelector('[data-copy]').addEventListener('click', function (e) {
      var link = location.origin + location.pathname.replace(/[^\/]*$/, '') + 'records.html?r=' + r.id;
      (navigator.clipboard ? navigator.clipboard.writeText(link) : Promise.reject()).then(function () { e.target.textContent = 'Link copied ✓'; }, function () { prompt('Copy this link:', link); });
    });
    drawer.scrollTop = 0;
    drawer.classList.add('open'); bg.classList.add('open');
    drawer.querySelector('.drawer-top button').focus();
    if (push !== false) { var u = new URL(location.href); u.searchParams.set('r', r.id); history.replaceState(null, '', u); }
  };
  /* ---------------- add missing info ---------------- */
  // Results added in bulk from results tables often lack a video, club or bodyweight: lifters can fill the gaps.
  var MISSING = [
    ['video', 'Video link', function (r) { return !r.video; }, 'url', 'https://youtu.be/…'],
    ['club', 'Club', function (r) { return !r.club; }, 'text', ''],
    ['coach', 'Coach', function (r) { return !r.coach; }, 'text', ''],
    ['bw', 'Bodyweight or weight class (kg)', function (r) { return !r.bw; }, 'text', 'e.g. 72.4, or under 73'],
    ['age', 'Age at the time', function (r) { return !r.age && r.ag === 'Open'; }, 'number', ''],
    ['nat', 'Nationality', function (r) { return !r.nat; }, 'text', ''],
    ['comp', 'Competition name and place', function (r) { return !r.comp && !KBR.isTest(r); }, 'text', ''],
    ['table', 'Link to the official results table', function (r) { return !r.table && !KBR.isTest(r); }, 'url', 'https://…'],
    ['fed', 'Federation rules', function (r) { return !r.fed; }, 'text', 'e.g. IKMF, IUKL, WKSF']
  ];
  // A biathlon's jerk and snatch halves also count as results of their own
  KBR.partsHTML = function (r) {
    var D = KBR.data, LN = { BI: 'biathlon', SBI: 'single bell biathlon', MAR: 'marathlon' };
    if (r.from && D.byId[r.from]) {
      var b = D.byId[r.from];
      return '<p class="small" style="margin:0">The ' + (KBR.family(r) === 'Snatch' ? 'snatch' : 'jerk') + ' half of a ' + LN[r.fromlift] + ' (' + KBR.fmt(b.score) + ' points), counted as a ' + esc(KBR.liftLabel(r)) + ' result too. <button type="button" class="linkish" data-id="' + b.id + '">See the ' + LN[r.fromlift] + '</button></p>';
    }
    var parts = D.results.filter(function (x) { return x.from === r.id || x.alsoin === r.id; });
    if (!parts.length) return '';
    return '<p class="small" style="margin:0">Also counts as ' + parts.map(function (x) { return '<button type="button" class="linkish" data-id="' + x.id + '">' + esc(KBR.liftLabel(x)) + ': ' + KBR.fmt(x.score) + ' reps</button>'; }).join(' and ') + '.</p>';
  };
  KBR.missingFor = function (r) { return MISSING.filter(function (m) { return m[2](r); }); };
  KBR.missingHTML = function (r) {
    var miss = KBR.missingFor(r);
    var names = miss.map(function (m) { return m[1].split(' (')[0].replace(/ or weight class/, '').toLowerCase(); });
    return '<div class="card" style="padding:1rem;display:grid;gap:.6rem;box-shadow:none" id="addinfo">' +
      '<strong style="font:700 1.15rem/1 var(--display);text-transform:uppercase">' + (miss.length ? 'Help complete this result' : 'Add something to this result') + '</strong>' +
      (miss.length ? '<p class="small" style="margin:0">Missing: ' + esc(names.join(', ')) + '. Know them? ' + (miss[0][0] === 'video' ? 'A video gets it into the featured lifts' + (KBR.unverified(r) ? ' and lets it count as a record' : '') + '.' : 'Fill them in and a volunteer will add them.') + '</p>' : '<p class="small muted" style="margin:0">Another video, a results link or a detail we’ve got wrong?</p>') +
      '<div><button type="button" class="btn btn-gold btn-small" data-addinfo>' + (miss.length ? 'Add missing info' : 'Add info') + '</button></div></div>';
  };
  KBR.bindMissing = function (box, r) {
    var b = box.querySelector('[data-addinfo]'); if (!b) return;
    b.addEventListener('click', function () {
      var wrap = box.querySelector('#addinfo'), miss = KBR.missingFor(r);
      if (!miss.length) miss = MISSING.filter(function (m) { return m[0] === 'video' || m[0] === 'table'; });
      wrap.innerHTML = '<strong style="font:700 1.15rem/1 var(--display);text-transform:uppercase">Add info to this result</strong>' +
        '<p class="small muted" style="margin:0">Fill in what you know; leave the rest blank. A volunteer checks it before it goes on the site.</p>' +
        miss.map(function (m) { return '<label class="field"><span>' + m[1] + '</span><input type="' + m[3] + '" data-f="' + m[0] + '" placeholder="' + esc(m[4]) + '"></label>'; }).join('') +
        '<label class="field"><span>Anything to add or correct?</span><textarea data-f="note" rows="2"></textarea></label>' +
        '<label class="field"><span>You are</span><select data-f="who"><option>The lifter</option><option>The coach</option><option>A team-mate or friend</option><option>An official or organiser</option></select></label>' +
        '<label class="field"><span>Your email (optional, private)</span><input type="email" data-f="email" autocomplete="email"></label>' +
        '<input type="text" data-f="website" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px">' +
        '<p class="err" data-err></p><div><button type="button" class="btn btn-dark btn-small" data-sendinfo>Send</button></div>';
      wrap.querySelector('input,textarea').focus();
      wrap.querySelector('[data-sendinfo]').addEventListener('click', function () {
        var f = {}; wrap.querySelectorAll('[data-f]').forEach(function (i) { if (i.value.trim()) f[i.getAttribute('data-f')] = i.value.trim(); });
        var err = wrap.querySelector('[data-err]');
        var fields = {}; MISSING.forEach(function (m) { if (f[m[0]]) fields[m[0]] = f[m[0]]; });
        if (!Object.keys(fields).length && !f.note) { err.textContent = 'Fill in at least one box.'; return; }
        if (fields.video && !/^https?:\/\/\S+\.\S+/.test(fields.video)) { err.textContent = 'The video link should start with https://'; return; }
        if (!CFG.scriptUrl) { err.innerHTML = 'Sending isn’t switched on yet. Please post it in our <a href="' + CFG.facebook + '" target="_blank" rel="noopener">Facebook group</a> for now.'; return; }
        var btn = this; btn.disabled = true; btn.textContent = 'Sending…';
        fetch(CFG.scriptUrl, { method: 'POST', body: JSON.stringify({ type: 'info', id: r.from || r.id, row: r.row, name: r.name, lift: KBR.liftLabel(r) + (r.kb ? ' ' + KBR.bellsLabel(r) : ''), score: r.score, fields: fields, note: f.note || '', who: f.who || '', email: f.email || '', website: f.website || '' }) })
          .then(function (x) { return x.json(); })
          .then(function (res) { if (!res.ok) throw new Error(res.error); wrap.innerHTML = '<strong>Thanks! A volunteer will add it soon.</strong>'; })
          .catch(function (e) { btn.disabled = false; btn.textContent = 'Send'; err.textContent = 'Sorry, that didn’t send. Please try again.'; });
      });
    });
  };

  function ordinal(n) { var s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }
  KBR.ordinal = ordinal;
  var athleteHref = KBR.athleteHref = function (name) { return 'athletes.html?a=' + encodeURIComponent(name); };

  document.addEventListener('click', function (e) {
    var row = e.target.closest('[data-id]');
    if (row && KBR.data) { e.preventDefault(); KBR.openResult(row.getAttribute('data-id')); }
  });

  /* ---------------- header and footer ---------------- */
  var PAGES = [['records.html', 'Results'], ['rankings.html', 'Ranks'], ['calendar.html', 'Calendar'], ['lifts.html', 'Lift finder'], ['athletes.html', 'Hall of Fame'], ['about.html', 'About']];
  function header() {
    var here = location.pathname.split('/').pop() || 'index.html';
    var h = document.getElementById('site-header');
    if (!h) return;
    h.className = 'site-header';
    h.innerHTML = '<div class="wrap"><a class="brand" href="./">' + KBR.kb(0, '', 'Kettlebell Sport Records').replace('class="kb', 'class="kb kb-brand') +
      '<b>Kettlebell Sport<span>Results · Ranks · Records</span></b></a>' +
      '<button class="nav-toggle" type="button" aria-expanded="false" aria-controls="nav">Menu</button>' +
      '<nav class="nav" id="nav" aria-label="Main">' + PAGES.map(function (p) {
        return '<a href="' + p[0] + '"' + (here === p[0] ? ' aria-current="page"' : '') + '>' + p[1] + '</a>';
      }).join('') + '<a class="btn btn-gold btn-small" href="submit.html"' + (here === 'submit.html' ? ' aria-current="page"' : '') + '>Submit a result</a></nav></div>';
    var t = h.querySelector('.nav-toggle'), n = h.querySelector('.nav');
    t.addEventListener('click', function () { var o = n.classList.toggle('open'); t.setAttribute('aria-expanded', o); t.textContent = o ? 'Close' : 'Menu'; });
    var brandKb = h.querySelector('.brand .kb'); if (brandKb) { brandKb.style.fontSize = '0.9rem'; brandKb.querySelector('path:last-of-type').setAttribute('fill', '#f2b705'); }
  }
  function footer() {
    var f = document.getElementById('site-footer');
    if (!f) return;
    f.className = 'site-footer';
    f.innerHTML = '<div class="wrap"><div><h3>Kettlebell Sport Records</h3><p>An independent, volunteer-run home for kettlebell sport results from federations and countries around the world: competition and test sets, from the 10-minute classics to marathons.</p>' +
      '<p class="small">Results are submitted by lifters and coaches and checked by volunteers. Spotted a mistake? Use “Report a correction” on any result.</p></div>' +
      '<div><h3>Explore</h3><ul><li><a href="records.html">Find results</a></li><li><a href="records.html?nat=UK%20-%20England">England results</a></li><li><a href="rankings.html">Ranks</a></li><li><a href="calendar.html">Competition calendar</a></li><li><a href="lifts.html">Lift finder</a></li><li><a href="athletes.html">Hall of Fame</a></li><li><a href="submit.html">Submit a result</a></li></ul></div>' +
      '<div><h3>Follow</h3><ul><li><a href="' + CFG.facebook + '" rel="noopener">Facebook group</a></li><li><a href="' + CFG.instagram + '" rel="noopener">Instagram</a></li><li><a href="about.html">About</a></li><li><a href="privacy.html">Privacy</a></li><li><a href="contact.html">Contact</a></li></ul></div></div>';
  }
  KBR.loadingHTML = function (msg) { return '<div class="loading">' + KBR.kb(16) + (msg || 'Loading results…') + '</div>'; };

  function init() {
    if (KBR.qs('embed')) {
      // inside another site: links open in a new tab, not inside the frame
      document.body.classList.add('embed');
      var b = document.createElement('base'); b.target = '_blank'; document.head.appendChild(b);
    }
    var theme = KBR.qs('theme'); if (theme && /^[a-z]+$/.test(theme)) document.body.classList.add('theme-' + theme);
    header(); footer();
    var rid = KBR.qs('r');
    if (rid) KBR.load().then(function () { KBR.openResult(rid, false); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
