// C.412 (GDD 243장 1·2·3): 붕옥 등장 = 스토리 전부 클리어(C.734 → 스토리 모험 3챕터 보스 첫 처치)(두 번째 트랙 같은 순간) · 상점 타일·전투 소모품 해금 판정 · 장비 해금 때 낡은 장비 3종
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { FACTIONS, getFaction } from '../src/data/factions';
import { STARTER_GEAR } from '../src/data/gear';
import { GUIDES } from '../src/data/help';
import { guidePending } from '../src/engine/tutorial';
import { checkTrackOpen, checkUnlocks, migrateSave, newSaveData, SAVE_FORMAT_VERSION, SAVE_MIGRATIONS, chapterBossCleared, type SaveData } from '../src/game';
import { gearName } from '../src/inventory';
import { goldGate, goldRows } from '../src/shop';
import { getGoldItem } from '../src/data/shop';
import { clearStory } from './helpers/storyClear';
import { useLegacyMigrations } from './helpers/legacyGate';

// C.446: 게임은 형식 87 미만을 열지 않는다(MIN_LOADABLE_SAVE_FORMAT 87) — 이 파일의 옛 형식 마이그레이션 시험 동안만 문턱을 내린다
useLegacyMigrations();

describe('243장 1 붕옥 등장 = 스토리 모험 3챕터 보스 첫 처치 (C.734 — 옛 스토리 전부 클리어)', () => {
  it('2챕터까지만 깼으면 아니다 · 3챕터 마지막 스테이지를 깨면 붕옥 탭·등장 컷·두 번째 트랙이 한 번에 (두 종족)', () => {
    for (const f of FACTIONS) {
      const s = newSaveData(f.id, 1);
      s.evolution.tierIndex = 3;
      clearStory(s, f.id, 2);
      expect(chapterBossCleared(s, 3, f.id)).toBe(false);
      expect(checkTrackOpen(s, 5)).toBeNull();
      expect(s.hogyoku.tabOpen).toBe(false);
      clearStory(s);
      expect(chapterBossCleared(s, 3, f.id)).toBe(true);
      const opened = checkTrackOpen(s, 6);
      expect(opened).not.toBeNull();
      expect(opened).not.toBe(f.id);
      expect(s.hogyoku).toMatchObject({ tabOpen: true, tabNotice: true, appearedAt: 6 });
      expect(guidePending(s.help, 'hogyoku-appear')).toBe(true);
      expect(s.slotLog.trackOpens).toEqual([{ at: 6, factionId: opened, byFactionId: f.id }]);
    }
  });

  it('옛 openTierIndex 는 없다 — 마지막 단계 진화만으로는 트랙이 안 열린다', () => {
    expect('openTierIndex' in BALANCE.provisional.twoTrack).toBe(false);
    const s = newSaveData('hollow', 1);
    s.evolution.tierIndex = 3;
    s.rebirth.count = 2;
    expect(checkTrackOpen(s, 2)).toBeNull();
    expect(s.otherTracks).toHaveLength(0);
  });

  it('옛 세이브에서 이미 열린 두 번째 트랙·붕옥 탭은 닫지 않는다 (77 → 78: 열린 붕옥 등장 시각 0)', () => {
    const s = newSaveData('hollow', 1);
    s.hogyoku.tabOpen = true;
    const raw = JSON.parse(JSON.stringify(s)) as SaveData & { meta: { format: number } };
    raw.meta.format = 77;
    delete (raw.hogyoku as Partial<SaveData['hogyoku']>).appearedAt;
    expect(SAVE_FORMAT_VERSION).toBe(151) // C.919 형식 142 (옛 141) // C.915 형식 141; // C.820 형식 135 (옛 134) // C.798 형식 134 (옛 133) // C.792 형式 132 (옛 131) // C.777 형식 131 (옛 130) // C.767 형식 130 (옛 129) // C.755 형식 129 (옛 128) // C.751 형식 128 (옛 127) // C.748 형식 127 (옛 126) // C.738 형식 126 (옛 125) // C.732 형식 124 (옛 123) // C.731 형식 123 (옛 122) // 코딩 F 형식 122 (옛 121) // C.702 형식 121 (옛 120) // C.680 형식 118 (옛 117) // C.663 형식 116 (옛 115) // C.661 형식 115 (옛 114) // C.659 형식 114 (옛 113) // C.657 형식 113 (옛 112) // C.650 형식 112 (옛 111) // C.648 형식 111 (옛 110) // C.618 형식 109 (옛 108) // C.609 형식 108 (옛 107) // C.597 형식 106 (옛 105)
    expect(typeof SAVE_MIGRATIONS[77]).toBe('function');
    const m = migrateSave(raw)!;
    expect(m.hogyoku.tabOpen).toBe(true);
    expect(m.hogyoku.appearedAt).toBe(0);
    const fresh = migrateSave({ ...JSON.parse(JSON.stringify(newSaveData('hollow', 1))), meta: { ...s.meta, format: 77 } })!;
    expect(fresh.hogyoku.appearedAt).toBeNull();
  });

  it('등장 컷 문구 · 붕옥 아이콘을 가리킨다 (C.854 따라 하기: 붕옥을 직접 눌러 화면 열기 → 개발 칸)', () => {
    const sc = GUIDES['hogyoku-appear'];
    expect(sc.map((x) => x.id)).toEqual(['appear', 'track', 'tab', 'develop']);
    expect(sc[0]!.stages![0]!.targets).toContain('@.bha-prop--hogyoku');
    expect(sc[2]!.act!.done).toBe('@.bha-hogyoku-main');
  });
});

describe('243장 2 상점 해금 판정', () => {
  const H = getFaction('hollow');
  it('타일 뽑기·희귀 타일·배치 칸 = 타일 해금 · 전투 전용 소모품 = 전투 소모품 해금 · 회복 물건은 처음부터', () => {
    expect(goldGate(getGoldItem('tile-draw')!)).toBe('tiles');
    expect(goldGate(getGoldItem('deck-slot')!)).toBe('tiles');
    expect(goldGate(getGoldItem('battle-haste')!)).toBe('battleItem');
    expect(goldGate(getGoldItem('heal-patch')!)).toBeNull();
    expect(goldGate(getGoldItem('battle-potion')!)).toBeNull(); // 회복 물건(가방 '약' 칸)
    const s = newSaveData('hollow', 1);
    s.shared.tradeCoins = 99999;
    const row = (id: string) => goldRows(s, H).find((r) => r.id === id)!;
    expect(row('battle-haste')).toMatchObject({ canBuy: false, lock: '길리안 진화 후 해방' }); // C.518: 전투 소모품 해금 3단계 → 2단계
    expect(goldRows(s, H).find((r) => r.id === 'deck-slot')).toBeUndefined(); // C.611: 타일 배치 칸 판매 중지 (옛 canBuy false → 타일 해금 뒤 true)
    expect(goldRows(s, H).find((r) => r.id === 'heal-patch')).toBeUndefined(); // C.664: 회복 물건은 우라하라 전용
    s.shared.unlocks.battleItem = 0;
    s.shared.unlocks.tiles = 0;
    expect(row('battle-haste').canBuy).toBe(true);
  });
});

describe('243장 3 장비 해금 때 낡은 장비 3종', () => {
  it('3단계에 닿는 순간 낡은 방어구 노멀 1개 (종족 공통 이름 — C.583 낡은 무기 없음, C.657 낡은 신발 없음) · 런 로그 source unlock · 한 번만', () => {
    expect(STARTER_GEAR.map((g) => g.name)).toEqual(['낡은 방어구']);
    for (const f of FACTIONS) {
      const s = newSaveData(f.id, 1);
      s.evolution.tierIndex = 2;
      expect(checkUnlocks(s, 10)).toContain('gear');
      const items = s.shared.gear.items;
      expect(items.map((i) => [i.kind, i.grade, i.name])).toEqual([['armor', 'normal', '낡은 방어구']]);
      expect(items.every((i) => Object.keys(i.stats).length > 0)).toBe(true);
      expect(Object.values(s.shared.gear.equipped).every((v) => v === null)).toBe(true); // 착용은 안내 카드에서 직접
      expect(gearName(items[0]!, getFaction(f.id))).toBe('낡은 방어구');
      expect(s.runLog.gear.map((g) => g.source)).toEqual(['unlock']);
      checkUnlocks(s, 11);
      expect(s.shared.gear.items).toHaveLength(1);
    }
  });
  it('이름은 저장·불러오기로 남는다', () => {
    const s = newSaveData('hollow', 1);
    s.evolution.tierIndex = 2;
    checkUnlocks(s, 1);
    const back = migrateSave(JSON.parse(JSON.stringify(s)))!;
    expect(back.shared.gear.items.map((i) => i.name)).toEqual(['낡은 방어구']);
  });
});
