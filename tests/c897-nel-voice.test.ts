// C.897 (GDD 14절 v6.610): 정보 설명 문구 = 네루 말투. 자리표시자 뒤 '(이)에유' 받침 처리 · 두 종족 모든 튜토리얼·첫 안내 문장 점검 · 화자 데이터
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FACTIONS } from '../src/data/factions';
import { GUIDES, HOME_INTRO, TUTORIAL_SCENES, TUTORIAL_SPEAKER, TUTORIAL_WOUND, guideVars, helpVars, renderHelpText } from '../src/data/help';
import { TUTORIAL_LINES } from '../src/data/tutorial';
import { fixParticles } from '../src/engine/josa';

/** C.918: 튜토리얼·첫 안내 대사 전부 = lines.json 한 파일 (환영 인사·치명상 카드·따라 하기 단계 포함) */
function allTexts(): string[] {
  return TUTORIAL_LINES.map((l) => l.text);
}
/** 받침 번호 (0 = 받침 없음) */
const jong = (ch: string) => (ch.charCodeAt(0) - 0xac00) % 28;

describe('C.897 네루 말투 문구', () => {
  it('(이)에유 = 앞 글자 받침으로 이에유/예유', () => {
    expect(fixParticles('여기가 바로 둥지(이)에유!')).toBe('여기가 바로 둥지예유!');
    expect(fixParticles('첫 포식(이)에유!')).toBe('첫 포식이에유!');
    expect(fixParticles('첫 흡수(이)에요')).toBe('첫 흡수예요');
    expect(fixParticles('여기가 {x}(이)다')).toBe('여기가 {x}(이)다'); // 한글 아닌 앞 글자는 그대로
  });

  it.each(FACTIONS.map((f) => [f.id, f] as const))('%s: 모든 문장에 자리표시자·두 가지 표기 조사가 남지 않고, 받침 없는 글자 뒤 "이에유"가 없다', (_id, f) => {
    const vars = {
      ...helpVars(f), ...guideVars(f),
      // 앱·전투 화면이 넣는 값 (battleView scriptVars · app 회복/홈 안내 vars)
      libName: f.liberation.baseName, libFullName: f.liberation.name, ascName: f.ascension.name,
      chestName: '상자', spaName: '온천', fullnessNow: '50', foodName: '고기', careNames: '먹이·쓰다듬기',
      outsideName: '밖으로', worldName: '월드맵', adventureName: '모험', // C.918: 홈 안내 따라 하기 단계(app homeIntroScenes vars)도 검사
    };
    let n = 0;
    for (const s of allTexts()) {
      const out = renderHelpText(s, vars);
      n++;
      expect(out, s).not.toMatch(/[{}]/);
      expect(out, out).not.toMatch(/[가-힣0-9](이\(가\)|을\(를\)|은\(는\)|과\(와\)|\(으\)로|\(이\))/);
      for (const m of out.matchAll(/([가-힣])이에유/g)) expect(jong(m[1]!), out).not.toBe(0);
    }
    expect(n).toBeGreaterThan(120);
  });

  it('네루 말투 반영 확인 (대표 문장)', () => {
    expect(TUTORIAL_SCENES[0]!.title).toBe('블록 바를 톡 눌러유!');
    expect(GUIDES['first-absorb'][5]!.title).toBe('첫 {absorbActionName}(이)에유!');
    expect(HOME_INTRO.last.body).toBe('자아~~! 이제 모험을 떠나 봐유!');
    expect(TUTORIAL_WOUND[0]!.title).toBe('겨우 이겼어유~~!');
  });

  it('화자 = 네루 (데이터, 종족 무관) · 카드에 얼굴 칸', () => {
    expect(TUTORIAL_SPEAKER).toEqual({ id: 'nel', name: '네루', art: 'npc-nel' });
    const src = readFileSync('src/ui/tutorialOverlay.ts', 'utf8');
    expect(src).toContain('bha-tut__speaker');
    expect(src).not.toMatch(/faction\.id === '|=== 'hollow'|=== 'shinigami'/);
    const css = readFileSync('src/ui/bha/screens/screens.css', 'utf8');
    // C.923: 얼굴 = 테두리 칸 없이 그림만, 원본 59×64 의 정수 2배 (옛 48px 테두리 칸 var(--bha-line-2))
    expect(css).toMatch(/\.bha-tut__face \{ width: 118px; height: 128px; \}/);
    expect(css).toMatch(/\.bha-tut__faceimg \{[^}]*image-rendering: pixelated/);
  });
});
