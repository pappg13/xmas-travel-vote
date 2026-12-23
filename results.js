/* Összesítő: 3 másodpercenként frissül; a 4. szavazat után megjeleníti az eredményt. */
(function () {
  var OPTS = CONFIG.options, N = OPTS.length;
  var $ = function (id) { return document.getElementById(id); };
  var celebrated = false, shownDone = false;

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fmt(x) { return String(x).replace('.', ','); }

  function renderWaiting(n) {
    $('waiting').hidden = false; $('done').hidden = true;
    $('n').textContent = n; $('total').textContent = CONFIG.voters;
    var d = '';
    for (var i = 0; i < CONFIG.voters; i++) d += '<span class="dot' + (i < n ? ' on' : '') + '" style="--c:' + OPTS[i % N].color + '"></span>';
    $('dots').innerHTML = d;
  }

  function renderDone(votes) {
    var t = Scoring.tally(votes.map(function (v) { return v.r; }), N);
    $('waiting').hidden = true; $('done').hidden = false;
    $('title').textContent = 'Az eredmény';

    var w = t.winners.map(function (i) { return OPTS[i]; });
    $('winner').innerHTML =
      '<p class="winner-label">' + (w.length > 1 ? 'Közös győztesek' : 'A győztes') + '</p>' +
      w.map(function (o) { return '<p class="winner-name" style="--c:' + o.color + ';--l:' + o.light + '">' + esc(o.name) + '</p>'; }).join('');

    var max = t.entries[0].half || 1;
    $('ranking').innerHTML = t.entries.map(function (e) {
      var o = OPTS[e.index];
      var shared = t.entries.filter(function (x) { return x.rank === e.rank; }).length > 1;
      return '<li class="' + (e.rank === 1 ? 'first' : '') + '" style="--c:' + o.color + ';--l:' + o.light + ';--w:' + Math.round(e.half / max * 100) + '%">' +
        '<span class="pos">' + e.rank + '.</span>' +
        '<span class="nm">' + esc(o.name) + (shared ? ' <small>közös hely</small>' : '') + '</span>' +
        '<span class="pts">' + fmt(e.points) + ' pont</span><span class="bar"></span></li>';
    }).join('');

    var notes = [];
    var top = t.entries[0];
    var second = t.entries[1];
    if (second && second.half === top.half && second.firsts !== top.firsts && t.winners.length === 1)
      notes.push('Pontegyenlőség volt az élen, a győztest az döntötte el, hogy többen tették az 1. helyre.');
    if (t.winners.length > 1) notes.push('Pont- és 1. helyes szavazat-egyenlőség miatt több közös győztes van.');
    $('tieNote').textContent = notes.join(' ');

    if (!celebrated && !shownDone) { celebrated = true; confetti(w.map(function (o) { return o.color; })); }
    shownDone = true;
  }

  function tick() {
    Common.getVotes().then(function (data) {
      $('conn').textContent = ''; $('conn').className = 'msg';
      if (Common.isMine(data)) Common.set(Common.KEY_VOTED, '1');
      var votes = Common.validVotes(data);
      if (votes.length >= CONFIG.voters) renderDone(votes.slice(0, CONFIG.voters));
      else { shownDone = false; $('title').textContent = 'Összesítő'; renderWaiting(votes.length); }
    }, function () {
      $('conn').textContent = 'Nincs kapcsolat, újrapróbálom…'; $('conn').className = 'msg error show';
    });
  }

  /* visszafogott konfetti: kevés, pasztell, rövid ideig */
  function confetti(extra) {
    if (Common.reducedMotion()) return;
    var cv = $('confetti'), cx = cv.getContext('2d');
    var W = cv.width = innerWidth, H = cv.height = innerHeight;
    var colors = ['#a3d9c0', '#a9cfe8', '#f6bd9d', '#c6b8e6', '#f1b3c0', '#f3d98a'].concat(extra);
    var ps = [];
    for (var i = 0; i < 70; i++) ps.push({
      x: Math.random() * W, y: -20 - Math.random() * H * 0.4, s: 5 + Math.random() * 6,
      vx: (Math.random() - 0.5) * 1.2, vy: 1.4 + Math.random() * 1.8, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.15,
      c: colors[i % colors.length]
    });
    var start = performance.now();
    (function frame(now) {
      var el = now - start;
      cx.clearRect(0, 0, W, H);
      var alive = false;
      ps.forEach(function (p) {
        p.x += p.vx; p.y += p.vy; p.r += p.vr;
        if (p.y < H + 20) alive = true;
        cx.save(); cx.translate(p.x, p.y); cx.rotate(p.r);
        cx.globalAlpha = Math.max(0, 1 - el / 5500);
        cx.fillStyle = p.c; cx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); cx.restore();
      });
      if (alive && el < 5500) requestAnimationFrame(frame); else cx.clearRect(0, 0, W, H);
    })(start);
  }

  function wireTools() {
    var qr = $('qrModal'), rs = $('resetModal');
    $('qrBtn').addEventListener('click', function () { qr.hidden = false; });
    $('qrClose').addEventListener('click', function () { qr.hidden = true; });
    $('resetBtn').addEventListener('click', function () { $('resetErr').hidden = true; rs.hidden = false; });
    $('resetCancel').addEventListener('click', function () { rs.hidden = true; });
    [qr, rs].forEach(function (m) {
      m.addEventListener('click', function (e) { if (e.target === m) m.hidden = true; });
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { qr.hidden = true; rs.hidden = true; } });
    $('resetOk').addEventListener('click', function () {
      var b = $('resetOk'); b.disabled = true;
      Common.deleteAllVotes().then(function () {
        b.disabled = false; rs.hidden = true;
        Common.del(Common.KEY_VOTED); Common.del(Common.KEY_PENDING); Common.del(Common.KEY_DRAFT);
        celebrated = false; shownDone = false;
        tick();
      }, function () { b.disabled = false; $('resetErr').hidden = false; });
    });
  }
  wireTools();

  if (!Common.configured()) {
    $('conn').textContent = 'A config.js fájlban még nincs megadva a Firebase adatbázis címe.';
    $('conn').className = 'msg error show';
  } else {
    renderWaiting(0);
    tick();
    setInterval(tick, 3000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) tick(); });
  }
})();
