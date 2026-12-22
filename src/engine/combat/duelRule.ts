// 상대마다 붙는 전투 규칙 (GDD 11-2 번호 쟁탈전·진급 시험, U-08 안 C). 종류(kind)만 읽는다 — 번호·종족 id 분기 없음.
// 규칙은 전투를 만들기 직전에 전투 재료(CombatSetup)를 바꾸는 것으로 끝난다. 규칙을 넘기지 않은 전투는 아무것도 달라지지 않는다.
// enrage·summon·cell-seal·element-shift 는 보스 장치(페이즈·기믹)를 그대로 빌린다 — boss.rule 표시가 있으면 보스로 치지 않는다(보스 이름표·보스 처형선 없음).
import { defaultCombatParams, type BossSetup, type CombatSetup } from './combat';

export type DuelRule = { id: string } & (
  /** 적 체력이 belowHp 이하면 적 기본 공격이 faster 만큼 빨라짐 (간격 ÷ (1 + faster)) */
  | { kind: 'enrage'; belowHp: number; faster: number }
  /** everySeconds 마다 졸개 1마리(살아 있으면 건너뜀). 체력·공격 = 상대 체력·기본 공격 × 몫 */
  | { kind: 'summon'; everySeconds: number; hpShare: number; attackShare: number; attackSeconds: number }
  /** everySeconds 마다 블록 cells 칸이 seconds 초 봉인 */
  | { kind: 'cell-seal'; everySeconds: number; seconds: number; cells: number }
  /** 막기 게이지가 차는 시간(초) */
  | { kind: 'slow-guard'; gaugeSeconds: number }
  /** 시간 제한(초) — 넘기면 패배 */
  | { kind: 'time-limit'; seconds: number }
  | { kind: 'no-item' }
  /** 적 체력이 belowHp[i] 이하가 될 때마다 적 속성이 elements[i] 로 바뀜 */
  | { kind: 'element-shift'; belowHp: number[]; elements: string[] }
  /** 내 체력 startHp 로 시작, 주는 피해 + powerUp */
  | { kind: 'handicap'; startHp: number; powerUp: number }
  /** everySeconds 마다 블록 생성 간격 + step (최대 + max) */
  | { kind: 'spawn-slow'; everySeconds: number; step: number; max: number }
  /** 펫·소모품 없음 */
  | { kind: 'solo' }
);

const POSITIVE: Record<DuelRule['kind'], readonly string[]> = {
  enrage: ['belowHp', 'faster'],
  summon: ['everySeconds', 'hpShare', 'attackShare', 'attackSeconds'],
  'cell-seal': ['everySeconds', 'seconds', 'cells'],
  'slow-guard': ['gaugeSeconds'],
  'time-limit': ['seconds'],
  'no-item': [],
  'element-shift': [],
  handicap: ['startHp', 'powerUp'],
  'spawn-slow': ['everySeconds', 'step', 'max'],
  solo: [],
};

/** JSON 한 줄 → 규칙 (틀리면 던진다) */
export function parseDuelRule(raw: unknown): DuelRule {
  const r = (raw ?? {}) as Record<string, unknown>;
  const need = POSITIVE[r.kind as DuelRule['kind']];
  const bad = (why: string): never => { throw new Error(`전투 규칙 데이터 오류 (${String(r.id)}): ${why}`); };
  if (typeof r.id !== 'string' || !r.id) bad('id');
  if (!need) bad(`모르는 종류 ${String(r.kind)}`);
  for (const k of need) if (typeof r[k] !== 'number' || !((r[k] as number) > 0)) bad(`${k} 는 0보다 큰 수`);
  if (r.kind === 'element-shift') {
    const b = r.belowHp, e = r.elements;
    if (!Array.isArray(b) || !Array.isArray(e) || b.length === 0 || b.length !== e.length) bad('belowHp·elements 는 같은 길이 목록');
  }
  return r as unknown as DuelRule;
}

/** 이 규칙에서 펫·소모품을 쓸 수 있는가 — 부르는 쪽이 싣기 전에 본다 (펫 능력치 몫까지 빠지게) */
export function duelAllows(rule: DuelRule | null): { pet: boolean; item: boolean } {
  return { pet: rule?.kind !== 'solo', item: rule?.kind !== 'solo' && rule?.kind !== 'no-item' };
}

/** 규칙을 입힌 전투 재료 (원본은 그대로). 규칙이 없으면 받은 그대로 */
export function withDuelRule(setup: CombatSetup, rule: DuelRule | null): CombatSetup {
  if (!rule) return setup;
  const params = { ...setup.params };
  const base = { ...defaultCombatParams(), ...setup.params };
  const allow = duelAllows(rule);
  if (!allow.item) params.battleItem = null;
  if (!allow.pet) Object.assign(params, { petAttack: null, petAttack2: null, petBuff: null, petTraits: null });
  /** 보스 장치 빌리기: 시간 제한은 이 전투 것 그대로 (보스 시간 제한이 따라오지 않게) */
  const device = (x: Pick<BossSetup, 'gimmick'> & Partial<BossSetup>): CombatSetup => ({
    ...setup, params,
    boss: { id: rule.id, rule: true, phases: [], sealEverySeconds: 0, sealSeconds: 0, sealCells: 0, timeLimitSeconds: base.timeLimitSeconds, ...x },
  });
  switch (rule.kind) {
    case 'enrage':
      return device({ gimmick: 'reflect', phases: [{ belowHpFraction: rule.belowHp, attackSecondsMult: 1 / (1 + rule.faster) }] }); // reflect = 엔진이 아무것도 안 하는 기믹 자리
    case 'summon':
      return device({ gimmick: 'summon', summon: { everySeconds: rule.everySeconds, hpInAttacks: setup.enemy.hpInAttacks * rule.hpShare, attackSeconds: rule.attackSeconds, attackInAttacks: setup.enemy.attackInAttacks * rule.attackShare } });
    case 'cell-seal':
      return device({ gimmick: 'seal', sealEverySeconds: rule.everySeconds, sealSeconds: rule.seconds, sealCells: rule.cells });
    case 'element-shift':
      return device({ gimmick: 'element', phases: rule.belowHp.map((h) => ({ belowHpFraction: h, attackSecondsMult: 1 })), elementShifts: [...rule.elements] });
    case 'slow-guard':
      params.guardGaugeSeconds = rule.gaugeSeconds;
      break;
    case 'time-limit':
      params.timeLimitSeconds = rule.seconds;
      break;
    case 'handicap':
      params.playerStartHpFraction = Math.min(base.playerStartHpFraction, rule.startHp);
      params.playerPowerMultiplier = base.playerPowerMultiplier * (1 + rule.powerUp);
      break;
    case 'spawn-slow':
      params.spawnSlow = { everySeconds: rule.everySeconds, step: rule.step, max: rule.max };
      break;
    case 'no-item':
    case 'solo':
      break;
  }
  return { ...setup, params };
}
