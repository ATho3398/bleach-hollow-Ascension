// 되돌리기 (C.978): 모든 탭이 한 줄에 쌓고 위 막대의 [되돌리기]가 맨 뒤 것부터 푼다. 같은 칸을 이어서 고치면 한 번으로 친다.
export interface UndoStep { key: string; label: string; back: () => void }
const MAX = 50;

export class Undo {
  private steps: UndoStep[] = [];
  private busy = false;
  onChange: () => void = () => undefined;
  get last(): UndoStep | undefined { return this.steps[this.steps.length - 1]; }

  push(key: string, label: string, back: () => void): void {
    if (this.busy || (key && this.last?.key === key)) return;
    this.steps.push({ key, label, back });
    if (this.steps.length > MAX) this.steps.shift();
    this.onChange();
  }
  /** 푼 일의 이름. 없으면 null */
  undo(): string | null {
    const s = this.steps.pop();
    if (!s) return null;
    this.busy = true;
    try {
      s.back();
    } finally {
      this.busy = false;
    }
    this.onChange();
    return s.label;
  }
  /** 반영·불러오기 뒤: 그 앞 상태로 돌아가면 저장소와 어긋난다 */
  clear(): void {
    this.steps = [];
    this.onChange();
  }
}
