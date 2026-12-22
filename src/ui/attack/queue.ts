// 공격 줄 세우기 (attackFx.ts 에서 나눔, C.935)

import { type AttackCue, tierRank } from './cue';

/**
 * 연출 큐: 한 번에 하나만 재생하고 대기는 최대 1개. 재생 중에 새 연출이 오면 대기 자리에 둔다
 * (이미 대기 중인 것이 더 세면 새 것을 버리고, 같거나 약하면 새 것으로 바꾼다 — 가장 최근의 같은 세기를 보여 주려고).
 * 즉발 연출(블록 공격, GDD 117장 3)은 즉발 아닌 것(기본 공격)이 재생 중이면 기다리지 않고 바로 시작한다 — 앞 것의 done 은 무시된다.
 */
export class AttackQueue {
  private running: AttackCue | null = null;
  private waiting: AttackCue | null = null;

  /** run(cue, done): cue 를 재생하고 끝나면 done() 을 부른다. done 은 여러 번 불러도 한 번만 친다 */
  constructor(private readonly run: (cue: AttackCue, done: () => void) => void) {}

  get isRunning(): boolean {
    return this.running !== null;
  }

  get pending(): AttackCue | null {
    return this.waiting;
  }

  /** 결과: started 바로 재생 / queued 대기 / replaced 대기 중이던 것을 바꿈 / dropped 새 것을 버림 */
  push(cue: AttackCue): 'started' | 'queued' | 'replaced' | 'dropped' {
    // 각본 마무리 체인(windup)은 무엇이 재생 중이든 바로 (GDD 146장 — 닿는 순간 피해가 들어가므로 기다리면 안 된다)
    if (!this.running || cue.windup || cue.startNow || (cue.instant && !this.running.instant)) {
      this.start(cue);
      return 'started';
    }
    if (!this.waiting) {
      this.waiting = cue;
      return 'queued';
    }
    if (tierRank(cue.tier) >= tierRank(this.waiting.tier)) {
      this.waiting = cue;
      return 'replaced';
    }
    return 'dropped';
  }

  /** 대기 중인 것을 버린다 (전투 끝·화면 닫힘) */
  clear(): void {
    this.waiting = null;
  }

  /** 지금 재생 중인 연출 번호 (끼어들기 뒤 앞 것의 done 을 거르려고) */
  private gen = 0;

  private start(cue: AttackCue): void {
    this.running = cue;
    const my = ++this.gen;
    let finished = false;
    this.run(cue, () => {
      if (finished || my !== this.gen) return;
      finished = true;
      this.running = null;
      const next = this.waiting;
      this.waiting = null;
      if (next) this.start(next);
    });
  }
}
