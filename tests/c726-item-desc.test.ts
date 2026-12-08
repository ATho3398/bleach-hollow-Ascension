// C.726 (GDD 14-6 v6.456): 물건 설명 = "무엇인지 + 어디에 쓰는지" 명사형 한 줄 — 사용자 2026-12-08 "영옥 … '고급 아이템을 구매할 수 있는 유료 재화'로 설명 바꿔"
import { describe, expect, it } from 'vitest';
import blurbs from '../src/data/shop/blurbs.json';
import { getFaction } from '../src/data/factions';
import { JADE_DESC } from '../src/data/economy';
import { MATERIAL_DESC, materialDesc, getMaterial } from '../src/data/materials';
import { newSaveData } from '../src/game';
import { inventoryOf } from '../src/inventory';
import { rewardItemOf } from '../src/ui/rewardItems';

const NOUN_END = /(재화|재료|입장권|각인석|설계도|약|소모품|초기화권|책|뽑기|확장권|특성|장비|특식|마리)$/;

describe('C.726 물건 설명 한 줄', () => {
  it('영옥 = 사용자 문구 그대로', () => {
    expect(JADE_DESC).toBe('고급 아이템을 구매할 수 있는 유료 재화');
    expect(rewardItemOf(getFaction('hollow'), null, { kind: 'jade', n: 1 }).desc).toBe(JADE_DESC);
    expect(rewardItemOf(getFaction('hollow'), null, { kind: 'jade', n: 1 }).effect).toBeUndefined(); // C.728: '효과' 줄 머리 없이 설명만
  });
  it('재화·재료·붕옥 재료 보상 칸: 설명이 비지 않고 명사형(서술 \'~다\' 없음), 종족 무기 이름은 종족 설정에서', () => {
    for (const fid of ['hollow', 'shinigami']) {
      const f = getFaction(fid);
      const specs = [{ kind: 'gold', n: 1 }, { kind: 'jade', n: 1 }, { kind: 'refine', n: 1 }, { kind: 'ticket', n: 1 }, { kind: 'hogyoku', id: 'soul', n: 1 }, { kind: 'item', id: 'mat-steel', n: 1 }] as const;
      for (const s of specs) {
        const e = rewardItemOf(f, null, s).desc ?? '';
        expect(e, s.kind).toMatch(NOUN_END);
        expect(e).not.toMatch(/다\.?$/);
      }
      expect(rewardItemOf(f, null, { kind: 'refine', n: 1 }).desc).toContain(f.weaponName);
    }
  });
  it('재료 설명 = 쓰는 곳(대장장이·전설 강화), 호박은 앞에 구분 말', () => {
    expect(MATERIAL_DESC).toBe('대장장이 장비 제작과 전설 장비 강화에 쓰는 재료');
    expect(materialDesc(getMaterial('mat-amber')!)).toBe(`보석 · ${MATERIAL_DESC}`);
  });
  it('가방: 제련석·수련권 상세가 빈 줄이 아니다', () => {
    const s = newSaveData('hollow', 1);
    s.shared.refineStones = 3;
    s.training.tickets = 2;
    const inv = inventoryOf(s, getFaction('hollow'));
    expect(inv.find((e) => e.id === 'refine-stone')?.detail).toMatch(/재료$/);
    expect(inv.find((e) => e.id === 'training-ticket')?.detail).toBe('수련 한 판을 시작할 때 1장 쓰는 입장권');
  });
  it('상점 종류 한 줄(blurbs kind): \'~한다\' 서술 없음', () => {
    for (const [k, m] of Object.entries((blurbs as { kind: Record<string, Record<string, string>> }).kind)) {
      if (k === 'food') continue; // 음식 = 효과 줄
      for (const v of Object.values(m)) expect(v, k).not.toMatch(/(는|은|ㄴ)?다\.?$/);
    }
  });
});
