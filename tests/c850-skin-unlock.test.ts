// C.850 (GDD 15절 '시작 모습·속성 스킨' v6.565, 사용자 원문 4): 호로 시작 = 보라 스킨(종족 설정 startSkin) · 속성 스킨 = 그 속성 누적 흡수 provisional 기준(숨은 조건) → 홈에 오면 받고 창 한 번
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { applyStartLook, claimSkinUnlocks, migrateSave, newSaveData, SAVE_FORMAT_VERSION, type SaveData } from '../src/game';
import { getFaction } from '../src/data/factions';
import { getSkin } from '../src/data/skins';
import { characterSkinEntries } from '../src/data/skins/lookOptions';
import { skinItemId } from '../src/data/shop';
import { BALANCE } from '../src/config/balance';
import { recordEvolutionAbsorb } from '../src/engine/evolution/evolution';
import { skinUnlocksDue } from '../src/engine/skinUnlock';
import { charArt } from '../src/data/art/manifest';

const NOW = 1_800_000_000_000;
const NEED = BALANCE.provisional.skinUnlock.elementAbsorbs;
/** 속성 색 = 종족 설정 skinColors 의 element (C.875 — 코드 상수에서 데이터로) */
const ELEMENT_SKIN_IDS: string[] = (getFaction('hollow').skinColors?.colors ?? []).flatMap((c) => (c.element ? [c.element] : []));

describe('① 시작 모습 = 보라 호로 (종족 설정 startSkin)', () => {
  it('호로 새 세이브 = 추첨 없이 hollowstart 보유·장착 (난수와 상관없이)', () => {
    expect(getFaction('hollow').startSkin).toBe('hollowstart');
    for (const r of [0, 0.3, 0.99]) {
      const s = newSaveData('hollow', NOW);
      expect(applyStartLook(s, getFaction('hollow'), r)).toBe('hollowstart');
      expect(s.skin).toBe('hollowstart');
      expect(s.shared.cosmetics).toContain(skinItemId('hollowstart'));
    }
  });
  it('사신 = 설정값 없음 → 지금 그대로(기본 외형)', () => {
    expect(getFaction('shinigami').startSkin).toBeNull();
    const s = newSaveData('shinigami', NOW);
    expect(applyStartLook(s, getFaction('shinigami'), 0.5)).toBeNull();
    expect(s.skin).toBeNull();
  });
  it('그림 = 0단계 덩치 색만 바꾼 종이인형 (hb-start · hb-el-<속성> 폴더)', () => {
    const rig = JSON.parse(readFileSync('src/data/art/rig/humanoid.json', 'utf8')) as { looks: Record<string, { artFolder?: string }> };
    expect(rig.looks['brute-start']!.artFolder).toBe('hb-start');
    for (const el of ELEMENT_SKIN_IDS) {
      expect(rig.looks[`brute-el-${el}`]!.artFolder).toBe(`hb-el-${el}`);
      expect(readdirSync(`public/art/rig/humanoid/hb-el-${el}`).filter((f) => f.endsWith('.png')).length).toBe(10);
      expect(charArt('hollow', 0, 'char.hollow', '/', undefined, undefined, `hollow${el}`).rig?.look).toBe(`brute-el-${el}`);
    }
    expect(charArt('hollow', 0, 'char.hollow', '/', undefined, undefined, 'hollowstart').rig?.look).toBe('brute-start');
  });
});

describe('② 속성 스킨 숨은 조건', () => {
  it('속성 8개마다 스킨 1개 (호로만, 상점 아님)', () => {
    for (const el of ELEMENT_SKIN_IDS) {
      const d = getSkin(`hollow${el}`)!;
      expect([d.factionId, d.unlockElement, d.startOnly, d.tier]).toEqual(['hollow', el, true, 1]);
    }
    expect(skinUnlocksDue('shinigami', { water: 999 }, [])).toEqual([]);
  });
  it('누적 흡수 = 진화해도 이어짐 (단계 기록과 따로)', () => {
    const s = newSaveData('hollow', NOW);
    for (let i = 0; i < 3; i++) recordEvolutionAbsorb(s.evolution, 'fire');
    recordEvolutionAbsorb(s.evolution, 'water', {}, false); // 능력치만 흡수 = 안 셈
    s.evolution.elementAbsorbs = {}; // 진화 때 단계 기록만 0
    expect(s.evolution.lifeElementAbsorbs).toEqual({ fire: 3 });
  });
  it('조건 채움 → 홈 진입(claim) → 1번만 받음 + 런 로그 · 기준 아래는 없음', () => {
    const s = newSaveData('hollow', NOW);
    s.evolution.lifeElementAbsorbs = { water: NEED, fire: NEED - 1 };
    expect(claimSkinUnlocks(s, NOW)).toEqual(['hollowwater']);
    expect(claimSkinUnlocks(s, NOW + 1)).toEqual([]);
    expect(s.shared.cosmetics).toContain(skinItemId('hollowwater'));
    expect(s.runLog.skinUnlocks).toEqual([{ at: NOW, skinId: 'hollowwater', element: 'water', absorbs: NEED, tierIndex: 0 }]);
    s.evolution.lifeElementAbsorbs = { water: NEED, fire: NEED, kyo: NEED };
    expect(claimSkinUnlocks(s, NOW + 2)).toEqual(['hollowfire', 'hollowkyo']); // 여러 개 = 차례로
  });
  it('사신은 영향 없음', () => {
    const s = newSaveData('shinigami', NOW);
    s.evolution.lifeElementAbsorbs = Object.fromEntries(ELEMENT_SKIN_IDS.map((el) => [el, 999]));
    const before = [...s.shared.cosmetics];
    expect(claimSkinUnlocks(s, NOW)).toEqual([]);
    expect(s.shared.cosmetics).toEqual(before);
    expect(s.runLog.skinUnlocks).toBeUndefined();
  });
  it('스킨 탭 (C.875 색 고르기): 속성 스킨은 따로 칸이 아니라 기본 호로 카드 하나의 색 칩 — 못 연 색 = 자물쇠 칩', () => {
    expect(ELEMENT_SKIN_IDS).toHaveLength(8);
    const rows = characterSkinEntries('hollow', { test: false, owned: [skinItemId('hollowstart'), skinItemId('hollowwater')], dex: [] });
    expect(rows.filter((r) => r.secret)).toEqual([]);
    const card = rows.filter((r) => r.variants.some((v) => v.id.startsWith('hollow') && getSkin(v.id)?.colorName));
    expect(card).toHaveLength(1);
    expect(card[0]!.variants.filter((v) => v.locked)).toHaveLength(ELEMENT_SKIN_IDS.length - 1);
    expect(card[0]!.variants.find((v) => v.id === 'hollowwater')!.locked).toBeUndefined();
    expect(characterSkinEntries('shinigami', { test: false, owned: [], dex: [] }).some((r) => r.secret || r.colorPick)).toBe(false);
  });
  it('조건 문구가 화면 어디에도 없음 (UI 코드·도움말·튜토리얼 데이터 — C.876 비공개로 되돌림)', () => {
    const files: string[] = [];
    const walk = (d: string) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (/\.(ts|json)$/.test(f)) files.push(p); } };
    ['src/ui', 'src/data/help', 'src/data/tutorials'].forEach(walk);
    for (const p of files) {
      const t = readFileSync(p, 'utf8');
      expect(t, p).not.toMatch(/skinUnlock\.elementAbsorbs|lifeElementAbsorbs|unlockElement/);
    }
    const ui = readFileSync('src/ui/bha/skinPick.ts', 'utf8');
    expect(ui).toContain("'스킨 획득!'");
    expect(ui).toContain("'새 색!'");
  });
});

describe('③ 세이브 형식 137 마이그레이션', () => {
  it('진행 중 호로 세이브 = 지금 모습 그대로 + 시작 스킨 보유만 · 누적 흡수 = 런 로그에서', () => {
    expect(SAVE_FORMAT_VERSION).toBeGreaterThanOrEqual(137);
    const s = newSaveData('hollow', NOW);
    s.skin = 'grandfisher'; // C.884: 옛 거구는 없앤 외형(→ 보라) — 지금 모습 그대로 확인은 그랜드피셔로
    s.shared.cosmetics.push(skinItemId('grandfisher'));
    const raw = JSON.parse(JSON.stringify(s)) as Record<string, unknown> & { meta?: Record<string, unknown>; evolution: Record<string, unknown>; runLog: { absorbs: unknown[] } };
    raw.meta = { ...(raw.meta ?? {}), format: 136 };
    delete raw.evolution.lifeElementAbsorbs;
    raw.evolution.elementAbsorbs = { earth: 2 };
    const ab = (element: string, absorbed = true, mode?: string) => ({ runId: 1, enemyId: 'x', element, rare: false, absorbed, traitId: null, lap: 1, ...(mode ? { mode } : {}) });
    raw.runLog.absorbs = [ab('water'), ab('water'), ab('water', false), ab('fire', true, 'stat'), ab('earth')];
    const m = migrateSave(raw) as SaveData;
    expect(m.skin).toBe('grandfisher');
    expect(m.shared.cosmetics).toContain(skinItemId('hollowstart'));
    expect(m.evolution.lifeElementAbsorbs).toEqual({ water: 2, earth: 2 });
  });
});
