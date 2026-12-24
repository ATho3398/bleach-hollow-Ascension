// C.841 홈에서 상태이상 해제 소모품을 쓰면 그 상태가 풀린 채로 남는다 (사용자 "홈에서 소모품(상태이상 해제) 사용해도 상태이상 안풀림").
// 원인: 쇠약·피곤을 1분 틱마다 '수치가 문턱 아래인가'(레벨)로 다시 걸어, 약으로 푼 뒤 수치가 그대로면 다음 틱에 곧바로 다시 걸렸다.
// 고침: 시간 흐름·돌보기는 문턱을 '넘는 순간'(경계)만 건다 (GDD 3-5 "되는 순간 걸린다"). 원정 귀환은 그대로 레벨.
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { getFaction } from '../src/data/factions';
import { markGuideDone } from '../src/engine/tutorial';
import { newSaveData, tickIdle, type SaveData } from '../src/game';
import { useInventoryItem } from '../src/inventory';
import { statusChips } from '../src/ui/bha/roomLogic';
import { passNestTime } from '../src/engine/nest';
import { readFileSync } from 'node:fs';

const H = 3_600_000;
const CP = BALANCE.provisional.nest.care;
const T0 = 1_000 * H;

function homeSave(faction: 'hollow' | 'shinigami'): SaveData {
  const s = newSaveData(faction, T0);
  for (const id of ['home-intro', 'first-run', 'recover', 'first-run-room'] as const) markGuideDone(s.help, id);
  s.nest.lastTickMs = T0;
  return s;
}

/** 쇠약(마지막 식사 25시간 전)·피곤(컨디션 문턱 아래)·빈사가 모두 걸린 방 — 시간 흐름(틱)으로 걸리게 한다 */
function ailing(faction: 'hollow' | 'shinigami'): SaveData {
  const s = homeSave(faction);
  s.nest.lastMealAt = T0 - 23.95 * H;
  s.nest.condition = CP.tiredCondition + 0.1;
  s.nest.hunger = 100; // 배부름 0 → 컨디션이 줄어 문턱을 넘는다
  tickIdle(s, T0 + 0.2 * H);
  s.nest.collapsed = true;
  s.nest.collapsedAt = T0 + 0.2 * H;
  return s;
}

const chipKinds = (s: SaveData) => statusChips(s.nest, getFaction(s.factionId)).map((c) => c.kind);

const CASES: { id: string; status: 'collapsed' | 'weak' | 'tired'; flag: 'collapsed' | 'weakened' | 'tired' }[] = [
  { id: 'med-cure', status: 'collapsed', flag: 'collapsed' },
  { id: 'med-iv', status: 'weak', flag: 'weakened' },
  { id: 'med-energy', status: 'tired', flag: 'tired' },
  { id: 'w-soul-elixir', status: 'weak', flag: 'weakened' }, // 영혼 정수 = 쇠약 풀기 (상인)
];

describe('C.841 홈 소모품 사용 → 해당 상태이상 제거 (틱이 지나도 다시 안 걸림)', () => {
  for (const faction of ['hollow', 'shinigami'] as const) {
    for (const c of CASES) {
      it(`${faction} ${c.id} → ${c.status} 풀림 · 상태 칩도 사라짐`, () => {
        const s = ailing(faction);
        expect(s.nest.weakened && s.nest.tired && s.nest.collapsed).toBe(true);
        expect(chipKinds(s)).toContain(c.status);
        s.shared.items[c.id] = 1;
        const r = useInventoryItem(s, getFaction(faction), c.id);
        expect(r.ok).toBe(true);
        expect(s.nest[c.flag]).toBe(false);
        expect(chipKinds(s)).not.toContain(c.status);
        // 방에서 시간이 흘러도(1분 틱 여러 번 + 몇 시간) 수치는 그대로 문턱 아래지만 다시 걸리지 않는다
        for (let m = 1; m <= 5; m++) tickIdle(s, T0 + 0.2 * H + m * 60_000);
        passNestTime(s.nest, 3, false, T0 + 4 * H);
        expect(s.nest[c.flag]).toBe(false);
        expect(chipKinds(s)).not.toContain(c.status);
        expect(s.shared.items[c.id] ?? 0).toBe(0);
      });
    }
  }

  it('다시 걸리는 것은 문턱을 새로 넘는 순간: 피곤 = 컨디션이 문턱 위로 올라갔다 다시 내려갈 때, 쇠약 = 다시 먹인 뒤 24시간', () => {
    const s = ailing('hollow');
    s.shared.items['med-energy'] = 1;
    s.shared.items['med-iv'] = 1;
    useInventoryItem(s, getFaction('hollow'), 'med-energy');
    useInventoryItem(s, getFaction('hollow'), 'med-iv');
    s.nest.collapsed = false;
    s.nest.condition = CP.tiredCondition + 1;
    s.nest.hunger = 100;
    s.nest.lastMealAt = T0 + 0.3 * H;
    s.nest.lastTickMs = T0 + 0.3 * H;
    passNestTime(s.nest, 1, false, T0 + 1.3 * H);
    expect(s.nest.tired).toBe(true);
    expect(s.nest.weakened).toBe(false);
    passNestTime(s.nest, CP.weakAfterHours, false, T0 + (1.3 + CP.weakAfterHours) * H);
    expect(s.nest.weakened).toBe(true);
  });

  it('정화제·각성제(깊은 것 포함)는 상태이상 물건이 아니라 리스크·컨디션 수치 물건 — 홈에서 쓰면 수치가 바뀐다', () => {
    for (const [id, key, dir] of [['calm', 'risk', -1], ['w-calm-deep', 'risk', -1], ['wake', 'condition', 1], ['w-wake-deep', 'condition', 1]] as const) {
      const s = homeSave('hollow');
      s.nest.risk = 80;
      s.nest.condition = 20;
      s.shared.items[id] = 1;
      const before = s.nest[key];
      expect(useInventoryItem(s, getFaction('hollow'), id).ok).toBe(true);
      expect(Math.sign(s.nest[key] - before)).toBe(dir);
    }
  });
});

describe('C.841 방 발밑 한 줄 [이름][짧은 체력 막대] (GDD 3-1 v6.556 — 사용자 "홈에서 이름 옆에 짧은 체력바 두라니까")', () => {
  const css = readFileSync('src/ui/bha/room.css', 'utf8');
  const sb = readFileSync('src/ui/bha/statusBox.ts', 'utf8');
  const box = css.slice(css.indexOf('.bha-room__hp {'), css.indexOf('}', css.indexOf('.bha-room__hp {')));
  it('한 줄(가로) · 이름 칸 = 글자 폭(최대 84) · 막대 96 고정 — C.872 줄 전체 가운데 = 캐릭터 중심', () => {
    expect(box).toContain('flex-direction: row;');
    expect(css).toContain('.bha-room__footname { flex: 0 1 auto; min-width: 0; max-width: 84px; text-align: right;');
    expect(css).toContain('.bha-room__footname:empty { display: none; }');
    expect(css).toContain('.bha-room__hp:not(.bha-actfx__hp) > .bha-meter { flex: 0 0 96px; min-width: 0; }');
    expect(css).toContain('height: 16px;');
  });
  it('숫자 현재/최대는 막대 안 · 이름 없어도 빈 이름 칸', () => {
    expect(sb).toContain('inside: true, zoneLow: 0.3, danger, valueText: `${now}/${max}`');
    expect(sb).toContain("box.replaceChildren(nameTag ?? el('b', 'bha-room__footname'), bar);");
  });
});
