// Übersetzt die Momentaufnahmen aus dem Hauptprozess in dauerhafte Objekte, die sich animieren lassen.
const Daten = (() => {
  const { txt } = typeof require === 'undefined' ? Sprache : require('./sprache.js');
  const state = { projects: [], log: [], problem: '' };
  const nummern = new Map(), bekannt = new Map();
  let now = Date.now() / 1000, erster = true, laufend = 1;

  const nummer = key => { if (!nummern.has(key)) nummern.set(key, laufend++); return nummern.get(key); };
  const say = (p, type, text) => { state.log.unshift({ at: now, project: p.name, type, text }); state.log.length = Math.min(state.log.length, 12); };
  const agent = (alt, key, project, d, main) => Object.assign(alt || { id: nummer(key), key, project: project.id, main }, {
    type: main ? 'Hauptagent' : d.typ, title: main ? project.title : d.titel, model: d.modell || '', bornAt: d.seit / 1000, kontext: d.kontext, cat: d.cat, tool: d.tool, target: d.target, text: d.text, spuren: d.spuren || {},
  });

  const merge = stand => {
    now = Date.now() / 1000;
    state.problem = stand.grund;
    // Bei einem Lesefehler bleibt das letzte Bild stehen, sonst würde die ganze Fabrik kurz leer laufen.
    if (!stand.projekte) return;
    for (const s of stand.projekte) {
      const neu = !bekannt.has(s.id), p = bekannt.get(s.id) || { id: s.id, subs: [], start: s.start };
      const vorher = { active: p.active, wait: p.main && p.main.cat === 'wartet' };
      Object.assign(p, { name: s.name, title: s.titel, chat: s.chat, fertig: s.fertig, active: s.aktiv, idleSince: s.ruhtSeit / 1000 });
      if (p.active) p.gesehen = false;
      p.main = agent(p.main, s.id, p, s.haupt, true);
      const alte = new Map(p.subs.map(a => [a.key, a]));
      p.subs = s.subs.map(d => { const key = s.id + d.id, a = agent(alte.get(key), key, p, d, false); if (!alte.has(key) && !erster) say(p, a.type, txt('gestartet: {titel}', { titel: a.title })); alte.delete(key); return a; });
      for (const a of alte.values()) say(p, a.type, txt('fertig: {titel}', { titel: a.title }));
      if (!erster) {
        if (p.active && !vorher.active) say(p, 'Hauptagent', txt('legt los: {titel}', { titel: p.title }));
        if (!p.active && vorher.active) say(p, 'Hauptagent', txt('fertig: {titel}', { titel: p.title }));
        if (p.active && p.main.cat === 'wartet' && !vorher.wait) say(p, 'Hauptagent', p.main.text + ' (' + p.title + ')');
      }
      if (neu) bekannt.set(s.id, p);
    }
    const da = new Set(stand.projekte.map(s => s.id));
    for (const id of bekannt.keys()) if (!da.has(id)) bekannt.delete(id);
    // Projekte in der Reihenfolge ihres ersten Starts, Sitzungen desselben Projekts direkt untereinander.
    const erst = new Map();
    for (const p of bekannt.values()) erst.set(p.name, Math.min(erst.get(p.name) ?? Infinity, p.start));
    state.projects = [...bekannt.values()].sort((a, b) => erst.get(a.name) - erst.get(b.name) || a.name.localeCompare(b.name) || a.start - b.start);
    erster = false;
  };

  const dauer = s => { s = Math.max(0, s); return s < 60 ? Math.floor(s) + ' s' : s < 3600 ? Math.floor(s / 60) + ' min ' + String(Math.floor(s % 60)).padStart(2, '0') + ' s' : Math.floor(s / 3600) + ' h ' + String(Math.floor(s % 3600 / 60)).padStart(2, '0') + ' min'; };
  const grob = s => s < 60 ? '' : s < 3600 ? Math.floor(s / 60) + ' min' : s < 86400 ? Math.floor(s / 3600) + ' h' : txt(s < 172800 ? '{n} Tag' : '{n} Tagen', { n: Math.floor(s / 86400) });
  const zeit = at => grob(now - at) || Math.max(0, Math.floor(now - at)) + ' s';
  return {
    state, merge, zeit, tick: () => { now = Date.now() / 1000; },
    age: a => dauer(now - a.bornAt),
    ago: at => txt('vor {zeit}', { zeit: zeit(at) }),
    since: ms => now - ms / 1000,
    // Eine fertige Antwort gilt eine halbe Stunde als neu, danach ruht die Sitzung einfach.
    done: p => !p.active && p.fertig && !p.gesehen && now - p.idleSince < 1800,
    gesehen: p => { if (!p.active) p.gesehen = true; },
    // Oben bleibt die feste Projektreihenfolge, unten liegt die zuletzt benutzte Sitzung zuerst.
    stapel: fs => [...fs.filter(f => !f.unten), ...fs.filter(f => f.unten).sort((a, b) => b.p.idleSince - a.p.idleSince)],
    idleFor: p => now - p.idleSince,
    idle: p => { const g = grob(now - p.idleSince); return g ? txt('ruht seit {zeit}', { zeit: g }) : txt('gerade fertig'); },
    kontext: a => a.kontext < 1000 ? String(a.kontext) : Math.round(a.kontext / 1000) + 'k',
    doing: a => a.text,
    short: type => type === 'general-purpose' ? 'general' : type === 'Hauptagent' ? txt('Hauptagent') : type,
    counts: () => {
      const an = state.projects.filter(p => p.active);
      return { sessions: an.length, projects: new Set(an.map(p => p.name)).size, subs: an.reduce((n, p) => n + p.subs.length, 0), waiting: an.filter(p => p.main.cat === 'wartet').length, done: state.projects.filter(Daten.done).length };
    },
    find: id => { for (const p of state.projects) for (const a of [p.main, ...p.subs]) if (a.id === id) return { project: p, agent: a }; return null; },
  };
})();
if (typeof module !== 'undefined') module.exports = Daten;
