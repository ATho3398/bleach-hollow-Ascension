// 반영 지켜보기 (C.976 · C.978): 올린 뒤 '배포 중 → 완료/실패'. 완료 = 배포된 게임에 이번에 올린 표지·그림이 실제로 있을 때 (진짜로 나간 것만 완료라고 한다).
import { ROOT } from './root';
import { failReason, repoErrorText, type Repo } from './repo';

export interface LiveState { tone: 'wait' | 'ok' | 'fail'; text: string; url?: string | null }
/** 배포본에서 찾을 것: version.json 의 표지와 그림 파일 */
export interface Expect { marks: Partial<Record<'patch' | 'layout' | 'place', string>>; pics: { file: string; bytes: Uint8Array | null }[] }

/** 이번에 올린 것이 배포본에 다 있나 */
export async function isLive(want: Expect, base: string = ROOT, get: (url: string) => Promise<Response> = (u) => fetch(u, { cache: 'no-store' })): Promise<boolean> {
  try {
    const at = (p: string): string => new URL(`${p}?t=${Date.now()}`, base).href;
    const r = await get(at('version.json'));
    if (!r.ok) return false;
    const has = (await r.json()) as Record<string, unknown>;
    if (Object.entries(want.marks).some(([k, v]) => has[k] !== v)) return false;
    for (const p of want.pics) {
      const f = await get(at(`art/${p.file}`));
      if (!p.bytes) {
        if (f.ok) return false; // 지운 그림이 아직 있다
        continue;
      }
      if (!f.ok) return false;
      const b = new Uint8Array(await f.arrayBuffer());
      if (b.length !== p.bytes.length || b.some((x, i) => x !== p.bytes![i])) return false;
    }
    return true;
  } catch {
    return false;
  }
}

export interface WatchOpts { sha: string; repo: Repo; onState: (s: LiveState) => void; live: () => Promise<boolean>; everyMs?: number; runEvery?: number; max?: number }

/** 돌려준 함수를 부르면 그만 본다 */
export function watchDeploy(o: WatchOpts): () => void {
  let stop = false;
  const every = o.everyMs ?? 10_000;
  const max = o.max ?? 180; // 30분
  void (async () => {
    o.onState({ tone: 'wait', text: '배포 중 — 차례를 기다립니다.' });
    for (let i = 0; i < max && !stop; i++) {
      if (await o.live()) return void (!stop && o.onState({ tone: 'ok', text: '완료 — 게임에 들어갔습니다. 게임을 새로 열면 보입니다.' }));
      // 열쇠가 없으면 한 시간 60번까지라 드물게 묻는다
      if (i % (o.runEvery ?? (o.repo.canWrite ? 2 : 6)) === 0) {
        try {
          const r = await o.repo.run(o.sha);
          if (stop) return;
          if (r.state === 'fail') return o.onState({ tone: 'fail', text: `실패 — ${failReason(await o.repo.failedStep(r.id).catch(() => null))} 게임은 이전 그대로입니다.`, url: r.url });
          const text = { none: '배포 중 — 차례를 기다립니다.', wait: '배포 중 — 차례를 기다립니다.', run: '배포 중 — 검사하고 올리는 중입니다 (보통 몇 분).', ok: '배포 중 — 거의 끝났습니다.', cancelled: '배포 중 — 뒤에 올라온 것과 같이 나갑니다.' }[r.state];
          o.onState({ tone: 'wait', text, url: r.url });
        } catch (e) {
          if (!stop) o.onState({ tone: 'wait', text: `배포 중 — 진행 상황을 못 읽었습니다 (${repoErrorText(e)}). 끝나면 여기에 완료라고 나옵니다.` });
        }
      }
      await new Promise((r) => setTimeout(r, every));
    }
    if (!stop) o.onState({ tone: 'fail', text: '아직 게임에 안 들어갔습니다. GitHub 화면에서 진행 상황을 봐 주세요.' });
  })();
  return () => void (stop = true);
}
