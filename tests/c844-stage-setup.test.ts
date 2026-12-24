// C.844 (GDD 6-2 v6.559, C.839 후속 — 마스터AW): 스테이지 창 가운데 = 정보 + 가져갈 타일 칸 5개 | 자동 진행 설정 칸, 아래 줄 [닫기][자동 진행][출발]
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { uiSource } from './helpers/uiSource';

const read = (p: string): string => readFileSync(p, 'utf8');

describe('C.844 스테이지 창 설정 칸', () => {
  it('창 = 타일 칸(tileSlots) + 자동 진행 설정 칸(autoPanel) · [타일 배치] 버튼 없음 · [자동 진행] = 바로 출발 · [닫기] = 기본 버튼 틀', () => {
    const cm = read('src/ui/departWindow.ts'); // 출발 창 틀을 챕터 맵에서 나눔
    expect(cm).toContain('tileSlots({ factionId: faction.id, deck: d.deck, picked: tilesOff ? [] : d.picked, locked: d.tilesLocked || tilesOff, ...(lockText ? { lockText } : {}) })'); // C.896 잠김 바 문구 · C.900 이벤트 칸 없는 스테이지 = 잠금
    expect(cm).toContain('body.append(left, d.autoPanel());');
    expect(cm).toContain('tiles: false,');
    expect(cm).toContain('onAutoStart: (goNow) => goNow(),');
    expect(cm).toContain("const shut = button({ label: '닫기', icon: 'i-close', size: 'lg', onClick: close });");
    expect(cm).not.toContain("label: '닫기', variant: 'ghost', size: 'lg'");
  });
  it('타일 칸 = picksMax 고정 칸 · 빈 칸 + · 누르면 고르기 창 · 잠김 = 가로 바 하나 + 자물쇠 + \'…후 해금\' (C.896)', () => {
    const ts = read('src/ui/bha/tileSlots.ts');
    expect(ts).toContain('Array.from({ length: max }, (_, i) => slot(o.picked[i], i))');
    expect(ts).toContain("el('span', 'bha-tslots__plus', '+')");
    expect(ts).toContain('openTilePick({');
    expect(ts).toContain("const bar = el('div', 'bha-tslots__lock');");
    expect(ts).toContain("bar.append(icon('i-lock', 'sm'), el('span', 'bha-autorun__locktext', o.lockText ?? '잠김'));");
    expect(uiSource('app')).toContain('tilesLockText: featureUnlockText(BALANCE.provisional.unlocks.tiles)');
  });
  it('자동 진행 설정 칸 = 설정 창과 같은 항목, 바꾸는 즉시 저장 · 잠김 = 같은 자리 흐림(inert)', () => {
    const av = read('src/ui/autoAbsorbView.ts');
    expect(av).toContain('export function autoRunPanel(');
    expect(av).toContain("switchLine('자동 블록', save.autoBlocks !== false, (on) => { if (locked) return; save.autoBlocks = on; onSaved(); });");
    expect(av).toContain('for (const c of [head, elGroup, stGroup]) c.inert = true;'); // C.847 잠김 = 네모 판 + 자물쇠(흐림 아님)
    expect(uiSource('app')).toContain('autoPanel: () => autoRunPanel(faction, s, persist, autoLocked ?');
  });
  it('CSS: 토큰만 · 두 칸 같은 비율 · 타일 칸 40 고정', () => {
    const css = read('src/ui/bha/chapterMap.css');
    expect(css).toContain('.bha-chmap__pbody { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);');
    expect(css).toContain('.bha-tslots__row { display: grid; grid-template-columns: repeat(5, 40px);');
    const c844 = css.slice(css.indexOf('/* C.844 가운데'));
    expect(c844).not.toMatch(/#[0-9a-f]{3,6}\b|rgb\(/i);
  });
  it('화면 증명: 호로·사신 — 스테이지·설정 바꿈·타일 0→3·다시 열기에서 버튼·타일 칸·설정 칸 rect 한 값, 넘침·스크롤 없음, 설정 유지', () => {
    type R = { stages: { autoBlocks: string }[]; sameRects: boolean; sameSlots: boolean; sameAutoPanel: boolean; after: { overflow: boolean[]; picked: string; contentScroll: boolean; pageScroll: boolean; labels: string[] }; reopen: { picked: string; autoBlocks: string }; afterGo: string };
    const p = JSON.parse(read('docs/captures/c844/proof.json')) as { errors: string[]; runs: Record<string, R> };
    expect(p.errors).toEqual([]);
    for (const fid of ['hollow', 'shinigami']) {
      const r = p.runs[fid]!;
      expect(r.sameRects && r.sameSlots && r.sameAutoPanel).toBe(true);
      expect(r.after.overflow).toEqual([false, false, false]);
      expect(r.after.contentScroll).toBe(false);
      expect(r.after.pageScroll).toBe(false);
      expect(r.after.picked).toBe('3');
      expect(r.reopen.picked).toBe('3');
      expect(r.afterGo).toContain('bha-exp');
    }
    expect(p.runs.hollow!.reopen.autoBlocks).toBe('false'); // 1-2 에서 끈 자동 블록이 다른 스테이지 창에도
  });
});
