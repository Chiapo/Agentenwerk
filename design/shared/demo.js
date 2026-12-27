// Beispieldaten für die Entwurfsphase. Die echte App ersetzt nur diese Datei:
// Die Varianten lesen ausschließlich Demo.state.projects und Demo.tick().
const Demo = (() => {
  let seed = 7;
  const rnd = () => {
    seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  const pick = a => a[Math.floor(rnd() * a.length)];
  const between = (a, b) => a + rnd() * (b - a);

  const ACTIONS = {
    lesen: [['Read', 'cart.ts'], ['Grep', 'priceRule'], ['Read', 'schema.sql'], ['Glob', '*.test.ts'], ['Read', 'README.md'], ['Grep', 'TODO']],
    schreiben: [['Edit', 'checkout.tsx'], ['Write', 'preise.test.ts'], ['Edit', 'router.go'], ['Edit', 'theme.css'], ['Write', 'import.py']],
    befehl: [['Bash', 'npm test'], ['Bash', 'git diff'], ['PowerShell', 'dotnet build'], ['Bash', 'pytest -q'], ['Bash', 'npm run lint']],
    netz: [['WebSearch', 'WebGL Bloom'], ['WebFetch', 'docs.python.org'], ['WebFetch', 'developer.mozilla.org'], ['WebSearch', 'SQLite WAL']],
    denken: [['', 'denkt nach']],
    wartet: [['Bash', 'git push'], ['Bash', 'npm install']],
  };
  const TYPES = {
    'Explore': { mix: { lesen: 8, befehl: 1, denken: 2 }, model: 'Haiku 5.5', jobs: ['Preisregeln finden', 'Alte Importe suchen', 'Aufrufer auflisten'] },
    'executor': { mix: { schreiben: 5, befehl: 3, lesen: 2, denken: 1 }, model: 'Sonnet 5.6', jobs: ['Rabattlogik umbauen', 'Tests ergänzen', 'Routen umbenennen'] },
    'web-fetch': { mix: { netz: 8, denken: 2 }, model: 'Haiku 5.5', jobs: ['API-Doku lesen', 'Changelog prüfen', 'Beispiele sammeln'] },
    'general-purpose': { mix: { lesen: 3, befehl: 3, schreiben: 2, netz: 2, denken: 2 }, model: 'Sonnet 5.6', jobs: ['Auf Bugs prüfen', 'Ladezeit messen', 'Daten abgleichen'] },
    'Plan': { mix: { lesen: 4, denken: 4 }, model: 'Opus 5.6', jobs: ['Umbau planen', 'Schritte festlegen'] },
  };
  const MAIN_MIX = { denken: 4, lesen: 3, schreiben: 3, befehl: 3 };

  let nextId = 1, now = 0;
  const weighted = mix => {
    let r = rnd() * Object.values(mix).reduce((a, b) => a + b, 0);
    for (const k in mix) if ((r -= mix[k]) <= 0) return k;
    return Object.keys(mix)[0];
  };
  const act = (a, cat) => {
    a.cat = cat;
    [a.tool, a.target] = pick(ACTIONS[cat]);
    a.step++;
    a.nextAt = now + (cat === 'wartet' ? between(9, 14) : between(2.5, 7));
    a.tokens += Math.round(between(300, 2600));
  };
  const makeAgent = (project, type, job, age = 0) => {
    const a = { id: nextId++, project: project.id, main: type === 'Hauptagent', type, title: job, model: type === 'Hauptagent' ? 'Opus 5.6' : TYPES[type].model, bornAt: now - age, tokens: Math.round(age * 210), step: 0, state: 'active' };
    a.endsAt = a.main ? Infinity : now + between(28, 75);
    act(a, weighted(a.main ? MAIN_MIX : TYPES[type].mix));
    return a;
  };
  const log = [];
  const say = (project, agent, text) => { log.unshift({ at: now, project: project.name, type: agent.type, text }); log.length = Math.min(log.length, 12); };
  const spawn = (p, type, age) => {
    type = type || pick(Object.keys(TYPES));
    const a = makeAgent(p, type, pick(TYPES[type].jobs), age);
    p.subs.push(a);
    say(p, a, 'gestartet: ' + a.title);
  };

  const state = { projects: [], log };
  const SCENARIOS = {
    normal: [
      ['webshop', 'Checkout umbauen', ['Explore', 'executor', 'web-fetch', 'general-purpose']],
      ['lager-api', 'Bestand live abgleichen', ['Explore', 'Plan']],
      ['wetter-app', 'Regenradar einbauen', ['web-fetch', 'executor', 'general-purpose']],
      ['mini-spiel', 'Gegner balancieren', []],
    ],
    viel: [
      ['webshop', 'Checkout umbauen', ['Explore', 'executor', 'web-fetch', 'general-purpose', 'executor', 'Plan']],
      ['webshop', 'Suche beschleunigen', ['Explore', 'general-purpose'], 2],
      ['lager-api', 'Bestand live abgleichen', ['Explore', 'Plan', 'executor', 'Explore']],
      ['mini-spiel', 'Gegner balancieren', []],
      ['wetter-app', 'Regenradar einbauen', ['web-fetch', 'executor', 'general-purpose']],
      ['foto-archiv', 'Dubletten finden', []],
      ['notizbuch', 'PDF-Export', ['executor']],
      ['kassenbuch', 'Import prüfen', []],
    ],
    leer: [
      ['webshop', 'Checkout umbauen', []], ['lager-api', 'Bestand live abgleichen', []],
      ['wetter-app', 'Regenradar einbauen', []], ['mini-spiel', 'Gegner balancieren', []],
    ],
  };
  const load = name => {
    if (!SCENARIOS[name]) throw new Error('Unbekannter Testfall: ' + name);
    state.projects.length = 0; log.length = 0;
    SCENARIOS[name].forEach(([title, job, subs, session = 1], i) => {
      const p = { id: i + 1, name: title, session, title: job, active: subs.length > 0, subs: [], idleSince: subs.length ? null : -760 - i * 900, target: subs.length };
      p.main = makeAgent(p, 'Hauptagent', job, 300 + i * 90);
      subs.forEach((t, k) => spawn(p, t, 12 + k * 17));
      state.projects.push(p);
    });
    if (name === 'leer') return;
    // Fester Start, damit der erste Blick unterschiedliche Tätigkeiten zeigt.
    ['schreiben', 'befehl', 'lesen'].forEach((cat, i) => act(state.projects[i].main, cat));
    state.projects[1].main.nextAt = 6;
  };
  // Lässt ein ruhendes Projekt aufwachen und wieder einschlafen, damit man den Übergang beurteilen kann.
  const cycle = p => { p.wakeAt = now + 14; p.cycle = true; };

  const tick = t => {
    now = t;
    for (const p of state.projects) {
      if (p.cycle && !p.active && now >= p.wakeAt) { p.active = true; p.target = 2; p.sleepAt = now + 45; p.main.bornAt = now; act(p.main, 'denken'); say(p, p.main, 'gestartet: ' + p.title); }
      if (p.cycle && p.active && now >= p.sleepAt) { p.active = false; p.subs = []; p.idleSince = now; p.wakeAt = now + 25; say(p, p.main, 'fertig: ' + p.title); }
      if (!p.active) continue;
      if (now >= p.main.nextAt) act(p.main, p.main.cat !== 'wartet' && rnd() < (p.id === 2 ? .3 : .06) ? 'wartet' : weighted(MAIN_MIX));
      for (const a of p.subs) {
        if (now >= a.endsAt) { a.state = 'done'; say(p, a, 'fertig: ' + a.title); }
        else if (now >= a.nextAt) act(a, weighted(TYPES[a.type].mix));
      }
      p.subs = p.subs.filter(a => a.state !== 'done');
      if (p.subs.length < p.target && !(p.respawnAt > now)) {
        if (p.respawnAt) { spawn(p); p.respawnAt = 0; } else p.respawnAt = now + between(3, 9);
      }
    }
  };

  const duration = s => s < 60 ? Math.floor(s) + ' s' : Math.floor(s / 60) + ' min ' + String(Math.floor(s % 60)).padStart(2, '0') + ' s';
  const tokens = n => n < 1000 ? String(n) : (n / 1000).toFixed(1).replace('.', ',') + 'k';
  load('normal');
  return {
    state, tick, load, cycle,
    ago: at => 'vor ' + duration(now - at),
    age: a => duration(now - a.bornAt),
    idle: p => { const m = Math.floor((now - p.idleSince) / 60); return m < 1 ? 'gerade fertig' : 'ruht seit ' + m + ' min'; },
    tokens: a => tokens(a.tokens),
    doing: a => a.cat === 'wartet' ? 'wartet auf dich: ' + a.target : a.tool ? a.tool + ' ' + a.target : a.target,
    short: type => type === 'general-purpose' ? 'general' : type,
    counts: () => {
      const all = state.projects.flatMap(p => p.active ? [p.main, ...p.subs] : []);
      return { projects: new Set(state.projects.filter(p => p.active).map(p => p.name)).size, subs: all.filter(a => !a.main).length, waiting: all.filter(a => a.cat === 'wartet').length };
    },
    find: id => { for (const p of state.projects) for (const a of [p.main, ...p.subs]) if (a.id === id) return { project: p, agent: a }; return null; },
  };
})();
