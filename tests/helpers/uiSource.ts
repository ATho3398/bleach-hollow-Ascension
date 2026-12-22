import { existsSync, readdirSync, readFileSync } from 'node:fs';

/**
 * 나눠 둔 화면 코드를 한 덩어리 글로 읽는다 (C.935): 소스 글자를 보는 테스트가 파일이 나뉘기 전과 같은 범위를 검사하게.
 * 진입점 + 폴더 안 모든 .ts(적힌 차례 = 나누기 전 줄 순서, 안 적힌 새 파일은 뒤에 — 빠지지 않는다). ctx.ts(타입 모음)는 뺀다.
 * 나누면서만 생긴 글은 나누기 전 모양으로 되돌린다: import 는 맨 앞으로 모으고, 함께 쓰는 값 앞의 'ctx.' 을 떼고, 묶음에 함수를 넣는 Object.assign(ctx, …) 줄을 뺀다.
 */
const PARTS = {
  app: ['core', 'life', 'shell', 'tutorialSkip', 'cloud', 'save', 'recover', 'guides', 'title', 'back', 'home', 'growth', 'adventure', 'special', 'battle', 'expedition', 'testArena', 'rank', 'boot'],
  battleView: ['options', 'text', 'field', 'panel', 'script', 'pause', 'floats', 'react', 'tray', 'hud', 'input', 'loop'],
  attackFx: ['cue', 'timing', 'queue', 'plan', 'types', 'spawn', 'run', 'driver'],
  expeditionView: ['options', 'clock', 'steps', 'hud', 'pause', 'paint', 'sheets', 'chest', 'start', 'statChip'],
  lcdScreens: ['care', 'chest', 'bagGroups', 'items', 'openItem', 'traitLines'],
} as const;

/** 진입점 이름 → 폴더 이름 (같으면 생략) */
const DIR: Partial<Record<keyof typeof PARTS, string>> = { battleView: 'battle', attackFx: 'attack', expeditionView: 'expedition', lcdScreens: 'lcd' };

export type SplitUi = keyof typeof PARTS;

/** 나뉜 화면의 파일 경로 전부 (진입점 먼저) */
export function uiFiles(name: SplitUi): string[] {
  const dir = `src/ui/${DIR[name] ?? name}`;
  if (!existsSync(dir)) return [`src/ui/${name}.ts`]; // 아직 안 나눈 파일
  const order: readonly string[] = PARTS[name];
  const all = readdirSync(dir).filter((f) => f.endsWith('.ts') && f !== 'ctx.ts').map((f) => f.slice(0, -3));
  const known = order.filter((n) => all.includes(n));
  return [`src/ui/${name}.ts`, ...[...known, ...all.filter((n) => !order.includes(n)).sort()].map((n) => `${dir}/${n}.ts`)];
}

export function uiSource(name: SplitUi): string {
  const IMPORT = /^import [^;]*;[^\n]*\n/gm;
  const texts = uiFiles(name).map((f) => readFileSync(f, 'utf8'));
  const imports = texts.flatMap((t) => t.match(IMPORT) ?? []);
  const bodies = texts.map((t) => t.replace(IMPORT, '').replace(/^ {2}Object\.assign\(ctx, \{[^}]*\} satisfies Partial<\w+>\);\n/gm, ''));
  return [imports.join(''), ...bodies].join('\n').replace(/\b(\w+): ctx\.\1\b(?![.([])/g, '$1').replace(/\bctx\./g, '');
}
