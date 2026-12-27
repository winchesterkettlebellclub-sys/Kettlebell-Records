/* Shared by the calendar and the lift finder: loads data/events.json and labels lift codes. */
(function () {
  'use strict';
  var K = window.KBR;
  var EV = K.EVENTS = {};
  var NAMES = { LC: 'Double long cycle', OALC: 'One arm long cycle', J: 'Double jerk', OAJ: 'One arm jerk', SN: 'Snatch', OAHS: 'One arm half snatch',
    DHS: 'Double half snatch', LCPP: 'Double long cycle push press', DSPP: 'Double strict push press', BI: 'Biathlon', PEN: 'Pentathlon',
    DPEN: 'Double bell pentathlon', ALL: 'All lifts' };
  EV.codeLabel = function (c) {
    var m = /^([A-Z]+?)(\d+)?$/.exec(c); if (!m) return c;
    if (m[1] === 'SN' && m[2] === '12') return 'Snatch 12′';
    return (NAMES[m[1]] || m[1]) + (m[2] ? ' ' + m[2] + '′' : '');
  };
  // the lift codes offered in the "add an event" form, in groups
  EV.CODE_GROUPS = [
    ['10 minutes', ['LC10', 'OALC10', 'J10', 'OAJ10', 'SN10', 'BI']],
    ['12-minute snatch', ['SN12']],
    ['Half marathon, 30 minutes', ['OAJ30', 'OALC30', 'SN30', 'OAHS30', 'J30', 'LC30', 'DHS30']],
    ['Marathon, 60 minutes', ['OAJ60', 'OALC60', 'SN60', 'OAHS60', 'J60', 'LC60']],
    ['IKMF Games, 10 minutes', ['OAHS10', 'DHS10', 'DSPP10', 'LCPP10']],
    ['5-minute sprints', ['LC5', 'J5', 'SN5']],
    ['Pentathlon', ['PEN', 'DPEN']],
    ['Everything', ['ALL']]
  ];
  EV.UK = /^(uk|united kingdom|great britain|england|scotland|wales|northern ireland)$/i;
  EV.isUK = function (e) { return EV.UK.test(String(e.country || '').trim()); };
  EV.d = function (s) { if (!s) return null; var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); };
  EV.today = function () { var t = new Date(); t.setHours(0, 0, 0, 0); return t; };
  EV.MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  EV.dateText = function (e) {
    var M = EV.MONTHS, s = EV.d(e.start), en = EV.d(e.end || e.start);
    if (e.status === 'Provisional') return M[s.getMonth()] + ' ' + s.getFullYear() + ' (dates to be confirmed)';
    if (+s === +en) return s.getDate() + ' ' + M[s.getMonth()] + ' ' + s.getFullYear();
    if (s.getMonth() === en.getMonth()) return s.getDate() + '–' + en.getDate() + ' ' + M[s.getMonth()] + ' ' + s.getFullYear();
    return s.getDate() + ' ' + M[s.getMonth()] + ' – ' + en.getDate() + ' ' + M[en.getMonth()] + ' ' + en.getFullYear();
  };
  EV.place = function (e) { return [e.venue, e.town, e.country].filter(Boolean).join(', '); };
  EV.upcoming = function (e) { return EV.d(e.end || e.start) >= EV.today() && e.status !== 'Cancelled'; };
  // does an event offer this lift? true, false, or null when its lifts aren't listed yet
  EV.offers = function (e, lift, dur) {
    var codes = e.codes || [];
    if (!codes.length) return null;
    if (codes.indexOf('ALL') >= 0) return true;
    var want = lift === 'BI' || lift === 'PEN' || lift === 'DPEN' ? lift : lift + (dur || '');
    return codes.indexOf(want) >= 0;
  };
  // is the event run under this federation's rules? Domestic and open events count for every federation their lift list
  // names (or for all of them if it names none)
  EV.fedMatch = function (e, fed) {
    var re = new RegExp('\\b' + fed + '\\b', 'i'), any = /\b(IKMF|IUKL|WKSF|IKO)\b/i, f = String(e.fed || '');
    if (re.test(f)) return true;
    if (any.test(f)) return false;
    if (any.test(e.lifts || '')) return re.test(e.lifts);
    return true;
  };
  EV.ics = function (e) {
    var s = EV.d(e.start), en = EV.d(e.end || e.start); en = new Date(en); en.setDate(en.getDate() + 1);
    function v(dt) { return dt.getFullYear() + ('0' + (dt.getMonth() + 1)).slice(-2) + ('0' + dt.getDate()).slice(-2); }
    var loc = EV.place(e).replace(/,/g, '\\,');
    var txt = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Kettlebell Sport Records//Calendar//EN', 'BEGIN:VEVENT',
      'UID:' + v(s) + '-' + e.name.replace(/[^A-Za-z0-9]/g, '').slice(0, 40) + '@kettlebellrecords.org', 'DTSTAMP:' + v(new Date()) + 'T000000Z',
      'DTSTART;VALUE=DATE:' + v(s), 'DTEND;VALUE=DATE:' + v(en), 'SUMMARY:' + e.name, loc ? 'LOCATION:' + loc : '', e.link ? 'URL:' + e.link : '',
      'END:VEVENT', 'END:VCALENDAR'].filter(Boolean).join('\r\n');
    return URL.createObjectURL(new Blob([txt], { type: 'text/calendar' }));
  };
  var p;
  EV.load = function () {
    if (p) return p;
    p = fetch((K.base || '') + 'data/events.json?t=' + Math.floor(Date.now() / 300000))
      .then(function (r) { return r.ok ? r.json() : { events: [] }; }).then(function (d) { return d.events || []; })
      .catch(function () { return []; });
    return p;
  };
})();
