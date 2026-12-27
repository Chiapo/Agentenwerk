// Liest den Zustand laufender Claude-Code-Sitzungen aus ~/.claude. Nur lesend.
// Chat-Texte und Befehlszeilen verlassen diese Datei nie, weil darin Zugangsdaten stehen können.
const fs = require('node:fs/promises');
const path = require('node:path');
const { promisify } = require('node:util');
const execFile = promisify(require('node:child_process').execFile);
const { txt } = require('./fenster/sprache.js');

const MINUTE = 60_000;
const ANFANG_MAX = 2 * 1024 * 1024;
const HAPPEN_MAX = 8 * 1024 * 1024;
const NACHKLANG = 4_000;

const KATEGORIE = {
  Read: 'lesen', Grep: 'lesen', Glob: 'lesen', LS: 'lesen', NotebookRead: 'lesen', Skill: 'lesen',
  Edit: 'schreiben', Write: 'schreiben', MultiEdit: 'schreiben', NotebookEdit: 'schreiben', SubagentHandback: 'schreiben',
  WebSearch: 'netz', WebFetch: 'netz',
};
// Reine Verwaltung, das zählt als Nachdenken und nicht als Arbeit an einer Station.
const VERWALTUNG = /^(TodoWrite|Task(Create|Update|List|Get)|ToolSearch|AskUserQuestion|EnterPlanMode|ExitPlanMode|ScheduleWakeup|mcp__ccd_.*)$/;

const NEUTRAL = /^(cd|echo|printf|pwd|export|set|true|false|test|\[|sleep|exit|then|else|fi|do|done|if|for|while|time|wait|write-output|write-host)$/;
const BEFEHLSART = [
  ['schreiben', /^(sed\s(.*\s)?-i|(cat|echo|printf)\b.*>|(tee|cp|mv|mkdir|touch|rm|patch|git\s+(add|commit|apply|mv|rm|stash|merge|rebase)|(set|add|clear)-content|out-file|(new|copy|move|remove|rename)-item)(\s|$))/i],
  ['netz', /^(curl|wget|ssh|scp|gh|git\s+(push|pull|fetch|clone)|(npm|pnpm|yarn|pip3?)\s+(i|install|ci|add|view)|wrangler|invoke-(webrequest|restmethod)|iwr|irm)(\s|$)/i],
  ['lesen', /^(cat|head|tail|less|grep|egrep|rg|find|fd|ls|dir|wc|sed|awk|tree|stat|file|du|df|diff|jq|sort|uniq|cut|tr|which|type|git\s+(status|log|diff|show|blame|branch|grep|ls-files)|get-\S+|select-\S+|test-path|measure-object|where-object|foreach-object|format-\S+)(\s|$)/i],
];
// Claude Code liest und schreibt viel über die Shell. Ohne diese Einteilung stünden alle nur an der Maschine.
function shellArt(befehl) {
  const text = String(befehl ?? '').slice(0, 20_000).replace(/<<-?\s*(['"]?)(\w+)\1[\s\S]*?\n\s*\2(?=\s|$)/g, ' ').replace(/'[^']*'|"[^"]*"/g, 'x').replace(/[0-9&*]?>{1,2}\s*(&[0-9]|\/dev\/null|\$null)/g, ' ');
  const arten = new Set();
  for (const teil of text.split(/&&|\|\||[;|\n]/)) {
    const t = teil.trim().replace(/^[({\s]+/, '').replace(/^(\$?\w+\s*=\s*\S*\s*)+/, '');
    if (!t || t.startsWith('#')) continue;
    const art = BEFEHLSART.find(([, muster]) => muster.test(t));
    if (art) arten.add(art[0]); else if (!NEUTRAL.test(t.split(/\s/)[0].toLowerCase())) arten.add('befehl');
  }
  return ['schreiben', 'netz', 'befehl', 'lesen'].find(a => arten.has(a)) || 'befehl';
}

const warteGrund = grund => /input|elicitation/i.test(grund) ? [txt('Frage'), txt('wartet auf deine Antwort')] : /permission|sandbox|approv/i.test(grund) ? [txt('Freigabe'), txt('wartet auf Freigabe')] : [txt('Meldung'), txt('wartet auf dich')];

const ERSATZ = { '–': '-', '—': '-', '„': '"', '“': '"', '”': '"', '‚': "'", '‘': "'", '’': "'", '…': '...', '→': '>', '·': '-', '•': '-', '€': 'EUR' };

// Die Pixelschrift kennt nur ASCII und deutsche Umlaute.
function sauber(text, max = 60) {
  const s = [...String(text ?? '').normalize('NFC')].map(z => {
    if (ERSATZ[z]) return ERSATZ[z];
    if (/[ -~äöüÄÖÜß]/.test(z)) return z;
    if (/\s/.test(z)) return ' ';
    const basis = z.normalize('NFD')[0];
    return /[ -~]/.test(basis) ? basis : '';
  }).join('').replace(/\s+/g, ' ').trim();
  return s.length > max ? s.slice(0, max).trimEnd() : s;
}

const dateiname = p => String(p ?? '').split(/[\\/]/).filter(Boolean).pop() || '';

function hostname(url) {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; }
}

function beschreibeTool(name, input = {}) {
  const mcp = /^mcp__(.+?)__(.+)$/.exec(name);
  if (mcp) {
    const server = /browser|chrome/i.test(mcp[1]) ? 'Browser' : sauber(mcp[1].replace(/^plugin_/, '').replace(/[0-9a-f]{8}-[0-9a-f-]{27}/, 'Connector').replace(/_/g, ' '), 14);
    return { cat: 'netz', tool: server, target: sauber(mcp[2].replace(/_/g, ' '), 40) };
  }
  let target = '';
  if (name === 'Bash' || name === 'PowerShell') target = input.description || txt('Befehl läuft');
  else if (name === 'WebFetch') target = hostname(input.url);
  // Suchtexte bleiben draußen: Agents suchen auch nach Schlüsseln und Passwörtern.
  else if (name === 'WebSearch') target = txt('im Web');
  else if (name === 'Grep') target = dateiname(input.path) || txt('im Projekt');
  else if (name === 'Glob') target = input.pattern;
  else if (name === 'Agent' || name === 'Task') target = input.description;
  else if (name === 'Skill') target = input.skill;
  else target = dateiname(input.file_path || input.notebook_path || input.path);
  const cat = name === 'Bash' || name === 'PowerShell' ? shellArt(input.command) : KATEGORIE[name] || 'befehl';
  return { cat, tool: sauber(name, 20), target: sauber(target, 60) };
}

function modellname(id) {
  const m = /^claude-([a-z]+)-(\d+)(?:-(\d{1,2}))?(?!\d)/.exec(id || '');
  if (!m) return sauber(id === '<synthetic>' ? '' : id, 16);
  return m[1][0].toUpperCase() + m[1].slice(1) + ' ' + m[2] + (m[3] ? '.' + m[3] : '');
}

function projektname(cwd) {
  if (/[\\/]scratch-workspaces[\\/]/.test(cwd)) return txt('Ohne Ordner');
  const teile = String(cwd).split(/[\\/]/).filter(Boolean);
  const i = teile.indexOf('worktrees');
  if (i > 1 && teile[i - 1] === '.claude') return sauber(teile[i - 2], 24);
  return sauber(teile.at(-1), 24) || txt('Unbekannt');
}

const projektordner = cwd => String(cwd).replace(/[^a-zA-Z0-9]/g, '-');

// Verfolgt eine wachsende JSONL-Datei. Große Dateien (hunderte MB) werden nur am Ende gelesen.
class Protokoll {
  constructor(datei) { this.datei = datei; this.leeren(); }
  leeren() { this.pos = null; this.offen = new Map(); this.letztes = null; this.modell = ''; this.kontext = 0; this.art = ''; this.stop = null; this.nachricht = ''; this.spuren = {}; this.mtime = 0; this.geboren = 0; }

  async lesen() {
    const st = await fs.stat(this.datei);
    if (this.pos !== null && st.size < this.pos) this.leeren();
    this.mtime = st.mtimeMs; this.geboren = st.birthtimeMs;
    if (st.size === this.pos) return;
    const abschnitt = this.pos === null && st.size > ANFANG_MAX;
    let von = this.pos ?? Math.max(0, st.size - ANFANG_MAX);
    if (this.pos === null) this.anfang = von;
    if (st.size - von > HAPPEN_MAX) { von = st.size - HAPPEN_MAX; this.offen.clear(); }
    const puffer = Buffer.alloc(st.size - von);
    const griff = await fs.open(this.datei, 'r');
    let n;
    try { n = (await griff.read(puffer, 0, puffer.length, von)).bytesRead; } finally { await griff.close(); }
    const ende = puffer.lastIndexOf(10, n - 1);
    if (ende < 0) { if (this.pos === null) this.pos = von; return; }
    // Beim Einstieg mitten in der Datei ist die erste Zeile angeschnitten.
    const start = abschnitt || (this.pos !== null && von !== this.pos) ? puffer.indexOf(10) + 1 : 0;
    this.pos = von + ende + 1;
    for (const zeile of puffer.toString('utf8', start, ende).split('\n')) this.zeile(zeile);
  }

  zeile(text) {
    if (!text) return;
    let j;
    try { j = JSON.parse(text); } catch { return; }
    if (j.type !== 'assistant' && j.type !== 'user') return;
    const zeit = Date.parse(j.timestamp) || 0, m = j.message || {};
    this.art = j.type; this.stop = m.stop_reason ?? null;
    // Ergebnisse kommen immer vor der nächsten Nachricht. Was dann noch offen ist, wurde durch einen Absturz abgebrochen.
    const neueNachricht = j.type === 'assistant' && m.id && m.id !== this.nachricht;
    const neueEingabe = j.type === 'user' && !j.isMeta && !(Array.isArray(m.content) && m.content.some(c => c.type === 'tool_result'));
    if (neueNachricht) this.nachricht = m.id;
    if (neueNachricht || neueEingabe) this.offen.clear();
    if (j.type === 'assistant') {
      if (m.model && m.model !== '<synthetic>') this.modell = m.model;
      const u = m.usage;
      if (u && m.model !== '<synthetic>') this.kontext = (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.output_tokens || 0);
    }
    if (!Array.isArray(m.content)) return;
    for (const c of m.content) {
      if (c.type === 'tool_use' && !VERWALTUNG.test(c.name)) { const t = { ...beschreibeTool(c.name, c.input), von: zeit, bis: 0, delegiert: c.name === 'Agent' || c.name === 'Task' }; this.offen.set(c.id, t); this.letztes = t; this.spur(t, zeit); }
      if (c.type === 'tool_result') { const t = this.offen.get(c.tool_use_id); if (t) { t.bis = zeit; this.offen.delete(c.tool_use_id); this.spur(t, zeit); } }
    }
  }

  // Der letzte Schritt je Station. Damit sieht man auch ohne Subagents, was in der Sitzung passiert ist.
  spur(t, zeit) {
    const alt = this.spuren[t.cat];
    if (zeit && (!alt || zeit >= alt.zeit)) this.spuren[t.cat] = { tool: t.tool, target: t.target, zeit };
  }

  // Bildschirmfotos blähen Protokolle auf, dann reicht das Dateiende nicht für alle Stationen. Einmalig wird weiter zurückgeblättert.
  async rueckblick() {
    if (this.geblickt || !this.anfang) return;
    this.geblickt = true;
    const griff = await fs.open(this.datei, 'r');
    try {
      for (let bis = this.anfang, i = 0; i < 6 && bis > 0 && Object.keys(this.spuren).length < 4; i++) {
        const von = Math.max(0, bis - 2 * ANFANG_MAX), puffer = Buffer.alloc(bis - von);
        const { bytesRead } = await griff.read(puffer, 0, puffer.length, von);
        for (const zeile of puffer.toString('utf8', 0, bytesRead).split('\n')) {
          if (!zeile.includes('"tool_use"')) continue;
          let j;
          try { j = JSON.parse(zeile); } catch { continue; }
          if (j.type !== 'assistant' || !Array.isArray(j.message?.content)) continue;
          for (const c of j.message.content) if (c.type === 'tool_use' && !VERWALTUNG.test(c.name)) this.spur(beschreibeTool(c.name, c.input), Date.parse(j.timestamp) || 0);
        }
        bis = von;
      }
    } finally { await griff.close(); }
  }

  // Kurze Tools sind oft nach Millisekunden fertig. Der Nachklang hält sie sichtbar.
  taetigkeit(jetzt) {
    const offen = [...this.offen.values()].at(-1);
    const t = offen || (this.letztes && jetzt - this.letztes.bis < NACHKLANG ? this.letztes : null);
    if (!t) return { cat: 'denken', tool: '', target: txt('denkt nach'), text: txt('denkt nach') };
    return { cat: t.cat, tool: t.tool, target: t.target || t.tool, text: (t.tool + ' ' + t.target).trim() };
  }
}

const lebt = pid => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
const jsonDatei = async f => JSON.parse(await fs.readFile(f, 'utf8'));
// Dateien werden während des Schreibens gelesen oder gerade gelöscht. Nur das ist erlaubt, alles andere ist ein echter Fehler.
const fluechtig = e => e.code === 'ENOENT' || e.code === 'EBUSY' || e.code === 'EPERM' || e instanceof SyntaxError;

// Windows vergibt Prozessnummern neu. Nur die Startzeit verrät, ob es noch derselbe Prozess ist.
class Prozesse {
  constructor() { this.geprueft = new Map(); this.offen = new Map(); this.arbeitet = null; }
  istAktiv(s) {
    const key = s.pid + ':' + s.procStart;
    if (!lebt(s.pid)) { this.geprueft.delete(key); return false; }
    if (!s.procStart) return true;
    if (!this.geprueft.has(key)) { this.offen.set(key, s); this.arbeitet ||= this.pruefen().finally(() => { this.arbeitet = null; }); }
    return this.geprueft.get(key) !== false;
  }
  async pruefen() {
    await null;
    const liste = [...this.offen]; this.offen.clear();
    const befehl = 'Get-Process -Id ' + liste.map(([, s]) => s.pid).join(',') + ' -ErrorAction SilentlyContinue | ForEach-Object { "$($_.Id) $($_.StartTime.ToFileTimeUtc())" }; exit 0';
    const zeiten = new Map();
    try {
      const { stdout } = await execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', befehl], { windowsHide: true, timeout: 15000 });
      for (const [, pid, zeit] of stdout.matchAll(/^(\d+) (\d+)\s*$/gm)) zeiten.set(pid, zeit);
    } catch (e) { console.error('Startzeiten der Prozesse nicht lesbar, Sitzungen gelten als aktiv:', e.message); }
    for (const [key, s] of liste) { const zeit = zeiten.get(String(s.pid)); this.geprueft.set(key, !zeit || zeit === String(s.procStart)); }
  }
}

const RANG = { waiting: 2, busy: 1 };
// Dieselbe Sitzung kann in zwei Prozessen offen sein. Es zählt der Prozess, in dem etwas passiert.
function einmalig(sitzungen) {
  const beste = new Map();
  for (const s of sitzungen) {
    const b = beste.get(s.sessionId), r = (RANG[s.status] || 0) - (b ? RANG[b.status] || 0 : 0);
    if (!b || r > 0 || (r === 0 && (s.updatedAt || 0) > (b.updatedAt || 0))) beste.set(s.sessionId, s);
  }
  return [...beste.values()];
}

class Quelle {
  constructor(wurzel, { istAktiv } = {}) {
    const prozesse = new Prozesse();
    this.wurzel = wurzel; this.istAktiv = istAktiv || (s => prozesse.istAktiv(s));
    this.protokolle = new Map(); this.sitzungen = new Map(); this.metas = new Map(); this.orte = new Map(); this.letzte = new Map();
  }

  // Meist verrät der Arbeitsordner den Ablageort. Bei langen Pfaden und fortgesetzten Sitzungen liegt das Protokoll woanders.
  async ort(s, jetzt) {
    const projekte = path.join(this.wurzel, 'projects'), direkt = path.join(projekte, projektordner(s.cwd), s.sessionId);
    const da = basis => fs.access(basis + '.jsonl').then(() => true, e => { if (e.code === 'ENOENT') return false; throw e; });
    if (await da(direkt)) return direkt;
    const merk = this.orte.get(s.sessionId);
    if (merk && (merk.basis || jetzt - merk.gesucht < 10_000)) return merk.basis || direkt;
    let basis = null;
    try { for (const d of await fs.readdir(projekte)) if (await da(path.join(projekte, d, s.sessionId))) { basis = path.join(projekte, d, s.sessionId); break; } }
    catch (e) { if (e.code !== 'ENOENT') throw e; }
    this.orte.set(s.sessionId, { basis, gesucht: jetzt });
    return basis || direkt;
  }

  protokoll(datei) {
    if (!this.protokolle.has(datei)) this.protokolle.set(datei, new Protokoll(datei));
    return this.protokolle.get(datei);
  }

  async stand(jetzt = Date.now()) {
    const ordner = path.join(this.wurzel, 'sessions');
    let namen;
    try { namen = (await fs.readdir(ordner)).filter(n => /^\d+\.json$/.test(n)); }
    catch (e) { if (e.code === 'ENOENT') return { grund: txt('Keine Claude-Code-Daten gefunden'), projekte: [] }; throw e; }
    const gelesen = await Promise.all(namen.map(async n => {
      try { const s = await jsonDatei(path.join(ordner, n)); this.sitzungen.set(n, s); return s; }
      catch (e) { if (!fluechtig(e)) throw e; return e.code === 'ENOENT' ? null : this.sitzungen.get(n) || null; }
    }));
    const aktive = einmalig(gelesen.filter(s => s && s.sessionId && s.cwd && Number.isInteger(s.pid) && this.istAktiv(s)));
    let grund = '';
    const projekte = await Promise.all(aktive.map(async s => {
      try { const p = await this.sitzung(s, jetzt); this.letzte.set(s.sessionId, p); return p; }
      catch (e) { console.error('Sitzung nicht lesbar:', e); grund = txt('Eine Sitzung ist nicht lesbar: {grund}', { grund: e.code || e.message }); return this.letzte.get(s.sessionId); }
    }));
    this.aufraeumen(aktive, namen);
    return { grund, projekte: projekte.filter(Boolean) };
  }

  aufraeumen(aktive, namen) {
    const ids = aktive.map(s => s.sessionId);
    for (const karte of [this.protokolle, this.metas]) for (const datei of karte.keys()) if (!ids.some(id => datei.includes(id))) karte.delete(datei);
    for (const karte of [this.orte, this.letzte]) for (const id of karte.keys()) if (!ids.includes(id)) karte.delete(id);
    for (const n of this.sitzungen.keys()) if (!namen.includes(n)) this.sitzungen.delete(n);
  }

  async sitzung(s, jetzt) {
    const basis = await this.ort(s, jetzt), p = this.protokoll(basis + '.jsonl');
    try { await p.lesen(); if (s.status !== 'idle') await p.rueckblick(); } catch (e) { if (!fluechtig(e)) throw e; }
    const subs = await this.subagents(path.join(basis, 'subagents'), s, jetzt);
    const wartet = s.status === 'waiting', arbeitet = s.status === 'busy';
    let tat;
    if (wartet) {
      const [tool, text] = warteGrund(s.waitingFor || ''), offen = [...p.offen.values()].at(-1);
      const ziel = tool === txt('Freigabe') && offen ? offen.target || offen.tool : '';
      tat = { cat: 'wartet', tool, target: ziel || txt('für dich'), text: text + (ziel ? ': ' + ziel : '') };
    } else if (arbeitet) tat = p.taetigkeit(jetzt);
    else tat = { cat: 'denken', tool: txt('Pause'), target: 'Subagents', text: txt('wartet auf Subagents') };
    return {
      id: s.sessionId, chat: /^local_[A-Za-z0-9-]{1,64}$/.test(s.hostSessionId) ? s.hostSessionId : '', fertig: s.status === 'idle' && !!s.promptedAt, name: projektname(s.cwd), titel: sauber(s.name) || txt('Ohne Titel'), start: s.startedAt || 0,
      aktiv: wartet || arbeitet || subs.length > 0, // Eine neue Sitzung ohne erste Nachricht hat noch keinen Status. Sie ruht seit ihrem Start.
      ruhtSeit: s.statusUpdatedAt || s.updatedAt || s.startedAt || jetzt,
      haupt: { ...tat, modell: modellname(p.modell), seit: (arbeitet || wartet) && s.promptedAt || s.statusUpdatedAt || jetzt, kontext: p.kontext, spuren: { ...p.spuren } }, subs,
    };
  }

  async subagents(ordner, s, jetzt) {
    let namen;
    try { namen = await fs.readdir(ordner, { recursive: true }); }
    catch (e) { if (e.code === 'ENOENT') return []; throw e; }
    const liste = await Promise.all(namen.filter(n => /agent-[^\\/]+\.jsonl$/.test(n)).map(async n => {
      try { return await this.subagent(path.join(ordner, n), s, jetzt); }
      catch (e) { if (!fluechtig(e)) throw e; return null; }
    }));
    // Wer auf einen eigenen Subagent wartet, schreibt selbst nichts. Er bleibt, solange noch einer arbeitet.
    const da = liste.filter(Boolean), arbeitet = da.some(a => !a.still);
    return da.filter(a => !a.still || arbeitet).sort((a, b) => a.seit - b.seit);
  }

  async subagent(datei, s, jetzt) {
    const st = await fs.stat(datei);
    if (st.mtimeMs < (s.startedAt || 0)) return null;
    // Ein Befehl darf höchstens 10 Minuten laufen. Während die Sitzung auf den User wartet, steht diese Uhr.
    const still = (s.status === 'waiting' && s.statusUpdatedAt || jetzt) - st.mtimeMs > 11 * MINUTE;
    const metaDatei = datei.replace(/jsonl$/, 'meta.json'), mst = await fs.stat(metaDatei);
    let meta = this.metas.get(metaDatei);
    if (!meta || meta.mtime !== mst.mtimeMs) { meta = { ...await jsonDatei(metaDatei), mtime: mst.mtimeMs }; this.metas.set(metaDatei, meta); }
    if (meta.finished) return null;
    const p = this.protokoll(datei);
    await p.lesen();
    // Ältere Versionen schreiben kein "finished". Dann zählt das reguläre Ende oder langes Schweigen.
    const zuende = p.art === 'assistant' && p.stop === 'end_turn' && !p.offen.size;
    const verstummt = !p.offen.size && jetzt - p.mtime > 5 * MINUTE;
    if (zuende || verstummt || (still && ![...p.offen.values()].some(t => t.delegiert))) return null;
    return { still, id: path.basename(datei, '.jsonl'), typ: sauber(meta.agentType, 24) || 'general-purpose', titel: sauber(meta.description) || txt('Ohne Beschreibung'), modell: modellname(p.modell || meta.model), seit: p.geboren, kontext: p.kontext, ...p.taetigkeit(jetzt) };
  }
}

module.exports = { Quelle, Prozesse, beschreibeTool, modellname, projektname, projektordner, sauber };
