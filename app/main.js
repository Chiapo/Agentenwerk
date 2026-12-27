const { app, BrowserWindow, Menu, dialog, ipcMain, screen, shell } = require('electron');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { Quelle } = require('./quelle.js');

const demo = process.argv.find(a => a.startsWith('--demo'));
const wurzel = process.env.AGENTENWERK_QUELLE || process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');
const quelle = demo ? new (require('./demo-quelle.js').DemoQuelle)(demo.split('=')[1] || 'normal') : new Quelle(wurzel);
const STUFEN = [['Stark', 1], ['Leicht', .5], ['Aus', 0]];

let fenster = null, einst = { roehre: 1, vorne: false, lage: null }, letzter = null;
const einstDatei = () => path.join(app.getPath('userData'), 'einstellungen.json');

function ladeEinstellungen() {
  let roh;
  try { roh = fs.readFileSync(einstDatei(), 'utf8'); } catch (e) { if (e.code === 'ENOENT') return; throw e; }
  try { einst = { ...einst, ...JSON.parse(roh) }; }
  catch (e) { console.error('Einstellungen sind beschädigt, es gelten die Standardwerte:', e.message); fs.renameSync(einstDatei(), einstDatei() + '.defekt'); }
}
function sichere(neu) {
  Object.assign(einst, neu);
  fs.mkdirSync(path.dirname(einstDatei()), { recursive: true });
  fs.writeFileSync(einstDatei(), JSON.stringify(einst, null, 2));
}
// Eine gemerkte Lage gilt nur, wenn dort noch ein Bildschirm ist.
function startLage() {
  const l = einst.lage, flaeche = screen.getPrimaryDisplay().workArea;
  if (l && screen.getAllDisplays().some(({ workArea: a }) => l.x + l.width > a.x + 80 && l.x < a.x + a.width - 80 && l.y >= a.y - 20 && l.y < a.y + a.height - 80)) return l;
  const width = Math.min(1440, Math.round(flaeche.width * .75)), height = Math.min(Math.round(width * 9 / 16), flaeche.height);
  return { width, height, x: flaeche.x + Math.round((flaeche.width - width) / 2), y: flaeche.y + Math.round((flaeche.height - height) / 2) };
}

const setzeRoehre = k => { sichere({ roehre: k }); fenster.webContents.send('roehre', k); };
const setzeVorne = an => { sichere({ vorne: an }); fenster.setAlwaysOnTop(an); };
function menue() {
  const vorlage = [
    { label: 'Röhreneffekt', submenu: STUFEN.map(([label, k]) => ({ label, type: 'radio', checked: einst.roehre === k, click: () => setzeRoehre(k) })) },
    { label: 'Immer im Vordergrund', type: 'checkbox', checked: einst.vorne, click: m => setzeVorne(m.checked) },
    { label: 'Vollbild', accelerator: 'F11', registerAccelerator: false, type: 'checkbox', checked: fenster.isFullScreen(), click: () => tat.vollbild() },
  ];
  // Im Entwicklungsmodus würde sonst die nackte electron.exe in den Autostart eingetragen.
  if (app.isPackaged) vorlage.push({ label: 'Mit Windows starten', type: 'checkbox', checked: app.getLoginItemSettings().openAtLogin, click: m => app.setLoginItemSettings({ openAtLogin: m.checked }) });
  vorlage.push({ type: 'separator' }, { label: 'Beenden', click: () => app.quit() });
  Menu.buildFromTemplate(vorlage).popup({ window: fenster });
}
const tat = {
  menue, neuladen: () => fenster.reload(), klein: () => fenster.minimize(), zu: () => fenster.close(),
  gross: () => fenster.isFullScreen() ? fenster.setFullScreen(false) : fenster.isMaximized() ? fenster.unmaximize() : fenster.maximize(),
  vollbild: () => fenster.setFullScreen(!fenster.isFullScreen()),
  fenster: () => { if (fenster.isFullScreen()) fenster.setFullScreen(false); },
  roehre: () => { const i = STUFEN.findIndex(([, k]) => k === einst.roehre); setzeRoehre(STUFEN[(i + 1) % STUFEN.length][1]); },
};

// Die Adresse entsteht nur hier und nur aus einer geprüften Kennung, die Anzeige nennt bloß die Sitzung.
async function oeffneChat(id) {
  const p = letzter?.projekte.find(q => q.id === id);
  if (!p?.chat) return;
  const url = 'claude://code/continue?session=' + p.chat;
  if (demo) { console.log('Demo, würde öffnen:', url); return; }
  try { await shell.openExternal(url); }
  catch (e) { console.error(e); dialog.showMessageBox(fenster, { type: 'error', title: 'Agentenwerk', message: 'Der Chat lässt sich nicht öffnen.', detail: e.message }); }
}

async function runde() {
  let stand;
  try { stand = await quelle.stand(); }
  catch (e) { console.error(e); stand = { grund: 'Daten nicht lesbar: ' + (e.code || e.message), projekte: null }; }
  if (stand.projekte) letzter = stand;
  if (!fenster) return;
  fenster.webContents.send('stand', stand);
  setTimeout(runde, fenster.isMinimized() ? 3000 : 700);
}

function oeffne() {
  fenster = new BrowserWindow({
    ...startLage(), minWidth: 760, minHeight: 460, frame: false, show: false, backgroundColor: '#000000', title: 'Agentenwerk', icon: path.join(__dirname, 'icon.ico'), alwaysOnTop: einst.vorne,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  fenster.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  fenster.webContents.on('will-navigate', e => e.preventDefault());
  fenster.webContents.on('render-process-gone', (_, d) => { console.error('Anzeige abgestürzt:', d.reason); if (d.reason !== 'clean-exit') fenster.reload(); });
  fenster.once('ready-to-show', () => fenster.show());
  fenster.on('close', () => { if (!fenster.isFullScreen() && !fenster.isMinimized()) sichere({ lage: fenster.getNormalBounds() }); });
  fenster.on('closed', () => { fenster = null; });
  fenster.loadFile(path.join(__dirname, 'fenster', 'index.html'));
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (fenster) { if (fenster.isMinimized()) fenster.restore(); fenster.focus(); } });
  app.on('window-all-closed', () => app.quit());
  ipcMain.on('tat', (_, name) => { if (fenster && Object.hasOwn(tat, name)) tat[name](); });
  ipcMain.on('oeffne', (_, id) => { if (fenster) oeffneChat(id); });
  ipcMain.on('bereit', () => { if (!fenster) return; fenster.webContents.send('roehre', einst.roehre); if (letzter) fenster.webContents.send('stand', letzter); });
  app.whenReady().then(() => {
    app.setAppUserModelId('Agentenwerk');
    Menu.setApplicationMenu(null);
    ladeEinstellungen(); oeffne(); runde();
    if (!app.isPackaged && process.env.AGENTENWERK_PRUEFUNG) require(process.env.AGENTENWERK_PRUEFUNG)({ app, fenster });
  });
}
