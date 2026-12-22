// 진짜 시각과 이 기기 시계의 차이 (S8, C.936, GDD 16-4): 게임이 올라간 서버의 Date 머리글로 잰다 — 따로 부르는 외부 서비스는 없다.
// 두 기기 진행 중 '더 최근'을 고를 때만 쓴다. 못 재면 null(기기 시계 그대로)
export const CLOCK_TIMEOUT_MS = 3000;

export async function measureClockSkew(url = './version.json', fetcher: typeof fetch = fetch, now: () => number = Date.now): Promise<number | null> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), CLOCK_TIMEOUT_MS);
  try {
    const before = now();
    const res = await fetcher(`${url}?clock=${before}`, { method: 'HEAD', cache: 'no-store', signal: ctl.signal });
    const after = now();
    const date = Date.parse(res.headers.get('date') ?? '');
    if (!Number.isFinite(date)) return null;
    const age = Number(res.headers.get('age') ?? 0); // CDN 이 갖고 있던 답이면 그만큼 지난 시각이다
    return Math.round(date + (Number.isFinite(age) ? age * 1000 : 0) - (before + after) / 2);
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}
