// Baut dist/Agentenwerk-Setup.exe nur mit Bordmitteln: kopiertes Electron, Windows-tar und der C#-Compiler von Windows.
const { execFileSync } = require('node:child_process'), fs = require('node:fs'), path = require('node:path');
const app = path.join(__dirname, '..'), dist = path.join(app, 'dist'), paket = path.join(dist, 'Agentenwerk'), win = process.env.SystemRoot;
const { version } = require('../package.json');
const CSC = path.join(win, 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe'), TAR = path.join(win, 'System32', 'tar.exe');
const starte = (exe, ...args) => execFileSync(exe, args, { stdio: ['ignore', 'inherit', 'inherit'] });
const csc = (ziel, quelle, ...mehr) => starte(CSC, '/nologo', '/codepage:65001', '/optimize', '/platform:x64', '/out:' + path.join(dist, ziel), ...mehr, path.join(__dirname, quelle));

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist);
starte(process.execPath, path.join(__dirname, 'icon.js'));

fs.cpSync(path.join(app, 'node_modules', 'electron', 'dist'), paket, { recursive: true, filter: q => !/default_app\.asar$/.test(q) && (!/[\\/]locales[\\/]/.test(q) || /[\\/](de|en-US)\.pak$/.test(q)) });
fs.renameSync(path.join(paket, 'electron.exe'), path.join(paket, 'Agentenwerk.exe'));
const ziel = path.join(paket, 'resources', 'app');
for (const f of ['main.js', 'preload.js', 'quelle.js', 'demo-quelle.js', 'icon.ico', 'fenster']) fs.cpSync(path.join(app, f), path.join(ziel, f), { recursive: true });
fs.cpSync(path.join(app, '..', 'LICENSE'), path.join(ziel, 'LICENSE'));
fs.writeFileSync(path.join(ziel, 'package.json'), JSON.stringify({ name: 'agentenwerk', productName: 'Agentenwerk', version, main: 'main.js' }));

csc('ressourcen.exe', 'ressourcen.cs');
starte(path.join(dist, 'ressourcen.exe'), path.join(paket, 'Agentenwerk.exe'), path.join(app, 'icon.ico'), version);

const fenster = ['/target:winexe', '/win32icon:' + path.join(app, 'icon.ico'), '/win32manifest:' + path.join(__dirname, 'manifest.xml'), ...['System.Windows.Forms', 'System.Drawing', 'System.IO.Compression', 'System.IO.Compression.FileSystem', 'Microsoft.CSharp', 'System.Core'].map(r => '/reference:' + r + '.dll')];
csc(path.join('Agentenwerk', 'Deinstallieren.exe'), 'setup.cs', ...fenster, '/define:DEINSTALLIEREN');
starte(TAR, '-a', '-c', '-f', path.join(dist, 'app.zip'), '-C', paket, ...fs.readdirSync(paket));
csc('Agentenwerk-Setup.exe', 'setup.cs', ...fenster, '/resource:' + path.join(dist, 'app.zip') + ',app.zip');
for (const f of ['app.zip', 'ressourcen.exe']) fs.rmSync(path.join(dist, f));
console.log('Fertig:', path.join(dist, 'Agentenwerk-Setup.exe'), Math.round(fs.statSync(path.join(dist, 'Agentenwerk-Setup.exe')).size / 1e6) + ' MB');
