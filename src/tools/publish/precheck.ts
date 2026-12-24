// 반영 전 점검 (C.976): 숨은 화면(tools/patch/check.html)에서 고친 값으로 게임 코드를 처음부터 켜 보고, 새 게임·전투·상점이 되는지 본다.
import { printPatch, type PatchDoc } from '../../config/patch/core';
import { TRY_DOC_KEY } from '../../config/patch/tryout';

export const CHECK_MSG = 'bha-patch-check';

export function precheck(doc: PatchDoc, timeoutMs = 90_000): Promise<string[]> {
  try {
    localStorage.setItem(TRY_DOC_KEY, printPatch(doc));
  } catch {
    return Promise.resolve(['이 브라우저에 저장할 수 없어 점검을 못 했습니다.']);
  }
  return new Promise((done) => {
    const f = document.createElement('iframe');
    f.hidden = true;
    f.src = new URL('check.html', location.href).href;
    const end = (r: string[]): void => {
      clearTimeout(t);
      removeEventListener('message', on);
      f.remove();
      done(r);
    };
    const on = (e: MessageEvent): void => {
      if (e.source !== f.contentWindow || e.origin !== location.origin) return;
      const d = e.data as { type?: string; bad?: string[] };
      if (d?.type === CHECK_MSG) end(d.bad ?? []);
    };
    const t = setTimeout(() => end(['고친 값으로 게임을 켰더니 끝나지 않습니다. 0이나 아주 큰 값이 없는지 봐 주세요.']), timeoutMs);
    addEventListener('message', on);
    document.body.append(f);
  });
}
