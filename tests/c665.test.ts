// C.665 (GDD 7-2·7-6·7-7 v6.392 — 사용자 2026-12-06 "블록 사용 후 후딜 모션 시간맞출라고, 그냥 멀뚱히 멈춰있잖아. 이러지 말고, 모션 속도를 천천히 돌리면 되잖아;;
// 그리고 블록 나오고 체인표시 띄워. 나오기도 전부터 체인 떠있노. 그리고 블록 그림 없는건 일단 텍스트라도 띄우삼"):
// ① 짧은 블록 동작의 남는 시간 = 타격 뒤 돌아오는 동작을 느리게(옛 C.610 타격 자세 멈춤 폐기) — 타격 시각·전체 길이(엔진) 그대로
// ② 체인 판은 블록이 보인 뒤 (C.987 부터 같은 프레임 — tests/c987-*) ③ 그림 없는 블록 = 글자
import './helpers/rigMotions';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { RIG_PACKS } from '../src/data/art/rig/pose';
import { createAnimPlayer } from '../src/ui/bha/animPlayer';
import { blockTileLines } from '../src/ui/bha/blockTile';
import { createRigPlayer } from '../src/ui/bha/rigAnim';
import { bodyRig } from './helpers/blockMotionLength';
import { blockHitKey, blockMotionOf, defaultCombatParams } from '../src/engine/combat/combat';
import { motionsOf } from '../src/ui/attackFx';
import { uiSource } from './helpers/uiSource';

const read = (p: string) => readFileSync(p, 'utf8');

describe('① 남는 시간 = 돌아오는 동작을 느리게 (멈춤 없음)', () => {
  const clip = { action: 'skill', frames: ['a', 'b', 'c', 'd'], frameMs: [100, 100, 100, 100], hitFrame: 2, mode: 'once' } as never;
  const idle = { action: 'idle', frames: ['i1', 'i2'], frameMs: [150, 150], hitFrame: 0, mode: 'loop' } as never;
  it('프레임 그림: 준비 400 · 타격 400ms · 끝 1000ms 그대로, 타격 뒤 600ms 동안 장면이 계속 바뀐다(배율 200/600)', () => {
    const shown: string[] = [];
    const p = createAnimPlayer({ skill: clip, idle }, 'still', { show: (u: string) => shown.push(u) } as never);
    p.setLoop('idle');
    let hit = -1;
    let end = -1;
    let t = 0;
    const r = p.play('skill', { windupMs: 400, afterHitHoldMs: 400, onHit: () => { hit = t; }, onEnd: () => { end = t; } })!;
    expect(r).toEqual({ durationMs: 1000, hitAtMs: 400 });
    const at: Record<number, string> = {};
    const frameNow = () => shown[shown.length - 1]!;
    while (t < 1100) {
      t++;
      p.advance(1);
      if (t === 700) expect(p.playbackRate).toBeCloseTo(200 / 600, 6); // 돌아오는 동작 = 느리게 (옛 C.610: 0 = 멈춤)
      if (t === 450 || t === 750) at[t] = frameNow();
    }
    expect(Math.abs(hit - 400)).toBeLessThanOrEqual(2);
    expect(Math.abs(end - 1000)).toBeLessThanOrEqual(2);
    expect(at[450]).toBe('c'); // 타격 장
    expect(at[750]).toBe('d'); // 멈춰 있지 않고 다음 장으로 (옛: 800ms 까지 'c' 그대로)
  });
  it('종이인형: 타격 뒤 동작 시각이 매 ms 흐른다 · 길이·타격 그대로', () => {
    const pack = RIG_PACKS.find((p) => Object.values(p.motions).some((m) => m.hit !== undefined && m.hit > 0 && m.hit < m.duration))!;
    const [id, m] = Object.entries(pack.motions).find(([, m]) => m.hit !== undefined && m.hit > 0 && m.hit < m.duration)!;
    const p = createRigPlayer(pack.rig, { [id]: m }, () => {}, () => 0);
    let end = -1;
    let t = 0;
    const hold = 500;
    const base = createRigPlayer(pack.rig, { [id]: m }, () => {}, () => 0).play('skill', { rigMotion: id, windupMs: m.hit! })!.durationMs;
    const r = p.play('skill', { rigMotion: id, windupMs: m.hit!, afterHitHoldMs: hold, onEnd: () => { end = t; } })!;
    expect(r.durationMs).toBeCloseTo(base + hold, 6);
    let prev = -1;
    let frozen = 0;
    while (end < 0 && t < 20000) {
      t++;
      p.advance(1);
      const now = p.pose().t;
      if (end < 0 && t > r.hitAtMs + 2 && now <= prev) frozen++;
      prev = now;
    }
    expect(frozen).toBe(0);
    expect(Math.abs(end - (base + hold))).toBeLessThanOrEqual(2);
  });
  it('실제 몸 전부(종이인형 × 호로·사신 × 계열 × 1~3체인): 짧은 동작의 돌아오는 동작 배율 분포 — 멈춤 0', () => {
    const rates: { tag: string; rate: number }[] = [];
    for (const look of RIG_PACKS.flatMap((pk) => Object.keys(pk.rig.looks))) {
      for (const fac of ['hollow', 'shinigami']) {
        const b = bodyRig(look, fac);
        const p = defaultCombatParams();
        p.motion = motionsOf({ player: b.player, slot: b.slot, familyIds: b.familyIds, familyFx: b.familyFx, fallback: p.motion! });
        for (const fam of b.familyIds) for (const c of [1, 2, 3]) {
          const key = blockHitKey(fam, c)!;
          const m = blockMotionOf(p, key, c)!;
          const n = p.motion.blockBy?.[key];
          if (!m || !n || !(m.hold! > 0)) continue;
          const post = n.total - n.hit;
          if (post > 0) rates.push({ tag: `${look} ${fac} ${fam} ${c}`, rate: post / (post + m.hold!) });
        }
      }
    }
    rates.sort((x, y) => x.rate - y.rate);
    const med = rates[Math.floor(rates.length / 2)]?.rate ?? 1;
    console.log(`C.665 돌아오는 동작 배율: ${rates.length}조합 · 최저 ×${rates[0]?.rate.toFixed(3)} (${rates[0]?.tag}) · 중앙 ×${med.toFixed(3)} · 0.5배 미만 ${rates.filter((r) => r.rate < 0.5).length}`);
    console.log(rates.slice(0, 8).map((r) => `${r.tag} ×${r.rate.toFixed(3)}`).join('\n'));
    for (const r of rates) expect(r.rate, r.tag).toBeGreaterThan(0);
  });
  it('엔진 hit·hold 는 그대로 (타격 시각·평타 멈춤 불변) — 화면만 hold 를 돌아오는 동작 늘임으로', () => {
    expect(read('src/ui/bha/animPlayer.ts')).toContain('postFit = postLen / (postLen / fit + held)');
    expect(read('src/ui/bha/rigAnim.ts')).toContain('postLen / (postLen / speed + held)');
  });
});

describe('② 체인 판 = 블록보다 먼저 뜨지 않는다', () => {
  it('아직 안 보인 시작 블록은 체인 판 계산에서 단독', () => {
    const v = uiSource('battleView');
    expect(v).toContain('const groups = chainGroupsOf(shownTray, capTop, link);');
    expect(v).not.toContain('settleUntil'); // C.987: 등장 연출이 끝나길 기다리지 않는다
    expect(v).toContain("(blockEls.has(b.uid) ? b : { ...b, solo: true })");
  });
});

describe('③ 그림 없는 블록 = 글자', () => {
  it('줄 나누기: 계열 약어 · 폭주 · 밑줄 이름 · 긴 이름 4자 × 2줄', () => {
    expect(blockTileLines('조')).toEqual(['조']);
    expect(blockTileLines('폭주')).toEqual(['폭주']);
    expect(blockTileLines('불_해방')).toEqual(['불', '해방']);
    expect(blockTileLines('노도 연격')).toEqual(['노도', '연격']);
    expect(blockTileLines('세로오스큐라스')).toEqual(['세로오스', '큐라스']);
    expect(blockTileLines('')).toEqual([]);
  });
  it('전투 블록·장착 칸·후보 카드가 글자를 넘긴다 · 그림이 있으면 그림만 · 글자 꾸밈 = 토큰만', () => {
    expect(uiSource('battleView')).toContain('const text = blockAbbr(b, labels, bf.id, s.params);');
    expect(read('src/ui/bha/v2/battle.ts')).toContain("blockTileEl(spec.kind, spec.art, 'md', spec.text)");
    expect(read('src/ui/buildPanel.ts')).toContain('const text = fitAbbr(traitBlockShort(faction, id, 0, formId));'); // C.755: 칸·카드 이름은 속성 + 계열, 그림 글자는 짧은 이름
    const tile = read('src/ui/bha/blockTile.ts');
    expect(tile.indexOf('if (url) {')).toBeLessThan(tile.indexOf('} else {\n    const lines = blockTileLines(text);'));
    const css = read('src/ui/bha/block-tile.css');
    const rule = css.split('\n').filter((l) => l.includes('bha-btile__text')).join('\n');
    expect(rule).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(rule).toContain('var(--bha-fs-');
  });
});
