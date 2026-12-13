/* Record finder: filter, sort and browse every result. State lives in the address bar, so any view can be shared. */
(function () {
  'use strict';
  var K = window.KBR, esc = K.esc;
  var root = document.getElementById('finder');
  if (!root) return;

  var KEYS = ['d', 'lift', 'dur', 'g', 'kb', 'bw', 'ag', 'agl', 'nat', 'set', 'fed', 'v', 'rat', 'flag', 'ut', 'q', 'view', 'sort', 'each'];
  var S = {}, shown = 50, D;
  var locked = (K.qs('lock') || '').split(',').filter(Boolean);

  function readState() {
    var p = new URLSearchParams(location.search);
    S = {}; KEYS.forEach(function (k) { var v = p.get(k); if (v != null && v !== '') S[k] = v; });
    S.view = S.view || 'records'; S.sort = S.sort === 'ikmf' || !S.sort ? 'score' : S.sort;
  }
  function writeState() {
    var p = new URLSearchParams(location.search);
    KEYS.forEach(function (k) {
      var v = S[k];
      if (v == null || v === '' || (k === 'view' && v === 'records') || (k === 'sort' && v === 'score')) p.delete(k); else p.set(k, v);
    });
    p.delete('r');
    history.replaceState(null, '', location.pathname + (p.toString() ? '?' + p : ''));
  }

  /* ---------- filtering ---------- */
  var UK = /^UK - |^United Kingdom$/;
  function test(r, skip) {
    if (S.d && skip !== 'd' && K.family(r) !== S.d) return false;
    // the discipline bar counts ignore the chosen lift and time, which reset when the discipline changes
    if (S.lift && skip !== 'lift' && skip !== 'd' && r.lift !== S.lift) return false;
    if (S.dur && skip !== 'dur' && skip !== 'd' && String(r.dur || '') !== S.dur) return false;
    if (S.g && skip !== 'g' && r.g !== S.g) return false;
    if (S.kb && skip !== 'kb' && String(r.kb || '') !== S.kb) return false;
    if (S.bw && skip !== 'bw' && bwKey(r) !== S.bw) return false;
    if (S.ag && skip !== 'ag' && r.ag !== S.ag) return false;
    if (S.agl && skip !== 'agl' && r.agl !== S.agl) return false;
    if (S.nat && skip !== 'nat') { if (S.nat === 'UK') { if (!UK.test(r.nat || '')) return false; } else if (r.nat !== S.nat) return false; }
    if (S.set && skip !== 'set') { if (S.set === 'test' ? !K.isTest(r) : K.isTest(r)) return false; }
    if (S.fed && skip !== 'fed' && r.fed !== S.fed) return false;
    if (S.v && !r.video) return false;
    if (S.rat && !r.rat) return false;
    if (!S.flag && r.flags && S.view === 'records') return false;
    if (!S.ut && skip !== 'ut' && K.unverified(r)) return false;
    if (S.q && skip !== 'q') {
      var hay = (r.name + ' ' + (r.club || '') + ' ' + (r.comp || '') + ' ' + (r.nat || '') + ' ' + (r.coach || '') + ' ' + r.year + ' ' + K.liftName(r)).toLowerCase();
      if (!S.q.toLowerCase().split(/\s+/).every(function (w) { return hay.indexOf(w) > -1; })) return false;
    }
    return true;
  }
  function bwKey(r) { return r.bw ? (r.bwop || '=') + r.bw : ''; }
  function facet(key, valueOf) {
    var c = {};
    D.results.forEach(function (r) { if (!test(r, key)) return; var v = valueOf(r); if (v === '' || v == null) return; c[v] = (c[v] || 0) + 1; });
    return c;
  }

  /* ---------- controls ---------- */
  function chipGroup(key, opts, label) {
    // opts: [[value, text, count]]
    if (locked.indexOf(key) > -1) return '';
    return '<div><h3>' + label + '</h3><div class="chips" role="group" aria-label="' + label + '">' +
      opts.map(function (o) {
        var on = String(S[key] || '') === String(o[0]);
        return '<button type="button" class="chip" data-set="' + key + '" data-val="' + esc(o[0]) + '" aria-pressed="' + on + '">' + o[1] + (o[2] != null ? ' <span class="count">' + o[2] + '</span>' : '') + '</button>';
      }).join('') + '</div></div>';
  }
  function select(key, opts, label, any) {
    if (locked.indexOf(key) > -1) return '';
    return '<label class="field"><span>' + label + '</span><select data-sel="' + key + '"><option value="">' + (any || 'Any') + '</option>' +
      opts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(S[key] || '') === String(o[0]) ? ' selected' : '') + '>' + esc(o[1]) + (o[2] != null ? ' (' + o[2] + ')' : '') + '</option>'; }).join('') + '</select></label>';
  }
  function sortedEntries(c, fn) { return Object.keys(c).sort(fn).map(function (k) { return [k, k, c[k]]; }); }

  function renderFilters() {
    var html = '';
    // lift variant within a discipline
    if (S.d) {
      var lc = facet('lift', function (r) { return r.lift; });
      var codes = Object.keys(K.LIFT).filter(function (c) { return K.LIFT[c][1] === S.d && lc[c]; });
      if (codes.length > 1) html += chipGroup('lift', [['', 'All', null]].concat(codes.map(function (c) { return [c, K.LIFT[c][0], lc[c]]; })), 'Lift');
    }
    var dc = facet('dur', function (r) { return r.dur || ''; });
    var durs = Object.keys(dc).map(Number).sort(function (a, b) { return a - b; });
    if (durs.length) html += chipGroup('dur', [['', 'Any', null]].concat(durs.map(function (d) { return [d, d >= 120 && d % 60 === 0 ? d / 60 + 'h' : d + "'", dc[d]]; })), 'Time');
    var gc = facet('g', function (r) { return r.g; });
    html += chipGroup('g', [['', 'All', null], ['F', 'Women', gc.F || 0], ['M', 'Men', gc.M || 0]], 'Gender');
    var kc = facet('kb', function (r) { return r.kb || ''; });
    var kbs = Object.keys(kc).map(Number).sort(function (a, b) { return a - b; });
    if (locked.indexOf('kb') < 0) html += '<div><h3>Kettlebell</h3><div class="kb-pick" role="group" aria-label="Kettlebell weight">' +
      kbs.map(function (k) { return '<button type="button" data-set="kb" data-val="' + k + '" aria-pressed="' + (S.kb === String(k)) + '" title="' + k + 'kg (' + kc[k] + ')">' + K.kb(k) + '</button>'; }).join('') + '</div></div>';
    var ac = facet('ag', function (r) { return r.ag; });
    html += chipGroup('ag', [['', 'All', null], ['Open', 'Open', ac.Open || 0], ['Vet', 'Veteran', ac.Vet || 0], ['Junior', 'Junior', ac.Junior || 0]], 'Age group');
    var html2 = '';
    if (S.ag && S.ag !== 'Open') {
      var alc = facet('agl', function (r) { return r.agl; });
      html2 += select('agl', sortedEntries(alc, function (a, b) { return (parseInt(a.replace(/\D/g, '')) || 0) - (parseInt(b.replace(/\D/g, '')) || 0); }), 'Age band');
    }
    var bc = facet('bw', bwKey);
    html2 += select('bw', Object.keys(bc).sort(function (a, b) { return parseFloat(a.slice(1)) - parseFloat(b.slice(1)) || a.localeCompare(b); })
      .map(function (k) { var op = k[0], v = k.slice(1); return [k, op === '<' ? 'Under ' + v + 'kg' : op === '>' ? 'Over ' + v + 'kg' : v + 'kg (actual bodyweight)', bc[k]]; }), 'Bodyweight class');
    var nc = facet('nat', function (r) { return r.nat || ''; });
    var ukN = Object.keys(nc).filter(function (k) { return UK.test(k); }).reduce(function (s, k) { return s + nc[k]; }, 0);
    html2 += select('nat', [['UK', 'United Kingdom (all)', ukN]].concat(sortedEntries(nc, function (a, b) { return a.localeCompare(b); }).map(function (o) { return [o[0], K.nation(o[0]), o[2]]; })), 'Country', 'Every country');
    var fc = facet('fed', function (r) { return r.fed || ''; });
    html2 += select('fed', sortedEntries(fc, function (a, b) { return fc[b] - fc[a]; }), 'Federation / rules');
    html += html2 ? '<div class="fgrid" style="grid-template-columns:1fr">' + html2 + '</div>' : '';
    var sc = { comp: 0, test: 0 }; D.results.forEach(function (r) { if (test(r, 'set')) sc[K.isTest(r) ? 'test' : 'comp']++; });
    html += chipGroup('set', [['', 'Both', null], ['comp', 'Competition', sc.comp], ['test', 'Test set', sc.test]], 'Set');
    html += '<div style="display:grid;gap:.5rem"><label class="check"><input type="checkbox" data-tog="v"' + (S.v ? ' checked' : '') + '> With video only</label>' +
      '<label class="check"><input type="checkbox" data-tog="rat"' + (S.rat ? ' checked' : '') + '> Ratified results only</label>' +
      '<label class="check"><input type="checkbox" data-tog="ut"' + (S.ut ? ' checked' : '') + '> Include test sets without video <span class="count muted">(' + D.results.filter(function (r) { return K.unverified(r) && test(r, 'ut'); }).length + ')</span></label>' +
      (D.results.some(function (r) { return r.flags; }) ? '<label class="check"><input type="checkbox" data-tog="flag"' + (S.flag ? ' checked' : '') + '> Include results awaiting checks</label>' : '') + '</div>' +
      '<button type="button" class="btn btn-ghost btn-small" data-reset>Clear all filters</button>';
    root.querySelector('#filters-body').innerHTML = html;
  }

  function renderDiscBar() {
    var dc = facet('d', function (r) { return K.family(r); });
    var opts = [['', 'All lifts']].concat(K.FAMILIES.filter(function (f) { return dc[f]; }).map(function (f) { return [f, f]; }));
    root.querySelector('#disc-bar').innerHTML = opts.map(function (o) {
      return '<button type="button" class="chip chip-lg" data-set="d" data-val="' + o[0] + '" aria-pressed="' + (String(S.d || '') === o[0]) + '">' + o[1] + (o[0] ? ' <span class="count">' + dc[o[0]] + '</span>' : '') + '</button>';
    }).join('');
  }

  /* ---------- results ---------- */
  var FAM_ORDER = {}; K.FAMILIES.forEach(function (f, i) { FAM_ORDER[f] = i; });
  var LIFT_ORDER = {}; Object.keys(K.LIFT).forEach(function (c, i) { LIFT_ORDER[c] = i; });
  function bwNum(r) { return r.bw ? (r.bwop === '<' ? r.bw - .5 : r.bwop === '>' ? r.bw + 500 : r.bw + 1000) : 9999; }

  // the classic 10-minute set first, then 12, then the sprints, then the long sets
  function durRank(d) { return d === 10 ? 0 : d === 12 ? 1 : d === 5 ? 2 : (d || 0) + 3; }
  function computeRecords(list) {
    var best = {};
    list.forEach(function (r) { var k = K.catKey(r); if (!best[k] || r.score > best[k].score || (r.score === best[k].score && (r.year || 0) < (best[k].year || 0))) best[k] = r; });
    var count = {}; list.forEach(function (r) { var k = K.catKey(r); count[k] = (count[k] || 0) + 1; });
    var out = Object.keys(best).map(function (k) { var r = best[k]; return { r: r, n: count[k] }; });
    out.sort(function (a, b) {
      a = a.r; b = b.r;
      return (FAM_ORDER[K.family(a)] - FAM_ORDER[K.family(b)]) || (LIFT_ORDER[a.lift] - LIFT_ORDER[b.lift]) || ((a.dur || 0) - (b.dur || 0)) ||
        (a.g < b.g ? -1 : a.g > b.g ? 1 : 0) || ((b.kb || 0) - (a.kb || 0)) || (bwNum(a) - bwNum(b)) || String(a.agl).localeCompare(String(b.agl));
    });
    return out;
  }
  function sortList(list) {
    var by = S.sort;
    var f = by === 'reps' ? function (a, b) { return b.score - a.score; } :
      by === 'new' ? function (a, b) { return (b.year || 0) - (a.year || 0) || String(b.added || '').localeCompare(String(a.added || '')); } :
      by === 'name' ? function (a, b) { return a.name.localeCompare(b.name); } :
      // the default: IKMF points, so a heavier kettlebell ranks above more reps on a lighter one
      function (a, b) { return K.rankValue(b) - K.rankValue(a) || b.score - a.score; };
    list = list.slice().sort(f);
    if (S.each !== 'all' && ranked()) {
      // best result per lifter per lift, so one prolific lifter doesn't fill the table
      var seen = {};
      list = list.filter(function (r) { var k = r.name.toLowerCase() + '|' + r.lift + '|' + (r.dur || ''); if (seen[k]) return false; seen[k] = 1; return true; });
    }
    return list;
  }
  function ranked() { return S.sort === 'score' || S.sort === 'reps'; }

  function renderResults() {
    var list = D.results.filter(function (r) { return test(r); });
    var out = root.querySelector('#results');
    var head = root.querySelector('#count');
    var html = '';
    if (!list.length) {
      head.innerHTML = '';
      out.innerHTML = '<div class="card empty">' + K.kb(0) + '<h3>No results match</h3><p class="muted">Try removing a filter, or be the first: <a href="submit.html">submit a result</a>.</p></div>';
      return;
    }
    if (S.view === 'records') {
      var recs = computeRecords(list);
      head.innerHTML = '<b>' + recs.length.toLocaleString('en-GB') + '</b> categor' + (recs.length === 1 ? 'y' : 'ies') + ', best result in each, from ' + list.length.toLocaleString('en-GB') + ' results. A category is the same lift, time, kettlebell, gender, bodyweight class and age group.';
      var lastHead = '';
      recs.slice(0, shown).forEach(function (o) {
        var r = o.r, h = K.liftLabel(r) + ' · ' + K.gLabel(r.g, true);
        if (h !== lastHead) { html += '<div class="group-head"><h3>' + esc(h) + '</h3></div>'; lastHead = h; }
        var cat = [K.bellsLabel(r), r.bw ? K.bwLabel(r).replace(/^./, function (c) { return c.toUpperCase(); }) : 'Any bodyweight', r.agl].filter(Boolean).join(' · ');
        var sub = [K.nation(r.nat), K.where(r)].filter(Boolean).join(' · ') + (o.n > 1 ? ' · best of ' + o.n : '');
        html += K.rowHTML(r, null, { sub: cat + ' — ' + sub, cat: false });
      });
      if (recs.length > shown) html += '<div class="more"><button type="button" class="btn btn-dark" data-more>Show more categories (' + (recs.length - shown) + ' left)</button></div>';
    } else {
      var sorted = sortList(list);
      head.innerHTML = '<b>' + sorted.length.toLocaleString('en-GB') + '</b> result' + (sorted.length === 1 ? '' : 's') +
        (S.each !== 'all' && ranked() ? ' (best per lifter for each lift; <button type="button" class="linkish" data-set="each" data-val="all">show every result</button>)' : '') +
        (S.sort === 'score' ? '. Ranked by IKMF points (reps × the kettlebell’s IKMF coefficient), so a heavier kettlebell counts for more.' : S.sort === 'reps' ? '. Ranked by reps alone, whatever the kettlebell.' : '.');
      var numbered = ranked();
      if (ranked() && !(S.lift && S.dur)) {
        // raw reps only compare within the same lift and time: one leaderboard per lift and time
        var groups = {}, order = [];
        sorted.forEach(function (r) { var k = r.lift + '|' + (r.dur || ''); if (!groups[k]) { groups[k] = []; order.push(k); } groups[k].push(r); });
        order.sort(function (a, b) { var x = groups[a][0], y = groups[b][0]; return (FAM_ORDER[K.family(x)] - FAM_ORDER[K.family(y)]) || (LIFT_ORDER[x.lift] - LIFT_ORDER[y.lift]) || (durRank(x.dur) - durRank(y.dur)); });
        var left = shown;
        order.forEach(function (k) {
          if (left <= 0) return;
          var g = groups[k];
          html += '<div class="group-head"><h3>' + esc(K.liftLabel(g[0])) + '</h3><span>' + g.length + ' result' + (g.length === 1 ? '' : 's') + '</span></div>';
          g.slice(0, left).forEach(function (r, i) { html += K.rowHTML(r, i + 1, { showIkmf: S.sort === 'score' }); });
          left -= g.length;
        });
      } else sorted.slice(0, shown).forEach(function (r, i) { html += K.rowHTML(r, numbered ? i + 1 : '', { showIkmf: S.sort === 'score' }); });
      if (sorted.length > shown) html += '<div class="more"><button type="button" class="btn btn-dark" data-more>Show more (' + (sorted.length - shown) + ' left)</button></div>';
    }
    out.innerHTML = '<div class="rlist">' + html + '</div>';
  }

  function renderActive() {
    var labels = { d: 0, lift: function (v) { return K.LIFT[v] ? K.LIFT[v][0] : v; }, dur: function (v) { return v + ' minutes'; }, g: function (v) { return K.gLabel(v, true); },
      kb: function (v) { return v + 'kg'; }, bw: function (v) { return (v[0] === '<' ? 'Under ' : v[0] === '>' ? 'Over ' : '') + v.slice(1) + 'kg'; },
      ag: function (v) { return v === 'Vet' ? 'Veteran' : v; }, agl: 1, nat: function (v) { return v === 'UK' ? 'United Kingdom' : K.nation(v); },
      set: function (v) { return v === 'test' ? 'Test sets' : 'Competition'; }, fed: 1, v: function () { return 'With video'; }, rat: function () { return 'Ratified'; }, q: function (v) { return '“' + v + '”'; } };
    var html = '', n = 0;
    Object.keys(labels).forEach(function (k) {
      if (!labels[k] || !S[k] || locked.indexOf(k) > -1) return;
      var f = labels[k], t = typeof f === 'function' ? f(S[k]) : S[k];
      n++; html += '<button type="button" class="chip" data-clear="' + k + '">' + esc(t) + ' ✕</button>';
    });
    root.querySelector('#active').innerHTML = html;
    var sf = root.querySelector('.show-filters'); if (sf) sf.textContent = 'Filters' + (n ? ' (' + n + ')' : '');
  }

  function renderToolbar() {
    root.querySelectorAll('[data-view]').forEach(function (b) { b.setAttribute('aria-pressed', S.view === b.getAttribute('data-view')); });
    var sortSel = root.querySelector('#sort');
    sortSel.value = S.sort; sortSel.closest('label').style.display = S.view === 'records' ? 'none' : '';
    var q = root.querySelector('#q'); if (document.activeElement !== q) q.value = S.q || '';
  }

  function render(keepShown) {
    if (!keepShown) shown = 50;
    renderDiscBar(); renderFilters(); renderActive(); renderToolbar(); renderResults();
    writeState();
    if (window.parent !== window) try { window.parent.postMessage({ kbrHeight: document.documentElement.scrollHeight }, '*'); } catch (e) {}
  }

  /* ---------- events ---------- */
  root.addEventListener('click', function (e) {
    var b = e.target.closest('[data-set]');
    if (b) {
      var k = b.getAttribute('data-set'), v = b.getAttribute('data-val');
      S[k] = (S[k] === v || v === '') ? '' : v;
      if (k === 'd') { S.lift = ''; S.dur = ''; S.kb = ''; }
      if (k === 'ag') S.agl = '';
      if (k === 'each') S.each = 'all';
      render(); return;
    }
    var c = e.target.closest('[data-clear]');
    if (c) { S[c.getAttribute('data-clear')] = ''; render(); return; }
    if (e.target.closest('[data-reset]')) { var keep = { view: S.view, sort: S.sort }; locked.forEach(function (k) { keep[k] = S[k]; }); S = keep; render(); return; }
    if (e.target.closest('[data-more]')) { shown += 100; render(true); return; }
    var vb = e.target.closest('[data-view]');
    if (vb) { S.view = vb.getAttribute('data-view'); render(); return; }
    if (e.target.closest('.show-filters')) { root.querySelector('.filters').classList.add('open'); document.body.style.overflow = 'hidden'; return; }
    if (e.target.closest('[data-close-filters]')) { root.querySelector('.filters').classList.remove('open'); document.body.style.overflow = ''; return; }
  });
  root.addEventListener('change', function (e) {
    var s = e.target.getAttribute('data-sel');
    if (s) { S[s] = e.target.value; render(); return; }
    var t = e.target.getAttribute('data-tog');
    if (t) { S[t] = e.target.checked ? '1' : ''; render(); return; }
    if (e.target.id === 'sort') { S.sort = e.target.value; render(); }
  });
  var qt;
  root.querySelector('#q').addEventListener('input', function (e) { clearTimeout(qt); qt = setTimeout(function () { S.q = e.target.value.trim(); render(); }, 180); });

  readState();
  root.querySelector('#results').innerHTML = K.loadingHTML();
  K.load().then(function (data) {
    D = data;
    var m = document.getElementById('updated');
    if (m && D.meta && D.meta.updated) m.textContent = 'Updated ' + new Date(D.meta.updated.replace('Z', ':00Z')).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    render();
  }).catch(function (err) {
    root.querySelector('#results').innerHTML = '<div class="card empty"><h3>The results couldn’t load</h3><p class="muted">Please refresh the page. (' + esc(err.message) + ')</p></div>';
  });
})();
