/* Home page: result count, next event, countries, the three newest results, featured lift. */
(function () {
  'use strict';
  var K = window.KBR, esc = K.esc;

  document.getElementById('hero-bell').innerHTML = K.kb(16);
  nextEvent();

  K.load().then(function (D) {
    // a biathlon's jerk and snatch halves aren't separate results here
    var trusted = D.results.filter(function (r) { return K.trusted(r) && !r.from; });
    stats(D);
    featured(trusted);
    recent(trusted);
    countries(trusted);
  }).catch(function () {
    var f = document.getElementById('featured'); if (f) f.innerHTML = '<p class="muted">The results couldn’t load. Please refresh the page.</p>';
  });

  function stats(D) {
    var names = {}, nats = {};
    var own = D.results.filter(function (r) { return !r.from; });
    own.forEach(function (r) { names[r.name.toLowerCase()] = 1; if (r.nat) nats[r.nat.replace(/^UK - .*/, 'UK')] = 1; });
    document.getElementById('stats').innerHTML = [[own.length, 'results'], [Object.keys(names).length, 'lifters'], [Object.keys(nats).length, 'countries']]
      .map(function (s) { return '<span><b class="num">' + s[0].toLocaleString('en-GB') + '</b> ' + s[1] + '</span>'; }).join(' ');
  }

  // the Calendar card names the next confirmed event that hasn't started yet
  function nextEvent() {
    var E = K.EVENTS;
    E.load().then(function (list) {
      var e = list.filter(function (x) { return x.start && x.status !== 'Cancelled' && x.status !== 'Provisional' && E.d(x.start) >= E.today(); })
        .sort(function (a, b) { return a.start.localeCompare(b.start); })[0];
      if (!e) return;
      var d = E.d(e.start);
      document.getElementById('next-event').innerHTML = 'Next: ' + d.getDate() + ' ' + E.MONTHS[d.getMonth()].slice(0, 3) + ', ' + esc(e.name);
    });
  }

  /* Featured lift: every lifter with a video gets an equal turn, however many results they have.
     Lifters are shuffled on every visit, and one of each lifter's videos is picked at random. It moves on only when
     the visitor presses an arrow, so the page never shifts while someone is reading. */
  function featured(list) {
    var box = document.getElementById('featured');
    var by = {};
    list.forEach(function (r) { if (!r.video) return; var k = r.name.toLowerCase(); (by[k] = by[k] || []).push(r); });
    var pick = function (k) { var v = by[k], yt = v.filter(function (r) { return r.yt; }); return K.shuffle(yt.length ? yt : v)[0]; };
    var all = Object.keys(by).map(pick);
    // lifters whose video plays on the page come first, then the rest (Instagram, Facebook), each group shuffled
    var deck = K.shuffle(all.filter(function (r) { return r.yt; })).concat(K.shuffle(all.filter(function (r) { return !r.yt; })));
    if (!deck.length) { box.parentNode.parentNode.style.display = 'none'; return; }
    var i = 0;

    function show() {
      var r = deck[i];
      var cat = [K.gLabel(r.g, false), K.bwLabel(r), r.agl].filter(Boolean).join(' · ');
      box.innerHTML = K.videoHTML(r) +
        '<div class="feat-info"><span class="eyebrow">' + esc(K.liftLabel(r)) + '</span>' +
        '<h3><a href="' + K.athleteHref(r.name) + '" style="text-decoration:none">' + esc(r.name) + '</a></h3>' +
        '<div class="feat-score">' + K.kb(r.kb, 'kb-lg') + '<div><span class="big num">' + K.fmt(r.score) + '</span> <span class="unit">' + K.unit(r) + '</span><div class="muted small">' + esc(K.bellsLabel(r)) + '</div></div></div>' +
        '<dl class="facts">' + (cat ? '<dt>Category</dt><dd>' + esc(cat) + '</dd>' : '') + (r.nat ? '<dt>Country</dt><dd>' + esc(r.nat) + '</dd>' : '') +
        (K.where(r) ? '<dt>Event</dt><dd>' + esc(K.where(r)) + '</dd>' : '') + (r.club ? '<dt>Club</dt><dd>' + esc(r.club) + '</dd>' : '') + '</dl>' +
        '<div class="tags">' + (r.rank ? '<span class="tag tag-rank">' + esc(r.rank) + '</span>' : '') + (r.rat ? '<span class="tag tag-green">✓ Ratified</span>' : '') + (K.isTest(r) ? '<span class="tag">Test set</span>' : '') + '</div>' +
        '<div class="feat-nav"><button type="button" class="btn btn-ghost btn-small" data-prev aria-label="Previous lift">←</button>' +
        '<button type="button" class="btn btn-ghost btn-small" data-next aria-label="Next lift">→</button>' +
        '<button type="button" class="btn btn-dark btn-small" data-id="' + r.id + '">Full result</button>' +
        '<span class="muted small" style="margin-left:auto">' + (i + 1) + ' of ' + deck.length + ' lifters</span></div></div>';
    }
    function go(d, sel) { i = (i + d + deck.length) % deck.length; show(); box.querySelector(sel).focus({ preventScroll: true }); }
    box.addEventListener('click', function (e) {
      if (e.target.closest('[data-next]')) go(1, '[data-next]');
      else if (e.target.closest('[data-prev]')) go(-1, '[data-prev]');
    });
    show();
  }

  function recent(list) {
    var r = list.filter(function (x) { return x.added; }).sort(function (a, b) { return b.added.localeCompare(a.added) || (b.year || 0) - (a.year || 0); });
    // three only, each from a different lifter
    var seen = {}, out = [];
    r.forEach(function (x) { var k = x.name.toLowerCase(); seen[k] = (seen[k] || 0) + 1; if (seen[k] === 1 && out.length < 3) out.push(x); });
    document.getElementById('recent').innerHTML = out.map(function (x) {
      return '<button type="button" class="card mini" data-id="' + x.id + '">' + K.kb(x.kb) +
        '<div><strong>' + esc(x.name) + '</strong><small>' + esc(K.liftLabel(x) + ' · ' + [K.nation(x.nat), x.year].filter(Boolean).join(', ')) + '</small></div>' +
        '<b class="num">' + K.fmt(x.score) + '</b></button>';
    }).join('');
  }

  // the six countries with most results, then a button that opens the rest (A to Z)
  function countries(list) {
    var c = {}, box = document.getElementById('countries');
    list.forEach(function (r) { if (r.nat) c[r.nat] = (c[r.nat] || 0) + 1; });
    var all = Object.keys(c).sort(function (a, b) { return c[b] - c[a]; }), rest = all.slice(6);
    rest.sort(function (a, b) { return K.nation(a).localeCompare(K.nation(b)); });
    var link = function (n) { return '<a href="records.html?nat=' + encodeURIComponent(n) + '">' + esc(K.nation(n)) + '</a>'; };
    box.innerHTML = all.slice(0, 6).map(link).join('') + (rest.length ? '<button type="button">More countries</button>' : '');
    var b = box.querySelector('button');
    if (b) b.addEventListener('click', function () {
      b.insertAdjacentHTML('afterend', rest.map(link).join(''));
      var first = b.nextElementSibling; b.remove(); first.focus({ preventScroll: true });
    });
  }
})();
