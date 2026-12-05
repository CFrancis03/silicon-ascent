// Packs dist/ into dist-itch.zip for an itch.io HTML5 upload (`npm run build:itch` builds first).
// itch needs index.html at the zip root and relative asset URLs (vite.config.ts sets base './').
// Uses the `zip` CLI when it is on PATH, otherwise a small built-in writer (node:zlib deflate, no dependency).
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { delimiter, join, relative, resolve, sep } from 'node:path';
import { deflateRawSync } from 'node:zlib';

const root = resolve(import.meta.dirname, '../..');
const dist = join(root, 'dist');
const out = join(root, 'dist-itch.zip');

const index = join(dist, 'index.html');
if (!existsSync(index)) throw new Error('dist/index.html is missing: run `npm run build` first');
// A root-absolute URL ("/assets/...") would 404 inside itch's per-upload subdirectory.
const absolute = readFileSync(index, 'utf8').match(/(?:src|href)="\/(?!\/)[^"]*"/g);
if (absolute) throw new Error(`dist/index.html has root-absolute URLs (base must be './'): ${absolute.join(', ')}`);

function files(dir: string): string[] {
  return readdirSync(dir)
    .sort()
    .flatMap((name) => {
      const p = join(dir, name);
      return statSync(p).isDirectory() ? files(p) : [p];
    });
}

function onPath(cmd: string): boolean {
  return (process.env['PATH'] ?? '').split(delimiter).some((d) => d !== '' && existsSync(join(d, cmd)));
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const b of buf) c = (CRC_TABLE[(c ^ b) & 0xff] ?? 0) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** Minimal ZIP writer: deflate (or store when deflate doesn't help), fixed 1980-01-01 timestamps, no ZIP64. */
function writeZip(paths: string[]): Buffer {
  const DOS_DATE = (0 << 9) | (1 << 5) | 1; // 1980-01-01
  const local: Buffer[] = [];
  const central: Buffer[] = [];
  let offset = 0;
  for (const p of paths) {
    const name = Buffer.from(relative(dist, p).split(sep).join('/'), 'utf8');
    const data = readFileSync(p);
    const deflated = deflateRawSync(data, { level: 9 });
    const stored = deflated.length >= data.length;
    const body = stored ? data : deflated;
    const crc = crc32(data);
    const head = Buffer.alloc(30);
    head.writeUInt32LE(0x04034b50, 0);
    head.writeUInt16LE(20, 4); // version needed
    head.writeUInt16LE(0x0800, 6); // UTF-8 names
    head.writeUInt16LE(stored ? 0 : 8, 8);
    head.writeUInt16LE(0, 10); // time
    head.writeUInt16LE(DOS_DATE, 12);
    head.writeUInt32LE(crc, 14);
    head.writeUInt32LE(body.length, 18);
    head.writeUInt32LE(data.length, 22);
    head.writeUInt16LE(name.length, 26);
    head.writeUInt16LE(0, 28);
    local.push(head, name, body);
    const cen = Buffer.alloc(46);
    cen.writeUInt32LE(0x02014b50, 0);
    cen.writeUInt16LE(20, 4); // version made by
    cen.writeUInt16LE(20, 6);
    cen.writeUInt16LE(0x0800, 8);
    cen.writeUInt16LE(stored ? 0 : 8, 10);
    cen.writeUInt16LE(0, 12);
    cen.writeUInt16LE(DOS_DATE, 14);
    cen.writeUInt32LE(crc, 16);
    cen.writeUInt32LE(body.length, 20);
    cen.writeUInt32LE(data.length, 24);
    cen.writeUInt16LE(name.length, 28);
    cen.writeUInt32LE(offset, 42); // other fields (extra, comment, disk, attrs) stay 0
    central.push(cen, name);
    offset += head.length + name.length + body.length;
  }
  const cd = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(paths.length, 8);
  end.writeUInt16LE(paths.length, 10);
  end.writeUInt32LE(cd.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...local, cd, end]);
}

rmSync(out, { force: true });
const all = files(dist);
if (onPath('zip') && process.env['ZIP_ITCH_BUILTIN'] !== '1') {
  // -X: no extra file attributes; run inside dist so index.html is at the zip root.
  execFileSync('zip', ['-q', '-X', '-9', out, ...all.map((p) => relative(dist, p))], { cwd: dist, stdio: 'inherit' });
} else {
  writeFileSync(out, writeZip(all));
}
console.log(`dist-itch.zip: ${String(all.length)} files, ${(statSync(out).size / 1024).toFixed(1)} KiB`);
