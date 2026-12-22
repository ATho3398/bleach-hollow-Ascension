// 세이브 백업 화면 (Q-1, C.29): 설정에서 연다. 왼쪽 = 내보내기(파일·복사), 오른쪽 = 불러오기(파일·붙여넣기 → 확인 → 적용 후 새로고침).
// 검증·직렬화는 src/saveBackup.ts. 모든 조작은 버튼이라 위/아래/확정/취소로 할 수 있다 (붙여넣기 칸은 손가락 보조).
import { getFaction } from '../data/factions';
import type { SaveData } from '../game';
import {
  applyImport, BACKUP_REASON_TEXT, backupFileName, hasBackup, IMPORT_FAILURE_TEXT, loadRescueSlot, parseImport, RESCUE_REASON_TEXT, serializeSave, swapWithBackup, type ImportResult,
} from '../saveBackup';
import type { FullStorage } from '../engine/testMode';
import { formatPlayedAt, readBackupMeta, readRescues, slotKey } from '../saveSlots';
import { showToast } from './bha/nest';
import { button, el, info, mountApp, notice, panel, type NoticeKind } from './bha/dom';
import { lcdHead, lcdPageParts } from './bha/lcdpage';

type Status = { kind: NoticeKind; text: string } | null;
type Pending = Extract<ImportResult, { ok: true }>;

function storageOrNull(): Storage | null {
  try {
    return localStorage;
  } catch {
    return null;
  }
}

export interface BackupViewOptions {
  /** 대상 슬롯 (기본 1). 불러오기·되돌리기는 이 슬롯의 키에 쓴다 */
  slot?: number;
  /** true 면 내보내기 칸을 숨기고 불러오기만 (시작 화면의 [불러오기]) */
  importOnly?: boolean;
  /** 가져오기·되돌리기가 저장소에 반영된 뒤 부른다. 없으면 페이지를 새로 연다 */
  onApplied?: () => void;
  /** 앱이 쓰는 저장소 (테스트 모드 = 테스트 칸 저장소). 없으면 진짜 localStorage */
  storage?: Storage | FullStorage | null;
}

export function backupView(root: HTMLElement, current: SaveData | null, persist: () => void, opts: BackupViewOptions = {}): void {
  const slot = opts.slot ?? 1;
  const applied = () => {
    if (opts.onApplied) opts.onApplied();
    else location.reload();
  };
  const storage = opts.storage !== undefined ? opts.storage : storageOrNull();
  let status: Status = null;
  let pending: Pending | null = null;
  let done = false; // 되돌리기를 이미 했나
  /** 붙여넣기·복사를 손으로 해야 할 때 보이는 칸 */
  let manual: { mode: 'paste' | 'copy'; text: string } | null = null;

  /** 계정 바꾸기 백업(GDD 16-4, C.933) 목록을 보는 중 */
  let rescueOpen = false;

  const say = (kind: NoticeKind, text: string) => {
    status = { kind, text };
    render();
  };

  const download = () => {
    if (!current) return say('warn', '내보낼 세이브가 없습니다. 먼저 종족을 고르고 시작해야 합니다.');
    persist();
    const name = backupFileName(current);
    try {
      const url = URL.createObjectURL(new Blob([serializeSave(current)], { type: 'application/json' }));
      const a = el('a');
      a.href = url;
      a.download = name;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      say('good', `파일로 저장했다: ${name}`);
    } catch {
      say('danger', '파일 저장이 막혀 있습니다. [복사]를 써 보세요.');
    }
  };

  const copy = async () => {
    if (!current) return say('warn', '내보낼 세이브가 없습니다. 먼저 종족을 고르고 시작해야 합니다.');
    persist();
    const text = serializeSave(current);
    try {
      await navigator.clipboard.writeText(text);
      manual = null;
      say('good', '클립보드에 복사했습니다. 메모 등에 붙여넣어 보관하세요.');
    } catch {
      manual = { mode: 'copy', text };
      say('warn', '자동 복사가 막혀 있습니다. 아래 칸의 글을 직접 전체 선택해 복사하세요.');
    }
  };

  const consider = (text: string) => {
    const r = parseImport(text);
    manual = null;
    if (r.ok) {
      pending = r;
      status = null;
      render();
    } else {
      say('danger', IMPORT_FAILURE_TEXT[r.reason]);
    }
  };

  /** 계정 바꾸기 백업 목록: 까닭 · 시각 · 슬롯 · 요약 + [가져오기] → 가져오기와 같은 확인 칸 (덮어쓰기 전 세이브는 슬롯 백업에) */
  const rescueRows = () => (storage ? readRescues(storage).flatMap((r) => r.slots.map((x) => ({ r, x }))) : []);
  const rescuePanel = (): HTMLElement => {
    const p = panel({ title: '계정을 바꾸기 전 세이브' });
    for (const { r, x } of rescueRows()) {
      const got = loadRescueSlot(storage!, r.id, x);
      const what = got.ok ? `${getFaction(got.save.factionId).name} ${got.save.evolution.tierIndex + 1}단계 · 모험 ${got.save.runLog.runs.length}회` : IMPORT_FAILURE_TEXT[got.reason];
      const row = el('div', 'bha-backup__row');
      const b = button({ label: '가져오기', icon: 'i-deck', size: 'small', onClick: () => { if (!got.ok) return; rescueOpen = false; pending = got; status = null; render(); } });
      b.disabled = !got.ok;
      row.append(b, el('p', 'bha-faint', `${formatPlayedAt(r.at)} ${RESCUE_REASON_TEXT[r.reason]} · 슬롯 ${x.slot}${x.kind === 'backup' ? ' 백업' : ''} · ${what}`));
      p.append(row);
    }
    p.append(button({ label: '닫기', variant: 'ghost', size: 'small', onClick: () => { rescueOpen = false; render(); } }));
    return p;
  };

  const pickFile = () => {
    const input = el('input');
    input.type = 'file';
    input.accept = '.json,application/json,text/plain';
    input.onchange = async () => {
      const f = input.files?.[0];
      if (!f) return;
      try {
        consider(await f.text());
      } catch {
        say('danger', '파일을 읽지 못했습니다.');
      }
    };
    input.click();
  };

  const paste = async () => {
    try {
      consider(await navigator.clipboard.readText());
    } catch {
      manual = { mode: 'paste', text: '' };
      say('info', '자동 붙여넣기가 막혀 있습니다. 아래 칸에 직접 붙여넣고 [확인]을 누르세요.');
    }
  };

  const apply = () => {
    if (!pending) return;
    if (!storage || !applyImport(storage, pending.save, slot)) {
      pending = null;
      return say('danger', '저장 공간이 막혀 있어 가져오지 못했습니다. 현재 세이브는 그대로입니다.');
    }
    pending = null;
    applied(); // 바로 다시 연다 — 기다리는 사이 메모리의 옛 세이브가 저장돼 덮어쓰거나, 한 번 더 눌러 도로 맞바꾸지 않게
    showToast({ eyebrow: '세이브', title: '가져왔습니다', meta: '' }, 0, 2600);
  };

  const revert = () => {
    if (done) return;
    if (!storage || !swapWithBackup(storage, slot)) return say('danger', '되돌릴 백업이 없습니다.');
    done = true; // 두 번 누르면 도로 맞바뀐다
    applied();
    showToast({ eyebrow: '세이브', title: '이전 세이브로 되돌렸습니다', meta: '' }, 0, 2600);
  };

  const textArea = (): HTMLElement | null => {
    if (!manual) return null;
    const ta = el('textarea', 'bha-backup__text');
    ta.rows = 3;
    ta.value = manual.text;
    ta.readOnly = manual.mode === 'copy';
    ta.setAttribute('aria-label', manual.mode === 'copy' ? '복사할 세이브 글' : '붙여넣을 세이브 글');
    ta.addEventListener('focus', () => manual?.mode === 'copy' && ta.select());
    const wrap = el('div', 'bha-backup__manual');
    wrap.append(ta);
    if (manual.mode === 'paste') wrap.append(button({ label: '확인', icon: 'i-check', onClick: () => consider(ta.value) }));
    return wrap;
  };

  const confirmPanel = (p: Pending): HTMLElement => {
    const f = getFaction(p.save.factionId);
    const rows = [
      { label: '슬롯', value: `슬롯 ${slot}` },
      { label: '종족', value: f.name },
      { label: '단계', value: `${p.save.evolution.tierIndex + 1}단계 ${f.tierNames[p.save.evolution.tierIndex] ?? ''}` },
      { label: '모험', value: `${p.save.runLog.runs.length}회` },
      ...(p.migrated ? [{ label: '버전', value: '옛 버전 세이브 — 지금 버전에 맞춰 엽니다' }] : []),
    ];
    const occupied = !!storage?.getItem(slotKey(slot)); // 빈 슬롯이면 덮어쓸 것이 없다
    const act = el('div', 'bha-backup__row');
    act.append(
      button(occupied ? { label: '덮어쓰기', icon: 'i-check', variant: 'danger', onClick: apply } : { label: '불러오기', icon: 'i-check', variant: 'primary', onClick: apply }),
      button({ label: '취소', variant: 'ghost', onClick: () => { pending = null; render(); } }),
    );
    return panel({ title: '세이브 불러오기' }, info(rows), ...(occupied ? [notice('warn', '현재 세이브를 덮어씁니다. 덮어쓰기 전의 세이브는 한 번 보관되어 설정에서 되돌릴 수 있습니다.')] : [notice('info', `빈 슬롯 ${slot}에 넣습니다.`)]), act);
  };

  const render = () => {
    const exportP = panel({ title: '내보내기' });
    const row = el('div', 'bha-backup__row');
    row.append(button({ label: '파일로 저장', icon: 'i-deck', onClick: download }), button({ label: '복사', icon: 'i-deck', onClick: () => void copy() }));
    exportP.append(row, el('p', 'bha-faint', '세이브 전체를 파일이나 글로 보관합니다. 이 기기의 조작 설정은 담지 않습니다.'));
    if (manual?.mode === 'copy') exportP.append(textArea()!);

    let right: HTMLElement;
    if (pending) {
      right = confirmPanel(pending);
    } else if (rescueOpen) {
      right = rescuePanel();
    } else {
      right = panel({ title: '불러오기' });
      const r2 = el('div', 'bha-backup__row');
      r2.append(button({ label: '파일 선택', icon: 'i-deck', onClick: pickFile }), button({ label: '붙여넣기', icon: 'i-deck', onClick: () => void paste() }));
      right.append(r2, el('p', 'bha-faint', '덮어쓰기 전에 한 번 묻습니다. 더 새로운 버전이나 손상된 세이브는 열 수 없습니다.'));
      if (manual?.mode === 'paste') right.append(textArea()!);
    }

    const foot: Node[] = [];
    if (hasBackup(storage, slot)) {
      foot.push(button({ label: '이전 세이브로 되돌리기', icon: 'i-loop', onClick: revert }));
      // 자동 백업 (GDD 24-5): 언제 무엇 직전에 보관했는지
      const meta = readBackupMeta(storage, slot);
      if (meta) foot.push(el('p', 'bha-faint', `보관된 세이브: ${BACKUP_REASON_TEXT[meta.reason]} · ${formatPlayedAt(meta.at)}`));
    }
    const kept = rescueRows().length;
    if (kept > 0 && !rescueOpen && !pending) foot.push(button({ label: `계정을 바꾸기 전 세이브 ${kept}개`, icon: 'i-loop', onClick: () => { rescueOpen = true; status = null; render(); } }));
    if (status) foot.push(notice(status.kind, status.text));
    const head = lcdHead({ title: opts.importOnly ? '불러오기' : '세이브 백업', sub: opts.importOnly ? `슬롯 ${slot}에 넣습니다` : `슬롯 ${slot} · 내보내기 · 불러오기` });
    const p = opts.importOnly
      ? lcdPageParts({ cls: 'bha-backup-page', foot }, head, [right], [])
      : lcdPageParts({ cls: 'bha-backup-page', foot }, head, [exportP], [right]);
    mountApp(root, { cls: p.cls }, ...p.nodes);
  };
  render();
}
