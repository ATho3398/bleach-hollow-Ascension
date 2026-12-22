// C.918 (GDD 13-8·13-2 v6.634): 튜토리얼 대사 원본 = src/data/tutorial/lines.json 한 파일 (사용자가 GitHub 웹에서 text 만 고침) · 새 게임 첫 진입 네루 환영 인사
// 이 시험이 lines.json 수정의 안전망이다 — 빈 text·중복 id·없는 id 참조·안 쓰는 줄이면 실패해 배포(CI)가 멈춘다.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FACTIONS } from '../src/data/factions';
import { GUIDES, HOME_INTRO, RECOVER_SCENES, SCRIPT_SCENES, TUTORIAL_SCENES, TUTORIAL_WOUND, guideVars, helpVars, renderHelpText } from '../src/data/help';
import { TUTORIAL_LINES, USED_LINE_IDS, parseTutorialLines, tutorialLine } from '../src/data/tutorial';
import raw from '../src/data/tutorial/lines.json';
import { uiSource } from './helpers/uiSource';

const read = (p: string) => readFileSync(p, 'utf8');

describe('lines.json 스키마 검사', () => {
  it('실제 파일은 통과: 줄마다 id·when·text, id 겹침 없음', () => {
    expect(TUTORIAL_LINES.length).toBeGreaterThan(150);
    expect(new Set(TUTORIAL_LINES.map((l) => l.id)).size).toBe(TUTORIAL_LINES.length);
    for (const l of TUTORIAL_LINES) {
      expect(l.text.trim(), l.id).not.toBe('');
      expect(l.when.trim(), l.id).not.toBe('');
    }
  });
  it('빈 text · 빈 id · 중복 id · 빈 when · lines 없음 = 던진다', () => {
    const ok = { id: 'a.title', when: '어딘가', text: '안녕해유!' };
    expect(() => parseTutorialLines({ lines: [ok, { ...ok, id: 'a.body', text: '' }] })).toThrow(/text/);
    expect(() => parseTutorialLines({ lines: [ok, { ...ok, id: 'a.body', text: '   ' }] })).toThrow(/text/);
    expect(() => parseTutorialLines({ lines: [ok, { ...ok }] })).toThrow(/겹친다/);
    expect(() => parseTutorialLines({ lines: [{ ...ok, id: '' }] })).toThrow(/id/);
    expect(() => parseTutorialLines({ lines: [{ ...ok, when: '' }] })).toThrow(/when/);
    expect(() => parseTutorialLines({})).toThrow(/lines/);
    expect(parseTutorialLines({ lines: [ok] })).toEqual([ok]);
  });
  it('없는 id 를 읽으면 던진다 (빈 카드가 조용히 뜨지 않게)', () => {
    expect(() => tutorialLine('없는.줄.title')).toThrow(/lines\.json 에 없다/);
  });
  it('모든 줄을 어떤 카드가 쓴다 (id 를 잘못 고쳐 남은 줄이 없다)', () => {
    void [TUTORIAL_SCENES, SCRIPT_SCENES, RECOVER_SCENES, GUIDES, HOME_INTRO, TUTORIAL_WOUND];
    const unused = TUTORIAL_LINES.map((l) => l.id).filter((id) => !USED_LINE_IDS.has(id));
    expect(unused).toEqual([]);
  });
  it('배치 JSON(help/tutorial.json·guides.json)과 종족 설정에는 대사가 없다 — 글자는 lines.json 한 곳', () => {
    for (const p of ['src/data/help/tutorial.json', 'src/data/help/guides.json']) {
      const s = read(p);
      expect(s, p).not.toMatch(/"(title|body)":|"done": "[^@]/); // act.done = '@선택자'(배치)는 남는다
    }
    for (const f of ['hollow', 'shinigami']) expect(read(`src/data/factions/${f}.json`)).not.toContain('tutorialWound');
  });
  it('두 종족 모두 모든 장면에 제목·본문이 채워진다', () => {
    const all = [...TUTORIAL_SCENES, ...Object.values(SCRIPT_SCENES), ...RECOVER_SCENES, ...Object.values(GUIDES).flat(), HOME_INTRO.welcome, HOME_INTRO.intro, ...HOME_INTRO.items, HOME_INTRO.last, ...TUTORIAL_WOUND];
    for (const sc of all) {
      expect(sc.title.length).toBeGreaterThan(0);
      expect(sc.body.length).toBeGreaterThan(0);
    }
  });
  it('순서 = 게임 순서: 맨 앞 환영 인사 → 홈 안내 → 첫 모험', () => {
    const ids = raw.lines.map((l) => l.id);
    expect(ids.slice(0, 3)).toEqual(['welcome.title', 'welcome.body', 'home.intro.title']);
    expect(ids.indexOf('first-run.walk.title')).toBeLessThan(ids.indexOf('battle-script.auto-intro.title'));
    expect(ids.indexOf('battle-script.chain-use.title')).toBeLessThan(ids.indexOf('first-absorb.absorb.title'));
    expect(ids.indexOf('wound.1.title')).toBeLessThan(ids.indexOf('recover.dying.title'));
    expect(raw.provisional).toBe(true);
  });
});

describe('네루 환영 인사 (새 게임 첫 진입)', () => {
  it('문구: 만나서 반갑다는 인사, 네루 말투, 줄 2~3개, 자리표시자가 두 종족 모두 채워진다', () => {
    expect(HOME_INTRO.welcome.targets).toEqual([]);
    const body = tutorialLine('welcome.body');
    expect(body).toContain('반가워유');
    expect(body.split('\n').length).toBeGreaterThanOrEqual(2);
    expect(body.split('\n').length).toBeLessThanOrEqual(3);
    for (const f of FACTIONS) {
      const out = renderHelpText(body, { ...helpVars(f), ...guideVars(f) });
      expect(out).not.toMatch(/[{}]/);
      expect(out).toContain(f.nestName);
    }
  });
  it('첫 진입 홈 안내(runHomeIntro)에만 맨 앞에 붙고, 도움말 다시 보기에는 없다 · 화면 배치는 기존 안내 카드 그대로', () => {
    const app = uiSource('app');
    const run = app.slice(app.indexOf('function runHomeIntro('), app.indexOf('/** 해금 안내 카드 순서'));
    expect(run).toContain("[{ id: 'welcome', ...HOME_INTRO.welcome }, ...intro.scenes]");
    expect(run).toContain("if (!guidePending(s.help, 'home-intro') || !firstRunPending(s)) return false;"); // 이미 진행한 세이브엔 안 뜬다
    const replay = app.slice(app.indexOf("label: '홈 안내'"), app.indexOf("label: '홈 안내'") + 400);
    expect(replay).not.toContain('welcome');
    expect(run).toContain('tutorialOverlay(faction, {'); // 새 배치 없이 같은 카드 틀
  });
});

describe('고치는 법 문서', () => {
  it('docs/tutorial-lines.md: 파일 링크·고치는 순서·대사 전체 표(모든 id)', () => {
    const doc = read('docs/tutorial-lines.md');
    expect(doc).toContain('https://github.com/atho3398/bleach-hollow-Ascension/blob/main/src/data/tutorial/lines.json');
    expect(doc).toContain('Commit changes');
    for (const l of TUTORIAL_LINES) expect(doc, l.id).toContain(`\`${l.id}\``);
  });
});
