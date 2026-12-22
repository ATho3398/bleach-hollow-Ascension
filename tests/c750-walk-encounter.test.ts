// C.750 (마스터AW 2026-12-09 — 사용자 "손에 든 타일 1장 이딴거뜨던데 없애라 / 조우하면 맵 왜 없어지는데; / 조우!안외쳐도 누가봐도 적 나오는데 / 펫 데미지 … 데미지 스킨으로 띄워. 크기만 줄여서"):
// 걷기 화면 '손에 든 타일 n장' 삭제 · 조우 연출 중 미로 지도 유지 · '조우!' 말풍선·전투 조우 제목 삭제 · 펫 피해 = 같은 도트 숫자 스킨(작게)
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { pixNumReach } from '../src/ui/bha/pixNum';
import { uiSource } from './helpers/uiSource';

const exp = uiSource('expeditionView');
const battle = uiSource('battleView');

describe('걷기 화면·조우 (C.750)', () => {
  it("'손에 든 타일 n장' 표시 없음", () => {
    expect(exp).not.toContain('손에 든 타일 ${');
    expect(exp).not.toContain('bha-exp__hand-count');
    expect(readFileSync('src/ui/bha/walk-scene.css', 'utf8')).not.toContain('.bha-exp__hand-count');
  });
  it("조우 말풍선 '…조우!' 없음 · 전투 조우 제목 = 이름만", () => {
    expect(exp).not.toMatch(/조우!`/);
    expect(battle).not.toContain('과(와) 조우!');
    expect(battle).toContain("el('h2', 'bha-battle-ov__title', enemyName)");
  });
  it('조우 연출(전투 단계) 동안 미로 지도 유지', () => {
    expect(exp).toContain("mazeHud.hidden = !(exp.branch && ((exp.phase === 'moving' && !junction) || exp.phase === 'battle'));");
  });
});

describe('펫 피해 숫자 (C.750)', () => {
  it('펫 공격·따라 쓰기 = 숫자만(도트 스킨) + pet 크기, 이름 글자 없음', () => {
    expect(battle).not.toMatch(/petName\(e\.petId, faction\)\)\} (따라 쓰기 )?−/);
    expect(battle.match(/spawnFloat\('attack', `−\$\{n0\(e\.damage\)\}`, \{ pet: true \}\)/g)?.length).toBe(2);
  });
  it('pet 크기 = 보통보다 작은 정수 배율(1)', () => {
    const base = { look: 'simple' as const, crit: false, text: '-22', weak: false, element: null, seed: 1 };
    const pet = pixNumReach({ ...base, size: 'pet' });
    const normal = pixNumReach({ ...base, size: 'normal' });
    const w = (r: typeof pet) => r.left + r.right;
    expect(w(pet)).toBeLessThan(w(normal));
    expect(readFileSync('src/ui/bha/pixNum.ts', 'utf8')).toMatch(/pet: 1\.1 \}/); // C.754: 1.1(≈15px, 보통의 69%)
  });
});
