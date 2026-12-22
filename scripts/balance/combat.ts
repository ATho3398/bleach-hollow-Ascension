// 구간 combat — 전투 승률·길이

import { BALANCE } from '../../src/config/balance';
import { enemyPatternKind, POOL_CONFIG } from '../../src/data/enemies';
import { ENEMY_PATTERN_KINDS } from '../../src/data/schema';
import { createCombat, elapsedSeconds, playCombatBot, playCombatHuman, type CombatParams, type CombatState } from '../../src/engine/combat';
import { canAbsorb } from '../../src/engine/absorb';
import { NORMAL_FORM_ELEMENT_IDS as PLAYER_ELEMENT_IDS } from '../../src/data/elements';
import { ATTACK_CATEGORIES } from '../../src/data/schema';
import { comboRulesOf, newEvolution } from '../../src/engine/evolution';
import { want } from './args';
import { failures } from './guards';
import { CX, POOL_ENEMIES, START, buildOf } from './common';

// ── 전투 v2(P4): 블록 봇 N판, 시드 고정 ──
// C.7 (GDD 3-5 v0.7): 승률 목표의 기준 빌드 = skill 특성 1~2개 장착 (공격 1개 / 공격+막기 2개).
// 빈 슬롯(기본 블록만)은 일반 적 승률 90%↑만 가드, 강적은 참고 출력. skill 3개 빌드는 비교용.
const N = 200;
type BuildDef = { name: string; params: Partial<CombatParams>; ref: boolean; /** 사람형 봇 강적 승률 목표 [하한, 상한]. 없으면 참고 출력만 */ elite?: [number, number] };
const builds: BuildDef[] = [
  { name: '빈 슬롯(기본 블록)', params: { ...START }, ref: false },
  // C.47: 특성은 속성 8종 × 8개. 기준 빌드는 원소 공격 특성(적 속성에 따라 강·약·보통이 섞인다)
  { name: 'skill 1개(공격)', params: buildOf(['t-thunder-c']), ref: true, elite: [0.6, 0.85] },
  // C.136 (GDD 84장 7번): 속성 막기 특성이 없어져 공격·막기 빌드 → 다른 계열 공격 2개 (막기는 기본 막기 블록 고정 몫)
  { name: 'skill 2개(다른 계열 공격 2)', params: buildOf(['t-thunder-c', 't-fire-a']), ref: true, elite: [0.6, 0.85] },
  // C.34 (GDD 17-3): 같은 계열 공격 특성 둘은 서로 체인이 된다 — 체인이 쉬워진 빌드
  { name: 'skill 2개(같은 계열 공격 2)', params: buildOf(['t-thunder-c', 't-water-c']), ref: true, elite: [0.6, 0.85] },
  // C.34 ③ (GDD 17-3): 2단계 콤보(탄 계열 체인2 연속 2번 → 콤보 블록)가 켜진 같은 빌드 — 참고 출력만
  { name: 'skill 1개(공격)+콤보(2단계 규칙)', params: { ...buildOf(['t-thunder-c']), combos: comboRulesOf({ ...newEvolution(), tierIndex: 1 }) }, ref: false },
  { name: 'skill 3개(공격 3)', params: buildOf(['t-fire-a', 't-earth-c', 't-thunder-b']), ref: false },
];
// C.16 (GDD 14-4): 완벽형 봇(참고)과 사람형 봇(목표 기준) 둘 다 돌린다.
//  - 완벽형: 0.5초 간격, 반응 지연·실수 없음. 강공격을 다 막고 체인을 다 붙여서 기술 2개부터 100% 로 절벽이 생긴다 → 참고 출력, 일반 적 승률·길이만 가드
//  - 사람형: 입력 간격과 막기 반응 지연 0.5~1.2초 무작위, 막기 성공 70%, 붙이기(체인 정리) 입력당 50%. 승률·길이 목표는 이 봇 기준
const TARGET = {
  // C.118 (GDD 62장): 한 전투 시간 = 옛 목표(일반 45초·강적 90초)의 약 절반
  // C.306 (GDD 193장 1·62장 다시 측정): 적 체력 hpScale 0.5 → 0.35 — 일반 약 16초·강적 약 33초(옛 22·45 의 약 0.73배)
  normal: { seconds: 16, win: 0.9 },
  elite: { seconds: 33 },
  /** 사람형 봇 강적 승률 목표 (C.34: 빈 슬롯은 참고만, skill 1~2개 60~85%, skill 3개 이상은 목표 미달 유지 가능 — 빌드별 elite 필드) */
  eliteWin: { 'skill 1·2개': [0.6, 0.85] } as Record<string, [number, number]>,
};
const BOTS = [
  { key: 'perfect', name: '완벽형 봇', play: (s: CombatState) => playCombatBot(s) },
  { key: 'human', name: '사람형 봇', play: (s: CombatState) => playCombatHuman(s) },
] as const;
const KINDS = ENEMY_PATTERN_KINDS.filter((k) => POOL_ENEMIES.some((e) => enemyPatternKind(e) === k));
type KindStat = { kind: string; cls: string; games: number; wins: number; secs: number; winSecs: number; timeouts: number; line: string };
function measureKind(play: (s: CombatState) => CombatState, build: BuildDef, kind: string): KindStat {
  const group = POOL_ENEMIES.filter((e) => enemyPatternKind(e) === kind);
  const st = { games: 0, wins: 0, secs: 0, winSecs: 0, timeouts: 0, chain3: 0, guards: 0, voids: 0, absorbable: 0, hpLeft: 0, stored: 0, wasted: 0 };
  for (const enemy of group) {
    for (let seed = 1; seed <= N; seed++) {
      const s = play(createCombat(seed, { enemy, params: build.params }));
      const t = elapsedSeconds(s);
      st.games++;
      st.secs += t;
      if (s.status === 'won') {
        st.wins++;
        st.winSecs += t;
        st.hpLeft += s.player.hp / s.player.maxHp;
      }
      if (s.lossReason === 'timeout') st.timeouts++;
      st.chain3 += s.chain3Count;
      st.guards += s.guardSuccesses;
      st.voids += s.voidUsed;
      st.stored += s.liberation.uses;
      st.wasted += s.liberation.chains;
      if (canAbsorb(s)) st.absorbable++;
    }
  }
  const g = st.games;
  const line = `    ${kind.padEnd(11)} (${group[0]!.class}, 체력 ${group[0]!.hpInAttacks}회분, 적 ${group.length}종): 승률 ${((st.wins / g) * 100).toFixed(0)}% · 평균 ${(st.secs / g).toFixed(1)}초(승리 ${(st.wins ? st.winSecs / st.wins : 0).toFixed(1)}초) · 남은 체력 ${st.wins ? ((st.hpLeft / st.wins) * 100).toFixed(0) : '-'}% · 체인3 ${(st.chain3 / g).toFixed(1)}회 · 막기 성공 ${(st.guards / g).toFixed(1)} · 공허 ${(st.voids / g).toFixed(1)} · 해방 ${(st.stored / g).toFixed(1)}회(해방 중 체인 ${(st.wasted / g).toFixed(1)}) · 흡수 가능 ${((st.absorbable / g) * 100).toFixed(0)}% · 시간 초과 ${st.timeouts}`;
  return { kind, cls: group[0]!.class, games: g, wins: st.wins, secs: st.secs, winSecs: st.winSecs, timeouts: st.timeouts, line };
}
/** 풀 가중치(POOL_CONFIG)로 종류별 결과를 합친 승률·승리 평균 시간 */
function pooled(stats: KindStat[]): { win: number; winSecs: number } {
  const w = (k: KindStat) => POOL_CONFIG.kinds[k.kind as keyof typeof POOL_CONFIG.kinds].weight;
  const tw = stats.reduce((a, k) => a + w(k), 0);
  const win = stats.reduce((a, k) => a + (w(k) * k.wins) / k.games, 0) / tw;
  const winSecs = stats.reduce((a, k) => a + (w(k) * (k.wins ? k.winSecs / k.wins : 0)), 0) / tw;
  return { win, winSecs };
}
const humanElite: Record<string, { win: number; winSecs: number }> = {};

/** 전투: 빌드 × 봇, 분류·속성별 승률, 적 체력 기준. --combat 이면 여기서 끝낸다 */
export function runCombat(): void {
  console.log(`\n전투 (봇 ${N}판, 시드 1~${N}) — 사람형 봇 목표(GDD 14-4, 임시): 일반 승률 ${TARGET.normal.win * 100}%↑·약 ${TARGET.normal.seconds}초, 강적 약 ${TARGET.elite.seconds}초, 강적 승률 ${Object.entries(TARGET.eliteWin).map(([k, [lo, hi]]) => `${k} ${Math.round(lo * 100)}~${Math.round(hi * 100)}%`).join(' / ')} (빈 슬롯·skill 3개는 참고)`);
  if (want('combat')) for (const bot of BOTS) {
    console.log(`\n  ===== ${bot.name} =====`);
    for (const build of builds) {
      console.log(`  [${build.name}]`);
      const stats = KINDS.map((kind) => measureKind(bot.play, build, kind));
      for (const st of stats) {
        console.log(st.line);
        const winRate = st.wins / st.games;
        const avgWin = st.wins ? st.winSecs / st.wins : 0;
        const tag = `${bot.name}/${st.kind}/${build.name}`;
        if (st.cls === 'normal') {
          // 일반 적: 두 봇 모두 승률 90%↑·길이·시간 초과 가드 (빈 슬롯은 약 22초 근처 — C.118 GDD 62장, 옛 45초·가드 18~75/30~70 의 절반)
          if (winRate < TARGET.normal.win) failures.push(`${tag}: 승률 ${(winRate * 100).toFixed(0)}% < ${TARGET.normal.win * 100}%`);
          if (avgWin < 9 || avgWin > 38) failures.push(`${tag}: 승리 평균 ${avgWin.toFixed(1)}초 (9~38 밖)`);
          if (build.name.startsWith('빈') && (avgWin < 15 || avgWin > 35)) failures.push(`${tag}: 승리 평균 ${avgWin.toFixed(1)}초 (15~35 밖)`);
        }
        if (st.timeouts / st.games > 0.05) failures.push(`${tag}: 시간 초과 패배 ${st.timeouts}/${st.games}`);
      }
      const ns = stats.filter((x) => x.cls === 'normal');
      const es = stats.filter((x) => x.cls === 'elite');
      const pn = pooled(ns);
      const pe = pooled(es);
      console.log(`      → 일반 전체(풀 가중): 승률 ${(pn.win * 100).toFixed(0)}% · 승리 ${pn.winSecs.toFixed(1)}초 / 강적 전체(풀 가중): 승률 ${(pe.win * 100).toFixed(0)}% · 승리 ${pe.winSecs.toFixed(1)}초`);
      if (bot.key === 'human') {
        humanElite[build.name] = pe;
        if (build.elite) {
          const [lo, hi] = build.elite;
          const ok = pe.win >= lo && pe.win <= hi;
          console.log(`      → 강적 승률 목표 ${Math.round(lo * 100)}~${Math.round(hi * 100)}%: ${ok ? '맞음' : '벗어남'}`);
          if (!ok) failures.push(`사람형 봇/${build.name}: 강적 승률 ${(pe.win * 100).toFixed(0)}% (목표 ${Math.round(lo * 100)}~${Math.round(hi * 100)}% 밖)`);
        } else {
          // 빈 슬롯은 참고 값. skill 3개 이상은 강적 남은 체력이 95% 이상일 만큼 압도적이라 강적 패턴·체력·공격만으로는 못 맞춘다 (dev-log C.16 목표 미달 유지)
          console.log(`      → 강적 승률 ${Math.round(pe.win * 100)}% (참고, 목표 없음)`);
        }
        if (build.elite && build.name.startsWith('skill 1') && (pe.winSecs < 27 || pe.winSecs > 39)) failures.push(`사람형 봇/${build.name}: 강적 승리 평균 ${pe.winSecs.toFixed(1)}초 (목표 약 33초, 27~39 밖 — C.118 GDD 62장)`);
      }
    }
  }
  // ── 분류·속성별 승률 (C.47, GDD 20-1·20-2): 공격 특성 1개 빌드를 분류 3종 × 속성 8종으로 바꿔 사람형 봇으로 돌린다. 일반 적 90%↑ 가드, 강적은 참고 ──
  if (want('combat')) {
    const NC = 60;
    const FAM_OF: Record<string, string> = { physical: 'a', special: 'c', mixed: 'b' };
    console.log(`\n분류·속성별 승률 (사람형 봇, 공격 특성 1개, 적 풀 전체 × ${NC}판) — 일반 ${TARGET.normal.win * 100}%↑ 가드`);
    const rowOf = (label: string, traitId: string) => {
      const params = buildOf([traitId]);
      let nw = 0;
      let ng = 0;
      let ew = 0;
      let eg = 0;
      let secs = 0;
      for (const enemy of POOL_ENEMIES) {
        for (let seed = 1; seed <= NC; seed++) {
          const st = playCombatHuman(createCombat(seed, { enemy, params }));
          if (enemy.class === 'normal') {
            ng++;
            if (st.status === 'won') {
              nw++;
              secs += elapsedSeconds(st);
            }
          } else {
            eg++;
            if (st.status === 'won') ew++;
          }
        }
      }
      console.log(`  ${label.padEnd(14)} 일반 ${((nw / ng) * 100).toFixed(0)}% (승리 ${(secs / Math.max(1, nw)).toFixed(1)}초) · 강적 ${((ew / eg) * 100).toFixed(0)}%`);
      if (nw / ng < TARGET.normal.win) failures.push(`분류·속성 ${label}: 일반 승률 ${((nw / ng) * 100).toFixed(0)}% < ${TARGET.normal.win * 100}%`);
    };
    for (const cat of ATTACK_CATEGORIES) rowOf(`분류 ${cat}`, `t-fire-${FAM_OF[cat]}`);
    for (const el of PLAYER_ELEMENT_IDS) rowOf(`속성 ${el}`, `t-${el}-a`); // 일반 진화체가 있는 속성만 (허무 블록 = 계열 없는 1종 t-kyo, C.531)
    console.log(`  (혈 흡혈 ${BALANCE.provisional.elements.drainFraction * 100}% · 한 전투 상한 최대 체력 ${BALANCE.provisional.elements.drainCapFraction * 100}%, C.53)`);
  }

  if (want('combat')) for (const enemy of POOL_ENEMIES) {
    const ref = CX.enemyHpByKind[enemyPatternKind(enemy)];
    if (Math.abs(enemy.hpInAttacks - ref) > ref * 0.15) failures.push(`${enemy.id}: hpInAttacks ${enemy.hpInAttacks} 가 ${enemyPatternKind(enemy)} 기준 ${ref}(±15%) 밖`);
  }

  // 개발용: --combat 이면 전투 점검만 하고 끝낸다 (전투 수치를 고칠 때 빠르게 돌려 본다)
  if (process.argv.includes('--combat')) {
    console.log(failures.length ? `전투 가드 실패:\n- ${failures.join('\n- ')}` : '전투 가드 통과');
    process.exit(failures.length ? 1 : 0);
  }
}
