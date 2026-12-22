// C.201 (GDD 127장 2·3·4): 장터(→ 130장 시장) — 온천·상점·우라하라, 우라하라 도착 알림(방에서만). C.215: 방 장터 물건 폐기 (137장 3)
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { FACTIONS, getFaction } from '../src/data/factions';
import { marketOf, MARKET_SPOTS, parseFactionConfig, ROOM_PROPS } from '../src/engine/faction';
import { newSaveData } from '../src/game';
import { marketSpots } from '../src/ui/marketView';
import { slotLine, slotTitle } from '../src/ui/startView';
import { uiSource } from './helpers/uiSource';

describe('127장 2 장터 → 130장 시장 (C.215: 방 장터 물건 폐기, 137장 3)', () => {
  it('방에는 장터·상점·온천 물건이 없고, 시장 안 자리 = 온천·상점·우라하라', () => {
    for (const k of ['market', 'shop', 'spa']) expect(ROOM_PROPS as readonly string[]).not.toContain(k);
    expect([...MARKET_SPOTS]).toEqual(['shop', 'gearShop', 'skinShop', 'traitShop', 'smith', 'spa', 'wanderer']); // GDD 150장 2: 상점 4곳
  });
  it('시장 이름 = 두 종족 모두 "시장", 상점·온천 이름은 그대로', () => {
    for (const f of FACTIONS) {
      expect(marketOf(f).name).toBe('시장');
      expect(marketOf(f).props.shop).toBe('소모품 상점'); // GDD 150장 1
      expect(marketOf(f).props.spa.startsWith('온천')).toBe(true);
      // 배경 키 = 공통 scene.market 또는 종족 전용 scene.market.<종족> (C.335: 사신 시장 배경을 배치 도구로 따로 넣음)
      expect(['scene.market', `scene.market.${f.id}`]).toContain(marketOf(f).sceneArt);
    }
  });
  it('우라하라는 와 있을 때만 시장에 서 있다', () => {
    const s = newSaveData('hollow');
    expect(marketSpots(s)).toEqual(['shop', 'gearShop', 'skinShop', 'traitShop', 'smith']); // 온천은 월드맵 (GDD 153장 1)
    s.shared.wanderer.visit = { at: 1, runId: 1, tier: 1, stock: [] };
    expect(marketSpots(s, 2)).toEqual(['shop', 'gearShop', 'skinShop', 'traitShop', 'smith', 'wanderer']);
    expect(marketSpots(s, 1 + 15 * 60_000)).toEqual(['shop', 'gearShop', 'skinShop', 'traitShop', 'smith']); // C.549: 15분 뒤 떠남
  });
  it('종족 설정 검사: 시장 자리 이름·위치가 틀리면 오류, 옛 room.props.shop·market 은 알 수 없는 물건', () => {
    const base = JSON.parse(readFileSync('src/data/factions/hollow.json', 'utf8'));
    expect(() => parseFactionConfig({ ...base, market: { props: { tavern: '술집' } } })).toThrow(/market\.props\.tavern/);
    expect(() => parseFactionConfig({ ...base, market: { layout: { shop: { x: 200, y: 1 } } } })).toThrow(/market\.layout\.shop/);
    expect(() => parseFactionConfig({ ...base, room: { ...base.room, props: { ...base.room.props, shop: '상점' } } })).toThrow(/room\.props\.shop/);
    expect(() => parseFactionConfig({ ...base, room: { ...base.room, props: { ...base.room.props, market: '장터' } } })).toThrow(/room\.props\.market/);
  });
  it('그림 키 자리: scene.market·prop.market(월드맵 시장)·prop.wanderer (비어 있음 = 임시 배경)', () => {
    const m = readFileSync('src/data/art/manifest.ts', 'utf8');
    // 2026-11-03 사용자 그림: 월드맵 시장 = prop-market.png, 수레 그림 = 우라하라(prop-wanderer.webp) — 둘 다 파일 규칙(목록은 빈 칸)
    for (const k of ['scene.market', 'prop.market']) expect(m).toContain(`'${k}': {}`);
    expect(m).toContain("'prop.wanderer': { scale: 1.7 }"); // C.450: 우라하라 도트(사람 키)
  });
});

describe('127장 2·3 화면 연결 (app.ts)', () => {
  const app = uiSource('app');
  it('월드맵 시장 → 시장 화면, 안의 온천·상점·우라하라 창 (C.215: 방 장터 물건 폐기)', () => {
    expect(app).toContain("onMarket: () => { worldAt = 'market'; openMarket(faction, s); }");
    expect(app).toMatch(/=> marketView\([\s\S]*open\('market', \(\) => \{/);
    expect(app).toContain("mode: 'wanderer'");
  });
  it('C.549 (GDD 5-5): 우라하라 도착 노란 알림은 없앴다 — 마주침 확인 창 + 머리 줄 남은 시간 칩', () => {
    expect(app).not.toContain('wandererAnnounced');
    expect(app).toContain('tickWandererChip');
  });
  it('온천이 저절로 끝나면 방으로, 월드맵에서 들어갔으면 월드맵으로 (GDD 241-E 1)', () => {
    expect(app).toContain("if (!backLabel) return nestScreen();");
    expect(app).toContain("spaLeaving = true; // 이미 나온 뒤라");
  });
  it('우라하라 배지 = 월드맵 시장 (방에는 없음)', () => {
    expect(readFileSync('src/ui/worldMapView.ts', 'utf8')).toContain("if (p === 'market' && here)");
    expect(readFileSync('src/ui/roomView.ts', 'utf8')).not.toContain("p === 'market'");
  });
});

describe('129장 1·2 슬롯 제목 · 종족 소개', () => {
  const H = getFaction('hollow');
  const S = getFaction('shinigami');
  const ok = (o: Partial<{ factionId: string; tierIndex: number; rank: number | null; rebirths: number }>) => ({ slot: 1, state: 'ok' as const, factionId: 'shinigami', tierIndex: 1, expeditions: 7, playedAt: null, inExpedition: false, ...o });
  it('제목 = 등급 이름만 (단계 숫자·종족·원정 횟수 없음)', () => {
    expect(slotTitle(ok({}), S)).toBe('영술원 학생');
    expect(slotLine(ok({}), FACTIONS).main).toBe('영술원 학생');
    expect(slotLine(ok({ factionId: 'hollow', tierIndex: 2 }), FACTIONS).main).toBe('아쥬커스');
  });
  it('칭호가 있으면 칭호, 환생했을 때만 +환생 n회', () => {
    expect(slotTitle(ok({ factionId: 'hollow', tierIndex: 4, rank: 3 }), H)).toBe('에스파다 No.3');
    expect(slotTitle(ok({ rebirths: 2 }), S)).toBe('영술원 학생 +환생 2회');
    expect(slotTitle(ok({ rebirths: 0 }), S)).toBe('영술원 학생');
  });
  it('종족 선택 카드는 아이콘·이름만 — 한 줄 소개(tagline)는 다시 뺐다 (GDD 241-A 2, 193장 10 을 되돌림)', () => {
    expect(readFileSync('src/ui/startView.ts', 'utf8')).not.toContain("'bha-species__tagline'");
  });
});

describe('128장 6 온천 화면 개편', () => {
  const v = readFileSync('src/ui/spaView.ts', 'utf8');
  const css = readFileSync('src/ui/bha/spa.css', 'utf8');
  it('화면 전체 장면 + 걸어 들어와 앉는 연출 + 왼쪽 위 [방으로 돌아가기]·ⓘ + 머리 위 상태 창', () => {
    expect(v).toContain("mountApp(root, { cls: 'bha-spa bha-v2' }, scene)"); // C.284 (GDD 183장 화면 A, v2 S01~S05)
    expect(v).toContain("el('div', 'bha-spa__actor is-entering')");
    expect(v).toContain("actor.classList.add('is-seated')"); // C.208 (GDD 132장 4): 계단식 입수 끝에 앉는다
    expect(v).toContain("el('div', 'bha-room__status bha-spa__status')");
    expect(v).toContain("infoTip('쉬는 중'");
    expect(v).not.toContain('lcdPage(');
    expect(css).toContain('.bha-spa__actor.is-walking .bha-char__body'); // C.208: 걷기는 SPA_PATH 평지 칸
    expect(css).toMatch(/\.bha-spa__hud \{ position: absolute; top: [^;]+; left: /);
  });
});
