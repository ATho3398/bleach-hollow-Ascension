// C.819 펫 (GDD 9-4): 전투 서 있는 자세(걷기 한 장) · 공격 땅과 평행 · 방 자리 잡기 전 숨김(순간이동 없음) · 방 자리 = 발 가운데 기준 · 펫 = 캐릭터 뒤 레이어
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import CARD_FIT from '../src/data/pets/cardFit.json';
import { ROOM_PET_REACH } from '../src/data/pets';
import { uiSource } from './helpers/uiSource';

const read = (p: string) => readFileSync(p, 'utf8');

describe('C.819 펫 전투 자세·공격·방 자리·레이어', () => {
  it('서 있기 그림 = 걷기 그림 한 장 (요루이치·쿠카푸로) + 맞춤 상자', () => {
    for (const n of ['yoruichi-cat', 'kukkapuro']) {
      expect(existsSync(`public/art/pet-${n}-stand.webp`)).toBe(true);
      const box = (CARD_FIT.boxes as Record<string, { y: number; h: number }>)[`pet-${n}-stand.webp`];
      const walk = (CARD_FIT.boxes as Record<string, { y: number; h: number }>)[`pet-${n}-walk.webp`];
      expect(box).toBeTruthy();
      expect(box!.y + box!.h).toBe(walk!.y + walk!.h); // 발바닥 줄 = 걷기 그림 발바닥 줄
    }
  });
  it('전투에서 서 있기 그림을 쓰고, 그림이 없는 펫은 그대로 (이름·종족 분기 없음)', () => {
    const p = read('src/ui/bha/pet.ts');
    expect(p).toContain("export const PET_STAND_SUFFIX = '-stand';");
    expect(p).toContain('export function setPetStanding(box: HTMLElement): void');
    expect(uiSource('battleView')).toContain('setPetStanding(petEl);');
    expect(p).not.toMatch(/hollow|shinigami|faction\.id/);
  });
  it('공격 = x 로만 (배율·높이 변화 없음)', () => {
    const css = read('src/ui/bha/battle-scene.css');
    const kf = css.slice(css.indexOf('@keyframes bha-pet-pounce'), css.indexOf('/* 미역대사 따라 쓰기'));
    expect(kf).not.toMatch(/scale|translateY|translate\(/);
    expect(kf).toContain('translateX(calc(-1 * var(--bha-sp-8)))');
  });
  it('방에 올 때 자리 잡기 전 숨김 → 자리 잡으면 보임', () => {
    const p = read('src/ui/bha/pet.ts');
    expect(p).toContain("b.classList.add('is-placing');");
    expect(p).toContain('return placed(buddy);');
    expect(read('src/ui/bha/room.css')).toContain('.bha-pet.is-placing { visibility: hidden; }');
  });
  it('방 자리 = 발 가운데 + 몸 기둥 반폭 × roomReach (데이터, 임시값)', () => {
    expect(ROOM_PET_REACH).toBeGreaterThan(0);
    expect(ROOM_PET_REACH).toBeLessThanOrEqual(1);
    const p = read('src/ui/bha/pet.ts');
    expect(p).toContain('foot + half * ROOM_PET_REACH - geo.visLeft'); // C.832 화면 단위 셈
    expect(p).toContain('footCenterOf(d, w, h)');
  });
  it('펫 = 캐릭터 뒤 레이어 (방·전투·모험 걷기)', () => {
    const room = read('src/ui/bha/room.css');
    expect(room).toMatch(/\.bha-pet--buddy\.has-art \{[^}]*z-index: 0;/);
    expect(room).toContain('.bha-walker > .bha-walker__body { z-index: 1; }');
    expect(room).toMatch(/\.bha-char__lift \{[^}]*z-index: 1;/);
    expect(read('src/ui/bha/battle-scene.css')).toContain('.bha-unit__fig > .bha-hero { z-index: 1; }');
  });
});
