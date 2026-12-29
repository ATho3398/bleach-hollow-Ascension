// C.987 (GDD 3-2·7-7·14-6 — 사용자 2026-12-29):
// ① "끼면, 때리면 이런 말 빼라고. 착용, 타격시 피격시 이런 말 있잖아." ② "왼쪽 위 상태창엔 이름 말고 진화체이름을 쓰라고."
// ③ "블록 생성과 동시에 뜨고, 사용과 동시에 사라지게해" — 프레임 실측은 scripts/c987-proof.cjs (docs/captures/c987/measure.json)
import { readdirSync, readFileSync } from 'node:fs';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { uiSource } from './helpers/uiSource';

const read = (p: string) => readFileSync(p, 'utf8');
const filesOf = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? filesOf(`${dir}/${e.name}`) : [`${dir}/${e.name}`]));

/** 화면 글 금지어: 끼다·때리다·맞다(피격)·달다(칭호, C.994) → 착용 · 타격 시 · 피격 시 · 장착 ('아끼다'·'새끼'·'끼니'·'조건에 맞으면'은 다른 말) */
const BANNED = /(?<![가-힣])(안 )?끼(우|운|울|워|웠|웁|움|면|는|고|어|었|지|던)|바꿔 ?끼|(?<![가-힣])(낀|낄|껴|꼈)|때리|때려|때렸|때린|때릴|때림|얻어맞|(?<!조건[이에] )맞(으면|을 때|을수록|아서|기 직전)|(타격|피격)(시|때)(?![가-힣])|(?<![가-힣])달(면|기)(?![가-힣])|칭호를 달/;
/** 특성 이름(사용자 확정 이름표 trait-final-1204)이라 그대로 둔 것 */
const NAMES = new Set(['맞을수록']);

/** json 의 화면 글 (주석·메모 키와 스토리 대사·캐릭터 말투 제외) */
function jsonTexts(v: unknown, path: string, out: [string, string][]): void {
  if (typeof v === 'string') out.push([path, v]);
  else if (v && typeof v === 'object') {
    for (const [k, x] of Object.entries(v)) if (!/^(_.*|note|notes|comment)$/.test(k) && !/^(talk|talkPacks)$/.test(k)) jsonTexts(x, `${path}/${k}`, out);
  }
}
/** ts 의 문자열 (주석 제외) */
function tsTexts(file: string, out: [string, string][]): void {
  const src = read(file);
  if (!BANNED.test(src)) return;
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest);
  const visit = (n: ts.Node): void => {
    if (ts.isStringLiteralLike(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n)) out.push([file, n.text]);
    ts.forEachChild(n, visit);
  };
  visit(sf);
}

describe('① 화면 글 용어 = 착용 · 타격 시 · 피격 시', () => {
  it('금지어가 옛 문구를 잡고 다른 뜻의 말은 안 잡는다', () => {
    for (const t of ['블록을 끼우면', '안 낀 블록', '장신구를 껴 봐유', '호로를 때리면', '1대 때릴 때마다', '맞을 때마다 피해', ', 맞으면 0)', '피격시 회복', '타격시 회복', '달면: 피해 +10%', '달기', '칭호를 달고']) expect(BANNED.test(t), t).toBe(true);
    for (const t of ['첫 끼니', '힘을 아끼는', '새끼', '조건에 맞으면', '비밀번호가 맞지 않습니다', '목표에 맞는 것', '피격 시 회복', '타격 시마다', '타격 시간', '모자라면', '전달하면']) expect(BANNED.test(t), t).toBe(false);
  });
  it('src 전체(스토리·대사·주석 제외)에 옛 말이 없다', () => {
    const out: [string, string][] = [];
    for (const f of filesOf('src')) {
      if (/\/(story|art\/rig)\//.test(f)) continue;
      if (f.endsWith('.json')) jsonTexts(JSON.parse(read(f)), f, out);
      else if (f.endsWith('.ts')) tsTexts(f, out);
    }
    expect(out.length).toBeGreaterThan(1000);
    expect(out.filter(([, t]) => BANNED.test(t) && !NAMES.has(t))).toEqual([]);
  });
});

interface Frame { t: number; cells: string; hidden: number; chains: string[] }
interface Name { name: string; cut: boolean; over: number; gap: number; w: number }
const M = JSON.parse(read('docs/captures/c987/measure.json')) as {
  frames: Record<string, { start: { frames: number; early: number; reveal: number[] } } & Record<'spawn' | 'use' | 'pull' | 'useNext', Frame[]>>;
  hud: Record<string, Name[]> & Record<string, { hud: string; foot: string }>;
};
const FACTIONS = ['hollow', 'shinigami'];

describe('② 왼쪽 위 상태창 = 진화체 이름 · n단계', () => {
  it('상태창은 진화체 이름, 발밑은 캐릭터 이름', () => {
    const room = read('src/ui/roomView.ts');
    expect(room).toContain('hudNameLine(statusFormTag(save),');
    expect(room).toContain('const footName = statusNameTag(save);');
    expect(M.hud['hollow-real']).toEqual({ hud: '외팔형 아쥬커스 · 3단계', foot: '백련' });
    expect(M.hud['shinigami-real']).toEqual({ hud: '영술원 학생 · 2단계', foot: '백련' });
  });
  it.each(FACTIONS)('%s: 모든 진화체·초월자 이름이 잘리지 않고 상자 안', (f) => {
    const rows = M.hud[f] as Name[];
    expect(rows.length).toBeGreaterThan(30);
    expect(rows.filter((r) => r.cut || r.over > 0)).toEqual([]);
  });
});

describe('③ 체인 판·이름표 = 블록과 같은 프레임', () => {
  it('기다림·잔상 없음 (코드)', () => {
    const v = uiSource('battleView');
    expect(v).not.toContain('settleUntil');
    expect(read('src/ui/battle/tray.ts')).not.toContain('cloneNode'); // 쓴 체인 판을 복제해 남기던 것
    expect(v.indexOf('node = makeBlock(b);')).toBeLessThan(v.indexOf('const shownTray =')); // 칸을 먼저, 판을 나중에 (같은 그리기 안)
    for (const f of ['src/ui/bha/v2/bha.css', 'src/ui/bha/battle-c281.css', 'src/ui/bha/components/components.css']) expect(read(f), f).not.toContain('bha-run-fire');
  });
  it.each(FACTIONS)('%s 실측: 블록이 바뀐 그 프레임에 판도 바뀐다 (늦은 프레임 0 · 먼저 뜬 프레임 0)', (f) => {
    const m = M.frames[f]!;
    expect(m.start.reveal).toEqual([0, 1, 2, 3]);
    expect(m.start.early).toBe(0);
    // 한 줄 = 화면이 바뀐 프레임. 칸과 판이 다른 프레임에 바뀌면 줄이 늘어난다. hidden = 아직 투명한 블록
    const seq = (k: 'spawn' | 'use' | 'pull' | 'useNext') => m[k].map((r) => `${r.cells.replace(/-/g, '')}:${r.chains.join(',')}:${r.hidden}`);
    expect(seq('spawn')).toEqual(['aa:1+2 체인2:0']);
    expect(seq('use')).toEqual(['aa:1+2 체인2:0', '::0']);
    expect(seq('pull')).toEqual(['aba::0', 'aa:1+2 체인2:0']);
    expect(seq('useNext')).toEqual(['bbaaa:1+3 체인3,4+2 체인2:0', 'bb:1+2 체인2:0']);
  });
});
