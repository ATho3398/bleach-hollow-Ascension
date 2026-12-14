// 픽셀 스킨 '옛 글꼴 유지' 목록 생성 (C.842, GDD 14-1). `npm run pixel:keepfont`
// 픽셀 스킨은 본문 글꼴 토큰(--bha-font-body)을 갈무리11 로 바꾸고 --bha-fs-sm·md 를 12px 로 맞춘다(갈무리는 12·24px·(9)10px 에서만 또렷).
// 그 밖 크기(16·18·22px …, calc·clamp)를 쓰는 규칙의 상자는 옛 글꼴(Pretendard)로 둔다 — 그 선택자를 CSS 에서 모아
// src/ui/bha/pixel-skin-keep.css 에 우선순위 (0,0,1) 로 적는다(:where 로 감싸고 :not(svg) 하나) — base.css 의 button{font:inherit}(0,0,1)는
// 뒤에 실려서 이기고, 같은 상자에 클래스로 정한 글꼴(제목 display·숫자 num·버튼 갈무리, 0,1,0 이상)에는 진다.
// tests/c842.test.ts 가 이 파일이 최신인지 본다(화면 CSS 를 고치면 다시 돌린다).
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '../..');
const SRC = path.join(ROOT, 'src/ui/bha');
const OUT = path.join(SRC, 'pixel-skin-keep.css');
const SKIP = new Set(['pixel-skin.css', 'pixel-skin-keep.css', 'pixel-skin-rings.css', 'battle-c281.css', 'layout-tool.css']);
const PSEUDO = /::?(before|after|placeholder|marker|first-line|first-letter)/;

/** 또렷한 크기(갈무리로 바꿔도 되는 크기) */
const CRISP = /^(var\(--bha-fs-(xs|sm|md)\)|var\(--bha-px-fs(-sm|-lg)?\)|12px|10px|24px|inherit|1em|100%)$/;

function listCss(dir) {
  const out = [];
  for (const n of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, n.name);
    if (n.isDirectory()) out.push(...listCss(p));
    else if (n.name.endsWith('.css') && !SKIP.has(n.name)) out.push(p);
  }
  return out.sort();
}

/** { 선택자, 본문 } 평평하게 (@media·@supports 안도 — 조건은 무시, 글꼴만이라 넓게 잡아도 괜찮다) */
function rules(css) {
  css = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const out = [];
  let i = 0;
  const walk = () => {
    let sel = '';
    while (i < css.length) {
      const c = css[i];
      if (c === '{') {
        i++;
        const s = sel.trim(); sel = '';
        if (/^@(media|supports|container|layer)/.test(s)) { walk(); continue; }
        let depth = 1, j = i;
        while (j < css.length && depth) { if (css[j] === '{') depth++; else if (css[j] === '}') depth--; j++; }
        if (!s.startsWith('@')) out.push({ sel: s, body: css.slice(i, j - 1) });
        i = j;
      } else if (c === '}') { i++; return; }
      else if (c === ';' && !sel.includes('{')) { sel = ''; i++; } // @import 같은 줄
      else { sel += c; i++; }
    }
  };
  walk();
  return out;
}

function sizeOf(body) {
  const m = body.match(/(?:^|;)\s*font-size\s*:\s*([^;!]+)/);
  if (m) return m[1].trim();
  const f = body.match(/(?:^|;)\s*font\s*:\s*([^;!]+)/);
  if (f) { const s = f[1].match(/(var\(--bha-[a-z0-9-]+\)|[\d.]+px|calc\([^)]*\)|[\d.]+em)\s*(?:\/|\s)/); return s ? s[1] : null; }
  return null;
}
function familyOf(body) {
  const m = body.match(/(?:^|;)\s*font-family\s*:\s*([^;!]+)/);
  if (m) return m[1].trim();
  const f = body.match(/(?:^|;)\s*font\s*:\s*([^;!]+)/);
  return f ? f[1].trim() : null;
}

function collect() {
  const sels = new Set();
  for (const file of listCss(SRC)) {
    for (const { sel, body } of rules(fs.readFileSync(file, 'utf8'))) {
      const size = sizeOf(body);
      if (!size || CRISP.test(size)) continue;
      const fam = familyOf(body);
      // 제목·숫자 글꼴을 같이 정한 규칙은 원래 갈무리가 아니다
      if (fam && /--bha-font-(display|num)|Silkscreen|Galmuri|monospace|serif/.test(fam.split(',')[0] ?? '') ) continue;
      for (let part of sel.split(/,(?![^(]*\))/)) {
        part = part.trim();
        if (!part || /^(html|:root|body)\b/.test(part) || /^(from|to|\d+%)$/.test(part)) continue;
        if (/\.bha-battle\b/.test(part)) continue; // 전투는 1차(C.783) 규칙이 맡는다
        sels.add(part);
      }
    }
  }
  return [...sels].sort();
}

function render(sels) {
  const plain = sels.filter((s) => !PSEUDO.test(s));
  const pseudo = sels.filter((s) => PSEUDO.test(s));
  const P = 'html[data-bha-skin="pixel"]';
  let out = '/* 자동 생성: scripts/pixel-skin/gen-keepfont.cjs (npm run pixel:keepfont) — 직접 고치지 말 것.\n' +
    '   픽셀 스킨에서 갈무리가 또렷하지 않은 크기(12·24·10px 밖)를 쓰는 상자 = 옛 글꼴(Pretendard) 그대로 (C.842, GDD 14-1).\n' +
    '   우선순위 (0,0,1) — 같은 상자에 클래스로 정한 글꼴(제목·숫자·버튼 갈무리)이 이긴다. */\n';
  const keep = '--bha-font-body: "Pretendard Variable", sans-serif; font-family: var(--bha-font-body); -webkit-font-smoothing: auto;';
  out += `:where(${P} :is(\n${plain.map((s) => `  ${s}`).join(',\n')}\n)):not(svg) { ${keep} }\n`;
  if (pseudo.length) {
    out += pseudo.map((s) => { const m = s.match(/^(.*?)(::?(?:before|after|placeholder|marker|first-line|first-letter).*)$/); return `:where(${P} ${m[1]})${m[2]}`; }).join(',\n');
    out += ' { font-family: "Pretendard Variable", sans-serif; }\n';
  }
  return out;
}

function build() { return render(collect()); }
module.exports = { build, collect, OUT };
if (require.main === module) {
  fs.writeFileSync(OUT, build());
  console.log(`${path.relative(ROOT, OUT)} — ${collect().length} 선택자`);
}
