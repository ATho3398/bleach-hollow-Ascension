// 점검용 가짜 클라우드 (C.323 · C.325 · C.616, dev 서버에서 `?cloudfake` 일 때만 — 배포 빌드에는 들어가지 않는다, app.ts import.meta.env.DEV 분기).
// 실제 Google·익명 로그인은 자동 점검(Playwright)에서 할 수 없어, 처음 로그인 창·로그인 줄·③ 확인 창·계정 바꾸기·'다른 기기에서 로그인했다' 창을 찍을 때 쓴다.
// 상태는 localStorage `bha-cloud-fake` = { user, accounts: { uid: { meta, slots } }, legacy: { uid: 옛 문서 }, active: { uid: 기기 }, googleUid, fail } —
// 미리 넣어 두면 '다른 기기에서 진행이 있는 계정'·'옛 문서만 있는 계정'·'다른 기기가 차지함'이 된다.
// 로그인: [Google] = googleUid(기본 'fake-uid') · 이메일 = 'fake-<이메일>' · 게스트 = 'fake-guest'. 연동: 대상 계정에 진행(accounts·legacy)이 있으면 in-use hasSave,
// 'empty@' 이메일이면 계정은 있지만 진행 없음, 아니면 같은 uid 로 연동.
import type { ActiveDevice, CloudAccountMeta, CloudBackend, CloudDoc, CloudSlotDoc, CloudUser } from './cloudSave';
import { CLOUD_STALE_CODE, sanitizeAccountMeta, sanitizeActive, sanitizeCloudDoc, sanitizeSlotDoc } from './cloudSave';

export const CLOUD_FAKE_KEY = 'bha-cloud-fake';

interface FakeAccount {
  meta: CloudAccountMeta;
  slots: CloudSlotDoc[];
}

interface FakeState {
  user: CloudUser | null;
  accounts: Record<string, FakeAccount>;
  legacy: Record<string, CloudDoc>;
  active: Record<string, ActiveDevice>;
  /** [Google 로그인]이 들어가는 계정 uid */
  googleUid: string;
  /** 클라우드 읽기·쓰기 실패 각본: 'permission-denied'·'unavailable' 등 Firestore 코드 */
  fail: string | null;
  /** 계정 읽기가 이만큼(ms) 늦게 온다 — 로그인 로딩 점검용 (C.984) */
  slow: number;
}

export const FAKE_GOOGLE_USER: CloudUser = { uid: 'fake-uid', name: '테스트 사용자', email: 'tester@example.com', anonymous: false, provider: 'google' };
export const FAKE_GUEST_USER: CloudUser = { uid: 'fake-guest', name: null, email: null, anonymous: true, provider: 'guest' };

const isRec = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function readState(): FakeState {
  const empty: FakeState = { user: null, accounts: {}, legacy: {}, active: {}, googleUid: FAKE_GOOGLE_USER.uid, fail: null, slow: 0 };
  try {
    const raw = JSON.parse(localStorage.getItem(CLOUD_FAKE_KEY) ?? 'null') as Record<string, unknown> | null;
    if (!raw) return empty;
    const u = raw.user as Partial<CloudUser> | null | undefined;
    const accounts: Record<string, FakeAccount> = {};
    if (isRec(raw.accounts)) for (const [uid, a] of Object.entries(raw.accounts)) {
      const meta = isRec(a) ? sanitizeAccountMeta(a.meta) : null;
      if (meta && isRec(a) && Array.isArray(a.slots)) accounts[uid] = { meta, slots: a.slots.map(sanitizeSlotDoc).filter((d): d is CloudSlotDoc => d !== null) };
    }
    const legacy: Record<string, CloudDoc> = {};
    if (isRec(raw.legacy)) for (const [uid, d] of Object.entries(raw.legacy)) {
      const doc = sanitizeCloudDoc(d);
      if (doc) legacy[uid] = doc;
    }
    const active: Record<string, ActiveDevice> = {};
    if (isRec(raw.active)) for (const [uid, d] of Object.entries(raw.active)) {
      const a = sanitizeActive(d);
      if (a) active[uid] = a;
    }
    return {
      user: u && typeof u.uid === 'string' ? { uid: u.uid, name: u.name ?? null, email: u.email ?? null, anonymous: u.anonymous === true, ...(u.provider ? { provider: u.provider } : {}) } : null,
      accounts, legacy, active,
      googleUid: typeof raw.googleUid === 'string' && raw.googleUid ? raw.googleUid : FAKE_GOOGLE_USER.uid,
      fail: typeof raw.fail === 'string' && raw.fail ? raw.fail : null,
      slow: typeof raw.slow === 'number' ? raw.slow : 0,
    };
  } catch {
    return empty;
  }
}
function writeState(s: FakeState): void {
  localStorage.setItem(CLOUD_FAKE_KEY, JSON.stringify(s));
}

export async function loadFakeBackend(): Promise<CloudBackend> {
  // `?cloudfake=sdkfail`: Firebase 조각을 못 받은 경우
  if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('cloudfake') === 'sdkfail') {
    await new Promise((r) => setTimeout(r, 120));
    throw new TypeError('Failed to fetch dynamically imported module');
  }
  const authSubs = new Set<(u: CloudUser | null) => void>();
  const activeSubs = new Map<(d: ActiveDevice | null) => void, string>();
  window.addEventListener('storage', (e) => {
    if (e.key !== CLOUD_FAKE_KEY) return;
    const s = readState();
    for (const [cb, uid] of activeSubs) cb(s.active[uid] ?? null);
  });
  const delay = () => new Promise((r) => setTimeout(r, 120));
  const setUser = (u: CloudUser | null) => {
    const s = readState();
    s.user = u;
    writeState(s);
    for (const cb of authSubs) cb(u);
  };
  const fail = (code: string) => Object.assign(new Error('fake'), { code });
  const failIfSet = () => {
    const f = readState().fail;
    if (f) throw Object.assign(new Error(`fake ${f}`), { code: f, name: 'FirebaseError' });
  };
  const hasData = (s: FakeState, uid: string) => (s.accounts[uid]?.meta.slots.length ?? 0) > 0 || !!s.legacy[uid];
  const googleUser = (s: FakeState): CloudUser => (s.googleUid === FAKE_GOOGLE_USER.uid ? FAKE_GOOGLE_USER : { uid: s.googleUid, name: '다른 사용자', email: 'other@example.com', anonymous: false, provider: 'google' });
  return {
    watchAuth: (cb) => {
      authSubs.add(cb);
      cb(readState().user);
      return () => authSubs.delete(cb);
    },
    async signIn() {
      await delay();
      setUser(googleUser(readState()));
    },
    async signInGuest() {
      await delay();
      if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('cloudfake') === 'noguest') throw fail('auth/admin-restricted-operation');
      setUser(FAKE_GUEST_USER);
    },
    async signInEmail(email, password) {
      await delay();
      if (password.startsWith('wrong')) throw fail('auth/invalid-credential');
      setUser({ uid: `fake-${email}`, name: null, email, anonymous: false, provider: 'email' });
    },
    async signUpEmail(email, password) {
      await delay();
      if (email.startsWith('taken@')) throw fail('auth/email-already-in-use');
      setUser({ uid: `fake-${email}`, name: null, email, anonymous: false, provider: 'email' });
      void password;
    },
    async resetPassword() {
      await delay();
    },
    async link(kind, email = '', password = '') {
      await delay();
      const s = readState();
      if (!s.user?.anonymous) throw fail('auth/provider-already-linked');
      const target: CloudUser = kind === 'google' ? googleUser(s) : { uid: `fake-${email}`, name: null, email, anonymous: false, provider: 'email' };
      if (kind === 'email' && password.startsWith('wrong')) throw fail('auth/invalid-credential');
      const taken = hasData(s, target.uid);
      const exists = taken || email.startsWith('empty@') || (kind === 'google' && s.googleUid !== FAKE_GOOGLE_USER.uid);
      if (exists) return { kind: 'in-use', hasSave: taken, switchTo: async () => setUser(target) };
      const linked: CloudUser = { ...target, uid: s.user.uid };
      setUser(linked);
      return { kind: 'linked', user: linked };
    },
    async signOut() {
      setUser(null);
    },
    async readAccount(uid) {
      await delay();
      await new Promise((r) => setTimeout(r, readState().slow));
      failIfSet();
      const s = readState();
      const a = s.accounts[uid];
      if (a) return { kind: 'account', account: { meta: a.meta, slots: a.slots.filter((d) => a.meta.slots.some((m) => m.slot === d.slot)) } };
      const l = s.legacy[uid];
      return l ? { kind: 'legacy', doc: l } : null;
    },
    async writeAccount(uid, meta, put, del, expect) {
      await delay();
      failIfSet();
      const s = readState();
      if (expect !== undefined && (s.accounts[uid]?.meta.savedAt ?? s.legacy[uid]?.savedAt ?? null) !== expect) throw fail(CLOUD_STALE_CODE);
      const prev = s.accounts[uid]?.slots ?? [];
      const slots = prev.filter((d) => !del.includes(d.slot) && !put.some((p) => p.slot === d.slot)).concat(put);
      s.accounts[uid] = { meta, slots };
      delete s.legacy[uid];
      writeState(s);
    },
    async readActive(uid) {
      await delay();
      return readState().active[uid] ?? null;
    },
    async writeActive(uid, d) {
      await delay();
      const s = readState();
      s.active[uid] = d;
      writeState(s);
    },
    watchActive: (uid, cb) => {
      activeSubs.set(cb, uid);
      return () => activeSubs.delete(cb);
    },
    // 규칙 판: 실패 각본이 permission-denied 면 옛 규칙처럼 (C.630)
    async probeRules() {
      await delay();
      return readState().fail === 'permission-denied' ? 'outdated' : 'current';
    },
  };
}
