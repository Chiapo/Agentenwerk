(() => {
  // Vektormonitor: alles besteht aus Strichen, auch die Schrift. Koordinaten je Zeichen: x 0-4, y 0-6.
  const STROKES = {
    A: '0602204246 0444', B: '06003041423303 3344453606', C: '4130100105163645', D: '06003041453606', E: '40000646 0333', F: '400006 0333', G: '413010010516364543 23434',
    H: '0006 4046 0343', I: '1030 2026 1636', J: '4045361605', K: '0006 400346', L: '000646', M: '0600224046', N: '06004640', O: '100105163645413010', P: '06003041423303', Q: '100105163645413010 2446',
    R: '06003041423303 2346', S: '413010010213334445361605', T: '0040 2026', U: '000516364540', V: '002640', W: '0016233640', X: '0046 4006', Y: '002340 2326', Z: '00400646',
    0: '100105163645413010 4105', 1: '112026 1636', 2: '01103041420646', 3: '0110304142334445361605 1333', 4: '36300444', 5: '4000023243453605', 6: '4130100105163645443303', 7: '004026', 8: '130201103041423313040516364544 4433', 9: '0516364541301001021343',
    '.': '2526', ',': '2516', ':': '2222 2525', '-': '1333', '_': '0646', '/': '0640', '"': '1011 3031', '*': '2125 0244 0442', '+': '2125 0343', '(': '30212536', ')': '10212516', '?': '01103041422324 2626', '!': '2024 2626', '%': '0640 0111 3545', '#': '1016 3036 0242 0444', '<': '410345', '>': '014305', '=': '0242 0444', "'": '2021', ' ': '',
  };
  const UML = { 'Ä': 'A', 'Ö': 'O', 'Ü': 'U' };
  const C = { grid: '#3638b8', tower: '#8fb4ff', dim: '#4a59b8', sub: '#ffb347', hot: '#fff4d8', alarm: '#ff4660', text: '#b9ccff', pulse: '#ffffff' };
  const BY_TYPE = { 'Explore': '#6ff0dc', 'executor': '#ffc04a', 'web-fetch': '#76a9ff', 'general-purpose': '#ff86b0', 'Plan': '#c79bff', 'Hauptagent': '#ff9a4a' };
  const colorOf = t => BY_TYPE[t] || '#ffc04a';

  let app, c, cam = { yaw: .62, drag: 0, tilt: .5 }, views = new Map(), sites = [], eye, W, H, CX, CY, FOC;

  const textW = (s, z) => s.length * 6 * z - 2 * z;
  function text(s, x, y, z, col, { align = 'left', a = 1, max = 0 } = {}) {
    s = String(s).toUpperCase().replace(/ß/g, 'SS');
    if (max) { const n = Math.floor((max + 2 * z) / (6 * z)); if (s.length > n) s = s.slice(0, n - 2) + '..'; }
    if (align === 'right') x -= textW(s, z); if (align === 'center') x -= textW(s, z) / 2;
    c.strokeStyle = col; c.globalAlpha = a; c.lineWidth = Math.max(1.1, z * .62); c.lineCap = c.lineJoin = 'round';
    c.beginPath();
    for (const ch of s) {
      const g = STROKES[UML[ch] || ch] ?? STROKES['?'];
      for (const st of g.split(' ')) for (let i = 0; i + 1 < st.length; i += 2) { const px = x + st[i] * z, py = y + st[i + 1] * z; i ? c.lineTo(px, py) : c.moveTo(px, py); if (st.length === 4 && st.slice(0, 2) === st.slice(2)) c.lineTo(px + .1, py); }
      if (UML[ch]) { c.moveTo(x + z, y - 1.6 * z); c.lineTo(x + z + .1, y - 1.6 * z); c.moveTo(x + 3 * z, y - 1.6 * z); c.lineTo(x + 3 * z + .1, y - 1.6 * z); }
      x += 6 * z;
    }
    c.stroke(); c.globalAlpha = 1;
  }

  const proj = (x, y, z) => {
    const dx = x - cam.fx, dz = z - cam.fz, cy = Math.cos(cam.y), sy = Math.sin(cam.y), ct = Math.cos(cam.tilt), st = Math.sin(cam.tilt);
    const rx = dx * cy - dz * sy, rz = dx * sy + dz * cy, ry = y - 1.8;
    const uy = ry * ct - rz * st, d = ry * st + rz * ct;
    const depth = cam.dist - d;
    return depth < 1 ? null : [CX + rx * FOC / depth, CY - uy * FOC / depth, depth];
  };
  const fade = d => Math.max(.12, Math.min(1, 1.55 - d / (cam.dist * 1.55)));
  function path(pts, col, a = 1, w = 1.3, close = false) {
    const q = pts.map(p => proj(...p));
    if (q.some(p => !p)) return;
    c.strokeStyle = col; c.lineWidth = w; c.globalAlpha = a * fade(q[0][2]); c.beginPath();
    q.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]));
    if (close) c.closePath(); c.stroke(); c.globalAlpha = 1;
  }
  const ring = (x, y, z, r, n, col, a, w, rot = 0) => { const p = []; for (let i = 0; i < n; i++) { const t = rot + i / n * 6.28318; p.push([x + Math.cos(t) * r, y, z + Math.sin(t) * r]); } path(p, col, a, w, true); };
  const cube = (x, y, z, w, h, d, col, a = 1, rot = 0) => {
    const k = [[-w, -d], [w, -d], [w, d], [-w, d]].map(([p, q]) => [x + p * Math.cos(rot) - q * Math.sin(rot), z + p * Math.sin(rot) + q * Math.cos(rot)]);
    path(k.map(([p, q]) => [p, y, q]), col, a, 1.2, true); path(k.map(([p, q]) => [p, y + h, q]), col, a, 1.2, true);
    for (const [p, q] of k) path([[p, y, q], [p, y + h, q]], col, a, 1.2);
  };
  const PHI = 1.618, ICO = [[-1, PHI, 0], [1, PHI, 0], [-1, -PHI, 0], [1, -PHI, 0], [0, -1, PHI], [0, 1, PHI], [0, -1, -PHI], [0, 1, -PHI], [PHI, 0, -1], [PHI, 0, 1], [-PHI, 0, -1], [-PHI, 0, 1]];
  const EDGES = []; ICO.forEach((a, i) => ICO.forEach((b, j) => { if (j > i && Math.abs(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) - 2) < .01) EDGES.push([i, j]); }));
  const ico = (x, y, z, r, rot, col, a) => {
    const v = ICO.map(([p, q, s]) => { const x1 = p * Math.cos(rot) - s * Math.sin(rot), z1 = p * Math.sin(rot) + s * Math.cos(rot), y1 = q * Math.cos(rot * .7) - z1 * Math.sin(rot * .7), z2 = q * Math.sin(rot * .7) + z1 * Math.cos(rot * .7); return [x + x1 * r / 1.9, y + y1 * r / 1.9, z + z2 * r / 1.9]; });
    for (const [i, j] of EDGES) path([v[i], v[j]], col, a, 1.5);
  };

  const MACHINE = {
    lesen(x, z, t, col) { for (let k = 0; k < 4; k++) { const o = Math.max(0, Math.sin(t * 2 - k * 1.3)) * .28; cube(x + o, k * .34, z, .55, .27, .42, col, .95); } },
    schreiben(x, z, t, col) { const h = .75 + Math.abs(Math.sin(t * 3)) * .75; cube(x, 0, z, .62, .3, .62, col); cube(x, h, z, .4, .3, .4, col); for (const s of [-1, 1]) path([[x + s * .62, 0, z], [x + s * .62, 2.1, z]], col, .9); path([[x - .62, 2.1, z], [x + .62, 2.1, z]], col, 1); path([[x, h + .3, z], [x, 2.1, z]], col, .8); if (h < .95) for (let k = 0; k < 6; k++) { const a = Math.random() * 6.28; path([[x, .5, z], [x + Math.cos(a) * .9, .5 + Math.random() * .7, z + Math.sin(a) * .9]], C.hot, .9, 1); } },
    befehl(x, z, t, col) { ring(x, 1, z, .01, 3, col, 1); const pts = []; for (let i = 0; i <= 20; i++) { const a = i / 20 * 6.283; pts.push([x + Math.cos(a) * .82, 1 + Math.sin(a) * .82, z]); } path(pts, col, 1, 1.4); path(pts.map(p => [p[0], p[1], p[2] + .42]), col, .6, 1); for (let k = 0; k < 6; k++) { const a = t * 6 + k * 1.047; path([[x, 1, z], [x + Math.cos(a) * .78, 1 + Math.sin(a) * .78, z], [x + Math.cos(a + .35) * .78, 1 + Math.sin(a + .35) * .78, z + .2]], col, .9, 1.1, true); } for (const s of [-1, 1]) path([[x + s * .5, 0, z], [x, .3, z], [x + s * .5, 0, z + .42]], col, .8); },
    netz(x, z, t, col) { const a = t * 1.4, dx = Math.cos(a), dz = Math.sin(a); path([[x, 0, z], [x, 1.1, z]], col, 1); ring(x, 0, z, .45, 6, col, .8); for (const r of [.3, .62, .9]) { const p = []; for (let i = 0; i < 16; i++) { const q = i / 16 * 6.283, u = Math.cos(q) * r, v = Math.sin(q) * r, b = r * r * .5; p.push([x + dx * b - dz * u, 1.5 + v * .92 + b * .25, z + dz * b + dx * u]); } path(p, col, .95, 1.2, true); } path([[x, 1.5, z], [x + dx * .95, 1.68, z + dz * .95]], C.hot, 1); for (let k = 0; k < 3; k++) { const q = (t * .9 + k / 3) % 1; ring(x + dx * (1 + q * 1.6), 1.7 + q * .5, z + dz * (1 + q * 1.6), .1 + q * .3, 8, col, 1 - q); } },
    denken(x, z, t, col) { ico(x, 1.05, z, .72 + Math.sin(t * 3) * .06, t * .9, col, .95); ring(x, 0, z, .6, 6, col, .7); },
    wartet(x, z, t) { const on = Math.sin(t * 8) > 0 ? 1 : .35; path([[x - .7, .3, z], [x + .7, .3, z], [x, 1.6, z]], C.alarm, on, 1.8, true); path([[x, .7, z], [x, 1.15, z]], C.alarm, on, 1.8); },
  };

  function layout() {
    const n = Demo.state.projects.length, cols = Math.ceil(Math.sqrt(n)), gap = 11;
    sites = Demo.state.projects.map((p, i) => ({ p, i, x: (i % cols - (cols - 1) / 2) * gap, z: (Math.floor(i / cols) - (Math.ceil(n / cols) - 1) / 2) * gap, rings: [], heat: p.active ? 1 : 0 }));
  }

  const R0 = 1.55, HT = 4.9, WAIST = 3.4;
  const rad = y => R0 * .62 * Math.sqrt(1 + ((y - WAIST) / 1.9) ** 2);
  function tower(s, t, dt) {
    const on = s.p.active, wait = on && s.p.main.cat === 'wartet', col = wait ? C.alarm : on ? C.tower : C.dim, sel = app.focusId === s.p.main.id || app.hover === s.p.main.id;
    for (let k = 0; k <= 7; k++) { const y = HT * k / 7; ring(s.x, y, s.z, rad(y), 22, col, k % 7 ? .55 : 1, k % 7 ? 1 : 1.7); }
    const n = 14, tw = 1.05;
    for (let k = 0; k < n; k++) for (const d of [-1, 1]) {
      const a = k / n * 6.283, p = []; for (let i = 0; i <= 6; i++) { const y = HT * i / 6, q = a + d * tw * (i / 6 - .5); p.push([s.x + Math.cos(q) * rad(y), y, s.z + Math.sin(q) * rad(y)]); } path(p, col, on ? .34 : .22, .9);
    }
    ring(s.x, 0, s.z, 4.7, 6, col, .75, 1.3, .52); ring(s.x, 0, s.z, 2.4, 24, col, .4, 1);
    if (on) {
      ico(s.x, 1.5, s.z, .8 + Math.sin(t * 2.6 + s.i) * .07, t * .8 + s.i, wait ? C.alarm : BY_TYPE.Hauptagent, 1);
      if (Math.random() < dt * 1.3) s.rings.push({ y: HT, r: rad(HT) });
      s.rings = s.rings.filter(r => (r.y += dt * 1.1) < HT + 4.4);
      for (const r of s.rings) { const f = (r.y - HT) / 4.4; ring(s.x + f * .7, r.y, s.z, r.r * (1 + f * .7), 16, col, (1 - f) * .42, 1); }
    }
    const top = proj(s.x, HT, s.z), base = proj(s.x, 0, s.z);
    if (top) app.hit(top[0] - 34, top[1], 68, base[1] - top[1], s.p.main);
    if (sel) ring(s.x, .02, s.z, 2.9, 32, C.hot, .9, 1.6);
  }

  function sync(t) {
    const alive = new Set();
    for (const s of sites) for (const a of s.p.active ? s.p.subs : []) {
      alive.add(a.id);
      let v = views.get(a.id);
      if (!v) { const used = [...views.values()].filter(o => o.s === s).map(o => o.slot); let slot = 0; while (used.includes(slot)) slot++; v = { s, a, slot, grow: t < 1 ? 1 : 0, step: a.step, pulses: [] }; views.set(a.id, v); }
      if (v.step !== a.step) { v.step = a.step; v.pulses.push(0); }
      v.a = a;
    }
    for (const [id, v] of views) v.gone = !alive.has(id);
  }

  function draw(a) {
    app = a; c = a.ctx; W = a.W; H = a.H; const { t, dt } = a;
    c.fillStyle = '#02020a'; c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = 'lighter';
    sync(t);
    const LEFT = 330;
    CX = LEFT + (W - LEFT) / 2 - 6; CY = H * .53; FOC = Math.min(H * 1.28, (W - LEFT) * 1.12);
    cam.y = cam.yaw + cam.drag + (a.calm ? 0 : Math.sin(t * .05) * .38);
    const fo = a.focus(); a.focusId = fo && fo.agent.id;
    const cols = Math.ceil(Math.sqrt(sites.length));
    cam.dist = 14.5 + cols * 7; cam.fx = 0; cam.fz = 0;

    // Gelände: Bodenraster mit Hügelkette am Horizont
    const ext = 16;
    for (let k = -ext; k <= ext; k += 2) for (const flip of [0, 1]) for (let q = -ext; q < ext; q += 8) path(flip ? [[k, 0, q], [k, 0, q + 8]] : [[q, 0, k], [q + 8, 0, k]], C.grid, .42, .9);

    const order = sites.map(s => [s, proj(s.x, 0, s.z)]).sort((p, q) => q[1][2] - p[1][2]);
    for (let i = 0; i < sites.length; i++) for (let j = i + 1; j < sites.length; j++) if (Math.hypot(sites[i].x - sites[j].x, sites[i].z - sites[j].z) < 12) for (const o of [-.22, .22]) path([[sites[i].x + o, .02, sites[i].z + o], [sites[j].x + o, .02, sites[j].z + o]], C.grid, .8, 1.1);
    const labels = [];
    for (const [s] of order) {
      tower(s, t, dt);
      for (const [id, v] of views) {
        if (v.s !== s) continue;
        v.grow = v.gone ? v.grow - dt * .9 : Math.min(1, v.grow + dt * .8);
        if (v.grow <= 0) { views.delete(id); continue; }
        const an = v.slot / 6 * 6.283 + .52 + s.i * .4, r = 3.9, x = s.x + Math.cos(an) * r, z = s.z + Math.sin(an) * r, col = v.a.cat === 'wartet' ? C.alarm : colorOf(v.a.type);
        const sel = app.focusId === id || app.hover === id;
        const p0 = [s.x + Math.cos(an) * rad(0), .03, s.z + Math.sin(an) * rad(0)], p1 = [x - Math.cos(an) * .8, .03, z - Math.sin(an) * .8];
        path([p0, p1], col, .7 * v.grow, 1.2);
        v.pulses = v.pulses.map(p => p + dt * 1.1).filter(p => p < 1);
        for (const p of v.pulses) { const at = f => [p1[0] + (p0[0] - p1[0]) * f, .03, p1[2] + (p0[2] - p1[2]) * f]; path([at(p), at(Math.min(1, p + .14))], C.pulse, 1, 3.4); }
        c.save(); if (v.grow < 1) { const b = proj(x, 0, z), g = proj(x, 2.6, z); if (b && g) { const cut = b[1] + (g[1] - b[1]) * v.grow; c.beginPath(); c.rect(b[0] - 90, cut, 180, b[1] - cut + 40); c.clip(); path([[x - 1, 0, z], [x + 1, 0, z]], C.hot, 1, 2); } }
        MACHINE[v.a.cat](x, z, t + id, col); c.restore();
        ring(x, 0, z, sel ? 1.25 : 1.08, 6, sel ? C.hot : col, sel ? 1 : .55, sel ? 1.8 : 1);
        const top = proj(x, 2.3, z), mid = proj(x, 1, z);
        if (top && mid) { app.hit(mid[0] - 26, mid[1] - 30, 52, 60, v.a); if (v.grow > .6) labels.push({ x: top[0], y: top[1], v, col, sel, right: top[0] > proj(s.x, 0, s.z)[0] }); }
      }
      const pl = proj(s.x, HT + .1, s.z);
      labels.push({ site: s, x: pl[0], y: pl[1] - 20 });
    }

    const placed = [];
    for (const l of labels) {
      if (l.site) { const p = l.site.p, wait = p.active && p.main.cat === 'wartet', w = textW(p.name, 2.5); text(p.name, l.x, l.y - 6, 2.5, wait ? C.alarm : p.active ? '#e4ecff' : C.dim, { align: 'center' }); if (!p.active) text(Demo.idle(p), l.x, l.y + 14, 1.4, C.dim, { align: 'center' }); else if (wait) text('wartet auf dich', l.x, l.y - 24, 1.7, C.alarm, { align: 'center', a: Math.sin(t * 8) > -.3 ? 1 : .3 }); placed.push([l.x - w / 2, l.y - 28, w, 46]); }
    }
    // Schilder suchen sich einen freien Platz und bleiben dort, solange er nicht deutlich schlechter wird.
    const machines = labels.filter(l => l.v).map(l => [l.x - 26, l.y - 4, 52, 58]);
    for (const s of sites) if (s.p.active) { const q = proj(s.x, 1.5, s.z); machines.push([q[0] - 34, q[1] - 34, 68, 68]); }
    const overlap = (r, q) => Math.max(0, Math.min(r[0] + r[2], q[0] + q[2]) - Math.max(r[0], q[0])) * Math.max(0, Math.min(r[1] + r[3], q[1] + q[3]) - Math.max(r[1], q[1]));
    const SPOTS = [0, 1].flatMap(flip => [0, -32, 32, -64, 64].map(dy => [flip, dy]));
    for (const l of labels.filter(l => l.v).sort((p, q) => p.v.a.id - q.v.a.id)) {
      const s1 = Demo.short(l.v.a.type), s2 = l.v.a.target, w = Math.max(textW(s1, 1.7), Math.min(160, textW(s2, 1.55)));
      const spot = i => { const [flip, dy] = SPOTS[i], right = flip ? !l.right : l.right; return { right, r: [Math.max(LEFT + 6, Math.min(W - w - 40, right ? l.x + 44 : l.x - 44 - w)), l.y - 8 + dy, w, 28] }; };
      const cost = i => { const { r } = spot(i), pad = [r[0] - 6, r[1] - 5, r[2] + 12, r[3] + 10]; return placed.concat(machines).reduce((sum, q) => sum + overlap(pad, q), 0) + Math.abs(SPOTS[i][1]) * 3 + SPOTS[i][0] * 60; };
      let best = 0, low = Infinity;
      SPOTS.forEach((_, i) => { const k = cost(i); if (k < low) { low = k; best = i; } });
      if (l.v.spot === undefined || cost(l.v.spot) > low + 220) l.v.spot = best;
      const { right, r: [x, y] } = spot(l.v.spot), al = right ? 'left' : 'right', tx = right ? x : x + w;
      placed.push([x, y, w, 28]);
      c.strokeStyle = l.col; c.globalAlpha = .75; c.lineWidth = 1; c.beginPath(); c.moveTo(l.x, l.y + 10); c.lineTo(right ? x - 5 : x + w + 5, y + 5); c.stroke(); c.globalAlpha = 1;
      text(s1, tx, y, 1.7, l.sel ? C.hot : l.col, { align: al }); text(s2, tx, y + 16, 1.55, '#d6e0ff', { max: 160, align: al });
    }
    hud(fo, t);
    c.globalCompositeOperation = 'source-over';
  }

  function hud(fo, t) {
    const x = 44, w = 268, n = Demo.counts();
    text('Agentenwerk', x, 46, 4, '#e4ecff');
    text(n.projects + ' Türme aktiv', x, 88, 1.8, C.text); text(n.subs + ' Subagents', x + 268, 88, 1.8, C.text, { align: 'right' });
    let y = 118;
    const rule = (yy, col = C.grid) => { c.strokeStyle = col; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x, yy); c.lineTo(x + w, yy); c.stroke(); };
    for (const p of Demo.state.projects) {
      const wait = p.active && p.main.cat === 'wartet', sel = app.focusId === p.main.id || app.hover === p.main.id;
      rule(y); y += 10;
      text(p.name, x, y, 1.9, sel ? C.hot : p.active ? '#dce6ff' : '#5663b8', { max: 150 }); text(!p.active ? 'ruht' : wait ? 'wartet' : p.main.tool || 'denkt', x + w, y, 1.6, wait ? C.alarm : p.active ? BY_TYPE.Hauptagent : '#5663b8', { align: 'right', max: 100 });
      app.hit(x, y - 5, w, 20, p.main); y += 21;
      for (const a of p.active ? p.subs : []) {
        const s = app.focusId === a.id || app.hover === a.id;
        if (s) { c.strokeStyle = C.hot; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x - 10, y); c.lineTo(x - 4, y + 5); c.lineTo(x - 10, y + 10); c.stroke(); }
        text(Demo.short(a.type), x + 6, y, 1.55, colorOf(a.type)); text(a.target, x + 104, y, 1.55, s ? C.hot : '#aebfee', { max: w - 104 });
        app.hit(x - 10, y - 4, w + 10, 17, a); y += 17;
      }
      y += 5;
    }
    if (!fo) return;
    const a = fo.agent, by = H - 168, col = colorOf(a.type);
    c.strokeStyle = col; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x - 10, by + 12); c.lineTo(x - 10, by); c.lineTo(x + w + 6, by); c.lineTo(x + w + 6, by + 116); c.lineTo(x + w - 6, by + 128); c.lineTo(x - 10, by + 128); c.closePath(); c.stroke();
    text(a.title, x + 2, by + 14, 1.9, C.hot, { max: w - 8 });
    text(a.main ? 'Hauptagent' : a.type, x + 2, by + 37, 1.6, col); text(a.model, x + w - 6, by + 37, 1.5, '#8fa2e6', { align: 'right' });
    text(Demo.doing(a), x + 2, by + 58, 1.6, a.cat === 'wartet' ? C.alarm : '#dce6ff', { max: w - 8 });
    text('Laufzeit', x + 2, by + 84, 1.5, '#7f90d8'); text(Demo.age(a), x + w - 6, by + 84, 1.6, '#dce6ff', { align: 'right' });
    text('Tokens', x + 2, by + 104, 1.5, '#7f90d8'); text(Demo.tokens(a), x + w - 6, by + 104, 1.6, '#dce6ff', { align: 'right' });
  }

  runApp({
    height: 760, minWidth: 1180,
    crt: { curve: .07, scan: .14, mask: .12, bloom: 1.25, ab: .9, persist: .8, noise: .03, sharp: 1.2, bezel: [.06, .065, .08] },
    resize() { layout(); views.clear(); },
    drag(a, dx, dy) { cam.drag += dx * .006; cam.tilt = Math.max(.2, Math.min(1.1, cam.tilt + dy * .004)); },
    draw,
  });
})();
