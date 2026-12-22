// C.144 펫 시스템 (GDD 90장, 가칭·provisional): 데이터·친밀도·효과·얻는 법·보관함·세이브·런 로그
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { getFaction } from '../src/data/factions';
import { PET_IDS, PET_POOL_IDS, PETS, getPet } from '../src/data/pets';
import { ITEM_CATEGORIES, getWandererItem } from '../src/data/shop';
import { advance, chooseRelease, createExpedition, finishBattle, finishRest, playExpedition, startBattle, type ExpeditionState, type StepEvent } from '../src/engine/expedition';
import { addPetLaps, affinityMult, affinityOf, carriedPet, grantPet, newPetState, nextAffinityLaps, petBonus, pickNewPet, sanitizePets, setActivePet } from '../src/engine/pet';
import { wandererMeetChance } from '../src/engine/wanderer';
import { checkUnlocks, migrateSave, newSaveData, performEvolution, recordExpedition, settleIdle, SAVE_FORMAT_VERSION, MIN_LOADABLE_SAVE_FORMAT, type SaveData } from '../src/game';
import { buyWandererItem, wandererRows } from '../src/shop';
import { choosePet, inventoryOf, petEffectText, petNoticeOf } from '../src/inventory';
import { useLegacyMigrations } from './helpers/legacyGate';

// C.446: 게임은 형식 87 미만을 열지 않는다(MIN_LOADABLE_SAVE_FORMAT 87) — 이 파일의 옛 형식 마이그레이션 시험 동안만 문턱을 내린다
useLegacyMigrations();

const H = getFaction('hollow');
const S = getFaction('shinigami');
const PX = BALANCE.provisional.pets;
const HOUR = 3_600_000;

function exp0(seed: number, pet: { id: string; level: number } | null, extra: Partial<Parameters<typeof createExpedition>[0]> = {}): ExpeditionState {
  return createExpedition({ factionId: 'hollow', seed, hunger: 0, condition: 80, deck: ['prey-nest-a', 'elite-den-a'], pet, ...extra });
}

/** 첫 바퀴 끝까지 걷는다 (전투는 이긴 것으로, 흡수는 놓아줌). 바퀴 끝 사건을 돌려준다 */
function toLapEnd(e: ExpeditionState): StepEvent | null {
  for (let i = 0; i < 200; i++) {
    if (e.phase === 'battle') {
      const b = startBattle(e);
      b.status = 'won';
      finishBattle(e, b);
    } else if (e.phase === 'absorb') chooseRelease(e);
    else if (e.phase === 'rest') finishRest(e);
    else if (e.phase !== 'moving') return null;
    else {
      const ev = advance(e);
      if (ev?.kind === 'lap-complete') return ev;
    }
  }
  return null;
}

/** 원정 하나를 laps 바퀴 마치고 귀환한 상태로 */
function ended(save: SaveData, laps: number, extra: Partial<ExpeditionState> = {}): ExpeditionState {
  const exp = createExpedition({ factionId: save.factionId, seed: 7, hunger: 20, condition: 80, deck: [], build: save.build, evolution: save.evolution });
  Object.assign(exp, { phase: 'ended', outcome: 'returned', endReason: 'returned', lapsCompleted: laps }, extra);
  return exp;
}

describe('90장 펫 데이터 (가칭)', () => {
  it('4종 · 효과 하나씩 · 그림 키 · 종족마다 이름만 다름(faction json)', () => {
    // C.482: 효과 미정 펫 7종이 뒤에 붙었다(pool false) — 얻는 길에 든 펫은 그대로 4종
    // C.569 (GDD 9-4 v6.256 모델 없는 펫 삭제): pet-belly·pet-guard 삭제, 사신은 pet-seek 도 없다(종족 설정 pets)
    // C.659 (GDD 9-4 v6.386): 옛 pet-gold(종족마다 까마귀/지옥나비 그림) → 까마귀(pet-gold)·지옥나비(pet-butterfly) 두 펫, 그림자 박쥐(pet-seek) 숨김
    expect(PET_POOL_IDS).toEqual(['pet-gold', 'pet-butterfly']);
    expect(PET_IDS.slice(0, 2)).toEqual(PET_POOL_IDS);
    expect(getPet('pet-gold')!.art).toBe('pet.bone-crow');
    expect(getPet('pet-butterfly')!.art).toBe('pet.hell-butterfly');
    for (const f of [H, S]) expect(PET_POOL_IDS.map((id) => f.petNames[id])).toEqual(['까마귀', '지옥나비']);
    expect(S.pets).not.toContain('pet-seek');
    expect(H.pets).not.toContain('pet-seek');
    expect(ITEM_CATEGORIES).toContain('pet');
  });

  it('친밀도 1~5 = 바퀴 10·30·60·100, 효과 ×(1+0.25×(친밀도−1)) → 5단계 2배', () => {
    expect([0, 9, 10, 29, 30, 59, 60, 99, 100, 500].map(affinityOf)).toEqual([1, 1, 2, 2, 3, 3, 4, 4, 5, 5]);
    expect([1, 2, 3, 4, 5].map(affinityMult)).toEqual([1, 1.25, 1.5, 1.75, 2]);
    expect(nextAffinityLaps(12)).toBe(30);
    expect(nextAffinityLaps(100)).toBeNull();
    expect(petBonus({ id: 'pet-kon', level: 1 }, 'reward')).toBeCloseTo(0.1); // C.659 옛 골드 +8% → 콘 모험 보상
    expect(petBonus({ id: 'pet-kon', level: 5 }, 'reward')).toBeCloseTo(0.2);
    expect(petBonus({ id: 'pet-gold', level: 5 }, 'seekTile')).toBe(0);
    expect(petBonus({ id: 'pet-seek', level: 1 }, 'seekWanderer')).toBeCloseTo(0.25);
    expect(petBonus({ id: 'pet-seek', level: 1 }, 'seekTile')).toBeCloseTo(0.1);
    expect(petBonus(null, 'reward')).toBe(0);
    expect(petEffectText('pet-guard', 1, { id: 'hollow', riskGaugeName: '리스크' })).toBe(''); // C.569 삭제된 펫
    expect(petEffectText('pet-seek', 3, { id: 'hollow', riskGaugeName: '리스크' })).toBe('우라하라 확률 +37.5% · 바퀴 끝 타일 +1장 15%');
  });

  it('상태: 여러 마리 보유 · 1마리만 데리고 다님 · 바퀴 누계로 친밀도 오름 · 정리', () => {
    const st = newPetState();
    expect(grantPet(st, 'pet-gold', 5)).toBe(true);
    expect(grantPet(st, 'pet-gold', 6)).toBe(false);
    expect(grantPet(st, 'pet-nope', 6)).toBe(false);
    grantPet(st, 'pet-butterfly', 7);
    expect(setActivePet(st, 'pet-soul')).toBe(false); // 안 가진 펫
    expect(setActivePet(st, 'pet-gold')).toBe(true);
    expect(carriedPet(st)).toEqual({ id: 'pet-gold', level: 1, up: { atk: 0, spd: 0, uniq: 0 } }); // C.650 강화 단계도 싣는다
    expect(addPetLaps(st, 'pet-gold', 9)).toBeNull();
    expect(addPetLaps(st, 'pet-gold', 25)).toEqual({ from: 1, to: 3 });
    expect(carriedPet(st)).toEqual({ id: 'pet-gold', level: 3, up: { atk: 0, spd: 0, uniq: 0 } });
    expect(pickNewPet(st, () => 0, H.pets)).toBeNull(); // 얻는 길 = 까마귀·지옥나비 — 둘 다 가졌다 (C.659)
    expect(pickNewPet(newPetState(), () => 0.99, S.pets)).toBe('pet-butterfly'); // 두 종족 같은 목록 (C.659)
    expect(sanitizePets({ owned: { 'pet-gold': { laps: -3, gotAt: 'x' }, bad: { laps: 1 } }, active: 'pet-seek', gifted: 1 })).toEqual({ owned: { 'pet-gold': { laps: 0, gotAt: 0, up: { atk: 0, spd: 0, uniq: 0 }, slots: [null, null, null] } }, active: null, active2: null, gifted: false, traits: [], spare: {}, traitSeq: 0, skin: null }); // C.650 강화·칸·특성·스킨
  });
});

describe('90장 효과 (원정)', () => {
  it('펫 없음 = 예전과 같은 원정 (기준 봇 · balance:check 가드)', () => {
    const a = playExpedition(exp0(11, null), { returnAfterLap: 3 });
    const b = playExpedition(createExpedition({ factionId: 'hollow', seed: 11, hunger: 0, condition: 80, deck: ['prey-nest-a', 'elite-den-a'] }), { returnAfterLap: 3 });
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it('pet-gold: 전투 골드 +8%(친밀도 배), pet-belly: 허기 오름 −15%', () => {
    const run = (pet: { id: string; level: number } | null) => {
      const e = exp0(23, pet);
      for (let i = 0; i < 200 && e.phase !== 'battle'; i++) advance(e);
      expect(e.phase).toBe('battle');
      const hunger0 = e.hunger;
      const b = startBattle(e);
      b.status = 'won';
      finishBattle(e, b);
      return { gold: e.goldLoot.at(-1)!.amount, hunger: e.hunger - hunger0, walk: hunger0 };
    };
    const base = run(null);
    // C.659: 옛 pet-gold 골드 +8% → 콘 모험 보상 +10%(친밀도 배), 까마귀는 골드 효과 없음
    expect(Math.abs(run({ id: 'pet-kon', level: 1 }).gold - base.gold * 1.1)).toBeLessThanOrEqual(1);
    expect(Math.abs(run({ id: 'pet-kon', level: 5 }).gold - base.gold * 1.2)).toBeLessThanOrEqual(1);
    expect(run({ id: 'pet-gold', level: 5 }).gold).toBe(base.gold);
    // C.569 (GDD 9-4 v6.256): pet-belly 삭제 — 옛 펫을 실어도 허기는 그대로(효과 없음)
    const belly = run({ id: 'pet-belly', level: 1 });
    expect(belly.hunger).toBeCloseTo(base.hunger, 6);
    expect(belly.walk).toBeCloseTo(base.walk, 6);
  });

  it('pet-guard 삭제 (C.569): 옛 펫을 실어도 전투 시작 보호막 없음', () => {
    const shieldOf = (pet: { id: string; level: number } | null) => {
      const e = exp0(23, pet);
      for (let i = 0; i < 200 && e.phase !== 'battle'; i++) advance(e);
      return e.pending!.params.startShieldFraction ?? 0;
    };
    expect(shieldOf(null)).toBe(0);
    expect(shieldOf({ id: 'pet-guard', level: 1 })).toBe(0);
    expect(shieldOf({ id: 'pet-guard', level: 5 })).toBe(0);
  });

  it('pet-seek: 우라하라 마주칠 확률 ×1.25 (C.549 칸마다), 바퀴 끝 타일 +1장 10% (따로 만든 난수 — 원정 난수 그대로)', () => {
    expect(wandererMeetChance(1, 1.25)).toBeCloseTo(0.0125);
    expect(wandererMeetChance(3, 1.25)).toBeCloseTo(0.0375);
    let extra = 0;
    for (let seed = 1; seed <= 400; seed++) {
      const ev = toLapEnd(exp0(seed, { id: 'pet-seek', level: 1 }, { deck: ['prey-nest-a'] }));
      if (ev?.kind === 'lap-complete' && ev.petTile) extra++;
    }
    expect(extra).toBeGreaterThan(20);
    expect(extra).toBeLessThan(70);
  });

  it('바퀴 끝 보상 펫 2%: petDrops 일 때만 굴린다, 튜토리얼은 없음', () => {
    let found = 0;
    for (let seed = 1; seed <= 1000; seed++) {
      const e = exp0(seed, null, { deck: [], petDrops: true });
      toLapEnd(e);
      found += e.petFinds!.length;
    }
    expect(found).toBeGreaterThan(5);
    expect(found).toBeLessThan(40);
    expect(exp0(1, { id: 'pet-gold', level: 1 }, { tutorial: true, petDrops: true }).pet).toBeUndefined();
    expect(exp0(1, null).petFinds).toBeUndefined();
  });
});

describe('90장 얻는 법 · 정산 · 런 로그', () => {
  it('귀환: 바퀴 끝 펫은 보관함에(이미 있으면 골드), 데리고 간 펫에 마친 바퀴 → 친밀도·런 로그', () => {
    const s = newSaveData('hollow', 1);
    grantPet(s.shared.pets, 'pet-gold', 1);
    expect(choosePet(s, 'pet-gold', 2)).toBe(true);
    const gold0 = s.shared.tradeCoins;
    recordExpedition(s, ended(s, 12, { pet: carriedPet(s.shared.pets), petDrops: true, petFinds: [{ petId: 'pet-butterfly', lap: 3 }, { petId: 'pet-gold', lap: 7 }] }), 100);
    expect(Object.keys(s.shared.pets.owned).sort()).toEqual(['pet-butterfly', 'pet-gold']);
    expect(s.shared.pets.owned['pet-gold']!.laps).toBe(12);
    expect(s.shared.tradeCoins - gold0).toBeGreaterThanOrEqual(PX.dupGold);
    expect(s.runLog.pets.map((r) => [r.kind, r.petId, r.source ?? r.level ?? r.gold ?? null])).toEqual([
      ['take', 'pet-gold', null], ['get', 'pet-butterfly', 'lap'], ['dupGold', 'pet-gold', PX.dupGold], ['level', 'pet-gold', 2],
    ]);
    expect(petNoticeOf(s.runLog.pets[1]!, H)!.title).toBe('새 펫: 지옥나비');
    expect(petNoticeOf(s.runLog.pets[0]!, H)).toBeNull();
  });

  it('대기 모드 바퀴도 친밀도에 센다 (바퀴는 이미 × share)', () => {
    const s = newSaveData('hollow', 1_000_000);
    recordExpedition(s, ended(s, 1), 1_000_000);
    grantPet(s.shared.pets, 'pet-butterfly', 1);
    choosePet(s, 'pet-butterfly', 1);
    s.lastSeenAt = 1_000_000;
    const r = settleIdle(s, s.lastSeenAt + 24 * HOUR, () => 0)!;
    expect(r.laps).toBeGreaterThan(0);
    expect(s.shared.pets.owned['pet-butterfly']!.laps).toBe(r.laps);
  });

  it('펫 해금 선물 (C.403, GDD 241-0 — 옛 첫 진화 선물): 첫 환생 때 안 가진 펫 1마리 (한 번만), 첫 진화에는 없음', () => {
    const s = newSaveData('hollow', 1);
    s.evolution.steps = 99999;
    const r = performEvolution(s, 50);
    expect(r.ok).toBe(true);
    expect(s.shared.pets.gifted).toBe(false);
    expect(Object.keys(s.shared.pets.owned)).toHaveLength(0);
    s.rebirth.count = 1;
    expect(checkUnlocks(s, 60)).toContain('pet');
    expect(s.shared.pets.gifted).toBe(true);
    expect(Object.keys(s.shared.pets.owned)).toHaveLength(1);
    expect(s.runLog.pets.at(-1)).toMatchObject({ kind: 'get', source: 'rebirth' });
  });

  it('우라하라 전설 품목 = 정해진 펫 1마리(C.682 w-pet-gold 등), 이미 가졌으면 못 삼', () => {
    expect(getWandererItem('w-pet-gold')).toMatchObject({ grade: 'legendary', kind: 'pet', category: 'pet', item: 'pet-gold' });
    const s = newSaveData('shinigami', 1);
    s.shared.tradeCoins = 5000;
    s.shared.wanderer.visit = { at: 1, runId: 1, tier: 4, stock: [{ itemId: 'w-pet-gold', price: 600, sold: false }] };
    s.shared.unlocks.pet = 1; // C.408 (GDD 241-0): 펫 알은 펫이 열린 뒤(첫 환생)에만 판다
    const r = buyWandererItem(s, S, 'w-pet-gold', 9, () => 0);
    expect(r.ok).toBe(true);
    expect(s.shared.pets.owned['pet-gold']).toBeDefined();
    expect(s.runLog.pets.at(-1)).toMatchObject({ kind: 'get', source: 'wanderer', petId: 'pet-gold' });
    for (const id of PET_IDS) grantPet(s.shared.pets, id, 1);
    s.shared.wanderer.visit.stock[0]!.sold = false;
    expect(wandererRows(s, S)[0]!.lock).toBe('이미 있습니다');
  });

  it('보관함 펫 탭: 데리고 가기/두고 가기, 원정 중에는 못 바꿈', () => {
    const s = newSaveData('hollow', 1);
    grantPet(s.shared.pets, 'pet-butterfly', 1);
    grantPet(s.shared.pets, 'pet-gold', 1);
    let pets = inventoryOf(s, H).filter((e) => e.category === 'pet');
    expect(pets.map((e) => [e.id, e.name, e.action])).toEqual([['pet-gold', '까마귀', 'take'], ['pet-butterfly', '지옥나비', 'take']]);
    choosePet(s, 'pet-butterfly', 2);
    choosePet(s, 'pet-gold', 3);
    pets = inventoryOf(s, H).filter((e) => e.category === 'pet');
    expect(pets.map((e) => e.action)).toEqual(['leave', 'take']);
    expect(s.runLog.pets.map((r) => r.kind)).toEqual(['take', 'leave', 'take']);
    s.activeExpedition = {} as never;
    expect(choosePet(s, null, 4)).toBe(false);
    expect(inventoryOf(s, H).find((e) => e.id === 'pet-gold')!.lock).toBe('모험 중에는 바꿀 수 없습니다');
  });

  it('세이브 형식 42(C.147 에 43, C.150 에 44): 펫이 저장·불러오기로 남고(공용), 깨진 값은 정리', () => {
    expect([SAVE_FORMAT_VERSION, MIN_LOADABLE_SAVE_FORMAT]).toEqual([151, 87]); // C.919 형식 142 // C.777 형식 131 // C.767 형식 130 // C.748 형식 127 // C.732 형식 124 // C.731 형식 123 (옛 122) // C.672 형식 117 // C.661 형식 115 // C.659 형식 114 // C.650 형식 112 // C.648 형식 111 // C.618 형식 109 // C.595 형식 105 // C.506 펫 2번째 칸 // C.406 쇠약 시계·터치·숨은 모습 // C.363 도감 정렬 // C.361 노력치 상한 밖 몫 // C.354 수련권 기록 // C.330 적 도감 // C.326 // C.226 · C.225 · C.220 · C.223 · C.213 · C.198: 문턱 54 고정(123장 6) // C.195 // C.188 // C.184 // C.181 // C.175: 돌봄 패널티로 46
    const s = newSaveData('hollow', 1);
    grantPet(s.shared.pets, 'pet-butterfly', 1);
    choosePet(s, 'pet-butterfly', 1);
    addPetLaps(s.shared.pets, 'pet-butterfly', 31);
    const raw = JSON.parse(JSON.stringify(s));
    const m = migrateSave(raw)!;
    expect(m.shared.pets).toEqual({ owned: { 'pet-butterfly': { laps: 31, gotAt: 1, up: { atk: 0, spd: 0, uniq: 0 }, slots: [null, null, null] } }, active: 'pet-butterfly', active2: null, gifted: false, traits: [], spare: {}, traitSeq: 0, skin: null }); // C.650
    expect(m.runLog.pets).toHaveLength(1);
    raw.shared.pets = { owned: { 'pet-x': {} }, active: 'pet-x' };
    expect(migrateSave(JSON.parse(JSON.stringify(raw)))!.shared.pets).toEqual(newPetState());
  });
});
