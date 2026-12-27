const test = require('node:test'), assert = require('node:assert');
const Daten = require('../fenster/daten.js');

const stand = (...s) => ({ grund: '', projekte: s.map(([id, name, start, aktiv, ruht]) => ({ id, name, start, aktiv, titel: id, chat: '', fertig: false, ruhtSeit: Date.now() - ruht * 1000, haupt: { cat: 'denken', spuren: {} }, subs: [] })) });

test('ruhende Stockwerke liegen unten, zuletzt benutzte zuerst', () => {
  Daten.merge(stand(['a1', 'a', 1, false, 9000], ['b1', 'b', 2, true, 0], ['a2', 'a', 3, true, 0], ['c1', 'c', 4, false, 300], ['a3', 'a', 5, false, 4000]));
  const fs = Daten.state.projects.map(p => ({ p, unten: !p.active }));
  assert.deepEqual(Daten.stapel(fs).map(f => f.p.id), ['a2', 'b1', 'c1', 'a3', 'a1']);
});

test('Sitzungen eines Projekts bleiben oben zusammen, auch wenn eine davon ruht', () => {
  Daten.merge(stand(['a1', 'a', 1, true, 0], ['b1', 'b', 2, true, 0], ['a2', 'a', 3, true, 0], ['a3', 'a', 4, false, 50]));
  const fs = Daten.state.projects.map(p => ({ p, unten: p.id === 'a3' }));
  assert.deepEqual(Daten.stapel(fs).map(f => f.p.id), ['a1', 'a2', 'b1', 'a3']);
});
