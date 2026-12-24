// C.722: ① 적 미니 얼굴 = 얼굴(가면) 전체 — faceCrop 은 그림 원본 기준, 도감 배율을 또 곱하지 않는다(옛: 3.3~5배라 가면 한 조각)
// 사용자 2026-12-08 "미니 페이스온 장난치냐. 얼굴 전체가 보여야지. 얼굴은커녕 가면 일부만 보이잖아"
// ② 스테이지 창 첫 클리어 보상 받은 칸 = 칸 위 어두운 덮개 + 가운데 '수령' (칸 밖 '받음' 배지 삭제) — 사용자 "그냥 영옥 위치 위에 마스크 씌우고 '수령' 써 놓으면 되지"
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ENEMIES } from '../src/data/enemies';
import { FACE_CROP_DEFAULT, faceCropFrame } from '../src/ui/enemyFace';

const src = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('적 미니 얼굴 (C.722)', () => {
  it('얼굴 칸 확대 = 데이터 zoom 그대로(도감 배율을 곱하지 않음) · 모든 적 5배 이하(작은 그림 길리안 4.5)', () => {
    for (const e of ENEMIES) {
      const f = faceCropFrame(e.id);
      expect(f.zoom).toBe(Math.max(1, e.faceCrop?.zoom ?? FACE_CROP_DEFAULT.zoom));
      expect(f.zoom).toBeLessThanOrEqual(5);
      // 칸이 그림 밖으로 나가지 않는다
      expect(f.cx).toBeGreaterThanOrEqual(0.5 / f.zoom - 1e-9);
      expect(f.cx).toBeLessThanOrEqual(1 - 0.5 / f.zoom + 1e-9);
      expect(f.cy).toBeGreaterThanOrEqual(0.5 / f.zoom - 1e-9);
      expect(f.cy).toBeLessThanOrEqual(1 - 0.5 / f.zoom + 1e-9);
    }
  });
  it('enemyFaceBox 는 art.scale 을 넘기지 않는다', () => {
    expect(src('src/ui/enemyFace.ts')).toContain('faceImg(art.src, faceCropFrame(enemyId))');
  });
});

describe('받은 보상 칸 = 덮개 + 수령 (C.722)', () => {
  it('rewardGrid taken 옵션 = 칸마다 .bha-rewards__taken 글자', () => {
    const g = src('src/ui/bha/rewardGrid.ts');
    expect(g).toContain("cell.append(el('span', 'bha-rewards__taken', o.taken))");
    expect(src('src/ui/bha/rewards.css')).toMatch(/\.bha-rewards__taken \{[^}]*position: absolute; inset: 0;[^}]*var\(--bha-scrim\)/);
  });
  it('스테이지 창: 받았으면 taken: 수령 · 칸 밖 받음 배지 없음', () => {
    const all = src('src/ui/chapterMapView.ts');
    const v = all.slice(all.indexOf('function paintPanel'), all.indexOf('const strip ='));  // 스테이지 창 칸만 (C.845 무한 모험 창 = 첫 깸 영옥이라 수령 덮개 씀)
    expect(v).not.toContain("taken: '수령'"); // C.840: 영옥 = 클리어마다 1개(다시 깨도) — 스테이지 창 수령 덮개 없음 (공용 taken 덮개는 다른 창이 쓴다)
    expect(v).not.toContain('bha-chmap__taken');
    expect(src('src/ui/bha/chapterMap.css')).not.toContain('bha-chmap__taken');
  });
});
