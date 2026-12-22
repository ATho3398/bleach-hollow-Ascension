// C.146 (사용자 "r1,2번, i4,5,6 번만 적용"): 방 물건 겹침·크기 통일 · 보관함 스킨 칩 · 탭 숫자 기준 · 카드 이중 표기
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { getFaction } from '../src/data/factions';
import { roomOf } from '../src/engine/faction';
import { cardDetailOf } from '../src/ui/lcdScreens';
import { skinSubOf, SKIN_SUBTABS } from '../src/data/shop';
import { uiSource } from './helpers/uiSource';

const read = (p: string) => readFileSync(p, 'utf8');
type Box = { l: number; r: number; t: number; b: number };
/** 방 장면(가로 628×296)에서 물건 그림 칸(86×76 × scale × 1.25, 문은 74×100)이 차지하는 칸 — C.153 부터 (x%, y%) = 발 기준점(그림 아래 가운데) */
const SCENE = { w: 628, h: 296 };
const boxOf = (id: string, p: { x: number; y: number; scale?: number }): Box => {
  const s = (p.scale ?? 1) * 1.25;
  const [w, h] = id === 'outside' ? [74, 100] : [86, 76];
  const cx = (p.x / 100) * SCENE.w;
  const bottom = (p.y / 100) * SCENE.h;
  return { l: cx - (w * s) / 2, r: cx + (w * s) / 2, t: bottom - h * s, b: bottom + 20 }; // 이름표 20px 포함
};
const hit = (a: Box, c: Box) => a.l < c.r && c.l < a.r && a.t < c.b && c.t < a.b;
/** 캐릭터 칸: 발 기준점(characterFoot) 위로 그림 140px (가운데에서 발까지 약 62px) */
const charBox = (f: { x: number; y: number }): Box => ({ l: (f.x / 100) * SCENE.w - 65, r: (f.x / 100) * SCENE.w + 65, t: (f.y / 100) * SCENE.h - 62 - 70, b: (f.y / 100) * SCENE.h - 62 + 70 });

describe.each(['hollow', 'shinigami'])('C.146 방 물건 (%s)', (fid) => {
  const L = getFaction(fid!).room!.layout as Record<string, { x: number; y: number; scale?: number }>;
  const ids = ['outside', 'book', 'altar', 'chest']; // C.215: 밖으로(옛 문 자리) 고정, 장터 물건 폐기 (GDD 137장 3)
  it('R2 (C.153 A1 → C.263·C.268): 크기 = 사용자가 배치 도구로 잡은 값, 두 종족 같음', () => {
    const sc = (i: string) => L[i]!.scale ?? 1;
    // 옛 '문이 가장 크고 4개 같은 크기'(C.153·159)는 사용자 배치(2026-11-03~04, UI 배치 도구)로 대체 — 값 자체는 c258-layout-tool 이 본다
    const H = getFaction('hollow').room!.layout as Record<string, { scale?: number }>;
    for (const i of ['book', 'chest', 'outside', 'rank']) expect(sc(i), i).toBe(H[i]!.scale ?? 1);
  });
  it('R1: 물건끼리·물건과 캐릭터가 겹치지 않는다 (펫 자리 오른쪽 발치 40px 포함)', () => {
    const boxes = Object.fromEntries(ids.map((i) => [i, boxOf(i, L[i]!)]));
    const CHAR = charBox(roomOf(getFaction(fid!)).characterFoot);
    // C.263·C.268: 사용자 배치에서 책장 왼쪽 끝이 펫 자리(오른쪽 발치 40px)에 걸친다(C.268 약 20px) — 캐릭터 몸과는 안 겹침. 책장은 몸만 본다
    // C.422: 사용자 배치에서 책장이 캐릭터 상자(130px) 오른쪽 빈 끝에 약 14px 걸친다 — 그림 몸(가운데 ±45px)과는 안 겹침(캡처 c422). 책장은 몸만 본다
    for (const i of ids) expect(hit(boxes[i]!, i === 'book' ? { ...CHAR, l: CHAR.l + 20, r: CHAR.r - 20 } : { ...CHAR, r: CHAR.r + 40 }), `${i} × 캐릭터`).toBe(false);
    // C.394 (GDD 241-C 3): 수련장 = 옛 진급 시험 자리(사용자 배치 C.268 — 책장 바로 아래라 칸 계산으로는 책장 이름표와 맞닿는다, 게임 화면은 그 자리 그대로)
    for (let a = 0; a < ids.length; a++) for (let b = a + 1; b < ids.length; b++) if (!(ids[a] === 'book' && ids[b] === 'altar')) expect(hit(boxes[ids[a]!]!, boxes[ids[b]!]!), `${ids[a]} × ${ids[b]}`).toBe(false);
  });
  it('밖으로(옛 문)는 맨 왼쪽 · 수련장은 오른쪽 끝 (C.131 규칙 유지)', () => {
    expect(L.outside!.x).toBeLessThanOrEqual(12);
    expect(L.altar!.x).toBeGreaterThan(75);
    expect(L.outside!.x).toBeLessThan(L.book!.x);
  });
});

describe('C.146 보관함', () => {
  it('I4 (C.153 A3): 스킨 하위 탭 = 캐릭터·공격 이펙트·이동 이펙트·키링·기기·연출·꾸밈, 꾸밈 분류가 나뉜다', () => {
    expect(SKIN_SUBTABS.map(([id]) => id)).toEqual(['character', 'weapon', 'pet', 'attackFx', 'moveFx', 'keyring', 'device', 'etc']); // C.650 펫 스킨(가방만)
    expect(skinSubOf('skin')).toBe('character');
    expect(skinSubOf('fx')).toBe('attackFx');
    expect(skinSubOf('trail')).toBe('moveFx');
    expect(skinSubOf('keyring')).toBe('keyring');
    expect(skinSubOf('device')).toBe('device');
    for (const c of ['enter', 'evo', 'frame', 'room', undefined]) expect(skinSubOf(c)).toBe('etc');
  });
  it('I5: 탭 숫자는 카드(종류) 수 — 개수 합이 아니다 (펫 탭 포함 전 탭 같은 기준)', () => {
    const src = uiSource('lcdScreens');
    expect(src).toContain(': all.filter((e) => bagGroupOf(e) === g).length'); // C.239: 소모품 칸 탭도 카드 수 (C.793 기타 = 재료 + 기타 카드, 입장권 = 입장권 카드)
    expect(src).not.toContain(".filter((e) => e.category === c).reduce((a, e) => a + e.count, 0)");
  });
  it('I6: 카드 설명에 "착용 중"·"보유"·"데리고 다니는 중"이 배지와 겹쳐 반복되지 않는다', () => {
    expect(cardDetailOf({ category: 'skin', detail: '착용 중', cosmeticCategory: 'aura' })).not.toContain('착용');
    expect(cardDetailOf({ category: 'skin', detail: '보유', cosmeticCategory: 'device' })).not.toBe('보유');
    expect(cardDetailOf({ category: 'pet', detail: '데리고 다니는 중 · 골드 +5%', cosmeticCategory: undefined })).toBe('골드 +5%');
    expect(cardDetailOf({ category: 'food', detail: '배부름 +15', cosmeticCategory: undefined })).toBe('배부름 +15');
  });
});
