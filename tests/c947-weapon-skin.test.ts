// C.947 (GDD 5-2 '무기 스킨'): 되어 본 진화체·단계의 무기만 바꿔 들기 + 그림이 같은 단계 스킨 합치기
import { existsSync, readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { charArt, enemyArt, isFemaleRigLook, withWeaponSkin } from '../src/data/art/manifest';
import { boneMatrices, HUMANOID, installRigMotions, layerMatrix, lookLayers, MOTIONS, MOTION_SETS, motionLook, resolveMotions, RIG_PACKS, samplePose, WEAPON_KINDS, WEAPON_LOOK_SEP, weaponKindOf, weaponLook, type Look, type PartArt } from '../src/data/art/rig/pose';
import { RIG_MOTIONS_RAW } from '../src/data/art/rig/motionsData';
import { FACTIONS } from '../src/data/factions';
import { mergedTierLook } from '../src/data/skins';
import { characterSkinEntries } from '../src/data/skins/lookOptions';
import { SHOP_SKIN_SUBTABS, SKIN_SUBTABS } from '../src/data/shop';
import { roomOf } from '../src/engine/faction';
import { artSkinOf, bodyWeaponOf, equipSkin, equipWeaponSkin, migrateSave, newSaveData, newTrack, ownedWeaponSkins, reachedTiers, SAVE_FORMAT_VERSION, switchTrack, TRACK_KEYS, type SaveData } from '../src/game';
import { evolvedArtOf } from '../src/ui/evolvedArt';

beforeAll(() => installRigMotions(RIG_MOTIONS_RAW));

const copy = (s: SaveData): SaveData => JSON.parse(JSON.stringify(s)) as SaveData;
const at = (factionId: string, tierIndex: number): SaveData => {
  const s = newSaveData(factionId, 1000);
  s.evolution.tierIndex = tierIndex;
  return s;
};
const bodyOf = (s: SaveData) => charArt(s.factionId, s.evolution.tierIndex, roomOf(FACTIONS.find((f) => f.id === s.factionId)!).characterArt, '/', undefined, undefined, artSkinOf(s), undefined, s.gender);
const armed = Object.entries(HUMANOID.looks).filter(([, l]) => typeof l.weapon === 'object');

describe('무기 바꾼 외형', () => {
  it('무기를 든 모든 외형이 다른 무기를 들 수 있고, 외형 목록에는 안 나온다', () => {
    expect(WEAPON_KINDS.map((w) => [w.id, w.name, w.blade])).toEqual([['sword', '칼', true], ['branch', '나뭇가지', false]]);
    for (const w of WEAPON_KINDS) expect(existsSync(`public/${w.src}`), w.src).toBe(true);
    expect(armed.length).toBeGreaterThan(10);
    for (const [id] of armed) for (const w of WEAPON_KINDS) {
      const look = weaponLook(id, w.id);
      expect(weaponKindOf(look)).toBe(w.id);
      expect(isFemaleRigLook(look)).toBe(isFemaleRigLook(id));
      expect(existsSync(`public/art/rig/humanoid/still/${look}.png`), look).toBe(true);
    }
    for (const p of RIG_PACKS) expect(Object.keys(p.rig.looks).filter((k) => k.includes(WEAPON_LOOK_SEP))).toEqual([]);
  });
  it('손 기준점: 나뭇가지·칼을 오가도 제자리, 칼집은 칼에만, 몸·머리는 그대로', () => {
    const atOf = (l: Look) => (l.weapon as PartArt).at;
    for (const [id, look] of armed) for (const w of WEAPON_KINDS) {
      if (w.id === look.weaponKind) continue;
      const l = HUMANOID.looks[weaponLook(id, w.id)]!;
      const d = w.id === 'branch' ? 1 : -1;
      expect(atOf(l)).toEqual([atOf(look)[0] + d, atOf(look)[1] + 2 * d]);
      expect(typeof l.scabbard === 'object').toBe(w.id === 'sword');
      const rest = (x: string) => lookLayers(HUMANOID, x).filter((y) => y.slot !== 'weapon' && y.slot !== 'scabbard');
      expect(rest(weaponLook(id, w.id))).toEqual(rest(id));
    }
  });
  it('모든 동작·모든 순간 무기 손잡이가 원래 무기와 같은 손 자리에 붙어 있다', () => {
    for (const [id, look] of armed) {
      const other = weaponLook(id, look.weaponKind === 'sword' ? 'branch' : 'sword');
      for (const m of Object.values(resolveMotions(HUMANOID, MOTIONS, MOTION_SETS, look.body))) for (let i = 0; i <= 8; i++) {
        expect(m.duration).toBeGreaterThan(0);
        const mats = boneMatrices(HUMANOID, samplePose(HUMANOID, m, (m.duration * i) / 8), look.body);
        // 손 자리 = 무기 뼈의 관절. 두 무기 그림 안에서 관절이 놓이는 칸의 차이는 d(1, 2)뿐이다
        const [a, b] = [id, other].map((x) => layerMatrix(HUMANOID, mats, lookLayers(HUMANOID, x).find((l) => l.slot === 'weapon')!));
        expect(Math.hypot(a![4] - b![4], a![5] - b![5])).toBeCloseTo(Math.hypot(1, 2), 5);
        expect(b!.slice(0, 4)).toEqual(a!.slice(0, 4));
      }
    }
  });
  it('해방 외형으로 바뀌는 순간에도 같은 무기', () => {
    const swap = { ...Object.values(MOTIONS)[0]!, swapAt: 10 };
    const look = motionLook(HUMANOID, weaponLook('arrancar-base-f', 'branch'), swap, 10);
    expect(look).toBe('arrancar-base-f-released--branch');
    expect(weaponKindOf(look)).toBe('branch');
  });
});

describe('그림', () => {
  it('나뭇가지를 끼운 사신: 방·전투·진화 연출이 같은 그림, 적은 그대로', () => {
    const s = at('shinigami', 2);
    expect(equipWeaponSkin(s, 'branch')).toBe(true);
    expect(bodyOf(s).rig!.look).toBe('shinigami-base--branch');
    expect(bodyOf(s).src).toBe('/art/rig/humanoid/still/shinigami-base--branch.png');
    expect(evolvedArtOf(roomOf(FACTIONS.find((f) => f.id === 'shinigami')!), s).rig!.look).toBe('shinigami-base--branch');
    s.gender = 'female';
    expect(bodyOf(s).rig!.look).toBe('shinigami-base-f--branch');
    expect(equipWeaponSkin(s, null)).toBe(true);
    expect(bodyOf(s).rig!.look).toBe('shinigami-base-f');
    expect(enemyArt('hollow-normal')?.rig?.look ?? '').not.toContain(WEAPON_LOOK_SEP);
  });
  it('무기를 못 바꾸는 몸은 그림 그대로', () => {
    for (const skin of ['hollowstart', 'gillian', 'wyrm', 'stag', 'scorpion', 'wraith', 'transcendent:ichigo']) {
      const draw = (k: string | null) => charArt('hollow', 0, 'char.hollow', '/', undefined, undefined, k);
      expect(draw(withWeaponSkin(skin, 'branch')), skin).toEqual(draw(skin));
    }
  });
});

describe('보유', () => {
  it('되어 본 단계의 무기만, 이미 지나온 단계도', () => {
    expect(ownedWeaponSkins(at('shinigami', 0))).toEqual(['branch']);
    expect(ownedWeaponSkins(at('shinigami', 3))).toEqual(['sword', 'branch']);
    expect(ownedWeaponSkins(at('hollow', 0))).toEqual([]);
    expect(ownedWeaponSkins(at('hollow', 3))).toEqual(['sword']);
    expect(ownedWeaponSkins(at('hollow', 0), true)).toEqual(['sword', 'branch']);
    expect(bodyWeaponOf(at('hollow', 0))).toBeNull();
    expect(bodyWeaponOf(at('shinigami', 0))).toBe('branch');
    const s = at('hollow', 3);
    expect(equipWeaponSkin(s, 'branch')).toBe(false);
    expect(s.weaponSkin).toBeNull();
  });
  it('두 트랙이 같이 가지고, 환생·합체 뒤에도 남는다', () => {
    const two = at('hollow', 0);
    two.otherTracks = [{ ...newTrack('shinigami', 1000), parkedAt: 1000 }];
    expect(ownedWeaponSkins(two)).toEqual(['branch']);
    const reborn = at('shinigami', 0);
    reborn.rebirth.count = 1;
    expect(ownedWeaponSkins(reborn)).toEqual(['sword', 'branch']);
    const fused = at('hollow', 0);
    fused.slotLog.fusions = [{ characters: [{ factionId: 'shinigami', tierIndex: 3 }] }] as unknown as SaveData['slotLog']['fusions'];
    expect(ownedWeaponSkins(fused)).toEqual(['sword', 'branch']);
  });
  it('도감: 한 종족만 키운 슬롯이면 도감 단계도 센다', () => {
    const s = at('hollow', 0);
    s.formDex = ['t4:fire:special'];
    expect(reachedTiers(s).get('hollow')).toBe(4);
    s.otherTracks = [{ ...newTrack('shinigami', 1000), parkedAt: 1000 }];
    expect(reachedTiers(s).get('hollow')).toBe(1);
  });
});

describe('사신도복 (그림이 같은 단계 스킨 합치기)', () => {
  const names = (o: { test: boolean; tier?: number }) => characterSkinEntries('shinigami', { owned: [], dex: [], ...o }).filter((e) => e.sub === 'shinigami').map((e) => e.name);
  it('카드 하나, 한 단계만 되어 봤어도 가진 것', () => {
    expect(names({ test: true })).toEqual(['1단계 혼백', '2단계 영술원 학생', '사신도복']);
    expect(names({ test: false, tier: 2 })).toEqual([]);
    expect(names({ test: false, tier: 3 })).toEqual(['사신도복']);
    expect(names({ test: false, tier: 4 })).toEqual(['사신도복']);
    expect(equipSkin(at('shinigami', 1), 'tier:3')).toBe(false);
    expect(equipSkin(at('shinigami', 2), 'tier:3')).toBe(true);
    expect(equipSkin(at('shinigami', 2), 'tier:1')).toBe(false);
    expect(FACTIONS.find((f) => f.id === 'shinigami')!.tierNames.slice(2)).toEqual(['평대원', '수석 대원']);
  });
  it('합친 단계끼리는 남녀 모두 그림이 같다', () => {
    for (const f of FACTIONS) for (const g of f.tierSkinMerge ?? []) for (const gender of ['male', 'female'] as const) {
      const arts = g.tiers.map((t) => charArt(f.id, t - 1, roomOf(f).characterArt, '/', undefined, undefined, null, undefined, gender).rig?.look);
      expect(new Set(arts).size).toBe(1);
    }
  });
  it('입고 있던 수석 대원 스킨은 사신도복으로 옮긴다', () => {
    expect(mergedTierLook('shinigami', 'tier:4:f')).toBe('tier:3:f');
    expect(mergedTierLook('hollow', 'tier:4')).toBe('tier:4');
    const s = copy(at('shinigami', 3));
    s.skin = 'tier:4:m';
    expect(migrateSave(s)!.skin).toBe('tier:3:m');
  });
});

describe('저장 (형식 147)', () => {
  it('146 세이브는 두 트랙 모두 기본 무기로 올라온다', () => {
    const s = copy(at('shinigami', 2));
    s.otherTracks = [{ ...newTrack('hollow', 1000), parkedAt: 1000 }];
    for (const t of [s, ...s.otherTracks]) delete (t as Partial<SaveData>).weaponSkin;
    s.meta.format = 146;
    const m = migrateSave(s)!;
    expect(m.meta.format).toBe(SAVE_FORMAT_VERSION);
    expect([m.weaponSkin, m.otherTracks[0]!.weaponSkin]).toEqual([null, null]);
  });
  it('왕복 · 모르는 무기는 기본 · 트랙마다 따로', () => {
    expect(TRACK_KEYS).toContain('weaponSkin');
    const s = at('shinigami', 2);
    s.otherTracks = [{ ...newTrack('hollow', 1000), parkedAt: 1000 }];
    equipWeaponSkin(s, 'branch');
    const back = migrateSave(copy(s))!;
    expect(back.weaponSkin).toBe('branch');
    expect(switchTrack(back, 'hollow', 2000)).toBe(true);
    expect(back.weaponSkin).toBeNull();
    expect(equipWeaponSkin(back, 'branch')).toBe(true); // 무기 없는 몸은 기억만
    expect(bodyWeaponOf(back)).toBeNull();
    const bad = copy(s);
    bad.weaponSkin = 'spoon';
    expect(migrateSave(bad)!.weaponSkin).toBeNull();
  });
});

it('무기 하위 탭은 가방에만, 종족 분기 없음', () => {
  expect(SKIN_SUBTABS.map(([id]) => id)).toContain('weapon');
  expect(SHOP_SKIN_SUBTABS.map(([id]) => id)).not.toContain('weapon');
  for (const f of ['src/ui/bha/skinPick.ts', 'src/data/art/rig/pose.ts']) for (const fa of FACTIONS) expect(readFileSync(f, 'utf8')).not.toContain(`'${fa.id}'`);
});
