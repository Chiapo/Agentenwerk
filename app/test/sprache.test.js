const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const Sprache = require('../fenster/sprache.js'), { DemoQuelle } = require('../demo-quelle.js');

const wurzel = path.join(__dirname, '..'), lies = f => fs.readFileSync(path.join(wurzel, f), 'utf8');
const quellen = ['main.js', 'quelle.js', 'demo-quelle.js', ...fs.readdirSync(path.join(wurzel, 'fenster')).filter(f => f.endsWith('.js') && f !== 'sprache.js').map(f => 'fenster/' + f)];
const benutzt = new Set([...lies('fenster/index.html').matchAll(/ title="([^"]+)"/g)].map(m => m[1]));
for (const f of quellen) for (const [, inhalt] of lies(f).matchAll(/\btxt\((.*?)(?:,\s*\{|\))/g)) for (const [, s] of inhalt.matchAll(/'([^']*)'/g)) benutzt.add(s);

test('jeder Text hat eine englische Fassung und keine ist übrig', () => {
  assert.ok(benutzt.size > 60);
  assert.deepEqual([...benutzt].filter(s => !Object.hasOwn(Sprache.EN, s)), []);
  assert.deepEqual(Object.keys(Sprache.EN).filter(s => !benutzt.has(s)), []);
});

test('Platzhalter stimmen in beiden Sprachen überein', () => {
  const namen = s => (s.match(/\{\w+\}/g) || []).sort();
  for (const [de, en] of Object.entries(Sprache.EN)) assert.deepEqual(namen(en), namen(de), de);
});

test('die Pixelschrift kennt alle Zeichen', () => {
  for (const s of Object.entries(Sprache.EN).flat()) assert.match(s, /^[ -~äöüÄÖÜß]+$/);
});

test('außerhalb von txt steht kein deutscher Text', () => {
  for (const f of quellen) lies(f).split('\n').forEach((z, i) => {
    if (/^\s*\/\/|console\.|new Error\('Unbekannter/.test(z)) return;
    const rest = z.replace(/\btxt\((.*?)(?:,\s*\{|\))/g, '').replace(/\/[^/]*\/[gimu]*/g, '');
    for (const [, s] of rest.matchAll(/'([^']*)'/g)) if (s.length > 2) assert.doesNotMatch(s, /[äöüß]|\b(wartet|fertig|ruht|Sitzung|Projekt)\b.* /i, f + ':' + (i + 1));
  });
});

test('Sprache wechselt Texte der Quelle', async t => {
  t.after(() => Sprache.setze('de'));
  Sprache.setze('en');
  const { projekte } = await new DemoQuelle('normal').stand();
  assert.equal(projekte[0].titel, 'Rebuild checkout'); assert.equal(Sprache.txt('vor {zeit}', { zeit: '2 min' }), '2 min ago');
  Sprache.setze('de');
  assert.equal(Sprache.txt('vor {zeit}', { zeit: '$& min' }), 'vor $& min');
  Sprache.setze('en'); assert.throws(() => Sprache.txt('gibt es nicht'), /Übersetzung fehlt/);
});
