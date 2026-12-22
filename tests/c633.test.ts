// C.633 (GDD 6-17 v6.347 · 6-12 v6.350): 보물 상자 도트(닫힘·열림) 새로 · 획득 보상 바둑판 2차(도중 귀환·모험 실패 카드 · 대기 보상 · 환생 · 붕옥 합체 · 스토리 화 보상)
// 마스터 지적(C.629 캡처): ① prop-chest.png 은 방 '가방'과 같은 배낭 그림이라 상자로 안 보인다 → 진짜 보물 상자 도트 2장(새 파일, 방 가방 그림은 그대로)
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { idleRewardSpecs, idleTextLines } from '../src/ui/idleView';
import { uiSource } from './helpers/uiSource';

const src = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const png = (p: string) => {
  const b = readFileSync(new URL(`../${p}`, import.meta.url));
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
};

describe('보물 상자 도트', () => {
  it('새 파일 2장(닫힘·열림) = 방 소품 도트와 같은 크기(320) · 방 가방 그림은 그대로', () => {
    expect(png('public/art/prop-treasure-chest.png')).toEqual({ w: 320, h: 320 });
    expect(png('public/art/prop-treasure-chest-open.png')).toEqual({ w: 320, h: 320 });
    expect(png('public/art/prop-chest.png')).toEqual({ w: 320, h: 320 });
    expect(existsSync(new URL('../scripts/art/treasure-chest.py', import.meta.url))).toBe(true);
  });
  it('조우 = 닫힘 그림, 열림 단계에서 열림 그림으로 바꾼다(미리 받아 둠) · 옛 가방 그림은 걷기 상자에 안 쓴다', () => {
    const a = src('src/ui/bha/walkAhead.ts');
    expect(a).toContain('img.src = CHEST_ART.closed;');
    expect(a).toContain("if (state === 'open' && img) img.src = CHEST_ART.open;");
    expect(a).toContain('new Image().src = CHEST_ART.open;');
    expect(a).not.toContain('art/prop-chest.png');
  });
});

describe('획득 보상 바둑판 2차', () => {
  it('도중 귀환 카드·모험 실패 카드 = 바둑판(글 줄은 전투·흡수 수만)', () => {
    const app = uiSource('app');
    expect(app).toContain('const got = rewardItemsOf(faction, save, expeditionRewardSpecs(exp, faction));');
    expect(app).toContain('const parts = [...(got.length ? [rewardGrid(got)] : [])'); // C.709: 모험 실패 카드는 토스트 2.5초로 바뀌어 도중 귀환 카드만
    const r = src('src/ui/resultView.ts');
    const fn = r.slice(r.indexOf('export function abortSummaryLine'));
    expect(fn).not.toContain('keptGold');
  });
  it('대기 보상: 골드·먹이 = 칸, 진화 걸음·노력치·타일 n장·장비 n개·자동 모험 = 글 줄 (타일·장비는 받을 때 굴려 아직 모름)', () => {
    const y = { laps: 2, steps: 30, gold: 120, ev: 4, tiles: 1, food: 3, foodChance: 0.5, gear: 1, gearChance: 0.2 };
    expect(idleRewardSpecs(y).map((s) => s.kind)).toEqual(['gold', 'food']);
    expect(idleTextLines(y)).toEqual(['탐색한 방 +30', '노력치 +4', '타일 1장', '장비 1개', '자동 모험 2바퀴']);
    expect(idleRewardSpecs({ ...y, gold: 0, food: 0 })).toEqual([]);
  });
  it('환생·붕옥 합체: 받은 영옥 = 칸 (옛 \'영옥 +n\' 글)', () => {
    expect(src('src/ui/rebirthView.ts')).toContain("rewardGrid(rewardItemsOf(faction, null, [{ kind: 'jade', n: reward.jade }]))");
    expect(src('src/ui/hogyokuView.ts')).toContain("rewardGrid(rewardItemsOf(faction, save, [{ kind: 'jade', n: record.jade }]))");
  });
  it('보스 첫 처치 영옥 = 결산 칸 (C.734 — 옛 스토리 화 보상 칸 삭제)', () => {
    const items = src('src/ui/rewardItems.ts');
    expect(items).not.toContain('storySettled');
    expect(items).toContain("if (exp.freeBoss?.result?.won && exp.bossFirstJade) out.push({ kind: 'jade', n: exp.bossFirstJade });");
    const r = src('src/ui/resultView.ts');
    expect(r).not.toContain('`화 보상 ${TRADE_CURRENCY_NAME}');
  });
});
