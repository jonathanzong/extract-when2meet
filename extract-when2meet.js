/**
 * when2meet CSV extractor
 *
 * Usage: open the when2meet event page, open DevTools console, paste this in.
 * It builds a CSV of the availability grid and downloads it.
 *
 * Output columns: Day, Time, one 0/1 column per person, Count, Available
 */
(function () {
  if (typeof PeopleNames === 'undefined' || typeof TimeOfSlot === 'undefined') {
    throw new Error('when2meet globals not found — is this a when2meet event page?');
  }

  var idToName = {};
  PeopleIDs.forEach(function (id, i) { idToName[id] = PeopleNames[i]; });

  // Each grid cell carries the human-readable label, e.g.
  //   onmouseover="ShowSlot(279795600,"Monday 09:00:00 AM");"
  var labels = {};
  document.querySelectorAll('[id^="GroupTime"]').forEach(function (cell) {
    var attr = cell.getAttribute('onmouseover') || '';
    var m = attr.match(/ShowSlot\((\d+),\s*"([^"]*)"/);
    if (m) labels[m[1]] = m[2];
  });

  function splitLabel(slot) {
    var raw = labels[String(slot)];
    if (!raw) {
      // Fallback: when2meet uses a placeholder year for day-of-week-only events,
      // but the epoch seconds still render to the right weekday and clock time.
      var d = new Date(slot * 1000);
      return [
        d.toLocaleDateString(undefined, { weekday: 'long' }),
        d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
      ];
    }
    var i = raw.indexOf(' ');
    return [raw.slice(0, i), raw.slice(i + 1)];
  }

  function csvCell(v) {
    v = String(v);
    return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  }

  var header = ['Day', 'Time'].concat(PeopleNames, ['Count', 'Available']);
  var rows = [header];

  // Slots come back in column-major order; sort chronologically for the CSV.
  var slots = TimeOfSlot.map(function (t, i) { return { t: t, i: i }; })
    .sort(function (a, b) { return a.t - b.t; });

  slots.forEach(function (s) {
    var here = (AvailableAtSlot[s.i] || []).map(function (id) { return idToName[id]; });
    var present = new Set(here);
    var parts = splitLabel(s.t);
    rows.push(
      [parts[0], parts[1]]
        .concat(PeopleNames.map(function (n) { return present.has(n) ? 1 : 0; }))
        .concat([here.length, here.join('; ')])
    );
  });

  var csv = rows.map(function (r) { return r.map(csvCell).join(','); }).join('\n');

  var name = (document.title.replace(/ - When2meet$/, '').trim() || 'when2meet')
    .replace(/[^\w\-]+/g, '_') + '.csv';

  var url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
  var a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(function () { URL.revokeObjectURL(url); }, 1000);

  console.log('Downloaded ' + name + ' — ' + (rows.length - 1) + ' slots x ' + PeopleNames.length + ' people');
  return name;
})();
