// Im Code steht Deutsch, hier steht die englische Fassung. Ein Test prüft, dass kein Text fehlt.
const Sprache = (() => {
  const EN = {
    // Fenster, Menü, Meldungen
    'Einstellungen': 'Settings', 'Minimieren': 'Minimize', 'Maximieren': 'Maximize', 'Schließen': 'Close',
    'Röhreneffekt': 'CRT effect', 'Stark': 'Strong', 'Leicht': 'Light', 'Aus': 'Off', 'Immer im Vordergrund': 'Always on top', 'Vollbild': 'Full screen', 'Mit Windows starten': 'Start with Windows', 'Beenden': 'Quit',
    'Automatisch': 'Automatic', 'Der Chat lässt sich nicht öffnen.': 'The chat could not be opened.', 'Daten nicht lesbar: {grund}': 'Cannot read data: {grund}',
    'Die Grafik lässt sich nicht starten: {grund}': 'The graphics could not be started: {grund}', 'WebGL ist nicht verfügbar. Ohne WebGL gibt es kein Röhrenbild.': 'WebGL is not available. The CRT picture needs WebGL.',

    // Was die Agents tun
    'denkt nach': 'thinking', 'denkt': 'thinking', 'Befehl läuft': 'running command', 'im Web': 'on the web', 'im Projekt': 'in project', 'Pause': 'Paused', 'wartet auf Subagents': 'waiting for subagents',
    'Frage': 'Question', 'Freigabe': 'Approval', 'Meldung': 'Message', 'wartet auf deine Antwort': 'waiting for your answer', 'wartet auf Freigabe': 'waiting for approval', 'wartet auf dich': 'waiting for you', 'für dich': 'for you',
    'Ohne Ordner': 'No folder', 'Ohne Titel': 'Untitled', 'Ohne Beschreibung': 'No description', 'Unbekannt': 'Unknown',
    'Keine Claude-Code-Daten gefunden': 'No Claude Code data found', 'Eine Sitzung ist nicht lesbar: {grund}': 'Cannot read a session: {grund}',

    // Zeiten und Ereignisse
    '{n} Tag': '{n} day', '{n} Tagen': '{n} days', 'vor {zeit}': '{zeit} ago', 'ruht seit {zeit}': 'idle for {zeit}', 'gerade fertig': 'just finished',
    'gestartet: {titel}': 'started: {titel}', 'fertig: {titel}': 'done: {titel}', 'legt los: {titel}': 'gets to work: {titel}',

    // Fabrik
    'Hauptagent': 'Main agent', 'Subagent {typ}': 'Subagent {typ}', 'ruht': 'idle', 'fertig': 'done', 'fertig, du bist dran': 'done, your turn', 'Klick öffnet den Chat': 'Click opens the chat',
    '{an} von {alle} Sitzungen aktiv': '{an} of {alle} sessions active', 'Hauptagent arbeitet allein': 'Main agent works alone', '1 Subagent': '1 subagent', '{n} Subagents': '{n} subagents', 'Ruhende Sitzungen': 'Idle sessions',
    '1 Sitzung aktiv': '1 session active', '{n} Sitzungen aktiv': '{n} sessions active', 'Kein Signal': 'No signal', 'Schichtende': 'Shift is over', 'Niemand wartet auf dich': 'Nobody is waiting for you',
    '1 wartet auf dich': '1 waiting for you', '{n} warten auf dich': '{n} waiting for you', '{n} fertig': '{n} done', '{n} fertig, du bist dran': '{n} done, your turn', 'Siehe Anzeige rechts': 'See display on the right', 'Alle Projekte ruhen': 'All projects are idle',
    'Störung': 'Malfunction', 'Gerade arbeitet niemand.': 'Nobody is working right now.', 'Starte Claude Code in einem': 'Start Claude Code in a project', 'Projekt, dann geht hier Licht an.': 'and the lights go on.',
    'Projekt': 'Project', 'Laufzeit': 'Runtime', 'Kontext': 'Context', '{titel} wartet auf dich': '{titel} is waiting for you',
    'Esc Kamera zurück': 'Esc resets camera', 'Mausrad scrollen': 'Scroll with wheel', 'Klick folgt einem Agent': 'Click follows an agent',

    // Beispieldaten
    'preise.test.ts': 'prices.test.ts', 'Tests laufen lassen': 'Run the tests', 'Änderungen prüfen': 'Check changes', 'App bauen': 'Build the app', 'Hochladen': 'Upload',
    'Preisregeln finden': 'Find price rules', 'Alte Importe suchen': 'Find old imports', 'Rabattlogik umbauen': 'Rework discounts', 'Tests ergänzen': 'Add tests', 'API-Doku lesen': 'Read API docs', 'Changelog prüfen': 'Check changelog', 'Auf Bugs prüfen': 'Check for bugs', 'Ladezeit messen': 'Measure load time', 'Umbau planen': 'Plan the rework',
    'lager-api': 'stock-api', 'wetter-app': 'weather-app', 'mini-spiel': 'mini-game', 'notizbuch': 'notebook',
    'Checkout umbauen': 'Rebuild checkout', 'Bestand live abgleichen': 'Sync stock live', 'Regenradar einbauen': 'Add rain radar', 'Gegner balancieren': 'Balance enemies', 'Suche beschleunigen': 'Speed up search', 'Suche beschleunigen und Filter neu ordnen': 'Speed up search and reorder filters', 'Newsletter-Anmeldung reparieren': 'Fix newsletter signup', 'Bilder verkleinern': 'Shrink images', 'Lieferscheine drucken': 'Print delivery notes', 'PDF-Export': 'PDF export',
  };

  let aktuell = 'de';
  const txt = (text, werte = {}) => {
    const satz = aktuell === 'de' ? text : EN[text];
    if (satz === undefined) throw new Error('Übersetzung fehlt: ' + text);
    return satz.replace(/\{(\w+)\}/g, (_, k) => werte[k]);
  };
  return { EN, txt, setze: s => { aktuell = s === 'de' ? 'de' : 'en'; } };
})();
if (typeof module !== 'undefined') module.exports = Sprache;
else { const s = new URLSearchParams(location.search).get('sprache'); Sprache.setze(s); document.documentElement.lang = s; }
