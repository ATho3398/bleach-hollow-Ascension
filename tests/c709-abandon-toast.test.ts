// C.709 (마스터AW 2026-12-08 — 사용자 "여기다가 알람 띄우지마. 그리고 저거 한 2~3초만 보여주면 되지 지금 1분 넘게 저기 떠있음"):
// 이어 하지 못한 모험 안내 = 방 오른쪽 위(재화 칩 자리) 한 줄 삭제 → 다른 알림과 같은 자리 토스트 2.5초. 실패 정산 규칙은 그대로.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { uiSource } from './helpers/uiSource';
import { readSplit } from './helpers/splitSource';

const app = uiSource('app');
const room = readFileSync('src/ui/roomView.ts', 'utf8');

describe('이어 하지 못한 모험 안내', () => {
  it('토스트 2.5초 (창·방 한 줄 없음)', () => {
    expect(app).toContain('const ABANDON_TOAST_MS = 2500;');
    expect(app).toContain('showToast({ eyebrow: title, title: abandonNote(r) }, 0, ABANDON_TOAST_MS);');
    expect(app).not.toContain('resumeNote = abandonNote(active)');
  });
  it('방은 오른쪽 위 안내 줄(bha-room__note)을 그리지 않는다', () => {
    expect(room).not.toContain("el('p', 'bha-room__note', hd.resumeNote)");
  });
  it('실패 정산 규칙은 그대로 (새 버전·시한 초과 = 실패)', () => {
    const game = readSplit('src/game.ts');
    expect(game).toContain("r.balanceVersion !== BALANCE_VERSION ? 'version'");
  });
});
