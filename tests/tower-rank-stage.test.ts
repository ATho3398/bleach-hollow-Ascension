// 진급 시험·번호 쟁탈전 = 왼쪽 블록 + 오른쪽 상세창, 도전의 탑 = 가운데 탑 그림 (GDD 6-16·11-2·15)
import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { TOWER_FLOOR_ART, TOWER_ZONES, towerBga, towerFloorArt, towerFloorKey, towerFloorProvisional, towerZoneAt } from '../src/data/art/towerArt';
import { artWishlist } from '../src/data/art/list';
import { sceneBg } from '../src/data/art/backgrounds';
import { FACTIONS } from '../src/data/factions';
import { TOWER_FLOORS, towerFloor } from '../src/engine/tower';
import { newSaveData } from '../src/game';
import { rankSeats } from '../src/ui/rankView';
import { towerFoeKnown } from '../src/ui/towerView';
import { canvasOf, studioCatalog } from '../src/studio/catalog';
import { artSpecWarnings } from '../src/studio/png';

const read = (p: string): string => readFileSync(p, 'utf8');
const FLOORS = Array.from({ length: TOWER_FLOORS }, (_, i) => i + 1);

describe('탑 층 그림', () => {
  const files = readdirSync('public/art').filter((f) => /^tower-floor-\d\d\.(webp|png)$/.test(f));
  it('층마다 파일 1장, 전부 다른 그림, 합쳐도 가볍다', () => {
    const bytes = FLOORS.map((n) => { const u = towerFloorArt(n, '', files); expect(u, `${n}층`).not.toBeNull(); return readFileSync(`public${u}`); });
    expect(new Set(bytes.map((b) => createHash('md5').update(b).digest('hex'))).size).toBe(TOWER_FLOORS);
    if (files.every((f) => f.endsWith('.webp'))) expect(bytes.reduce((a, b) => a + b.length, 0)).toBeLessThan(100_000);
  });
  it('구간 = 10층씩 빈틈 없이 50층까지, 임시 하늘 장면이 있다', () => {
    let at = 1;
    for (const z of TOWER_ZONES) { expect(z.from).toBe(at); at = z.to + 1; expect(sceneBg(z.sky, '/')?.layers[0], z.sky).toBeTruthy(); }
    expect(at - 1).toBe(TOWER_FLOORS);
    expect([1, 10, 11, 50].map(towerZoneAt)).toEqual([0, 0, 1, 4]);
  });
  it('webp = 임시 그림, 도구로 올린 png = 임시 아님', () => {
    expect(towerFloorProvisional(7, ['tower-floor-07.webp'])).toBe(true);
    expect(towerFloorProvisional(7, ['tower-floor-07.png'])).toBe(false);
  });
  it('그림 바꾸기 도구·그림 목록에 50장이 있다 (규격 144×40)', () => {
    const t = studioCatalog().filter((x) => x.group === 'tower');
    expect(t.map((x) => x.artKey)).toEqual(FLOORS.map(towerFloorKey));
    expect(canvasOf(t[0]!)).toEqual(TOWER_FLOOR_ART);
    expect(artSpecWarnings(144, 40, null, true, canvasOf(t[0]!))).toEqual([]);
    expect(artSpecWarnings(64, 64, null, true, canvasOf(t[0]!))).toHaveLength(1);
    expect(artWishlist([], [], {}, ['tower-floor-01.webp']).filter((r) => r.group === '탑 층' && r.present)).toHaveLength(1);
  });
});

describe('탑 움직이는 배경 (BGA) 자리', () => {
  it('파일이 없으면 구간 임시 하늘', () => {
    expect(towerBga(13, '/', [])).toEqual({ id: 'sky.2', kind: 'sky', scene: TOWER_ZONES[1]!.sky });
  });
  it('층 전용 → 구간 순서, 영상 → 그림 연속 → 한 장 순서', () => {
    const zone = ['tower-bga-zone-2.webp'];
    expect(towerBga(13, '/', zone)).toEqual({ id: 'tower.bga.zone.2', kind: 'image', src: '/art/tower-bga-zone-2.webp' });
    expect(towerBga(13, '/', [...zone, 'tower-bga-zone-2/idle-1.webp', 'tower-bga-zone-2/idle-2.webp']).kind).toBe('frames');
    expect(towerBga(13, '/', [...zone, 'tower-bga-zone-2.mp4'])).toMatchObject({ kind: 'video', src: '/art/tower-bga-zone-2.mp4' });
    expect(towerBga(13, '/', ['tower-bga-zone-2.mp4', 'tower-bga-13.png']).id).toBe('tower.bga.13');
    expect(towerBga(12, '/', ['tower-bga-13.png']).kind).toBe('sky');
  });
  it('영상은 파일 목록에 들어가되 미리 받기에서 빠진다', () => {
    const v = read('vite.config.ts');
    expect(v).toContain('png|webp|webm|mp4');
    expect(v.match(/!isVideo\(f\)/g)).toHaveLength(2);
  });
});

describe('탑 화면', () => {
  it('일반 층 적은 지나온 층·다음 층만 보인다 (강적·보스는 늘)', () => {
    const known = FLOORS.filter((n) => towerFoeKnown(towerFloor(n), 3, 4));
    expect(known.slice(0, 4)).toEqual([1, 2, 3, 4]);
    expect(known.slice(4).every((n) => towerFloor(n).kind !== 'normal')).toBe(true);
    expect(known).toContain(50);
  });
  it("글 목록이 없고, '더 있음' 글자도 없다", () => {
    const t = read('src/ui/towerView.ts') + read('src/ui/bha/towerScene.ts');
    expect(t).not.toContain('bha-tower__list');
    expect(t).not.toContain('더 있음');
    expect(t).not.toMatch(/faction\.id\s*===/);
  });
});

describe('진급 시험 · 번호 쟁탈전 블록', () => {
  it('무번호 = 10번이 도전할 자리, 나머지 잠김', () => {
    for (const f of FACTIONS) {
      const s = rankSeats(newSaveData(f.id));
      expect(s.map((x) => x.n).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
      expect(s.find((x) => x.n === 10)!.state).toBe('target');
      expect(s.filter((x) => x.state === 'locked')).toHaveLength(9);
    }
  });
  it('5번 자리 = 위 4번 도전 · 5번 나 · 아래는 이긴 자리', () => {
    const save = newSaveData(FACTIONS[0]!.id);
    const l = save.rank.ladder.filter((x) => x !== 'player');
    l.splice(4, 0, 'player');
    save.rank.ladder = l;
    Object.assign(save.evolution, { tierIndex: 3, ascended: true }); // 재도전도 해방 클리어 뒤 (C.1007)
    save.rank.history.best = 5;
    save.rank.history.everRanked = true;
    const by = new Map(rankSeats(save).map((x) => [x.n, x.state]));
    expect([3, 4, 5, 6, 10].map((n) => by.get(n))).toEqual(['locked', 'target', 'mine', 'won', 'won']);
  });
  it('요일던전·진급 시험·탑이 같은 상세창 부품을 쓴다', () => {
    for (const f of ['specialDungeonView', 'rankView', 'towerView']) expect(read(`src/ui/${f}.ts`), f).toContain("from './bha/stagePage'");
    expect(existsSync('src/ui/bha/stagePage.ts')).toBe(true);
  });
});
