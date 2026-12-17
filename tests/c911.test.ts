// C.911 검수490 화면·로그인 5건: 이메일·비번 칸 자판 영문 시작 · 불러오기 확인 넘침 · 상점 '잠김' 배지 · 목록 화면 알림 띠 자리 · 첫 로그인 창 안내 두 줄
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { startLang } from '../src/ui/bha/vkeyboard';
import { pageToastTop } from '../src/ui/bha/toastPage';
import { GATE_TEXT } from '../src/ui/cloudView';

const read = (p: string) => readFileSync(p, 'utf8');

describe('C.911 검수490 3 — 자판 첫 언어', () => {
  it('이메일·비밀번호 칸은 영문, 그 밖 빈 칸·한글은 한글, 영문만 있으면 영문', () => {
    expect(startLang({ type: 'email', value: '' })).toBe('en');
    expect(startLang({ type: 'password', value: '' })).toBe('en');
    expect(startLang({ type: 'text', value: '' })).toBe('ko');
    expect(startLang({ type: 'text', value: '시험' })).toBe('ko');
    expect(startLang({ type: 'text', value: 'abc' })).toBe('en');
  });
  it('[123] 에서 돌아가는 곳 = 첫 언어, 비밀번호 미리보기는 가림, 이름표와 같은 자리표시는 안 그림', () => {
    const v = read('src/ui/bha/vkeyboard.ts');
    expect(v).toContain("toLang(lang === 'sym' ? home : 'sym')");
    expect(v).toContain("secret ? '•'.repeat(field.value.length)");
    expect(v).toContain('field.placeholder !== label');
  });
});

describe('C.911 검수490 6 — 목록 화면 알림 띠 자리', () => {
  const head = { top: 0, bottom: 40, left: 0, right: 600 };
  const sub = { top: 48, bottom: 90, left: 0, right: 600 };
  it('머리·탭 줄과 겹치면 그 아래 첫 빈 자리로', () => {
    expect(pageToastTop({ h: 30, left: 230, right: 370, start: 4, limit: 360, gap: 2, blockers: [head, sub] })).toBe(92);
  });
  it('가로로 안 겹치는 것은 무시, 자리가 없으면 null', () => {
    expect(pageToastTop({ h: 30, left: 230, right: 370, start: 4, limit: 360, gap: 2, blockers: [{ top: 0, bottom: 40, left: 400, right: 600 }] })).toBe(4);
    expect(pageToastTop({ h: 30, left: 230, right: 370, start: 4, limit: 80, gap: 2, blockers: [head, sub] })).toBeNull();
  });
  it('showToast 가 띠를 붙인 뒤 자리를 잡고, CSS 는 잰 자리(--toast-top)를 쓴다', () => {
    expect(read('src/ui/bha/nest.ts')).toContain('placePageToast(toast, host);');
    expect(read('src/ui/bha/lcd.css')).toContain('.bha-lcd .bha-toast.is-under { top: var(--toast-top, var(--bha-sp-1)); margin-top: 0; }');
  });
});

describe('C.911 검수490 7 — 첫 로그인 창 안내', () => {
  it('게스트·로그인 없이 차이를 합니다체 한 줄씩 버튼 아래에', () => {
    expect(GATE_TEXT.guestNote).toMatch(/^게스트로 시작: .*니다\.$/);
    expect(GATE_TEXT.offlineNote).toMatch(/^로그인 없이 하기: .*니다\.$/);
    const v = read('src/ui/cloudView.ts');
    expect(v).toContain("el('p', 'bha-faint', GATE_TEXT.guestNote), el('p', 'bha-faint', GATE_TEXT.offlineNote)");
  });
});

describe('C.911 검수490 4·5 — CSS', () => {
  it('불러오기 확인 표 줄을 줄이고 칸 아래 넘침을 없앤다', () => {
    const c = read('src/ui/bha/screens-lcd.css');
    expect(c).toContain('.bha-backup-page .bha-infotable .bha-info__row { padding: var(--bha-sp-2) 0; }');
    expect(c).toContain('.bha-backup-page .bha-lcdpage__col { margin-bottom: 0; }');
  });
  it('카드 배지 줄 높이 1.35 (한글 윗부분 잘림 방지)', () => {
    expect(read('src/ui/bha/shop.css')).toMatch(/\.bha-itemcard__badge \{[^}]*line-height: 1\.35;/);
  });
});
