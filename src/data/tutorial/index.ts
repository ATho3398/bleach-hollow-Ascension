// 튜토리얼·첫 안내 카드 대사 원본 (GDD 13-8, C.918): 네루가 말하는 글자는 전부 lines.json 한 파일에 있다 — 사용자가 GitHub 웹에서 text 만 고치면 배포로 바로 반영(docs/tutorial-lines.md).
// 카드의 배치(강조 대상·단계·순서)는 help/tutorial.json·help/guides.json 이 갖고, 글자는 줄 id 로 여기서 읽는다.
// 줄 id 규칙 = '<묶음>.<장면 id>.<칸>' — 칸: title(제목)·body(본문)·done(해낸 뒤 본문)·stepN(따라 하기 N단계 문구, 1부터). {자리표시자}는 종족 설정·밸런스 값으로 바뀐다(종족 차이는 자리표시자로).
import raw from './lines.json';

export interface TutorialLine {
  id: string;
  /** 어느 단계·화면에서 나오는지 (사람이 읽는 설명) */
  when: string;
  text: string;
}

/** lines.json 검사: 빈 text·빈 id·중복 id 면 던진다 (빌드·시험이 깨져 잘못된 수정이 배포되지 않게) */
export function parseTutorialLines(r: unknown): TutorialLine[] {
  const lines = (r as { lines?: unknown } | null)?.lines;
  if (!Array.isArray(lines) || lines.length === 0) throw new Error('튜토리얼 대사 데이터 오류: lines 배열이 없다');
  const seen = new Set<string>();
  return lines.map((x, i) => {
    const l = (x ?? {}) as Record<string, unknown>;
    const where = `${i + 1}번째 줄 (${String(l.id ?? '?')})`;
    if (typeof l.id !== 'string' || !l.id.trim()) throw new Error(`튜토리얼 대사 데이터 오류: ${where} id 가 비었다`);
    if (seen.has(l.id)) throw new Error(`튜토리얼 대사 데이터 오류: ${where} id 가 겹친다`);
    seen.add(l.id);
    if (typeof l.when !== 'string' || !l.when.trim()) throw new Error(`튜토리얼 대사 데이터 오류: ${where} when 이 비었다`);
    if (typeof l.text !== 'string' || !l.text.trim()) throw new Error(`튜토리얼 대사 데이터 오류: ${where} text 가 비었다`);
    return { id: l.id, when: l.when, text: l.text };
  });
}

export const TUTORIAL_LINES: readonly TutorialLine[] = parseTutorialLines(raw);
export const TUTORIAL_LINES_PROVISIONAL: boolean = raw.provisional;
const BY_ID = new Map(TUTORIAL_LINES.map((l) => [l.id, l.text]));
/** 카드가 실제로 읽어 간 줄 id (시험: 아무 카드도 안 쓰는 줄이 없어야 한다) */
export const USED_LINE_IDS = new Set<string>();

export function hasTutorialLine(id: string): boolean {
  return BY_ID.has(id);
}

/** 줄 id → 대사. 없는 id 면 던진다 (조용히 빈 카드가 뜨지 않게) */
export function tutorialLine(id: string): string {
  const t = BY_ID.get(id);
  if (t === undefined) throw new Error(`튜토리얼 대사 ${id} 가 lines.json 에 없다`);
  USED_LINE_IDS.add(id);
  return t;
}

function optLine(id: string): string | undefined {
  return BY_ID.has(id) ? tutorialLine(id) : undefined;
}

/** 배치만 있는 장면에 대사를 채운다: title·body 는 반드시, done·stepN 은 있으면 */
export function withLines<T extends object>(prefix: string, sc: T): T & { title: string; body: string; done?: string } {
  const done = optLine(`${prefix}.done`);
  const out = { ...sc, title: tutorialLine(`${prefix}.title`), body: tutorialLine(`${prefix}.body`), ...(done !== undefined ? { done } : {}) };
  const stages = (sc as { stages?: readonly object[] }).stages;
  if (stages) (out as { stages?: object[] }).stages = stages.map((st, i) => { const body = optLine(`${prefix}.step${i + 1}`); return body !== undefined ? { ...st, body } : st; });
  return out;
}

/** 번호로 이어지는 카드 묶음 (예: wound.1, wound.2 …): 있는 데까지 */
export function numberedCards(prefix: string): { title: string; body: string }[] {
  const out: { title: string; body: string }[] = [];
  for (let n = 1; hasTutorialLine(`${prefix}.${n}.title`); n++) out.push({ title: tutorialLine(`${prefix}.${n}.title`), body: tutorialLine(`${prefix}.${n}.body`) });
  return out;
}
