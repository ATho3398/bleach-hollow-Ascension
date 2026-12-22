// C.600 (GDD 6-17 v6.294 '자동 모드' ③ 자동 흡수 옵션, 사용자 2026-12-01 "흡수는 자동에 흡수 옵션 만들어서, 선택한 속성, 스텟만 흡수할 수 있게 해."):
// autoAbsorbChoice 매핑 4가지 · 노력치 상한 · 리스크 한계 · 블록 우선순위 · 허무·초월자 · 원정 적용(기록 auto) · 세이브 형식 107 · 종족 분기 없음
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { getEnemy } from '../src/data/enemies';
import { STAT_IDS } from '../src/data/schema';
import {
  AUTO_ABSORB_ELEMENTS, absorbRisk, autoAbsorbBlock, autoAbsorbChoice, buildOffer, defaultAutoAbsorbOptions, gainTrait, newBuild, sanitizeAutoAbsorbOptions,
  type AutoAbsorbOptions, type AutoAbsorbState,
} from '../src/engine/absorb';
import { autoAbsorb, autoAbsorbState, createExpedition } from '../src/engine/expedition';
import { createRng } from '../src/engine/rng';
import { migrateSave, newSaveData, SAVE_FORMAT_VERSION, SAVE_MIGRATIONS, TRACK_KEYS } from '../src/game';
import { autoAbsorbRuleText, autoAbsorbSummary } from '../src/ui/autoAbsorbView';
import { getFaction } from '../src/data/factions';

const LIMIT = BALANCE.provisional.risk.limit;
const WON = { status: 'won', finisher: null, chain3Count: 0, weakChain3Count: 0 } as const;
const roomAll = Object.fromEntries(STAT_IDS.map((s) => [s, 5]));
const st = (over: Partial<AutoAbsorbState> = {}): AutoAbsorbState => ({ build: newBuild(), evRoom: roomAll, risk: 0, riskLimit: LIMIT, bossTrait: null, ...over });
const fireEnemy = { element: 'fire', ev: { atk: 1, int: 1 }, candidates: ['t-fire-a', 't-fire-b'], strength: 10 };
const opt = (elements: string[], stats: string[]): AutoAbsorbOptions => sanitizeAutoAbsorbOptions({ elements, stats });

describe('autoAbsorbChoice 매핑 (GDD 6-17 ③)', () => {
  it('둘 다 맞음 = 둘 다 · 속성만 = 속성만 · 능력치만 = 능력치만 · 둘 다 아님 = 놓아주기', () => {
    expect(autoAbsorbChoice(fireEnemy, opt(['fire'], ['atk']), st())).toEqual({ mode: 'both', blockId: 't-fire-a' });
    expect(autoAbsorbChoice(fireEnemy, opt(['fire'], ['hp']), st())).toEqual({ mode: 'trait', blockId: 't-fire-a' });
    expect(autoAbsorbChoice(fireEnemy, opt(['water'], ['int']), st())).toEqual({ mode: 'stat' });
    expect(autoAbsorbChoice(fireEnemy, opt(['water'], ['hp']), st())).toEqual({ mode: 'none' });
  });

  it('기본 옵션 = 전부 → 늘 둘 다 (지금과 같음)', () => {
    const d = defaultAutoAbsorbOptions();
    expect(d.elements).toEqual([...AUTO_ABSORB_ELEMENTS]);
    expect(d.stats).toEqual([...STAT_IDS]);
    for (const id of ['normal-basic', 'water-basic', 'fire-basic', 'earth-basic', 'thunder-basic', 'blood-basic', 'poison-basic']) {
      const offer = buildOffer(createRng(1), getEnemy(id), newBuild(), WON);
      expect(autoAbsorbChoice(offer, d, st()).mode).toBe('both');
    }
  });

  it('적 노력치가 여러 능력치면 고른 것 중 하나라도 있으면 맞음', () => {
    expect(autoAbsorbChoice(fireEnemy, opt([], ['int']), st()).mode).toBe('stat');
    expect(autoAbsorbChoice(fireEnemy, opt([], ['atk', 'hp']), st()).mode).toBe('stat');
  });

  it('노력치 상한: 고른 능력치가 더 못 오르면 안 맞은 것 — 능력치만 → 놓아주기, 둘 다 → 속성만', () => {
    const capped = st({ evRoom: { atk: 0, int: 0 } });
    expect(autoAbsorbChoice(fireEnemy, opt([], ['atk', 'int']), capped).mode).toBe('none');
    expect(autoAbsorbChoice(fireEnemy, opt(['fire'], ['atk', 'int']), capped).mode).toBe('trait');
    // 하나만 막히면 다른 능력치로 맞음
    expect(autoAbsorbChoice(fireEnemy, opt([], ['atk', 'int']), st({ evRoom: { atk: 0, int: 3 } })).mode).toBe('stat');
  });

  it('리스크 한계에 닿는 흡수는 놓아주기 (갈래 배율 반영)', () => {
    const both = absorbRisk(fireEnemy.strength, 'both');
    const stat = absorbRisk(fireEnemy.strength, 'stat');
    expect(autoAbsorbChoice(fireEnemy, opt(['fire'], ['atk']), st({ risk: LIMIT - both })).mode).toBe('none');
    expect(autoAbsorbChoice(fireEnemy, opt(['fire'], ['atk']), st({ risk: LIMIT - both - 0.01 })).mode).toBe('both');
    // 능력치만은 리스크가 반이라 같은 자리에서 될 수 있다
    expect(autoAbsorbChoice(fireEnemy, opt([], ['atk']), st({ risk: LIMIT - both })).mode).toBe(LIMIT - both + stat >= LIMIT ? 'none' : 'stat');
  });

  it('블록 우선순위: 보스 블록 → 새 블록 → 가진 블록(강화) · 후보 없으면 블록 없음', () => {
    const b = newBuild();
    expect(gainTrait(b, 't-fire-a').ok).toBe(true);
    expect(autoAbsorbBlock(['t-fire-a', 't-fire-b'], b)).toBe('t-fire-b');
    expect(autoAbsorbBlock(['t-fire-a'], b)).toBe('t-fire-a');
    expect(autoAbsorbBlock(['t-fire-a', 't-fire-b', 'boss-x'], b, 'boss-x')).toBe('boss-x');
    expect(autoAbsorbBlock([], b)).toBeUndefined();
    expect(autoAbsorbChoice({ ...fireEnemy, candidates: [] }, opt(['fire'], ['atk']), st())).toEqual({ mode: 'both' });
  });

  it('블록으로 흡수할 수 없는 적(허무 blockless · 초월자 statOnly)은 속성이 늘 안 맞음', () => {
    const o = opt([...AUTO_ABSORB_ELEMENTS], [...STAT_IDS]);
    expect(autoAbsorbChoice({ ...fireEnemy, element: 'kyo', blockless: true, candidates: [] }, o, st()).mode).toBe('stat');
    expect(autoAbsorbChoice({ ...fireEnemy, statOnly: true, candidates: [] }, o, st()).mode).toBe('stat');
    expect(autoAbsorbChoice({ ...fireEnemy, statOnly: true, candidates: [] }, opt(['fire'], []), st()).mode).toBe('none');
  });

  it('옵션 정리: 모르는 id 는 버림 · 순서는 데이터 순서 · 객체가 아니면 기본', () => {
    expect(sanitizeAutoAbsorbOptions({ elements: ['fire', 'nope', 'water'], stats: ['spr', 'x', 'atk'] })).toEqual({ elements: ['water', 'fire'], stats: ['atk', 'spr'] });
    expect(sanitizeAutoAbsorbOptions(null)).toEqual(defaultAutoAbsorbOptions());
    expect(sanitizeAutoAbsorbOptions({ elements: [], stats: [] })).toEqual({ elements: [], stats: [] });
  });
});

describe('원정 적용 · 기록', () => {
  const absorbExp = (enemyId: string) => {
    const s = newSaveData('hollow', 1000);
    const e = createExpedition({ factionId: 'hollow', seed: 3, hunger: 60, condition: 80, deck: [], build: s.build, evolution: s.evolution });
    e.absorbOffer = buildOffer(createRng(1), getEnemy(enemyId), e.build, WON);
    e.phase = 'absorb';
    return e;
  };

  it('autoAbsorb: 고른 대로 흡수하고 기록에 auto·옵션, 놓아주기도 auto', () => {
    const e = absorbExp('fire-basic');
    const o = opt(['fire'], ['hp']);
    const r = autoAbsorb(e, o);
    expect(r).toMatchObject({ ok: true, choice: { mode: 'trait' } });
    const rec = e.absorbRecords.at(-1)!;
    expect(rec).toMatchObject({ absorbed: true, mode: 'trait', auto: true, autoOptions: { elements: ['fire'], stats: ['hp'] } });
    expect(e.build.owned.length).toBe(1);
    expect(e.phase).toBe('moving');
    const e2 = absorbExp('water-basic');
    expect(autoAbsorb(e2, opt(['fire'], ['hp']))).toMatchObject({ ok: true, choice: { mode: 'none' } });
    expect(e2.absorbRecords.at(-1)).toMatchObject({ absorbed: false, auto: true });
  });

  it('칸이 가득인데 새 블록이면 보유에만 넣는다 · 상태의 evRoom 은 능력치만 미리보기', () => {
    const e = absorbExp('fire-basic');
    const fill = ['t-water-a', 't-earth-a', 't-thunder-a', 't-water-b', 't-earth-b', 't-thunder-b'];
    for (const id of fill) gainTrait(e.build, id);
    const slotsBefore = [...e.build.slots];
    expect(autoAbsorbState(e).evRoom.atk ?? 0).toBeGreaterThan(0);
    expect(autoAbsorb(e, defaultAutoAbsorbOptions()).ok).toBe(true);
    expect(e.build.slots).toEqual(slotsBefore);
    expect(e.build.owned).toContain(e.absorbRecords.at(-1)!.traitId);
  });

  it('튜토리얼 흡수는 자동으로 하지 않는다', () => {
    const e = absorbExp('fire-basic');
    e.tutorial = true;
    expect(autoAbsorb(e, defaultAutoAbsorbOptions()).ok).toBe(false);
  });
});

describe('세이브 · 화면 문구 · 종족 분기 없음', () => {
  it('트랙 칸 autoAbsorb = 기본 전부 · 형식 107 · 106 → 107 = 기본값 · 저장/불러오기', () => {
    expect(TRACK_KEYS).toContain('autoAbsorb');
    expect(SAVE_FORMAT_VERSION).toBe(143) // C.919 형식 142 (옛 141) // C.915 형식 141; // C.820 형식 135 (옛 134) // C.798 형식 134 (옛 133) // C.792 형式 132 (옛 131) // C.777 형식 131 (옛 130) // C.767 형식 130 (옛 129) // C.755 형식 129 (옛 128) // C.751 형식 128 (옛 127) // C.748 형식 127 (옛 126) // C.738 형식 126 (옛 125) // C.732 형식 124 (옛 123) // C.731 형식 123 (옛 122) // 코딩 F 형식 122 (옛 121) // C.702 형식 121 (옛 120) // C.680 형식 118 (옛 117) // C.663 형식 116 (옛 115) // C.661 형식 115 (옛 114) // C.659 형식 114 (옛 113) // C.657 형식 113 (옛 112) // C.650 형식 112 (옛 111) // C.648 형식 111 (옛 110) // C.618 형식 109 (옛 108) // C.609 형식 108 (옛 107)
    expect(typeof SAVE_MIGRATIONS[106]).toBe('function');
    const s = newSaveData('shinigami', 1);
    expect(s.autoAbsorb).toEqual(defaultAutoAbsorbOptions());
    s.autoAbsorb = { elements: ['fire'], stats: ['atk'] };
    expect(migrateSave(JSON.parse(JSON.stringify(s)))!.autoAbsorb).toEqual({ elements: ['fire'], stats: ['atk'] });
    const old = JSON.parse(JSON.stringify(newSaveData('hollow', 1)));
    old.meta.format = 106;
    delete old.autoAbsorb;
    expect(migrateSave(old)!.autoAbsorb).toEqual(defaultAutoAbsorbOptions());
  });

  it('창 문구는 종족 설정 갈래 이름·리스크 이름, 요약 = n/전체', () => {
    for (const fid of ['hollow', 'shinigami']) {
      const f = getFaction(fid);
      const t = autoAbsorbRuleText(f);
      for (const k of ['both', 'trait', 'stat', 'none'] as const) expect(t).toContain(f.absorbModeNames[k]);
      expect(t).toContain(f.riskGaugeName);
    }
    expect(autoAbsorbSummary(opt(['fire'], ['atk', 'hp']))).toBe(`속성 1/${AUTO_ABSORB_ELEMENTS.length} · 능력치 2/${STAT_IDS.length}`);
  });

  it('종족 분기 하드코딩 없음', () => {
    for (const p of ['src/engine/absorb/auto.ts', 'src/ui/autoAbsorbView.ts']) expect(readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')).not.toMatch(/'hollow'|'shinigami'/);
  });
});
