// Bildschleife, Größe, Maus, Auswahl und die Verbindung zum Hauptprozess.
function runApp(variant) {
  const { txt } = Sprache;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const out = document.getElementById('bild'), src = document.createElement('canvas');
  let crt;
  try { crt = new CRT(out, Object.assign({}, variant.crt, calm ? { noise: 0 } : {})); }
  catch (e) { const p = document.createElement('p'); p.id = 'fehler'; p.textContent = txt('Die Grafik lässt sich nicht starten: {grund}', { grund: e.message }); document.body.append(p); throw e; }
  // Nach einem Treiber-Reset ist das WebGL-Bild verloren, erst ein Neuladen bringt es zurück.
  out.addEventListener('webglcontextlost', () => werk.tat('neuladen'));
  const app = window.__app = { ctx: src.getContext('2d'), W: 0, H: 0, t: 0, dt: 0, hits: [], hover: null, selected: null, mouse: { x: -99, y: -99 }, crt, calm };
  let start = null, last = 0, smallerSince = 0;

  const wantedHeight = () => { const max = Math.max(360, Math.floor(innerHeight * (devicePixelRatio || 1) / 2)); return Math.min(max, Math.max(360, variant.need())); };
  const resize = height => {
    const dpr = devicePixelRatio || 1, w = Math.max(innerWidth, 1), h = Math.max(innerHeight, 1);
    out.width = Math.round(w * dpr); out.height = Math.round(h * dpr);
    app.H = height; app.W = Math.round(height * w / h);
    if (app.W < variant.minWidth) { app.W = variant.minWidth; app.H = Math.round(variant.minWidth * h / w); }
    app.rows = height;
    src.width = app.W; src.height = app.H;
    app.ctx.imageSmoothingEnabled = false;
    crt.resize(app.W, app.H);
    variant.resize(app);
  };
  // Größer wird das Raster sofort, kleiner erst nach einer Minute, damit das Bild nicht bei jeder kurzen Pause springt.
  const adapt = t => {
    const want = wantedHeight();
    if (want >= app.rows) smallerSince = 0; else if (!smallerSince) smallerSince = t;
    if (want > app.rows || (smallerSince && t - smallerSince > 60)) { smallerSince = 0; resize(want); }
  };

  app.focus = () => {
    const chosen = app.selected && Daten.find(app.selected);
    if (chosen) return chosen;
    app.selected = null;
    const all = Daten.state.projects.flatMap(p => p.active ? [p.main, ...p.subs] : []);
    if (!all.length) return null;
    const waiting = all.filter(a => a.cat === 'wartet'), list = waiting.length ? waiting : all;
    return Daten.find(list[Math.floor(app.t / 5) % list.length].id);
  };
  app.hit = (x, y, w, h, agent, tat = '') => app.hits.push({ x, y, w, h, id: agent.id, tat });
  const under = () => { for (let i = app.hits.length - 1; i >= 0; i--) { const r = app.hits[i], m = app.mouse; if (m.x >= r.x && m.x < r.x + r.w && m.y >= r.y && m.y < r.y + r.h) return r; } return null; };
  const track = e => { const [x, y] = crt.toSource(e.clientX / innerWidth, e.clientY / innerHeight); app.mouse = { x, y }; };

  let sleep;
  addEventListener('pointermove', () => { document.body.classList.add('wach'); clearTimeout(sleep); sleep = setTimeout(() => document.body.classList.remove('wach'), 2200); });
  document.documentElement.addEventListener('pointerleave', () => document.body.classList.remove('wach'));
  out.addEventListener('pointermove', track);
  out.addEventListener('pointerleave', () => { app.mouse = { x: -99, y: -99 }; });
  out.addEventListener('click', e => { track(e);
    const r = under();
    if (r && r.tat === 'chat') { const { project } = Daten.find(r.id) || {}; if (project) { Daten.gesehen(project); werk.oeffne(project.id); } return; }
    app.selected = r && r.id; variant.click(app);
  });
  out.addEventListener('dblclick', () => { if (!under()) werk.tat('vollbild'); });
  out.addEventListener('wheel', e => { e.preventDefault(); variant.wheel(app, e.deltaY); }, { passive: false });
  addEventListener('contextmenu', e => { e.preventDefault(); werk.tat('menue'); });
  for (const b of document.querySelectorAll('#knoepfe button')) b.title = b.ariaLabel = txt(b.title);
  document.getElementById('knoepfe').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { werk.tat(b.dataset.tat); b.blur(); } });
  addEventListener('keydown', e => {
    if (e.key === 'Escape') { if (app.selected) app.selected = null; else werk.tat('fenster'); }
    else if (e.key === 'F11') werk.tat('vollbild');
    else if (e.key.toLowerCase() === 'c' && !e.ctrlKey) werk.tat('roehre');
  });
  addEventListener('resize', () => resize(wantedHeight()));
  werk.aufRoehre(k => { crt.k = k; });
  werk.aufStand(Daten.merge);

  const frame = ms => {
    requestAnimationFrame(frame);
    if (start === null) start = ms;
    const t = (ms - start) / 1000;
    // 30 Bilder pro Sekunde reichen für Pixelgrafik und halbieren die Last, wenn die App den ganzen Tag läuft.
    if (t - last < 1 / 31 && last) return;
    app.dt = Math.min(t - last, .1); last = t; app.t = t;
    const began = performance.now();
    Daten.tick();
    adapt(t);
    crt.on = calm ? 1 : Math.min(1, t / 1.1);
    app.hits = [];
    app.ctx.setTransform(1, 0, 0, 1, 0, 0);
    app.ctx.globalAlpha = 1; app.ctx.globalCompositeOperation = 'source-over';
    variant.draw(app);
    const r = under(); app.hover = r && r.id; app.hoverTat = r && r.tat;
    out.style.cursor = app.hover ? 'pointer' : 'default';
    crt.render(src, t, devicePixelRatio || 1);
    app.cost = (app.cost || 0) * .9 + (performance.now() - began) * .1;
  };
  resize(wantedHeight());
  requestAnimationFrame(frame);
  werk.bereit();
}
