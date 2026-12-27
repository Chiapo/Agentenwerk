const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { Quelle, Prozesse, beschreibeTool, modellname, projektname, projektordner, sauber } = require('../quelle.js');

const T0 = Date.now();
const zeile = o => JSON.stringify(o) + '\n';
const nutzt = (id, name, input, extra = {}) => zeile({ type: 'assistant', timestamp: new Date(T0).toISOString(), message: { model: 'claude-opus-5-6', usage: { input_tokens: 10, cache_read_input_tokens: 900, output_tokens: 90 }, stop_reason: 'tool_use', content: [{ type: 'tool_use', id, name, input }], ...extra } });
const ergebnis = (id, ms = 0) => zeile({ type: 'user', timestamp: new Date(T0 + ms).toISOString(), message: { content: [{ type: 'tool_result', tool_use_id: id, content: 'geheim' }] } });

function welt(t) {
  const wurzel = fs.mkdtempSync(path.join(os.tmpdir(), 'aw-'));
  t.after(() => fs.rmSync(wurzel, { recursive: true, force: true }));
  fs.mkdirSync(path.join(wurzel, 'sessions'));
  const cwd = 'C:\\Users\\x\\webshop';
  const basis = path.join(wurzel, 'projects', projektordner(cwd), 'sid-1');
  fs.mkdirSync(path.join(basis, 'subagents'), { recursive: true });
  return {
    wurzel, basis,
    sitzung: (o = {}, pid = 1) => fs.writeFileSync(path.join(wurzel, 'sessions', pid + '.json'), JSON.stringify({ pid, sessionId: 'sid-1', cwd, name: 'Checkout umbauen', status: 'busy', startedAt: T0 - 60000, promptedAt: T0 - 30000, statusUpdatedAt: T0 - 5000, ...o })),
    haupt: s => fs.appendFileSync(basis + '.jsonl', s),
    sub: (id, meta, s) => { const b = path.join(basis, 'subagents', 'agent-' + id); if (meta) fs.writeFileSync(b + '.meta.json', JSON.stringify(meta)); if (s) fs.appendFileSync(b + '.jsonl', s); return b; },
    quelle: () => new Quelle(wurzel, { istAktiv: () => true }),
  };
}

test('zeigt laufendes Tool des Hauptagents und danach Denken', async t => {
  const w = welt(t), q = w.quelle(); w.sitzung(); w.haupt(nutzt('a', 'Read', { file_path: 'C:\\x\\cart.ts' }));
  let p = (await q.stand(T0)).projekte[0];
  assert.equal(p.name, 'webshop'); assert.equal(p.haupt.cat, 'lesen'); assert.equal(p.haupt.text, 'Read cart.ts'); assert.equal(p.haupt.modell, 'Opus 5.6'); assert.equal(p.haupt.kontext, 1000);
  w.haupt(ergebnis('a'));
  assert.equal((await q.stand(T0 + 1000)).projekte[0].haupt.cat, 'lesen', 'Nachklang');
  assert.equal((await q.stand(T0 + 9000)).projekte[0].haupt.cat, 'denken');
});

test('erkennt Frage und Freigabe', async t => {
  const w = welt(t), q = w.quelle(); w.haupt(nutzt('a', 'Bash', { command: 'git push', description: 'Änderungen hochladen' }));
  w.sitzung({ status: 'waiting', waitingFor: 'input needed' });
  let h = (await q.stand(T0)).projekte[0].haupt; assert.equal(h.cat, 'wartet'); assert.equal(h.text, 'wartet auf deine Antwort');
  w.sitzung({ status: 'waiting', waitingFor: 'permission prompt' });
  h = (await q.stand(T0)).projekte[0].haupt; assert.equal(h.text, 'wartet auf Freigabe: Änderungen hochladen');
  w.sitzung({ status: 'waiting', waitingFor: 'dialog open' });
  h = (await q.stand(T0)).projekte[0].haupt; assert.equal(h.cat, 'wartet'); assert.equal(h.text, 'wartet auf dich');
});

test('Subagent erscheint, arbeitet und verschwindet bei finished', async t => {
  const w = welt(t), q = w.quelle(), meta = { agentType: 'Explore', description: 'Preisregeln finden', model: 'claude-haiku-5-5' };
  w.sitzung(); w.sub('1', meta, nutzt('s', 'Grep', { pattern: 'priceRule' }));
  const s = (await q.stand(T0)).projekte[0].subs; assert.equal(s.length, 1); assert.equal(s[0].typ, 'Explore'); assert.equal(s[0].text, 'Grep im Projekt');
  await new Promise(r => setTimeout(r, 15));
  w.sub('1', { ...meta, finished: true }, ergebnis('s'));
  assert.equal((await q.stand(T0)).projekte[0].subs.length, 0);
});

test('Subagent ohne finished endet mit end_turn oder nach langem Schweigen', async t => {
  const w = welt(t), q = w.quelle(); w.sitzung({ startedAt: T0 - 3600e3 });
  w.sub('1', { agentType: 'x' }, zeile({ type: 'assistant', timestamp: new Date(T0).toISOString(), message: { stop_reason: 'end_turn', content: [{ type: 'text', text: 'geheim' }] } }));
  const still = w.sub('2', { agentType: 'x' }, ergebnis('q')), lang = w.sub('3', { agentType: 'x' }, nutzt('b', 'Bash', { description: 'langer Test' }));
  for (const b of [still, lang]) fs.utimesSync(b + '.jsonl', (T0 - 6 * 60e3) / 1000, (T0 - 6 * 60e3) / 1000);
  assert.deepEqual((await q.stand(T0)).projekte[0].subs.map(s => s.id), ['agent-3']);
});

test('ruhende Sitzung mit laufendem Subagent bleibt aktiv', async t => {
  const w = welt(t), q = w.quelle(); w.sitzung({ status: 'idle' });
  assert.equal((await q.stand(T0)).projekte[0].aktiv, false);
  w.sub('1', { agentType: 'Plan', description: 'x' }, nutzt('s', 'Read', { file_path: '/a/b.md' }));
  const p = (await q.stand(T0)).projekte[0]; assert.equal(p.aktiv, true); assert.equal(p.haupt.text, 'wartet auf Subagents');
});

test('beendete Prozesse, halbe Dateien und fehlender Ordner', async t => {
  const w = welt(t), q = new Quelle(w.wurzel, { istAktiv: s => s.pid === 1 }); w.sitzung(); w.sitzung({ sessionId: 'sid-2' }, 2);
  assert.equal((await q.stand(T0)).projekte.length, 1);
  fs.writeFileSync(path.join(w.wurzel, 'sessions', '1.json'), '{"pid":1,"sess');
  assert.equal((await q.stand(T0)).projekte.length, 1, 'letzter gültiger Stand bleibt');
  fs.writeFileSync(path.join(w.wurzel, 'sessions', '1.abc.key'), 'darf nie gelesen werden');
  assert.equal((await q.stand(T0)).projekte.length, 1);
  assert.match((await new Quelle(path.join(w.wurzel, 'nix')).stand()).grund, /Keine Claude/);
});

test('halbe Zeilen, geteilte Umlaute und riesige Dateien', async t => {
  const w = welt(t), q = w.quelle(); w.sitzung();
  w.haupt(zeile({ type: 'user', message: { content: 'ü'.repeat(1_500_000) } }) + nutzt('a', 'Write', { file_path: 'x/größe.md' }));
  assert.equal((await q.stand(T0)).projekte[0].haupt.text, 'Write größe.md');
  w.haupt(ergebnis('a'));
  const roh = Buffer.from(nutzt('b', 'Edit', { file_path: 'x/übung.md' })), schnitt = roh.indexOf(Buffer.from('ü')) + 1;
  w.haupt(roh.subarray(0, schnitt)); await q.stand(T0); w.haupt(roh.subarray(schnitt));
  assert.equal((await q.stand(T0)).projekte[0].haupt.text, 'Edit übung.md');
});

test('Befehlszeilen und Chat-Inhalte tauchen nie auf', async t => {
  const w = welt(t), q = w.quelle(); w.sitzung();
  w.haupt(zeile({ type: 'user', message: { content: 'GEHEIM1' } }) + nutzt('a', 'Bash', { command: 'curl -H "Authorization: GEHEIM2"' }) + nutzt('b', 'Grep', { pattern: 'GEHEIM4' }) + zeile({ type: 'assistant', message: { content: [{ type: 'text', text: 'GEHEIM3' }] } }));
  assert.doesNotMatch(JSON.stringify(await q.stand(T0)), /GEHEIM/);
  assert.doesNotMatch(JSON.stringify(beschreibeTool('WebSearch', { query: 'GEHEIM5' })), /GEHEIM/);
  assert.equal(beschreibeTool('Grep', { pattern: 'GEHEIM', path: 'C:\\x\\src' }).target, 'src');
  assert.equal(beschreibeTool('WebFetch', { url: 'https://user:pw@www.a.de/x?token=1' }).target, 'a.de');
});

test('Namen und Zeichen', () => {
  assert.equal(modellname('claude-haiku-4-5-20251001'), 'Haiku 4.5'); assert.equal(modellname('claude-opus-5-6'), 'Opus 5.6'); assert.equal(modellname('claude-sonnet-4-20250514'), 'Sonnet 4'); assert.equal(modellname('claude-fable-5'), 'Fable 5');
  assert.equal(projektname('C:\\a\\shop\\.claude\\worktrees\\kluge-eule'), 'shop'); assert.equal(projektname('C:\\x\\scratch-workspaces\\1\\scratch-2026'), 'Ohne Ordner');
  assert.equal(sauber('„Größe“ – café 🚀 ok…'), '"Größe" - cafe ok...');
  assert.deepEqual(beschreibeTool('mcp__Claude_Browser__read_page'), { cat: 'netz', tool: 'Browser', target: 'read page' });
});

test('findet das Protokoll auch in einem anderen Projektordner', async t => {
  const w = welt(t), q = w.quelle(); w.sitzung({ cwd: 'C:\\ganz\\woanders' }); w.haupt(nutzt('a', 'Read', { file_path: 'x/a.ts' }));
  w.sub('1', { agentType: 'Plan' }, nutzt('s', 'Read', { file_path: 'x/b.ts' }));
  const p = (await q.stand(T0)).projekte[0]; assert.equal(p.haupt.text, 'Read a.ts'); assert.equal(p.subs.length, 1);
});

test('abgebrochenes Tool verschwindet mit der nächsten Nachricht, parallele bleiben', async t => {
  const w = welt(t), q = w.quelle(); w.sitzung();
  w.haupt(nutzt('a', 'Read', { file_path: 'eins.ts' }, { id: 'm1' }) + nutzt('b', 'Read', { file_path: 'zwei.ts' }, { id: 'm1' }) + ergebnis('b'));
  assert.equal((await q.stand(T0 + 60e3)).projekte[0].haupt.text, 'Read eins.ts');
  w.haupt(zeile({ type: 'user', timestamp: new Date(T0).toISOString(), message: { content: 'weiter' } }));
  assert.equal((await q.stand(T0 + 60e3)).projekte[0].haupt.cat, 'denken');
  w.haupt(nutzt('c', 'Bash', { description: 'x' }, { id: 'm2' }) + zeile({ type: 'assistant', timestamp: new Date(T0).toISOString(), message: { id: 'm3', content: [{ type: 'text', text: 'ok' }] } }));
  assert.equal((await q.stand(T0 + 60e3)).projekte[0].haupt.cat, 'denken');
});

test('Lesefehler in einer Sitzung lässt die anderen stehen und wird gemeldet', async t => {
  const w = welt(t), q = w.quelle(); w.sitzung(); w.sitzung({ sessionId: 'sid-2', name: 'Zwei' }, 2);
  assert.equal((await q.stand(T0)).grund, '');
  const echt = q.sitzung.bind(q); q.sitzung = (s, j) => s.sessionId === 'sid-2' ? Promise.reject(Object.assign(new Error('x'), { code: 'EACCES' })) : echt(s, j);
  const stand = await q.stand(T0); assert.equal(stand.projekte.length, 2); assert.match(stand.grund, /EACCES/);
});

test('fremder Prozess mit gleicher Nummer zählt nicht', { skip: process.platform !== 'win32' }, async () => {
  const p = new Prozesse(), geist = { pid: process.pid, procStart: '1' };
  p.istAktiv(geist); await p.arbeitet; assert.equal(p.istAktiv(geist), false);
  assert.equal(p.istAktiv({ pid: process.pid }), true); assert.equal(p.istAktiv({ pid: 2 ** 30, procStart: '1' }), false);
});

test('dieselbe Sitzung in zwei Prozessen erscheint einmal', async t => {
  const w = welt(t), q = w.quelle(); w.sitzung({ status: 'busy' }); w.sitzung({ status: 'idle', updatedAt: T0 }, 2);
  const { projekte } = await q.stand(T0); assert.equal(projekte.length, 1); assert.equal(projekte[0].aktiv, true);
});

test('wartender Subagent bleibt, solange sein eigener Subagent arbeitet', async t => {
  const w = welt(t), q = w.quelle(); w.sitzung({ startedAt: T0 - 3600e3 });
  const alt = w.sub('1', { agentType: 'x' }, nutzt('a', 'Agent', { description: 'Teilaufgabe' })), neu = w.sub('2', { agentType: 'y' }, nutzt('b', 'Read', { file_path: 'a' }));
  fs.utimesSync(alt + '.jsonl', (T0 - 20 * 60e3) / 1000, (T0 - 20 * 60e3) / 1000);
  assert.equal((await q.stand(T0)).projekte[0].subs.length, 2);
  fs.writeFileSync(neu + '.meta.json', JSON.stringify({ agentType: 'y', finished: true })); fs.utimesSync(neu + '.meta.json', T0 / 1000 + 5, T0 / 1000 + 5);
  assert.equal((await q.stand(T0)).projekte[0].subs.length, 0);
});

test('beim Warten auf den User läuft die Uhr für Subagents nicht weiter', async t => {
  const w = welt(t), q = w.quelle(), vor = T0 - 40 * 60e3; w.sitzung({ startedAt: T0 - 3600e3, status: 'waiting', waitingFor: 'permission prompt', statusUpdatedAt: vor + 1000 });
  const b = w.sub('1', { agentType: 'x' }, nutzt('a', 'Bash', { description: 'x' })); fs.utimesSync(b + '.jsonl', vor / 1000, vor / 1000);
  assert.equal((await q.stand(T0)).projekte[0].subs.length, 1);
});

test('API-Fehler setzt den Kontext nicht auf null, geschrumpfte Datei behält ihr Alter', async t => {
  const w = welt(t), q = w.quelle(); w.sitzung(); w.haupt(nutzt('a', 'Read', {}) + zeile({ type: 'assistant', message: { model: '<synthetic>', usage: { input_tokens: 0 }, content: [] } }));
  assert.equal((await q.stand(T0)).projekte[0].haupt.kontext, 1000);
  const b = w.sub('1', { agentType: 'x' }, nutzt('s', 'Read', { file_path: 'lang'.repeat(50) })); await q.stand(T0);
  fs.writeFileSync(b + '.jsonl', nutzt('s', 'Read', {}));
  const s = (await q.stand(T0)).projekte[0].subs; assert.equal(s.length, 1); assert.ok(s[0].seit > T0 - 60e3);
});

test('merkt sich den letzten Schritt je Station', async t => {
  const w = welt(t), q = w.quelle(); w.sitzung();
  w.haupt(nutzt('a', 'Read', { file_path: 'alt.ts' }) + ergebnis('a', 100) + nutzt('b', 'Read', { file_path: 'neu.ts' }) + ergebnis('b', 900) + nutzt('c', 'Bash', { command: 'GEHEIM', description: 'Tests laufen lassen' }));
  const { spuren } = (await q.stand(T0)).projekte[0].haupt;
  assert.deepEqual(spuren.lesen, { tool: 'Read', target: 'neu.ts', zeit: T0 + 900 }); assert.equal(spuren.befehl.target, 'Tests laufen lassen'); assert.equal(spuren.netz, undefined); assert.doesNotMatch(JSON.stringify(spuren), /GEHEIM/);
});

test('ordnet Shell-Befehle nach dem ein, was sie tun', () => {
  const art = (command, name = 'Bash') => beschreibeTool(name, { command, description: 'x' }).cat;
  for (const c of ['cat a.js | head -20', 'cd app && grep -n "rm -rf" x.js', 'git status', 'ls -la; wc -l a', "sed -n '1,20p' a.js", 'grep "a > b" x', 'cat a 2>/dev/null', 'ls 2>&1 | tail -3']) assert.equal(art(c), 'lesen', c);
  for (const c of ["cat > a.js <<'EOF'\nnode los\ncurl x\nEOF", "sed -i 's/a/b/' x.js", 'mkdir -p a && cp x a', 'echo hallo >> log.txt', 'git commit -m "x"']) assert.equal(art(c), 'schreiben', c);
  for (const c of ['curl -s https://a.de | jq .x', 'git push', 'npm install']) assert.equal(art(c), 'netz', c);
  for (const c of ['npm test', 'node build.js > out.txt', 'X=1 node a.js | tail -3', 'echo hallo', '', undefined]) assert.equal(art(c), 'befehl', String(c));
  assert.equal(art('Get-Content a.txt | Select-Object -First 3', 'PowerShell'), 'lesen'); assert.equal(art('Set-Content a.txt x', 'PowerShell'), 'schreiben');
  assert.doesNotMatch(JSON.stringify(beschreibeTool('Bash', { command: 'curl -H GEHEIM' })), /GEHEIM/);
});

test('Verwaltung wie die Aufgabenliste verdeckt kein echtes Tool', async t => {
  const w = welt(t), q = w.quelle(); w.sitzung(); w.haupt(nutzt('a', 'Read', { file_path: 'x.ts' }, { id: 'm' }) + nutzt('b', 'mcp__ccd_turn__update_plan', {}, { id: 'm' }));
  assert.equal((await q.stand(T0)).projekte[0].haupt.text, 'Read x.ts');
});

test('blättert für ältere Schritte weiter zurück, neuere bleiben stehen', async t => {
  const w = welt(t), q = w.quelle(); w.sitzung();
  w.haupt(nutzt('a', 'Edit', { file_path: 'frueher.ts' }) + nutzt('b', 'Read', { file_path: 'alt.ts' }).replace(new Date(T0).toISOString(), new Date(T0 - 60e3).toISOString()));
  w.haupt(zeile({ type: 'user', message: { content: [{ type: 'image', data: 'A'.repeat(5e6) }] } }) + nutzt('c', 'Read', { file_path: 'neu.ts' }));
  const { spuren } = (await q.stand(T0)).projekte[0].haupt;
  assert.equal(spuren.schreiben.target, 'frueher.ts'); assert.equal(spuren.lesen.target, 'neu.ts');
});

test('kennt den Chat der Claude-App und fertige Antworten', async t => {
  const w = welt(t), q = w.quelle(); w.sitzung({ status: 'idle', hostSessionId: 'local_12ab-34' });
  let p = (await q.stand(T0)).projekte[0]; assert.equal(p.chat, 'local_12ab-34'); assert.equal(p.fertig, true);
  w.sitzung({ status: 'idle', promptedAt: undefined, hostSessionId: 'local_x&window=new' });
  p = (await q.stand(T0)).projekte[0]; assert.equal(p.chat, ''); assert.equal(p.fertig, false);
  w.sitzung(); assert.equal((await q.stand(T0)).projekte[0].chat, '');
});

test('neue Sitzung ohne Status ruht seit ihrem Start und nicht seit eben', async t => {
  const w = welt(t); w.sitzung({ status: undefined, statusUpdatedAt: undefined, promptedAt: undefined });
  const p = (await w.quelle().stand(T0)).projekte[0]; assert.equal(p.aktiv, false); assert.equal(p.fertig, false); assert.equal(p.ruhtSeit, T0 - 60000);
});
