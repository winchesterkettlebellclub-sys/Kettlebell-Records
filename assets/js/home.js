/* Home page: stats, featured lift rotation, discipline tiles, recently added, hall of fame strip. */
(function () {
  'use strict';
  var K = window.KBR, esc = K.esc;

  K.load().then(function (D) {
    // a biathlon's jerk and snatch halves aren't separate results here
    var trusted = D.results.filter(function (r) { return K.trusted(r) && !r.from; });
    stats(D);
    tiles(trusted);
    featured(trusted);
    recent(trusted);
    hall(D);
    countries(trusted);
  }).catch(function () {
    var f = document.getElementById('featured'); if (f) f.innerHTML = '<p class="muted">The results couldn’t load. Please refresh the page.</p>';
  });

  function stats(D) {
    var names = {}, nats = {}, vids = 0;
    var own = D.results.filter(function (r) { return !r.from; });
    own.forEach(function (r) { names[r.name.toLowerCase()] = 1; if (r.nat) nats[r.nat.replace(/^UK - .*/, 'UK')] = 1; if (r.video) vids++; });
    var el = document.getElementById('stats');
    el.innerHTML = [[own.length, 'results'], [Object.keys(names).length, 'lifters'], [Object.keys(nats).length, 'countries'], [vids, 'videos']]
      .map(function (s) { return '<div class="stat"><b class="num">' + s[0].toLocaleString('en-GB') + '</b><span>' + s[1] + '</span></div>'; }).join('');
  }

  function tiles(list) {
    var c = {}, kb = {};
    list.forEach(function (r) { var f = K.family(r); c[f] = (c[f] || 0) + 1; });
    var colours = { 'Long Cycle': 32, 'Jerk': 24, 'Snatch': 16, 'Biathlon': 28, 'Half Snatch': 20, 'Pentathlon': 12, 'Push Press': 8, 'Marathlon': 20 };
    document.getElementById('tiles').innerHTML = K.FAMILIES.filter(function (f) { return c[f]; }).map(function (f) {
      return '<a class="card tile" href="records.html?d=' + encodeURIComponent(f) + '"><strong>' + esc(f) + '</strong><span>' + c[f].toLocaleString('en-GB') + ' results</span>' + K.kb(colours[f], '', '') + '</a>';
    }).join('') + '<a class="card tile" href="records.html?sort=new"><strong>Latest</strong><span>Newest results first</span>' + K.kb(0) + '</a>';
  }

  /* Featured lift: every lifter with a video gets an equal turn, however many results they have.
     Lifters are shuffled, then each turn shows one of that lifter's videos at random. */
  function featured(list) {
    var box = document.getElementById('featured');
    var by = {};
    list.forEach(function (r) { if (!r.video) return; var k = r.name.toLowerCase(); (by[k] = by[k] || []).push(r); });
    var pick = function (k) { var v = by[k], yt = v.filter(function (r) { return r.yt; }); return K.shuffle(yt.length ? yt : v)[0]; };
    var all = Object.keys(by).map(pick);
    // lifters whose video plays on the page come first, then the rest (Instagram, Facebook), each group shuffled
    var deck = K.shuffle(all.filter(function (r) { return r.yt; })).concat(K.shuffle(all.filter(function (r) { return !r.yt; })));
    if (!deck.length) { box.parentNode.parentNode.style.display = 'none'; return; }
    var i = 0, timer = null, paused = false;
    var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

    function show() {
      var r = deck[i];
      var cat = [K.gLabel(r.g, false), K.bwLabel(r), r.agl].filter(Boolean).join(' · ');
      box.innerHTML = K.videoHTML(r) +
        '<div class="feat-info"><span class="eyebrow">Featured lift · ' + esc(K.liftLabel(r)) + '</span>' +
        '<h3><a href="' + K.athleteHref(r.name) + '" style="text-decoration:none">' + esc(r.name) + '</a></h3>' +
        '<div class="feat-score">' + K.kb(r.kb, 'kb-lg') + '<div><span class="big num">' + K.fmt(r.score) + '</span> <span class="unit">' + K.unit(r) + '</span><div class="muted small">' + esc(K.bellsLabel(r)) + '</div></div></div>' +
        '<dl class="facts">' + (cat ? '<dt>Category</dt><dd>' + esc(cat) + '</dd>' : '') + (r.nat ? '<dt>Country</dt><dd>' + esc(r.nat) + '</dd>' : '') +
        (K.where(r) ? '<dt>Event</dt><dd>' + esc(K.where(r)) + '</dd>' : '') + (r.club ? '<dt>Club</dt><dd>' + esc(r.club) + '</dd>' : '') + '</dl>' +
        '<div class="tags">' + (r.rank ? '<span class="tag tag-gold">' + esc(r.rank) + '</span>' : '') + (r.rat ? '<span class="tag tag-green">✓ Ratified</span>' : '') + (K.isTest(r) ? '<span class="tag">Test set</span>' : '') + '</div>' +
        '<div class="feat-nav"><button type="button" class="btn btn-ghost btn-small" data-prev aria-label="Previous lift">←</button>' +
        '<button type="button" class="btn btn-ghost btn-small" data-next aria-label="Next lift">→</button>' +
        '<button type="button" class="btn btn-dark btn-small" data-id="' + r.id + '">Full result</button>' +
        '<span class="muted small" style="margin-left:auto">' + (i + 1) + ' of ' + deck.length + ' lifters</span></div></div>';
    }
    function go(d) { i = (i + d + deck.length) % deck.length; show(); restart(); }
    function restart() { clearInterval(timer); if (!paused && !reduce) timer = setInterval(function () { i = (i + 1) % deck.length; show(); }, 9000); }
    box.addEventListener('click', function (e) {
      if (e.target.closest('[data-next]')) go(1);
      else if (e.target.closest('[data-prev]')) go(-1);
    });
    box.addEventListener('mouseenter', function () { paused = true; clearInterval(timer); });
    box.addEventListener('mouseleave', function () { if (!box.querySelector('iframe')) { paused = false; restart(); } });
    box.addEventListener('focusin', function () { paused = true; clearInterval(timer); });
    document.addEventListener('kbr:play', function () { paused = true; clearInterval(timer); });
    show(); restart();
  }

  function recent(list) {
    var r = list.filter(function (x) { return x.added; }).sort(function (a, b) { return b.added.localeCompare(a.added) || (b.year || 0) - (a.year || 0); });
    // no more than two from the same lifter
    var seen = {}, out = [];
    r.forEach(function (x) { var k = x.name.toLowerCase(); seen[k] = (seen[k] || 0) + 1; if (seen[k] <= 2 && out.length < 9) out.push(x); });
    document.getElementById('recent').innerHTML = out.map(function (x) {
      return '<button type="button" class="card mini" data-id="' + x.id + '">' + K.kb(x.kb) +
        '<div><strong>' + esc(x.name) + '</strong><small>' + esc(K.liftLabel(x) + ' · ' + [K.nation(x.nat), x.year].filter(Boolean).join(', ')) + '</small></div>' +
        '<b class="num">' + K.fmt(x.score) + '</b></button>';
    }).join('');
  }

  function hall(D) {
    var el = document.getElementById('hall');
    if (!D.ranked.length) { el.closest('section').style.display = 'none'; return; }
    el.innerHTML = K.shuffle(D.ranked).slice(0, 8).map(K.hofCard).join('');
  }

  function countries(list) {
    var c = {};
    list.forEach(function (r) { if (r.nat) c[r.nat] = (c[r.nat] || 0) + 1; });
    var top = Object.keys(c).sort(function (a, b) { return c[b] - c[a]; }).slice(0, 14);
    document.getElementById('countries').innerHTML = top.map(function (n) {
      return '<a class="chip" href="records.html?nat=' + encodeURIComponent(n) + '">' + esc(K.nation(n)) + ' <span class="count">' + c[n] + '</span></a>';
    }).join('') + '<a class="chip" href="records.html">All countries →</a>';
  }
})();
