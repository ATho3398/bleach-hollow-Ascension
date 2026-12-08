// C.738 측정 (GDD 6-18 무한 모험, 마스터AW 결정 5): 무한 모험 난이도 × 봇 몸 — 자동 진행(갈림길 자동·자동 블록 켜기·휴식 칸/바퀴 끝 = autoNestChoice 체력 30% 미만 귀환)으로
// 쓰러지거나 귀환할 때까지. 몸 = 사다리 대표 몸(scripts/lib/ladder RUNGS — 전투 몸만 갈아 끼움, 적·미로·보스·체력 이어짐은 게임 원정 그대로, 장비·펫 없음):
//   L1 = 환생 직후 1단계 · L8 = 등급 상(노력치 2600·해방) · E20 = 노력치 상한(환생 5회 4900)·붕옥 150강·초월자 6(펫 없음)
// 목표: d=20 × E20 평균 3~4바퀴 · d=1 × L1 평균 2~3바퀴 (바퀴 = 끝난 바퀴 번호 stage.run).
// 실행: npx vite-node scripts/endless-calibrate.ts [-- --n=30 --levels=1,5,10,15,20 --bodies=L1,L8,E20]
import { createExpedition, advance, autoNestChoice, botEvent, branchChoices, chooseContinue, chooseRelease, chooseReturn, finishBattle, finishRest, startBattle, anyBossSetup, type ExpeditionState } from '../src/engine/expedition';
import { createCombat, myBlockRuleOf, playCombatAuto, type CombatParams } from '../src/engine/combat';
import { newSaveData } from '../src/game';
import { RUNGS, rungBodies, type LadderBody, type Rung } from './lib/ladder';
import { BALANCE } from '../src/config/balance';

const args = process.argv.slice(2).join(' ');
const N = Number(/--n=(\d+)/.exec(args)?.[1] ?? 30);
const LEVELS = (/--levels=([\d,]+)/.exec(args)?.[1] ?? '1,5,10,15,20').split(',').map(Number);
const BODY_IDS = (/--bodies=([\w,]+)/.exec(args)?.[1] ?? 'L1,L8,E20').split(',');
// 조정용 (측정 중에만 덮어씀): --top=R,A --growth=g
const EXW = BALANCE.provisional.endless as { top: { R: number; A: number }; lapGrowth: number };
const topArg = /--top=([\d.]+),([\d.]+)/.exec(args);
if (topArg) EXW.top = { R: Number(topArg[1]), A: Number(topArg[2]) };
const gArg = /--growth=([\d.]+)/.exec(args);
if (gArg) EXW.lapGrowth = Number(gArg[1]);
console.error(`top R ${EXW.top.R} A ${EXW.top.A} · lapGrowth ${EXW.lapGrowth}`);

const rungOf = (id: string): Rung => {
  if (id === 'E20') return { ...RUNGS.find((r) => r.id === 'L13')!, id: 'E20', name: '노력치 4900·붕옥 150강·초월자 6(펫 없음)', pet: false };
  const r = RUNGS.find((x) => x.id === id);
  if (!r) throw new Error(`없는 몸: ${id}`);
  return { ...r, pet: false };
};

function playOne(level: number, body: LadderBody, seed: number) {
  const s = newSaveData(body.factionId, 0);
  const exp: ExpeditionState = createExpedition({ factionId: body.factionId, seed, hunger: 0, condition: 100, deck: [], build: s.build, evolution: s.evolution, stage: { id: '1-1', diff: 'normal', mode: 'endless', level }, branch: { auto: true } });
  let battleSec = 0;
  for (let g = 0; g < 20000 && exp.phase !== 'ended'; g++) {
    if (exp.phase === 'moving') {
      if (advance(exp) === null && exp.phase === 'moving' && branchChoices(exp).length === 0) break;
    } else if (exp.phase === 'battle') {
      const b0 = startBattle(exp);
      const bp = body.params(b0.params.refStat ?? 1);
      const params: Partial<CombatParams> = { ...b0.params, ...bp, refStat: b0.params.refStat, playerStartHpFraction: b0.params.playerStartHpFraction };
      const boss = exp.pending!.boss;
      const b = createCombat(exp.pending!.seed, { enemy: exp.pending!.enemy, params, ...(boss ? { boss: anyBossSetup(boss) } : {}) });
      playCombatAuto(b, { blocks: true, rule: myBlockRuleOf(b.params) });
      battleSec += b.tick * b.params.tickSeconds;
      finishBattle(exp, b);
    } else if (exp.phase === 'absorb') chooseRelease(exp);
    else if (exp.phase === 'rest') finishRest(exp);
    else if (exp.phase === 'event') botEvent(exp);
    else if (exp.phase === 'nest-choice') {
      if (autoNestChoice(exp) === 'return') chooseReturn(exp);
      else chooseContinue(exp);
    } else break;
  }
  return { laps: exp.stage!.run ?? 1, boss: exp.stage!.bossKills ?? 0, reason: exp.endReason ?? 'stuck', min: (exp.elapsedSeconds + battleSec) / 60, battles: exp.battles.length };
}

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);
const r2 = (x: number) => Math.round(x * 100) / 100;
const rows: string[] = ['| 난이도 | 몸 | 평균 바퀴 | 바퀴 분포 | 쓰러짐 | 보스 처치/판 | 깸(3바퀴↑·보스) | 분 |', '|---|---|---|---|---|---|---|---|'];
const json: Record<string, unknown> = {};
for (const bid of BODY_IDS) {
  const bodies = rungBodies(rungOf(bid));
  for (const d of LEVELS) {
    const rs = Array.from({ length: N }, (_, i) => playOne(d, bodies[i % bodies.length]!, 91000 + d * 1013 + i * 7919));
    const hist: Record<number, number> = {};
    for (const r of rs) hist[r.laps] = (hist[r.laps] ?? 0) + 1;
    const dead = rs.filter((r) => r.reason !== 'returned').length;
    const clear = rs.filter((r) => r.laps >= 3 || r.boss >= 1).length;
    const row = { avgLaps: r2(avg(rs.map((r) => r.laps))), hist, defeated: r2(dead / N), bossPerRun: r2(avg(rs.map((r) => r.boss))), clear: r2(clear / N), min: r2(avg(rs.map((r) => r.min))), battles: r2(avg(rs.map((r) => r.battles))) };
    json[`d${d} ${bid}`] = row;
    rows.push(`| ${d} | ${bid} | ${row.avgLaps} | ${Object.entries(hist).map(([k, v]) => `${k}:${v}`).join(' ')} | ${Math.round(row.defeated * 100)}% | ${row.bossPerRun} | ${Math.round(row.clear * 100)}% | ${row.min} |`);
    console.error(rows[rows.length - 1]);
  }
}
console.log(rows.join('\n'));
console.log(JSON.stringify({ n: N, ...json }));
