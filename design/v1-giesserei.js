(() => {
  const { rect: R, disc, line, poly, canvas, Light, robot, outlined, type } = Px;
  const F = PixelFont.draw;
  const TW = 8, TH = 4, SIZE = 12, STEP = 14, PANEL = 178;
  const CAT = { lesen: '#9ff0d8', schreiben: '#ffe08a', befehl: '#ff9a5a', netz: '#b4d2ff', denken: '#dcc2ff', wartet: '#ff5148' };
  const FLOORS = [['#4f7f86', '#446f78'], ['#7c6f8f', '#6c6080'], ['#8c7560', '#7b6552'], ['#5f7a63', '#526b57']];
  // Stationen am Plattformrand und der Weg ihres Förderbands zum Hauptagent
  const SLOTS = [
    { x: 9.4, y: 1.2, path: [[9, 2.5], [6.4, 2.5]] },
    { x: 1.2, y: 9.4, path: [[2.5, 9], [2.5, 6.4]] },
    { x: 9.4, y: 5.2, path: [[9, 6.5], [8, 6.5], [8, 4.5], [6.4, 4.5]] },
    { x: 5.2, y: 9.4, path: [[6.5, 9], [6.5, 8], [4.5, 8], [4.5, 6.4]] },
    { x: 9.4, y: 9.4, path: [[10.4, 9.2], [10.4, 8.6], [8, 8.6], [8, 4.5], [6.4, 4.5]] },
  ];
  let bg, light, lava, plats, OX, OY, views = new Map(), puffs = [], sparks = [];
  const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  const P = (x, y, z = 0) => [OX + (x - y) * TW, OY + (x + y) * TH - z];

  const box = (c, x, y, z, w, d, h, [top, left, right], edge = '#15101c') => {
    const a = P(x, y, z + h), b = P(x + w, y, z + h), e = P(x + w, y + d, z + h), f = P(x, y + d, z + h);
    poly(c, [f, e, [e[0], e[1] + h], [f[0], f[1] + h]], left);
    poly(c, [e, b, [b[0], b[1] + h], [e[0], e[1] + h]], right);
    poly(c, [a, b, e, f], top);
    if (edge) { line(c, f[0], f[1], f[0], f[1] + h, edge); line(c, b[0] - 1, b[1], b[0] - 1, b[1] + h, edge); line(c, e[0], e[1], e[0], e[1] + h, left); }
  };
  const drum = (c, x, y, z, r, h, cols, top) => {
    const [cx, cy] = P(x, y, z), hw = Math.round(r * TW * 1.41), hh = hw / 2;
    for (let dx = -hw; dx <= hw; dx++) {
      const o = Math.round(hh * Math.sqrt(Math.max(0, 1 - dx * dx / (hw * hw + .1)))), s = (dx + hw) / (2 * hw);
      R(c, cx + dx, cy + o - h, 1, h, s < .08 || s > .95 ? '#15101c' : s < .22 ? cols[1] : s < .42 ? cols[0] : s < .72 ? cols[1] : cols[2]);
    }
    for (let dy = -Math.round(hh); dy <= Math.round(hh); dy++) { const w = Math.round(hw * Math.sqrt(Math.max(0, 1 - dy * dy / (hh * hh + .1)))); R(c, cx - w, cy - h + dy, w * 2 + 1, 1, top); }
    return [cx, cy - h, hw, hh];
  };

  function placement(W, H) {
    const n = Demo.state.projects.length, cols = Math.ceil(Math.sqrt(n));
    plats = Demo.state.projects.map((p, i) => {
      const gx = i % cols, gy = Math.floor(i / cols);
      return { p, i, x: gx * STEP, y: gy * STEP, floor: FLOORS[i % 4], packs: [], step: p.main.step };
    });
    const span = cols * STEP - 2;
    OX = Math.round((W - PANEL) / 2) + 2;
    OY = Math.round(H / 2 - span * TH + 26);
  }

  function slopeText(g, text, x, y, dir, col) {
    const img = PixelFont.render(text, col, 1);
    for (let i = 0; i < img.width; i++) g.drawImage(img, i, 0, 1, 8, Math.round(x) + i, Math.round(y + dir * i / 2), 1, 8);
  }

  function build(W, H) {
    let g; [bg, g] = canvas(W, H);
    R(g, 0, 0, W, H, '#170d1c');
    const r = seeded(23);
    // Unterbau tief unter der Halle: Träger, Rohre und Rinnen mit flüssigem Metall
    lava = [];
    for (let k = -16; k < 40; k += 4) {
      const a = P(k, -14, -70), b = P(k, 46, -70), c = P(-14, k, -70), d = P(46, k, -70);
      for (const o of [0, 1, 2]) { line(g, a[0], a[1] + o, b[0], b[1] + o, o ? '#3a2146' : '#6a3a62'); line(g, c[0], c[1] + o, d[0], d[1] + o, o ? '#3a2146' : '#5e345a'); }
    }
    for (let i = 0; i < 40; i++) { const [x, y] = P(r() * 56 - 14, r() * 56 - 14, -70); const w = 8 + r() * 14, h = 8 + r() * 16; R(g, x, y - h, w, h + 2, '#4a2a50'); R(g, x, y - h, 2, h, '#7a4564'); R(g, x, y - h, w, 1, '#a35f6a'); if (r() > .5) R(g, x + 2, y - 6, 2, 2, '#e2773a'); }
    for (const [ax, ay, bx, by] of [[-10, 19, 40, 19], [13, -12, 13, 13], [13, 13, 13, 42], [-12, 34, 10, 34], [30, -10, 30, 19]]) {
      const w = 1.1, q = ax === bx ? [P(ax - w, ay, -66), P(ax + w, ay, -66), P(bx + w, by, -66), P(bx - w, by, -66)] : [P(ax, ay - w, -66), P(bx, by - w, -66), P(bx, by + w, -66), P(ax, ay + w, -66)];
      poly(g, q.map(([x, y]) => [x, y + 4]), '#120a16'); poly(g, q, '#a83a1e');
      const m = .55, q2 = ax === bx ? [P(ax - m, ay, -66), P(ax + m, ay, -66), P(bx + m, by, -66), P(bx - m, by, -66)] : [P(ax, ay - m, -66), P(bx, by - m, -66), P(bx, by + m, -66), P(ax, ay + m, -66)];
      poly(g, q2, '#ffa53c');
      lava.push([P(ax, ay, -66), P(bx, by, -66)]);
    }

    // Laufstege zwischen den Hallen
    for (const a of plats) for (const b of plats) {
      if (b.x === a.x + STEP && b.y === a.y) box(g, a.x + SIZE, a.y + 5, -4, STEP - SIZE, 2, 4, ['#8d93a3', '#4b4f60', '#363a49']);
      if (b.y === a.y + STEP && b.x === a.x) box(g, a.x + 5, a.y + SIZE, -4, 2, STEP - SIZE, 4, ['#8d93a3', '#4b4f60', '#363a49']);
    }

    for (const q of plats) {
      const { x, y } = q;
      // Stützen
      for (const [sx, sy] of [[1, SIZE - 1], [SIZE - 1, SIZE - 1], [SIZE - 1, 1]]) { const [cx, cy] = P(x + sx, y + sy, -14); R(g, cx - 3, cy, 7, 60, '#15101c'); R(g, cx - 2, cy, 5, 60, '#3a2a42'); R(g, cx - 2, cy, 1, 60, '#6a4a62'); for (let k = 6; k < 60; k += 9) R(g, cx - 2, cy + k, 5, 1, '#231628'); }
      box(g, x, y, -17, SIZE, SIZE, 17, ['#15101c', '#5a4456', '#3f3044']);
      for (let i = 0; i < SIZE; i++) for (let j = 0; j < SIZE; j++) {
        const edge = i === 0 || j === 0 || i === SIZE - 1 || j === SIZE - 1;
        poly(g, [P(x + i, y + j), P(x + i + 1, y + j), P(x + i + 1, y + j + 1), P(x + i, y + j + 1)], edge ? ((i + j) % 2 ? '#e3a531' : '#2b2030') : q.floor[(i + j) % 2]);
      }
      for (let i = 1; i < SIZE; i += 2) { let a = P(x + i, y + 1), b = P(x + i, y + SIZE - 1); line(g, a[0], a[1], b[0], b[1], '#00000026'); }
      const [lx, ly] = P(x, y + SIZE, 0), [ex, ey] = P(x + SIZE, y + SIZE, 0);
      line(g, lx, ly + 1, ex, ey + 1, '#fff0d0'); line(g, ex, ey, ex + SIZE * TW, ey - SIZE * TH, '#d8c49a');
      slopeText(g, q.p.name, lx + 8, ly + 9, 1, '#fff0d0');
      slopeText(g, 'Halle ' + (q.i + 1), ex + 50, ey - 19, -1, '#a88aa0');
      // Bänder
      for (const s of SLOTS) for (let k = 0; k + 1 < s.path.length; k++) {
        const [a, b] = [s.path[k], s.path[k + 1]], w = .5, x0 = Math.min(a[0], b[0]) - w, x1 = Math.max(a[0], b[0]) + w, y0 = Math.min(a[1], b[1]) - w, y1 = Math.max(a[1], b[1]) + w;
        const quad = (m, z) => [P(x + x0 + m, y + y0 + m, z), P(x + x1 - m, y + y0 + m, z), P(x + x1 - m, y + y1 - m, z), P(x + x0 + m, y + y1 - m, z)];
        poly(g, quad(0, 0), '#15101c'); poly(g, quad(0, 3), '#8d93a3'); poly(g, quad(.14, 3), '#2f2a3a');
      }
      for (const s of SLOTS) poly(g, [P(x + s.x - .2, y + s.y - .2), P(x + s.x + 2.1, y + s.y - .2), P(x + s.x + 2.1, y + s.y + 2.1), P(x + s.x - .2, y + s.y + 2.1)], '#00000033');
    }

    // Schichtplan rechts
    const px = W - PANEL; R(g, px, 0, PANEL, H, '#15101c'); R(g, px + 1, 0, PANEL, H, '#2a1d30'); R(g, px + 1, 0, 1, H, '#6b4a62');
    for (let y = 0; y < H; y += 3) R(g, px + 2, y, PANEL, 1, '#251a2b');
  }

  const MACHINE = {
    lesen(c, x, y, t, on) {
      box(c, x, y, 0, 1.5, 1.5, 22, ['#a3adbb', '#7d8796', '#5a6174']);
      const [a, b] = P(x, y + 1.5, 22); for (let k = 0; k < 3; k++) { const open = on && Math.floor(t * 1.5) % 3 === k ? 1 : 0; for (let i = 1; i < 11; i++) { R(c, a + i, b + 3 + k * 7 + i / 2, 1, 5, open ? '#fff3d6' : '#525a6c'); } R(c, a + 5, b + 7 + k * 7, 3, 1, '#e6d9b0'); }
    },
    schreiben(c, x, y, t, on) {
      box(c, x, y, 0, 1.6, 1.6, 7, ['#b8875a', '#7c5438', '#5a3b2e']);
      const lift = on ? Math.abs(Math.sin(t * 3.2)) * 7 : 8; box(c, x, y, 0, .4, 1.6, 27, ['#ffe08a', '#c98d28', '#8f5f1a']); box(c, x, y, 24, 1.6, 1.6, 5, ['#ffe08a', '#e3a531', '#a86f1c']);
      box(c, x + .5, y + .4, 8 + lift, .8, .8, 16 - lift, ['#dfe4ec', '#a3adbb', '#7d8796']);
      if (on && lift < .8 && Math.random() < .8) { const [sx, sy] = P(x + 1, y + 1, 8); for (let k = 0; k < 5; k++) sparks.push({ x: sx, y: sy, vx: (Math.random() - .5) * 80, vy: -20 - Math.random() * 40, life: .45 }); }
    },
    befehl(c, x, y, t, on) {
      box(c, x, y, 0, 1.7, 1.7, 12, ['#d9774f', '#a34a34', '#743328']);
      const [cx, cy] = drum(c, x + .75, y + .75, 12, .52, 11, ['#dfe4ec', '#8d93a3', '#525a6c'], '#231a2b');
      const a = t * (on ? 9 : .4); for (let k = 0; k < 3; k++) line(c, cx - Math.cos(a + k * 2.09) * 4, cy - Math.sin(a + k * 2.09) * 2, cx + Math.cos(a + k * 2.09) * 4, cy + Math.sin(a + k * 2.09) * 2, '#ffe08a');
      if (on && Math.random() < .1) puffs.push({ x: cx, y: cy - 3, r: 2, life: 1, vx: 3, vy: -13, c: '#d8c8c0' });
    },
    netz(c, x, y, t, on) {
      box(c, x, y, 0, 1.5, 1.5, 11, ['#7f9fd0', '#4d6ca8', '#334a7c']);
      const [cx, cy] = P(x + .75, y + .75, 11), s = Math.sin(t * (on ? 1.6 : .2)); R(c, cx - 1, cy - 8, 3, 9, '#15101c'); R(c, cx, cy - 8, 1, 9, '#a3adbb');
      const w = Math.round(3 + Math.abs(s) * 6); for (let k = -w; k <= w; k++) { const h = Math.round(Math.sqrt(w * w - k * k) * .75); R(c, cx + k, cy - 14 - h, 1, h * 2 + 1, Math.abs(k) === w ? '#15101c' : k * s > 0 ? '#eef2fa' : '#b4c0d6'); } R(c, cx + s * 4, cy - 15, 2, 2, '#ff8a4a');
      if (on) for (let k = 0; k < 3; k++) if (Math.floor(t * 5) % 4 > k) for (let q = -2; q <= 2; q++) R(c, cx + Math.sign(s || 1) * (11 + k * 4 - Math.abs(q)), cy - 14 + q * (1 + k * .5), 1, 1, '#b4d2ff');
    },
    denken(c, x, y, t) {
      box(c, x, y, 0, 1.6, 1.6, 5, ['#6b7485', '#4b4f60', '#363a49']);
      const [cx, cy] = drum(c, x + .75, y + .75, 5, .52, 17, ['#dcc2ff', '#9a6cd8', '#5b3d96'], '#efe0ff');
      for (let k = 0; k < 4; k++) R(c, cx - 3 + k * 2, cy + 16 - ((t * 11 + k * 5) % 14), 1, 1, '#ffffff');
    },
    wartet(c, x, y, t) {
      box(c, x, y, 0, 1.5, 1.5, 12, ['#6b4a55', '#4a323f', '#35242f']);
      const [cx, cy] = P(x + .75, y + .75, 12); R(c, cx - 2, cy - 6, 5, 6, '#15101c'); R(c, cx - 1, cy - 5, 3, 5, Math.sin(t * 9) > 0 ? '#ffd0c0' : '#ff5148');
    },
  };

  function core(c, q, t, over) {
    const { x, y, p } = q, on = p.active, wait = on && p.main.cat === 'wartet';
    const hot = wait ? ['#ff8a7a', '#d23a34', '#7a1a22'] : on ? ['#ffd98a', '#f0822e', '#9a3a1c'] : ['#6b7485', '#4b4f60', '#363a49'];
    box(c, x + 1.6, y + 1.6, 0, 4.6, 4.6, 7, ['#8d93a3', '#5a6174', '#454b5e']);
    drum(c, x + 3.7, y + 3.7, 7, 1.55, 5, ['#c3c9d4', '#8d93a3', '#5a6174'], '#454b5e');
    const pulse = on ? Math.round(Math.sin(t * 2.4 + q.i) * 1.4) : 0;
    const [gx, gy] = drum(c, x + 3.7, y + 3.7, 12, 1.25, 26 + pulse, hot, wait ? '#ffb0a0' : on ? '#fff0b8' : '#7d8796');
    if (on) for (let k = 0; k < 7; k++) { const b = (t * (6 + k) + k * 9) % 24; R(c, gx - 9 + k * 3, gy + 28 - b, 1, 2, '#fff6d0'); }
    drum(c, x + 3.7, y + 3.7, 42, 1.55, 6, ['#dfe4ec', '#a3adbb', '#5a6174'], '#6b7485');
    const [tx, ty] = drum(c, x + 3.7, y + 3.7, 48, .55, 9, ['#c3c9d4', '#8d93a3', '#5a6174'], '#231a2b');
    for (const s of [-1, 1]) { R(c, gx + s * 14 - 1, gy - 2, 3, 34, '#15101c'); R(c, gx + s * 14, gy - 2, 1, 34, '#a3adbb'); }
    if (on && Math.random() < .16) puffs.push({ x: tx, y: ty, r: 2, life: 1, vx: 2 + Math.random() * 4, vy: -14, c: wait ? '#a86a70' : '#c9a79a' });
    if (on) { light.add(gx, gy + 18, 70, 62, wait ? '#ff5a48' : '#ffb060', wait ? .6 + Math.sin(t * 6) * .4 : .95); over.push(() => { c.globalAlpha = .35; c.globalCompositeOperation = 'lighter'; c.drawImage(Px.glow(wait ? '#ff5148' : '#ff9a3c'), gx - 26, gy - 10, 52, 54); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; }); }
    const [rx, ry] = P(x + 7, y + 7, 0);
    const lit = app.hover === p.main.id || app.focusId === p.main.id;
    const chief = () => outlined(c, rx, ry, 'Hauptagent', { t: t + q.i, work: on && p.main.cat !== 'denken', off: !on, alarm: wait }, lit ? '#ffffff' : on ? '#ffc48a' : '#4b3f58');
    if (on) over.push(chief); else chief();
    app.hit(rx - 10, ry - 26, 21, 28, p.main); app.hit(gx - 17, gy - 14, 35, 48, p.main);
    if (wait) over.push(() => tag(c, rx, ry - 38, 'wartet auf dich', '#ff5148', true));
  }

  const tag = (c, cx, y, text, col, loud) => {
    const w = PixelFont.width(text) + 8, x = Math.round(cx - w / 2);
    R(c, x, y, w, 11, loud ? col : '#15101c'); if (!loud) R(c, x + 1, y + 1, 2, 9, col);
    F(c, text, x + (loud ? 4 : 5), y + 2, loud ? '#ffffff' : '#fff0d8'); R(c, cx - 1, y + 11, 2, 3, loud ? col : '#15101c');
  };

  const along = (path, d) => {
    for (let k = 0; k + 1 < path.length; k++) { const [a, b] = [path[k], path[k + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d <= l) return [a[0] + (b[0] - a[0]) * d / l, a[1] + (b[1] - a[1]) * d / l]; d -= l; }
    return null;
  };

  function sync(t) {
    const alive = new Set();
    for (const q of plats) for (const a of q.p.active ? q.p.subs : []) {
      alive.add(a.id);
      let v = views.get(a.id);
      if (!v) {
        const used = [...views.values()].filter(o => o.q === q).map(o => o.slot), slot = [0, 1, 2, 3, 4].find(s => !used.includes(s));
        if (slot === undefined) continue;
        v = { a, q, slot, step: a.step, z: t < 1 ? 0 : 150, gone: false }; views.set(a.id, v);
      }
      if (v.step !== a.step) { v.step = a.step; q.packs.push({ s: v.slot, d: 0, col: CAT[v.a.cat] }); v.flash = .25; }
      v.a = a;
    }
    for (const [id, v] of views) if (!alive.has(id)) v.gone = true;
  }

  function draw(app) {
    const { ctx: c, W, H, t, dt } = app;
    sync(t);
    c.drawImage(bg, 0, 0);
    light.begin('#4c3f72');
    for (const [a, b] of lava) for (let k = 0; k <= 9; k++) { const f = k / 9; light.add(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, 46, 30, '#ff8a3c', .5 + Math.sin(t * 1.3 + k * 1.9 + a[0]) * .14); }
    const over = [];

    for (const q of plats) {
      const on = q.p.active, [mx, my] = P(q.x + 6, q.y + 6);
      if (on) light.add(mx, my, 118, 66, '#ffe6c0', .8);
      const run = on ? t * 1.6 : 0;
      for (const s of SLOTS) {
        const used = [...views.values()].some(v => v.q === q && SLOTS[v.slot] === s);
        for (let d = used ? run % .8 : .4; ; d += .8) { const p = along(s.path, d); if (!p) break; const [x, y] = P(q.x + p[0], q.y + p[1], 3); R(c, x - 2, y, 4, 1, used ? '#77708a' : '#443d52'); }
      }
      const items = [{ k: 7, f: () => core(c, q, t, over) }];
      for (const v of views.values()) {
        if (v.q !== q) continue;
        const s = SLOTS[v.slot], x = q.x + s.x, y = q.y + s.y;
        items.push({ k: s.x + s.y + 1, f: () => {
          v.z = v.gone ? v.z + dt * 130 : Math.max(0, v.z - dt * 110);
          v.flash = Math.max(0, (v.flash || 0) - dt);
          const cat = v.a.cat, landed = v.z <= 0;
          MACHINE[landed ? cat : 'denken'](c, x, y, t + v.a.id, landed);
          const [cx, cy] = P(x + 2.1, y + 2.1), col = type(v.a.type).c[0], sel = app.hover === v.a.id || app.focusId === v.a.id;
          light.add(cx, cy - 12, 38, 32, CAT[cat], landed ? .75 : .3);
          app.hit(cx - 12, cy - 32, 25, 34, v.a);
          over.push(() => {
            if (!landed) { line(c, cx, 0, cx, cy - v.z - 18, '#8d93a3'); R(c, cx - 4, cy - v.z - 19, 9, 3, '#e3a531'); }
            outlined(c, cx, cy - v.z, v.a.type, { t: t + v.a.id, work: landed && cat !== 'denken', alarm: cat === 'wartet' }, sel ? '#ffffff' : col);
            if (landed) v.tag = () => tag(c, cx, cy - 47, sel ? PixelFont.fit(Demo.doing(v.a), 110) : Demo.short(v.a.type), cat === 'wartet' ? '#ff5148' : col, cat === 'wartet'); else v.tag = null;
            if (v.flash) { c.globalAlpha = v.flash * 2; disc(c, cx - 8, cy - 14, 10, '#ffffff'); c.globalAlpha = 1; }
          });
        } });
      }
      q.packs = q.packs.filter(k => {
        k.d += dt * 2.2; const p = along(SLOTS[k.s].path, k.d); if (!p) return false;
        items.push({ k: p[0] + p[1], f: () => { box(c, q.x + p[0] - .3, q.y + p[1] - .3, 3, .6, .6, 5, [k.col, '#a37a4a', '#7c5a38']); const [lx, ly] = P(q.x + p[0], q.y + p[1], 6); light.add(lx, ly, 16, 14, k.col, .8); } });
        return true;
      });
      items.sort((a, b) => a.k - b.k).forEach(i => i.f());
      if (!on) { const [zx, zy] = P(q.x + 8, q.y + 8); over.push(() => { tag(c, zx, zy + 2, Demo.idle(q.p), '#6f5f88'); }); }
    }
    for (const [id, v] of views) if (v.gone && v.z > 330) views.delete(id);

    light.g.globalCompositeOperation = 'source-over'; light.g.globalAlpha = 1; light.g.fillStyle = '#ffffff'; light.g.fillRect(W - PANEL, 0, PANEL, H);
    light.apply(c);
    puffs = puffs.filter(p => (p.life -= dt * .4) > 0);
    for (const p of puffs) { p.x += p.vx * dt; p.y += p.vy * dt; p.r += dt * 3.2; c.globalAlpha = p.life * .38; disc(c, p.x, p.y, Math.round(p.r), p.c); c.globalAlpha = 1; }
    over.forEach(f => f());
    for (const v of views.values()) if (v.tag && !v.gone) v.tag();
    sparks = sparks.filter(s => (s.life -= dt) > 0);
    for (const s of sparks) { s.vy += 190 * dt; s.x += s.vx * dt; s.y += s.vy * dt; R(c, s.x, s.y, 1, 1, s.life > .25 ? '#ffffff' : '#ffb14a'); }
    panel(app, c, W, H, t);
  }

  function panel(app, c, W, H, t) {
    const x = W - PANEL + 10, w = PANEL - 24, n = Demo.counts();
    R(c, W - PANEL, 0, 2, H, '#6b4a62');
    F(c, 'Agentenwerk', x, 16, '#ffb14a', { scale: 2, shadow: '#5a1f2a' });
    F(c, n.projects + ' Hallen aktiv, ' + n.subs + ' Subagents', x, 36, '#d8c4b0');
    const fo = app.focus(); app.focusId = fo && fo.agent.id;
    let y = 53;
    for (const p of Demo.state.projects) {
      const wait = p.active && p.main.cat === 'wartet';
      R(c, x - 4, y - 2, w + 8, 11, p.active ? '#4a3048' : '#33253a'); F(c, p.name, x, y, p.active ? '#fff0d0' : '#8a7690', { max: 90 });
      F(c, !p.active ? 'ruht' : wait ? 'wartet' : p.main.tool || 'denkt', x + w, y, wait ? '#ff8a7a' : p.active ? '#ffc48a' : '#6f5f78', { align: 'right', max: 60 });
      app.hit(x - 4, y - 2, w + 8, 11, p.main); y += 13;
      for (const a of p.active ? p.subs : []) {
        const sel = app.focusId === a.id || app.hover === a.id;
        if (sel) R(c, x - 4, y - 2, w + 8, 10, '#5d3d58');
        R(c, x, y + 1, 4, 5, type(a.type).c[1]); R(c, x, y + 1, 4, 1, type(a.type).c[0]);
        F(c, Demo.short(a.type), x + 8, y - 1, type(a.type).c[0]); F(c, a.target, x + 68, y - 1, '#cdb9b4', { max: w - 68 });
        app.hit(x - 4, y - 2, w + 8, 10, a); y += 10;
      }
      y += 5;
    }
    if (!fo) return;
    const a = fo.agent, by = H - 84;
    R(c, x - 5, by, w + 10, 70, '#15101c'); R(c, x - 4, by + 1, w + 8, 68, '#3a2740'); R(c, x - 4, by + 1, w + 8, 13, type(a.type).c[2]);
    F(c, a.title, x, by + 4, '#fff6dc', { max: w });
    F(c, a.main ? 'Hauptagent' : a.type, x, by + 19, type(a.type).c[0]); F(c, a.model, x + w, by + 19, '#c0a8bc', { align: 'right' });
    F(c, Demo.doing(a), x, by + 31, a.cat === 'wartet' ? '#ff8a7a' : '#ffe08a', { max: w });
    F(c, 'Laufzeit', x, by + 45, '#9a84a2'); F(c, Demo.age(a), x + w, by + 45, '#fff0d0', { align: 'right' });
    F(c, 'Tokens', x, by + 56, '#9a84a2'); F(c, Demo.tokens(a), x + w, by + 56, '#fff0d0', { align: 'right' });
  }

  let app;
  runApp({
    height: 360, minWidth: 600,
    crt: { curve: .045, scan: .42, mask: .14, bloom: .6, ab: .5, levels: 28, noise: .03, bezel: [.1, .085, .07] },
    resize(a) { app = a; placement(a.W, a.H); build(a.W, a.H); light = new Light(a.W, a.H); views.clear(); },
    draw,
  });
})();
