// 픽셀 스킨 3차 — 화면 전용 클래스의 1px 고리·줄 → 도트 1칸 (C.857, GDD 14-1). `npm run pixel:rings`
// 2차(C.842)는 공용 부품만 손으로 바꿨다. 화면마다 따로 쓴 1px 고리(걷기·월드맵·챕터 맵·결과·상점·시장·도감·탑·수련장·설정 …)는
// 화면 CSS 에서 뽑아 src/ui/bha/pixel-skin-rings.css 로 만든다.
// 규칙(기획서 14-4 · 사용자 강한 규칙 — 자리·폭은 그대로):
//   - box-shadow 의 딱딱한 그림자(흐림 0)만: 1px → 도트 1칸(--bha-px), 3px 줄 → 2칸. 흐린 그림자·2px 배수는 그대로.
//   - 1px 테두리(border 1px solid)는 폭을 안 바꾸고 안쪽 1px 고리를 더해 그림만 2px(테두리 + 고리). 아래·위 한 줄 테두리도 같은 방식.
//   - 우선순위 = 원래 규칙과 같게(:where 로 스킨 조건을 감쌈) + pixel-skin.css 앞에 실어 2차 손 규칙이 이기는 관계를 그대로 둔다.
//   - 색은 원래 값 그대로 — 토큰(var) 밖 색이 섞인 규칙은 건너뛴다(새 색 없음). 전투(1차 규칙 몫)·블록 칸은 뺀다.
// tests/c857.test.ts 가 이 파일이 최신인지 본다(화면 CSS 를 고치면 다시 돌린다).
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '../..');
const SRC = path.join(ROOT, 'src/ui/bha');
const OUT = path.join(SRC, 'pixel-skin-rings.css');
/** main.ts 를 싣는 순서대로 — 같은 우선순위 규칙끼리 뒤가 이기는 관계를 그대로 옮긴다 */
const FILES = [
  'screens/screens.css', 'app.css', 'expedition.css', 'story.css', 'chapterMap.css', 'room.css', 'spa.css', 'market.css',
  'worldmap.css', 'screens-lcd.css', 'training.css', 'dodge.css', 'walk-scene.css', 'encounter.css', 'absorb-status.css', 'shop.css',
  'rewards.css', 'cosmetics.css', 'tamago.css', 'vkeyboard.css', 'install.css', 'birth.css', 'warning.css', 'guide.css',
  'v2/bha.css',
];
/** 전투 루트·블록 칸 — 1차(C.783) 규칙과 블록 마스크가 맡는다 */
const SKIP_SEL = /battle|bha-blk|btile|v2chain|v2cell|bha-fight/;
/** 2차(C.842) 손 규칙이 테두리 폭을 이미 2px 로 바꾼 상자 · 칸 사이 틈(테두리 = 바탕색)인 미로 칸 — 고리를 더하지 않는다 */
const SKIP_RING = /bha-thall__card|bha-itemcard__badge|bha-maze__cell/;
const PX = 'var(--bha-px)';
const P = '[data-bha-skin="pixel"]';

/** { media: [조건…], sel, body } 평평하게 (@keyframes·@font-face 는 건너뜀) */
function rules(css) {
  css = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const out = [];
  let i = 0;
  const walk = (media) => {
    let sel = '';
    while (i < css.length) {
      const c = css[i];
      if (c === '{') {
        i++;
        const s = sel.trim().replace(/\s+/g, ' '); sel = '';
        if (/^@(media|supports|container|layer)/.test(s)) { walk([...media, s]); continue; }
        let depth = 1, j = i;
        while (j < css.length && depth) { if (css[j] === '{') depth++; else if (css[j] === '}') depth--; j++; }
        if (!s.startsWith('@')) out.push({ media, sel: s, body: css.slice(i, j - 1) });
        i = j;
      } else if (c === '}') { i++; return; }
      else if (c === ';' && !sel.includes('{')) { sel = ''; i++; }
      else { sel += c; i++; }
    }
  };
  walk([]);
  return out;
}

/** 최상위 쉼표로 나누기 (괄호 안 쉼표는 그대로) */
function splitTop(s) {
  const out = []; let depth = 0, cur = '';
  for (const ch of s) {
    if (ch === '(') depth++; else if (ch === ')') depth--;
    if (ch === ',' && depth === 0) { out.push(cur.trim()); cur = ''; } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}
function tokens(s) {
  const out = []; let depth = 0, cur = '';
  for (const ch of s) {
    if (ch === '(') depth++; else if (ch === ')') depth--;
    if (/\s/.test(ch) && depth === 0) { if (cur) out.push(cur); cur = ''; } else cur += ch;
  }
  if (cur) out.push(cur);
  return out;
}
const isLen = (t) => /^-?(\d*\.?\d+)(px)?$/.test(t) || /^(calc|var)\(/.test(t) && !/--bha-(line|bg|text|hi|lo|accent|rare|heal|seal|danger|warn|good|focus|insert|toast|tint|plate|scrim|shadow)/.test(t);
const isColor = (t) => /^var\(--/.test(t) && !isLen(t) || /^(transparent|currentColor)$/i.test(t);
const RAW_COLOR = /#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(|color-mix\(/;

function dotLen(t) {
  if (t === '1px') return PX;
  if (t === '-1px') return `calc(${PX} * -1)`;
  if (t === '3px') return `calc(${PX} * 2)`;
  if (t === '-3px') return `calc(${PX} * -2)`;
  return t;
}

/** 한 그림자: 흐림 0 인 딱딱한 그림자의 1px·3px 만 도트로. 바뀌었으면 새 값, 아니면 null */
function dotShadow(sh) {
  const tk = tokens(sh);
  if (tk.length === 1) return null; // var(--bha-shadow-3) 같은 통째 값
  const lens = tk.filter((t) => t !== 'inset' && isLen(t));
  if (lens.length < 2) return null;
  if (lens.length >= 3 && !/^0(px)?$/.test(lens[2])) return null; // 흐린 그림자
  const out = tk.map((t) => (t !== 'inset' && isLen(t) ? dotLen(t) : t));
  const s = out.join(' ');
  return s === sh ? null : s;
}

/** 1px 테두리 → 안쪽 1px 고리(그림만 2px) */
function borderRings(body) {
  const rings = [];
  const re = /(?:^|;)\s*border(-top|-bottom|-left|-right)?\s*:\s*([^;!]+)/g;
  let m;
  while ((m = re.exec(body))) {
    const tk = tokens(m[2].trim());
    if (tk[0] !== '1px' || tk[1] !== 'solid' || tk.length !== 3) continue;
    const c = tk[2];
    if (!/^var\(--bha-/.test(c)) continue;
    const side = m[1] || '';
    rings.push(side === '' ? `inset 0 0 0 1px ${c}` : side === '-top' ? `inset 0 1px 0 ${c}` : side === '-bottom' ? `inset 0 -1px 0 ${c}` : side === '-left' ? `inset 1px 0 0 ${c}` : `inset -1px 0 0 ${c}`);
  }
  return rings;
}

function prefix(part) {
  if (/^html\b/.test(part)) return part.replace(/^html/, `html:where(${P})`);
  if (/^:root\b/.test(part)) return part.replace(/^:root/, `:root:where(${P})`);
  return `:where(html${P}) ${part}`;
}

/** 마지막 겹 선택자의 클래스들 ('.a .b.c:hover' → b, c) */
const lastClasses = (part) => { const last = part.split(/[\s>+~]+/).pop() || ''; return [...last.matchAll(/\.([\w-]+)/g)].map((m) => m[1]); };

/** 다른 규칙이 테두리를 지우는 상자(border 0·none·transparent) — 고리를 더하면 숨긴 테두리가 되살아나므로 건너뛴다 */
function zeroedClasses() {
  const z = new Set();
  for (const f of FILES) {
    const file = path.join(SRC, f);
    if (!fs.existsSync(file)) continue;
    for (const { sel, body } of rules(fs.readFileSync(file, 'utf8'))) {
      if (!/(?:^|;)\s*border(-width)?\s*:\s*(0|none)\b|(?:^|;)\s*border(-color)?\s*:[^;]*transparent/.test(body)) continue;
      for (const p of splitTop(sel)) for (const c of lastClasses(p)) z.add(c);
    }
  }
  return z;
}

function collect() {
  const out = [];
  const zeroed = zeroedClasses();
  /** 테두리 고리를 받은 선택자 → 고리 (같은 상자의 상태 규칙 .is-x·:hover 가 그림자를 통째로 덮어도 고리가 남게) */
  const ringOf = new Map();
  const inherited = (part) => { for (const [b, r] of ringOf) if (part.startsWith(b) && /^[.:[]/.test(part.slice(b.length))) return r; return null; };
  for (const f of FILES) {
    const file = path.join(SRC, f);
    if (!fs.existsSync(file)) continue;
    for (const { media, sel, body } of rules(fs.readFileSync(file, 'utf8'))) {
      const parts = splitTop(sel).filter((p) => p && !SKIP_SEL.test(p) && !/^(from|to|\d+%)$/.test(p));
      if (!parts.length) continue;
      const bsM = body.match(/(?:^|;)\s*box-shadow\s*:\s*([^;]+)/);
      let bs = bsM ? bsM[1].trim() : null;
      const imp = bs && /!important$/.test(bs) ? ' !important' : '';
      if (imp) bs = bs.replace(/\s*!important$/, '');
      if (bs && (RAW_COLOR.test(bs) || /^(none|inherit|unset|initial)$/.test(bs))) bs = bs && /^none$/.test(bs) ? null : '__skip';
      if (bs === '__skip') continue;
      const hidden = parts.some((p) => lastClasses(p).some((c) => zeroed.has(c)));
      let rings = SKIP_RING.test(sel) || hidden ? [] : borderRings(body).map((r) => dotShadow(r) ?? r);
      if (rings.length) for (const p of parts) ringOf.set(p, rings);
      else if (bs && !/(?:^|;)\s*border(-color)?\s*:/.test(body)) rings = inherited(parts[0]) ?? [];
      let changed = rings.length > 0;
      const shadows = bs ? splitTop(bs).map((sh) => { const d = dotShadow(sh); if (d) changed = true; return d ?? sh; }) : [];
      if (!changed) continue;
      // 테두리 고리를 맨 앞(테두리 바로 안쪽), 원래 그림자는 그 뒤
      const val = [...rings, ...shadows].join(', ');
      out.push({ file: f, media, sels: parts.map(prefix), val: val + imp });
    }
  }
  return out;
}

function render(list) {
  let out = '/* 자동 생성: scripts/pixel-skin/gen-rings.cjs (npm run pixel:rings) — 직접 고치지 말 것.\n' +
    '   픽셀 스킨 3차(C.857, GDD 14-1): 화면 전용 클래스의 1px 고리·줄 → 도트 1칸. 테두리(1px)는 폭 그대로 두고 안쪽 고리로 그림만 2px.\n' +
    '   우선순위 = 원래 규칙과 같음(:where) — pixel-skin.css 앞에 싣는다(2차 손 규칙이 이기는 관계 그대로). */\n';
  let file = '';
  for (const r of list) {
    if (r.file !== file) { file = r.file; out += `\n/* ${file} */\n`; }
    let rule = `${r.sels.join(',\n')} { box-shadow: ${r.val}; }`;
    for (const m of [...r.media].reverse()) rule = `${m} { ${rule} }`;
    out += rule + '\n';
  }
  return out;
}

function build() { return render(collect()); }
module.exports = { build, collect, OUT };
if (require.main === module) {
  fs.writeFileSync(OUT, build());
  console.log(`${path.relative(ROOT, OUT)} — ${collect().length} 규칙`);
}
