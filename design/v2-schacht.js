(() => {
  const { rect: R, disc, line, poly, canvas, Light, robot, outlined, type } = Px;
  const F = PixelFont.draw;
  const STATIONS = ['lesen', 'schreiben', 'befehl', 'netz'];
  const NAMES = { lesen: 'Archiv', schreiben: 'Werkbank', befehl: 'Turbine', netz: 'Funkraum' };
  const LAMP = { lesen: '#ffd58a', schreiben: '#ffe2b0', befehl: '#ffb070', netz: '#8fe6d8' };
  const ROOMS = [
    { w: '#a9803f', l: '#c79d58', d: '#6d4e28', b: '#4b3420' },
    { w: '#3d7f7a', l: '#5aa198', d: '#245250', b: '#1a3a3c' },
    { w: '#9c4d3c', l: '#bf6b52', d: '#642d29', b: '#451f22' },
    { w: '#66538c', l: '#8570ac', d: '#40325f', b: '#2b2245' },
  ];
  const TOP = 92, TUBE = 23, CABIN = 112, X0 = 42;
  let bg, light, floors, stW, views = new Map(), sparks = [], puffs = [], mastBlink = 0;

  const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

  function layout(app) {
    const n = Demo.state.projects.length, { W, H } = app;
    const fh = Math.floor((H - TOP - 14) / n);
    stW = Math.floor((W - 12 - X0 - CABIN) / 4);
    floors = Demo.state.projects.map((p, i) => ({ p, y: TOP + i * fh, h: fh, walk: TOP + (i + 1) * fh - 8, theme: ROOMS[i % ROOMS.length] }));
  }
  const stationX = i => X0 + CABIN + i * stW;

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
    R(g, 0, TOP - 6, W, H, '#241a33');
    const r = seeded(77);
    for (let i = 0; i < 900; i++) { const y = TOP + r() * (H - TOP); R(g, r() * W, y, 2 + r() * 7, 1 + r() * 2, r() > .5 ? '#2f2342' : '#1b1328'); }
    for (let i = 0; i < 26; i++) { const x = r() * W, y = TOP + r() * (H - TOP); R(g, x, y, 1, 3, '#7ac7c0'); R(g, x + 1, y + 1, 1, 2, '#3f7f88'); }
    R(g, 0, TOP - 6, W, 2, '#6d4157'); R(g, 0, TOP - 4, W, 3, '#3b2745');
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
      R(g, cx - 40, y - 47, 80, 4, '#231a2b'); R(g, cx - 40, y - 46, 80, 2, '#e3a531'); for (let k = 0; k < 10; k++) R(g, cx - 38 + k * 8, y - 46, 4, 2, '#2b2030');
      R(g, cx - 32, y - 20, 9, 7, '#a33f3a'); R(g, cx - 31, y - 19, 7, 2, '#d8655a');
    },
    befehl(g, cx, y) {
      R(g, cx - 33, y - 7, 66, 7, '#231a2b'); R(g, cx - 32, y - 6, 64, 5, '#4b4f60');
      disc(g, cx - 6, y - 23, 19, '#231a2b'); disc(g, cx - 6, y - 23, 18, '#6b7485'); disc(g, cx - 6, y - 23, 15, '#1b1524');
      R(g, cx + 16, y - 34, 18, 28, '#231a2b'); R(g, cx + 17, y - 33, 16, 26, '#a34a34'); R(g, cx + 17, y - 33, 16, 2, '#d9774f');
      disc(g, cx + 25, y - 25, 5, '#231a2b'); disc(g, cx + 25, y - 25, 4, '#f3e3c0');
      R(g, cx + 20, y - 49, 5, 16, '#231a2b'); R(g, cx + 21, y - 49, 3, 16, '#8d93a3');
    },
    netz(g, cx, y) {
      R(g, cx - 40, y - 30, 30, 30, '#231a2b'); R(g, cx - 39, y - 29, 28, 28, '#5a6174'); disc(g, cx - 25, y - 17, 11, '#231a2b'); disc(g, cx - 25, y - 17, 10, '#0c3036');
      R(g, cx - 7, y - 42, 24, 42, '#231a2b'); R(g, cx - 6, y - 41, 22, 40, '#454b5e'); R(g, cx - 4, y - 39, 18, 11, '#0c3036');
      for (let k = 0; k < 4; k++) { R(g, cx - 4, y - 25 + k * 6, 18, 4, '#2b3040'); }
      R(g, cx + 21, y - 30, 20, 30, '#231a2b'); R(g, cx + 22, y - 29, 18, 28, '#6b7485'); for (let k = 0; k < 3; k++) disc(g, cx + 26 + k * 5, y - 22, 1, '#e3a531');
      for (let k = 0; k < 3; k++) line(g, cx + 5 + k * 9, y - 43, cx + 14 + k * 9, y - 54, '#231a2b');
    },
  };

  function build(app) {
    const { W, H } = app;
    [bg] = [canvas(W, H)]; const g = bg[1];
    drawSky(g, W); drawRock(g, W, H);

    // Werksdach mit Schriftzug und Schornsteinen
    R(g, 46, TOP - 28, 196, 26, '#150f20'); R(g, 47, TOP - 27, 194, 24, '#41304f'); R(g, 47, TOP - 27, 194, 2, '#7b5672');
    for (let k = 0; k < 9; k++) R(g, 52 + k * 21, TOP - 32, 2, 5, '#150f20');
    R(g, 46, TOP - 33, 196, 2, '#150f20');
    for (const x of [254, 270]) { R(g, x, TOP - 44, 11, 42, '#150f20'); R(g, x + 1, TOP - 43, 9, 40, '#6b3f4d'); R(g, x + 1, TOP - 43, 3, 40, '#9a5a5c'); R(g, x + 1, TOP - 37, 9, 3, '#f3e3c0'); }
    // Sendemast
    const mx = W - 268; for (let k = 0; k < 9; k++) { line(g, mx - 7 + k * .8, TOP - 6 - k * 8, mx + 7 - (k + 1) * .8, TOP - 14 - k * 8, '#150f20'); line(g, mx + 7 - k * .8, TOP - 6 - k * 8, mx - 7 + (k + 1) * .8, TOP - 14 - k * 8, '#150f20'); }
    line(g, mx - 7, TOP - 6, mx, TOP - 80, '#150f20'); line(g, mx + 7, TOP - 6, mx, TOP - 80, '#150f20');

    floors.forEach(f => {
      const T = f.theme, y = f.y + 3, h = f.h - 3, x1 = X0 + CABIN + stW * 4;
      R(g, X0 - 2, y - 2, x1 - X0 + 4, h + 2, '#100b18');
      R(g, X0, y, x1 - X0, h - 5, T.w);
      for (let x = X0; x < x1; x += 14) R(g, x, y, 1, h - 5, T.d);
      R(g, X0, y, x1 - X0, 3, T.b); R(g, X0, y + 3, x1 - X0, 1, T.l);
      R(g, X0, f.walk - 15, x1 - X0, 15, T.d); R(g, X0, f.walk - 16, x1 - X0, 1, T.l);
      // Rohre unter der Decke
      R(g, X0, y + 6, x1 - X0, 3, T.b); R(g, X0, y + 6, x1 - X0, 1, T.l);
      for (let x = X0 + 30; x < x1; x += 62) R(g, x, y + 5, 4, 5, T.d);
      R(g, X0, f.walk, x1 - X0, 5, '#15101c'); R(g, X0, f.walk, x1 - X0, 1, '#d8c49a'); R(g, X0, f.walk + 1, x1 - X0, 1, '#6b5a5a');
      for (let i = 0; i < 4; i++) {
        const sx = stationX(i);
        R(g, sx - 3, y, 6, h - 5, '#15101c'); R(g, sx - 2, y, 4, h - 5, T.d); R(g, sx - 2, y, 1, h - 5, T.l);
        R(g, sx - 3, f.walk - 22, 6, 22, T.d);
        STATIC[STATIONS[i]](g, sx + stW / 2, f.walk, T);
      }
      // Leitstand des Hauptagents
      R(g, X0 + 4, y + 10, 100, 11, '#15101c'); R(g, X0 + 5, y + 11, 98, 9, '#f3e3c0');
      F(g, f.p.name, X0 + 54, y + 12, '#2a1a24', { align: 'center', max: 92 });
      R(g, X0 + 46, f.walk - 32, 58, 21, '#15101c'); R(g, X0 + 47, f.walk - 31, 56, 19, '#3b3346');
      R(g, X0 + 62, f.walk - 11, 26, 11, '#15101c'); R(g, X0 + 63, f.walk - 10, 24, 10, '#5b4a50'); R(g, X0 + 60, f.walk - 12, 30, 2, '#b8875a');
    });

    // Rohrpost
    const by = floors.at(-1).walk;
    R(g, TUBE - 12, 58, 24, by - 58 + 6, '#100b18'); R(g, TUBE - 10, 60, 20, by - 60, '#1d3a48');
    R(g, TUBE - 10, 60, 2, by - 60, '#3d7f8a'); R(g, TUBE + 6, 60, 1, by - 60, '#2c5a68');
    for (let y = 72; y < by; y += 15) { R(g, TUBE - 12, y, 24, 2, '#6b7485'); R(g, TUBE - 12, y, 24, 1, '#a3adbb'); }
    R(g, TUBE - 14, 54, 28, 6, '#100b18'); R(g, TUBE - 13, 55, 26, 3, '#e3a531');
    floors.forEach(f => { R(g, TUBE + 9, f.walk - 22, 12, 22, '#100b18'); R(g, TUBE - 9, f.walk - 21, 28, 21, '#274a58'); R(g, TUBE + 9, f.walk, 14, 1, '#d8c49a'); });

    // Anzeigetafel für Details
    const bx = W - 252; R(g, bx + 30, TOP - 14, 5, 12, '#150f20'); R(g, bx + 200, TOP - 14, 5, 12, '#150f20');
    R(g, bx, 6, 242, 73, '#100b18'); R(g, bx + 1, 7, 240, 71, '#8d93a3'); R(g, bx + 3, 9, 236, 67, '#100b18'); R(g, bx + 4, 10, 234, 65, '#1c1422');
  }

  function sync(app) {
    const alive = new Set();
    floors.forEach((f, fi) => {
      for (const a of f.p.active ? f.p.subs : []) {
        alive.add(a.id);
        let v = views.get(a.id);
        if (!v) {
          v = { a, fi, x: TUBE, cy: app.t < 1 ? floors[fi].walk : 60, phase: app.t < 1 ? 'floor' : 'down', dir: 1, st: 0 };
          if (app.t < 1) v.x = null;
          views.set(a.id, v);
        }
        v.a = a;
      }
    });
    for (const [id, v] of views) if (!alive.has(id) && v.phase === 'floor') { v.phase = 'leave'; }
    floors.forEach((f, fi) => {
      const slots = [0, 0, 0, 0, 0];
      for (const v of views.values()) {
        if (v.fi !== fi || v.phase === 'up') continue;
        const si = STATIONS.indexOf(v.a.cat);
        if (si >= 0) v.st = si;
        const wait = v.a.cat === 'wartet', s = wait ? 4 : v.st;
        v.slot = slots[s]++;
        v.home = wait ? X0 + CABIN + 8 + v.slot * 14 : stationX(v.st) + stW / 2 + [-20, 18, 0, 36, -38][v.slot % 5];
        if (v.x === null) v.x = v.home;
      }
    });
    for (const [id, v] of views) {
      const f = floors[v.fi], dt = app.dt;
      if (v.phase === 'down') { v.cy = Math.min(f.walk, v.cy + 190 * dt); if (v.cy >= f.walk) { v.phase = 'floor'; v.x = TUBE; } }
      else if (v.phase === 'up') { v.cy -= 230 * dt; if (v.cy < 60) views.delete(id); }
      else {
        const goal = v.phase === 'leave' ? TUBE : v.home, speed = v.phase === 'leave' ? 120 : 72, d = goal - v.x;
        v.walking = Math.abs(d) > 1;
        if (v.walking) { v.dir = Math.sign(d); v.x += Math.sign(d) * Math.min(Math.abs(d), speed * dt); }
        else if (v.phase === 'leave') { v.phase = 'up'; v.cy = f.walk; }
      }
    }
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
      if (on && Math.random() < .12) puffs.push({ x: cx + 22, y: y - 50, r: 2, life: 1, vx: 4, vy: -3, c: '#d8c8c0' });
    },
    netz(c, cx, y, t, on) {
      if (on) { const a = t * 2.6; line(c, cx - 25, y - 17, cx - 25 + Math.cos(a) * 9, y - 17 + Math.sin(a) * 9, '#7ff0dc'); R(c, cx - 25 + Math.cos(2 + Math.floor(t / 3)) * 6, y - 17 + Math.sin(2 + Math.floor(t / 3)) * 6, 2, 2, '#7ff0dc'); }
      for (let k = 0; k < 18; k++) R(c, cx - 4 + k, y - 34 + (on ? Math.round(Math.sin(k * .7 + t * 9) * 3.4) : 0), 1, 1, on ? '#7ff0dc' : '#2f6a70');
      for (let k = 0; k < 8; k++) R(c, cx - 2 + (k % 4) * 4, y - 24 + Math.floor(k / 4) * 6, 2, 1, on && Math.sin(t * 6 + k * 2.1) > 0 ? '#ffb14a' : '#5a4a40');
    },
  };

  function draw(app) {
    const { ctx: c, W, H, t, dt } = app;
    sync(app);
    c.drawImage(bg[0], 0, 0);
    light.begin('#5b5688');
    light.g.globalCompositeOperation = 'source-over'; light.g.fillStyle = '#ffffff'; light.g.fillRect(0, 0, W, TOP - 6); light.g.globalCompositeOperation = 'lighter';
    const over = [];

    floors.forEach((f, fi) => {
      const y = f.walk, alive = f.p.active;
      if (!alive) { light.g.globalCompositeOperation = 'source-over'; light.g.globalAlpha = 1; light.g.fillStyle = '#33305a'; light.g.fillRect(X0, f.y, W, f.h); light.g.globalCompositeOperation = 'lighter'; }
      const busy = [0, 0, 0, 0];
      for (const v of views.values()) if (v.fi === fi && v.phase === 'floor' && !v.walking && STATIONS.includes(v.a.cat)) busy[v.st]++;
      busy.forEach((n, i) => {
        const cx = stationX(i) + stW / 2, s = STATIONS[i];
        f['m' + i] = f['m' + i] || {};
        const flash = STAGE[s](c, cx, y, t, n > 0, f['m' + i]);
        if (n) { light.add(cx, f.y + 10, stW * .62, f.h * 1.05, LAMP[s], 1); light.add(cx, y - 14, stW * .4, 26, LAMP[s], .55); over.push(() => { R(c, cx - 5, f.y + 9, 10, 2, '#fff6dc'); R(c, cx - 3, f.y + 11, 6, 1, LAMP[s]); }); }
        else over.push(() => R(c, cx - 5, f.y + 9, 10, 2, '#4a4058'));
        if (flash) { const p = .5 + Math.random() * .5; light.add(flash.x, flash.y, 44, 34, '#bfe0ff', p); over.push(() => { R(c, flash.x - 1, flash.y - 1, 3, 3, '#ffffff'); }); }
        if (s === 'netz' && n) mastBlink = 1;
      });

      // Leitstand mit Hauptagent
      const m = f.p.main, wait = alive && m.cat === 'wartet';
      robot(c, X0 + 26, y, 'Hauptagent', { t: t + fi, work: alive, off: !alive, alarm: wait });
      app.hit(X0 + 2, f.y + 8, CABIN - 6, f.h - 14, m);
      if (alive) {
        light.add(X0 + 56, y - 26, 74, 48, wait ? '#ff6a5a' : '#ffcf90', 1); light.add(X0 + 75, y - 21, 40, 24, '#a8f0e0', .7);
      }
      over.push(() => {
        R(c, X0 + 48, y - 30, 54, 17, alive ? (wait ? '#5a1218' : '#0f3d42') : '#1b1a28');
        const col = wait ? '#ffb0a0' : '#a8f5e2';
        if (alive) {
          F(c, wait ? 'Freigabe' : m.tool || 'denkt', X0 + 50, y - 30, col, { max: 50 });
          F(c, m.tool ? m.target : '.'.repeat(1 + Math.floor(t * 3) % 4), X0 + 50, y - 21, wait ? '#fff0e0' : '#5fc9b8', { max: 50 });
        } else { F(c, 'ruht', X0 + 50, y - 26, '#6a6488'); }
        if (wait && Math.floor(t * 3) % 2) { R(c, X0 + 104, f.y + 8, 5, 4, '#ff5148'); }
      });
      if (wait) { const s = Math.sin(t * 5) * .5 + .5; light.add(X0 + CABIN, f.y + 10, 120, 60, '#ff3a34', .35 + s * .6); }
      if (!alive) over.push(() => F(c, Demo.idle(f.p), stationX(0) + stW / 2, f.y + f.h / 2 - 8, '#8d86c4', { align: 'center' }));
      if (!alive) over.push(() => { const z = (t * .5) % 1; F(c, 'z', X0 + 36 + z * 6, y - 26 - z * 8, '#8d86c4'); });
    });

    // Subagents
    for (const v of views.values()) {
      const f = floors[v.fi], hot = app.hover === v.a.id, focus = app.focusId === v.a.id;
      if (v.phase === 'down' || v.phase === 'up') {
        R(c, TUBE - 8, v.cy - 22, 17, 24, '#0f2a34'); R(c, TUBE - 7, v.cy - 21, 15, 22, '#2f7f8c'); R(c, TUBE - 7, v.cy - 21, 2, 22, '#b8f5ec');
        robot(c, TUBE, v.cy, v.a.type, { t }); R(c, TUBE - 8, v.cy, 17, 3, '#e3a531');
        light.add(TUBE, v.cy - 10, 40, 40, '#9ff0e8', 1);
        continue;
      }
      const wait = v.a.cat === 'wartet';
      over.push(() => outlined(c, v.x, f.walk, v.a.type, { t: t + v.a.id, walk: v.walking, dir: v.dir, work: !v.walking && v.a.cat !== 'denken', alarm: wait }, hot || focus ? '#ffffff' : type(v.a.type).c[0]));
      light.add(v.x, f.walk - 9, 30, 26, '#fff0d0', .7);
      app.hit(v.x - 9, f.walk - 20, 19, 21, v.a);
      if (hot || focus) over.push(() => { const b = Math.floor(t * 4) % 2; for (const s of [-1, 1]) { R(c, v.x + s * 10 - (s > 0 ? 2 : 0), f.walk + 1 - b * 0, 3, 1, '#fff6dc'); R(c, v.x + s * 10, f.walk - 2, 1, 4, '#fff6dc'); } });
      if (v.a.cat === 'denken' && !v.walking) over.push(() => { for (let k = 0; k < 3; k++) if (Math.floor(t * 3 + v.a.id) % 4 > k) R(c, v.x + 5 + k * 3, f.walk - 21 - k * 2, 2, 2, '#fff6dc'); });
    }
    // Beschriftung zeilenweise stapeln, damit sich Nachbarn nicht überdecken
    floors.forEach((f, fi) => {
      const rows = [[], [], []];
      [...views.values()].filter(v => v.fi === fi && v.phase === 'floor').sort((a, b) => a.x - b.x).forEach(v => {
        const col = type(v.a.type).c[0];
        const text = v.a.cat === 'denken' ? 'denkt' : v.a.cat === 'wartet' ? 'wartet' : v.walking ? Demo.short(v.a.type) : v.a.target;
        const s = PixelFont.fit(text, 74), w = PixelFont.width(s) + 7;
        const x = Math.max(X0 + CABIN, Math.min(W - 14 - w, Math.round(v.x - w / 2)));
        const row = rows.findIndex(r => r.every(([a, b]) => x > b + 1 || x + w < a - 1));
        if (row < 0) return;
        rows[row].push([x, x + w]);
        const ly = f.walk - 31 - row * 11;
        over.push(() => { R(c, x, ly, w, 10, '#15101c'); R(c, x + 1, ly + 1, 2, 8, col); F(c, s, x + 5, ly + 1, app.focusId === v.a.id ? '#ffffff' : '#f0e4cc'); });
      });
    });

    for (const x of [259, 275]) if (Math.random() < .1) puffs.push({ x, y: TOP - 46, r: 2, life: 1, vx: 5 + Math.random() * 3, vy: -7, c: '#c08a90' });
    light.apply(c);
    over.forEach(fn => fn());

    sparks = sparks.filter(s => (s.life -= dt) > 0);
    for (const s of sparks) { s.vy += 190 * dt; s.x += s.vx * dt; s.y += s.vy * dt; R(c, s.x, s.y, 1, 1, s.life > .3 ? '#ffffff' : '#ffb14a'); }
    puffs = puffs.filter(p => (p.life -= dt * .35) > 0);
    for (const p of puffs) { p.x += p.vx * dt; p.y += p.vy * dt; p.r += dt * 2.4; c.globalAlpha = p.life * .4; disc(c, p.x, p.y, Math.round(p.r), p.c); c.globalAlpha = 1; }

    // Dachschrift, Kennzahlen, Mast
    const n = Demo.counts();
    F(c, 'AGENTENWERK', 53, TOP - 50, '#5a1f2a', { scale: 2 }); F(c, 'AGENTENWERK', 52, TOP - 51, '#ffb14a', { scale: 2 });
    F(c, n.projects + ' Projekte aktiv, ' + n.subs + ' Subagents', 54, TOP - 23, '#f3e3c0');
    F(c, n.waiting ? n.waiting + (n.waiting > 1 ? ' warten' : ' wartet') + ' auf dich' : 'Niemand wartet auf dich', 54, TOP - 13, n.waiting ? '#ff8a7a' : '#a08ab0');
    mastBlink = Math.max(0, mastBlink - dt * 1.4);
    const mx = W - 268; R(c, mx - 1, TOP - 82, 3, 3, Math.sin(t * 6) > 0 && mastBlink ? '#ff6a5a' : '#6a2a3a');
    if (mastBlink) for (let k = 1; k < 4; k++) if (Math.floor(t * 5) % 4 >= k) for (const s of [-1, 1]) for (let q = -2; q <= 2; q++) R(c, mx + s * (3 + k * 4 - Math.abs(q)), TOP - 81 + q * k * .8, 1, 1, '#8fe6d8');

    // Anzeigetafel
    const fo = app.focus(); app.focusId = fo && fo.agent.id;
    if (fo) {
      const a = fo.agent, x = W - 243, col = type(a.type).c[0];
      R(c, x - 4, 11, 232, 12, '#2c2032');
      R(c, x, 14, 5, 5, col); F(c, a.title, x + 9, 13, '#fff0d0', { max: 212 });
      F(c, a.main ? 'Hauptagent' : 'Subagent ' + a.type, x, 27, col, { max: 140 }); F(c, a.model, x + 222, 27, '#a99ab8', { align: 'right' });
      F(c, Demo.doing(a), x, 39, a.cat === 'wartet' ? '#ff8a7a' : '#ffb14a', { max: 222 });
      F(c, 'Projekt', x, 52, '#8a7a9a'); F(c, fo.project.name, x + 50, 52, '#f0e4cc');
      F(c, 'Laufzeit', x, 63, '#8a7a9a'); F(c, Demo.age(a), x + 50, 63, '#f0e4cc');
      F(c, 'Tokens', x + 130, 63, '#8a7a9a'); F(c, Demo.tokens(a), x + 222, 63, '#f0e4cc', { align: 'right' });
    }
  }

  runApp({
    height: 360, minWidth: 600,
    crt: { curve: .05, scan: .46, mask: .16, bloom: .62, ab: .5, levels: 26, noise: .035 },
    resize(app) { layout(app); build(app); light = new Light(app.W, app.H); views.clear(); },
    draw,
  });
})();
