// 클라우드 시험 도구 (C.616, GDD 16-4 v6.336): 서버 하나를 여러 기기(가짜 백엔드)가 같이 쓴다 — 두 기기 흉내.
// 서버 = 계정(uid)마다 { meta, slots } · 옛 문서 · 활성 기기. 기기마다 로그인 상태(auth)와 끊김 스위치를 따로 가진다.
import type { AccountLoadPhase, ActiveDevice, CloudAccountMeta, CloudBackend, CloudDoc, CloudHost, CloudRead, CloudSlotDoc, CloudUser, DiscardAsk } from '../../src/cloudSave';
import { CLOUD_STALE_CODE, CloudSync } from '../../src/cloudSave';
import type { CloudPart } from '../../src/cloudParts';
import type { SaveData } from '../../src/game';

export function memStore(init: Record<string, string> = {}) {
  const m = new Map(Object.entries(init));
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    key: (i: number) => [...m.keys()][i] ?? null,
    get length() { return m.size; },
    m,
  };
}
export type Store = ReturnType<typeof memStore>;

/** 저장 공간 흉내: limit(글자 수)을 넘기는 쓰기는 QuotaExceededError. 기본은 제한 없음 */
export function quotaStore(): Store & { limit: number; used(): number } {
  const st = memStore() as Store & { limit: number; used(): number };
  st.limit = Infinity;
  st.used = () => [...st.m].reduce((n, [k, v]) => n + k.length + v.length, 0);
  st.setItem = (k, v) => {
    const cur = st.m.get(k);
    const next = st.used() - (cur === undefined ? 0 : k.length + cur.length) + k.length + v.length;
    if (next > st.limit && next > st.used()) throw Object.assign(new Error('quota'), { name: 'QuotaExceededError' });
    st.m.set(k, v);
  };
  return st;
}

export interface ServerAccount {
  meta: CloudAccountMeta;
  slots: Map<number, CloudSlotDoc>;
}

/** 가짜 서버 (Firestore + Authentication 의 계정 목록) */
export class FakeServer {
  readonly accounts = new Map<string, ServerAccount>();
  readonly legacy = new Map<string, CloudDoc>();
  readonly active = new Map<string, ActiveDevice>();
  readonly writes: { uid: string; meta: CloudAccountMeta; put: number[]; del: number[] }[] = [];
  /** 서버 판이 달라 거절한 쓰기 수 (writeAccount expect 불일치) */
  stale = 0;

  /** 목록 문서의 savedAt (없으면 null) — 실제 백엔드 트랜잭션이 보는 값 */
  stamp(uid: string): number | null {
    return this.accounts.get(uid)?.meta.savedAt ?? this.legacy.get(uid)?.savedAt ?? null;
  }
  /** 이 코드로 읽기·쓰기 실패 (Firestore 오류 흉내) */
  fail: string | null = null;
  /** 계정이 있는 uid(로그인 방법 기준) — 연동 대상 판정용 */
  readonly known = new Set<string>();
  readonly activeSubs = new Map<string, Set<(d: ActiveDevice | null) => void>>();

  read(uid: string): CloudRead {
    const a = this.accounts.get(uid);
    if (a) return { kind: 'account', account: { meta: structuredClone(a.meta), slots: a.meta.slots.map((m) => a.slots.get(m.slot)).filter((d): d is CloudSlotDoc => !!d).map((d) => ({ ...d })) } };
    const l = this.legacy.get(uid);
    return l ? { kind: 'legacy', doc: { ...l } } : null;
  }

  write(uid: string, meta: CloudAccountMeta, put: readonly CloudSlotDoc[], del: readonly number[]): void {
    const a = this.accounts.get(uid) ?? { meta, slots: new Map<number, CloudSlotDoc>() };
    a.meta = structuredClone(meta);
    for (const d of put) a.slots.set(d.slot, { ...d });
    for (const n of del) a.slots.delete(n);
    this.accounts.set(uid, a);
    this.legacy.delete(uid);
    this.writes.push({ uid, meta: structuredClone(meta), put: put.map((d) => d.slot), del: [...del] });
  }

  /** 조각 문서 (C.936): 'uid/id' → 조각. partsRule false = 새 규칙을 아직 게시하지 않은 서버 */
  readonly parts = new Map<string, CloudPart>();
  partsRule = true;
  /** 이만큼 올린 뒤 조각 쓰기가 끊긴다 */
  partsLeft = Infinity;

  hasData(uid: string): boolean {
    return (this.accounts.get(uid)?.meta.slots.length ?? 0) > 0 || this.legacy.has(uid);
  }

  /** 서버 계정의 슬롯 번호 목록 */
  slotsOf(uid: string): number[] {
    return this.accounts.get(uid)?.meta.slots.map((s) => s.slot) ?? [];
  }

  setActive(uid: string, d: ActiveDevice): void {
    this.active.set(uid, d);
    for (const cb of this.activeSubs.get(uid) ?? []) cb(d);
  }
}

export const GOOGLE_A: CloudUser = { uid: 'acct-a', name: '가', email: 'a@example.com', anonymous: false };
export const GOOGLE_B: CloudUser = { uid: 'acct-b', name: '나', email: 'b@example.com', anonymous: false };
export const GUEST: CloudUser = { uid: 'guest-1', name: null, email: null, anonymous: true };

/** 기기 하나의 백엔드: 로그인 상태는 기기마다. google = [Google 로그인]이 고를 계정(팝업에서 고른 계정) */
export function deviceBackend(server: FakeServer, o: { google?: CloudUser; offline?: boolean } = {}) {
  let user: CloudUser | null = null;
  /** deaf = 잠든 탭: 활성 기기 감시 알림이 오지 않는다 */
  const st = { offline: o.offline ?? false, google: o.google ?? GOOGLE_A, reads: 0, signIns: 0, deaf: false };
  const authSubs = new Set<(u: CloudUser | null) => void>();
  const setUser = (u: CloudUser | null) => {
    user = u;
    if (u) server.known.add(u.uid);
    for (const cb of authSubs) cb(u);
  };
  const net = () => {
    if (st.offline) throw Object.assign(new Error('offline'), { code: 'unavailable' });
    if (server.fail) throw Object.assign(new Error(`fake ${server.fail}`), { code: server.fail, name: 'FirebaseError' });
  };
  const backend: CloudBackend = {
    watchAuth: (cb) => {
      authSubs.add(cb);
      cb(user);
      return () => authSubs.delete(cb);
    },
    signIn: async () => {
      if (st.offline) throw Object.assign(new Error('x'), { code: 'auth/network-request-failed' });
      st.signIns++;
      setUser(st.google);
    },
    signInGuest: async () => setUser({ ...GUEST }),
    signInEmail: async (email, password) => {
      if (password.startsWith('wrong')) throw Object.assign(new Error('x'), { code: 'auth/invalid-credential' });
      setUser({ uid: `e-${email}`, name: null, email, anonymous: false });
    },
    signUpEmail: async (email) => {
      if (email.startsWith('taken@')) throw Object.assign(new Error('x'), { code: 'auth/email-already-in-use' });
      setUser({ uid: `e-${email}`, name: null, email, anonymous: false });
    },
    resetPassword: async () => {},
    link: async (kind, email = '') => {
      if (!user?.anonymous) throw Object.assign(new Error('x'), { code: 'auth/provider-already-linked' });
      const target: CloudUser = kind === 'google' ? st.google : { uid: `e-${email}`, name: null, email, anonymous: false };
      if (server.known.has(target.uid)) return { kind: 'in-use', hasSave: server.hasData(target.uid), switchTo: async () => setUser(target) };
      const linked: CloudUser = { ...target, uid: user.uid };
      setUser(linked);
      return { kind: 'linked', user: linked };
    },
    signOut: async () => setUser(null),
    readAccount: async (uid) => {
      net();
      st.reads++;
      return server.read(uid);
    },
    writeAccount: async (uid, meta, put, del, expect) => {
      net();
      if (expect !== undefined && server.stamp(uid) !== expect) {
        server.stale++;
        throw Object.assign(new Error('server copy changed'), { code: CLOUD_STALE_CODE });
      }
      server.write(uid, meta, put, del);
    },
    putPart: async (uid, id, part) => {
      net();
      if (!server.partsRule) throw Object.assign(new Error('x'), { code: 'permission-denied' });
      if (server.partsLeft-- <= 0) throw Object.assign(new Error('x'), { code: 'unavailable' });
      server.parts.set(`${uid}/${id}`, { ...part });
    },
    readPart: async (uid, id) => {
      net();
      return server.parts.get(`${uid}/${id}`) ?? null;
    },
    deletePart: async (uid, id) => {
      net();
      server.parts.delete(`${uid}/${id}`);
    },
    readActive: async (uid) => {
      net();
      return server.active.get(uid) ?? null;
    },
    writeActive: async (uid, d) => {
      net();
      server.setActive(uid, d);
    },
    watchActive: (uid, cb) => {
      const set = server.activeSubs.get(uid) ?? new Set();
      const heard = (d: ActiveDevice | null) => { if (!st.deaf) cb(d); };
      set.add(heard);
      server.activeSubs.set(uid, set);
      return () => set.delete(heard);
    },
  };
  return {
    backend, st, setUser,
    /** 새로고침·앱 종료: 옛 화면은 더 이상 아무 알림도 받지 못한다 (로그인은 남는다) */
    reload: () => {
      authSubs.clear();
      for (const set of server.activeSubs.values()) set.clear();
    },
    get user() { return user; },
    set offline(v: boolean) { st.offline = v; },
    set deaf(v: boolean) { st.deaf = v; },
    get offline() { return st.offline; },
  };
}
export type DeviceBackend = ReturnType<typeof deviceBackend>;

/** 기기 하나 (저장소 + CloudSync). discard = ③ 확인 창의 답(기본 계속). current = 열어 둔 슬롯 */
export function device(store: Store, fb: DeviceBackend, o: { discard?: boolean; name?: string; online?: () => boolean; now?: () => number; skew?: number; loads?: AccountLoadPhase[] } = {}) {
  const toasts: string[] = [];
  const metas: (string | undefined)[] = [];
  const asks: DiscardAsk[] = [];
  let replaced = 0;
  const blocked: ActiveDevice[] = [];
  const cur: { slot: number; save: SaveData | null } = { slot: 0, save: null };
  /** discard = ③ 답. 끝나지 않는 Promise 를 주면 '창을 띄운 채' 를 흉내 낸다 */
  const answer: { discard: boolean | Promise<boolean> } = { discard: o.discard ?? true };
  const host: CloudHost = {
    ...(o.skew !== undefined ? { clockSkew: async () => o.skew! } : {}),
    storage: store,
    loadBackend: async () => fb.backend,
    build: 'test-build',
    current: () => cur,
    confirmDiscard: async (a) => {
      asks.push(a);
      return answer.discard;
    },
    onReplaced: () => {
      replaced++;
      cur.slot = 0;
      cur.save = null;
    },
    notify: (t, m) => { toasts.push(t); metas.push(m); },
    deviceName: o.name ?? 'test-device',
    onBlocked: (by) => blocked.push(by),
    onUnblocked: () => {},
    // loads = 화면이 하는 일 흉내 (C.984): 로딩이 뜨면 열어 둔 슬롯을 닫고 단계를 적는다
    ...(o.loads ? { onAccountLoad: (p: AccountLoadPhase) => { o.loads!.push(p); if (p === 'loading') { cur.slot = 0; cur.save = null; } } } : {}),
    online: o.online ?? (() => !fb.offline),
    now: o.now ?? (() => Date.now()),
  };
  const sync = new CloudSync(host);
  return { sync, toasts, metas, asks, blocked, cur, answer, get replaced() { return replaced; } };
}

export const flushAsync = async (n = 30): Promise<void> => {
  for (let i = 0; i < n; i++) await Promise.resolve();
};
