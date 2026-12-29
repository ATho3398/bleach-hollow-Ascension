#!/usr/bin/env node
// pixelfx 커스텀 이펙트 → 움직이는 PNG(APNG) 한 장 (C.767). 무기 부위 그림(public/art/weapon-*.png)처럼 <img> 로 바로 쓰는 그림용.
//   node scripts/pixelfx/apng.mjs <이펙트 id> <출력.png> [--opts '{"style":"white"}'] [--fps 15] [--trim] [--meta 파일.json]
// --crop x0,y0,x1,y1: 그 사각형만 남김(C.991)
// --meta: 그림 크기와 모든 장을 합친 그림 상자 { w, h, box: [x0, y0, x1, y1], cols: 첫 장 열마다 [y0, y1] } 를 JSON 으로 씀(C.922 무기 탭 메인 칼 배율·자리 계산용)
// 예) node scripts/pixelfx/apng.mjs custom/katana-blade-diag public/art/weapon-blade-dark.png
// 투명 배경 · 같은 장이 이어지면 한 장으로 합쳐 시간만 늘림 · 바뀐 곳만 담음(dispose none · blend source) · 무한 반복.
import { cpSync, existsSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ensurePixelfx, VENDOR } from './fetch.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2), flags = {}, pos = [];
for (let i = 0; i < args.length; i++) args[i] === '--trim' ? (flags.trim = true) : args[i].startsWith('--') ? (flags[args[i].slice(2)] = args[++i]) : pos.push(args[i]);
const [id, outFile] = pos;
if (!id || !outFile) { console.error('사용법: node scripts/pixelfx/apng.mjs <이펙트 id> <출력.png> [--opts JSON] [--fps N]'); process.exit(1); }

ensurePixelfx({ quiet: true });
const CUSTOM = join(ROOT, 'scripts/pixelfx/custom');
if (existsSync(CUSTOM)) cpSync(CUSTOM, join(VENDOR, 'src/fx'), { recursive: true });
const { loadEffect, renderFrames } = await import(pathToFileURL(join(VENDOR, 'tools/lib/fxlib.mjs')).href);
const fx = await loadEffect(id);
const fps = +(flags.fps ?? 15);
const r = renderFrames(fx, { fps, bg: 'none', actor: false, options: flags.opts ? JSON.parse(flags.opts) : undefined });
// --trim: 모든 장의 그림 있는 곳을 합친 상자 + 여백 1px 만 남김(그림이 칸 가운데 오게)
let { w, h } = r;
if ('trim' in flags) {
  const box = (fs) => { let x0 = w, y0 = h, x1 = -1, y1 = -1; for (const f of fs) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (f.clear[(y * w + x) * 4 + 3]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return [x0, y0, x1, y1]; };
  // 첫 장(가만히 있는 그림)의 가운데를 틀 가운데로, 반짝 번짐까지 안 잘리게 양쪽 같은 폭
  const [a0, b0, a1, b1] = box([r.frames[0]]), [u0, v0, u1, v1] = box(r.frames), cx = (a0 + a1) / 2, cy = (b0 + b1) / 2;
  const rx = Math.ceil(Math.max(cx - u0, u1 - cx) + 1), ry = Math.ceil(Math.max(cy - v0, v1 - cy) + 1);
  const x0 = Math.max(0, Math.floor(cx - rx)), y0 = Math.max(0, Math.floor(cy - ry)), x1 = Math.min(w - 1, x0 + Math.round(2 * rx)), y1 = Math.min(h - 1, y0 + Math.round(2 * ry));
  if (u0 === 0 || v0 === 0 || u1 === w - 1 || v1 === h - 1) console.warn('경고: 그림이 이펙트 틀 끝에 닿음(잘렸을 수 있음) — meta.size 를 키울 것');
  const nw = x1 - x0 + 1, nh = y1 - y0 + 1;
  for (const f of r.frames) {
    const c = new Uint8ClampedArray(nw * nh * 4);
    for (let y = 0; y < nh; y++) c.set(f.clear.subarray(((y + y0) * w + x0) * 4, ((y + y0) * w + x0 + nw) * 4), y * nw * 4);
    f.clear = c;
  }
  w = nw; h = nh;
}

// --crop x0,y0,x1,y1: 그 사각형만(끝 x1·y1 제외) — 칼 옆모습에서 손잡이·코등이 구간만 떼어 테스트 모드 부품 그림으로(C.991)
if (flags.crop) {
  const [x0, y0, x1, y1] = flags.crop.split(',').map(Number), nw = x1 - x0, nh = y1 - y0;
  for (const f of r.frames) {
    const c = new Uint8ClampedArray(nw * nh * 4);
    for (let y = 0; y < nh; y++) c.set(f.clear.subarray(((y + y0) * w + x0) * 4, ((y + y0) * w + x0 + nw) * 4), y * nw * 4);
    f.clear = c;
  }
  w = nw; h = nh;
}

if (flags.meta) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (const f of r.frames) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (f.clear[(y * w + x) * 4 + 3]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  // cols: 첫 장(가만히 있는 그림)의 x 열마다 그림 있는 y 범위 [y0, y1] (없으면 null) — 휜 칼의 부위 점·누름 칸 높이
  const f0 = r.frames[0].clear, cols = [];
  for (let x = 0; x < w; x++) { let a = -1, b = -1; for (let y = 0; y < h; y++) if (f0[(y * w + x) * 4 + 3]) { if (a < 0) a = y; b = y; } cols.push(a < 0 ? null : [a, b]); }
  writeFileSync(resolve(flags.meta), JSON.stringify({ w, h, box: [x0, y0, x1, y1], cols }));
}

// ── 같은 장 합치기
const eq = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; };
const shots = [];
for (const f of r.frames) {
  const px = Buffer.from(f.clear.buffer, f.clear.byteOffset, f.clear.byteLength);
  if (shots.length && eq(shots[shots.length - 1].px, px)) shots[shots.length - 1].n++;
  else shots.push({ px: Buffer.from(px), n: 1 });
}

// ── PNG 조각
const CRC = new Int32Array(256);
for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; CRC[n] = c; }
const crc32 = (b) => { let c = -1; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
const chunk = (type, data) => { const len = Buffer.alloc(4), body = Buffer.concat([Buffer.from(type, 'ascii'), data]), crc = Buffer.alloc(4); len.writeUInt32BE(data.length); crc.writeUInt32BE(crc32(body)); return Buffer.concat([len, body, crc]); };
const u32 = (...v) => { const b = Buffer.alloc(v.length * 4); v.forEach((x, i) => b.writeUInt32BE(x, i * 4)); return b; };
/** (x,y,ww,hh) 영역의 RGBA → 압축 데이터 */
function zdata(px, x, y, ww, hh) {
  const stride = ww * 4, raw = Buffer.alloc((stride + 1) * hh);
  for (let j = 0; j < hh; j++) {
    const o = j * (stride + 1), s = ((y + j) * w + x) * 4;
    raw[o] = 1;
    for (let i = 0; i < stride; i++) raw[o + 1 + i] = (px[s + i] - (i >= 4 ? px[s + i - 4] : 0)) & 255;
  }
  return deflateSync(raw, { level: 9 });
}
/** 앞 장과 달라진 곳의 상자 */
function diffBox(a, b) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2] || a[i + 3] !== b[i + 3]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  return x1 < 0 ? [0, 0, 1, 1] : [x0, y0, x1 - x0 + 1, y1 - y0 + 1];
}

// 한 장뿐이면(정지 그림) 보통 PNG
if (shots.length === 1) {
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 6;
  const one = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zdata(shots[0].px, 0, 0, w, h)), chunk('IEND', Buffer.alloc(0))]);
  writeFileSync(resolve(outFile), one);
  console.log(`${id} → ${outFile}  ${w}×${h}  정지 그림 1장  ${(one.length / 1024).toFixed(1)}KB`);
  process.exit(0);
}
const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
const parts = [Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('acTL', u32(shots.length, 0))];
let seq = 0;
const fctl = (x, y, ww, hh, n) => { const b = Buffer.alloc(26); b.writeUInt32BE(seq++, 0); b.writeUInt32BE(ww, 4); b.writeUInt32BE(hh, 8); b.writeUInt32BE(x, 12); b.writeUInt32BE(y, 16); b.writeUInt16BE(n, 20); b.writeUInt16BE(fps, 22); b[24] = 0; b[25] = 0; return chunk('fcTL', b); };
shots.forEach((s, k) => {
  if (k === 0) { parts.push(fctl(0, 0, w, h, s.n), chunk('IDAT', zdata(s.px, 0, 0, w, h))); return; }
  const [x, y, ww, hh] = diffBox(shots[k - 1].px, s.px);
  parts.push(fctl(x, y, ww, hh, s.n), chunk('fdAT', Buffer.concat([u32(seq++), zdata(s.px, x, y, ww, hh)])));
});
parts.push(chunk('IEND', Buffer.alloc(0)));
const out = Buffer.concat(parts);
writeFileSync(resolve(outFile), out);
// 내용 상자(첫 장): 크기 규칙 확인용
const f0 = shots[0].px; let bx0 = w, by0 = h, bx1 = -1, by1 = -1;
for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (f0[(y * w + x) * 4 + 3]) { bx0 = Math.min(bx0, x); bx1 = Math.max(bx1, x); by0 = Math.min(by0, y); by1 = Math.max(by1, y); }
console.log(`${id} → ${outFile}  ${w}×${h}  ${shots.length}장(${r.n}틀 · ${fps}fps)  ${(out.length / 1024).toFixed(1)}KB  내용 ${bx1 - bx0 + 1}×${by1 - by0 + 1} @(${bx0},${by0})`);
