const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../scoring.js');

test('egyedi helyek: 4,3,2,1 pont', () => {
  assert.deepEqual(S.points('1234'), [4, 3, 2, 1]);
  assert.deepEqual(S.points('4321'), [1, 2, 3, 4]);
});

test('két opció az 1. szinten: 3,5 – 3,5, majd 2 és 1 (feladatban megadott példa)', () => {
  assert.deepEqual(S.points('1123'), [3.5, 3.5, 2, 1]);
});

test('holtverseny középen és hátul', () => {
  assert.deepEqual(S.points('1223'), [4, 2.5, 2.5, 1]);
  assert.deepEqual(S.points('1233'), [4, 3, 1.5, 1.5]);
  assert.deepEqual(S.points('1122'), [3.5, 3.5, 1.5, 1.5]);
});

test('minden érvényes sorrend pontosan 10 pontot oszt ki', () => {
  const all = S.allValidRankings(4);
  assert.equal(all.length, 66);
  for (const r of all) assert.equal(S.points(r).reduce((a, b) => a + b, 0), 10, r);
});

test('érvényesség: max 2 egy szinten, nincs üres szint két kitöltött között', () => {
  for (const ok of ['1234', '1123', '1223', '1233', '1122', '4321', '2211']) assert.ok(S.isValidRanking(ok, 4), ok);
  for (const bad of ['1113', '1111', '1134', '1124', '1224', '2233', '1235', '0123', '123', '12345', '12a4', '', null, 1234])
    assert.ok(!S.isValidRanking(bad, 4), String(bad));
});

test('szintek összehúzása', () => {
  assert.deepEqual(S.compress([1, 3, 3, 4]), [1, 2, 2, 3]);
  assert.deepEqual(S.compress([2, 2, 4, 4]), [1, 1, 2, 2]);
  assert.deepEqual(S.compress([1, 1, 3, 4]), [1, 1, 2, 3]);
  assert.deepEqual(S.compress([4, 3, 2, 1]), [4, 3, 2, 1]);
});

test('összesítés: egyértelmű győztes', () => {
  const t = S.tally(['1234', '1234', '2134', '1324'], 4);
  assert.equal(t.votes, 4);
  assert.deepEqual(t.winners, [0]);
  assert.deepEqual(t.entries.map(e => e.index), [0, 1, 2, 3]);
  assert.deepEqual(t.entries.map(e => e.points), [15, 12, 9, 4]);
  assert.equal(t.entries.reduce((a, e) => a + e.points, 0), 40);
});

test('pontegyenlőség: több 1. szintes szavazat nyer', () => {
  // A és B is 11,5 pont, de A-t 3-an, B-t 2-en tették az 1. szintre
  const t = S.tally(['1122', '1122', '1212', '4213'], 4);
  assert.equal(t.entries[0].index, 0);
  assert.equal(t.entries[0].points, 11.5);
  assert.equal(t.entries[1].index, 1);
  assert.equal(t.entries[1].points, 11.5);
  assert.equal(t.entries[0].firsts, 3);
  assert.equal(t.entries[1].firsts, 2);
  assert.deepEqual(t.winners, [0]);
  assert.deepEqual(t.entries.map(e => e.rank), [1, 2, 3, 4]);
});

test('teljes holtverseny (pont és 1. szintek is egyenlők): közös győztesek', () => {
  const t = S.tally(['1122', '1122', '2211', '2211'], 4);
  assert.deepEqual(t.entries.map(e => e.points), [10, 10, 10, 10]);
  assert.deepEqual(t.winners.sort(), [0, 1, 2, 3]);
  assert.deepEqual(t.entries.map(e => e.rank), [1, 1, 1, 1]);
});

test('két közös győztes, mögöttük közös 3. hely (1,1,3,3)', () => {
  // A és B azonos pont és azonos számú 1. hely
  const t = S.tally(['1234', '2134', '1243', '2143'], 4);
  assert.equal(t.entries[0].points, t.entries[1].points);
  assert.equal(t.entries[0].firsts, t.entries[1].firsts);
  assert.deepEqual(t.winners.sort(), [0, 1]);
  assert.deepEqual(t.entries.map(e => e.rank), [1, 1, 3, 3]);
});

test('holtverseny hátul nem érinti a győztest; közös 3. hely', () => {
  const t = S.tally(['1233', '1233', '1233', '1233'], 4);
  assert.deepEqual(t.winners, [0]);
  assert.deepEqual(t.entries.map(e => e.rank), [1, 2, 3, 3]);
  assert.deepEqual(t.entries.map(e => e.points), [16, 12, 6, 6]);
});

test('érvénytelen szavazatot az összesítés figyelmen kívül hagy', () => {
  const t = S.tally(['1234', '1113', 'xxxx'], 4);
  assert.equal(t.votes, 1);
});

test('rangsor-tábla: a 4 szavazat 40 pontot oszt ki, bármilyen kombinációval', () => {
  const all = S.allValidRankings(4);
  for (let i = 0; i < 2000; i++) {
    const v = [0, 0, 0, 0].map(() => all[Math.floor(Math.random() * all.length)]);
    const t = S.tally(v, 4);
    assert.equal(t.entries.reduce((a, e) => a + e.points, 0), 40);
    assert.ok(t.winners.length >= 1);
  }
});

test('biztonsági szabály-generátor ugyanazt az érvényes halmazt tartalmazza', () => {
  const rules = require('../database.rules.json');
  const re = rules.rules.votes.$slot.r['.validate'].match(/\/\^\((.*)\)\$\//)[1].split('|');
  assert.deepEqual(re.sort(), S.allValidRankings(4).sort());
});

test('szabályok: törlés engedélyezett, felülírás nem', () => {
  const r = require('../database.rules.json').rules.votes;
  assert.equal(r['.write'], '!newData.exists()');
  const w = r.$slot['.write'];
  assert.ok(w.includes('(!data.exists() && newData.exists())'));
  assert.ok(w.includes('(data.exists() && !newData.exists())'));
});
