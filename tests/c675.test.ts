// C.675 (GDD 10-4·14 v6.402, 사용자 2026-12-07 "화면 전체를 잠금표시 해놓고, 아쥬커스 진화 후 해방 일케 해야지 … 무기랑 장비 같은 알림인데 알림크기다른거 장난치냐"): 잠김 화면 공용
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { getFaction } from '../src/data/factions';
import { FEATURE_IDS, unlockLockText } from '../src/engine/unlocks';
import { gateHint } from '../src/unlockGate';
import { uiSource } from './helpers/uiSource';

const read = (p: string) => readFileSync(p, 'utf8');
const H = getFaction('hollow');
const S = getFaction('shinigami');

describe('잠김 한 줄 꼴 = 해금 표에서', () => {
  it('단계 = "<단계> 진화 후 해방" · 해방 클리어 = "<해방> 클리어 후 해방" · 환생 = "첫 환생 후 해방"', () => {
    expect(unlockLockText(H, 'gear')).toBe('아쥬커스 진화 후 해방');
    expect(unlockLockText(H, 'weapon')).toBe('바스트로데 진화 후 해방');
    expect(unlockLockText(H, 'tiles')).toBe('길리안 진화 후 해방');
    expect(unlockLockText(H, 'accessory')).toBe(`${H.ascension.name} 클리어 후 해방`);
    expect(unlockLockText(S, 'smith')).toBe(`${S.ascension.name} 클리어 후 해방`);
    expect(unlockLockText(H, 'pet')).toBe('첫 환생 후 해방');
    expect(unlockLockText(S, 'gear')).toBe(`${S.tierNames[2]} 진화 후 해방`);
    for (const id of FEATURE_IDS) for (const f of [H, S]) {
      expect(gateHint(f, id)).toBe(unlockLockText(f, id));
      expect(unlockLockText(f, id)).toMatch(/ 후 해방$/);
    }
  });
});

describe('잠김 화면 공용 컴포넌트', () => {
  it('가방 장비·무기·타일 탭 · 소모품 잠긴 분류 · 상점 탭 · 번호 쟁탈전 = featureLockScreen 하나', () => {
    const lcd = uiSource('lcdScreens');
    expect(lcd).toContain("const lockId = chestUi.tab === 'weapon' && !gateOpen(save, 'weapon') ? 'weapon' as const : chestUi.tab === 'gear' && !gateOpen(save, 'gear') ? 'gear' as const : chestUi.tab === 'pet' && !gateOpen(save, 'pet') ? 'pet' as const : null;"); // C.793 펫 탭
    expect(lcd).toContain("featureLockScreen(faction, 'tiles')");
    expect(lcd).toContain('featureLockScreen(faction, gate!)');
    expect(lcd).not.toContain("aside: h('span', 'bha-chip', '잠김')");
    expect(read('src/ui/shopView.ts')).toContain('featureLockScreen(faction, tabLock)');
    expect(read('src/ui/rankView.ts')).toContain("featureLockScreen(faction, 'rankBattle')");
    const css = read('src/ui/bha/screens-lcd.css');
    expect(css).toContain('.bha-lockscreen {');
  });
});
