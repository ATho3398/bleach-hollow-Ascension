// C.605 (GDD 8-9 v6.316): 기본 훈련 인형 = 수련장 짚 인형 그림 · 무적 · 공격 안 함 (창 기본값도), 무적 적 체력 = ∞
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { PRACTICE_DUMMY, PRACTICE_DUMMY_ART, PRACTICE_DUMMY_DEFAULTS, ENEMIES } from '../src/data/enemies';
import { enemyArt, ART_MANIFEST } from '../src/data/art/manifest';
import { PRACTICE_DUMMY_ID, practiceFlagsOf } from '../src/engine/practiceArena';
import { applyTestArenaParams } from '../src/engine/testMode';
import { getFaction } from '../src/data/factions';
import { uiSource } from './helpers/uiSource';

describe('기본 훈련 인형 (GDD 8-9 v6.316)', () => {
  it('창 기본값 = 공격 안 함 · 무적 (데이터 practice.json), 도감 적 = 공격함 · 죽음', () => {
    expect(PRACTICE_DUMMY_DEFAULTS).toEqual({ attacks: false, immortal: true });
    expect(practiceFlagsOf(PRACTICE_DUMMY_ID)).toEqual({ attacks: false, immortal: true });
    expect(practiceFlagsOf(ENEMIES[0]!.id)).toEqual({ attacks: true, immortal: false });
    const p: Parameters<typeof applyTestArenaParams>[0] = {};
    applyTestArenaParams(p, practiceFlagsOf(PRACTICE_DUMMY_ID));
    expect(p.enemyPassive).toBe(true);
    expect(p.enemyImmortal).toBe(true);
  });

  it('수련장 처음 고르기 · 적을 바꾸면 그 적의 공격·무적 기본값 (창)', () => {
    expect(uiSource('app')).toContain('...practiceFlagsOf(PRACTICE_DUMMY_ID) }');
    const arena = readFileSync('src/ui/testModeArena.ts', 'utf8');
    expect(arena).toContain('flags: practiceFlagsOf,');
    expect(arena).toContain('foeSel.onchange = () => { refill(); refillFlags(); };');
  });

  it('전투 그림 = 방 수련장 그림 키(두 종족 같은 방 물건 키 prop.altar)로 — 그림 파일이 있으면 그 파일', () => {
    expect(PRACTICE_DUMMY_ART).toBe('prop.altar');
    for (const id of ['hollow', 'shinigami']) expect(getFaction(id).room?.props?.altar).toBeTruthy();
    expect(ART_MANIFEST[`enemy.${PRACTICE_DUMMY.id}`]?.alias).toBe(PRACTICE_DUMMY_ART);
    const a = enemyArt(PRACTICE_DUMMY.id, '/', ART_MANIFEST, ['prop-altar.webp']);
    expect(a?.src).toBe('/art/prop-altar.webp');
    expect(enemyArt(PRACTICE_DUMMY.id, '/', ART_MANIFEST, [])).toBeNull(); // 파일이 없으면 옛 자리표시
  });

  it('무적 적 체력 바 = 가득 + ∞ · 종족 분기 없음', () => {
    const bv = uiSource('battleView');
    expect(bv).toContain("enemyHp.nowEl.textContent = '∞'");
    for (const f of ['src/engine/practiceArena.ts', 'src/ui/testModeArena.ts']) expect(readFileSync(f, 'utf8')).not.toMatch(/'hollow'|'shinigami'/);
  });
});
