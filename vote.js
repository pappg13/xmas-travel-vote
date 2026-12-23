/* Szavazó oldal: sorba rendezés (húzás + koppintás), megerősítés, beküldés. */
(function () {
  var OPTS = CONFIG.options, N = OPTS.length, PER = Scoring.MAX_PER_LEVEL;
  var $ = function (id) { return document.getElementById(id); };
  var placement = {};      // opció id -> szint (0 = még nincs besorolva)
  var selected = null;     // koppintással kiválasztott opció id
  var sending = false;
  var drag = null;

  function optById(id) { return OPTS.filter(function (o) { return o.id === id; })[0]; }
  function inLevel(l, exceptId) {
    return OPTS.filter(function (o) { return placement[o.id] === l && o.id !== exceptId; });
  }
  function unplaced() { return OPTS.filter(function (o) { return !placement[o.id]; }); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function setMsg(text, kind) {
    var m = $('msg');
    m.textContent = text || '';
    m.className = 'msg' + (kind ? ' ' + kind : '') + (text ? ' show' : '');
  }

  /* ---------- megjelenítés ---------- */
  function cardHtml(o) {
    var cls = 'card' + (selected === o.id ? ' selected' : '');
    return '<button type="button" class="' + cls + '" data-id="' + o.id + '" style="--c:' + o.color + ';--l:' + o.light +
      '" aria-pressed="' + (selected === o.id) + '"><span>' + esc(o.name) + '</span></button>';
  }

  function render() {
    var pool = unplaced();
    $('poolSlots').innerHTML = pool.map(cardHtml).join('') ||
      '<p class="pool-empty">Minden úti cél a helyén van. Ellenőrizd, majd küldd be.</p>';
    $('poolCount').textContent = pool.length ? '(' + pool.length + ')' : '';

    var html = '';
    for (var l = 1; l <= N; l++) {
      var items = inLevel(l), full = items.length >= PER;
      var cells = items.map(cardHtml).join('');
      for (var k = items.length; k < PER; k++) cells += '<div class="ph">üres</div>';
      html += '<section class="zone level' + (full ? ' full' : '') + '" data-level="' + l + '" aria-label="' + l + '. hely">' +
        '<div class="level-head"><span class="badge b' + l + '">' + l + '.</span><span class="lname">hely</span>' +
        '<span class="cap">' + (full ? 'megtelt' : items.length + '/' + PER) + '</span></div>' +
        '<div class="slots">' + cells + '</div></section>';
    }
    $('levels').innerHTML = html;
    $('pool').classList.toggle('target', !!selected && !!placement[selected]);

    var left = pool.length;
    $('submit').disabled = left > 0 || sending;
    $('submitHelp').textContent = left > 0 ? 'Még ' + left + ' úti cél vár besorolásra.' : '';
    if (selected) {
      setMsg('Kiválasztva: ' + optById(selected).name + '. Koppints arra a helyre, ahová tennéd.', 'info');
    } else if ($('msg').classList.contains('info')) setMsg('');
    saveDraft();
  }

  function saveDraft() { Common.set(Common.KEY_DRAFT, JSON.stringify(placement)); }
  function loadDraft() {
    OPTS.forEach(function (o) { placement[o.id] = 0; });
    try {
      var d = JSON.parse(Common.get(Common.KEY_DRAFT) || '{}');
      OPTS.forEach(function (o) {
        var v = d[o.id];
        if (typeof v === 'number' && v >= 1 && v <= N && v % 1 === 0) placement[o.id] = v;
      });
      for (var l = 1; l <= N; l++) { // ha a piszkozat érvénytelen (túlzsúfolt szint), eldobjuk
        if (inLevel(l).length > PER) { OPTS.forEach(function (o) { placement[o.id] = 0; }); break; }
      }
    } catch (e) { /* üres kezdés */ }
  }

  /* ---------- mozgatás ---------- */
  function place(id, level) {
    if (level > 0 && inLevel(level, id).length >= PER) {
      var z = document.querySelector('.level[data-level="' + level + '"]');
      if (z) { z.classList.remove('shake'); void z.offsetWidth; z.classList.add('shake'); }
      setMsg('A(z) ' + level + '. hely megtelt: egy helyre legfeljebb ' + PER + ' úti cél kerülhet. Válassz másik helyet, vagy vegyél le egy kártyát onnan.', 'error');
      if (navigator.vibrate) navigator.vibrate(60);
      return false;
    }
    placement[id] = level;
    selected = null;
    setMsg('');
    render();
    return true;
  }

  function zoneAt(x, y) {
    var el = document.elementFromPoint(x, y);
    return el && el.closest ? el.closest('.zone') : null;
  }

  function bindBoard() {
    var board = $('board');

    board.addEventListener('pointerdown', function (e) {
      if (sending || (e.pointerType === 'mouse' && e.button !== 0)) return;
      var card = e.target.closest('.card');
      if (!card) return;
      drag = { id: card.dataset.id, card: card, x: e.clientX, y: e.clientY, pid: e.pointerId, moving: false, ghost: null };
    });

    window.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.pid) return;
      if (!drag.moving) {
        if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) return;
        drag.moving = true;
        selected = null;
        var r = drag.card.getBoundingClientRect();
        var g = drag.card.cloneNode(true);
        g.classList.add('ghost');
        g.style.width = r.width + 'px'; g.style.height = r.height + 'px';
        document.body.appendChild(g);
        drag.ghost = g; drag.dx = e.clientX - r.left; drag.dy = e.clientY - r.top;
        drag.card.classList.add('dragging');
        document.body.classList.add('is-dragging');
      }
      e.preventDefault();
      drag.ghost.style.transform = 'translate(' + (e.clientX - drag.dx) + 'px,' + (e.clientY - drag.dy) + 'px) rotate(-2deg)';
      var z = zoneAt(e.clientX, e.clientY);
      document.querySelectorAll('.zone.over').forEach(function (n) { if (n !== z) n.classList.remove('over'); });
      if (z) z.classList.add('over');
    }, { passive: false });

    function finish(e, cancelled) {
      if (!drag || e.pointerId !== drag.pid) return;
      var d = drag; drag = null;
      document.body.classList.remove('is-dragging');
      document.querySelectorAll('.zone.over').forEach(function (n) { n.classList.remove('over'); });
      if (d.ghost) d.ghost.remove();
      if (d.card) d.card.classList.remove('dragging');
      if (cancelled) { render(); return; }
      if (d.moving) {
        var z = zoneAt(e.clientX, e.clientY);
        if (z) place(d.id, +z.dataset.level); else render();
      } else {
        selected = selected === d.id ? null : d.id;
        render();
      }
    }
    window.addEventListener('pointerup', function (e) { finish(e, false); });
    window.addEventListener('pointercancel', function (e) { finish(e, true); });

    // billentyűzet / képernyőolvasó: a kártya "click"-je pointer nélkül
    board.addEventListener('click', function (e) {
      var card = e.target.closest('.card');
      if (card) {
        if (e.detail === 0) { selected = selected === card.dataset.id ? null : card.dataset.id; render(); }
        return;
      }
      var z = e.target.closest('.zone');
      if (z && selected && !sending) place(selected, +z.dataset.level);
    });
    // húzás közben ne görgessen az oldal
    board.addEventListener('contextmenu', function (e) { if (e.target.closest('.card')) e.preventDefault(); });
  }

  /* ---------- megerősítés és beküldés ---------- */
  function compressed() {
    var levels = Scoring.compress(OPTS.map(function (o) { return placement[o.id]; }));
    return { levels: levels, str: levels.join('') };
  }

  function openConfirm() {
    var c = compressed(), html = '';
    for (var l = 1; l <= N; l++) {
      var names = OPTS.filter(function (o, i) { return c.levels[i] === l; }).map(function (o) { return o.name; });
      if (!names.length) continue;
      html += '<li><span class="badge b' + l + '">' + l + '.</span> ' + names.map(esc).join(' <em>és</em> ') + '</li>';
    }
    $('summary').innerHTML = html;
    $('modal').hidden = false;
    $('mOk').focus();
  }
  function closeConfirm() { $('modal').hidden = true; }

  function goResults() { location.replace('results.html'); }

  function markVoted() {
    Common.set(Common.KEY_VOTED, '1');
    Common.del(Common.KEY_DRAFT);
    Common.del(Common.KEY_PENDING);
  }

  // Egy beküldési kísérlet. Ismételhető: ugyanazzal a tokennel soha nem jön
  // létre második szavazat, mert minden kísérlet előtt ellenőrizzük, hogy a
  // tokenünk már szerepel-e az adatbázisban.
  function attempt(ranking) {
    var token = Common.voterId();
    return Common.getVotes().then(function (data) {
      if (Common.isMine(data)) return 'ok';
      var chain = Promise.resolve(null);
      Common.slots().forEach(function (slot) {
        chain = chain.then(function (res) {
          if (res) return res;
          if (data[slot]) return null; // már foglalt, nem is próbáljuk
          return Common.claimSlot(slot, ranking, token).then(function (okk) {
            if (okk) return 'ok';
            // Elutasítás: lehet, hogy a böngésző egy elveszett választ automatikusan
            // megismételt, és az első írás már bekerült. Ezt ellenőrizzük, mielőtt
            // a következő helyre próbálkoznánk (különben dupla szavazat lenne).
            return Common.getVotes().then(function (d) { return Common.isMine(d) ? 'ok' : null; });
          });
        });
      });
      return chain.then(function (res) {
        if (res) return res;
        // minden hely foglalt: lehet, hogy épp a mi szavazatunk került be
        return Common.getVotes().then(function (d2) { return Common.isMine(d2) ? 'ok' : 'closed'; });
      });
    });
  }

  function submit(ranking) {
    if (sending) return;
    sending = true;
    Common.set(Common.KEY_PENDING, ranking);
    $('retry').hidden = true;
    $('submit').textContent = 'Küldés…';
    setMsg('Küldés folyamatban…', 'info');
    render();
    attempt(ranking).then(function (res) {
      if (res === 'ok') { markVoted(); goResults(); return; }
      sending = false;
      Common.del(Common.KEY_PENDING);
      $('board').hidden = true;
      $('closed').hidden = false;
      setMsg('');
    }, function () {
      sending = false;
      $('submit').textContent = 'Beküldés';
      setMsg('');
      $('retryText').textContent = 'Nem sikerült elküldeni (hálózati hiba). A sorrended megmaradt, nem veszett el. Ellenőrizd a kapcsolatot, és próbáld újra. Ha közben mégis megérkezett, nem jön létre második szavazat.';
      $('retry').hidden = false;
      render();
    });
  }

  /* ---------- indulás ---------- */
  function showBoard() {
    $('board').hidden = false;
    render();
  }

  function boot() {
    if (!Common.configured()) { $('setup').hidden = false; return; }
    loadDraft();
    bindBoard();
    $('submit').addEventListener('click', openConfirm);
    $('mCancel').addEventListener('click', closeConfirm);
    $('mOk').addEventListener('click', function () { closeConfirm(); submit(compressed().str); });
    $('retryBtn').addEventListener('click', function () {
      submit(Common.get(Common.KEY_PENDING) || compressed().str);
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('modal').hidden) closeConfirm(); });

    Common.getVotes().then(function (data) {
      if (Common.isMine(data)) { markVoted(); goResults(); return; }
      Common.del(Common.KEY_VOTED); // pl. a szavazatokat töröltük: újra szavazhat
      var taken = Common.slots().filter(function (s) { return data[s]; }).length;
      if (taken >= CONFIG.voters) { $('closed').hidden = false; return; }
      var p = Common.get(Common.KEY_PENDING);
      showBoard();
      if (p && Scoring.isValidRanking(p, N)) { // korábbi, félbemaradt beküldés
        OPTS.forEach(function (o, i) { placement[o.id] = +p.charAt(i); });
        render();
        $('retryText').textContent = 'Egy korábbi beküldés nem fejeződött be. A sorrended megvan, küldheted újra.';
        $('retry').hidden = false;
      }
    }, function () {
      if (Common.get(Common.KEY_VOTED)) { goResults(); return; }
      showBoard();
      setMsg('Nincs kapcsolat az adatbázissal. Rendezhetsz, a beküldésnél újra próbálkozunk.', 'error');
    });
  }

  boot();
})();
