// C.924 (GDD 9-1 · 17절): 테스트 모드 무기 형태 변경 — 칼날·코등이·손잡이 부품 목록, 조합 바꾸기, 없는 키는 기본으로, 칼 그림 자르기·부품 자리.
import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ART_FILES, findArtFile } from '../src/data/art/files';
import { BUILTIN, bladeOptions, cycleLook, DEFAULT_WEAPON_LOOK, isDefaultLook, keptRuns, LOOK_ANCHOR, lookOptions, partFiles, partPlace, resolveWeaponLook } from '../src/engine/weaponLook';
import { loadTestConfig } from '../src/engine/testMode';
import { KATANA_ARTS } from '../src/ui/weaponView';
import { lookMainArtKey, lookPartArtKey } from '../src/ui/weaponView';
import { getFaction } from '../src/data/factions';

const FAKE = ['weapon-guard.png', 'weapon-guard-ph-round.png', 'weapon-guard-mine.webp', 'weapon-guard-Bad Name.png', 'weapon-handle-ph-red.png', 'weapon-handle-a.png', 'sub/weapon-guard-x.png'];

describe('부품 목록', () => {
  it('칼날 = 지금 진화체 칼 + 칼 그림 19종(기본 2 + 특수 17), 그림 파일이 모두 있음', () => {
    const b = bladeOptions();
    expect(b[0]!.id).toBe('');
    expect(b.length).toBe(20);
    for (const o of b.slice(1)) {
      expect(KATANA_ARTS[o.katana], o.katana).toBeTruthy();
      expect(findArtFile(o.katana), o.katana).toBeTruthy();
      expect(findArtFile(o.blade), o.blade).toBeTruthy();
    }
  });
  it('코등이·손잡이 = 기본(그림에 포함) + public/art/weapon-<부위>-<id> 파일 (정면도 weapon-guard.png·하위 폴더·대문자/띄어쓰기 이름은 안 셈)', () => {
    const files = (p: 'guard' | 'handle') => partFiles(p, FAKE).filter((f) => !f.zoom).map((f) => f.id); // C.991: 앞쪽 parts.json items(확대 그림 zoom 있음) 뒤에 파일
    expect(files('guard')).toEqual(['mine', 'ph-round']);
    expect(files('handle')).toEqual(['a', 'ph-red']);
    expect(lookOptions('guard', FAKE)[0]!.id).toBe(BUILTIN);
    const ph = partFiles('guard', FAKE).find((f) => f.id === 'ph-round')!;
    expect(ph.provisional).toBe(true);
    expect(ph.art).toBe('weapon.guard.ph-round');
    expect(partFiles('guard', FAKE).find((f) => f.id === 'mine')!.name).toBe('mine'); // 이름 없으면 id
  });
  it('자리표시 그림 3종씩이 실제로 있고 빌드 목록에 뜸', () => {
    expect(partFiles('guard').filter((f) => f.provisional).length).toBe(3);
    expect(partFiles('handle').filter((f) => f.provisional).length).toBe(3);
    for (const f of [...partFiles('guard'), ...partFiles('handle')]) expect(existsSync(new URL(`../public/art/${f.art.replace(/\./g, '-')}.png`, import.meta.url)), f.art).toBe(true);
    expect(ART_FILES.length).toBeGreaterThan(0);
  });
});

describe('조합 바꾸기 · 없는 키', () => {
  it('없는 id·깨진 값은 기본으로', () => {
    expect(resolveWeaponLook({ blade: 'nope', guard: 'gone', handle: 'ph-red' }, FAKE)).toEqual({ blade: '', guard: BUILTIN, handle: 'ph-red' });
    expect(resolveWeaponLook(null)).toEqual(DEFAULT_WEAPON_LOOK);
    expect(resolveWeaponLook({ guard: 3 as unknown as string })).toEqual(DEFAULT_WEAPON_LOOK);
  });
  it('이전·다음은 목록을 돌고 다른 부품은 그대로', () => {
    let l = { ...DEFAULT_WEAPON_LOOK };
    l = cycleLook(l, 'guard', 1, FAKE);
    expect(l).toEqual({ blade: '', guard: 't1', handle: BUILTIN }); // C.991 목록 첫 칸 = 1번 코등이
    l = cycleLook(l, 'guard', -1, FAKE);
    l = cycleLook(l, 'guard', -1, FAKE);
    expect(l.guard).toBe('ph-round'); // 맨 앞에서 뒤로 = 끝
    expect(cycleLook(DEFAULT_WEAPON_LOOK, 'blade', -1).blade).toBe(bladeOptions().at(-1)!.id);
    expect(isDefaultLook(DEFAULT_WEAPON_LOOK)).toBe(true);
    expect(isDefaultLook(l)).toBe(false);
  });
  it('테스트 설정: 조합을 읽고, 모양이 깨지면 버림(속도는 그대로)', () => {
    const st = (v: unknown) => ({ getItem: () => JSON.stringify(v) }) as never;
    expect(loadTestConfig(st({ speed: 2, weaponLook: { blade: 'dark-saw', guard: 'ph-wide', handle: BUILTIN } })).weaponLook).toEqual({ blade: 'dark-saw', guard: 'ph-wide', handle: BUILTIN });
    expect(loadTestConfig(st({ speed: 2, weaponLook: { blade: 1 } }))).toEqual({ speed: 2 });
  });
});

describe('칼 그림 층', () => {
  it('고른 부품 구간만 잘라 냄 (칼날 구간은 늘 남김)', () => {
    const { handleEnd: H, guardEnd: G } = LOOK_ANCHOR;
    expect(keptRuns({ guard: BUILTIN, handle: BUILTIN }, 212)).toEqual([[0, 212]]);
    expect(keptRuns({ guard: 'x', handle: BUILTIN }, 212)).toEqual([[0, H], [G, 212]]);
    expect(keptRuns({ guard: BUILTIN, handle: 'x' }, 212)).toEqual([[H, 212]]);
    expect(keptRuns({ guard: 'x', handle: 'x' }, 212)).toEqual([[G, 212]]);
  });
  it('부착 자리: 코등이 가운데 = (guardX, 축) · 손잡이 오른쪽 끝 = handleEnd · 보정 dx·dy', () => {
    expect(partPlace('guard', { w: 6, h: 26 }, 16)).toEqual({ x: LOOK_ANCHOR.guardX - 3, y: 3 });
    expect(partPlace('handle', { w: 50, h: 10 }, 40)).toEqual({ x: LOOK_ANCHOR.handleEnd - 50, y: 35 });
    expect(partPlace('handle', { w: 50, h: 10 }, 16, { dx: 1, dy: -2 })).toEqual({ x: LOOK_ANCHOR.handleEnd - 49, y: 9 });
  });
  it('칼날을 고르면 메인 칼·칼날 확대가 그 그림, 안 고르면 원래 규칙(진화체 칼)', () => {
    const f = getFaction('shinigami');
    expect(lookMainArtKey(f, null, null)).toBe(f.weaponArt);
    expect(lookMainArtKey(f, null, { ...DEFAULT_WEAPON_LOOK, blade: 'white-samo' })).toBe('weapon.katana.white-samo');
    expect(lookPartArtKey({ ...DEFAULT_WEAPON_LOOK, blade: 'white-samo' }, 'blade')).toBe('weapon.blade.white-samo');
    expect(lookPartArtKey(DEFAULT_WEAPON_LOOK, 'guard')).toBeNull();
    expect(lookPartArtKey({ ...DEFAULT_WEAPON_LOOK, guard: 'ph-round' }, 'guard')).toBe('weapon.guard.ph-round');
    expect(lookPartArtKey({ ...DEFAULT_WEAPON_LOOK, guard: 'gone' }, 'guard')).toBeNull();
  });
});
