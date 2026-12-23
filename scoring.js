/*
 * Pontozás – tiszta függvények, böngészőben és Node-ban is fut.
 *
 * Egy szavazat egy n jegyű szöveg ("ranking"): az i. karakter az i. opció
 * szintje (1 = legjobb). Pl. "1123": az első két opció az 1. szinten, a
 * harmadik a 2.-on, a negyedik a 3.-on (utolsó, 4. hely).
 *
 * Pontok: a helyek értéke n, n-1, ..., 1. Az azonos szinten lévők az általuk
 * elfoglalt helyek átlagát kapják. Belül FÉL pontokban számolunk (egész
 * számokkal), hogy ne legyen lebegőpontos pontatlanság.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Scoring = api;
})(typeof self !== 'undefined' ? self : this, function () {
  var MAX_PER_LEVEL = 2;

  // Érvényes sorrend: n jegy, szintek 1..n, szintenként legfeljebb 2 opció,
  // és a használt szintek 1-től hézag nélkül követik egymást.
  function isValidRanking(r, n) {
    if (typeof r !== 'string' || r.length !== n) return false;
    var counts = [];
    for (var l = 0; l <= n; l++) counts.push(0);
    for (var i = 0; i < n; i++) {
      var ch = r.charAt(i);
      if (!/^[1-9]$/.test(ch)) return false;
      var d = +ch;
      if (d > n) return false;
      counts[d]++;
    }
    for (l = 1; l <= n; l++) {
      if (counts[l] > MAX_PER_LEVEL) return false;
      if (l > 1 && counts[l] > 0 && counts[l - 1] === 0) return false;
    }
    return true;
  }

  // Az összes érvényes sorrend (a biztonsági szabályok generálásához).
  function allValidRankings(n) {
    var out = [];
    (function rec(prefix) {
      if (prefix.length === n) { if (isValidRanking(prefix, n)) out.push(prefix); return; }
      for (var d = 1; d <= n; d++) rec(prefix + d);
    })('');
    return out;
  }

  // Szintek összehúzása: az üres szintek eltűnnek. [1,3,3,4] -> [1,2,2,3]
  function compress(levels) {
    var used = [];
    levels.forEach(function (l) { if (used.indexOf(l) < 0) used.push(l); });
    used.sort(function (a, b) { return a - b; });
    return levels.map(function (l) { return used.indexOf(l) + 1; });
  }

  // Egy szavazat pontjai FÉL pontban, opciónként.
  function halfPoints(r) {
    var n = r.length, res = [], level, i;
    var place = 1;
    for (level = 1; level <= n; level++) {
      var members = [];
      for (i = 0; i < n; i++) if (+r.charAt(i) === level) members.push(i);
      if (!members.length) continue;
      var sum = 0;
      for (var k = 0; k < members.length; k++) sum += n - (place + k) + 1;
      var each = (2 * sum) / members.length;
      members.forEach(function (m) { res[m] = each; });
      place += members.length;
    }
    return res;
  }

  function points(r) {
    return halfPoints(r).map(function (h) { return h / 2; });
  }

  /*
   * Összesítés. rankings: érvényes sorrend-szövegek tömbje.
   * Rendezés: több pont, holtversenynél több 1. szintes szavazat.
   * Ha mindkettő egyenlő, a helyezés közös (versenyrangsor: 1,1,3,4).
   * Visszatér: { votes, entries:[{index, points, firsts, rank}], winners:[index] }
   */
  function tally(rankings, n) {
    var half = [], firsts = [], i;
    for (i = 0; i < n; i++) { half.push(0); firsts.push(0); }
    var valid = rankings.filter(function (r) { return isValidRanking(r, n); });
    valid.forEach(function (r) {
      var h = halfPoints(r);
      for (var j = 0; j < n; j++) {
        half[j] += h[j];
        if (r.charAt(j) === '1') firsts[j]++;
      }
    });
    var entries = [];
    for (i = 0; i < n; i++) entries.push({ index: i, points: half[i] / 2, half: half[i], firsts: firsts[i], rank: 0 });
    entries.sort(function (a, b) {
      return b.half - a.half || b.firsts - a.firsts || a.index - b.index;
    });
    entries.forEach(function (e, pos) {
      var prev = entries[pos - 1];
      e.rank = prev && prev.half === e.half && prev.firsts === e.firsts ? prev.rank : pos + 1;
    });
    var winners = entries.filter(function (e) { return e.rank === 1; }).map(function (e) { return e.index; });
    return { votes: valid.length, entries: entries, winners: winners };
  }

  return {
    MAX_PER_LEVEL: MAX_PER_LEVEL,
    isValidRanking: isValidRanking,
    allValidRankings: allValidRankings,
    compress: compress,
    halfPoints: halfPoints,
    points: points,
    tally: tally
  };
});
