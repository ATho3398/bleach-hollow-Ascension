// 켤 때 로딩 화면 (C.902, GDD 16-4 — 사용자 2026-12-17 "로그인 정보를 확인중입니다도 띄우지 말고, 로딩중... 하면서 필요한 로드들 다 하면 되잖아"):
// 켠 뒤 로그인할 때도 같은 화면을 다시 띄운다 (C.984 — 못 받으면 fail: 까닭 + [돌아가기]·[다시 시도]).
// 문구는 '로딩 중...' 하나 + 진행 막대(n / m). 로그인 복원·계정 판 맞추기·그림 받기·디코드를 같은 로딩 동안 하고 단계별 문구는 없다.
import { button, el, meter, mountApp, notice, panel } from './bha/dom';

export const BOOT_LOADING_TEXT = '로딩 중...';

export const ACCOUNT_LOAD_FAILED_TEXT = '계정의 진행을 불러오지 못했습니다. 이 기기의 진행은 그대로입니다. 연결을 확인하세요.';

export interface BootLoadingView {
  /** done / total 로 막대를 고친다 (total 은 늘어날 수 있다) */
  set(done: number, total: number): void;
  /** 못 불러왔다: 막대 대신 까닭 한 줄 + [돌아가기]·[다시 시도]. wait() 로 되돌린다 */
  fail(o: { onRetry: () => void; onBack: () => void }): void;
  wait(): void;
}

export function bootLoadingView(root: HTMLElement): BootLoadingView {
  const bar = meter({ kind: 'sp', label: BOOT_LOADING_TEXT, value: 0, max: 1, valueText: '' });
  const failed = el('div', 'bha-boot__failed');
  failed.hidden = true;
  mountApp(root, { cls: 'bha-boot' }, panel({}, bar, failed));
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
    fail({ onRetry, onBack }) {
      const back = button({ label: '돌아가기', variant: 'ghost', onClick: onBack });
      back.dataset.set = 'account-load-back';
      back.dataset.back = ''; // 기기 뒤로 = [돌아가기]
      const retry = button({ label: '다시 시도', variant: 'primary', onClick: onRetry });
      retry.dataset.set = 'account-load-retry';
      const actions = el('div', 'bha-modal__actions');
      actions.append(back, retry);
      failed.replaceChildren(notice('warn', ACCOUNT_LOAD_FAILED_TEXT), actions);
      bar.hidden = true;
      failed.hidden = false;
      retry.focus({ preventScroll: true });
    },
    wait() {
      failed.replaceChildren();
      failed.hidden = true;
      bar.hidden = false;
    },
  };
}
