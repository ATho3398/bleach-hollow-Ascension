// 실제 Firebase SDK + 실제 firestore.rules 로 계정 저장 흐름 점검 (GDD 16-4 v6.336 — C.622 실기기 에러 조사).
// Firebase 에뮬레이터(Auth + Firestore) 위에서 src/cloudFirebase.ts(실제 SDK 층)와 CloudSync 를 그대로 돌린다. Google 팝업은 에뮬레이터에서 못 써 이메일 로그인으로 대신한다.
// C.630: 로그인 방법(providerData)·규칙 판 알아보기(probeRules)도 본다.
// 실행(에뮬레이터를 띄운 채): firebase emulators:exec --only auth,firestore "npx vite-node scripts/cloud-emulator-check.ts"
//   환경: FIRESTORE_EMULATOR_HOST(127.0.0.1:8080) · FIREBASE_AUTH_EMULATOR_HOST(127.0.0.1:9099) · CHECK_EXPECT=old 이면 옛 규칙(C.615) 에서의 증상을 본다
import { CloudSync, type CloudBackend, type CloudHost } from '../src/cloudSave';
import { loadFirebaseBackend } from '../src/cloudFirebase';
import { newSaveData } from '../src/game';
import { slotKey, slotSummary, touchSlot, writeSlotSave } from '../src/saveSlots';

const FS = (process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8080').split(':');
const AUTH = `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST ?? '127.0.0.1:9099'}`;
const PROJECT = process.env.GCLOUD_PROJECT ?? 'demo-bha';
const CONFIG = { apiKey: 'fake-api-key', authDomain: `${PROJECT}.firebaseapp.com`, projectId: PROJECT, appId: '1:1:web:1' };
const EXPECT_OLD = process.env.CHECK_EXPECT === 'old';

function memStore() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), m };
}
type Store = ReturnType<typeof memStore>;

let devNo = 0;
async function device(store: Store, discard = true) {
  const backend: CloudBackend = await loadFirebaseBackend(CONFIG, { auth: AUTH, firestore: { host: FS[0]!, port: Number(FS[1]) }, appName: `dev-${++devNo}` });
  const toasts: string[] = [];
  const host: CloudHost = {
    storage: store, loadBackend: async () => backend, build: 'check', current: () => ({ slot: 0, save: null }),
    confirmDiscard: async () => discard, onReplaced: () => {}, notify: (t, m) => toasts.push(m ? `${t} — ${m}` : t),
    deviceName: `check-${devNo}`, onBlocked: () => {}, onUnblocked: () => {}, online: () => true,
  };
  return { sync: new CloudSync(host), toasts, backend };
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function settle(sync: CloudSync, ms = 5000): Promise<void> {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const st = sync.state().status;
    if (st === 'synced' || st === 'error' || st === 'blocked' || st === 'too-big' || st === 'signed-out') {
      await wait(300);
      if (sync.state().status === st) return;
    }
    await wait(150);
  }
}
function put(store: Store, n: number, fid: string, tier: number, at: number): void {
  const s = newSaveData(fid, at);
  s.evolution.tierIndex = tier;
  writeSlotSave(store, s, n);
  touchSlot(store, n, at);
}
const tiers = (store: Store) => [1, 2, 3].map((n) => {
  const s = slotSummary(store, n);
  return s.state === 'ok' ? s.tierIndex : null;
});

const results: { name: string; ok: boolean; detail: string }[] = [];
function check(name: string, ok: boolean, detail = ''): void {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'OK ' : 'NG '} ${name}${detail ? ` — ${detail}` : ''}`);
}
const stateLine = (d: { sync: CloudSync; toasts: string[] }) => {
  const s = d.sync.state();
  return `status=${s.status} err=${s.lastError ? `${s.lastError.stage}:${s.lastError.code}` : '-'} toasts=[${d.toasts.join(' | ')}]`;
};

/** 옛 꼴 문서(users/{uid} 하나 = 슬롯 하나)를 관리자 권한(에뮬레이터 owner)으로 넣는다 */
async function writeLegacy(uid: string, text: string): Promise<void> {
  const url = `http://${FS.join(':')}/v1/projects/${PROJECT}/databases/(default)/documents/users/${uid}`;
  const body = { fields: { format: { integerValue: '108' }, savedAt: { integerValue: '777' }, slot: { integerValue: '2' }, device: { stringValue: 'old' }, build: { stringValue: 'old' }, base: { nullValue: null },
    summary: { mapValue: { fields: { factionId: { stringValue: 'hollow' }, tierIndex: { integerValue: '2' }, expeditions: { integerValue: '0' } } } }, text: { stringValue: text } } };
  const r = await fetch(url, { method: 'PATCH', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`legacy write ${r.status} ${await r.text()}`);
}

async function main(): Promise<void> {
  const { serializeSave } = await import('../src/saveBackup');
  const { SAVE_FORMAT_VERSION } = await import('../src/game');
  // ── 1. 게스트 → 첫 올리기 ──
  const sG = memStore();
  put(sG, 1, 'hollow', 0, 1000);
  const dG = await device(sG);
  await dG.sync.signInGuest({ quiet: true });
  await settle(dG.sync);
  if (EXPECT_OLD) {
    const gu = dG.sync.state().user?.uid;
    const r = await fetch(`http://${FS.join(':')}/v1/projects/${PROJECT}/databases/(default)/documents/users/${gu}`, { headers: { Authorization: 'Bearer owner' } });
    console.log(`서버 문서: ${r.status} ${(await r.text()).slice(0, 200)}`);
    check('옛 규칙: 게스트 첫 올리기는 권한 거부로 실패하고 오류 단계·코드가 보인다', dG.sync.state().status === 'error' && dG.sync.state().lastError?.code === 'permission-denied', stateLine(dG));
    check('옛 규칙: 규칙 판 알아보기 = outdated (로그인 줄 \'옛 판\' 문구)', dG.sync.state().lastError?.rules === 'outdated', stateLine(dG));
    return;
  }
  check('게스트 로그인 → 기기 진행을 게스트 계정에 올림', dG.sync.state().status === 'synced', stateLine(dG));
  check('게스트: 로그인 방법 = guest', dG.sync.state().user?.provider === 'guest', String(dG.sync.state().user?.provider));
  check('새 규칙: 규칙 판 알아보기 = current', (await dG.backend.probeRules!(dG.sync.state().user!.uid)) === 'current');

  // ── 2. ② 로그인 없이 진행 → 빈 계정 A(이메일 가입) ──
  const sA = memStore();
  put(sA, 1, 'hollow', 1, 1000);
  put(sA, 3, 'shinigami', 2, 2000);
  const dA = await device(sA);
  check('이메일 가입(A)', (await dA.sync.emailAction('signup', 'a@check.test', 'secret1')) === null);
  await settle(dA.sync);
  check('② 빈 계정 A 에 슬롯 1·3 올림', dA.sync.state().status === 'synced', stateLine(dA));
  check('이메일 계정: 로그인 방법 = email · 이메일 주소', dA.sync.state().user?.provider === 'email' && dA.sync.state().user?.email === 'a@check.test', String(dA.sync.state().user?.provider));

  // ── 3. ① 같은 계정 A 를 빈 기기에서 → 계정 데이터로 ──
  const sA2 = memStore();
  const dA2 = await device(sA2);
  await dA2.sync.emailAction('login', 'a@check.test', 'secret1');
  await settle(dA2.sync);
  check('① 빈 기기에서 A 로그인 → 슬롯 1·3 받음', JSON.stringify(tiers(sA2)) === JSON.stringify([1, null, 2]), `${JSON.stringify(tiers(sA2))} ${stateLine(dA2)}`);

  // ── 4. ③ 로그인 없이 진행 있는 기기 → 진행 있는 A: 계속 ──
  const s3 = memStore();
  put(s3, 2, 'hollow', 0, 500);
  const d3 = await device(s3, true);
  await d3.sync.emailAction('login', 'a@check.test', 'secret1');
  await settle(d3.sync);
  check('③ [계속] → 기기 데이터를 A 것으로', JSON.stringify(tiers(s3)) === JSON.stringify([1, null, 2]), `${JSON.stringify(tiers(s3))} ${stateLine(d3)}`);

  // ── 5. ④ A → 진행 있는 B, ⑤ B → 빈 C ──
  const sB = memStore();
  put(sB, 2, 'shinigami', 3, 3000);
  const dB = await device(sB);
  await dB.sync.emailAction('signup', 'b@check.test', 'secret1');
  await settle(dB.sync);
  check('B 계정 만들기(슬롯 2)', dB.sync.state().status === 'synced', stateLine(dB));
  const sw = await d3.sync.switchAccount('email', 'b@check.test', 'secret1');
  await settle(d3.sync);
  check('④ A → B: B 데이터로', sw === null && JSON.stringify(tiers(s3)) === JSON.stringify([null, 3, null]), `${sw} ${JSON.stringify(tiers(s3))} ${stateLine(d3)}`);
  await d3.backend.signUpEmail('c@check.test', 'secret1'); // 빈 계정 C 를 만들어 두고(자동으로 로그인) — CloudSync 가 ⑤ 로 받는다
  await settle(d3.sync);
  check('⑤ B → 빈 C: 빈 슬롯부터', JSON.stringify(tiers(s3)) === JSON.stringify([null, null, null]) && d3.sync.state().user?.email === 'c@check.test', `${JSON.stringify(tiers(s3))} ${stateLine(d3)}`);

  // ── 6. 로그아웃 ──
  const out = await dA.sync.signOut();
  check('로그아웃: 올린 뒤 기기 데이터 지움', out === null && sA.getItem(slotKey(1)) === null, `${out} ${stateLine(dA)}`);

  // ── 7. 옛 꼴 문서만 있는 계정 ──
  const sL = memStore();
  const dL = await device(sL);
  await dL.sync.emailAction('signup', 'legacy@check.test', 'secret1');
  await settle(dL.sync);
  const uid = dL.sync.state().user!.uid;
  const legacySave = newSaveData('hollow', 1);
  legacySave.evolution.tierIndex = 2;
  await writeLegacy(uid, serializeSave(legacySave));
  const sL2 = memStore();
  const dL2 = await device(sL2);
  await dL2.sync.emailAction('login', 'legacy@check.test', 'secret1');
  await settle(dL2.sync);
  check('옛 꼴 문서 → 슬롯 1 로 받고 새 꼴로 다시 올림', tiers(sL2)[0] === 2 && dL2.sync.state().status === 'synced', `${JSON.stringify(tiers(sL2))} ${stateLine(dL2)} format=${SAVE_FORMAT_VERSION}`);

  // ── 8. 두 기기 번갈아 + 아는 판 위에만 쓰기 (C.904, 실제 트랜잭션·규칙) ──
  const sD1 = memStore();
  put(sD1, 1, 'hollow', 0, 1000);
  const dD1 = await device(sD1);
  await dD1.sync.emailAction('signup', 'd@check.test', 'secret1');
  await settle(dD1.sync);
  const sD2 = memStore();
  const dD2 = await device(sD2);
  await dD2.sync.emailAction('login', 'd@check.test', 'secret1');
  await settle(dD2.sync);
  put(sD2, 1, 'hollow', 2, Date.now());
  dD2.sync.schedule();
  await wait(3500);
  await settle(dD2.sync);
  check('기기 2 가 받아 2단계로 올림 · 기기 1 은 막힘', dD2.sync.state().status === 'synced' && dD1.sync.state().status === 'other-device', `${stateLine(dD2)} / ${stateLine(dD1)}`);
  const uidD = dD1.sync.state().user!.uid;
  const read = await dD1.backend.readAccount(uidD);
  const metaD = read?.kind === 'account' ? read.account.meta : null;
  let staleCode = '';
  try {
    await dD1.backend.writeAccount(uidD, { ...metaD!, savedAt: Date.now() }, [], [], 12345); // 틀린 '아는 판'
  } catch (e) {
    staleCode = String((e as { code?: unknown }).code);
  }
  const after = await dD1.backend.readAccount(uidD);
  check('아는 판이 다르면 쓰지 않는다 (bha/server-changed, 서버 그대로)', staleCode === 'bha/server-changed' && after?.kind === 'account' && after.account.meta.savedAt === metaD!.savedAt, staleCode);
  const rec = await dD1.sync.reclaim();
  await settle(dD1.sync);
  check('기기 1 이 되찾으면 기기 2 판(2단계)을 받는다', rec === null && tiers(sD1)[0] === 2 && dD1.sync.state().status === 'synced', `${rec} ${JSON.stringify(tiers(sD1))} ${stateLine(dD1)}`);
  put(sD1, 1, 'hollow', 3, Date.now());
  dD1.sync.schedule();
  await wait(3500);
  await settle(dD1.sync);
  const last = await dD1.backend.readAccount(uidD);
  check('되찾은 기기 1 의 진행이 올라간다 (아는 판 위에 트랜잭션 쓰기)', last?.kind === 'account' && last.account.meta.slots[0]?.summary.tierIndex === 3 && dD1.sync.state().status === 'synced', stateLine(dD1));
}

main().then(() => {
  const bad = results.filter((r) => !r.ok);
  console.log(`\n${results.length - bad.length}/${results.length} 통과`);
  process.exit(bad.length ? 1 : 0);
}, (e) => {
  console.error(e);
  process.exit(1);
});
