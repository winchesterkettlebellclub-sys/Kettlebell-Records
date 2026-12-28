/* Record finder: filter, sort and browse every result. State lives in the address bar, so any view can be shared. */
(function () {
  'use strict';
  var K = window.KBR, esc = K.esc;
  var root = document.getElementById('finder');
  if (!root) return;

  var KEYS = ['d', 'lift', 'bells', 'dur', 'g', 'kb', 'bw', 'ag', 'agl', 'nat', 'set', 'fed', 'v', 'rat', 'rec', 'flag', 'ut', 'q', 'sort', 'each'];
  var S = {}, shown = 50, D;
  var locked = (K.qs('lock') || '').split(',').filter(Boolean);

  function readState() {
    var p = new URLSearchParams(location.search);
    S = {}; KEYS.forEach(function (k) { var v = p.get(k); if (v != null && v !== '') S[k] = v; });
    // The leaderboard ranks by IKMF points. Only the home page's "every video" link asks for newest first.
    S.sort = S.sort === 'new' ? 'new' : 'score';
  }
  function writeState() {
    var p = new URLSearchParams(location.search);
    KEYS.forEach(function (k) {
      var v = S[k];
      if (v == null || v === '' || (k === 'sort' && v === 'score')) p.delete(k); else p.set(k, v);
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
    if (!S.flag && r.flags) return false;
    // a biathlon's jerk and snatch halves show only when looking at jerk or snatch, not beside the biathlon itself
    if (r.from && skip !== 'd' && S.d !== 'Jerk' && S.d !== 'Snatch') return false;
    if (S.bells && skip !== 'bells' && String((K.LIFT[r.lift] || [])[2]) !== S.bells) return false;
    if (!S.ut && skip !== 'ut' && K.unverified(r)) return false;
    if (S.q && skip !== 'q') {
      var hay = (r.name + ' ' + (r.club || '') + ' ' + (r.comp || '') + ' ' + (r.nat || '') + ' ' + (r.coach || '') + ' ' + r.year + ' ' + K.liftName(r)).toLowerCase();
      if (!S.q.toLowerCase().split(/\s+/).every(function (w) { return hay.indexOf(w) > -1; })) return false;
    }
    return true;
  }
  function bwKey(r) { return r.bw ? (r.bwop || '=') + r.bw : ''; }
  function facet(key, valueOf) {
    var c = {}, seen = {};
    D.results.forEach(function (r) {
      if (!test(r, key)) return; var v = valueOf(r); if (v === '' || v == null) return;
      // PBs only: a lifter counts once per lift, time and kettlebell, so the numbers match the list
      if (pbsOnly()) { var k = v + '|' + pbKey(r); if (seen[k]) return; seen[k] = 1; }
      c[v] = (c[v] || 0) + 1;
    });
    return c;
  }
  // "PBs only" (the default) keeps each lifter's best result per lift, time and kettlebell weight. Category bests have their own rule.
  function pbsOnly() { return S.each !== 'all' && !S.rec; }
  function pbKey(r) { return r.name.toLowerCase() + '|' + r.lift + '|' + (r.dur || '') + '|' + (r.kb || ''); }
  function better(a, b) { return K.rankValue(b) - K.rankValue(a) || b.score - a.score; }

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
    var gc = facet('g', function (r) { return r.g; });
    html += chipGroup('g', [['', 'All', null], ['F', 'Women', gc.F || 0], ['M', 'Men', gc.M || 0]], 'Gender');
    var dc0 = facet('d', function (r) { return K.family(r); });
    html += chipGroup('d', [['', 'All', null]].concat(K.FAMILIES.filter(function (f) { return dc0[f]; }).map(function (f) { return [f, f, dc0[f]]; })), 'Lift');
    // the versions of the chosen lift (one arm, double...)
    if (S.d) {
      var lc = facet('lift', function (r) { return r.lift; });
      var codes = Object.keys(K.LIFT).filter(function (c) { return K.LIFT[c][1] === S.d && lc[c]; });
      if (codes.length > 1) html += chipGroup('lift', [['', 'All', null]].concat(codes.map(function (c) { return [c, K.LIFT[c][0], lc[c]]; })), 'Type of ' + S.d.toLowerCase());
    }
    var bc0 = facet('bells', function (r) { return (K.LIFT[r.lift] || [])[2]; });
    if (bc0[1] && bc0[2]) html += chipGroup('bells', [['', 'Both', null], ['1', 'One bell', bc0[1]], ['2', 'Two bells', bc0[2]]], 'Bells');
    var dc = facet('dur', function (r) { return r.dur || ''; });
    var durs = Object.keys(dc).map(Number).sort(function (a, b) { return a - b; });
    if (durs.length) html += chipGroup('dur', [['', 'Any', null]].concat(durs.map(function (d) { return [d, d >= 120 && d % 60 === 0 ? d / 60 + 'h' : d + "'", dc[d]]; })), 'Time');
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
    var sc = facet('set', function (r) { return K.isTest(r) ? 'test' : 'comp'; });
    html += chipGroup('set', [['', 'Both', null], ['comp', 'Competition', sc.comp || 0], ['test', 'Test set', sc.test || 0]], 'Set');
    if (!S.rec) html += chipGroup('each', [['', 'PBs only', null], ['all', 'All results', null]], 'Results per lifter');
    html += '<div style="display:grid;gap:.5rem"><label class="check"><input type="checkbox" data-tog="rec"' + (S.rec ? ' checked' : '') + '> ★ Category bests only</label>' +
      '<label class="check"><input type="checkbox" data-tog="v"' + (S.v ? ' checked' : '') + '> With video only</label>' +
      '<label class="check"><input type="checkbox" data-tog="rat"' + (S.rat ? ' checked' : '') + '> Ratified results only</label>' +
      '<label class="check"><input type="checkbox" data-tog="ut"' + (S.ut ? ' checked' : '') + '> Include test sets without video <span class="count muted">(' + D.results.filter(function (r) { return K.unverified(r) && test(r, 'ut'); }).length + ')</span></label>' +
      (D.results.some(function (r) { return r.flags; }) ? '<label class="check"><input type="checkbox" data-tog="flag"' + (S.flag ? ' checked' : '') + '> Include results awaiting checks</label>' : '') + '</div>' +
      '<button type="button" class="btn btn-ghost btn-small" data-reset>Clear all filters</button>';
    root.querySelector('#filters-body').innerHTML = html;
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
      better;
    list = list.slice();
    if (pbsOnly()) {
      // so one prolific lifter doesn't fill the table
      var seen = {};
      list = list.sort(better).filter(function (r) { var k = pbKey(r); if (seen[k]) return false; seen[k] = 1; return true; });
    }
    return list.sort(f);
  }

  /* One list, ranked by IKMF points (see KBR.rankValue), highest first: longer sets naturally rank high.
     The best result in each category is tagged ★ Category best. */
  function renderResults() {
    var list = D.results.filter(function (r) { return test(r); });
    var out = root.querySelector('#results');
    var head = root.querySelector('#count');
    if (!list.length) {
      head.innerHTML = '';
      out.innerHTML = '<div class="card empty">' + K.kb(0) + '<h3>No results match</h3><p class="muted">Try removing a filter, or be the first: <a href="submit.html">submit a result</a>.</p></div>';
      return;
    }
    // best in each category among the results shown (with a country chosen: that country's best)
    var recIds = {};
    computeRecords(list.filter(K.trusted)).forEach(function (o) { recIds[o.r.id] = 1; });
    if (S.rec) list = list.filter(function (r) { return recIds[r.id]; });
    var sorted = sortList(list);
    var html = '', newest = S.sort === 'new';
    head.innerHTML = '<b>' + sorted.length.toLocaleString('en-GB') + '</b> result' + (sorted.length === 1 ? '' : 's');
    sorted.slice(0, shown).forEach(function (r, i) { html += K.rowHTML(r, newest ? '' : i + 1, { showIkmf: !newest, record: !!recIds[r.id] }); });
    if (sorted.length > shown) html += '<div class="more"><button type="button" class="btn btn-dark" data-more>Show more (' + (sorted.length - shown) + ' left)</button></div>';
    out.innerHTML = '<div class="rlist">' + html + '</div>';
  }

  function renderActive() {
    var labels = { g: function (v) { return K.gLabel(v, true); }, d: 1, lift: function (v) { return K.LIFT[v] ? K.LIFT[v][0] : v; }, dur: function (v) { return v + ' minutes'; },
      bells: function (v) { return v === '1' ? 'One bell' : 'Two bells'; }, rec: function () { return 'Category bests only'; },
      kb: function (v) { return v + 'kg'; }, bw: function (v) { return (v[0] === '<' ? 'Under ' : v[0] === '>' ? 'Over ' : '') + v.slice(1) + 'kg'; },
      ag: function (v) { return v === 'Vet' ? 'Veteran' : v; }, agl: 1, nat: function (v) { return v === 'UK' ? 'United Kingdom' : K.nation(v); },
      set: function (v) { return v === 'test' ? 'Test sets' : 'Competition'; }, fed: 1, v: function () { return 'With video'; }, rat: function () { return 'Ratified'; }, ut: function () { return 'Test sets without video too'; }, flag: function () { return 'Results awaiting checks too'; }, each: function () { return 'All results per lifter'; }, q: function (v) { return '“' + v + '”'; } };
    var html = '';
    Object.keys(labels).forEach(function (k) {
      if (!labels[k] || !S[k] || locked.indexOf(k) > -1) return;
      var f = labels[k], t = typeof f === 'function' ? f(S[k]) : S[k];
      html += '<button type="button" class="chip" data-clear="' + k + '">' + esc(t) + ' ✕</button>';
    });
    if (S.sort === 'new') html += '<button type="button" class="chip" data-set="sort" data-val="score">Newest first ✕</button>';
    if ((html.match(/<button/g) || []).length > 1) html += '<button type="button" class="linkish small" data-reset>Clear all</button>';
    root.querySelector('#active').innerHTML = html;
  }

  /* The Filter button opens and closes the filter panel: beside the list on a computer, over the screen on a phone. */
  var panel = false;
  var NOT_FILTERS = { sort: 1, q: 1 };
  function filterCount() { return KEYS.filter(function (k) { return S[k] && !NOT_FILTERS[k] && locked.indexOf(k) < 0; }).length; }
  function renderFilterButton() {
    var n = filterCount(), f = root.querySelector('#filter-btn');
    f.textContent = 'Filter' + (n ? ' (' + n + ')' : '');
    f.setAttribute('aria-expanded', String(panel));
    root.querySelector('#finder-grid').classList.toggle('filtering', panel);
  }
  function openSheet(open) {   // on a phone the filters cover the screen
    root.querySelector('.filters').classList.toggle('open', open);
    document.body.style.overflow = open && window.matchMedia('(max-width: 960px)').matches ? 'hidden' : '';
  }
  function clearAll(sort) { var keep = { sort: sort }; locked.forEach(function (k) { keep[k] = S[k]; }); S = keep; }
  function renderToolbar() {
    renderFilterButton();
    var q = root.querySelector('#q'); if (document.activeElement !== q) q.value = S.q || '';
  }

  function render(keepShown) {
    if (!keepShown) shown = 50;
    renderFilters(); renderActive(); renderToolbar(); renderResults();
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
      if (k === 'sort') S.sort = v;
      render(); return;
    }
    if (e.target.closest('[data-ikmf]')) { document.getElementById('ikmf-why').showModal(); return; }
    var c = e.target.closest('[data-clear]');
    if (c) { S[c.getAttribute('data-clear')] = ''; render(); return; }
    if (e.target.closest('[data-reset]')) { clearAll('score'); render(); return; }
    if (e.target.closest('[data-more]')) { shown += 100; render(true); return; }
    if (e.target.closest('#filter-btn')) { panel = !panel; openSheet(panel); renderFilterButton(); return; }
    if (e.target.closest('[data-close-filters]')) { panel = false; openSheet(false); renderFilterButton(); root.querySelector('#filter-btn').focus({ preventScroll: true }); window.scrollTo(0, 0); return; }
  });
  root.addEventListener('change', function (e) {
    var s = e.target.getAttribute('data-sel');
    if (s) { S[s] = e.target.value; render(); return; }
    var t = e.target.getAttribute('data-tog');
    if (t) { S[t] = e.target.checked ? '1' : ''; render(); return; }
  });
  var why = document.getElementById('ikmf-why');
  why.addEventListener('click', function (e) { if (e.target === why || e.target.closest('.rk-dclose')) why.close(); });
  var qt;
  root.querySelector('#q').addEventListener('input', function (e) { clearTimeout(qt); qt = setTimeout(function () { S.q = e.target.value.trim(); render(); }, 180); });

  readState();
  // a link that carries filters opens with the panel showing, where there's room for it beside the list
  panel = filterCount() > 0 && !window.matchMedia('(max-width: 960px)').matches;
  root.querySelector('#results').innerHTML = K.loadingHTML();
  K.load().then(function (data) {
    D = data;
    render();
  }).catch(function (err) {
    root.querySelector('#results').innerHTML = '<div class="card empty"><h3>The results couldn’t load</h3><p class="muted">Please refresh the page. (' + esc(err.message) + ')</p></div>';
  });
})();
