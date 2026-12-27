(() => {
  const { rect: R, disc, line, poly, canvas, Light, robot, outlined, type } = Px;
  const F = PixelFont.draw, { txt } = Sprache;
  const STATIONS = ['lesen', 'schreiben', 'befehl', 'netz'];
  const LAMP = { lesen: '#ffd58a', schreiben: '#ffe2b0', befehl: '#ffb070', netz: '#8fe6d8' };
  const ROOMS = [
    { w: '#a9803f', l: '#c79d58', d: '#6d4e28', b: '#4b3420' },
    { w: '#3d7f7a', l: '#5aa198', d: '#245250', b: '#1a3a3c' },
    { w: '#9c4d3c', l: '#bf6b52', d: '#642d29', b: '#451f22' },
    { w: '#66538c', l: '#8570ac', d: '#40325f', b: '#2b2245' },
    { w: '#5f7d48', l: '#83a060', d: '#3a5130', b: '#283a26' },
    { w: '#9a4f74', l: '#bd6e92', d: '#62304c', b: '#431f37' },
  ];
  const TOP = 92, FOOT = 13, TUBE = 23, CABIN = 112, X0 = 42, DESK = X0 + 92, BOSS = X0 + 26;
  const SHUT = 21, OPEN_MIN = 68, OPEN_MAX = 88, WALK = 8, HEAD = 13, NACHLAUF = 25;
  let W, H, VH, stW, x1, sky, rock, world, wc, light, floors = [], rooms = new Map(), views = new Map(), sparks = [], puffs = [], mast = 0, openCount = 0, headCount = 0;
  const cam = { x: 0, y: 0, z: 1, scroll: 0 };

  const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  const stationX = i => X0 + CABIN + i * stW;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // Sitzungen desselben Projekts teilen sich eine Wandfarbe. Einmal vergeben bleibt sie, bis die App endet.
  const themes = new Map();
  const themeOf = p => {
    if (!themes.has(p.name)) { const used = Daten.state.projects.map(q => themes.get(q.name)), free = ROOMS.findIndex((_, i) => !used.includes(i)); themes.set(p.name, free < 0 ? themes.size % ROOMS.length : free); }
    return themes.get(p.name);
  };
  const wrap = (text, max) => {
    if (PixelFont.width(text) <= max) return [text];
    const words = text.split(' '); let first = '';
    while (words.length > 1 && PixelFont.width((first + ' ' + words[0]).trim()) <= max) first = (first + ' ' + words.shift()).trim();
    return first ? [first, PixelFont.fit(words.join(' '), max)] : [PixelFont.fit(text, max)];
  };

  function drawSky(g, W) {
    const gr = g.createLinearGradient(0, 0, 0, TOP);
    gr.addColorStop(0, '#0d1030'); gr.addColorStop(.55, '#2c2458'); gr.addColorStop(1, '#a14a5e');
    g.fillStyle = gr; g.fillRect(0, 0, W, TOP);
    const r = seeded(41);
    for (let i = 0; i < 90; i++) R(g, r() * W, r() * 60, 1, 1, r() > .7 ? '#fff3d6' : '#8d86c4');
    const px = Math.round(W * .47), py = 34;
    for (let y = -21; y <= 21; y++) {
      const hw = Math.floor(Math.sqrt(21.5 * 21.5 - y * y));
      const pg = g.createLinearGradient(px - 21, 0, px + 21, 0);
      const band = Math.floor((y + 21) / 5) % 2;
      pg.addColorStop(0, band ? '#f6c98d' : '#eeb274'); pg.addColorStop(.55, band ? '#c4705f' : '#a9566057'.slice(0, 7)); pg.addColorStop(1, '#3a2553');
      g.fillStyle = pg; g.fillRect(px - hw, py + y, hw * 2 + 1, 1);
    }
    for (let a = 0; a < 6.283; a += .012) {
      const x = Math.cos(a) * 37, y = Math.sin(a) * 6;
      if (Math.sin(a) < 0 && Math.abs(x) < 21) continue;
      R(g, px + x, py + y + x * .16, 1, 1, '#f3d9a8'); R(g, px + x * .9, py + y * .86 + x * .15, 1, 1, '#9c6a78');
    }
    g.fillStyle = '#5b2c55';
    let x = 0; const r2 = seeded(9);
    while (x < W) { const w = 14 + r2() * 26, h = 6 + r2() * 18; g.fillRect(x | 0, TOP - 8 - h | 0, w | 0, h + 8 | 0); if (r2() > .6) g.fillRect(x + w / 2 | 0, TOP - 8 - h - 9 | 0, 2, 9); x += w; }
  }

  function drawRock(g, W, H) {
    R(g, 0, 0, W, H, '#241a33');
    const r = seeded(77);
    for (let i = 0; i < 900; i++) { const y = r() * H; R(g, r() * W, y, 2 + r() * 7, 1 + r() * 2, r() > .5 ? '#2f2342' : '#1b1328'); }
    for (let i = 0; i < 26; i++) { const x = r() * W, y = r() * H; R(g, x, y, 1, 3, '#7ac7c0'); R(g, x + 1, y + 1, 1, 2, '#3f7f88'); }
  }

  const STATIC = {
    lesen(g, cx, y, T) {
      for (let k = 0; k < 4; k++) {
        const x = cx - 38 + k * 19;
        R(g, x, y - 39, 17, 39, '#231a2b'); R(g, x + 1, y - 38, 15, 37, k % 2 ? '#7d8796' : '#6b7485');
        for (let d = 0; d < 5; d++) { R(g, x + 2, y - 37 + d * 7, 13, 6, '#525a6c'); R(g, x + 2, y - 37 + d * 7, 13, 1, '#a3adbb'); R(g, x + 6, y - 34 + d * 7, 5, 1, '#e6d9b0'); }
      }
      for (let k = 0; k < 7; k++) R(g, cx + 40, y - 40 + k * 6, 7, 1, '#c79d58');
      R(g, cx + 39, y - 43, 1, 43, '#8a673a'); R(g, cx + 47, y - 43, 1, 43, '#8a673a');
    },
    schreiben(g, cx, y) {
      R(g, cx - 34, y - 13, 68, 4, '#231a2b'); R(g, cx - 33, y - 12, 66, 2, '#b8875a'); R(g, cx - 30, y - 9, 4, 9, '#4a3430'); R(g, cx + 26, y - 9, 4, 9, '#4a3430');
      R(g, cx - 12, y - 17, 24, 4, '#231a2b'); R(g, cx - 11, y - 16, 22, 2, '#8d93a3');
      R(g, cx - 34, y - 80, 3, 34, '#231a2b'); R(g, cx + 31, y - 80, 3, 34, '#231a2b'); R(g, cx - 40, y - 47, 80, 4, '#231a2b'); R(g, cx - 40, y - 46, 80, 2, '#e3a531'); for (let k = 0; k < 10; k++) R(g, cx - 38 + k * 8, y - 46, 4, 2, '#2b2030');
      R(g, cx - 32, y - 20, 9, 7, '#a33f3a'); R(g, cx - 31, y - 19, 7, 2, '#d8655a');
    },
    befehl(g, cx, y) {
      R(g, cx - 33, y - 7, 66, 7, '#231a2b'); R(g, cx - 32, y - 6, 64, 5, '#4b4f60');
      disc(g, cx - 6, y - 23, 19, '#231a2b'); disc(g, cx - 6, y - 23, 18, '#6b7485'); disc(g, cx - 6, y - 23, 15, '#1b1524');
      R(g, cx + 16, y - 34, 18, 28, '#231a2b'); R(g, cx + 17, y - 33, 16, 26, '#a34a34'); R(g, cx + 17, y - 33, 16, 2, '#d9774f');
      disc(g, cx + 25, y - 25, 5, '#231a2b'); disc(g, cx + 25, y - 25, 4, '#f3e3c0');
      R(g, cx + 20, y - 80, 5, 47, '#231a2b'); R(g, cx + 21, y - 80, 3, 47, '#8d93a3'); R(g, cx + 19, y - 44, 7, 3, '#231a2b'); R(g, cx + 20, y - 43, 5, 1, '#e3a531');
    },
    netz(g, cx, y) {
      R(g, cx - 40, y - 30, 30, 30, '#231a2b'); R(g, cx - 39, y - 29, 28, 28, '#5a6174'); disc(g, cx - 25, y - 17, 11, '#231a2b'); disc(g, cx - 25, y - 17, 10, '#0c3036');
      R(g, cx - 7, y - 42, 24, 42, '#231a2b'); R(g, cx - 6, y - 41, 22, 40, '#454b5e'); R(g, cx - 4, y - 39, 18, 11, '#0c3036');
      for (let k = 0; k < 4; k++) { R(g, cx - 4, y - 25 + k * 6, 18, 4, '#2b3040'); }
      R(g, cx + 21, y - 30, 20, 30, '#231a2b'); R(g, cx + 22, y - 29, 18, 28, '#6b7485'); for (let k = 0; k < 3; k++) disc(g, cx + 26 + k * 5, y - 22, 1, '#e3a531');
      for (let k = 0; k < 3; k++) R(g, cx + 1 + k * 5, y - 80, 2, 38, k === 1 ? '#a33f3a' : '#231a2b');
    },
  };

  function room(theme) {
    if (rooms.has(theme)) return rooms.get(theme);
    const T = ROOMS[theme], h = OPEN_MAX, y = h - WALK;
    const [open, g] = canvas(W, h), [shut, s] = canvas(W, h);
    R(g, X0 - 2, 0, x1 - X0 + 4, h, '#100b18'); R(g, X0, 0, x1 - X0, y, T.w);
    for (let x = X0; x < x1; x += 14) R(g, x, 0, 1, y, T.d);
    R(g, X0, y - 15, x1 - X0, 15, T.d); R(g, X0, y - 16, x1 - X0, 1, T.l);
    R(g, X0, y, x1 - X0, 5, '#15101c'); R(g, X0, y, x1 - X0, 1, '#d8c49a'); R(g, X0, y + 1, x1 - X0, 1, '#6b5a5a');
    STATIONS.forEach((name, i) => {
      const sx = stationX(i);
      R(g, sx - 3, 0, 6, y, '#15101c'); R(g, sx - 2, 0, 4, y, T.d); R(g, sx - 2, 0, 1, y, T.l); R(g, sx - 3, y - 22, 6, 22, T.d);
      STATIC[name](g, sx + stW / 2, y, T);
    });
    R(g, X0 + 46, y - 32, 58, 21, '#15101c'); R(g, X0 + 47, y - 31, 56, 19, '#3b3346');
    R(g, X0 + 62, y - 11, 26, 11, '#15101c'); R(g, X0 + 63, y - 10, 24, 10, '#5b4a50'); R(g, X0 + 60, y - 12, 30, 2, '#b8875a');

    // Rolltor für ruhende Sitzungen
    for (let k = 0; k < h; k += 4) { R(s, X0, k, x1 - X0, 4, T.d); R(s, X0, k, x1 - X0, 1, T.w); R(s, X0, k + 3, x1 - X0, 1, T.b); }
    R(s, X0, h - 4, x1 - X0, 4, '#15101c'); for (let x = X0; x < x1; x += 12) R(s, x, h - 3, 6, 2, '#a87a2a');
    for (let i = 0; i < 4; i++) { R(s, stationX(i) - 3, 0, 6, h, '#15101c'); R(s, stationX(i) - 2, 0, 4, h, T.b); }
    const r = { T, open, shut }; rooms.set(theme, r); return r;
  }

  function build() {
    const [cv, g] = canvas(W, TOP);
    sky = cv; drawSky(g, W);
    R(g, 46, TOP - 28, 196, 26, '#150f20'); R(g, 47, TOP - 27, 194, 24, '#41304f'); R(g, 47, TOP - 27, 194, 2, '#7b5672');
    for (let k = 0; k < 9; k++) R(g, 52 + k * 21, TOP - 32, 2, 5, '#150f20');
    R(g, 46, TOP - 33, 196, 2, '#150f20');
    for (const x of [254, 270]) { R(g, x, TOP - 44, 11, 42, '#150f20'); R(g, x + 1, TOP - 43, 9, 40, '#6b3f4d'); R(g, x + 1, TOP - 43, 3, 40, '#9a5a5c'); R(g, x + 1, TOP - 37, 9, 3, '#f3e3c0'); }
    const mx = W - 268;
    for (let k = 0; k < 9; k++) { line(g, mx - 7 + k * .8, TOP - 6 - k * 8, mx + 7 - (k + 1) * .8, TOP - 14 - k * 8, '#150f20'); line(g, mx + 7 - k * .8, TOP - 6 - k * 8, mx - 7 + (k + 1) * .8, TOP - 14 - k * 8, '#150f20'); }
    line(g, mx - 7, TOP - 6, mx, TOP - 80, '#150f20'); line(g, mx + 7, TOP - 6, mx, TOP - 80, '#150f20');
    R(g, 0, TOP - 6, W, 2, '#6d4157'); R(g, 0, TOP - 4, W, 4, '#3b2745');
    R(g, TUBE - 12, 58, 24, TOP - 58, '#100b18'); tubeBit(g, 60, TOP - 60);
    R(g, TUBE - 14, 54, 28, 6, '#100b18'); R(g, TUBE - 13, 55, 26, 3, '#e3a531');
    const bx = W - 252; R(g, bx + 30, TOP - 14, 5, 9, '#150f20'); R(g, bx + 200, TOP - 14, 5, 9, '#150f20');
    R(g, bx, 6, 242, 73, '#100b18'); R(g, bx + 1, 7, 240, 71, '#8d93a3'); R(g, bx + 3, 9, 236, 67, '#100b18'); R(g, bx + 4, 10, 234, 65, '#1c1422');
  }
  const tubeBit = (g, y, h) => { R(g, TUBE - 10, y, 20, h, '#1d3a48'); R(g, TUBE - 10, y, 2, h, '#3d7f8a'); R(g, TUBE + 6, y, 1, h, '#2c5a68'); for (let k = Math.ceil(y / 15) * 15; k < y + h; k += 15) { R(g, TUBE - 12, k, 24, 2, '#6b7485'); R(g, TUBE - 12, k, 24, 1, '#a3adbb'); } };

  // Nach unten wechselt ein Stockwerk erst, wenn sein Tor zu ist. Nach oben geht es sofort.
  function restack(ps, isOpen) {
    const rest = p => !isOpen(p) && !Daten.done(p), old = new Map(floors.map(f => [f.p, f]));
    const next = ps.map(p => old.get(p) || { p, h: 0, top: null, off: 0, unten: rest(p), stage: [{}, {}, {}, {}], gift: 0 });
    for (const f of next) { const r = rest(f.p); if (r !== f.unten && (!r || f.h <= SHUT)) Object.assign(f, { unten: r, h: 0, top: null }); }
    const list = Daten.stapel(next), moved = list.length !== floors.length || list.some((f, i) => f !== floors[i]);
    floors = list; return moved;
  }

  function arrange(dt, instant) {
    const ps = Daten.state.projects, inside = new Set([...views.values()].filter(v => v.phase !== 'up').map(v => v.f.p));
    // Das Tor schließt erst, wenn alle Subagents draußen sind. Ruht alles, bleibt das letzte Projekt im Nachtlicht offen.
    const night = ps.some(p => p.active) ? null : ps.reduce((a, b) => !a || b.idleSince > a.idleSince ? b : a, null);
    const isOpen = p => p.active || inside.has(p) || p === night || Daten.idleFor(p) < NACHLAUF, moved = restack(ps, isOpen);
    const open = ps.filter(isOpen).length, shut = ps.length - open, heads = new Set(floors.map(f => f.unten ? null : f.p.name)).size;
    const tall = clamp(Math.floor((VH - 8 - shut * SHUT - heads * HEAD) / Math.max(1, open)), OPEN_MIN, OPEN_MAX);
    openCount = open; headCount = heads;
    let y = 3, group;
    for (const f of floors) {
      const g = f.unten ? null : f.p.name; f.head = g !== group; if (f.head) y += HEAD; group = g;
      const goal = isOpen(f.p) ? tall : SHUT, d = goal - f.h;
      f.h = instant || Math.abs(d) < .6 ? goal : f.h + d * Math.min(1, dt * 3.4);
      // Rückt ein Stockwerk nach, startet es am alten Platz und gleitet zum neuen, statt zu springen.
      if (moved) f.off = f.top === null || instant ? 0 : f.off + f.top - y;
      f.off = Math.abs(f.off) < .5 ? 0 : f.off * Math.exp(-dt * 6); f.top = y;
      f.tall = tall; f.y = Math.round(y + f.off); f.hh = Math.round(f.h); f.walk = f.y + f.hh - WALK; f.shut = clamp((tall - f.h) / (tall - SHUT), 0, 1);
      f.gift = Math.max(0, f.gift - dt * 1.4); f.theme = themeOf(f.p); y += f.hh;
    }
    return y + 3;
  }

  function sync(app) {
    const { t, dt } = app, alive = new Set(), first = t < 2;
    for (const f of floors) for (const a of f.p.active ? f.p.subs : []) {
      alive.add(a.id);
      let v = views.get(a.id);
      if (!v) { v = { f, a, x: first ? null : TUBE, cy: -30, phase: first ? 'floor' : 'down', dir: 1, st: 0 }; views.set(a.id, v); }
      v.a = a; v.f = f;
    }
    for (const [id, v] of views) if (!alive.has(id)) { if (v.phase === 'floor') v.phase = v.f.p.active ? 'deliver' : 'leave'; if (!floors.includes(v.f)) views.delete(id); }
    for (const f of floors) {
      const slots = [0, 0, 0, 0, 0];
      for (const v of views.values()) {
        if (v.f !== f || (v.phase !== 'floor' && v.phase !== 'down')) continue;
        const si = STATIONS.indexOf(v.a.cat); if (si >= 0) v.st = si;
        const wait = v.a.cat === 'wartet', n = slots[wait ? 4 : v.st]++;
        v.home = wait ? X0 + CABIN + 8 + n * 16 : stationX(v.st) + stW / 2 + [-20, 18, 0, 37, -38, -30][n % 6];
        if (v.x === null) v.x = v.home;
      }
    }
    for (const f of floors) foreman(app, f);
    for (const [id, v] of views) {
      const walk = v.f.walk;
      if (v.phase === 'down') { v.cy = Math.min(walk, v.cy + 210 * dt); if (v.cy >= walk) { v.phase = 'floor'; v.x = TUBE; } continue; }
      if (v.phase === 'up') { v.cy -= 250 * dt; if (v.cy < -30) views.delete(id); continue; }
      // Fertige bringen ihr Ergebnis erst zum Pult des Hauptagents und fahren dann nach oben.
      const goal = v.phase === 'deliver' ? DESK : v.phase === 'leave' ? TUBE : v.home, d = goal - v.x, speed = v.phase === 'floor' ? 74 : 104;
      v.walking = Math.abs(d) > 1;
      if (v.walking) { v.dir = Math.sign(d); v.x += Math.sign(d) * Math.min(Math.abs(d), speed * dt); }
      else if (v.phase === 'deliver') { v.phase = 'leave'; v.f.gift = 1; }
      else if (v.phase === 'leave') { v.phase = 'up'; v.cy = walk; }
    }
  }

  // Ohne Subagents geht der Hauptagent selbst an die Stationen. Mit Subagents bleibt er am Pult und nimmt Pakete an.
  function foreman({ t, dt, calm }, f) {
    const m = f.p.main, si = STATIONS.indexOf(m.cat), spot = i => stationX(i) + stW / 2 - 20;
    f.solo = f.p.active && !f.p.subs.length && ![...views.values()].some(v => v.f === f && v.phase !== 'up');
    if (!f.boss) {
      const last = Object.entries(m.spuren).sort((a, b) => b[1].zeit - a[1].zeit)[0], st = f.solo && m.cat !== 'wartet' && last ? STATIONS.indexOf(last[0]) : -1;
      f.boss = { x: st < 0 ? BOSS : spot(st), st, dir: 1, there: true, hold: 0, next: t + 2, off: 0 };
    }
    const b = f.boss;
    if (!f.solo || m.cat === 'wartet') { b.st = -1; b.there = true; b.load = false; }
    // Viele Tools dauern nur Millisekunden. Er geht deshalb jeden Weg zu Ende und arbeitet dort kurz, bevor er wechselt.
    else if (si >= 0 && si !== b.st && b.there && t >= b.hold) { b.load = b.st >= 0; b.st = si; b.there = false; b.off = 0; }
    const pause = b.st >= 0 && b.there && t >= b.hold && si < 0;
    if (!pause) b.off = 0; else if (t >= b.next && !calm) { b.off = Math.random() * 56 - 14; b.next = t + 4 + Math.random() * 4; }
    const d = (b.st < 0 ? BOSS : spot(b.st) + b.off) - b.x;
    b.walking = Math.abs(d) > 1;
    if (b.walking) { b.dir = Math.sign(d); b.x += Math.sign(d) * Math.min(Math.abs(d), (pause ? 20 : 125) * dt); }
    else if (!b.there) { b.there = true; b.load = false; b.hold = t + 1.6; b.next = t + 4; }
    b.away = b.x > X0 + CABIN - 6;
    b.work = b.st >= 0 && b.there && !b.walking && (si === b.st || t < b.hold);
  }

  const STAGE = {
    lesen(c, cx, y, t, on) {
      if (!on) return;
      const k = Math.floor(t * .7) % 4, d = Math.floor(t * 1.9) % 5, x = cx - 38 + k * 19, yy = y - 37 + d * 7;
      R(c, x, yy + 1, 17, 7, '#231a2b'); R(c, x + 1, yy + 1, 15, 6, '#8f9aab'); R(c, x + 2, yy - 1, 13, 2, '#fff3d6'); R(c, x + 6, yy + 4, 5, 1, '#e6d9b0');
    },
    schreiben(c, cx, y, t, on) {
      const ax = cx + (on ? Math.sin(t * 1.7) * 9 : -22), down = on ? 4 : 0;
      R(c, ax - 5, y - 47, 10, 5, '#231a2b'); R(c, ax - 4, y - 46, 8, 3, '#8d93a3');
      R(c, ax - 2, y - 42, 4, 15 + down, '#231a2b'); R(c, ax - 1, y - 42, 2, 15 + down, '#c3c9d4'); R(c, ax - 1, y - 27 + down, 2, 5, '#e3a531');
      if (on && Math.random() < .5) sparks.push({ x: ax, y: y - 18, vx: (Math.random() - .5) * 70, vy: -20 - Math.random() * 50, life: .5 });
      if (on) return { x: ax, y: y - 19 };
    },
    befehl(c, cx, y, t, on, P) {
      P.spin = (P.spin || 0) + (on ? .22 : .004);
      for (let k = 0; k < 6; k++) { const a = P.spin + k * Math.PI / 3; poly(c, [[cx - 6, y - 23], [cx - 6 + Math.cos(a) * 14, y - 23 + Math.sin(a) * 14], [cx - 6 + Math.cos(a + .42) * 14, y - 23 + Math.sin(a + .42) * 14]], k % 2 ? '#c3c9d4' : '#8d93a3'); }
      disc(c, cx - 6, y - 23, 3, '#e3a531');
      const n = on ? -.3 + Math.sin(t * 7) * .25 : -2.6; line(c, cx + 25, y - 25, cx + 25 + Math.cos(n) * 3, y - 25 + Math.sin(n) * 3, '#a3262a');
      if (on && Math.random() < .12) puffs.push({ x: cx + 22, y: y - 44, r: 2, life: 1, vx: 4, vy: -3, c: '#d8c8c0' });
    },
    netz(c, cx, y, t, on) {
      if (on) { const a = t * 2.6; line(c, cx - 25, y - 17, cx - 25 + Math.cos(a) * 9, y - 17 + Math.sin(a) * 9, '#7ff0dc'); R(c, cx - 25 + Math.cos(2 + Math.floor(t / 3)) * 6, y - 17 + Math.sin(2 + Math.floor(t / 3)) * 6, 2, 2, '#7ff0dc'); }
      for (let k = 0; k < 18; k++) R(c, cx - 4 + k, y - 34 + (on ? Math.round(Math.sin(k * .7 + t * 9) * 3.4) : 0), 1, 1, on ? '#7ff0dc' : '#2f6a70');
      for (let k = 0; k < 8; k++) R(c, cx - 2 + (k % 4) * 4, y - 24 + Math.floor(k / 4) * 6, 2, 1, on && Math.sin(t * 6 + k * 2.1) > 0 ? '#ffb14a' : '#5a4a40');
    },
  };

  function camera(app, worldH) {
    const { dt } = app;
    let sel = app.selected && Daten.find(app.selected);
    if (sel && !sel.project.active) { app.selected = null; sel = null; }
    let z = 1, x = 0, y;
    const maxScroll = Math.max(0, worldH - VH);
    cam.scroll = clamp(cam.scroll, 0, maxScroll);
    if (sel) {
      const f = floors.find(q => q.p === sel.project), v = views.get(sel.agent.id);
      z = 2; const px = sel.agent.main ? f.boss.x + (f.boss.away ? 0 : 24) : v.phase === 'down' ? TUBE : v.x, py = v && v.phase === 'down' ? v.cy : f.walk;
      x = px - W / 4; y = py - f.hh / 2 + 6 - VH / 4;
    } else y = cam.scroll;
    const k = app.t < .2 ? 1 : 1 - Math.exp(-dt * 6);
    cam.z += (z - cam.z) * k; if (Math.abs(cam.z - z) < .004) cam.z = z;
    const sw = W / cam.z, sh = VH / cam.z;
    cam.x = clamp(cam.x + (x - cam.x) * k, 0, W - sw); cam.y = clamp(cam.y + (y - cam.y) * k, 0, Math.max(0, Math.max(worldH, VH) - sh));
    cam.max = maxScroll;
    return [cam.x, cam.y].map(q => Math.round(q * cam.z) / cam.z).concat(sw, sh);
  }

  function draw(app) {
    const { ctx: c, t, dt } = app, worldH = arrange(dt, t < .2);
    const need = Math.max(VH, Math.ceil(worldH));
    if (!world || world.height < need) { [world, wc] = canvas(W, need + 60); light = new Light(W, need + 60); [rock] = [canvas(W, need + 60)]; drawRock(rock[1], W, need + 60); }
    sync(app);
    const fo = app.focus(); app.focusId = fo && fo.agent.id;
    const [sx, sy, sw, sh] = camera(app, worldH);
    const hit = (x, y, w, h, a, tat) => { const X = (x - sx) * cam.z, Y = TOP + (y - sy) * cam.z, y0 = Math.max(TOP, Y), y2 = Math.min(H - FOOT, Y + h * cam.z); if (y2 > y0) app.hit(X, y0, w * cam.z, y2 - y0, a, tat); };
    const lit = id => app.hover === id || app.selected === id, over = [], g = wc;

    g.drawImage(rock[0], 0, 0);
    light.begin('#625d90');
    const last = floors.at(-1);
    if (last) { R(g, TUBE - 12, 0, 24, last.walk + 6, '#100b18'); tubeBit(g, 0, last.walk); }

    for (const f of floors) {
      if (f.y - HEAD > sy + sh + 10 || f.y + f.hh < sy - 10) continue;
      if (f.head) beam(g, f, over);
      if (f.hh < 8) continue;
      const { T, open, shut } = room(f.theme), y = f.walk, on = f.p.active, m = f.p.main, wait = on && m.cat === 'wartet', b = f.boss, done = Daten.done(f.p), chat = f.p.chat ? 'chat' : '';
      g.drawImage(open, 0, OPEN_MAX - f.hh, W, f.hh, 0, f.y, W, f.hh);
      R(g, X0, f.y, x1 - X0, 3, '#100b18'); R(g, X0, f.y + 3, x1 - X0, 1, T.l); R(g, X0, f.y + 6, x1 - X0, 3, T.b); R(g, X0, f.y + 6, x1 - X0, 1, T.l);
      for (let x = X0 + 30; x < x1; x += 62) R(g, x, f.y + 5, 4, 5, T.d);
      R(g, TUBE + 9, y - 22, 12, 22, '#100b18'); R(g, TUBE - 9, y - 21, 28, 21, '#274a58'); R(g, TUBE + 9, y, 14, 1, '#d8c49a');

      if (f.shut < 1) {
        // Beim Auf- und Zuklappen ist das Stockwerk zu flach für Schilder und Maschinen, sie würden über den Rand ragen.
        const flach = f.hh < 60, vorher = over.length;
        if (flach) { g.save(); g.beginPath(); g.rect(0, f.y, W, f.hh); g.clip(); }
        const busy = [0, 0, 0, 0];
        for (const v of views.values()) if (v.f === f && v.phase === 'floor' && !v.walking && STATIONS.includes(v.a.cat)) busy[v.st]++;
        if (f.solo && b.work) busy[b.st]++;
        busy.forEach((n, i) => {
          const cx = stationX(i) + stW / 2, s = STATIONS[i], flash = STAGE[s](g, cx, y, t, n > 0, f.stage[i]);
          if (n) {
            light.add(cx, f.y + 10, stW * .64, f.hh * 1.1, LAMP[s], 1); light.add(cx, y - 14, stW * .44, 30, LAMP[s], .6);
            over.push(() => {
              g.globalAlpha = .07; poly(g, [[cx - 6, f.y + 11], [cx + 6, f.y + 11], [cx + 44, y], [cx - 44, y]], LAMP[s]); g.globalAlpha = .5;
              for (let k = 0; k < 5; k++) { const q = (t * .06 + k * .21 + i * .1) % 1; R(g, cx + Math.sin(t * .5 + k * 2.4) * (8 + q * 26), f.y + 14 + q * (f.hh - 26), 1, 1, '#fff6dc'); }
              g.globalAlpha = 1; R(g, cx - 5, f.y + 9, 10, 2, '#fff6dc'); R(g, cx - 3, f.y + 11, 6, 1, LAMP[s]);
            });
          } else {
            // Wo zuletzt gearbeitet wurde, glimmt das Licht noch zehn Minuten nach.
            const spur = f.solo && m.spuren[s], glow = spur ? Math.max(.12, .62 * (1 - Daten.since(spur.zeit) / 600)) : 0;
            if (glow) light.add(cx, f.y + 14, stW * .56, f.hh * 1.05, LAMP[s], glow);
            over.push(() => R(g, cx - 5, f.y + 9, 10, 2, glow > .3 ? '#b8a48a' : '#4a4058'));
          }
          if (flash) { light.add(flash.x, flash.y, 44, 34, '#bfe0ff', .5 + Math.random() * .5); over.push(() => R(g, flash.x - 1, flash.y - 1, 3, 3, '#ffffff')); }
          if (s === 'netz' && n) mast = 1;
        });

        if (!on) { light.g.globalCompositeOperation = 'source-over'; light.g.globalAlpha = .5; light.g.fillStyle = '#2c2a55'; light.g.fillRect(X0, f.y, W, f.hh); light.g.globalCompositeOperation = 'lighter'; light.add(X0 + 74, y - 24, 60, 44, '#6f86d8', .75); } else light.add(X0 + 56, y - 28, 78, 56, wait ? '#ff6a5a' : '#ffcf90', b.away ? .6 : 1); if (on) light.add(X0 + 75, y - 21, 40, 24, '#a8f0e0', .7);
        if (b.away) { light.add(b.x, y - 9, 34, 30, '#ffe0b8', .9); hit(b.x - 9, y - 22, 19, 24, m); }
        if (on || b.walking) over.push(() => {
          const hot = lit(m.id) || app.focusId === m.id;
          outlined(g, b.x, y, 'Hauptagent', { t: t + m.id, walk: b.walking, dir: b.dir, work: b.st < 0 ? !b.walking && m.cat !== 'denken' : b.work, alarm: wait }, lit(m.id) || (hot && b.away) ? '#ffffff' : wait ? '#ff8a7a' : '#ffc48a');
          if (b.load && b.walking) parcel(g, b.x + b.dir * 10, y - 4);
          if (!b.away) return;
          if (hot) for (const s of [-1, 1]) { R(g, b.x + s * 11 - (s > 0 ? 2 : 0), y + 1, 3, 1, '#fff6dc'); R(g, b.x + s * 11, y - 3, 1, 5, '#fff6dc'); }
          if (m.cat === 'denken' && !b.work && !b.load) for (let k = 0; k < 3; k++) if (Math.floor(t * 3 + m.id) % 4 > k) R(g, b.x + 6 + k * 3, y - 24 - k * 2, 2, 2, '#fff6dc');
        });
        else robot(g, BOSS, y, 'Hauptagent', { t, off: true });
        if (on || done) hit(X0, f.y + 4, CABIN - 4, f.hh - 10, m, wait || done ? chat : '');
        const sign = wrap(f.p.title, 94), sh = sign.length * 9 + 2, onSign = app.hover === m.id && app.hoverTat === 'chat';
        if (chat) hit(X0 + 3, f.y + 10, 102, sh, m, chat);
        if (wait && chat && !f.p.subs.length) {
          const l1 = m.text[0].toUpperCase() + m.text.slice(1), w = Math.min(stW * 2 - 20, Math.max(PixelFont.width(l1), PixelFont.width(txt('Klick öffnet den Chat'))) + 22), x = X0 + CABIN + 8;
          hit(x, f.y + 12, w, 22, m, chat);
          over.push(() => {
            R(g, x, f.y + 12, w, 22, onSign ? '#ffffff' : '#15101c'); R(g, x + 1, f.y + 13, w - 2, 20, Math.sin(t * 5) > 0 ? '#c9302c' : '#a32a2c');
            F(g, l1, x + 6, f.y + 15, '#ffffff', { max: w - 12 }); F(g, txt('Klick öffnet den Chat'), x + 6, f.y + 24, '#ffd0c0');
          });
        }
        over.push(() => {
          R(g, X0 + 3, f.y + 10, 102, sh, onSign ? '#ffffff' : '#15101c'); R(g, X0 + 4, f.y + 11, 100, sh - 2, wait ? '#c9302c' : on ? '#f3e3c0' : done ? '#8fc777' : '#8d8398');
          sign.forEach((s, i) => F(g, s, X0 + 54, f.y + 12 + i * 9, wait ? '#ffffff' : '#2a1a24', { align: 'center' }));
          if (!on) {
            R(g, X0 + 48, y - 30, 54, 17, '#1a1c38'); F(g, done ? txt('fertig') : txt('ruht'), X0 + 50, y - 26, done ? '#a5e08c' : '#7f86c8');
            F(g, done ? txt('fertig, du bist dran') : Daten.idle(f.p), stationX(0) + stW / 2, f.y + 13, done ? '#b9f0a0' : '#a79fce', { align: 'center' });
            if (!done) for (let q = 0; q < 3; q++) { const u = (t * .28 + q / 3) % 1; g.globalAlpha = Math.sin(u * 3.14); F(g, u > .5 ? 'Z' : 'z', X0 + 32 + u * 12 + Math.sin(u * 7) * 2, y - 27 - u * (f.hh >= 72 ? 16 : 6), '#c3bdf0'); g.globalAlpha = 1; }
            return;
          }
          R(g, X0 + 48, y - 30, 54, 17, wait ? '#5a1218' : '#0f3d42');
          F(g, m.tool || txt('denkt'), X0 + 50, y - 30, wait ? '#ffb0a0' : '#a8f5e2', { max: 50 });
          F(g, m.tool ? m.target : '.'.repeat(1 + Math.floor(t * 3) % 4), X0 + 50, y - 21, wait ? '#fff0e0' : '#5fc9b8', { max: 50 });
          if (f.gift) { const q = 1 - f.gift; parcel(g, DESK - 8 - q * 18, y - 13 - Math.sin(q * 3.1) * 9); g.globalAlpha = f.gift * .8; for (let k = 0; k < 6; k++) R(g, DESK - 10 + Math.cos(k + q * 2) * q * 20, y - 14 + Math.sin(k * 1.7) * q * 12, 1, 1, '#ffe08a'); g.globalAlpha = 1; }
        });
        if (f.gift) light.add(DESK - 8, y - 12, 50, 34, '#ffe08a', f.gift);
        if (wait) { const s = Math.sin(t * 5) * .5 + .5; light.add(X0 + CABIN, f.y + 10, 130, 66, '#ff3a34', .35 + s * .6); over.push(() => { R(g, X0 + 105, f.y + 10, 5, 5, '#15101c'); R(g, X0 + 106, f.y + 11, 3, 3, s > .5 ? '#ffd0c0' : '#ff5148'); }); }
        if (flach) { over.length = vorher; g.restore(); }
      }

      if (f.shut > 0) {
        const len = Math.round((f.hh - 5) * f.shut);
        g.drawImage(shut, 0, OPEN_MAX - len, W, len, 0, f.y + 2, W, len);
        if (f.shut > .92) {
          light.g.globalCompositeOperation = 'source-over'; light.g.globalAlpha = 1; light.g.fillStyle = done ? '#7f9a72' : '#5a5586'; light.g.fillRect(X0, f.y, W, f.hh); light.g.globalCompositeOperation = 'lighter';
          if (chat) hit(X0, f.y + 2, x1 - X0, f.hh - 3, m, chat);
          if (f.hh >= SHUT - 2) over.push(() => {
            const hot = app.hover === m.id && app.hoverTat === 'chat', yy = f.y + 6, right = hot ? txt('Klick öffnet den Chat') : done ? txt('fertig, du bist dran') : Daten.idle(f.p), rw = PixelFont.width(right), lamp = done ? 10 : 0;
            if (done) { R(g, X0 + 7, yy, 7, 7, '#15101c'); R(g, X0 + 8, yy + 1, 5, 5, Math.sin(t * 3) > -.4 ? '#b9f0a0' : '#5f9a4c'); }
            const tx = X0 + 8 + lamp, name = f.unten ? PixelFont.fit(f.p.name, 110) : '', nw = PixelFont.width(name), max = x1 - tx - rw - nw - 40, tw = Math.min(max, PixelFont.width(f.p.title));
            F(g, f.p.title, tx, yy, hot ? '#ffffff' : done ? '#e2ffd2' : '#c9c1ea', { max, shadow: '#15101c' }); F(g, name, tx + tw + 12, yy, T.l, { shadow: '#15101c' }); F(g, right, x1 - 8, yy, hot ? '#ffffff' : done ? '#b9f0a0' : '#8f87b8', { align: 'right', shadow: '#15101c' });
          });
        }
      }
    }

    for (const v of views.values()) subagent(g, v, app, over, hit, lit);
    labels(g, app, over);
    for (const f of floors) if (f.solo && f.shut < .3 && f.p.main.cat !== 'wartet') signs(g, app, f, over, hit);

    light.apply(g);
    over.forEach(fn => fn());
    sparks = sparks.filter(s => (s.life -= dt) > 0);
    for (const s of sparks) { s.vy += 190 * dt; s.x += s.vx * dt; s.y += s.vy * dt; R(g, s.x, s.y, 1, 1, s.life > .3 ? '#ffffff' : '#ffb14a'); }
    puffs = puffs.filter(p => (p.life -= dt * .35) > 0);
    for (const p of puffs) if (!p.sky) puff(g, p, dt);

    c.imageSmoothingEnabled = false;
    c.drawImage(world, sx, sy, sw, sh, 0, TOP, W, VH);
    surface(app, c, fo);
    edge(app, c, sy, sh, worldH);
    footer(app, c);
  }

  // Stahlträger mit dem Projektnamen über den Stockwerken seiner Sitzungen
  function beam(g, f, over) {
    if (f.unten) { restBeam(g, f, over); return; }
    const y = f.y - HEAD + 1, T = ROOMS[f.theme], group = floors.filter(q => !q.unten && q.p.name === f.p.name), on = group.filter(q => q.p.active), subs = on.reduce((n, q) => n + q.p.subs.length, 0);
    over.push(() => {
      R(g, X0 - 2, y - 1, x1 - X0 + 4, HEAD, '#100b18'); R(g, X0 - 1, y, x1 - X0 + 2, HEAD - 2, on.length ? T.d : T.b); R(g, X0 - 1, y, x1 - X0 + 2, 1, on.length ? T.l : T.d);
      for (let x = X0 + 4; x < x1; x += 16) if (x > X0 + PixelFont.width(f.p.name) + 14 && x < x1 - 150) R(g, x, y + 5, 2, 2, T.b);
      F(g, f.p.name, X0 + 6, y + 2, on.length ? '#fff6dc' : '#9f97c6', { shadow: '#15101c' });
      const text = !on.length ? txt('ruht') : group.length > 1 ? txt('{an} von {alle} Sitzungen aktiv', { an: on.length, alle: group.length }) : !subs ? txt('Hauptagent arbeitet allein') : subs === 1 ? txt('1 Subagent') : txt('{n} Subagents', { n: subs });
      F(g, text, x1 - 8, y + 2, on.length ? '#f0dcb8' : '#7f77a8', { align: 'right' });
    });
  }

  function restBeam(g, f, over) {
    const y = f.y - HEAD + 1, n = floors.filter(q => q.unten).length;
    over.push(() => {
      R(g, X0 - 2, y - 1, x1 - X0 + 4, HEAD, '#100b18'); R(g, X0 - 1, y, x1 - X0 + 2, HEAD - 2, '#2a2540'); R(g, X0 - 1, y, x1 - X0 + 2, 1, '#4a4268');
      F(g, txt('Ruhende Sitzungen'), X0 + 6, y + 2, '#a79fce', { shadow: '#15101c' }); F(g, String(n), x1 - 8, y + 2, '#7f77a8', { align: 'right' });
    });
  }

  const puff = (c, p, dt) => { p.x += p.vx * dt; p.y += p.vy * dt; p.r += dt * 2.4; c.globalAlpha = p.life * .4; disc(c, p.x, p.y, Math.round(p.r), p.c); c.globalAlpha = 1; };
  const parcel = (g, x, y) => { R(g, x - 4, y - 7, 9, 8, '#15101c'); R(g, x - 3, y - 6, 7, 6, '#d9a25a'); R(g, x - 3, y - 6, 7, 1, '#ffd79a'); R(g, x, y - 6, 1, 6, '#fff6dc'); };

  function subagent(g, v, app, over, hit, lit) {
    const { t } = app, y = v.f.walk, col = type(v.a.type).c[0];
    if (v.phase === 'down' || v.phase === 'up') {
      over.push(() => { R(g, TUBE - 8, v.cy - 22, 17, 24, '#0f2a34'); R(g, TUBE - 7, v.cy - 21, 15, 22, '#2f7f8c'); R(g, TUBE - 7, v.cy - 21, 2, 22, '#b8f5ec'); outlined(g, TUBE, v.cy, v.a.type, { t }, col); R(g, TUBE - 8, v.cy, 17, 3, '#e3a531'); });
      light.add(TUBE, v.cy - 10, 40, 40, '#9ff0e8', 1);
      return;
    }
    const wait = v.a.cat === 'wartet', going = v.phase !== 'floor', hot = lit(v.a.id) || app.focusId === v.a.id;
    light.add(v.x, y - 9, 32, 28, '#fff0d0', .8);
    if (!going) hit(v.x - 9, y - 22, 19, 24, v.a);
    over.push(() => {
      outlined(g, v.x, y, v.a.type, { t: t + v.a.id, walk: v.walking, dir: v.dir, work: !going && !v.walking && v.a.cat !== 'denken', alarm: wait }, hot && !going ? '#ffffff' : col);
      if (v.phase === 'deliver') parcel(g, v.x + v.dir * 9, y - 4);
      if (hot && !going) for (const s of [-1, 1]) { R(g, v.x + s * 11 - (s > 0 ? 2 : 0), y + 1, 3, 1, '#fff6dc'); R(g, v.x + s * 11, y - 3, 1, 5, '#fff6dc'); }
      if (v.a.cat === 'denken' && !v.walking && !going) for (let k = 0; k < 3; k++) if (Math.floor(t * 3 + v.a.id) % 4 > k) R(g, v.x + 5 + k * 3, y - 21 - k * 2, 2, 2, '#fff6dc');
    });
  }

  // Schilder hängen unter der Decke und weichen einander seitlich aus. Eine Leine zeigt zum Roboter.
  function labels(g, app, over) {
    const k = 1 - Math.exp(-app.dt * 12), a = X0 + CABIN + 4, b = x1 - 4;
    for (const f of floors) {
      if (f.shut > .3) continue;
      const vs = [...views.values()].filter(v => v.f === f && (v.phase === 'floor' || v.phase === 'deliver') && v.x > X0 + CABIN - 4).sort((p, q) => p.x - q.x || p.a.id - q.a.id);
      if (!vs.length) continue;
      for (const v of vs) {
        v.l1 = Daten.short(v.a.type); v.l2 = v.phase === 'deliver' ? txt('fertig') : v.a.cat === 'wartet' ? txt('wartet auf dich') : v.a.target;
        v.lw = Math.max(PixelFont.width(v.l1), PixelFont.width(PixelFont.fit(v.l2, 78))) + 8;
      }
      const sum = q => q.reduce((s, v) => s + v.lw + 3, 0), two = sum(vs) > b - a;
      const rows = two ? [vs.filter((_, i) => i % 2 === 0), vs.filter((_, i) => i % 2 === 1)] : [vs];
      rows.forEach((row, ri) => {
        if (sum(row) > b - a) { const platz = Math.floor((b - a) / row.length) - 3; for (const v of row) v.lw = Math.min(v.lw, platz); }
        const pos = row.map(v => clamp(v.x - v.lw / 2, a, b - v.lw));
        for (let i = 1; i < row.length; i++) pos[i] = Math.max(pos[i], pos[i - 1] + row[i - 1].lw + 3);
        for (let i = row.length - 1, lim = b; i >= 0; i--) { pos[i] = Math.max(a, Math.min(pos[i], lim - row[i].lw)); lim = pos[i] - 3; }
        row.forEach((v, i) => {
          v.lx = v.lx === undefined ? pos[i] : v.lx + (pos[i] - v.lx) * k;
          const x = Math.round(v.lx), h = two ? 11 : 20, y = f.y + 12 + ri * 12, col = type(v.a.type).c[0], hot = app.hover === v.a.id || app.focusId === v.a.id, wait = v.a.cat === 'wartet', done = v.phase === 'deliver';
          over.push(() => {
            const ax = clamp(Math.round(v.x), x + 3, x + v.lw - 4), top = f.walk - 20;
            for (let q = y + h, n = Math.max(1, top - q), s = 0; s < n; s += 2) R(g, ax + (v.x - ax) * s / n, q + s, 1, 1, col);
            R(g, x, y, v.lw, h, hot ? col : '#15101c'); R(g, x + 1, y + 1, v.lw - 2, h - 2, wait ? '#8a1f24' : '#15101c'); R(g, x + 1, y + 1, 2, h - 2, col);
            if (two) F(g, v.l2, x + 5, y + 2, hot ? '#ffffff' : '#f0e4cc', { max: v.lw - 8 });
            else { F(g, v.l1, x + 5, y + 2, col); F(g, v.l2, x + 5, y + 11, done ? '#b9f0a0' : hot ? '#ffffff' : '#f0e4cc', { max: 78 }); }
          });
        });
      });
    }
  }

  // Arbeitet der Hauptagent allein, zeigt jede Station den letzten Schritt, der dort passiert ist.
  function signs(g, app, f, over, hit) {
    const m = f.p.main, max = stW - 12;
    STATIONS.forEach((s, i) => {
      const spur = m.spuren[s]; if (!spur) return;
      const live = m.cat === s, tool = live ? m.tool : spur.tool, target = (live ? m.target : spur.target) || tool, ago = Daten.ago(spur.zeit / 1000);
      const tw = PixelFont.width(tool), when = live ? '' : tw + PixelFont.width(ago) + 18 <= max ? ago : Daten.zeit(spur.zeit / 1000), ww = live ? 10 : PixelFont.width(when);
      const w = Math.min(max, Math.max(tw + ww + 18, PixelFont.width(target) + 10)), x = Math.round(stationX(i) + stW / 2 - w / 2), y = f.y + 12;
      hit(x, y, w, 20, m);
      over.push(() => {
        R(g, x, y, w, 20, live ? LAMP[s] : '#15101c'); R(g, x + 1, y + 1, w - 2, 18, '#15101c'); R(g, x + 1, y + 1, 2, 18, live ? LAMP[s] : '#6f6480');
        F(g, tool, x + 6, y + 2, live ? LAMP[s] : '#a398b4', { max: w - ww - 14 }); F(g, target, x + 6, y + 11, live ? '#fff6dc' : '#c3b9cf', { max: w - 10 });
        if (!live) F(g, when, x + w - 4, y + 2, '#7d728f', { align: 'right' }); else if (Math.sin(app.t * 6) > -.3) R(g, x + w - 8, y + 4, 4, 4, LAMP[s]);
      });
    });
  }

  function surface(app, c, fo) {
    const { t, dt } = app, n = Daten.counts();
    c.drawImage(sky, 0, 0);
    if (n.projects) for (const x of [259, 275]) if (Math.random() < .03 + n.subs * .008) puffs.push({ sky: true, x, y: TOP - 46, r: 2, life: 1, vx: 5 + Math.random() * 3, vy: -7, c: '#c08a90' });
    for (const p of puffs) if (p.sky) puff(c, p, dt);
    F(c, 'AGENTENWERK', 53, TOP - 50, '#5a1f2a', { scale: 2 }); F(c, 'AGENTENWERK', 52, TOP - 51, n.projects ? '#ffb14a' : '#9a6a52', { scale: 2 });
    F(c, n.projects ? (n.sessions > 1 ? txt('{n} Sitzungen aktiv', { n: n.sessions }) : txt('1 Sitzung aktiv')) + (n.subs ? ', ' + (n.subs === 1 ? txt('1 Subagent') : txt('{n} Subagents', { n: n.subs })) : '') : Daten.state.problem ? txt('Kein Signal') : txt('Schichtende'), 54, TOP - 24, '#f3e3c0');
    F(c, n.waiting ? (n.waiting > 1 ? txt('{n} warten auf dich', { n: n.waiting }) : txt('1 wartet auf dich')) + (n.done ? ', ' + txt('{n} fertig', { n: n.done }) : '') : n.done ? txt('{n} fertig, du bist dran', { n: n.done }) : n.projects ? txt('Niemand wartet auf dich') : Daten.state.problem ? txt('Siehe Anzeige rechts') : txt('Alle Projekte ruhen'), 54, TOP - 14, n.waiting ? '#ff8a7a' : n.done ? '#a5e08c' : '#a08ab0');
    const next = floors.find(f => f.p.active && f.p.main.cat === 'wartet') || floors.find(f => Daten.done(f.p)); if (next) app.hit(50, TOP - 17, 180, 12, next.p.main, next.p.chat ? 'chat' : '');
    mast = Math.max(0, mast - dt * 1.4);
    const mx = W - 268; R(c, mx - 1, TOP - 82, 3, 3, mast && Math.sin(t * 6) > 0 ? '#ff6a5a' : '#6a2a3a');
    if (mast) for (let k = 1; k < 4; k++) if (Math.floor(t * 5) % 4 >= k) for (const s of [-1, 1]) for (let q = -2; q <= 2; q++) R(c, mx + s * (3 + k * 4 - Math.abs(q)), TOP - 81 + q * k * .8, 1, 1, '#8fe6d8');

    const x = W - 243;
    if (Daten.state.problem) { F(c, txt('Störung'), x, 20, '#ff8a7a'); F(c, Daten.state.problem, x, 38, '#c9b8cf', { max: 226 }); return; }
    if (!fo) { F(c, txt('Gerade arbeitet niemand.'), x, 20, '#fff0d0'); F(c, txt('Starte Claude Code in einem'), x, 38, '#c9b8cf'); F(c, txt('Projekt, dann geht hier Licht an.'), x, 49, '#c9b8cf'); return; }
    const a = fo.agent, col = type(a.type).c[0];
    R(c, x - 4, 11, 232, 12, '#2c2032'); R(c, x, 14, 5, 5, col); F(c, a.title, x + 9, 13, '#fff0d0', { max: 212 });
    F(c, a.main ? txt('Hauptagent') : txt('Subagent {typ}', { typ: a.type }), x, 27, col, { max: 150 }); F(c, a.model, x + 222, 27, '#a99ab8', { align: 'right' });
    F(c, Daten.doing(a), x, 39, a.cat === 'wartet' ? '#ff8a7a' : '#ffb14a', { max: 222 });
    F(c, txt('Projekt'), x, 52, '#8a7a9a'); F(c, fo.project.name, x + 50, 52, '#f0e4cc', { max: 172 });
    F(c, txt('Laufzeit'), x, 63, '#8a7a9a'); F(c, Daten.age(a), x + 50, 63, '#f0e4cc');
    F(c, txt('Kontext'), x + 130, 63, '#8a7a9a'); F(c, Daten.kontext(a), x + 222, 63, '#f0e4cc', { align: 'right' });
  }

  // Wartende außerhalb des Bildes melden sich am Rand, dazu eine Tiefenleiste, wenn der Schacht länger als das Bild ist.
  function edge(app, c, sy, sh, worldH) {
    for (const [up, y] of [[true, TOP + 3], [false, H - FOOT - 15]]) {
      const f = floors.find(q => q.p.active && q.p.main.cat === 'wartet' && (up ? q.walk < sy + 12 : q.y + 20 > sy + sh)); if (!f) continue;
      const s = txt('{titel} wartet auf dich', { titel: PixelFont.fit(f.p.title, 170) }), w = PixelFont.width(s) + 22, x = Math.round(W / 2 - w / 2);
      R(c, x, y, w, 13, '#15101c'); R(c, x + 1, y + 1, w - 2, 11, Math.sin(app.t * 6) > 0 ? '#d23a34' : '#a32a2c'); F(c, s, x + 16, y + 3, '#fff6ec');
      for (let k = 0; k < 4; k++) R(c, x + 7 - k, up ? y + 4 + k : y + 8 - k, k * 2 + 1, 1, '#fff6ec');
      app.hit(x, y, w, 13, f.p.main, f.p.chat ? 'chat' : '');
    }
    if (cam.max < 4 || cam.z > 1.02) return;
    const x = W - 9, h = VH - 40, y0 = TOP + 20, s = h / worldH;
    R(c, x - 1, y0 - 1, 6, h + 2, '#15101c');
    for (const f of floors) R(c, x, y0 + f.y * s, 4, Math.max(2, f.hh * s - 1), f.p.active ? f.p.main.cat === 'wartet' ? '#ff5148' : ROOMS[f.theme].l : Daten.done(f.p) ? '#8fd06a' : '#3f3659');
    const a = y0 + sy * s, b = y0 + (sy + sh) * s; R(c, x - 3, a, 10, 1, '#fff6dc'); R(c, x - 3, b - 1, 10, 1, '#fff6dc'); R(c, x + 6, a, 1, b - a, '#fff6dc');
  }

  function footer(app, c) {
    R(c, 0, H - FOOT, W, FOOT, '#100b18'); R(c, 0, H - FOOT, W, 1, '#6d4157');
    const e = Daten.state.log[0], y = H - FOOT + 2, hint = app.hoverTat === 'chat' ? txt('Klick öffnet den Chat') : !Daten.counts().sessions ? '' : app.selected ? txt('Esc Kamera zurück') : cam.max > 4 ? txt('Mausrad scrollen') : txt('Klick folgt einem Agent'), hx = W - 44 - PixelFont.width(hint);
    F(c, hint, hx, y, '#8a7a9a');
    if (!e) return;
    let x = 44; x += F(c, Daten.ago(e.at), x, y, '#8a7a9a') + 8; x += F(c, e.project, x, y, '#f0e4cc') + 8; x += F(c, Daten.short(e.type), x, y, type(e.type).c[0]) + 8;
    F(c, e.text, x, y, '#c9b8cf', { max: Math.max(20, hx - x - 12) });
  }

  runApp({
    minWidth: 600,
    // Je mehr Stockwerke, desto feiner das Raster, aber nie unter 2 echte Bildpunkte je Pixel.
    need: () => TOP + FOOT + 8 + openCount * OPEN_MIN + (floors.length - openCount) * SHUT + headCount * HEAD,
    crt: { curve: .018, scan: .46, mask: .16, bloom: .62, ab: .5, levels: 26, noise: .035 },
    resize(app) { const old = W; W = app.W; H = app.H; VH = H - TOP - FOOT; stW = Math.floor((W - 14 - X0 - CABIN) / 4); x1 = X0 + CABIN + stW * 4; rooms.clear(); world = null; for (const v of views.values()) { if (v.x > X0 + CABIN) v.x = X0 + CABIN + (v.x - X0 - CABIN) * (W - X0 - CABIN) / (old - X0 - CABIN); v.lx = undefined; } for (const { boss: b } of floors) if (b && b.away) b.x = X0 + CABIN + (b.x - X0 - CABIN) * (W - X0 - CABIN) / (old - X0 - CABIN); build(); },
    wheel(app, d) { if (app.selected) app.selected = null; cam.scroll += Math.sign(d) * 34; },
    click(app) { if (app.selected) return; cam.scroll = clamp(cam.y, 0, cam.max || 0); },
    draw,
  });
})();
