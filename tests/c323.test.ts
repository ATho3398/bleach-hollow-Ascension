// C.323 로그인 · 클라우드 세이브 (GDD 16-4): 가짜 백엔드로 로그인·묶어 올리기·오프라인 재시도·이메일 로그인·구조를 검사한다.
// C.616 (GDD 16-4 v6.336): 옛 '슬롯 하나 문서'·기기/클라우드 고르기(decideReconcile·applyCloudToSlot) 시험은 없앴다 — 계정 규칙은 tests/cloudAccount.test.ts
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTH_ERROR_TEXT, authErrorText, CLOUD_DEBOUNCE_MS, CLOUD_PREF_KEY, CLOUD_RETRY_MS, CLOUD_TEXT_MAX_BYTES, type CloudUser } from '../src/cloudSave';
import { newSaveData, SAVE_FORMAT_VERSION, type SaveData } from '../src/game';
import { slotKey, touchSlot, writeSlotSave } from '../src/saveSlots';
import { device, deviceBackend, FakeServer, flushAsync, GOOGLE_A, memStore } from './helpers/cloudTest';
import { uiFiles, uiSource } from './helpers/uiSource';

const read = (p: string) => readFileSync(p, 'utf8');
const U1: CloudUser = GOOGLE_A;

describe('C.323 CloudSync (가짜 Firebase)', () => {
  let warn: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    vi.useFakeTimers();
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => {
    warn.mockRestore();
    vi.useRealTimers();
  });

  it('로그인 기억이 없으면 SDK 를 받지 않는다 · 로그인 버튼이 SDK 를 받는다 (팝업만 — 리다이렉트 없음, C.325)', async () => {
    const store = memStore();
    const server = new FakeServer();
    const fb = deviceBackend(server);
    let loads = 0;
    const d = device(store, fb);
    const realLoad = d.sync['host'].loadBackend;
    d.sync['host'].loadBackend = async () => { loads++; return realLoad(); };
    d.sync.start();
    await flushAsync();
    expect(loads).toBe(0);
    expect(d.sync.state().status).toBe('signed-out');
    await d.sync.signIn();
    await flushAsync();
    expect(loads).toBe(1);
    expect(fb.st.signIns).toBe(1);
    expect(d.sync.state().user?.uid).toBe(U1.uid);
    expect(JSON.parse(store.getItem(CLOUD_PREF_KEY)!).uid).toBe(U1.uid);
  });

  it('로그인 기억이 있으면 켤 때 자동 로그인하고, 계정이 비었으면 기기 세이브를 올린다', async () => {
    const store = memStore();
    writeSlotSave(store, newSaveData('hollow', 1), 1);
    touchSlot(store, 1, 1000);
    store.setItem(CLOUD_PREF_KEY, JSON.stringify(U1));
    const server = new FakeServer();
    const fb = deviceBackend(server);
    fb.setUser(U1);
    const d = device(store, fb);
    d.sync.start();
    expect(d.sync.state().status).toBe('loading');
    await flushAsync();
    expect(server.writes.length).toBe(1);
    expect(server.writes[0]!.put).toEqual([1]);
    expect(server.accounts.get(U1.uid)!.meta.slots[0]!.summary.factionId).toBe('hollow');
    expect(d.sync.state().status).toBe('synced');
  });

  it('저장할 때마다 묶어서 한 번 올린다 (CLOUD_DEBOUNCE_MS)', async () => {
    const store = memStore();
    const save = newSaveData('hollow', 1);
    writeSlotSave(store, save, 1);
    store.setItem(CLOUD_PREF_KEY, JSON.stringify(U1));
    const server = new FakeServer();
    const fb = deviceBackend(server);
    fb.setUser(U1);
    const d = device(store, fb);
    d.cur.slot = 1;
    d.cur.save = save;
    d.sync.start();
    await flushAsync();
    const before = server.writes.length;
    for (let i = 0; i < 5; i++) {
      save.nest.hunger = 10 + i;
      touchSlot(store, 1, Date.now() + i);
      d.sync.schedule();
      await vi.advanceTimersByTimeAsync(500);
    }
    expect(d.sync.state().status).toBe('pending');
    expect(server.writes.length).toBe(before);
    await vi.advanceTimersByTimeAsync(CLOUD_DEBOUNCE_MS + 100);
    expect(server.writes.length).toBe(before + 1);
    expect(d.sync.state().status).toBe('synced');
  });

  it('오프라인이면 기기에만 저장되고, 연결되면(onOnline) 올린다 · 실패는 간격을 두고 다시', async () => {
    const store = memStore();
    const save = newSaveData('hollow', 1);
    writeSlotSave(store, save, 1);
    store.setItem(CLOUD_PREF_KEY, JSON.stringify(U1));
    const server = new FakeServer();
    const fb = deviceBackend(server);
    fb.setUser(U1);
    const d = device(store, fb);
    d.cur.slot = 1;
    d.cur.save = save;
    d.sync.start();
    await flushAsync();
    expect(server.writes.length).toBe(1);
    fb.offline = true;
    save.nest.hunger = 3;
    d.sync.schedule();
    await vi.advanceTimersByTimeAsync(CLOUD_DEBOUNCE_MS + 100);
    expect(server.writes.length).toBe(1);
    expect(d.sync.pending).toBe(true);
    expect(d.sync.state().status).toBe('offline');
    await vi.advanceTimersByTimeAsync(CLOUD_RETRY_MS[0]! + 100);
    expect(server.writes.length).toBe(1);
    fb.offline = false;
    d.sync.onOnline();
    await flushAsync();
    expect(server.writes.length).toBe(2);
    expect(d.sync.pending).toBe(false);
    expect(d.sync.state().status).toBe('synced');
  });

  it('이메일 로그인·가입·비밀번호 잊음: 같은 동기화 흐름, 실패는 합니다체 문구(C.912)', async () => {
    const store = memStore();
    writeSlotSave(store, newSaveData('hollow', 1), 1);
    const server = new FakeServer();
    const fb = deviceBackend(server);
    const d = device(store, fb);
    expect(await d.sync.emailAction('login', 'nope', 'secret1')).toBe('이메일 주소가 올바르지 않습니다.');
    expect(await d.sync.emailAction('login', 'a@b.co', '123')).toBe('비밀번호는 6자 이상이어야 합니다.');
    expect(await d.sync.emailAction('login', 'a@b.co', 'wrongpw')).toBe('이메일이나 비밀번호가 맞지 않습니다.');
    expect(d.sync.state().user).toBeNull();
    expect(await d.sync.emailAction('signup', 'taken@b.co', 'secret1')).toBe('이미 가입된 이메일입니다. [로그인]을 누르세요.');
    expect(await d.sync.emailAction('reset', 'a@b.co', '')).toBeNull();
    expect(await d.sync.emailAction('login', ' a@b.co ', 'secret1')).toBeNull();
    await flushAsync();
    expect(d.sync.state().user?.email).toBe('a@b.co');
    expect(server.slotsOf('e-a@b.co')).toEqual([1]); // 빈 계정 — 기기 세이브가 그 계정 것 (②)
    expect(authErrorText({ code: 'auth/too-many-requests' })).toBe('시도가 너무 많습니다. 잠시 뒤 다시 하세요.');
    expect(authErrorText(new Error('?'))).toBe('로그인하지 못했습니다. 잠시 뒤 다시 하세요.');
    for (const t of Object.values(AUTH_ERROR_TEXT)) expect(t).toMatch(/(니다|세요)\.$/);
  });

  it('너무 큰 세이브는 올리지 않고 알린다 · 기기에는 그대로', async () => {
    const store = memStore();
    const save = newSaveData('hollow', 1);
    writeSlotSave(store, save, 1);
    store.setItem(CLOUD_PREF_KEY, JSON.stringify(U1));
    const server = new FakeServer();
    server.partsRule = false; // 새 규칙을 게시하기 전 (C.936: 게시 뒤에는 조각으로 올라간다)
    const fb = deviceBackend(server);
    fb.setUser(U1);
    const d = device(store, fb);
    d.cur.slot = 1;
    d.cur.save = save;
    d.sync.start();
    await flushAsync();
    expect(server.writes.length).toBe(1);
    d.cur.save = { ...save, help: { ...save.help, note: 'x'.repeat(CLOUD_TEXT_MAX_BYTES + 10) } } as unknown as SaveData;
    d.sync.schedule();
    await vi.advanceTimersByTimeAsync(CLOUD_DEBOUNCE_MS + 100);
    expect(server.writes.length).toBe(1);
    expect(d.sync.state().status).toBe('too-big');
    expect(d.toasts.some((t) => t.includes('너무 커'))).toBe(true);
    expect(store.getItem(slotKey(1))).not.toBeNull();
  });
});

describe('C.323 구조·문구·배포', () => {
  const src = (p: string) => read(p);
  it('Firebase 는 cloudFirebase.ts 안에서 동적 import 로만 — 정적 import 없음, app.ts 도 cloudFirebase 를 동적 import', () => {
    const files = ['src/cloudSave.ts', 'src/ui/cloudView.ts', ...uiFiles('app'), 'src/ui/settingsView.ts', 'src/main.ts', 'src/cloudFirebase.ts'];
    for (const f of files) expect(src(f)).not.toMatch(/^import .* from 'firebase/m);
    expect(src('src/cloudFirebase.ts')).toContain("import('firebase/app')");
    expect(uiSource('app')).toContain("import('../../cloudFirebase')");
    expect(src('src/cloudSave.ts')).not.toContain('firebase/');
  });
  it('vite: Firebase 덩어리는 따로(assets/firebase-*.js) · 미리 캐시 목록에서 뺀다', () => {
    const cfg = src('vite.config.ts');
    expect(cfg).toContain("? 'firebase' : undefined");
    expect(cfg).toMatch(/isFirebaseChunk = \(f: string\) => \/\^assets\\\/firebase-/);
    expect(cfg).toContain('!isFirebaseChunk(f)');
  });
  it('보안 규칙: 자기 uid 문서만 읽기·쓰기, 세이브 원문 크기 제한 (C.616 — 슬롯 문서마다)', () => {
    const rules = src('firestore.rules');
    expect(rules).toContain("rules_version = '2'");
    expect(rules).toContain('match /users/{uid}');
    expect(rules).toContain('request.auth != null && request.auth.uid == uid');
    expect(rules).toContain('request.resource.data.text.size() < 900000');
    expect(rules).toContain('allow read, write: if false');
    expect(CLOUD_TEXT_MAX_BYTES).toBe(900_000);
  });
  it('설정 기타 탭에 로그인 줄 하나 — 버튼 하나(로그인 전 Google 로그인 / 뒤 로그아웃) + 설명은 합니다체(C.912)', () => {
    const view = src('src/ui/cloudView.ts');
    expect(view).toContain("s.user.anonymous ? '계정 연동' : '로그아웃') : 'Google 로그인'"); // C.325: 게스트는 [계정 연동]
    const texts = [...view.matchAll(/'([^']*다\.)'/g)].map((m) => m[1]!);
    expect(texts.length).toBeGreaterThan(5);
    for (const t of texts) expect(t).toMatch(/(니다|세요)\.$/); // C.912: 상황 안내 = 합니다체
    const settings = src('src/ui/settingsView.ts');
    expect(settings).toContain("panel('로그인', cloudNodes.button, cloudNodes.emailButton, cloudNodes.retryButton, cloudNodes.hint)");
    expect(view).toContain("'이메일 로그인'"); // C.325: 둘째 버튼 이름은 cloudSecondLabel (게스트면 [로그아웃])
    expect(view).toContain("button({ label: '취소', variant: 'ghost', onClick: m.close })");
    expect(view).toContain("label: '가입'");
    expect(view).toContain("label: '비밀번호 잊음'");
    expect(uiSource('app')).toContain('cloud: cloudUi');
    expect(uiSource('app')).toContain('cloud?.schedule()');
  });
  it('종족 분기 하드코딩 없음 · 세이브 형식 그대로', () => {
    for (const f of ['src/cloudSave.ts', 'src/cloudFirebase.ts', 'src/ui/cloudView.ts']) expect(src(f)).not.toMatch(/=== 'hollow'|=== 'shinigami'/);
    expect(SAVE_FORMAT_VERSION).toBe(151) // C.919 형식 142 (옛 141) // C.915 형식 141; // C.820 형식 135 (옛 134) // C.798 형식 134 (옛 133) // C.792 형式 132 (옛 131) // C.777 형식 131 (옛 130) // C.767 형식 130 (옛 129) // C.755 형식 129 (옛 128) // C.751 형식 128 (옛 127) // C.748 형식 127 (옛 126) // C.738 형식 126 (옛 125) // C.732 형식 124 (옛 123) // C.731 형식 123 (옛 122) // 코딩 F 형식 122 (옛 121) // C.702 형식 121 (옛 120) // C.680 형식 118 (옛 117) // C.663 형식 116 (옛 115) // C.661 형식 115 (옛 114) // C.659 형식 114 (옛 113) // C.657 형식 113 (옛 112) // C.650 형식 112 (옛 111) // C.648 형식 111 (옛 110) // C.618 형식 109 (옛 108) // C.609 형식 108 (옛 107) // C.597 형식 106 (옛 105) // C.595 형식 105 // C.406 쇠약 시계·터치·숨은 모습 // C.363 도감 정렬 // C.361 노력치 상한 밖 몫 // C.354 수련권 기록 // C.330 적 도감 // C.326
  });
});
