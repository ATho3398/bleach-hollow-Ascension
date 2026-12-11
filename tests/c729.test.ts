// C.729 (GDD 9-1 v6.459): 전설 장신구 '슈퍼 부대장 완장' — 구현만(고유 효과 미정) + 장비 그림(완장·대장 하오리·기본 사신복)
import { describe, expect, it } from 'vitest';
import { readdirSync } from 'node:fs';
import { GEAR_KIND_ICONS, getGearLegend, legendsOfKind } from '../src/data/gear';
import { gearIconId } from '../src/ui/equipView';
import { GEAR_NAMED } from '../src/data/gear';
import { createTestItem, parseTestGearId, testGearIds } from '../src/engine/testMode';
import { newSaveData } from '../src/game';
import { gearName } from '../src/inventory';
import { blueprintName } from '../src/engine/blueprint';
import { getFaction } from '../src/data/factions';
import { iconImage } from '../src/ui/bha/dom';
import wanderer from '../src/data/shop/wanderer.json';

describe('C.729 슈퍼 부대장 완장', () => {
  it('전설 장신구 목록 끝에 있다', () => {
    const def = getGearLegend('lg-super-armband');
    expect(def).toMatchObject({ name: '슈퍼 부대장 완장', kind: 'accessory' });
    expect(legendsOfKind('accessory').at(-1)?.id).toBe('lg-super-armband');
  });
  it('설계도가 떠돌이 전설 설계도 묶음에 있다', () => {
    const items = (wanderer as { items: { id: string; item?: string; group?: string }[] }).items;
    expect(items.find((i) => i.id === 'w-bp-lg-super-armband')).toMatchObject({ item: 'bp:legend:lg-super-armband', group: 'w-bp-legend' });
  });
  it('제 그림 파일이 있고, 없으면 장신구 아이콘으로 돌아간다', () => {
    expect(iconImage('gear-lg-super-armband', readdirSync('public/art'))?.src).toMatch(/art\/gear-lg-super-armband\.png$/);
    expect(iconImage('gear-lg-super-armband', [])).toMatchObject({ src: null, fallback: 'i-title' });
    expect(iconImage('gear-no-such-legend')).toBeNull(); // C.828: 실제 전설(왕건 등)은 그림 바꾸기 도구로 항목이 생길 수 있다
  });
  it('대장 하오리 = 제 그림, 방어구 노말~영웅 = 기본 사신복 그림, 그림 없는 전설·장신구 = 종류 아이콘', () => {
    expect(gearIconId('armor', 'legendary', 'lg-captain-haori')).toBe('gear-lg-captain-haori');
    expect(gearIconId('accessory', 'legendary', 'lg-super-armband')).toBe('gear-lg-super-armband');
    for (const g of ['normal', 'rare', 'epic']) expect(gearIconId('armor', g)).toBe('gear-armor');
    // C.828: 그림 없는 전설 = 종류 아이콘 — 그림 바꾸기 도구로 그림이 생기면 제 그림 (데이터 기준으로 본다)
    const own = (id: string) => (iconImage(id)?.src ? id : null);
    expect(gearIconId('armor', 'legendary', 'lg-ouken')).toBe(own('gear-lg-ouken') ?? GEAR_KIND_ICONS.armor);
    expect(gearIconId('armor', 'legendary', 'lg-odd-dogi')).toBe('gear-lg-odd-dogi'); // C.784 어딘가 이상한 도복
    // C.804: 견성겸·사신대행증·은백풍화사·의혼환 제 그림
    for (const id of ['lg-kenseikan', 'lg-substitute-badge', 'lg-ginpaku', 'lg-gikongan']) {
      expect(gearIconId('accessory', 'legendary', id)).toBe(`gear-${id}`);
      expect(iconImage(`gear-${id}`, readdirSync('public/art'))?.src).toMatch(new RegExp(`art/gear-${id}\\.png$`));
    }
    expect(getGearLegend('lg-odd-dogi')).toMatchObject({ name: '어딘가 이상한 도복', kind: 'armor' });
    expect(gearIconId('accessory', 'epic')).toBe(own('gear-accessory') ?? GEAR_KIND_ICONS.accessory);
    // C.788 (GDD 9-1 v6.512): 체력 방어구 노말~영웅 = 흰 옷 그림, 다른 방어구 옵션은 기본 사신복
    for (const g of ['normal', 'rare', 'epic']) expect(gearIconId('armor', g, undefined, undefined, 'hp')).toBe('gear-armor-hp');
    expect(gearIconId('armor', 'rare', undefined, undefined, 'def')).toBe(own('gear-armor-def') ?? 'gear-armor');
    expect(gearIconId('armor', 'legendary', 'lg-ouken', undefined, 'hp')).toBe(own('gear-lg-ouken') ?? GEAR_KIND_ICONS.armor);
  });
  it('부대장 완장 = 이름 있는 영웅 장신구: 이름·그림·테스트 모드 생성', () => {
    expect(GEAR_NAMED).toEqual([{ id: 'ep-vice-armband', name: '부대장 완장', kind: 'accessory', grade: 'epic' }]);
    expect(testGearIds()).toContain('named:ep-vice-armband');
    expect(parseTestGearId('named:ep-vice-armband')).toEqual({ kind: 'accessory', opt: null, named: 'ep-vice-armband' });
    const s = newSaveData('shinigami', 0);
    expect(createTestItem(s, { kind: 'gear', id: 'named:ep-vice-armband', count: 1, grade: 'normal', plus: 0 }, 0)).toBeTruthy();
    const it = s.shared.gear.items.at(-1)!;
    expect(it).toMatchObject({ kind: 'accessory', grade: 'epic', name: '부대장 완장' });
    expect(gearName(it, getFaction('shinigami'))).toBe('부대장 완장');
    expect(gearIconId(it.kind, it.grade, it.legend, it.name)).toBe('gear-ep-vice-armband');
    expect(gearIconId('accessory', 'epic', undefined, '없는 이름')).toBe(iconImage('gear-accessory')?.src ? 'gear-accessory' : GEAR_KIND_ICONS.accessory);
  });
  it('C.790 (GDD 9-1 v6.514): 마방 = 퀸시 제복(등급) · 체력 = 아란칼 의복(등급) · 양방 = 사신 도복(등급), 나머지는 옛 이름', () => {
    const F = getFaction('shinigami');
    expect(gearName({ kind: 'armor', grade: 'rare', opt: 'spr' }, F)).toBe('퀸시 제복(레어)');
    expect(gearName({ kind: 'armor', grade: 'normal', opt: 'spr' }, F)).toBe('퀸시 제복(노멀)');
    expect(gearName({ kind: 'armor', grade: 'epic', opt: 'hp' }, F)).toBe('아란칼 의복(영웅)');
    expect(gearName({ kind: 'armor', grade: 'rare', opt: 'both' }, F)).toBe('사신 도복(레어)');
    expect(gearName({ kind: 'armor', grade: 'rare', opt: 'def' }, F)).toMatch(/^레어 물방 /);
    expect(gearName({ kind: 'armor', grade: 'legendary', legend: 'lg-ouken' }, F)).toBe('왕건');
    expect(blueprintName('bp:armor:spr', F)).toBe('퀸시 제복(영웅) 설계도');
  });
});
