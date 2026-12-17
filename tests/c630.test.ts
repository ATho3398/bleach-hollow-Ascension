// C.630 지금 로그인한 계정 표시 · 권한 거부 때 서버 규칙 판 알아보기 (GDD 16-4)
import { describe, expect, it } from 'vitest';
import { cloudErrorText, providerOf, readCloudPref, CLOUD_PREF_KEY, type CloudRulesProbe, type CloudState } from '../src/cloudSave';
import { accountLabel, cloudHintText } from '../src/ui/cloudView';
import { FakeServer, deviceBackend, device, flushAsync, memStore, GOOGLE_A } from './helpers/cloudTest';
import { newSaveData } from '../src/game';
import { touchSlot, writeSlotSave } from '../src/saveSlots';

const st = (user: CloudState['user']): CloudState => ({ status: 'synced', user, savedAt: null, blockedBy: null, lastError: null, retrying: false });

describe('C.630 지금 로그인한 계정 표시', () => {
  it('providerData → 로그인 방법 (Google 먼저)', () => {
    expect(providerOf(['password', 'google.com'], false)).toBe('google');
    expect(providerOf(['password'], false)).toBe('email');
    expect(providerOf([], true)).toBe('guest');
    expect(providerOf([], false)).toBeUndefined();
  });
  it('계정 한 줄: 방법 · 이름 (이메일) · 게스트', () => {
    expect(accountLabel({ uid: 'u', name: '가', email: 'a@x.com', anonymous: false, provider: 'google' })).toBe('Google · 가 (a@x.com)');
    expect(accountLabel({ uid: 'u', name: null, email: 'a@x.com', anonymous: false, provider: 'email' })).toBe('이메일 · a@x.com');
    expect(accountLabel({ uid: 'u', name: null, email: null, anonymous: true, provider: 'guest' })).toBe('게스트');
    expect(accountLabel({ uid: 'u', name: '가', email: null, anonymous: false })).toBe('가');
  });
  it('로그인 줄에 계정이 보인다', () => {
    expect(cloudHintText(st({ uid: 'u', name: '가', email: 'a@x.com', anonymous: false, provider: 'google' }))).toMatch(/^로그인한 계정: Google · 가 \(a@x\.com\)\. /);
    expect(cloudHintText(st({ uid: 'u', name: null, email: null, anonymous: true, provider: 'guest' }))).toMatch(/^게스트로 로그인했습니다/);
  });
  it('로그인 기억에 방법이 남고, 이상한 값은 버린다', () => {
    const s = memStore({ [CLOUD_PREF_KEY]: JSON.stringify({ uid: 'u', name: null, email: 'a@x.com', anonymous: false, provider: 'email' }) });
    expect(readCloudPref(s)?.provider).toBe('email');
    const t = memStore({ [CLOUD_PREF_KEY]: JSON.stringify({ uid: 'u', provider: 'facebook' }) });
    expect(readCloudPref(t)?.provider).toBeUndefined();
  });
});

describe('C.630 권한 거부 → 규칙 판', () => {
  it('문구: 옛 규칙 · 새 규칙 · 모름', () => {
    expect(cloudErrorText({ code: 'permission-denied', stage: 'write', rules: 'outdated' })).toMatch(/^거절됨 — 서버 보안 규칙이 옛 판입니다.*\[게시\]해야 합니다 · permission-denied$/);
    expect(cloudErrorText({ code: 'permission-denied', stage: 'write', rules: 'current' })).toMatch(/서버 규칙은 새 판인데/);
    expect(cloudErrorText({ code: 'permission-denied', stage: 'write', rules: 'unknown' })).toMatch(/이 버전과 맞지 않습니다/);
  });
  for (const probe of ['outdated', 'current', 'unknown'] as CloudRulesProbe[]) {
    it(`올리기 거부 → 규칙 판 ${probe} 가 기록된다`, async () => {
      const server = new FakeServer();
      const fb = deviceBackend(server, { google: GOOGLE_A });
      let probes = 0;
      fb.backend.probeRules = async () => { probes++; return probe; };
      const store = memStore();
      writeSlotSave(store, newSaveData('hollow', 1), 1);
      touchSlot(store, 1, 1);
      const d = device(store, fb);
      server.fail = 'permission-denied';
      const origRead = fb.backend.readAccount;
      fb.backend.readAccount = async (uid) => { const f = server.fail; server.fail = null; try { return await origRead(uid); } finally { server.fail = f; } };
      await d.sync.signIn();
      for (let i = 0; i < 10; i++) await flushAsync(50);
      const e = d.sync.state().lastError;
      expect(e?.stage).toBe('write');
      expect(e?.code).toBe('permission-denied');
      expect(probes).toBeGreaterThan(0);
      expect(e?.rules).toBe(probe);
    });
  }
});
