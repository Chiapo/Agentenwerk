// Zeichnet das App-Symbol (Hauptagent im Röhrenbild) und schreibt es als .ico ohne Zusatzpakete.
const zlib = require('node:zlib'), fs = require('node:fs'), path = require('node:path');
const BILD = [
  '................', '.kkkkkkkkkkkkkk.', 'kbbbbbbbbbbbbbbk', 'kbssssssssssssbk', 'kbsssshhhhssssbk', 'kbssoooooooossbk', 'kbsskkkkkkkkssbk', 'kbsskeekkeekssbk',
  'kbsskkkkkkkkssbk', 'kbsohhhhhhhhosbk', 'kbsooyyddttoosbk', 'kbsooyyddttoosbk', 'kbssddddddddssbk', 'kbffffffffffffbk', 'kbbbbbbbbbbbbbbk', '.kkkkkkkkkkkkkk.',
];
const FARBE = { '.': [0, 0, 0, 0], k: [21, 16, 28, 255], b: [109, 65, 87, 255], s: [44, 36, 88, 255], h: [255, 196, 138, 255], o: [226, 119, 58, 255], d: [138, 58, 28, 255], e: [255, 246, 208, 255], y: [255, 224, 138, 255], t: [159, 240, 216, 255], f: [255, 177, 74, 255] };

const crcTab = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ n >>> 1 : n >>> 1; return n >>> 0; });
const crc = b => { let c = 0xFFFFFFFF; for (const x of b) c = crcTab[(c ^ x) & 255] ^ c >>> 8; return (c ^ 0xFFFFFFFF) >>> 0; };
const teil = (typ, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length); b.write(typ, 4, 'latin1'); d.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, 8 + d.length)), 8 + d.length); return b; };
function png(n) {
  const roh = Buffer.alloc((n * 4 + 1) * n), f = 16 / n;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) roh.set(FARBE[BILD[Math.floor(y * f)][Math.floor(x * f)]], y * (n * 4 + 1) + 1 + x * 4);
  const kopf = Buffer.alloc(13); kopf.writeUInt32BE(n); kopf.writeUInt32BE(n, 4); kopf[8] = 8; kopf[9] = 6;
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), teil('IHDR', kopf), teil('IDAT', zlib.deflateSync(roh, { level: 9 })), teil('IEND', Buffer.alloc(0))]);
}
const groessen = [16, 32, 48, 64, 128, 256], bilder = groessen.map(png), kopf = Buffer.alloc(6 + 16 * bilder.length);
kopf.writeUInt16LE(1, 2); kopf.writeUInt16LE(bilder.length, 4);
let pos = kopf.length;
bilder.forEach((b, i) => { const o = 6 + i * 16; kopf[o] = kopf[o + 1] = groessen[i] % 256; kopf.writeUInt16LE(1, o + 4); kopf.writeUInt16LE(32, o + 6); kopf.writeUInt32LE(b.length, o + 8); kopf.writeUInt32LE(pos, o + 12); pos += b.length; });
fs.writeFileSync(path.join(__dirname, '..', 'icon.ico'), Buffer.concat([kopf, ...bilder]));
