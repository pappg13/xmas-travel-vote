/* Közös rész: tárolás a böngészőben + Firebase Realtime Database REST. */
(function () {
  var KEY_ID = 'xmasvote.voterId', KEY_VOTED = 'xmasvote.voted',
      KEY_DRAFT = 'xmasvote.draft', KEY_PENDING = 'xmasvote.pending';
  var mem = {};

  function get(k) { try { return localStorage.getItem(k); } catch (e) { return mem[k] || null; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) { mem[k] = v; } }
  function del(k) { try { localStorage.removeItem(k); } catch (e) { delete mem[k]; } }

  function voterId() {
    var id = get(KEY_ID);
    if (id && /^[A-Za-z0-9_-]{16,64}$/.test(id)) return id;
    var a = new Uint8Array(18);
    (self.crypto || self.msCrypto).getRandomValues(a);
    id = Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
    set(KEY_ID, id);
    return id;
  }

  function dbBase() { return CONFIG.databaseURL.replace(/\/+$/, ''); }
  function configured() { return /^https:\/\/[a-z0-9-]+\..*firebase(io\.com|database\.app)$/i.test(dbBase()); }

  function timeout(ms) {
    var c = new AbortController();
    var t = setTimeout(function () { c.abort(); }, ms);
    return { signal: c.signal, done: function () { clearTimeout(t); } };
  }

  // Szavazatok lekérése: { s1:{r,t}, ... } vagy {} . Hálózati hibánál kivételt dob.
  function getVotes() {
    var to = timeout(8000);
    return fetch(dbBase() + '/votes.json', { cache: 'no-store', signal: to.signal })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (data) { to.done(); return data && typeof data === 'object' ? data : {}; },
            function (e) { to.done(); throw e; });
  }

  // Egy szavazati hely foglalása. true = sikerült, false = foglalt (a szabály
  // elutasította), hálózati/szerverhiba esetén kivétel.
  function claimSlot(slot, ranking, token) {
    var to = timeout(10000);
    return fetch(dbBase() + '/votes/' + slot + '.json', {
      method: 'PUT',
      body: JSON.stringify({ r: ranking, t: token }),
      signal: to.signal
    }).then(function (res) {
      to.done();
      if (res.ok) return true;
      if (res.status === 401 || res.status === 403) return false;
      throw new Error('HTTP ' + res.status);
    }, function (e) { to.done(); throw e; });
  }

  // Az összes szavazat törlése (teszteléshez). Hálózati hibánál kivételt dob.
  function deleteAllVotes() {
    var to = timeout(10000);
    return fetch(dbBase() + '/votes.json', { method: 'DELETE', signal: to.signal }).then(function (res) {
      to.done();
      if (!res.ok) throw new Error('HTTP ' + res.status);
    }, function (e) { to.done(); throw e; });
  }

  function slots() {
    var a = [];
    for (var i = 1; i <= CONFIG.voters; i++) a.push('s' + i);
    return a;
  }

  function validVotes(data) {
    return slots().map(function (s) { return data[s]; })
      .filter(function (v) { return v && Scoring.isValidRanking(v.r, CONFIG.options.length); });
  }

  function isMine(data) {
    var id = voterId();
    return slots().some(function (s) { return data[s] && data[s].t === id; });
  }

  window.Common = {
    get: get, set: set, del: del, voterId: voterId, configured: configured,
    getVotes: getVotes, deleteAllVotes: deleteAllVotes, claimSlot: claimSlot, slots: slots, validVotes: validVotes, isMine: isMine,
    KEY_VOTED: KEY_VOTED, KEY_DRAFT: KEY_DRAFT, KEY_PENDING: KEY_PENDING,
    reducedMotion: function () { return window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; }
  };
})();
