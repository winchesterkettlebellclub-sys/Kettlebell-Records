/* Hall of Fame (ranked athletes) and athlete profiles (athletes.html?a=Name). */
(function () {
  'use strict';
  var K = window.KBR, esc = K.esc;
  var root = document.getElementById('athletes');
  var name = K.qs('a');
  root.innerHTML = K.loadingHTML();
  K.load().then(function (D) { name ? profile(D, name) : hall(D); })
    .catch(function () { root.innerHTML = '<p class="muted">The results couldn’t load. Please refresh the page.</p>'; });

  function hall(D) {
    var tiers = {};
    D.ranked.forEach(function (a) { (tiers[a.top] = tiers[a.top] || []).push(a); });
    var order = K.RANK_ORDER.concat(Object.keys(tiers).filter(function (t) { return K.RANK_ORDER.indexOf(t) < 0; }));
    var html = '';
    order.forEach(function (t) {
      if (!tiers[t]) return;
      // alphabetical by surname within each rank, so nobody is put first
      var list = tiers[t].sort(function (a, b) { return a.name.split(' ').pop().localeCompare(b.name.split(' ').pop()); });
      html += '<div class="tier-head"><span class="tag tag-gold">' + esc(t) + '</span><h2>' + esc(K.RANKS[t] || t) + '</h2><span class="line"></span><span class="muted small">' + list.length + '</span></div>' +
        '<div class="hof">' + list.map(K.hofCard).join('') + '</div>';
    });
    root.innerHTML = html || '<p class="muted">No ranked athletes yet.</p>';
  }

  function profile(D, nm) {
    var key = nm.toLowerCase();
    var res = (D.byName[key] || []).slice();
    var a = D.rankedByName[key];
    var shown = res.length ? res[0].name : (a ? a.name : nm);
    document.title = shown + ' · Kettlebell Sport Records';
    var h1 = document.querySelector('.page-head h1'); if (h1) h1.textContent = shown;
    var lede = document.querySelector('.page-head p');
    if (!res.length && !a) { root.innerHTML = '<div class="card empty"><h3>No results for “' + esc(nm) + '” yet</h3><p class="muted"><a href="records.html?q=' + encodeURIComponent(nm) + '">Search the records</a> or <a href="submit.html">submit a result</a>.</p></div>'; return; }
    var nat = (res.find(function (r) { return r.nat; }) || a || {}).nat, club = (res.find(function (r) { return r.club; }) || a || {}).club;
    var nOwn = res.filter(function (r) { return !r.from; }).length;
    if (lede) lede.textContent = [K.nation(nat), club, nOwn + ' result' + (nOwn === 1 ? '' : 's')].filter(Boolean).join(' · ');

    // personal bests: best per lift + time + kettlebell
    var best = {};
    res.forEach(function (r) { var k = r.lift + '|' + (r.dur || '') + '|' + (r.kb || ''); if (!best[k] || r.score > best[k].score) best[k] = r; });
    var pbs = Object.keys(best).map(function (k) { return best[k]; }).sort(function (x, y) { return K.FAMILIES.indexOf(K.family(x)) - K.FAMILIES.indexOf(K.family(y)) || (x.dur || 0) - (y.dur || 0) || (y.kb || 0) - (x.kb || 0); });
    // category bests held
    var held = res.filter(function (r) {
      if (!K.trusted(r)) return false;
      var c = K.catKey(r), top = 0; D.results.forEach(function (x) { if (K.trusted(x) && K.catKey(x) === c && x.score > top) top = x.score; });
      return r.score >= top;
    });

    var html = '<div class="profile-head"><div class="hof-photo">' + (a && a.photo ? '<img src="' + esc(a.photo) + '" alt="">' : '<span class="initials">' + esc(K.initials(shown)) + '</span>' + K.kb(24)) + '</div><div>' +
      '<div class="tags" style="margin-bottom:.6rem">' + (a ? '<span class="tag tag-gold">' + esc(K.RANKS[a.top] || a.top) + '</span>' : '') +
      (held.length ? '<span class="tag tag-dark">★ Best in ' + held.length + ' categor' + (held.length === 1 ? 'y' : 'ies') + '</span>' : '') + '</div>' +
      '<p class="muted">Is this you? <a href="submit.html?name=' + encodeURIComponent(shown) + '">Add a result, certificate or photo</a>.</p></div></div>';
    if (a && a.certs && a.certs.length) {
      html += '<h2 style="margin-top:2rem">Certificates</h2><div class="certs">' + a.certs.map(function (c) {
        return '<a class="card cert" href="' + esc(c.img || '#') + '" target="_blank" rel="noopener">' + (c.img ? '<img src="' + esc(c.img) + '" alt="Certificate: ' + esc(c.note || c.label || c.rank) + '" loading="lazy">' : '') +
          '<strong>' + esc(c.label || c.rank) + '</strong><small class="muted">' + esc([c.fed, c.lift, c.year].filter(Boolean).join(' · ')) + '</small></a>';
      }).join('') + '</div>';
    }
    if (pbs.length) html += '<h2 style="margin-top:2rem">Personal bests</h2><div class="pb-grid">' + pbs.map(function (r) {
      return '<button type="button" class="card mini" data-id="' + r.id + '">' + K.kb(r.kb) + '<div><strong>' + esc(K.liftLabel(r)) + '</strong><small>' + esc([K.bellsLabel(r), r.year].filter(Boolean).join(' · ')) + '</small></div><b class="num">' + K.fmt(r.score) + '</b></button>';
    }).join('') + '</div>';
    var own = res.filter(function (r) { return !r.from; });
    if (own.length) html += '<h2 style="margin-top:2rem">Every result</h2><div class="rlist">' + own.sort(function (x, y) { return (y.year || 0) - (x.year || 0); }).map(function (r) { return K.rowHTML(r, null, { title: K.liftLabel(r), sub: [K.bellsLabel(r), K.where(r)].filter(Boolean).join(' · '), cat: false }); }).join('') + '</div>';
    root.innerHTML = html;
  }
})();
