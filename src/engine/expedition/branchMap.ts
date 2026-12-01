// 갈래 지도 생성 (GDD 6-17 v6.294 — 일반 모험 B형, 사용자 2026-12-01 "길은, 모험 진행방향에 맞게, 우에서 좌로 가도록 맵도 디자인해"):
// AI 없이 규칙 + 시드. 같은 시드 = 같은 지도(중간 저장·런 로그는 시드 + 지나온 칸만). 순수 함수 — 종족·사냥터 id 로 분기하지 않고 규칙(BranchRules)만 읽는다.
// 방향(오른쪽 출발 → 왼쪽 보스)은 화면이 정한다: 여기서는 floor 1 = 출발 바로 다음 층, floors + 1 = 보스.
//
// ① 격자 floors 층 × rows 줄에 출발→보스 길 paths 줄을 한 층씩(바로 다음 층의 위·같은·아래 줄) 긋되 길끼리 X자 교차 금지, 한 층 칸 수 상한을 넘지 않게
// ② 지나간 칸만 남기고 겹친 칸은 합침 → 층마다 perFloor[0]~perFloor[1] 칸
// ③ 칸 종류: 고정 층(1층 전투 · 5층 보물 · 마지막 층 휴식) 밖은 확률, 강적·휴식은 eliteRestFrom 층부터, 한 길에 강적·휴식 연속 금지,
//    한 칸의 다음 선택지끼리 종류가 다름(고정 층으로 가는 선택지는 예외 — 모두 같은 종류)
// ④ 검사(층 칸 수 · 어느 길이든 강적 ≥ 1 · 휴식 ≥ 1 · 길마다 전투 수 범위) 실패면 시드 + 1 로 다시(결정적)
import { BALANCE } from '../../config/balance';
import { createRng, nextFloat, nextInt, type Rng } from '../rng';
import { GROUNDS } from '../../data/grounds';

export const NODE_KINDS = ['battle', 'elite', 'event', 'rest', 'treasure', 'boss'] as const;
export type NodeKind = (typeof NODE_KINDS)[number];

/** 생성 규칙 (balance provisional.branchMap + 사냥터 덮어쓰기) */
export interface BranchRules {
  floors: number;
  rows: number;
  paths: number;
  perFloor: readonly [number, number];
  weights: Readonly<Record<string, number>>;
  eliteRestFrom: number;
  fixed: Readonly<Record<string, string>>;
  battlesPerPath: readonly [number, number];
  maxAttempts: number;
}

export interface BranchNode {
  /** `${floor}:${row}` · 보스 = 'boss' */
  id: string;
  /** 1 ~ floors, 보스 = floors + 1 */
  floor: number;
  /** 0 ~ rows − 1 (보스 = 가운데 줄) */
  row: number;
  kind: NodeKind;
  /** 다음 층에서 이어진 칸 id (줄 순서) */
  next: string[];
}

export interface BranchMap {
  /** 출발 때 저장한 시드 */
  seed: number;
  /** 검사를 통과한 시드 (seed + 실패 횟수) */
  usedSeed: number;
  floors: number;
  rows: number;
  nodes: Record<string, BranchNode>;
  /** 출발에서 고를 수 있는 1층 칸 (줄 순서) */
  start: string[];
  boss: string;
}

export const BOSS_NODE_ID = 'boss';
const idOf = (floor: number, row: number) => `${floor}:${row}`;

/** 기본 규칙 + 덮어쓰기 (사냥터 grounds.json branchMap 칸 등) */
export function branchRules(over?: Partial<BranchRules> | null): BranchRules {
  return { ...(BALANCE.provisional.branchMap as unknown as BranchRules), ...(over ?? {}) };
}

/** 그 사냥터의 규칙 (grounds.json branchMap 덮어쓰기 — 지역 데이터, 사냥터 id 로 분기하지 않음) */
export function groundBranchRules(groundId: string | null | undefined): BranchRules {
  return branchRules((GROUNDS.find((g) => g.id === groundId)?.branchMap ?? null) as Partial<BranchRules> | null);
}

/** 고정 층 종류 (없으면 null) */
export function fixedKindOf(rules: Pick<BranchRules, 'fixed' | 'floors'>, floor: number): NodeKind | null {
  const k = rules.fixed[String(floor)] ?? (floor === rules.floors ? rules.fixed.last : undefined);
  return k && (NODE_KINDS as readonly string[]).includes(k) ? (k as NodeKind) : null;
}

/** 지도 하나 — 검사를 통과할 때까지 시드 + 1 (결정적) */
export function generateBranchMap(seed: number, rules: BranchRules = branchRules()): BranchMap {
  for (let k = 0; k < rules.maxAttempts; k++) {
    const m = tryGenerate((seed + k) >>> 0, rules);
    if (m && branchMapErrors(m, rules).length === 0) return { ...m, seed };
  }
  throw new Error(`갈래 지도 생성 실패: 시드 ${seed} 부터 ${rules.maxAttempts}번`);
}

/** 한 시드로 한 번 (실패면 null) — 검사는 따로 */
function tryGenerate(seed: number, rules: BranchRules): Omit<BranchMap, 'seed'> & { seed: number } | null {
  const rng = createRng(seed);
  const { floors, rows, paths } = rules;
  const cap = rules.perFloor[1];
  /** 층 → 쓰인 줄 */
  const used: Set<number>[] = Array.from({ length: floors + 2 }, () => new Set<number>());
  /** 층 f → f+1 이음 (from 줄 → to 줄 집합) */
  const edges: Map<number, Set<number>>[] = Array.from({ length: floors + 2 }, () => new Map());
  const pick = <T>(xs: readonly T[]): T => xs[nextInt(rng, xs.length)]!;
  for (let p = 0; p < paths; p++) {
    // 출발 줄: 상한 안에서 무작위, 첫 두 길은 다른 줄(층마다 2칸 이상)
    let r: number;
    const startUsed = used[1]!;
    if (startUsed.size >= cap) r = pick([...startUsed]);
    else {
      const pool = Array.from({ length: rows }, (_, i) => i).filter((i) => p !== 1 || !startUsed.has(i));
      r = pick(pool);
    }
    startUsed.add(r);
    for (let f = 1; f < floors; f++) {
      const cand = [r - 1, r, r + 1].filter((x) => x >= 0 && x < rows);
      const ok = cand.filter((x) => !crosses(edges[f]!, r, x));
      if (ok.length === 0) return null;
      const nextUsed = used[f + 1]!;
      const capped = nextUsed.size >= cap ? ok.filter((x) => nextUsed.has(x)) : ok;
      if (capped.length === 0) return null;
      const to = pick(capped);
      const set = edges[f]!.get(r) ?? new Set<number>();
      set.add(to);
      edges[f]!.set(r, set);
      nextUsed.add(to);
      r = to;
    }
  }
  const nodes: Record<string, BranchNode> = {};
  for (let f = 1; f <= floors; f++) {
    for (const row of [...used[f]!].sort((a, b) => a - b)) {
      const next = f < floors ? [...(edges[f]!.get(row) ?? [])].sort((a, b) => a - b).map((x) => idOf(f + 1, x)) : [BOSS_NODE_ID];
      nodes[idOf(f, row)] = { id: idOf(f, row), floor: f, row, kind: 'battle', next };
    }
  }
  nodes[BOSS_NODE_ID] = { id: BOSS_NODE_ID, floor: floors + 1, row: Math.floor(rows / 2), kind: 'boss', next: [] };
  if (!assignKinds(nodes, rules, rng)) return null;
  ensureElite(nodes, rules, rng);
  const start = [...used[1]!].sort((a, b) => a - b).map((x) => idOf(1, x));
  return { seed, usedSeed: seed, floors, rows, nodes, start, boss: BOSS_NODE_ID };
}

/** 새 이음 from → to 가 이미 있는 이음과 X자로 엇갈리나 */
function crosses(edges: Map<number, Set<number>>, from: number, to: number): boolean {
  for (const [a, bs] of edges) for (const b of bs) if ((a < from && b > to) || (a > from && b < to)) return true;
  return false;
}

/** 층 순서대로 종류를 고른다 (실패면 false) */
function assignKinds(nodes: Record<string, BranchNode>, rules: BranchRules, rng: Rng): boolean {
  const parents: Record<string, string[]> = {};
  for (const n of Object.values(nodes)) for (const c of n.next) (parents[c] ??= []).push(n.id);
  const byFloor = Object.values(nodes).filter((n) => n.kind !== 'boss').sort((a, b) => a.floor - b.floor || a.row - b.row);
  for (const n of byFloor) {
    const fixed = fixedKindOf(rules, n.floor);
    if (fixed) {
      n.kind = fixed;
      continue;
    }
    const ps = (parents[n.id] ?? []).map((id) => nodes[id]!);
    const banned = new Set<string>();
    if (n.floor < rules.eliteRestFrom) banned.add('elite').add('rest');
    // 한 길에 강적·휴식 연속 금지 (부모 쪽) · 다음 층이 고정 휴식이면 휴식 금지 (자식 쪽)
    for (const p of ps) if (p.kind === 'elite' || p.kind === 'rest') banned.add(p.kind);
    if (fixedKindOf(rules, n.floor + 1) === 'rest') banned.add('rest');
    if (fixedKindOf(rules, n.floor + 1) === 'elite') banned.add('elite');
    // 한 칸의 다음 선택지끼리 종류가 다름 (이미 정한 형제)
    for (const p of ps) for (const sib of p.next) if (sib !== n.id && nodes[sib]!.floor === n.floor && (nodes[sib] as BranchNode & { done?: boolean }).done) banned.add(nodes[sib]!.kind);
    const choices = Object.entries(rules.weights).filter(([k, w]) => w > 0 && !banned.has(k) && (NODE_KINDS as readonly string[]).includes(k) && k !== 'boss');
    if (choices.length === 0) return false;
    const total = choices.reduce((a, [, w]) => a + w, 0);
    let roll = nextFloat(rng) * total;
    let kind = choices[choices.length - 1]![0];
    for (const [k, w] of choices) {
      if (roll < w) { kind = k; break; }
      roll -= w;
    }
    n.kind = kind as NodeKind;
    (n as BranchNode & { done?: boolean }).done = true;
  }
  for (const n of Object.values(nodes)) delete (n as BranchNode & { done?: boolean }).done;
  return true;
}

/** 강적 보정 (생성 ③): 강적 없는 길이 남으면, 그 길 위에서 규칙(층·연속·선택지 종류)을 지키며 바꿀 수 있는 칸 하나를 강적으로 — 없을 때까지.
 *  확률만으로는 '어느 길이든 강적 ≥ 1'(검사 ④)이 드물게만 맞아서(약 15%) 시드 +1 반복이 너무 길어진다 */
function ensureElite(nodes: Record<string, BranchNode>, rules: BranchRules, rng: Rng): void {
  const parents: Record<string, string[]> = {};
  for (const n of Object.values(nodes)) for (const c of n.next) (parents[c] ??= []).push(n.id);
  const startIds = Object.values(nodes).filter((n) => n.floor === 1).map((n) => n.id);
  for (let guard = 0; guard < 64; guard++) {
    // 강적 없는 길 위의 칸 = (출발에서 강적 없이 닿음) ∧ (보스까지 강적 없이 감)
    const noFromStart = new Set<string>();
    const order = Object.values(nodes).sort((a, b) => a.floor - b.floor);
    for (const n of order) {
      if (n.kind === 'elite') continue;
      if (n.floor === 1 || (parents[n.id] ?? []).some((p) => noFromStart.has(p))) noFromStart.add(n.id);
    }
    const noToBoss = new Set<string>();
    for (const n of [...order].reverse()) {
      if (n.kind === 'elite') continue;
      if (n.next.length === 0 || n.next.some((c) => noToBoss.has(c))) noToBoss.add(n.id);
    }
    const onBare = order.filter((n) => noFromStart.has(n.id) && noToBoss.has(n.id));
    if (!startIds.some((id) => noFromStart.has(id) && noToBoss.has(id))) return;
    const ok = onBare.filter((n) => {
      if (n.kind === 'boss' || n.floor < rules.eliteRestFrom || fixedKindOf(rules, n.floor)) return false;
      if ((parents[n.id] ?? []).some((p) => nodes[p]!.kind === 'elite') || n.next.some((c) => nodes[c]!.kind === 'elite')) return false;
      if (fixedKindOf(rules, n.floor + 1) === 'elite') return false;
      // 형제(같은 부모의 다른 선택지)에 이미 강적이 있으면 안 됨
      return !(parents[n.id] ?? []).some((p) => nodes[p]!.next.some((sib) => sib !== n.id && nodes[sib]!.kind === 'elite'));
    });
    if (ok.length === 0) return; // 검사(④)가 잡아 시드 + 1
    ok[nextInt(rng, ok.length)]!.kind = 'elite';
  }
}

/** 출발 → 보스 모든 길의 (종류 수) 최소·최대 */
export function pathKindRange(m: Pick<BranchMap, 'nodes' | 'start' | 'boss'>, kind: NodeKind): { min: number; max: number } {
  const memo: Record<string, { min: number; max: number }> = {};
  const go = (id: string): { min: number; max: number } => {
    if (memo[id]) return memo[id]!;
    const n = m.nodes[id]!;
    const self = n.kind === kind ? 1 : 0;
    if (n.next.length === 0) return (memo[id] = { min: self, max: self });
    const rs = n.next.map(go);
    return (memo[id] = { min: self + Math.min(...rs.map((r) => r.min)), max: self + Math.max(...rs.map((r) => r.max)) });
  };
  const rs = m.start.map(go);
  return { min: Math.min(...rs.map((r) => r.min)), max: Math.max(...rs.map((r) => r.max)) };
}

/** 검사 (빈 목록 = 통과): 층 칸 수 · 교차 · 닿음 · 연속 · 선택지 종류 · 강적/휴식 ≥ 1 · 전투 수 범위 */
export function branchMapErrors(m: Pick<BranchMap, 'nodes' | 'start' | 'boss' | 'floors'>, rules: BranchRules): string[] {
  const errors: string[] = [];
  const nodes = Object.values(m.nodes);
  for (let f = 1; f <= m.floors; f++) {
    const n = nodes.filter((x) => x.floor === f).length;
    if (n < rules.perFloor[0] || n > rules.perFloor[1]) errors.push(`${f}층 칸 ${n}개 (${rules.perFloor[0]}~${rules.perFloor[1]})`);
  }
  // 교차: 같은 층 사이 이음끼리
  for (let f = 1; f < m.floors; f++) {
    const es = nodes.filter((x) => x.floor === f).flatMap((x) => x.next.map((c) => [x.row, m.nodes[c]!.row] as const));
    for (const [a, b] of es) for (const [c, d] of es) if ((a < c && b > d) || (a > c && b < d)) { errors.push(`${f}→${f + 1}층 이음 교차`); break; }
  }
  // 닿음: 출발에서 모두 닿고, 모두 보스로 이어짐
  const reach = new Set<string>();
  const stack = [...m.start];
  while (stack.length) {
    const id = stack.pop()!;
    if (reach.has(id)) continue;
    reach.add(id);
    stack.push(...m.nodes[id]!.next);
  }
  for (const n of nodes) {
    if (!reach.has(n.id)) errors.push(`${n.id} 출발에서 못 닿음`);
    if (n.id !== m.boss && n.next.length === 0) errors.push(`${n.id} 다음 칸 없음`);
    for (const c of n.next) {
      const ch = m.nodes[c];
      if (!ch) { errors.push(`${n.id} → 없는 칸 ${c}`); continue; }
      if (ch.floor !== n.floor + 1) errors.push(`${n.id} → ${c} 층 건너뜀`);
      if (ch.id !== m.boss && Math.abs(ch.row - n.row) > 1) errors.push(`${n.id} → ${c} 줄 두 칸 넘게`);
      if ((n.kind === 'elite' || n.kind === 'rest') && ch.kind === n.kind) errors.push(`${n.id} → ${c} ${n.kind} 연속`);
    }
    if (n.floor < rules.eliteRestFrom && (n.kind === 'elite' || n.kind === 'rest')) errors.push(`${n.id} ${n.kind} 는 ${rules.eliteRestFrom}층부터`);
    const fixed = n.id === m.boss ? 'boss' : fixedKindOf(rules, n.floor);
    if (fixed && n.kind !== fixed) errors.push(`${n.id} 고정 층 종류 ${fixed} 아님`);
    const kids = n.next.map((c) => m.nodes[c]).filter((x): x is BranchNode => !!x && !fixedKindOf(rules, x.floor) && x.id !== m.boss);
    if (new Set(kids.map((x) => x.kind)).size !== kids.length) errors.push(`${n.id} 다음 선택지 종류 겹침`);
  }
  if (!m.nodes[m.boss] || m.nodes[m.boss]!.kind !== 'boss') errors.push('보스 칸 없음');
  if (pathKindRange(m, 'elite').min < 1) errors.push('강적 없는 길');
  if (pathKindRange(m, 'rest').min < 1) errors.push('휴식 없는 길');
  const b = pathKindRange(m, 'battle');
  if (b.min < rules.battlesPerPath[0] || b.max > rules.battlesPerPath[1]) errors.push(`길마다 전투 ${b.min}~${b.max} (${rules.battlesPerPath[0]}~${rules.battlesPerPath[1]})`);
  return errors;
}

/** 칸에서 고를 수 있는 다음 칸 (출발 전 = null → 1층 칸들) */
export function nextChoices(m: Pick<BranchMap, 'nodes' | 'start'>, at: string | null): string[] {
  return at === null ? [...m.start] : [...(m.nodes[at]?.next ?? [])];
}
