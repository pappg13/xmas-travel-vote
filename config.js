/*
 * EGYETLEN KONFIGURÁCIÓS FÁJL – itt állítható minden.
 *
 *  - voters:      hány szavazat kell a lezáráshoz (4)
 *  - options:     az úti célok. Az `id` ÁLLANDÓ, soha ne módosítsd és ne
 *                 rendezd át a sorrendet; a megjelenített `name` szabadon
 *                 átírható szavazás közben is.
 *  - databaseURL: a Firebase Realtime Database címe (lásd README.md)
 *
 * Ha a voters vagy az options darabszámát módosítod, futtasd újra:
 *   node tools/gen-rules.js
 * és másold be a database.rules.json tartalmát a Firebase-konzolba.
 */
(function (root, factory) {
  var cfg = factory();
  if (typeof module === 'object' && module.exports) module.exports = cfg;
  else root.CONFIG = cfg;
})(typeof self !== 'undefined' ? self : this, function () {
  return {
    voters: 4,
    databaseURL: 'https://xmas-travel-vote-default-rtdb.europe-west1.firebasedatabase.app',
    options: [
      { id: 'innsbruck', name: 'Innsbruck',      color: '#a9cfe8', light: '#e2eff8' },
      { id: 'sevilla',   name: 'Sevilla',        color: '#f6bd9d', light: '#fde7da' },
      { id: 'alicante',  name: 'Alicante',       color: '#a3d9c0', light: '#dff2e9' },
      { id: 'luca',      name: 'Bergen',         color: '#c6b8e6', light: '#ebe6f6' }
    ]
  };
});
