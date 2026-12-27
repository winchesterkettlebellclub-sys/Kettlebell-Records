/* Competition calendar: data/events.json (built from the sheet's Events tab) and the "add an event" form. */
(function () {
  'use strict';
  var K = window.KBR, EV = K.EVENTS, esc = K.esc;
  var FEDS = ['IKMF', 'IUKL', 'WKSF', 'IKO', 'Other'];
  var LEVELS = [['International championship', 'Championships'], ['International competition', 'International'], ['National championship', 'National championships'],
    ['Domestic competition', 'Domestic'], ['Online competition', 'Online']];
  var S = { q: '', fed: {}, level: {}, where: 'all', lift: '' };
  var ALL = [];

  function fedOf(e) { var m = String(e.fed || '').match(/\b(IKMF|IUKL|WKSF|IKO)\b/i); return m ? m[1].toUpperCase() : 'Other'; }
  function chips(id, items, state) {
    var el = document.getElementById(id);
    el.innerHTML = items.map(function (x) { var v = Array.isArray(x) ? x[0] : x, l = Array.isArray(x) ? x[1] : x; return '<button type="button" class="chip" data-v="' + esc(v) + '" aria-pressed="false">' + esc(l) + '</button>'; }).join('');
    el.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var v = b.getAttribute('data-v'), on = b.getAttribute('aria-pressed') !== 'true';
      b.setAttribute('aria-pressed', on); if (on) state[v] = 1; else delete state[v];
      render();
    });
  }
  function pass(e) {
    if (Object.keys(S.fed).length && !S.fed[fedOf(e)]) return false;
    if (Object.keys(S.level).length && !S.level[e.level]) return false;
    if (S.where === 'uk' && !EV.isUK(e)) return false;
    if (S.where === 'abroad' && EV.isUK(e)) return false;
    if (S.lift) { var m = /^([A-Z]+?)(\d+)?$/.exec(S.lift); if (EV.offers(e, m[1], m[2] ? +m[2] : null) === false) return false; }
    if (S.q) {
      var hay = [e.name, e.town, e.country, e.venue, e.fed, e.lifts, e.org].join(' ').toLowerCase();
      if (S.q.toLowerCase().split(/\s+/).some(function (w) { return hay.indexOf(w) < 0; })) return false;
    }
    return true;
  }
  function daysTo(s) { return Math.round((EV.d(s) - EV.today()) / 86400000); }
  function card(e, past) {
    var s = EV.d(e.start), en = EV.d(e.end || e.start), M = EV.MONTHS, prov = e.status === 'Provisional';
    var day = prov ? M[s.getMonth()].slice(0, 3) : +s === +en ? s.getDate() : s.getMonth() === en.getMonth() ? s.getDate() + '–' + en.getDate() : s.getDate() + '+';
    var tags = '<span class="tag tag-dark">' + esc((LEVELS.filter(function (l) { return l[0] === e.level; })[0] || [0, e.level])[1]) + '</span>' +
      (e.fed ? (e.fed.trim().toUpperCase() === fedOf(e) ? K.fed(fedOf(e)) : '<span class="tag">' + esc(e.fed) + '</span>') : '') +
      (prov ? '<span class="tag tag-warn">Dates to be confirmed</span>' : '') +
      (e.status === 'Cancelled' || e.status === 'Postponed' ? '<span class="tag tag-warn">' + esc(e.status) + '</span>' : '') +
      (EV.isUK(e) ? '<span class="tag">UK</span>' : '');
    var closes = '';
    if (e.closes && !past) {
      var n = daysTo(e.closes);
      closes = '<p class="cal-closes' + (n < 0 ? ' is-past' : n <= 21 ? ' is-soon' : '') + '">Entries close ' + EV.dateText({ start: e.closes }) +
        (n < 0 ? ' (closed)' : n === 0 ? ' (today)' : n <= 60 ? ' (' + n + ' day' + (n === 1 ? '' : 's') + ')' : '') + '</p>';
    }
    var ORDER = [].concat.apply([], EV.CODE_GROUPS.map(function (g) { return g[1]; }));
    var codes = (e.codes || []).filter(function (c) { return c !== 'ALL'; }).sort(function (a, b) { return ORDER.indexOf(a) - ORDER.indexOf(b); });
    var lifts = (e.codes || []).indexOf('ALL') >= 0 ? '<p class="cal-lifts"><span class="tag tag-green">All lifts</span></p>' :
      codes.length ? '<p class="cal-lifts">' + codes.map(function (c) { return '<span class="tag tag-green">' + esc(EV.codeLabel(c)) + '</span>'; }).join('') + '</p>' : '';
    var links = (e.link ? '<a class="btn btn-ghost btn-small" href="' + esc(e.link) + '" target="_blank" rel="noopener">Event page ↗</a>' : '') +
      (e.entry && !past ? '<a class="btn btn-gold btn-small" href="' + esc(e.entry) + '" target="_blank" rel="noopener">Enter ↗</a>' : '') +
      (!past && !prov ? '<a class="btn btn-ghost btn-small cal-ics" href="#" data-i="' + ALL.indexOf(e) + '">Add to my calendar</a>' : '');
    return '<article class="card cal-event' + (past ? ' is-past' : '') + '"><div class="cal-date"><b>' + day + '</b><span>' + (prov ? s.getFullYear() : M[s.getMonth()].slice(0, 3) + ' ' + s.getFullYear()) + '</span></div>' +
      '<div class="cal-body"><div class="tags">' + tags + '</div><h3>' + esc(e.name) + '</h3><p class="cal-when">' + esc(EV.dateText(e)) + (EV.place(e) ? ' · ' + esc(EV.place(e)) : '') + '</p>' +
      lifts + (e.lifts ? '<p class="cal-text">' + esc(e.lifts) + '</p>' : '') + (e.fees ? '<p class="cal-text"><strong>Fees:</strong> ' + esc(e.fees) + '</p>' : '') +
      (e.org ? '<p class="cal-text muted">Organiser: ' + esc(e.org) + '</p>' : '') + closes + (links ? '<p class="cal-links">' + links + '</p>' : '') + '</div></article>';
  }
  function render() {
    var up = ALL.filter(function (e) { return EV.upcoming(e) && pass(e); }), past = ALL.filter(function (e) { return !EV.upcoming(e) && pass(e); }).reverse();
    var h = '', month = '';
    up.forEach(function (e) {
      var s = EV.d(e.start), m = EV.MONTHS[s.getMonth()] + ' ' + s.getFullYear();
      if (m !== month) { h += '<h2 class="cal-month">' + m + '</h2>'; month = m; }
      h += card(e);
    });
    document.getElementById('cal-list').innerHTML = h || '<p class="muted">No upcoming events match. Try fewer filters.</p>';
    document.getElementById('cal-count').textContent = up.length + ' upcoming event' + (up.length === 1 ? '' : 's') + (past.length ? ' · ' + past.length + ' past' : '');
    var pw = document.getElementById('cal-pastwrap'); pw.hidden = !past.length;
    document.getElementById('cal-past').innerHTML = past.map(function (e) { return card(e, true); }).join('');
  }
  function setupFilters() {
    chips('f-fed', FEDS, S.fed); chips('f-level', LEVELS, S.level);
    document.getElementById('f-where').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      this.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
      S.where = b.getAttribute('data-v'); render();
    });
    var sel = document.getElementById('f-lift');
    EV.CODE_GROUPS.forEach(function (g) {
      if (g[1][0] === 'ALL') return;
      sel.insertAdjacentHTML('beforeend', '<optgroup label="' + esc(g[0]) + '">' + g[1].map(function (c) { return '<option value="' + c + '">' + esc(EV.codeLabel(c)) + '</option>'; }).join('') + '</optgroup>');
    });
    sel.addEventListener('change', function () { S.lift = sel.value; render(); });
    document.getElementById('q').addEventListener('input', function (e) { S.q = e.target.value.trim(); render(); });
    document.getElementById('cal-list').addEventListener('click', ics);
    document.getElementById('cal-past').addEventListener('click', ics);
    var qs = K.qs('fed'); if (qs) { var b = document.querySelector('#f-fed [data-v="' + qs.toUpperCase() + '"]'); if (b) b.click(); }
    var ql = K.qs('lift'); if (ql) { sel.value = ql; S.lift = sel.value; }
  }
  function ics(e) {
    var a = e.target.closest('.cal-ics'); if (!a) return;
    e.preventDefault();
    var ev = ALL[+a.getAttribute('data-i')], link = document.createElement('a');
    link.href = EV.ics(ev); link.download = ev.name.replace(/[^A-Za-z0-9 ]+/g, '').trim() + '.ics'; document.body.appendChild(link); link.click(); link.remove();
  }

  /* ---------------- add an event ---------------- */
  function setupForm() {
    var box = document.getElementById('ev-codes');
    box.innerHTML = EV.CODE_GROUPS.map(function (g) {
      return '<div class="cal-codegroup"><b>' + esc(g[0]) + '</b>' + g[1].map(function (c) {
        return '<label class="cal-check"><input type="checkbox" value="' + c + '"> ' + esc(EV.codeLabel(c)) + '</label>';
      }).join('') + '</div>';
    }).join('');
    var form = document.getElementById('ev-form'), msg = document.getElementById('ev-msg');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var f = {}; Array.prototype.forEach.call(form.elements, function (el) { if (el.name) f[el.name] = el.value.trim(); });
      if (!f.name || !f.start) { msg.textContent = 'Please give the event a name and a start date.'; return; }
      if (f.end && f.end < f.start) { msg.textContent = 'The end date is before the start date.'; return; }
      if (f.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email)) { msg.textContent = 'That email address doesn’t look right.'; return; }
      var codes = Array.prototype.map.call(box.querySelectorAll('input:checked'), function (c) { return c.value; }).join(' ');
      var CFG = K.config;
      if (!CFG.scriptUrl) { msg.innerHTML = 'Sending isn’t switched on yet. Please post the event in our <a href="' + CFG.facebook + '" target="_blank" rel="noopener">Facebook group</a> for now.'; return; }
      var btn = form.querySelector('button[type=submit]'); btn.disabled = true; msg.textContent = 'Sending…';
      fetch(CFG.scriptUrl, { method: 'POST', body: JSON.stringify({ type: 'event', website: f.website,
        event: { name: f.name, start: f.start, end: f.end, dateStatus: f.dateStatus, level: f.level, fed: f.fed, venue: f.venue, town: f.town, country: f.country,
          lifts: f.lifts, codes: codes, fees: f.fees, closes: f.closes, link: f.link, entry: f.entry, org: f.org },
        contact: { name: f.who, email: f.email } }) })
        .then(function (r) { return r.json(); })
        .then(function (r) {
          btn.disabled = false;
          if (!r.ok) { msg.textContent = r.error || 'Something went wrong. Please try again.'; return; }
          form.reset(); msg.innerHTML = '<strong>Thank you!</strong> The event will appear once a volunteer has checked it.';
        })
        .catch(function () { btn.disabled = false; msg.textContent = 'It couldn’t be sent. Please check your connection and try again.'; });
    });
  }

  setupForm();
  EV.load().then(function (ev) { ALL = ev; setupFilters(); render(); });
})();
