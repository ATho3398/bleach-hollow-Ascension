// C.242 (GDD 165장): 방 수련장 삭제 · 능력치 ⓘ 설명 = 능력치마다 한 줄
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { statInfoLines } from '../src/data/help/statText';
import { FACTIONS } from '../src/data/factions';
import { GLOSSARY } from '../src/data/help';
import { uiSource } from './helpers/uiSource';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('165장 2 능력치 ⓘ 문구', () => {
  it('사신: 사용자 말투 그대로 12줄(C.446 능력치 7종)', () => {
    const sh = FACTIONS.find((f) => f.id === 'shinigami')!;
    expect(statInfoLines(sh, { basic: '50%', block: '50%' })).toEqual([
      '체력 = 최대 체력',
      '힘 = 일반 공격 피해 관련',
      '지능 = 블록 공격 피해 관련',
      '방어 = 받는 물리 피해 배율 — 적 힘 ÷ 내 방어. ×1.00 = 지금 단계 권장 적 기준, 두 배면 ×0.50', // GDD 245장 4
      '정신력 = 받는 특수 피해 배율 — 적 지능 ÷ 내 정신력. ×1.00 = 지금 단계 권장 적 기준, 두 배면 ×0.50',
      "공격속도 = 일반 공격 간격 — 'n초에 1번' = 장비·특성까지 넣은 지금 간격(n초마다 한 대), 능력치만으론 0.5초에 1번까지 · 장비·특성까지 다 써도 0.3초에 1번이 끝", // C.576: 예시 숫자 뺌 · C.646 두 단계
      "블록속도 = 블록 생성 간격 — 'n초에 1개' = 장비·특성까지 넣은 지금 간격(n초마다 블록 하나), 능력치만으론 1.7초에 1개까지(흡수 0칸 몸) · 다 써도 1초에 1개가 끝",
      // C.672 (GDD 7-3 v6.399): 증가 데미지·추가 데미지 · 치명타 확률 한 줄(일반 공격·블록)
      '증가 데미지 = 내가 때리는 1대의 피해가 커지는 몫 (일반 공격·블록 따로)',
      '추가 데미지 = 1대 때릴 때마다 그 피해의 n% 만큼 피해가 하나 더 들어간다 (일반 공격·블록 따로)',
      '치명타 확률 = 치명타로 터질 확률 (일반 공격 최대 50% · 블록 최대 50%)',
      '치명타 데미지 = 치명타가 터지면 들어가는 피해 배율',
      '속성 피해 = 그 속성 공격 피해 관련',
      '값 옆 굵은 +숫자 = 노력치, 괄호 (+숫자) = 환생 계승',
    ]);
  });
  it('두 종족 모두 이상한 말 없음 (기본 n%·맞선다·괄호 부연·머리 줄)', () => {
    for (const f of FACTIONS) {
      const t = statInfoLines(f, { basic: '50%', block: '50%' }).join('\n');
      expect(t).not.toMatch(/기본 \d|맞선다|따라간다|콤보|기본 공격 블록/);
      expect(t.split('\n')).toHaveLength(13); // C.672: 13줄
    }
  });
  it('상태 화면 ⓘ = statInfoLines 목록 하나(머리 줄 없음), 종족 분기 없음', () => {
    const lcd = uiSource('lcdScreens');
    expect(lcd).toContain("const infoLines = () => statInfoLines(faction, { basic: pctText(cc.basicMax), block: pctText(cc.blockMax) });"); // C.672
    expect(lcd).toContain("infoTip('능력치', infoLines)");
    expect(read('src/data/help/statText.ts')).not.toMatch(/'hollow'|'shinigami'/);
  });
  it('도움말 능력치도 같은 문구', () => {
    const t = GLOSSARY.find((x) => x.id === 'stats')!.body;
    for (const s of ['**{stat.hp}**: 최대 체력', '일반 공격 피해 관련', '블록 공격 피해 관련', '받는 일반 공격 피해 관련', '받는 블록 공격 피해 관련', '일반 공격 빠르기 관련', '값 옆 굵은 +숫자 = 노력치'])
      expect(t).toContain(s);
    expect(t).not.toContain('확률 기본');
  });
});

describe('165장 1 방 수련장 없음', () => {
  it('두 종족 방 화면은 altar 를 건너뛴다(종족 분기 없이 공통)', () => {
    const rv = read('src/ui/roomView.ts');
    expect(rv).toContain("if (p === 'rank') continue;"); // C.394 (GDD 241-C 3): 방 = 수련장, rank 는 월드맵
    expect(rv).not.toMatch(/'hollow'|'shinigami'/);
  });
  it('월드맵 수련장 그림 폴백 = 짚인형 유지', () => {
    expect(read('src/ui/worldMapView.ts')).toContain("rank: 'prop.rank'"); // C.394: 월드맵 그 자리 = 번호 쟁탈전·진급 시험
  });
});
