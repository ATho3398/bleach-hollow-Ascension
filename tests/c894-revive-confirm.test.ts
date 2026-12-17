// C.894 부활 확인 창 (GDD 3-6·14절 v6.605 — 사용자 2026-12-17 "남는것을 대체 왜 알려줘야하는데?? … 이런식으로 쓰면 되잖니.")
// 첫 줄 = 사망 이유(런 로그 → 종족 문구 deathReasons) · '부활하시겠습니까?' · 소제목 '패널티' + 퇴화·노력치 n% 2줄. 남는 것·배부름/컨디션·환생 비교 줄 삭제
// 실제 창 글자는 scripts/c894-revive.cjs (docs/captures/c894/dialog.json — PC·폰 × 사망 이유 2가지)
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { getFaction } from '../src/data/factions';
import { absenceOf, deathReasonOf, newSaveData } from '../src/game';
import { reviveEvLossOf } from '../src/engine/nest';
import { DEATH_REASONS } from '../src/engine/faction';
import { reviveReasonText } from '../src/ui/roomView';
import type { RunLog, VitalRecord } from '../src/engine/runLog';

const H = 3_600_000;
const death = (extra: Partial<VitalRecord> = {}): VitalRecord => ({ at: 1, factionId: 'hollow', kind: 'death', bond: 0, ...extra });
const log = (vitals: VitalRecord[], runs: { runId: number; endReason: string }[] = []) => ({ vitals, runs } as unknown as Pick<RunLog, 'vitals' | 'runs'>);

describe('C.894 사망 이유 (런 로그에서)', () => {
  it('경로별 이유: 빈사 시간 초과 · 원정 밖 전투 패배 · 원정 전투 패배 · 탈진 · 이어 하지 못한 모험', () => {
    expect(deathReasonOf(log([death({ hours: 30 })]))).toBe('time');
    expect(deathReasonOf(log([death()]))).toBe('time'); // 켜 둔 동안·귀환 때 빈사 시간이 다 됨
    for (const where of ['tower', 'rank', 'ascension']) expect(deathReasonOf(log([death({ cause: 'defeat', where })]))).toBe('hp');
    expect(deathReasonOf(log([death({ cause: 'defeat', runId: 3 })], [{ runId: 3, endReason: 'battle-lost' }]))).toBe('hp');
    expect(deathReasonOf(log([death({ cause: 'defeat', runId: 4 })], [{ runId: 4, endReason: 'exhausted' }]))).toBe('exhausted');
    expect(deathReasonOf(log([death({ cause: 'defeat', runId: 5 })], [{ runId: 5, endReason: 'abandoned' }]))).toBe('abandoned');
  });
  it('기록 없음(옛 세이브)·부활 뒤 = null → "사망했습니다."', () => {
    expect(deathReasonOf(log([]))).toBeNull();
    expect(deathReasonOf(log([death(), { ...death(), kind: 'revive' }]))).toBeNull();
    const f = getFaction('hollow');
    expect(reviveReasonText({ runLog: log([]) as RunLog }, f)).toBe('사망했습니다.');
  });
  it('실제 흐름: 미접속으로 빈사 시간이 다 되면 = 시간 초과 문장', () => {
    const t = newSaveData('shinigami', 0);
    t.help.guides = {};
    t.lastSeenAt = 0;
    absenceOf(t, 72 * H);
    expect(t.nest.dead).toBe(true);
    expect(reviveReasonText(t, getFaction('shinigami'))).toBe('빈사 상태로 시간이 너무 오래 지나 사망했습니다.');
  });
  it('종족 문구: 두 종족 모두 이유마다 합니다체 문장', () => {
    for (const id of ['hollow', 'shinigami']) {
      const d = getFaction(id).deathReasons;
      for (const k of [...DEATH_REASONS, 'unknown'] as const) expect(d[k], `${id} ${k}`).toMatch(/사망했습니다\.$/);
      expect(d.time).toBe('빈사 상태로 시간이 너무 오래 지나 사망했습니다.');
      expect(d.hp).toBe('빈사 상태로 체력이 0이 되어 사망했습니다.');
    }
  });
});

describe('C.894 부활 확인 창 모양', () => {
  const room = readFileSync('src/ui/roomView.ts', 'utf8');
  const shown = JSON.parse(readFileSync('docs/captures/c894/dialog.json', 'utf8')) as Record<string, { title: string; body: string; label: string; lines: string[]; buttons: string[]; focus: string; allVisible: boolean; inside: boolean }>;
  it('교감별 노력치 감소 %: 50 · 40 · 30', () => {
    expect([0, 49, 50, 79, 80, 100].map((b) => Math.round(reviveEvLossOf(b) * 100))).toEqual([50, 50, 40, 40, 30, 30]);
    expect(room).toContain('`노력치 ${Math.round(reviveEvLossOf(save.nest.bond) * 100)}%가 감소됩니다(노력치 상한은 유지됩니다)`');
  });
  it('실제 창: 이유 → 부활하시겠습니까? → 패널티 2줄, 버튼 [아니요][부활] 기본 아니요', () => {
    expect(shown['time-pc']!.title).toBe('빈사 상태로 시간이 너무 오래 지나 사망했습니다.');
    expect(shown['hp-phone']!.title).toBe('빈사 상태로 체력이 0이 되어 사망했습니다.');
    for (const [k, d] of Object.entries(shown)) {
      expect(d.body, k).toBe('부활하시겠습니까?');
      expect(d.label, k).toBe('패널티');
      expect(d.lines, k).toEqual(['1단계 진화체로 퇴화합니다.', `노력치 ${k.startsWith('hp') ? 40 : 50}%가 감소됩니다(노력치 상한은 유지됩니다)`]);
      expect(d.buttons, k).toEqual(['아니요', '부활']);
      expect(d.focus, k).toBe('아니요');
      expect(d.allVisible && d.inside, k).toBe(true);
    }
  });
  it('삭제된 줄: 남는 것 · 배부름/컨디션 시작값 · 환생 비교 · 옛 제목', () => {
    for (const gone of ['스킨은 그대로', '컨디션은(는) 시작값', '보상·횟수 없음', "title: '부활한다'", '진화 초기화', '교감 ${Math.round(n.bond)} 기준']) expect(room, gone).not.toContain(gone);
    expect(room).toContain("confirmDialog({ title: reviveReasonText(save, faction), body: '부활하시겠습니까?', content: revivePenalty(save), yes: '부활', no: '아니요', danger: true,");
  });
});
