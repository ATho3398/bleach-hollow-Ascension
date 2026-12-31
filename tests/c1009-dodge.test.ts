// C.1009 미니게임 '피하기' (GDD 17-4): 이어서 흐르는 바라 · 줄 전체를 지우는 검기 · 세로/세로 오스큐라스 · 능력치와 무관한 길이. 구현만 — 여는 곳은 테스트 화면뿐
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import look from '../src/data/minigames/dodge.json';
import { enemyArt } from '../src/data/art/manifest';
import { baraX, createDodge, DODGE_LANES, dodgeScroll, dodgeSpeed, planDodge, playDodgeBot, stepDodge, type DodgeEvent, type DodgeState } from '../src/engine/minigame/dodge';

const DX = BALANCE.provisional.minigameDodge;
const LEVELS = [1, 2, 3, 4, 5]; // C.1011: 수련 강화 5단계
const HUMAN_GAP = 0.25; // 한 번 옮기고 다시 옮기기까지 (초)

/** 바라가 더 안 나오는 판에서 규칙 하나씩 본다 */
const quiet = (level = 1): DodgeState => ({ ...createDodge(level, 1), nextCol: 1e6 });
const run = (s: DodgeState, seconds: number, move?: 'up' | 'down' | 'attack'): DodgeEvent[] => stepDodge(s, seconds, move);
const share = (s: DodgeState, p: number): void => { s.enemyHp = Math.floor(s.enemyMax * p); };

describe('C.1009 바라: 이어서 흐르고 늘 피할 길이 있다', () => {
  it('프레임을 어떻게 나눠도 조금씩 이어서 움직이고 점점 빨라진다', () => {
    const s = quiet(2);
    s.baras.push({ id: 900, lane: 0, col: 6 });
    let last = baraX(s, s.baras[0]!);
    for (let i = 0; i < 40; i++) {
      run(s, 1 / 60);
      const x = baraX(s, s.baras[0]!);
      expect(last - x).toBeCloseTo(dodgeSpeed(2, s.t) / 60, 2);
      last = x;
    }
    for (const l of LEVELS) expect(dodgeSpeed(l, 20)).toBeGreaterThan(dodgeSpeed(l, 0));
  });

  it.each(LEVELS)('%i단계: 한 세로 칸 최대 2개 · 한 줄 화면 안 최대 3개, 공격 없이도 피하면 안 맞는다', (level) => {
    for (let seed = 1; seed <= 12; seed++) {
      const s = createDodge(level, seed * 977);
      while (s.status === 'playing' && s.t < 20) {
        const { move } = planDodge(s, 0.3, [], Infinity, true, 0.12);
        run(s, 1 / 60, move && s.t - s.movedAt >= HUMAN_GAP ? move : undefined);
        for (const lane of DODGE_LANES) expect(s.baras.filter((b) => b.lane === lane && baraX(s, b) >= 0 && baraX(s, b) <= DX.spawnAt).length).toBeLessThanOrEqual(DX.perLane);
        for (const b of s.baras) expect(s.baras.filter((q) => q.col === b.col).length).toBeLessThanOrEqual(2);
      }
      expect(s.lives, `seed ${seed}`).toBe(DX.lives);
    }
  }, 60_000);

  it('가만히 있으면 진다 (목숨 3)', () => {
    for (const l of LEVELS) {
      const s = createDodge(l, 5);
      run(s, 60);
      expect([s.status, s.lives]).toEqual(['lost', 0]);
    }
  });
});

describe('C.1009 공격: 검기', () => {
  it('덜 찬 게이지로는 안 나가고, 차면 그 줄 바라를 다 지우고 적 체력을 1 깎는다', () => {
    const s = quiet();
    expect(run(s, 0, 'attack')).toEqual([]);
    run(s, DX.chargeSeconds + 0.02);
    s.baras = [1.5, 3, 4.5].map((x, i) => ({ id: 900 + i, lane: 1 as const, col: x + dodgeScroll(1, s.t) }));
    s.baras.push({ id: 950, lane: 0, col: s.baras[2]!.col });
    const ev = [...run(s, 0, 'attack'), ...run(s, DX.enemyAt / DX.waveSpeed + 0.05)];
    expect(ev.filter((e) => e.kind === 'break')).toHaveLength(3);
    expect(s.baras.map((b) => b.id)).toEqual([950]); // 다른 줄은 그대로
    expect(s.enemyHp).toBe(s.enemyMax - 1);
    expect(s.charge).toBeLessThan(1);
  });

  it.each([0, 1, 2] as const)('줄 %i 어디서 쏴도 적에게 맞는다', (lane) => {
    const s = quiet();
    s.lane = lane;
    s.charge = 1;
    run(s, 0.5, 'attack');
    expect(s.enemyHp).toBe(s.enemyMax - 1);
  });

  it('적 체력이 0이면 이긴다', () => {
    const s = quiet();
    Object.assign(s, { enemyHp: 1, charge: 1 });
    run(s, 0.5, 'attack');
    expect(s.status).toBe('won');
  });
});

describe('C.1009 세로 · 세로 오스큐라스', () => {
  /** 이 체력에서 60초 동안 나온 경고 (목숨은 계속 채운다) */
  const warns = (p: number): Set<string> => {
    const s = quiet(4);
    share(s, p);
    const seen = new Set<string>();
    for (let i = 0; i < 1200; i++) {
      s.lives = DX.lives;
      for (const e of run(s, 0.05)) if (e.kind === 'warn') seen.add(e.special);
    }
    return seen;
  };
  it('세로는 적 체력 50% 이하, 오스큐라스는 30% 이하부터만', () => {
    expect([DX.cero.hpShare, DX.oscuras.hpShare]).toEqual([0.5, 0.3]);
    expect([...warns(0.6)]).toEqual([]);
    expect([...warns(0.45)]).toEqual(['cero']);
    expect([...warns(0.25)]).toEqual(['oscuras']); // 이 구간은 오스큐라스만 (C.1012)
  });

  const warned = (kind: 'cero' | 'oscuras'): DodgeState => {
    const s = quiet();
    share(s, kind === 'cero' ? 0.5 : 0.3);
    while (s.warn?.kind !== kind) run(s, 1 / 60);
    s.lives = DX.lives;
    s.safeUntil = 0;
    return s;
  };
  it('세로: 경고 줄에 서 있으면 맞고, 옮기면 안 맞는다. 검기로는 안 막힌다', () => {
    const stay = warned('cero');
    stay.charge = 1;
    run(stay, 1.3, 'attack');
    expect(stay.lives).toBe(DX.lives - 1);
    const move = warned('cero');
    run(move, 1.3, 'up');
    expect(move.lives).toBe(DX.lives);
  });
  it('오스큐라스: 경고 안에 검기가 닿으면 끊겨 피해가 없고, 못 끊으면 어느 줄이든 목숨 1', () => {
    const cut = warned('oscuras');
    cut.charge = 1;
    const ev = run(cut, 1.05, 'attack');
    expect(ev.some((e) => e.kind === 'cancel')).toBe(true);
    expect(cut.lives).toBe(DX.lives);
    for (const m of ['up', 'down', undefined] as const) {
      const s = warned('oscuras');
      s.charge = 0;
      run(s, 1.05, m);
      expect(s.lives).toBe(DX.lives - 1);
    }
  });
  it('경고가 뜬 순간 게이지가 차 있으면 0.6초 늦게 눌러도 끊는다 (게이지는 보지 않고 경고한다)', () => {
    const s = warned('oscuras');
    s.charge = 1;
    run(s, 0.6);
    run(s, 0.45, 'attack');
    expect(s.lives).toBe(DX.lives);
  });
  it('두 경고는 겹치지 않고, 세로 경고 때는 늘 피할 길이 있다', () => {
    for (const l of LEVELS) for (let seed = 1; seed <= 15; seed++) {
      const s = createDodge(l, seed * 31);
      share(s, 0.4);
      playDodgeBot(s, { seed, onEvent: (e) => {
        if (e.kind !== 'warn') return;
        expect(s.beam).toBeNull();
        if (e.special === 'cero') expect(planDodge(s, HUMAN_GAP).ok).toBe(true);
      } });
    }
  }, 60_000);
});

describe('C.1009 한 판 길이', () => {
  it.each(LEVELS)('%i단계: 게이지를 아끼는 봇도, 차면 바로 쓰는 봇도 이긴 판은 17~25초', (level) => {
    for (const save of [true, false]) {
      let won = 0;
      for (let seed = 1; seed <= 20; seed++) {
        const s = playDodgeBot(createDodge(level, seed * 101), { save, slip: 0.1, seed });
        if (s.status !== 'won') continue;
        won++;
        expect(s.t).toBeGreaterThan(17);
        expect(s.t).toBeLessThan(25);
      }
      expect(won).toBeGreaterThanOrEqual(level === 5 ? 5 : 8);
    }
  }, 60_000);

  // C.1012 (사용자 "그럼 공격 아끼겠지"): 30% 이하에서 게이지를 아끼는 쪽이 이긴다
  const rate = (level: number, o: Parameters<typeof playDodgeBot>[1]): number =>
    Array.from({ length: 80 }, (_, i) => playDodgeBot(createDodge(level, (i + 1) * 101), { slip: 0.1, seed: i + 1, ...o })).filter((s) => s.status === 'won').length / 80;
  it.each([2, 3, 4, 5])('%i단계: 아끼는 봇의 성공률이 차면 바로 쓰는 봇보다 뚜렷이 높다', (level) => {
    expect(rate(level, { save: true }) - rate(level, {})).toBeGreaterThan(0.08);
  }, 60_000);
  it('제자리에서 공격만 누르면 1단계도 40% 이하', () => expect(rate(1, { still: true })).toBeLessThanOrEqual(0.4), 60_000);

  it('단계와 시드만 받는다 (내 능력치를 읽지 않는다), 같은 입력이면 같은 판', () => {
    expect(createDodge.length).toBe(2);
    expect(readFileSync('src/engine/minigame/dodge.ts', 'utf8')).not.toMatch(/from '.*(game|combat|absorb|gear)'/);
    expect(playDodgeBot(createDodge(3, 9), { seed: 2 })).toEqual(playDodgeBot(createDodge(3, 9), { seed: 2 }));
  });
});

describe('C.1009 이어진 곳', () => {
  it('그림은 이미 있는 것만 쓰고, 여는 곳은 테스트 화면과 수련 강화다 (C.1011)', () => {
    expect(enemyArt(look.enemy, '/')?.src).toBeTruthy();
    for (const n of [look.bara, look.cero, look.oscuras, look.strike, look.breakFx, look.enemyHitFx]) expect(() => readFileSync(`public/fx/${n}.json`)).not.toThrow();
    expect(readFileSync('src/ui/app/testArena.ts', 'utf8')).toContain('dodgeGameView');
    expect(readFileSync('src/ui/app/trainingUpgrade.ts', 'utf8')).toContain('dodgeGameView');
    expect(readFileSync('src/ui/bha/dodge.css', 'utf8')).not.toMatch(/gradient|glow|text-shadow|#[0-9a-f]{3}/);
  });
});
