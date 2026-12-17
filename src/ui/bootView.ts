// 켤 때 로딩 화면 (C.902, GDD 16-4 — 사용자 2026-12-17 "로그인 정보를 확인중입니다도 띄우지 말고, 로딩중... 하면서 필요한 로드들 다 하면 되잖아"):
// 문구는 '로딩 중...' 하나 + 진행 막대(n / m). 로그인 복원·계정 판 맞추기·그림 받기·디코드를 같은 로딩 동안 하고 단계별 문구는 없다.
import { meter, mountApp, panel } from './bha/dom';

export const BOOT_LOADING_TEXT = '로딩 중...';

export interface BootLoadingView {
  /** done / total 로 막대를 고친다 (total 은 늘어날 수 있다) */
  set(done: number, total: number): void;
}

export function bootLoadingView(root: HTMLElement): BootLoadingView {
  const bar = meter({ kind: 'sp', label: BOOT_LOADING_TEXT, value: 0, max: 1, valueText: '' });
  mountApp(root, { cls: 'bha-boot' }, panel({}, bar));
  const value = bar.querySelector<HTMLElement>('.bha-meter__value');
  return {
    set(done, total) {
      const t = Math.max(1, total);
      const d = Math.min(done, t);
      bar.style.setProperty('--fill', String(d / t));
      bar.setAttribute('aria-valuenow', String(d));
      bar.setAttribute('aria-valuemax', String(t));
      if (value) value.textContent = `${d} / ${t}`;
    },
  };
}
