// 블록 바 (GDD 3-5 v0.8): 길이 최대 8의 일자 배열. 빈 칸 없이 왼쪽부터 채우고, 새 블록은 맨 오른쪽에 붙는다. 종족 무관 순수 로직.

/** 바의 블록 하나. skill = 슬롯 특성 블록(기본 블록 포함), void = 공허 블록, combo = 콤보 블록(GDD 17-3, traitId 에 콤보 id), liberation = 해방 블록(GDD 22-5, 해방하는 순간 들어온다). SP 필살 블록(special)은 C.118 에 삭제(GDD 66장) */
export interface Block {
  /** 블록마다 고유한 번호 (화면 연출 추적용) */
  uid: number;
  kind: 'skill' | 'void' | 'combo' | 'liberation';
  /** skill 블록의 특성 id (기본 블록은 BASIC_SKILL_ID). combo 는 콤보 id. void 는 null */
  traitId: string | null;
  /** skill 공격 블록의 계열 id (GDD 17-3): 같은 계열이면 특성이 달라도 체인이 된다. 막기·회복·기본 블록·special·void 는 null (옛 데이터는 없음 = null) */
  family?: string | null;
  /** skill 블록의 속성 (C.118, GDD 66장): 체인은 같은 계열 + 같은 속성끼리만 묶인다. 속성 없는 블록·옛 데이터는 null/없음 */
  element?: string | null;
  /** 보스 기믹 칸 봉인 (GDD 25-3 seal, C.58): 남은 틱. 0 보다 크면 누를 수 없고 옆 블록과 체인으로 묶이지 않는다 (없음 = 봉인 안 됨) */
  sealTicks?: number;
  /** 체인으로 묶이지 않는 블록 (GDD 12-4 v6.048, C.441 — 초월자 전용 블록 장치 solo: 경화수월). 없음 = 묶임 */
  solo?: boolean;
  /** 천쇄참월 불 켠 블록 (GDD 12-4 천년혈전, C.460 — 자세 장치 lanterns): 만해 중 회색 블록을 눌러 켠다. 패링·피격 뒤 꺼짐 */
  lit?: boolean;
  /** 진화체 고정 특수 블록 (GDD 8-7 1차, C.499 — 공화 공허 블록): 바 맨 앞에 고정, 섞이지 않음 */
  fixed?: boolean;
  /** 진화체 잔상 블록 (GDD 8-7 1차, C.499 — 니에블라): 잔상은 다시 잔상을 남기지 않는다 */
  echo?: boolean;
  /** 진화체 표식 블록 (C.643 호로 카사도르 '사냥꾼 블록'): 같은 표식끼리만 체인으로 묶인다(특성·계열·속성이 달라도) — 표식 없는 블록과는 안 묶임 */
  mark?: string;
  /** 표식 블록 강화 (C.643 강화 사냥꾼 블록) */
  markPlus?: boolean;
  /** 능력이 준 블록 (C.643 호로 센테야 '반대 속성 블록' — 이 블록이 낀 체인은 다시 블록을 주지 않는다, 규칙 거르기 gift) */
  gift?: boolean;
  /** 탈착 특성 '블록 n개마다 고유 블록'이 만든 블록 (GDD 5-6): 다시 세지 않는다 — 자기가 만든 블록으로 끝없이 돌지 않게 */
  flow?: boolean;
}

/** 블록 바. 길이 = 지금 놓인 블록 수 (최대 BALANCE trayCapacity), 빈 칸이 없다 */
export type Tray = Block[];

export function inTray(t: Tray, i: number): boolean {
  return Number.isInteger(i) && i >= 0 && i < t.length;
}

/** 서로 체인으로 묶일 수 있는 블록인가 (GDD 66장, C.118): **완전히 같은 블록끼리만** — 같은 특성(기본 블록은 기본 블록끼리) + 같은 계열 + 같은 속성.
 *  조 + 불 조(계열 같고 속성 다름)도, 흡수 특성 조 + 기본 조(특성 다름)도 안 묶인다. 막기·회복도 같은 특성끼리만. 공허·콤보·해방은 단독.
 *  (옛 규칙 17-3 "같은 계열이면 특성이 달라도 묶인다"는 폐기) */
export function sameChainKind(a: Block | undefined, b: Block | undefined, link?: ChainLink): boolean {
  if (!a || !b || a.kind !== 'skill' || b.kind !== 'skill') return false;
  if ((a.sealTicks ?? 0) > 0 || (b.sealTicks ?? 0) > 0) return false;
  if (a.solo || b.solo) return false;
  if (a.mark || b.mark) return a.mark === b.mark; // 표식 블록 (C.643): 같은 표식끼리만
  if (a.traitId === b.traitId && (a.family ?? null) === (b.family ?? null) && (a.element ?? null) === (b.element ?? null)) return true;
  return !!link && link(a, b);
}

/** 체인 연결 더하기 (GDD 8-7 v6.365 진화체 '섞인 체인', C.638 — 사신 벽력화륜 불·뇌): 같은 블록이 아니어도 이 판정이 참이면 체인으로 묶인다.
 *  봉인·단독·스킬 블록 검사는 sameChainKind 가 먼저 한다. 없으면(대부분) 옛 규칙 그대로 */
export type ChainLink = (a: Block, b: Block) => boolean;

/** index 블록이 속한, 바에서 연속으로 붙은 같은 블록(같은 계열·속성, 또는 같은 특성) 덩어리 [시작, 끝] (포함). 단독 블록은 [i, i] */
export function runAt(t: Tray, i: number, link?: ChainLink): [number, number] {
  if (!inTray(t, i)) return [i, i];
  let lo = i;
  let hi = i;
  while (lo > 0 && sameChainKind(t[lo - 1], t[lo], link)) lo--;
  while (hi < t.length - 1 && sameChainKind(t[hi + 1], t[hi], link)) hi++;
  return [lo, hi];
}

/**
 * 클릭한 블록과 함께 발동할 칸 번호들 (오름차순, GDD 19-2 체인 묶음 상한).
 * 같은 계열로 붙은 덩어리를 **앞(왼쪽)에서부터 maxChain 개씩** 묶고 남은 것은 새 묶음이다 (3 상한: 4 = 3+1, 5 = 3+2, 7 = 3+3+1).
 * 누른 블록이 속한 묶음만 발동한다.
 */
export function chainGroup(t: Tray, i: number, maxChain: number, link?: ChainLink): number[] {
  if (!inTray(t, i)) return [];
  const [lo, hi] = runAt(t, i, link);
  const size = Math.max(1, Math.floor(maxChain));
  const start = lo + Math.floor((i - lo) / size) * size;
  const end = Math.min(hi, start + size - 1);
  const out: number[] = [];
  for (let k = start; k <= end; k++) out.push(k);
  return out;
}

/** 바 전체를 발동 묶음으로 나눈다 (GDD 19-2): 같은 계열 덩어리를 앞에서부터 maxChain 개씩. 화면의 묶음 경계 표시용 */
export function chainGroupsOf(t: Tray, maxChain: number, link?: ChainLink): { start: number; length: number }[] {
  const size = Math.max(1, Math.floor(maxChain));
  const out: { start: number; length: number }[] = [];
  for (const r of runsOf(t, link)) {
    for (let k = 0; k < r.length; k += size) out.push({ start: r.start + k, length: Math.min(size, r.length - k) });
  }
  return out;
}

/** 바 전체를 같은 계열로 붙은 덩어리로 나눈다 (화면의 묶음 표시용). 단독 블록도 길이 1 덩어리로 나온다 */
export function runsOf(t: Tray, link?: ChainLink): { start: number; length: number }[] {
  const out: { start: number; length: number }[] = [];
  for (let i = 0; i < t.length; ) {
    const [, hi] = runAt(t, i, link);
    out.push({ start: i, length: hi - i + 1 });
    i = hi + 1;
  }
  return out;
}
