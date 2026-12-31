// C.998 (GDD 7-6): 그려 둔 블록 그림을 전부 게임에 연결 — 사용자 2026-12-30 "아니 블록 이미지 왜 안넣어". 배정표 = src/data/blockArtMap.json · releases.json
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import BLOCK_ART from '../src/data/blockArt.json';
import MAP from '../src/data/blockArtMap.json';
import FORM_BLOCKS from '../src/data/evolution/formBlocks.json';
import { FORM_RELEASES } from '../src/data/evolution/releases';
import { FACTIONS } from '../src/data/factions';
import { TRAITS } from '../src/data/traits';
import { tryGetForm } from '../src/data/evolution';
import { studioCatalog } from '../src/studio/catalog';
import { artUrls } from '../src/data/art/manifest';
import { formMainTraitId } from '../src/engine/evolution/formBlock';
import { blockArtUrls, blockArtUses, pickBlockArt, traitBlockArt } from '../src/ui/blockArt';
import { blockArtUrl, isBaseBlockArt, isBlockArt } from '../src/ui/bha/blockTile';

const maps = MAP as unknown as Record<'forms' | 'phys' | 'traits', Record<string, Record<string, string>>>;
const fileOf = (key: string) => `public/art/block-${key}.webp`;
const [hollow, shin] = ['hollow', 'shinigami'].map((id) => FACTIONS.find((f) => f.id === id)!) as [(typeof FACTIONS)[number], (typeof FACTIONS)[number]];

describe('C.998 배정 = 파일', () => {
  it('배정한 그림 키마다 배치값·구운 파일이 있고(없는 배정 0), 안 쓰는 그림도 없다', () => {
    const keys = [
      ...Object.values(maps.forms), ...Object.values(maps.phys), ...Object.values(maps.traits),
    ].flatMap((r) => Object.values(r)).concat(Object.values(FORM_RELEASES).flatMap((r) => Object.values(r).map((x) => x?.blockArt).filter((x): x is string => !!x)), FACTIONS.flatMap((f) => f.families.map((x) => x.blockArt).filter((x): x is string => !!x)));
    expect(keys.filter((k) => !isBlockArt(k) || !existsSync(fileOf(k)) || !blockArtUrl(k))).toEqual([]);
    expect(Object.keys(BLOCK_ART.place).filter((k) => !keys.includes(k))).toEqual([]);
  });
  it('표의 열쇠는 진짜 진화체·블록 id 다', () => {
    expect(Object.keys(maps.forms).filter((id) => !tryGetForm(id))).toEqual([]);
    expect(Object.keys(maps.traits).filter((id) => !TRAITS.some((t) => t.id === id))).toEqual([]);
    expect(MAP.provisional.every((id) => id in maps.traits)).toBe(true);
  });
  it('구운 그림은 62칸의 2배(124) 무손실 webp', () => {
    for (const k of Object.keys(BLOCK_ART.place)) {
      const b = readFileSync(fileOf(k));
      const i = b.indexOf('VP8L');
      expect(i, k).toBeGreaterThan(0);
      const bits = b.readUInt32LE(i + 9);
      expect([(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1], k).toEqual([124, 124]);
    }
  });
});

describe('C.998 모든 블록이 그림으로', () => {
  it('공격 블록 전부 그림 — 글자로 남는 것 없음 (C.1014 사신 권 기본 그림)', () => {
    const none = FACTIONS.flatMap((f) => TRAITS.filter((t) => t.kind === 'skill' && t.role === 'attack' && !traitBlockArt(f, t.id)).map((t) => `${f.id}:${t.id}`));
    expect(none).toEqual([]);
  });
  it('이름 붙은 진화체 고유 블록 19개 × 2종족 = 자기 그림, 물공 5속성 = 자기 그림', () => {
    expect(Object.keys(maps.forms).sort()).toEqual(Object.keys(FORM_BLOCKS.names).sort());
    for (const f of FACTIONS) {
      for (const id of Object.keys(maps.forms)) expect(traitBlockArt(f, formMainTraitId(id, f.id)!, id), id).toBe(maps.forms[id]![f.id]);
      for (const el of Object.keys(maps.phys)) {
        const id = `t4:${el}:physical`;
        expect(traitBlockArt(f, formMainTraitId(id, f.id)!, id), id).toBe(maps.phys[el]![f.id]);
      }
    }
  });
  it('순서: 진화체 전용 → 물공 → 블록 id → 계열 기본 → 없음. 고유 블록이 아닌 칸은 진화체 그림을 안 쓴다', () => {
    const fam = hollow.families[0]!.id;
    expect(pickBlockArt(hollow, { traitId: 't-water-c', own: true, formId: 't4:water:special' })).toBe('water-angae');
    expect(pickBlockArt(hollow, { traitId: 't-water-c', family: 'family-c', own: false, formId: 't4:water:special' })).toBe('hollow-tan-basic');
    expect(traitBlockArt(hollow, 't-fire-a', 't4:water:special')).toBe('hollow-jo-basic');
    expect(pickBlockArt(hollow, { traitId: null, family: fam })).toBe('hollow-jo-basic');
    expect(pickBlockArt({ id: '새종족', families: hollow.families }, { traitId: 't-water-a', family: fam })).toBe('hollow-jo-basic'); // 3번째 종족 = 설정 파일만으로
    expect(pickBlockArt(shin, { traitId: 't-normal-b', family: 'family-b' })).toBe('shinigami-earth-gwon');
    expect(pickBlockArt({ id: '새종족', families: shin.families.map((x) => ({ ...x, blockArt: undefined })) }, { traitId: 't-normal-b', family: 'family-b' })).toBeNull();
  });
  it('물·불·흙·뇌 속성 블록 = 계열 기본 그림(바탕만 속성 색, C.1014), 보스 블록은 일반 블록과 다른 그림', () => {
    for (const f of FACTIONS) {
      const plainT = TRAITS.filter((t) => /^t-(water|fire|earth|thunder)-/.test(t.id));
      expect(plainT.length).toBe(12);
      for (const t of plainT) expect(traitBlockArt(f, t.id), t.id).toBe(f.families.find((x) => x.id === t.family)!.blockArt);
      const plain = plainT.map((t) => traitBlockArt(f, t.id));
      for (const b of TRAITS.filter((t) => t.boss)) expect(plain).not.toContain(traitBlockArt(f, b.id));
    }
  });
  it('계열 기본 그림을 쓰는 속성 칸만 바탕을 진하게 — 노멀·고유 그림 칸은 그대로 (C.1014)', () => {
    for (const f of FACTIONS) for (const fam of f.families) expect(isBaseBlockArt(fam.blockArt)).toBe(true);
    for (const k of ['water-gwi', 'fire-art-sun', 'poison-block', null]) expect(isBaseBlockArt(k)).toBe(false);
    expect(readFileSync('src/ui/bha/block-tile.css', 'utf8')).toMatch(/\.bha-btile\[data-tint\]::before\{background:color-mix\(in srgb,var\(--blk\) 50%/);
  });
  it('미리 받을 목록에 그 몸의 고유 블록·해방·계열 기본이 들어 있다', () => {
    const urls = blockArtUrls(shin, ['t-water-a', null, 'blank'], 'h4:frenzy');
    for (const k of ['hidden-fr-s-fist', 'hidden-fr-s-heukgwi', 'shinigami-cham-basic']) expect(urls).toContain(blockArtUrl(k));
  });
});

describe('C.998 패치 툴 그림 바꾸기', () => {
  it('쓰는 그림이 모두 목록에 있고, 바꾼 파일 이름 = 게임이 읽는 이름', () => {
    const cat = studioCatalog().filter((x) => x.group === 'block');
    expect(cat.length).toBe(blockArtUses().length);
    expect(cat.length).toBe(Object.keys(BLOCK_ART.place).length);
    for (const x of cat) expect(artUrls(x.artKey).src, x.id).toBe(`/art/${x.stem}.webp`);
    expect(cat.find((x) => x.stem === 'block-shinigami-earth-gwon')?.name).toBe('노멀 권 / 물 권 / 불 권 / 흙 권 / 뇌 권'); // C.1014 계열 기본 = 그 계열 블록 전부
  });
});
