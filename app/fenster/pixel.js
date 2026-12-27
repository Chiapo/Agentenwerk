// Zeichenhelfer ohne Kantenglättung, Lichtkarte und Roboter-Figuren für die Pixel-Varianten.
const Px = (() => {
  const rect = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const disc = (c, cx, cy, r, col) => {
    c.fillStyle = col;
    for (let y = -r; y <= r; y++) { const w = Math.floor(Math.sqrt(r * r - y * y + r * .7)); c.fillRect(Math.round(cx) - w, Math.round(cy) + y, w * 2 + 1, 1); }
  };
  const line = (c, x0, y0, x1, y1, col) => {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    c.fillStyle = col;
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let e = dx + dy;
    for (;;) { c.fillRect(x0, y0, 1, 1); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
  };
  const poly = (c, pts, col) => {
    c.fillStyle = col;
    let lo = Infinity, hi = -Infinity;
    for (const p of pts) { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]); }
    for (let y = Math.floor(lo); y < Math.ceil(hi); y++) {
      const xs = [], yc = y + .5;
      for (let i = 0; i < pts.length; i++) {
        const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length];
        if ((y0 <= yc) !== (y1 <= yc)) xs.push(x0 + (yc - y0) / (y1 - y0) * (x1 - x0));
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) { const a = Math.round(xs[i]), b = Math.round(xs[i + 1]); if (b > a) c.fillRect(a, y, b - a, 1); }
    }
  };
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; return [c, g]; };

  const glows = {};
  const glow = col => {
    if (glows[col]) return glows[col];
    const [c, g] = canvas(64, 64), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, col); gr.addColorStop(.45, col + '66'); gr.addColorStop(1, col + '00');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return glows[col] = c;
  };
  class Light {
    constructor(w, h) { [this.c, this.g] = canvas(w, h); this.g.imageSmoothingEnabled = true; }
    begin(ambient) { this.g.globalCompositeOperation = 'source-over'; this.g.globalAlpha = 1; this.g.fillStyle = ambient; this.g.fillRect(0, 0, this.c.width, this.c.height); this.g.globalCompositeOperation = 'lighter'; }
    add(x, y, rx, ry, col, a = 1) { this.g.globalAlpha = Math.max(0, Math.min(1, a)); this.g.drawImage(glow(col), x - rx, y - ry, rx * 2, ry * 2); }
    apply(ctx) { ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(this.c, 0, 0); ctx.globalCompositeOperation = 'source-over'; }
  }

  const TYPE = {
    'Hauptagent': { c: ['#ffc48a', '#e2773a', '#8a3a1c'], shape: 5 },
    'Explore': { c: ['#9ff0d8', '#3fae9a', '#1d5c5b'], shape: 0 },
    'executor': { c: ['#ffe08a', '#e3a531', '#875213'], shape: 1 },
    'web-fetch': { c: ['#b4d2ff', '#5d8be0', '#2b4482'], shape: 2 },
    'general-purpose': { c: ['#ffb9c6', '#db637f', '#782a46'], shape: 3 },
    'Plan': { c: ['#dcc2ff', '#9a6cd8', '#4a2e7c'], shape: 4 },
  };
  const FALLBACK = ['Explore', 'executor', 'web-fetch', 'general-purpose', 'Plan'];
  const type = name => TYPE[name] || TYPE[FALLBACK[[...name].reduce((s, ch) => s + ch.charCodeAt(0), 0) % 5]];

  // x,y = Fußpunkt Mitte. Jeder Agent-Typ hat eine eigene Silhouette, nicht nur eine eigene Farbe.
  const robot = (c, x, y, name, { t = 0, walk = false, dir = 1, work = false, alarm = false, off = false } = {}) => {
    const { c: [hi, mid, lo], shape } = type(name), K = '#15101c', M = '#8d93a3', D = '#4b4f60';
    x = Math.round(x); y = Math.round(y);
    const step = walk ? Math.floor(t * 9) % 2 : 0, bob = walk ? step : work ? Math.floor(t * 5) % 2 : 0;
    const eye = off ? '#3a3444' : alarm ? '#ff5148' : '#fff6d0';
    const r = (dx, dy, w, h, col) => rect(c, dir > 0 ? x + dx : x - dx - w + 1, y + dy, w, h, col);
    if (shape === 0) {
      r(-5, -4, 11, 4, K); r(-4, -3, 9, 2, D); r(-4 + (Math.floor(t * (walk ? 14 : 0)) % 3) * 3, -3, 1, 2, M);
      r(-4, -10 - bob, 9, 7, K); r(-3, -9 - bob, 7, 5, mid); r(-3, -9 - bob, 7, 1, hi); r(-3, -5 - bob, 7, 1, lo);
      r(-3, -14 - bob, 8, 5, K); r(-2, -13 - bob, 6, 3, mid); r(0, -13 - bob, 4, 3, K); r(1, -13 - bob, 2, 2, eye);
      if (work) r(5, -8 - bob, 3, 1, M);
    } else if (shape === 1) {
      r(-4, -3, 3, 3, K); r(2, -3 + step * -1, 3, 3, K);
      r(-6, -11 - bob, 13, 8, K); r(-5, -10 - bob, 11, 6, mid); r(-5, -10 - bob, 11, 1, hi); r(-5, -5 - bob, 11, 1, lo); r(-2, -8 - bob, 5, 2, lo);
      r(-3, -15 - bob, 7, 5, K); r(-2, -14 - bob, 5, 3, hi); r(-1, -13 - bob, 4, 1, eye);
      r(6, -10 - bob, 3, 2, M); if (work) { r(8, -11 - bob, 3, 2, M); r(10, -10, 1, 1, '#ffffff'); }
    } else if (shape === 2) {
      const f = Math.sin(t * 5) > 0 ? 1 : 0;
      r(-1, -3, 3, 2, '#ffb14a'); r(0, -2, 1, 2 + (Math.floor(t * 12) % 2), '#fff0b0');
      r(-4, -11 - f, 9, 8, K); r(-3, -10 - f, 7, 6, mid); r(-3, -10 - f, 7, 1, hi); r(-3, -5 - f, 7, 1, lo); r(-1, -8 - f, 5, 2, K); r(0, -8 - f, 3, 1, eye);
      r(0, -14 - f, 1, 3, M); r(-3, -16 - f, 7, 1, hi); r(-2, -15 - f, 5, 1, M);
    } else if (shape === 3) {
      r(-3, -4, 2, 4 - step, K); r(2, -4, 2, 3 + step, K);
      r(-4, -10 - bob, 9, 7, K); r(-3, -9 - bob, 7, 5, mid); r(-3, -9 - bob, 7, 1, hi); r(-1, -7 - bob, 3, 2, lo);
      r(-4, -16 - bob, 9, 6, K); r(-3, -15 - bob, 7, 4, mid); r(-3, -15 - bob, 7, 1, hi); r(-1, -13 - bob, 2, 1, eye); r(2, -13 - bob, 2, 1, eye);
      if (work) r(5, -8 - bob, 3, 1, M);
    } else if (shape === 4) {
      r(-2, -3, 2, 3 - step, K); r(1, -3, 2, 2 + step, K);
      r(-3, -12 - bob, 7, 10, K); r(-2, -11 - bob, 5, 8, mid); r(-2, -11 - bob, 5, 1, hi); r(-2, -6 - bob, 5, 1, lo);
      r(-4, -18 - bob, 9, 7, K); r(-3, -17 - bob, 7, 5, hi); r(0, -16 - bob, 3, 3, K); r(1, -15 - bob, 1, 1, eye); r(-3, -13 - bob, 7, 1, mid);
    } else {
      r(-5, -4, 4, 4, K); r(2, -4, 4, 4, K); r(-4, -3, 2, 2, lo); r(3, -3, 2, 2, lo);
      r(-7, -14, 15, 11, K); r(-6, -13, 13, 9, mid); r(-6, -13, 13, 1, hi); r(-6, -5, 13, 1, lo); r(-3, -10, 7, 4, lo); r(-2, -9, 2, 2, off ? D : Math.floor(t * 3) % 2 ? '#ffe08a' : hi); r(1, -9, 2, 2, off ? D : '#9ff0d8');
      r(-5, -21 + bob, 11, 7, K); r(-4, -20 + bob, 9, 5, hi); r(-3, -18 + bob, 7, 2, K); r(-2, -18 + bob, 2, 1, eye); r(2, -18 + bob, 2, 1, eye);
      r(-6, -22 + bob, 13, 2, lo); r(-3, -24 + bob, 7, 2, mid);
      r(-9, -12, 2, 6, M); r(8, -12, 2, work ? 4 : 6, M); if (work) r(9, -9 + bob, 3, 2, M);
    }
  };
  const [spr, sg] = canvas(48, 40), [sil, lg] = canvas(48, 40);
  // Robotergestalt mit heller Kontur, damit Subagents vor jeder Maschine lesbar bleiben.
  const outlined = (c, x, y, name, opts, col) => {
    x = Math.round(x); y = Math.round(y);
    sg.clearRect(0, 0, 48, 40); robot(sg, 24, 34, name, opts);
    lg.globalCompositeOperation = 'source-over'; lg.clearRect(0, 0, 48, 40); lg.drawImage(spr, 0, 0);
    lg.globalCompositeOperation = 'source-in'; lg.fillStyle = col; lg.fillRect(0, 0, 48, 40);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, -1]]) c.drawImage(sil, x - 24 + dx, y - 34 + dy);
    c.drawImage(spr, x - 24, y - 34);
  };
  return { rect, disc, line, poly, canvas, Light, glow, robot, outlined, type };
})();
