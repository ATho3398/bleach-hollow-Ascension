// 그림 바꾸기 도구 — GitHub REST (C.828, GDD 17절). 서버 없이 브라우저가 git data API 로 main 에 한 커밋을 만들고, Actions 실행 상태를 본다.
// 토큰은 부르는 쪽(localStorage)에서 받아 머리글에만 쓴다 — 여기서 저장·기록하지 않는다. fetch 는 바꿔 끼울 수 있다(테스트 = 가짜)
import { fromBase64, toBase64 } from './png';
import { ARCHIVE_DIR, ART_DIR, ART_PLACE_PATH, ICON_IMAGES_PATH, type CommitPlan, type RepoState } from './plan';

export const STUDIO_REPO = { owner: 'atho3398', repo: 'bleach-hollow-Ascension', branch: 'main' } as const;

export type Fetch = (url: string, init?: { method?: string; headers?: Record<string, string>; body?: string }) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

export class GitHubError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** 사람이 읽을 오류 문구 */
export function explainError(e: unknown): string {
  if (e instanceof GitHubError) {
    if (e.status === 401) return '토큰이 틀렸거나 만료됐다 — 토큰을 다시 넣어 주세요';
    if (e.status === 403) return '토큰 권한이 모자라다 (Contents: Read and write · Actions: Read 필요) — 또는 잠시 요청이 너무 많다';
    if (e.status === 404) return '저장소를 못 찾았다 — 토큰의 저장소 선택(Only select repositories)에 이 저장소가 있는지 확인';
    if (e.status === 409 || e.status === 422) return '그 사이 다른 커밋이 올라왔다 — 다시 눌러 주세요';
    return `GitHub 오류 ${e.status}: ${e.message}`;
  }
  return e instanceof Error ? e.message : String(e);
}

export interface RunStatus {
  /** 'none' = 아직 실행이 안 잡힘 */
  status: 'none' | 'queued' | 'in_progress' | 'completed';
  conclusion: string | null;
  url: string | null;
}

export class StudioGitHub {
  private api = 'https://api.github.com';
  constructor(private token: string, private fetchFn: Fetch = (u, i) => fetch(u, i), private repo: { owner: string; repo: string; branch: string } = STUDIO_REPO) {}

  private async req<T>(method: string, path: string, body?: unknown): Promise<T> {
    const res = await this.fetchFn(`${this.api}/repos/${this.repo.owner}/${this.repo.repo}${path}`, {
      method,
      headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${this.token}`, 'X-GitHub-Api-Version': '2022-11-28', ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) {
      let msg = '';
      try { msg = String((await res.json() as { message?: string }).message ?? ''); } catch { /* 본문 없음 */ }
      throw new GitHubError(res.status, msg);
    }
    return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
  }

  /** 토큰 확인: 저장소에 쓸 수 있나 */
  async check(): Promise<{ canPush: boolean }> {
    const r = await this.req<{ permissions?: { push?: boolean } }>('GET', '');
    return { canPush: r.permissions?.push !== false };
  }

  async headSha(): Promise<string> {
    const r = await this.req<{ object: { sha: string } }>('GET', `/git/ref/heads/${this.repo.branch}`);
    return r.object.sha;
  }

  /** 폴더 바로 아래 파일 이름 → blob sha (없는 폴더 = 빈 것) */
  async listDir(path: string, ref: string): Promise<Record<string, string>> {
    try {
      const r = await this.req<{ name: string; sha: string; type: string }[]>('GET', `/contents/${path}?ref=${ref}`);
      const out: Record<string, string> = {};
      for (const f of Array.isArray(r) ? r : []) if (f.type === 'file') out[f.name] = f.sha;
      return out;
    } catch (e) {
      if (e instanceof GitHubError && e.status === 404) return {};
      throw e;
    }
  }

  async readText(path: string, ref: string): Promise<string> {
    const r = await this.req<{ content: string }>('GET', `/contents/${path}?ref=${ref}`);
    return new TextDecoder().decode(fromBase64(r.content));
  }

  async readBlob(sha: string): Promise<Uint8Array> {
    const r = await this.req<{ content: string }>('GET', `/git/blobs/${sha}`);
    return fromBase64(r.content);
  }

  /** 지금 main 기준 상태 */
  async state(ref: string, withIcons: boolean): Promise<RepoState> {
    const [art, archive, iconImages, artPlace] = await Promise.all([
      this.listDir(ART_DIR, ref),
      this.listDir(ARCHIVE_DIR, ref),
      withIcons ? this.readText(ICON_IMAGES_PATH, ref) : Promise.resolve(undefined),
      this.readText(ART_PLACE_PATH, ref),
    ]);
    return { art, archive, iconImages, artPlace };
  }

  /** 계획을 한 커밋으로 main 에 올린다. 그 사이 main 이 움직였으면(빨리 감기 실패) 새 main 으로 다시 짜서 tries 번까지 */
  async commit(build: (state: RepoState) => CommitPlan, needsIcons: boolean, tries = 3): Promise<{ sha: string; url: string }> {
    for (let i = 0; ; i++) {
      const head = await this.headSha();
      const base = await this.req<{ tree: { sha: string } }>('GET', `/git/commits/${head}`);
      const plan = build(await this.state(head, needsIcons));
      const blobs = new Map<Uint8Array, string>();
      const tree: { path: string; mode: string; type: string; sha: string | null }[] = [];
      for (const c of plan.changes) {
        let sha: string | null;
        if ('bytes' in c) {
          sha = blobs.get(c.bytes) ?? (await this.req<{ sha: string }>('POST', '/git/blobs', { content: toBase64(c.bytes), encoding: 'base64' })).sha;
          blobs.set(c.bytes, sha);
        } else if ('text' in c) {
          sha = (await this.req<{ sha: string }>('POST', '/git/blobs', { content: c.text, encoding: 'utf-8' })).sha;
        } else sha = c.sha;
        tree.push({ path: c.path, mode: '100644', type: 'blob', sha });
      }
      const t = await this.req<{ sha: string }>('POST', '/git/trees', { base_tree: base.tree.sha, tree });
      const commit = await this.req<{ sha: string; html_url: string }>('POST', '/git/commits', { message: plan.message, tree: t.sha, parents: [head] });
      try {
        await this.req('PATCH', `/git/refs/heads/${this.repo.branch}`, { sha: commit.sha, force: false });
        return { sha: commit.sha, url: commit.html_url };
      } catch (e) {
        if (i + 1 < tries && e instanceof GitHubError && (e.status === 422 || e.status === 409)) continue;
        throw e;
      }
    }
  }

  /** 그 커밋의 Actions 실행 상태 (배포 워크플로) */
  async runOf(sha: string): Promise<RunStatus> {
    const r = await this.req<{ workflow_runs: { status: string; conclusion: string | null; html_url: string; event: string }[] }>('GET', `/actions/runs?head_sha=${sha}&per_page=10`);
    const run = r.workflow_runs.find((x) => x.event === 'push') ?? r.workflow_runs[0];
    if (!run) return { status: 'none', conclusion: null, url: null };
    const status = run.status === 'completed' ? 'completed' : run.status === 'in_progress' ? 'in_progress' : 'queued';
    return { status, conclusion: run.conclusion, url: run.html_url };
  }
}

/** 실행 상태 → 화면 글 */
export function runLabel(r: RunStatus): { text: string; tone: 'wait' | 'run' | 'ok' | 'fail' } {
  if (r.status === 'none' || r.status === 'queued') return { text: '대기 — 검사·빌드 차례를 기다리는 중', tone: 'wait' };
  if (r.status === 'in_progress') return { text: '진행 — 타입 검사·테스트·빌드·배포 중 (보통 몇 분)', tone: 'run' };
  if (r.conclusion === 'success') return { text: '게임에 반영됨 (새로고침하면 보임)', tone: 'ok' };
  return { text: `실패 (${r.conclusion ?? '알 수 없음'}) — 아래 링크에서 이유를 볼 수 있다. 게임은 이전 그대로다`, tone: 'fail' };
}
