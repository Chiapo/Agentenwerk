// Liefert erfundene Sitzungen im selben Format wie quelle.js. Start mit: npm start -- --demo=viel
const { txt } = require('./fenster/sprache.js');

const aktionen = () => ({
  lesen: [['Read', 'cart.ts'], ['Grep', 'src'], ['Read', 'schema.sql'], ['Glob', '*.test.ts']],
  schreiben: [['Edit', 'checkout.tsx'], ['Write', txt('preise.test.ts')], ['Edit', 'theme.css']],
  befehl: [['Bash', txt('Tests laufen lassen')], ['Bash', txt('Änderungen prüfen')], ['PowerShell', txt('App bauen')]],
  netz: [['WebSearch', txt('im Web')], ['WebFetch', 'docs.python.org'], ['Browser', 'read page']],
  denken: [['', txt('denkt nach')]],
});
const typen = () => ({
  'Explore': ['lllllbd', 'Haiku 5.5', [txt('Preisregeln finden'), txt('Alte Importe suchen')]], 'executor': ['sssbbld', 'Sonnet 5.6', [txt('Rabattlogik umbauen'), txt('Tests ergänzen')]],
  'web-fetch': ['nnnnnd', 'Haiku 5.5', [txt('API-Doku lesen'), txt('Changelog prüfen')]], 'general-purpose': ['llbbsnd', 'Sonnet 5.6', [txt('Auf Bugs prüfen'), txt('Ladezeit messen')]], 'Plan': ['lldd', 'Opus 5.6', [txt('Umbau planen')]],
});
const KURZ = { l: 'lesen', s: 'schreiben', b: 'befehl', n: 'netz', d: 'denken' };
const faelle = () => ({
  normal: [['webshop', txt('Checkout umbauen'), 4], [txt('lager-api'), txt('Bestand live abgleichen'), 2], [txt('wetter-app'), txt('Regenradar einbauen'), 3], [txt('mini-spiel'), txt('Gegner balancieren'), -1]],
  viel: [['webshop', txt('Checkout umbauen'), 6], ['webshop', txt('Suche beschleunigen und Filter neu ordnen'), 2], ['webshop', txt('Newsletter-Anmeldung reparieren'), 0], ['webshop', txt('Bilder verkleinern'), -1], [txt('lager-api'), txt('Bestand live abgleichen'), 4], [txt('wetter-app'), txt('Regenradar einbauen'), 3], [txt('mini-spiel'), txt('Gegner balancieren'), -1], [txt('notizbuch'), txt('PDF-Export'), 1]],
  allein: [['webshop', txt('Checkout umbauen'), 0], ['webshop', txt('Suche beschleunigen'), 0], [txt('lager-api'), txt('Bestand live abgleichen'), 2], [txt('wetter-app'), txt('Regenradar einbauen'), 0], [txt('mini-spiel'), txt('Gegner balancieren'), -1]],
  wechsel: [['webshop', txt('Checkout umbauen'), -1], ['webshop', txt('Suche beschleunigen'), 2], ['webshop', txt('Newsletter-Anmeldung reparieren'), -1], ['webshop', txt('Bilder verkleinern'), -1], [txt('lager-api'), txt('Bestand live abgleichen'), -1], [txt('lager-api'), txt('Lieferscheine drucken'), 1], [txt('wetter-app'), txt('Regenradar einbauen'), 0], [txt('mini-spiel'), txt('Gegner balancieren'), -1], [txt('notizbuch'), txt('PDF-Export'), -1]],
  leer: [['webshop', txt('Checkout umbauen'), -1], [txt('lager-api'), txt('Bestand live abgleichen'), -1], [txt('wetter-app'), txt('Regenradar einbauen'), -1]],
});
const pick = a => a[Math.floor(Math.random() * a.length)];

class DemoQuelle {
  constructor(fall = 'normal') {
    const FAELLE = faelle(); this.aktion = aktionen(); this.typ = typen();
    if (!FAELLE[fall]) throw new Error('Unbekannter Demo-Fall: ' + fall + '. Möglich: ' + Object.keys(FAELLE).join(', '));
    const t = Date.now(); this.nr = 0;
    this.s = FAELLE[fall].map(([name, titel, n], i) => ({ id: 'demo' + i, chat: 'local_demo' + i, fertig: n < 0, name, titel, soll: Math.max(0, n), aktiv: n >= 0, start: t - 1e6 + i, ruhtSeit: t - (i % 2 ? 7e5 : 36e5), haupt: this.tat({ modell: 'Opus 5.6', seit: t - (i + 1) * 95e3, kontext: 40000 + i * 21000, mix: 'llssbbndd', spuren: { lesen: { tool: 'Read', target: 'cart.ts', zeit: t - 14e4 }, befehl: { tool: 'Bash', target: txt('Tests laufen lassen'), zeit: t - 42e3 } } }, t), subs: [] }));
    for (const s of this.s) for (let k = 0; k < s.soll; k++) s.subs.push(this.sub(t, k * 17e3));
    this.wartetAb = t + 8e3; this.wechselAb = fall === 'wechsel' ? t + 9e3 : Infinity;
  }
  tat(a, t) { const cat = KURZ[pick(a.mix)], [tool, target] = pick(this.aktion[cat]); if (a.spuren && cat !== 'denken') a.spuren[cat] = { tool, target, zeit: t }; return Object.assign(a, { cat, tool, target, text: (tool + ' ' + target).trim(), kontext: a.kontext + 900, bis: t + 2500 + Math.random() * 5000 }); }
  sub(t, alter = 0) { const typ = pick(Object.keys(this.typ)), [mix, modell, jobs] = this.typ[typ]; return this.tat({ id: 'agent-' + this.nr++, typ, titel: pick(jobs), modell, seit: t - alter, kontext: 4000, mix, ende: t + 25e3 + Math.random() * 45e3 }, t); }
  async stand(t = Date.now()) {
    for (const s of this.s) {
      if (!s.aktiv) continue;
      if (t > s.haupt.bis) this.tat(s.haupt, t);
      s.subs = s.subs.filter(a => t < a.ende); for (const a of s.subs) if (t > a.bis) this.tat(a, t);
      if (s.subs.length < s.soll && Math.random() < .08) s.subs.push(this.sub(t));
    }
    // Im Fall "wechsel" legt sich reihum eine Sitzung schlafen und eine andere wacht auf.
    if (t > this.wechselAb) {
      const an = pick(this.s.filter(s => s.aktiv)), aus = pick(this.s.filter(s => !s.aktiv)); this.wechselAb = t + 20e3;
      Object.assign(an, { aktiv: false, fertig: Math.random() < .5, ruhtSeit: t, subs: [] }); Object.assign(aus, { aktiv: true, fertig: false });
    }
    const w = this.s.filter(s => s.aktiv).at(-1);
    if (w && t > this.wartetAb) { Object.assign(w.haupt, { cat: 'wartet', tool: txt('Freigabe'), target: txt('Hochladen'), text: txt('wartet auf Freigabe') + ': ' + txt('Hochladen'), bis: t + 12e3 }); this.wartetAb = t + 40e3; }
    return { grund: '', projekte: structuredClone(this.s) };
  }
}
module.exports = { DemoQuelle };
