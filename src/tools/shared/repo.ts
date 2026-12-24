// 저장소 파일 하나를 읽고·올리고·이력을 보는 창구 (C.976, GDD 17-5). 다른 탭(2단계)도 이걸 쓴다.
// api.github.com 만 부른다. 열쇠가 없으면 공개 읽기(한 시간 60번), 있으면 쓰기까지. fetch 는 바꿔 끼울 수 있다(시험 = 가짜).
import { fromBase64, toBase64 } from '../../studio/png';
import { hideKey } from './key';

export const REPO = { owner: 'atho3398', repo: 'bleach-hollow-Ascension', branch: 'main' } as const;
const API = 'https://api.github.com';

export type Fetch = (url: string, init?: { method?: string; headers?: Record<string, string>; body?: string; cache?: RequestCache }) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

export class RepoError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}
/** 사람이 읽을 오류 글 (열쇠 글자는 절대 안 나온다) */
export function repoErrorText(e: unknown, key = ''): string {
  const s = e instanceof RepoError ? e.status : 0;
  if (s === 401) return '열쇠가 틀렸거나 기한이 지났습니다. 새로 만들어 넣어 주세요.';
  if (s === 403 || s === 429) return key ? '열쇠 권한이 모자라거나 잠시 요청이 많습니다. 열쇠의 Contents 권한이 Read and write 인지 봐 주세요.' : 'GitHub 확인 횟수를 다 썼습니다. 한 시간쯤 뒤에 다시 됩니다.';
  if (s === 404) return key ? '저장소를 못 찾았습니다. 열쇠를 만들 때 이 저장소를 골랐는지 봐 주세요.' : '파일을 못 찾았습니다.';
  if (s === 409 || s === 422) return '그 사이 다른 내용이 올라왔습니다. 다시 눌러 주세요.';
  if (s) return `GitHub 오류 ${s}`;
  return hideKey(e instanceof Error ? (/fetch|network|load failed/i.test(e.message) ? '인터넷 연결을 확인해 주세요.' : e.message) : String(e), key);
}

export interface FileAt { text: string; sha: string }
export interface Commit { sha: string; message: string; at: string; url: string }
export interface Run { id: number; state: 'none' | 'wait' | 'run' | 'ok' | 'fail' | 'cancelled'; url: string | null }

export class Repo {
  constructor(private key: string = '', private fetchFn: Fetch = (u, i) => fetch(u, i)) {}
  get canWrite(): boolean { return !!this.key; }

  private async req<T>(method: string, path: string, body?: unknown): Promise<T> {
    const res = await this.fetchFn(`${API}/repos/${REPO.owner}/${REPO.repo}${path}`, {
      method,
      cache: 'no-store',
      headers: { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(this.key ? { Authorization: `Bearer ${this.key}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) throw new RepoError(res.status, `GitHub ${res.status}`);
    return (await res.json()) as T;
  }

  async file(path: string, ref: string = REPO.branch): Promise<FileAt> {
    const r = await this.req<{ content: string; sha: string }>('GET', `/contents/${path}?ref=${encodeURIComponent(ref)}`);
    return { text: new TextDecoder().decode(fromBase64(r.content)), sha: r.sha };
  }

  /** 파일 하나를 고쳐 main 에 올린다. build 는 '지금 저장소의 글'을 받아 새 글을 만든다(다른 사람 것과 합치는 자리).
   *  파일 표지(sha)를 같이 보내 그 사이 바뀌었으면 GitHub 가 거절 → 새 글로 다시 만든다. build 가 null 이면 멈춘다(사람이 골라야 함) */
  async put(path: string, message: string, build: (now: string) => string | null, tries = 4): Promise<{ sha: string; url: string; text: string } | null> {
    for (let i = 0; ; i++) {
      const cur = await this.file(path);
      const text = build(cur.text);
      if (text === null) return null;
      try {
        const r = await this.req<{ commit: { sha: string; html_url: string } }>('PUT', `/contents/${path}`, {
          message: hideKey(message, this.key), content: toBase64(new TextEncoder().encode(text)), sha: cur.sha, branch: REPO.branch,
        });
        return { sha: r.commit.sha, url: r.commit.html_url, text };
      } catch (e) {
        if (i + 1 < tries && e instanceof RepoError && (e.status === 409 || e.status === 422)) continue;
        throw e;
      }
    }
  }

  async history(path: string, n = 20): Promise<Commit[]> {
    const r = await this.req<{ sha: string; html_url: string; commit: { message: string; committer: { date: string } } }[]>('GET', `/commits?sha=${REPO.branch}&path=${encodeURIComponent(path)}&per_page=${n}`);
    return r.map((c) => ({ sha: c.sha, message: c.commit.message.split('\n')[0]!, at: c.commit.committer.date, url: c.html_url }));
  }

  /** 그 커밋의 배포 실행 */
  async run(sha: string): Promise<Run> {
    const r = await this.req<{ workflow_runs: { id: number; status: string; conclusion: string | null; html_url: string; event: string }[] }>('GET', `/actions/runs?head_sha=${sha}&per_page=10`);
    const x = r.workflow_runs.find((w) => w.event === 'push') ?? r.workflow_runs[0];
    if (!x) return { id: 0, state: 'none', url: null };
    const state = x.status !== 'completed' ? (x.status === 'in_progress' ? 'run' : 'wait') : x.conclusion === 'success' ? 'ok' : x.conclusion === 'cancelled' ? 'cancelled' : 'fail';
    return { id: x.id, state, url: x.html_url };
  }

  /** 실패한 단계 이름 */
  async failedStep(runId: number): Promise<string | null> {
    const r = await this.req<{ jobs: { conclusion: string | null; steps?: { name: string; conclusion: string | null }[] }[] }>('GET', `/actions/runs/${runId}/jobs`);
    for (const j of r.jobs) if (j.conclusion === 'failure') return j.steps?.find((s) => s.conclusion === 'failure')?.name ?? null;
    return null;
  }
}

/** 배포 단계 이름 → 까닭 */
export function failReason(step: string | null): string {
  if (!step) return '까닭은 GitHub 화면에서 볼 수 있습니다.';
  if (/patch:check|패치/.test(step)) return '고친 값으로 게임이 제대로 켜지지 않거나 못 쓰는 값이 있습니다.';
  if (/npm ci|setup|checkout|upload|configure|deploy/i.test(step)) return '배포 서버 쪽 문제입니다. 잠시 뒤 다시 올리면 됩니다.';
  return '이번에 고친 값과 상관없는 게임 코드 검사에서 멈췄습니다. AI 세션에 알려 주세요.';
}
