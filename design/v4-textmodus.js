(() => {
  // Echter Textmodus: Es gibt nur Zeichenzellen mit Vorder- und Hintergrundfarbe aus der 16-Farben-VGA-Palette.
  const PAL = ['#000000', '#0000AA', '#00AA00', '#00AAAA', '#AA0000', '#AA00AA', '#AA5500', '#AAAAAA', '#555555', '#5555FF', '#55FF55', '#55FFFF', '#FF5555', '#FF55FF', '#FFFF55', '#FFFFFF'];
  const TYPE = { 'Hauptagent': 14, 'Explore': 11, 'executor': 14, 'web-fetch': 10, 'general-purpose': 13, 'Plan': 15 };
  const colorOf = t => TYPE[t] ?? 11;
  const CW = 8, CH = 10, RW = 43, RH = 16;
  const ARMS = { '─': [0, 1, 0, 1], '│': [1, 0, 1, 0], '┌': [0, 1, 1, 0], '┐': [0, 0, 1, 1], '└': [1, 1, 0, 0], '┘': [1, 0, 0, 1], '═': [0, 2, 0, 2], '║': [2, 0, 2, 0], '╔': [0, 2, 2, 0], '╗': [0, 0, 2, 2], '╚': [2, 2, 0, 0], '╝': [2, 0, 0, 2], '╡': [1, 0, 1, 2], '╞': [1, 2, 1, 0], '╠': [2, 2, 2, 0], '╣': [2, 0, 2, 2], '╦': [0, 2, 2, 2], '╩': [2, 2, 0, 2], '┬': [0, 1, 1, 1], '┴': [1, 1, 0, 1] };
  const BITS = {
    '☻': '7EFFDBFFC3E7FF7E', '☺': '7E81A581BD99817E', '■': '00007E7E7E7E0000', '►': '80E0F8FEF8E08000', '◄': '020E3EFE3E0E0200', '▲': '00183C3C7E7EFF00', '▼': '00FF7E7E3C3C1800', '●': '003C7E7E7E7E3C00', '○': '003C424242423C00', '♦': '10387CFE7C381000', '☼': '995A3CE7E73C5A99', '≡': '007E007E007E0000', '·': '0000001818000000', '«': '003366CC66330000', '»': '00CC663366CC0000',
    'm': '00006CFED6D6C600', 'w': '0000C6D6D6FE6C00', 'M': 'C6EEFED6C6C6C600', 'W': 'C6C6C6D6FEEEC600',
  };

  let cols, rows, ox, oy, ch, fg, bg, shown, fires = {}, seen = new Map(), packs = [];
  const atlas = new Map();

  function glyph(char, color) {
    const key = char + color; let c = atlas.get(key); if (c) return c;
    let g; [c, g] = Px.canvas(CW, CH); g.fillStyle = PAL[color];
    if (ARMS[char]) {
      const [u, r, d, l] = ARMS[char];
      const band = (n, w, grow) => { const a = 4 - w / 2, b = 5 - w / 2; return { u: [a, 0, w, 5 + grow], d: [a, 5 - grow, w, 5 + grow], l: [0, b, 4 + grow, w], r: [4 - grow, b, 4 + grow, w] }[n]; };
      const arms = [['u', u], ['r', r], ['d', d], ['l', l]].filter(a => a[1]);
      for (const [n, k] of arms) g.fillRect(...band(n, k === 2 ? 4 : 2, k === 2 ? 2 : 1));
      for (const [n, k] of arms) if (k === 2) g.clearRect(...band(n, 2, 1));
    } else if ('█▓▒░'.includes(char)) {
      const k = '█▓▒░'.indexOf(char);
      for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) if (k === 0 || (k === 1 && !(x % 2 === 1 && y % 2 === 1)) || (k === 2 && (x + y) % 2 === 0) || (k === 3 && x % 2 === 0 && y % 2 === 0 && (x / 2 + y / 2) % 2 === 0)) g.fillRect(x, y, 1, 1);
    } else if (char === '▀') g.fillRect(0, 0, CW, 5); else if (char === '▄') g.fillRect(0, 5, CW, 5); else if (char === '▌') g.fillRect(0, 0, 4, CH); else if (char === '▐') g.fillRect(4, 0, 4, CH);
    else if (BITS[char]) BITS[char].match(/../g).forEach((h, y) => { const v = parseInt(h, 16); for (let x = 0; x < 8; x++) if (v >> (7 - x) & 1) g.fillRect(x, y + 1, 1, 1); });
    else (PixelFont.glyphs[char] || PixelFont.glyphs['?']).forEach((v, x) => { for (let y = 0; y < 8; y++) if (v >> y & 1) g.fillRect(x + 1, y + 1, 2, 1); });
    atlas.set(key, c); return c;
  }

  const put = (x, y, s, f, b) => { x |= 0; y |= 0; for (const k of String(s)) { if (x >= 0 && x < cols && y >= 0 && y < rows) { const i = y * cols + x; ch[i] = k; if (f !== undefined) fg[i] = f; if (b !== undefined) bg[i] = b; } x++; } };
  const fill = (x, y, w, h, k, f, b) => { for (let j = 0; j < h; j++) put(x, y + j, k.repeat(w), f, b); };
  const cut = (s, n) => s.length > n ? s.slice(0, n - 2).replace(/\.$/, '') + '..' : s;
  const shade = (x, y, w, h) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const X = x + i, Y = y + j; if (X < cols && Y < rows) { const k = Y * cols + X; fg[k] = 8; bg[k] = 0; } } };
  function win(x, y, w, h, f, b, title, tf, style = '╔═╗║╚╝') {
    fill(x, y, w, h, ' ', f, b);
    put(x, y, style[0] + style[1].repeat(w - 2) + style[2], f, b); put(x, y + h - 1, style[4] + style[1].repeat(w - 2) + style[5], f, b);
    for (let j = 1; j < h - 1; j++) { put(x, y + j, style[3], f, b); put(x + w - 1, y + j, style[3], f, b); }
    shade(x + w, y + 1, 1, h); shade(x + 1, y + h, w, 1);
    if (title) { const s = ' ' + title + ' ', tx = x + Math.floor((w - s.length) / 2); put(tx - 1, y, '╡', f, b); put(tx, y, s, tf, b); put(tx + s.length, y, '╞', f, b); }
  }

  const FW = 9, FH = 8;
  function burn(id, heat, dt) {
    const f = fires[id] = fires[id] || { v: new Float32Array(FW * (FH + 1)), acc: 0 };
    for (f.acc += dt; f.acc > .06; f.acc -= .06) {
      for (let x = 0; x < FW; x++) f.v[FH * FW + x] = heat * (.75 + Math.random() * .35);
      for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) { const sx = Math.max(0, Math.min(FW - 1, x + Math.floor(Math.random() * 3) - 1)); f.v[y * FW + x] = Math.max(0, f.v[(y + 1) * FW + sx] - Math.random() * .17); }
    }
    return f.v;
  }
  const FLAME = [[' ', 0, 0], ['░', 4, 0], ['▒', 4, 0], ['▓', 4, 0], ['▒', 12, 4], ['▓', 12, 4], ['▒', 14, 12], ['▓', 14, 12], ['█', 14, 12], ['▓', 15, 14]];

  const STAGE = {
    lesen: t => { const p = Math.floor(t * 6) % 11; return [...'≡≡≡≡≡≡≡≡≡≡≡'].map((c, i) => i === p ? ['►', 15] : [c, i < p ? 11 : 8]); },
    schreiben: t => { const p = Math.floor(t * 5) % 12; return [...'           '].map((_, i) => i < p ? ['█', 6] : i === p ? ['☼', Math.floor(t * 12) % 2 ? 15 : 14] : ['░', 8]); },
    befehl: t => { const s = '|/-\\'; return [0, 1, 2].flatMap(k => [['(', 7], [s[Math.floor(t * 9 + k) % 4], 14], [')', 7], [' ', 7]]).slice(0, 11); },
    netz: t => { const p = Math.floor(t * 7) % 6; return Array.from({ length: 11 }, (_, i) => { const d = Math.abs(i - 5); return d === 0 ? ['●', 15] : d === p ? [i < 5 ? '(' : ')', 10] : d === (p + 3) % 6 ? [i < 5 ? '(' : ')', 2] : [' ', 0]; }); },
    denken: t => Array.from({ length: 11 }, (_, i) => { const v = Math.sin(t * 4 - i * .8); return v > .6 ? ['●', 15] : v > 0 ? ['○', 7] : ['·', 8]; }),
    wartet: t => [...'  WARTET   '].map(c => [c, Math.floor(t * 3) % 2 ? 15 : 12]),
  };

  function room(app, p, x, y) {
    const { t, dt } = app, on = p.active, wait = on && p.main.cat === 'wartet', B = on ? 1 : 0, sel = id => app.focusId === id || app.hover === id;
    const frame = wait ? (Math.floor(t * 3) % 2 ? 12 : 15) : on ? 15 : 8;
    win(x, y, RW, RH, frame, wait ? 4 : B, p.name, wait ? 15 : on ? 14 : 7);
    const b = wait ? 4 : B, hitCells = (cx, cy, w, h, a) => app.hit(ox + cx * CW, oy + cy * CH, w * CW, h * CH, a);

    // Hochofen = Hauptagent
    const steel = on ? 7 : 8, fx = x + 2;
    put(fx + 4, y + 1, '▐█▌', steel, b); put(fx, y + 2, '▄'.repeat(11), steel, b);
    const v = burn(p.id, on ? 1 : 0, dt);
    for (let j = 0; j < FH; j++) {
      put(fx, y + 3 + j, '█', steel, b); put(fx + 10, y + 3 + j, '█', steel, b);
      for (let i = 0; i < FW; i++) { const f = FLAME[Math.min(9, Math.floor(v[j * FW + i] * 10))]; put(fx + 1 + i, y + 3 + j, f[0], f[1], f[2]); }
    }
    put(fx, y + 11, '█▀█▀█▀█▀█▀█', steel, b);
    if (!on) { put(fx + 2, y + 6, ' kalt  ', 8, 0); }
    put(fx, y + 12, ' '.repeat(11), 7, b);
    const wx = on ? Math.round((Math.sin(t * .8 + p.id) * .5 + .5) * 8) : 4;
    put(fx + 1 + wx, y + 12, on ? '☻' : '☺', wait ? 15 : on ? 14 : 8, b);
    hitCells(fx, y + 1, 11, 12, p.main); hitCells(x + 1, y + 14, RW - 2, 1, p.main);

    // Förderband
    const by = y + 13, run = Math.floor(t * 5);
    for (let i = 0; i < RW - 4; i++) put(x + 2 + i, by, on && (i + run) % 4 === 0 ? '◄' : '═', on && (i + run) % 4 === 0 ? 3 : 8, b);
    const bx = x + 28; for (let j = 1; j < 13; j++) put(bx, y + j, on && (j - run % 3 + 3) % 3 === 0 ? '▼' : '║', on && (j - run % 3 + 3) % 3 === 0 ? 3 : 8, b);

    const slots = p.slots = p.slots || Array(6).fill(null);
    slots.forEach((id, i) => { if (id && !p.subs.some(a => a.id === id)) slots[i] = null; });
    for (const a of p.subs) if (!slots.includes(a.id)) { const f = slots.indexOf(null); if (f >= 0) slots[f] = a.id; }
    for (let i = 0; i < 6; i++) {
      const sx = x + 15 + (i % 2) * 14, sy = y + 1 + Math.floor(i / 2) * 4, a = on && p.subs.find(q => q.id === slots[i]);
      if (!a) { put(sx, sy, '┌           ┐', 8, b); put(sx, sy + 3, '└           ┘', 8, b); continue; }
      let s = seen.get(a.id); if (!s) seen.set(a.id, s = { at: t < 1 ? -9 : t, step: a.step });
      if (s.step !== a.step) { s.step = a.step; packs.push({ p, x: bx - x, y: Math.floor(i / 2) * 4 + 2, col: colorOf(a.type), acc: 0 }); }
      const age = t - s.at, col = colorOf(a.type), hot = sel(a.id);
      if (age < .7) { const k = '░▒▓█'[Math.min(3, Math.floor(age / .7 * 4))]; fill(sx, sy, 13, 4, k, col, 0); continue; }
      const f = hot ? 15 : col;
      put(sx, sy, hot ? '╔═══════════╗' : '┌───────────┐', f, 0); put(sx, sy + 3, hot ? '╚═══════════╝' : '└───────────┘', f, 0);
      for (const j of [1, 2]) { put(sx, sy + j, hot ? '║' : '│', f, 0); put(sx + 12, sy + j, hot ? '║' : '│', f, 0); }
      put(sx + 1, sy, '☻' + cut(Demo.short(a.type), 9), hot ? 15 : col, 0);
      STAGE[a.cat](t + a.id).forEach(([k, q], n) => put(sx + 1 + n, sy + 1, k, q, 0));
      put(sx + 1, sy + 2, cut(a.target, 11).padEnd(11), 7, 0);
      hitCells(sx, sy, 13, 4, a);
    }
    // Fertige Pakete wandern zum Ofen
    for (const k of packs) if (k.p === p) {
      for (k.acc += dt; k.acc > .11; k.acc -= .11) { if (k.y < 13) k.y++; else k.x--; }
      if (k.x < 3) { k.dead = true; for (let i = 0; i < FW; i++) fires[p.id].v[(FH - 2) * FW + i] = 1; } else put(x + k.x, y + k.y, '■', k.col, b);
    }
    const line = !on ? Demo.idle(p) : (sel(p.main.id) ? '► ' : '') + Demo.doing(p.main);
    put(x + 2, y + 14, cut(line, RW - 4).padEnd(RW - 4), !on ? 8 : wait ? 15 : sel(p.main.id) ? 15 : 11, b);
  }

  function draw(app) {
    const { ctx: c, t } = app, n = Demo.counts();
    for (let i = 0; i < ch.length; i++) { ch[i] = '░'; fg[i] = 3; bg[i] = 0; }
    const fo = app.focus(); app.focusId = fo && fo.agent.id;
    const left = Math.floor((cols - RW * 2 - 1) / 2);
    fill(0, 0, cols, 2, ' ', 0, 7);
    put(left + 1, 1, '☼ Agentenwerk', 4, 7); put(left + 19, 1, n.projects + ' Projekte aktiv   ' + n.subs + ' Subagents', 0, 7);
    const msg = n.waiting ? ' ' + n.waiting + (n.waiting > 1 ? ' warten' : ' wartet') + ' auf dich ' : ' Niemand wartet ';
    put(left + RW * 2 - msg.length, 1, msg, n.waiting ? 15 : 8, n.waiting ? 4 : 7);
    Demo.state.projects.forEach((p, i) => room(app, p, left + (i % 2) * (RW + 1), 2 + Math.floor(i / 2) * RH));
    packs = packs.filter(k => !k.dead && k.p.active);

    const dy = 2 + Math.ceil(Demo.state.projects.length / 2) * RH, dh = rows - dy;
    fill(0, dy, cols, dh, ' ', 7, 0);
    if (fo) {
      const a = fo.agent, x = left + 1, w = RW * 2 - 1, wait = a.cat === 'wartet';
      put(x, dy, '─'.repeat(w), 8, 0);
      put(x + 2, dy, ' ' + a.title + ' ', wait ? 15 : 0, wait ? 4 : colorOf(a.type));
      put(x, dy + 1, '☻', colorOf(a.type), 0); put(x + 2, dy + 1, a.main ? 'Hauptagent' : 'Subagent ' + a.type, 15, 0);
      put(x + 30, dy + 1, cut(Demo.doing(a), 32), wait ? 12 : 11, 0); put(x + w - a.model.length, dy + 1, a.model, 7, 0);
      put(x + 2, dy + 2, 'Projekt ' + fo.project.name, 7, 0); put(x + 30, dy + 2, 'Laufzeit ' + Demo.age(a), 7, 0); const tk = Demo.tokens(a) + ' Tokens'; put(x + w - tk.length, dy + 2, tk, 7, 0);
    }

    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const i = y * cols + x, key = ch[i] + fg[i] + '/' + bg[i];
      if (shown[i] === key) continue;
      shown[i] = key;
      c.fillStyle = PAL[bg[i]]; c.fillRect(ox + x * CW, oy + y * CH, CW, CH);
      if (ch[i] !== ' ') c.drawImage(glyph(ch[i], fg[i]), ox + x * CW, oy + y * CH);
    }
  }

  runApp({
    height: 380, minWidth: 712,
    crt: { curve: .055, scan: .5, mask: .24, bloom: .5, ab: .6, noise: .035, sharp: 2.2, bezel: [.15, .14, .12] },
    resize(app) {
      cols = Math.ceil(app.W / CW); rows = Math.ceil(app.H / CH); ox = Math.floor((app.W - cols * CW) / 2); oy = Math.floor((app.H - rows * CH) / 2);
      const n = cols * rows; ch = Array(n).fill(' '); fg = new Uint8Array(n); bg = new Uint8Array(n); shown = Array(n).fill('');
      app.ctx.fillStyle = '#000'; app.ctx.fillRect(0, 0, app.W, app.H);
    },
    draw,
  });
})();
