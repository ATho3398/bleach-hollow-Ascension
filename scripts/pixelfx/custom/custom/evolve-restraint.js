// 절제형 진화 (블리치 할로우 어센션 커스텀, 바스트로데 특수 진화 '절제형'(흡수보다 놓아준 쪽) 전용 연출 — 모델 없이 화면 한 장): 검은 바탕에 잔잔한 수면을
// 잠깐 보여 주다가 → 물 한 방울이 '똑' 떨어지고 → 파장이 '솨악' 화면 끝까지 퍼짐 → 고요해지며 걷힘. 화면 바탕을 이 이펙트가 직접 칠한다.
// 사용자 2026-11-30 "절제형? 안정형? 그 흡수 안하는 진화체. 그건 검정 배경에 잔잔한 수면 있을 잠깐 보여주다가, 물 한방울 똑 떨어지고 파장이 솨악 퍼지면 좋겠네."
// 방울·파문은 pixelfx water/_lib.js bead·ring, 수면 점묘는 weather/_lib.js field·sample·bayer (MIT, THIRD_PARTY_NOTICES.md).
import { fit, rng, seg, ease, WHITE } from "../../core/index.js";
import { bead, ring } from "../water/_lib.js";
import { field, sample, bayer } from "../weather/_lib.js";

// 단계 시각(초): 잔잔한 수면 0~1.1 · 방울 떨어짐 1.1~1.5 · 똑 1.5 · 파장 1.5~3.1 · 고요 → 걷힘 3.2~3.7
const FALL0 = 1.1, HIT = 1.5, END = 3.7, FADE = 3.2;
const SURF = -12, SY = 0.32; // 수면 높이(원점 기준 y), 수면을 낮은 각도로 본 납작함

export const meta = {
  name: "절제형 진화",
  desc: "Restraint evolution (custom): a still black pool shimmers faintly; one drop falls, plinks, and its ripples sweep out across the whole screen, then stillness.",
  tags: ["custom", "evolve", "water", "drop", "ripple", "calm", "one-shot", "fullscreen"],
  size: [212, 98],
  origin: [106, 49],
  duration: END,
  loop: false,
  fps: 30,
  bg: "dark",
  // 물빛(가장 어두운 → 흰) — 검은 물에 차가운 푸른 빛만 조금 (water/_lib 와 같은 8단)
  options: { palette: ["#020306", "#060a12", "#0b1524", "#13243a", "#21405e", "#4f7ea6", "#a8cde6", "#ffffff"], seed: 4 },
};

export function draw(p, t, o) {
  if (t >= END) return;
  const C = fit(o.palette, 8), F = field(o.seed, 128, 64), BLACK = C[0];
  const out = seg(t, FADE, END);

  // ── 1. 검은 바탕 + 수면: 수평선 아래로 아주 옅은 물결 반짝임(점묘) — 파장이 지나간 자리는 잠깐 밝게 흔들림
  const wave = t >= HIT ? (t - HIT) * 95 : -1; // 맨 바깥 파장 반지름(px/초)
  p.shade(-106, -49, 106, 49, (x, y) => {
    if (y < SURF) return BLACK;
    const shimmer = sample(F, x * 0.18 + t * 2.2, (y - SURF) * 0.9 + t * 0.6);
    let k = (shimmer - 0.5) * 3.2 + (y - SURF) / 40; // 가까울수록 조금 더 보임 — 잔잔한 물결 반짝임
    if (wave > 0) {
      const dd = Math.hypot(x, (y - SURF) / SY), lag = wave - dd;
      if (lag > 0 && lag < 40) k += 1.2 * Math.sin(lag * 0.45) * (1 - lag / 40) * (1 - seg(t, HIT + 1.2, FADE)); // 지나간 파장 뒤 출렁임
    }
    k = Math.max(0, Math.min(3, k));
    const i = Math.floor(k), c = i + (k - i > bayer(x, y) ? 1 : 0);
    return c <= 0 ? BLACK : C[Math.min(4, c)];
  });
  // 수평선: 아주 가는 빛 한 줄 (끊어진 점선처럼)
  for (let x = -106; x < 106; x += 1) if (sample(F, x * 0.4 + t * 1.5, 3) > 0.52) p.px(x, SURF, C[3]);

  // ── 2. 물 한 방울: 위에서 가늘게 떨어짐 (꼬리) → 수면에 닿는 순간 작은 물기둥·튐
  const hitX = 0, hitY = SURF + 24; // 떨어지는 자리(수면 위, 화면 가운데 조금 아래)
  if (t >= FALL0 && t < HIT) {
    const u = ease.inQuad(seg(t, FALL0, HIT)), y = -55 + (hitY + 55) * u;
    bead(p, hitX, y, 0, 300 * (0.3 + u), 3, C);
  }
  if (t >= HIT) {
    const a = t - HIT;
    // 똑: 작은 물기둥이 솟았다 꺼짐 + 흰 반짝
    const col = Math.max(0, Math.sin(Math.min(1, a / 0.35) * Math.PI));
    if (col > 0) {
      for (let k = 0; k < Math.round(6 * col); k++) p.px(hitX, hitY - k, k > 4 * col ? WHITE : C[6]);
      p.glow(hitX, hitY - 2, 6, C[5], 0.5 * col);
    }
    const fl = 1 - seg(a, 0, 0.12);
    if (fl > 0) p.glow(hitX, hitY, 14, C[6], 0.6 * fl);
    // 튀는 작은 방울
    const r = rng(o.seed, 9);
    for (let k = 0; k < 8; k++) {
      const vx = r.range(-28, 28), vh = r.range(25, 55), life = (2 * vh) / 160;
      if (a > life) continue;
      const h = vh * a - 80 * a * a;
      bead(p, hitX + vx * a, hitY - Math.max(0, h), vx, -vh + 160 * a, 1, C);
    }
    // ── 3. 파장: 납작한 원 여러 겹이 화면 끝까지 '솨악' 퍼지며 옅어짐
    for (let j = 0; j < 6; j++) {
      const born = j * 0.16, ag = a - born;
      if (ag <= 0) continue;
      const rr = 3 + ag * (95 - j * 6), k = Math.max(0, 1 - ag / (1.6 - j * 0.08)) * (1 - j * 0.1);
      ring(p, hitX, hitY, rr, SY, k, C, { n: 2, gap: 3, hot: ag < 0.15, glint: j === 0 ? k : 0, seed: j + 1, wob: 0.6 });
    }
  }

  // ── 4. 걷힘: 점묘로 검게
  if (out > 0) p.shade(-106, -49, 106, 49, (x, y) => (ease.inQuad(out) > bayer(x, y) ? BLACK : 0));
}
