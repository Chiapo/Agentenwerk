// Rahmen für alle Varianten: Bildschleife, Größe, Maus, Auswahl, Einschalt-Effekt.
function runApp(variant) {
  const params = new URLSearchParams(location.search);
  const preview = params.has('preview');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const out = document.createElement('canvas');
  out.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;display:block';
  document.body.style.cssText = 'margin:0;background:#000;overflow:hidden';
  document.body.append(out);
  const src = document.createElement('canvas');
  const crt = new CRT(out, Object.assign({}, variant.crt, calm ? { noise: 0 } : {}));
  const app = window.__app = { ctx: src.getContext('2d'), W: 0, H: 0, t: 0, dt: 0, hits: [], hover: null, selected: null, mouse: { x: -99, y: -99 }, crt, calm, preview };

  const resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2), w = Math.max(innerWidth, 1), h = Math.max(innerHeight, 1);
    out.width = Math.round(w * dpr); out.height = Math.round(h * dpr);
    app.H = variant.height; app.W = Math.round(variant.height * w / h);
    if (app.W < variant.minWidth) { app.W = variant.minWidth; app.H = Math.round(variant.minWidth * h / w); }
    src.width = app.W; src.height = app.H;
    app.ctx.imageSmoothingEnabled = false;
    crt.resize(app.W, app.H);
    variant.resize(app);
  };

  // Ohne eigene Auswahl zeigt die Detailanzeige reihum alle Agents, Wartende zuerst.
  app.focus = () => {
    const chosen = app.selected && Demo.find(app.selected);
    if (chosen) return chosen;
    app.selected = null;
    const all = Demo.state.projects.flatMap(p => p.active ? [p.main, ...p.subs] : []);
    if (!all.length) return null;
    const waiting = all.filter(a => a.cat === 'wartet');
    const list = waiting.length ? waiting : all;
    return Demo.find(list[Math.floor(app.t / 5) % list.length].id);
  };
  app.hit = (x, y, w, h, agent) => app.hits.push({ x, y, w, h, id: agent.id });
  const under = () => { for (let i = app.hits.length - 1; i >= 0; i--) { const r = app.hits[i], m = app.mouse; if (m.x >= r.x && m.x < r.x + r.w && m.y >= r.y && m.y < r.y + r.h) return r.id; } return null; };

  out.addEventListener('pointermove', e => {
    const [x, y] = crt.toSource(e.clientX / innerWidth, e.clientY / innerHeight);
    if (e.buttons && variant.drag) variant.drag(app, x - app.mouse.x, y - app.mouse.y);
    app.mouse = { x, y };
  });
  out.addEventListener('pointerleave', () => { app.mouse = { x: -99, y: -99 }; });
  out.addEventListener('click', e => {
    const [x, y] = crt.toSource(e.clientX / innerWidth, e.clientY / innerHeight);
    app.mouse = { x, y };
    app.selected = under();
    if (variant.click) variant.click(app);
  });
  addEventListener('keydown', e => {
    if (e.key === 'c' || e.key === 'C') crt.k = crt.k === 1 ? .5 : crt.k ? 0 : 1;
    if (e.key === 'Escape') { const had = app.selected; app.selected = null; if (had && variant.click) return; if (parent !== window) parent.postMessage('zurueck', '*'); }
  });
  out.addEventListener('wheel', e => { if (variant.wheel) { e.preventDefault(); variant.wheel(app, e.deltaY); } }, { passive: false });
  addEventListener('message', e => { if (e.source === parent && e.data && typeof e.data.roehre === 'number') crt.k = Math.max(0, Math.min(1, e.data.roehre)); });
  addEventListener('resize', resize);

  let start = null, last = 0, nextGlitch = 14;
  const frame = ms => {
    requestAnimationFrame(frame);
    if (start === null) start = ms;
    const t = (ms - start) / 1000;
    if (preview && t - last < 1 / 31) return;
    app.dt = Math.min(t - last, .1); last = t; app.t = t;
    Demo.tick(t);
    crt.on = calm ? 1 : Math.min(1, t / 1.1);
    if (t > nextGlitch) nextGlitch = t + 12 + Math.random() * 20;
    crt.glitch = !calm && nextGlitch - t < .22 ? 1 : 0;
    app.hits = [];
    const began = performance.now();
    app.ctx.setTransform(1, 0, 0, 1, 0, 0);
    app.ctx.globalAlpha = 1; app.ctx.globalCompositeOperation = 'source-over';
    variant.draw(app);
    app.hover = under();
    out.style.cursor = app.hover ? 'pointer' : 'default';
    crt.render(src, t, devicePixelRatio || 1);
    app.cost = (app.cost || 0) * .9 + (performance.now() - began) * .1;
  };
  resize();
  requestAnimationFrame(frame);
}
