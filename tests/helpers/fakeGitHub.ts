// 가짜 GitHub (메모리 저장소, C.978): 패치 툴 시험용 — 실제로는 아무 데도 안 보낸다. 파일 = 경로 → 바이트, 커밋마다 모양을 남긴다.
import { createHash } from 'node:crypto';
import type { Fetch } from '../../src/tools/shared/repo';

export interface Call { method: string; url: string; path: string; auth?: string; body?: string }
const shaOf = (b: Buffer): string => createHash('sha1').update(b).digest('hex');

export function fakeGitHub(init: Record<string, string | Uint8Array>, opt: { status?: number; bad?: unknown; onPush?: () => Record<string, string> | void; runs?: { status: string; conclusion: string | null }[] } = {}) {
  const calls: Call[] = [];
  const blobs = new Map<string, Buffer>();
  const put = (v: string | Uint8Array): string => { const b = Buffer.from(v as string); blobs.set(shaOf(b), b); return shaOf(b); };
  let files: Record<string, string> = Object.fromEntries(Object.entries(init).map(([p, v]) => [p, put(v)]));
  const at: Record<string, Record<string, string>> = { c0: files };
  const messages: Record<string, string> = {};
  const trees: Record<string, { files: Record<string, string>; entries: { path: string; sha: string | null }[] }> = {};
  const commits: Record<string, { files: Record<string, string>; entries: { path: string; sha: string | null }[] }> = {};
  let head = 'c0';
  let n = 0;
  let push = opt.onPush;
  let polls = 0;
  const f: Fetch = async (url, i = {}) => {
    const m = i.method ?? 'GET';
    const u = new URL(url);
    const path = decodeURIComponent(u.pathname.replace('/repos/atho3398/bleach-hollow-Ascension', ''));
    calls.push({ method: m, url, path, auth: i.headers?.Authorization, body: i.body });
    const res = (status: number, body: unknown) => ({ ok: status < 300, status, json: async () => body });
    if (opt.status) return res(opt.status, opt.bad ?? {});
    const body = i.body ? (JSON.parse(i.body) as Record<string, unknown>) : ({} as Record<string, unknown>);
    const ref = u.searchParams.get('ref') ?? 'main';
    const tree = ref === 'main' ? files : at[ref] ?? {};
    if (m === 'GET' && path === '/git/ref/heads/main') return res(200, { object: { sha: head } });
    if (m === 'GET' && path.startsWith('/git/commits/')) return res(200, { tree: { sha: `t-${path.split('/').pop()}` } });
    if (m === 'GET' && path.startsWith('/git/blobs/')) return res(200, { content: blobs.get(path.split('/').pop()!)!.toString('base64') });
    if (m === 'GET' && path.startsWith('/contents/')) {
      const p = path.slice('/contents/'.length);
      if (tree[p]) return res(200, { content: blobs.get(tree[p]!)!.toString('base64'), sha: tree[p] });
      const inside = Object.entries(tree).filter(([k]) => k.startsWith(`${p}/`) && !k.slice(p.length + 1).includes('/'));
      return inside.length ? res(200, inside.map(([k, sha]) => ({ name: k.slice(p.length + 1), sha, type: 'file' }))) : res(404, {});
    }
    if (m === 'POST' && path === '/git/blobs') return res(201, { sha: put(Buffer.from(body.content as string, 'base64')) });
    if (m === 'POST' && path === '/git/trees') {
      const next = { ...at[(body.base_tree as string).slice(2)] };
      const entries = body.tree as { path: string; sha: string | null }[];
      for (const e of entries) { if (e.sha === null) delete next[e.path]; else next[e.path] = e.sha; }
      trees[`tr${++n}`] = { files: next, entries };
      return res(201, { sha: `tr${n}` });
    }
    if (m === 'POST' && path === '/git/commits') {
      const sha = `c${++n}`;
      commits[sha] = trees[body.tree as string]!;
      at[sha] = commits[sha]!.files;
      messages[sha] = body.message as string;
      return res(201, { sha, html_url: `https://github.com/x/commit/${sha}` });
    }
    if (m === 'PATCH' && path === '/git/refs/heads/main') {
      if (body.force) throw new Error('덮어쓰기 금지');
      if (push) { // 그 사이 다른 곳에서 먼저 올렸다
        const more = push() ?? {};
        push = undefined;
        files = { ...files, ...Object.fromEntries(Object.entries(more).map(([p, v]) => [p, put(v)])) };
        head = `c${++n}`;
        at[head] = files;
        return res(422, {});
      }
      head = body.sha as string;
      files = at[head]!;
      return res(200, {});
    }
    if (m === 'GET' && path === '/commits') {
      const p = u.searchParams.get('path')!;
      return res(200, Object.entries(commits).filter(([, c]) => c.entries.some((e) => e.path === p || e.path.startsWith(`${p}/`))).reverse().map(([sha]) => ({ sha, html_url: `https://github.com/x/commit/${sha}`, commit: { message: messages[sha], committer: { date: '2026-12-24T09:00:00Z' } } })));
    }
    if (m === 'GET' && path === '/actions/runs') {
      const r = opt.runs?.[Math.min(polls++, (opt.runs?.length ?? 1) - 1)];
      return res(200, { workflow_runs: r ? [{ id: 1, ...r, html_url: 'u', event: 'push' }] : [] });
    }
    return res(404, {});
  };
  /** 사람이 GitHub 화면에서 파일을 고쳐 커밋한 것처럼 */
  const edit = (p: string, text: string): void => {
    files = { ...files, [p]: put(text) };
    head = `c${++n}`;
    at[head] = files;
    messages[head] = `Update ${p}`;
    commits[head] = { files, entries: [{ path: p, sha: files[p]! }] };
  };
  return { f, calls, edit, commits, messages, head: () => head, text: (p: string) => (files[p] ? blobs.get(files[p]!)!.toString('utf8') : null), sha: (p: string) => files[p], files: () => Object.keys(files) };
}
