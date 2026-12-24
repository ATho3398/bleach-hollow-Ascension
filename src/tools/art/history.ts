// 그림 교체 기록 (C.978): 보관 폴더(docs/design/user-art/studio)에서 예전 그림을 읽는다. 열쇠 없이도 읽히지만 한 시간 60번이라 누를 때만 읽는다.
import { ARCHIVE_DIR, historyOf, type HistoryEntry } from '../../studio/plan';
import { button, el } from '../../ui/bha/dom';
import { readKey } from '../shared/key';
import { Repo, repoErrorText } from '../shared/repo';

export interface OldPic { bytes: Uint8Array; ext: 'png' | 'webp'; label: string }
const SHOW = 12;
let kept: { at: number; files: Record<string, string> } | null = null;

/** 보관 폴더 목록 (1분 동안 다시 안 읽는다) */
export async function archiveFiles(): Promise<Record<string, string>> {
  if (!kept || Date.now() - kept.at > 60_000) kept = { at: Date.now(), files: await new Repo(readKey()).dir(ARCHIVE_DIR) };
  return kept.files;
}
/** 이 그림의 기록 줄들. 고르면 onPick */
export function historyList(stem: string, onPick: (p: OldPic) => void, onRead?: (list: HistoryEntry[]) => void): HTMLElement {
  const box = el('div', 'bha-studio-hist');
  box.append(el('p', 'bha-pt-note', '기록을 읽는 중입니다.'));
  const repo = new Repo(readKey());
  void archiveFiles().then((files) => {
    const all = historyOf(stem, files);
    onRead?.(all);
    box.replaceChildren(...(all.length ? [] : [el('p', 'bha-pt-note', '아직 이 툴로 바꾼 적이 없는 그림입니다.')]));
    for (const e of all.slice(0, SHOW)) {
      const row = el('div', 'bha-studio-hrow');
      row.dataset.hist = e.name;
      const ext = e.name.endsWith('.webp') ? 'webp' : 'png';
      const thumb = el('span', 'bha-studio-fit bha-studio-fit--thumb');
      const use = button({ label: '이 그림 쓰기', size: 'small' });
      use.disabled = true;
      row.append(thumb, el('span', 'bha-studio-hrow__t', e.label), use);
      box.append(row);
      void repo.blob(e.sha).then((bytes) => {
        const img = el('img', 'bha-pt-oldpic');
        img.alt = '';
        img.src = URL.createObjectURL(new Blob([bytes as BlobPart], { type: `image/${ext}` }));
        thumb.append(img);
        use.disabled = false;
        use.onclick = () => onPick({ bytes, ext, label: e.label });
      }).catch((err: unknown) => thumb.replaceWith(el('span', 'bha-pt-note', repoErrorText(err, readKey()))));
    }
  }).catch((err: unknown) => box.replaceChildren(el('p', 'bha-pt-note', repoErrorText(err, readKey()))));
  return box;
}

/** 창을 띄워 예전 그림 하나를 고른다 (취소 = null) */
export function pickOldPic(stem: string, name: string): Promise<OldPic | null> {
  return new Promise((done) => {
    const d = el('dialog', 'bha-pt-dialog');
    const end = (p: OldPic | null): void => { d.close(); d.remove(); done(p); };
    const r = el('div', 'bha-pt-row');
    r.append(button({ label: '닫기', onClick: () => end(null) }));
    d.append(el('h2', 'bha-pt-h2', `${name} — 예전 그림`), historyList(stem, end), r);
    d.oncancel = (e) => { e.preventDefault(); end(null); };
    document.body.append(d);
    d.showModal();
  });
}
