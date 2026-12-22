// Firebase 층 (GDD 16-4, C.323 · C.325 · C.616): Authentication(Google 팝업·이메일·익명) + Cloud Firestore(users/{uid} 계정 목록 · users/{uid}/slots/{n} 슬롯 원문 · devices/{uid} 활성 기기).
// C.616 (GDD 16-4 v6.336 계정 = 세이브 전체의 주인): 옛 'users/{uid} 하나 = 슬롯 하나' 문서는 읽기만 한다(legacy — CloudSync 가 슬롯 1로 옮겨 새 꼴로 다시 올린다).
// 이 파일과 firebase 패키지는 app.ts 가 동적 import 로만 부른다 — 로그인 창이 보이거나(미리 받기) 버튼을 누르거나 이미 로그인된 기기에서만 받는다
// (첫 로딩·오프라인·서비스 워커 미리 캐시 목록에 영향 없음, vite.config.ts 'firebase' 덩어리). 세이브 논리는 cloudSave.ts(CloudSync) — 여기는 SDK 호출을 CloudBackend 모양으로 감싸기만 한다.
//
// 모바일 로그인 실패 원인 (GDD 199장 1, C.325):
//  ① signInWithRedirect — authDomain(bleach-74864.firebaseapp.com)이 게임 주소(atho3398.github.io)와 달라, 서드파티 저장소를 분리하는 브라우저(크롬 115+·사파리·파이어폭스)에서는
//     Google 에서 돌아와도 getRedirectResult 가 빈손이다(Firebase 공식 '리다이렉트 모범 사례' 문서의 바로 그 경우). 홈 화면 앱은 늘 리다이렉트였고, 탭도 팝업이 막히면 리다이렉트로 넘어갔다 → 안 됨.
//  ② 팝업은 사용자 누름(transient activation, 크롬 약 5초) 안에 열려야 하는데, 옛 흐름은 누른 뒤에야 SDK(940kB)를 받고 인증 iframe 을 띄운 다음 window.open 을 했다 → 폰 망에서는 늦어
//     auth/popup-blocked → ① 로 넘어가 실패. 수리 = 팝업만 쓰고(리다이렉트 폐기), SDK 는 로그인 창이 보일 때 미리 받는다(CloudSync.warm — 모바일에서는 getAuth 가 인증 iframe 도 미리 띄운다).
//     그래도 막히면 '팝업이 막혔다. 한 번 더 누른다' — 두 번째 누름은 SDK 가 있어 바로 열린다.
import type { ActiveDevice, CloudAccountMeta, CloudBackend, CloudRead, CloudSlotDoc, CloudUser, LinkResult } from './cloudSave';
import { classifyUserDoc, CLOUD_STALE_CODE, providerOf, sanitizeActive, sanitizeSlotDoc } from './cloudSave';
import type { CloudPart } from './cloudParts';
import { CLOUD_COLLECTION, DEVICE_COLLECTION, FIREBASE_CONFIG, PART_SUBCOLLECTION, SLOT_SUBCOLLECTION } from './config/firebase';

/** 연동하려는 계정이 이미 있을 때(credential-already-in-use·email-already-in-use) — 임시 앱으로 그 계정에 로그인해 세이브 유무만 본다 */
export const PROBE_APP_NAME = 'bha-link-probe';

/** 점검용 에뮬레이터 연결 (실제 SDK + 실제 규칙 시험 — scripts/cloud-emulator-check.ts). 앱은 쓰지 않는다 */
export interface EmulatorTarget {
  auth: string;
  firestore: { host: string; port: number };
  /** 앱 이름 (한 프로세스에서 기기 여럿을 흉내 낼 때 기기마다 다른 이름) */
  appName?: string;
}

/** 서버 응답 최대 대기 (C.904): Firestore 쓰기(setDoc)는 연결이 안 닿으면 실패하지 않고 끝없이 기다린다 — 그러면 로그인 뒤 맞추기가 시작도 못 하고 '확인 중'에 멈춘다. 넘으면 deadline-exceeded 로 실패시켜 화면에 알리고 재시도한다 */
export const CLOUD_OP_TIMEOUT_MS = 20_000;
function limit<T>(p: Promise<T>, ms: number = CLOUD_OP_TIMEOUT_MS): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(Object.assign(new Error('cloud operation timed out'), { code: 'deadline-exceeded', name: 'FirebaseError' })), ms);
    p.then((v) => { clearTimeout(t); resolve(v); }, (e: unknown) => { clearTimeout(t); reject(e); });
  });
}

export async function loadFirebaseBackend(config: Record<string, string> = FIREBASE_CONFIG, emulator?: EmulatorTarget): Promise<CloudBackend> {
  const [appMod, authMod, fsMod] = await Promise.all([import('firebase/app'), import('firebase/auth'), import('firebase/firestore')]);
  const appName = emulator?.appName ?? '[DEFAULT]';
  const app = appMod.getApps().find((a) => a.name === appName) ?? (emulator?.appName ? appMod.initializeApp(config, emulator.appName) : appMod.initializeApp(config));
  const auth = authMod.getAuth(app);
  if (emulator) authMod.connectAuthEmulator(auth, emulator.auth, { disableWarnings: true });
  // 한 번 로그인하면 그 기기에서 계속 (GDD 196장 2) — 웹 기본값도 local 이지만 분명히 둔다
  try {
    await authMod.setPersistence(auth, authMod.browserLocalPersistence);
  } catch {
    /* 저장소가 막힌 브라우저면 세션 동안만 */
  }
  const db = fsMod.getFirestore(app);
  if (emulator) fsMod.connectFirestoreEmulator(db, emulator.firestore.host, emulator.firestore.port);
  const provider = new authMod.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' }); // 연동·다른 계정 로그인 때 계정을 고를 수 있게
  const ref = (uid: string) => fsMod.doc(db, CLOUD_COLLECTION, uid);
  const slotRef = (uid: string, slot: number) => fsMod.doc(db, CLOUD_COLLECTION, uid, SLOT_SUBCOLLECTION, String(slot));
  const partRef = (uid: string, id: string) => fsMod.doc(db, CLOUD_COLLECTION, uid, PART_SUBCOLLECTION, id);
  const devRef = (uid: string) => fsMod.doc(db, DEVICE_COLLECTION, uid);
  type U = { uid: string; displayName: string | null; email: string | null; isAnonymous: boolean; providerData: readonly { providerId: string; email?: string | null }[] };
  const toUser = (u: U | null): CloudUser | null => {
    if (!u) return null;
    const provider = providerOf(u.providerData.map((p) => p.providerId), u.isAnonymous);
    const email = u.email ?? u.providerData.find((p) => p.email)?.email ?? null;
    return { uid: u.uid, name: u.displayName, email, anonymous: u.isAnonymous, ...(provider ? { provider } : {}) };
  };
  // 옛 빌드(C.323)가 리다이렉트로 떠났다 돌아온 경우만 결과를 받아 둔다 (지금은 팝업만 — 실패·결과 없음은 무시, 최종 상태는 onAuthStateChanged)
  try {
    await authMod.getRedirectResult(auth);
  } catch {
    /* 돌아온 것이 아니거나 취소 */
  }

  /** 그 계정에 진행이 있는가: 임시 앱(메모리 persistence)에 그 자격으로 로그인해 users/{uid} 를 읽고 바로 로그아웃·정리 (슬롯 목록이 있거나 옛 문서면 있음) */
  async function probeHasSave(cred: import('firebase/auth').AuthCredential): Promise<boolean> {
    const old = appMod.getApps().find((a) => a.name === PROBE_APP_NAME);
    if (old) await appMod.deleteApp(old).catch(() => {});
    const app2 = appMod.initializeApp(config, PROBE_APP_NAME);
    try {
      const auth2 = authMod.initializeAuth(app2, { persistence: authMod.inMemoryPersistence });
      const uc = await authMod.signInWithCredential(auth2, cred);
      const snap = await fsMod.getDoc(fsMod.doc(fsMod.getFirestore(app2), CLOUD_COLLECTION, uc.user.uid));
      const c = snap.exists() ? classifyUserDoc(snap.data()) : null;
      const has = c !== null && (c.kind === 'legacy' || c.meta.slots.length > 0);
      await authMod.signOut(auth2).catch(() => {});
      return has;
    } finally {
      await appMod.deleteApp(app2).catch(() => {});
    }
  }
  const inUse = async (cred: import('firebase/auth').AuthCredential): Promise<LinkResult> => ({
    kind: 'in-use',
    hasSave: await probeHasSave(cred),
    switchTo: async () => void (await authMod.signInWithCredential(auth, cred)),
  });

  return {
    watchAuth: (cb) => authMod.onAuthStateChanged(auth, (u) => cb(toUser(u))),
    // Google — 팝업만 (GDD 199장 1). 막히면(auth/popup-blocked) 그대로 던진다: 문구 '한 번 더 누른다' (리다이렉트로 넘기지 않는다 — 위 ①)
    signIn: async () => void (await authMod.signInWithPopup(auth, provider)),
    // 게스트 = 익명 (GDD 199장 3). 콘솔 > Authentication > 로그인 방법에서 '익명'을 켜야 한다(꺼져 있으면 auth/admin-restricted-operation)
    signInGuest: async () => void (await authMod.signInAnonymously(auth)),
    // 이메일/비밀번호 (GDD 196장 결정 7)
    signInEmail: async (email, password) => void (await authMod.signInWithEmailAndPassword(auth, email, password)),
    signUpEmail: async (email, password) => void (await authMod.createUserWithEmailAndPassword(auth, email, password)),
    resetPassword: (email) => authMod.sendPasswordResetEmail(auth, email),
    // 계정 연동 (GDD 199장 3): 같은 uid 에 붙인다(게스트 세이브 그대로). 그 계정이 이미 있으면 세이브 유무를 본 뒤 CloudSync 가 정한다
    async link(kind, email = '', password = '') {
      const user = auth.currentUser;
      if (!user) throw Object.assign(new Error('no user'), { code: 'auth/user-token-expired' });
      if (kind === 'google') {
        try {
          const uc = await authMod.linkWithPopup(user, provider);
          return { kind: 'linked', user: toUser(uc.user)! };
        } catch (e) {
          const code = (e as { code?: unknown } | null)?.code;
          const cred = code === 'auth/credential-already-in-use' ? authMod.GoogleAuthProvider.credentialFromError(e as import('firebase/app').FirebaseError) : null;
          if (!cred) throw e;
          return inUse(cred);
        }
      }
      const cred = authMod.EmailAuthProvider.credential(email, password);
      try {
        const uc = await authMod.linkWithCredential(user, cred);
        return { kind: 'linked', user: toUser(uc.user)! };
      } catch (e) {
        const code = (e as { code?: unknown } | null)?.code;
        if (code !== 'auth/email-already-in-use' && code !== 'auth/credential-already-in-use') throw e;
        return inUse(cred); // 비밀번호가 틀리면 probe 의 로그인이 auth/invalid-credential 을 던진다 → 그 문구
      }
    },
    signOut: () => authMod.signOut(auth),
    // 계정 세이브 (GDD 16-4 v6.336): 목록 문서 → 목록에 있는 슬롯 원문만 읽는다
    readAccount: (uid): Promise<CloudRead> => limit((async (): Promise<CloudRead> => {
      const snap = await fsMod.getDoc(ref(uid));
      if (!snap.exists()) return null;
      const c = classifyUserDoc(snap.data());
      if (!c) return null;
      if (c.kind === 'legacy') return c;
      const slots = (await Promise.all(c.meta.slots.map(async (m) => {
        const s = await fsMod.getDoc(slotRef(uid, m.slot));
        return s.exists() ? sanitizeSlotDoc(s.data()) : null;
      }))).filter((d): d is CloudSlotDoc => d !== null);
      return { kind: 'account', account: { meta: c.meta, slots } };
    })()),
    // 한 묶음(batch): 목록 문서 통째(옛 슬롯 하나 문서의 칸은 이때 사라진다) + 바뀐 슬롯 원문 + 없어진 슬롯
    // expect 를 주면 트랜잭션: 목록 문서의 savedAt 이 이 기기가 아는 판과 같을 때만 쓴다(다르면 CLOUD_STALE_CODE — 다른 기기 진행을 모르고 덮지 않는다, C.904)
    writeAccount: (uid, meta: CloudAccountMeta, put: readonly CloudSlotDoc[], del: readonly number[], expect?: number | null) => limit((async () => {
      if (expect === undefined) {
        const batch = fsMod.writeBatch(db);
        batch.set(ref(uid), meta);
        for (const d of put) batch.set(slotRef(uid, d.slot), d);
        for (const n of del) batch.delete(slotRef(uid, n));
        await batch.commit();
        return;
      }
      await fsMod.runTransaction(db, async (tx) => {
        const snap = await tx.get(ref(uid));
        const at: unknown = snap.exists() ? (snap.data() as { savedAt?: unknown }).savedAt : null;
        const cur = typeof at === 'number' ? at : null;
        if (cur !== expect) throw Object.assign(new Error('server copy changed'), { code: CLOUD_STALE_CODE });
        tx.set(ref(uid), meta);
        for (const d of put) tx.set(slotRef(uid, d.slot), d);
        for (const n of del) tx.delete(slotRef(uid, n));
      }, { maxAttempts: 2 });
    })()),
    // 조각 문서 (C.936): 문서 한도를 넘는 슬롯만. setDoc 은 서버가 확인해야 끝난다
    putPart: (uid, id, part) => limit(fsMod.setDoc(partRef(uid, id), part)),
    readPart: (uid, id) => limit((async (): Promise<CloudPart | null> => {
      const d = (await fsMod.getDoc(partRef(uid, id))).data() as Partial<CloudPart> | undefined;
      return d && typeof d.slot === 'number' && typeof d.n === 'number' && typeof d.savedAt === 'number' && typeof d.text === 'string' ? (d as CloudPart) : null;
    })()),
    deletePart: (uid, id) => limit(fsMod.deleteDoc(partRef(uid, id))),
    // 활성 기기 (GDD 199장 4)
    readActive: (uid) => limit((async () => {
      const snap = await fsMod.getDoc(devRef(uid));
      return snap.exists() ? sanitizeActive(snap.data()) : null;
    })()),
    writeActive: (uid, d: ActiveDevice) => limit(fsMod.setDoc(devRef(uid), d)),
    watchActive: (uid, cb) =>
      fsMod.onSnapshot(devRef(uid), (snap) => {
        if (snap.metadata.hasPendingWrites || snap.metadata.fromCache) return; // 서버에서 확정된 상태만 — 내 쓰기 전 상태·오프라인 캐시로 판정하지 않는다
        cb(snap.exists() ? sanitizeActive(snap.data()) : null);
      }, () => { /* 규칙 미게시·끊김: 다음 연결 때 readActive 로 판정 */ }),
    // 규칙 판 알아보기 (권한 거부 때만, 읽기 하나): 새 규칙이면 본인 슬롯 문서는 (없어도) 읽힌다, 옛 규칙은 하위 경로가 없어 거절
    async probeRules(uid) {
      try {
        await fsMod.getDoc(slotRef(uid, 1));
        return 'current';
      } catch (e) {
        return (e as { code?: unknown }).code === 'permission-denied' ? 'outdated' : 'unknown';
      }
    },
  };
}
