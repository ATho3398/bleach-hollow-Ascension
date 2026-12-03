// 안정형 진화 (블리치 할로우 어센션 커스텀, 바스트로데 특수 진화 '안정형'(교감 100 · 한 번도 무너지지 않음) 전용 연출 — 모델 없이 화면 한 장):
// 어두운 바탕에 은색 실 한 가닥이 바람에 나풀거리다 → 양 끝이 당겨지며 '핑!' — 바탕이 새까매지고 실은 팽팽한 수평선으로, 떨림이 잦아들며 빛이 실을 타고 흐름.
// 화면 바탕을 이 이펙트가 직접 칠한다.
// 사용자 2026-12-01 피드백 "실도 너무 흐물텅거리고, 팽팽하게 당겨지는건 한 0.3초 티이잉 흔들리다가 그냥 일직선으로 있고, 빛만 반짝- 하는게 나을거같아.
//   그리고 흔들리는 시간도 너무 길고." → 나풀거림 작고 짧게(0.9초), 핑 뒤 0.3초만 떨고 일직선, 실 위로 반짝 한 번.
// 사용자 2026-12-03 피드백 "실 딱 일자로 되고, 반짝이 좀 더 강렬하게 보이고, 실 페이드아웃 말고, 실이 지평선 역할하면서 화면이 위아래로 열리면 좋을 듯?"
//   → 핑 순간 실은 바로 완전한 일직선(떨림은 실 위아래로 옅게 번지는 잔상으로만), 반짝은 크고 길게, 끝은 실을 지평선 삼아 검은 화면이 위아래로 열림.
// 사용자 2026-12-01 "걍 어두운 배경에, 은색 실 나풀거리다가, 핑!하면서 배경 검어지고, 실은 팽팽히 수평으로 당겨지는 식으로 해보자."
// 바탕 일렁임·점묘 = pixelfx weather/_lib.js field·sample·bayer (MIT, THIRD_PARTY_NOTICES.md).
import { fit, rng, hex, seg, ease, WHITE } from "../../core/index.js";
import { field, sample, bayer } from "../weather/_lib.js";

// 단계 시각(초): 나풀거림 0~0.9 · 당겨짐 0.9~1.05 · 핑 1.05(바로 일직선, 떨림 잔상 0.3초) · 반짝 1.45~1.95 · 위아래로 열림 2.05~2.55
const PULL = 0.9, PING = 1.05, BUZZ = 0.3, GLINT = 1.45, OPEN0 = 2.05, END = 2.55;

export const meta = {
  name: "안정형 진화",
  desc: "Stable evolution (custom): a silver thread drifts loose in the dark, snaps dead straight with a ping, a big glint flashes on it, and the dark opens up and down along it.",
  tags: ["custom", "evolve", "thread", "silver", "calm", "one-shot", "fullscreen"],
  size: [212, 98],
  origin: [106, 49],
  duration: END,
  loop: false,
  fps: 30,
  bg: "dark",
  options: {
    dark: ["#0b0e16", "#121724", "#1a2031", "#242b3f"], // 핑 전 어두운 바탕(일렁임) — 핑 뒤 새까만 바탕과 확실히 다르게
    silver: ["#3c424e", "#6c7584", "#a2abba", "#d4dae4", "#ffffff"], // 은실(그늘 → 반짝)
    seed: 6,
  },
};

/** 실의 높이 y(x): 핑 전엔 바람에 나풀(여러 물결이 흘러감), 당겨지며 물결이 줄고, 핑 뒤엔 수평선 + 잦아드는 떨림(현을 튕긴 정상파) */
function threadY(x, t) {
  if (t < PING) {
    const slack = 1 - ease.inCubic(seg(t, PULL, PING)); // 당겨질수록 0
    const gust = 1 + 0.35 * Math.sin(t * 1.7); // 바람 세기 출렁
    // 살짝 느슨한 실: 긴 물결 둘이 천천히 흘러감 (흐물거리지 않게 작게)
    const w = 4.5 * Math.sin(x * 0.024 - t * 2.0) + 1.6 * Math.sin(x * 0.055 + t * 2.7 + 1.1);
    return slack * (w + 2 * Math.sin(t * 1.3));
  }
  // 핑 뒤: 실 자체는 바로 완전한 일직선 (떨림은 아래 '떨림 잔상'으로만)
  return 0;
}

export function draw(p, t, o) {
  if (t >= END) return;
  const D = fit(o.dark, 4), S = fit(o.silver, 5), BLACK = hex("#000000"), F = field(o.seed, 128, 64);
  const after = t >= PING, ag = t - PING, open = ease.inOutCubic(seg(t, OPEN0, END));

  // ── 1. 바탕: 핑 전엔 어둡게 느리게 일렁이는 바람결(점묘), 핑 순간 새까맣게
  if (!after) {
    const dim = 1 - 0.6 * seg(t, PULL, PING); // 당겨질수록 바람결이 가라앉음
    p.shade(-106, -49, 106, 49, (x, y) => {
      const n = sample(F, x * 0.05 - t * 1.6 + 20, y * 0.09 + Math.sin(x * 0.02 + t) * 0.6) * 0.7 + sample(F, x * 0.12 - t * 3.2, y * 0.12 + 40) * 0.3;
      const k = Math.max(0, Math.min(3, 0.6 + (n - 0.3) * 3.6 * dim)), i = Math.floor(k);
      return D[Math.min(3, i + (k - i > bayer(x, y) ? 1 : 0))];
    });
  } else {
    // 핑 뒤 새까만 화면 — 끝에는 실(y 0)을 지평선 삼아 위아래로 열림: 가운데부터 비어 뒤 화면이 보임, 열린 가장자리에 은빛 테
    const gap = open * 52;
    if (gap < 0.5) p.rect(-106, -49, 212, 98, BLACK);
    else {
      p.rect(-106, -49, 212, 49 - gap, BLACK);
      p.rect(-106, gap, 212, 49 - gap, BLACK);
      if (gap < 49) {
        p.line(-106, -gap, 106, -gap, S[2]);
        p.line(-106, gap - 1, 106, gap - 1, S[2]);
      }
    }
  }

  // ── 2. 떠다니는 은빛 먼지 (바람 따라 흘러감) — 핑 순간 사라짐
  if (!after) {
    const r = rng(o.seed, 3);
    for (let k = 0; k < 26; k++) {
      const x0 = r.range(-120, 120), y0 = r.range(-45, 45), sp = r.range(18, 40), ph = r.next() * 6.3; // 난수 먼저
      const x = ((x0 + sp * t + 120) % 240) - 120, y = y0 + 4 * Math.sin(t * 2 + ph);
      const tw = 0.5 + 0.5 * Math.sin(t * 5 + ph);
      p.dot(x, y, tw > 0.8 ? S[2] : S[1], 0.4 + 0.5 * tw);
    }
  }

  // ── 3. 은실: 1px 선, 기울기에 따라 은빛 단계(물결 등성이가 반짝 — 비단 윤기), 바람에 흘러가는 반짝임
  //      핑 뒤엔 수평선 — 실을 따라 하얀 빛이 양 끝으로 내달리고(핑), 뒤에 은은한 빛줄기
  if (open < 0.85) {
    let prevX = -112, prevY = threadY(-112, t);
    for (let x = -111; x <= 112; x += 1) {
      const y = threadY(x, t), slope = y - prevY;
      let c;
      if (!after) {
        const sheen = Math.sin(x * 0.07 - t * 5.5); // 흘러가는 윤기
        c = slope < -0.6 && sheen > 0.3 ? S[4] : slope < -0.2 || sheen > 0.75 ? S[3] : slope > 0.6 ? S[1] : S[2];
      } else {
        c = ag < 0.1 || (t > GLINT && t < GLINT + 0.12) ? WHITE : S[3]; // 핑 순간·반짝 순간 실 전체가 하얗게 → 은빛 일직선
      }
      p.line(prevX, prevY, x, y, c);
      prevX = x;
      prevY = y;
    }
  }

  // ── 4. 떨림 잔상(핑 뒤 0.3초): 실은 곧은 채로, 위아래로 옅은 은빛 잔상이 빠르게 번졌다 잦아듦 — '티이잉'
  if (after && ag < BUZZ) {
    const k = 1 - ag / BUZZ, amp = Math.round(1 + 1.5 * k * Math.abs(Math.cos(ag * 90)));
    for (const d of [-amp, amp]) p.shade(-106, d - 0.5, 106, d + 0.5, (x, y) => (k * 0.45 * (1 - Math.abs(x) / 130) > bayer(x, y) ? S[1] : 0)); // 성기게, 가운데만
  }

  // ── 5. 반짝: 실 위 한 점에서 크게 번쩍 — 하얀 심 + 실을 따라 길게 뻗는 가로 빛 + 세로 빛 + 짧은 대각 빛 + 넓은 빛무리, 0.5초
  if (after) {
    const g = ease.outCubic(seg(t, GLINT, GLINT + 0.07)) * (1 - ease.inQuad(seg(t, GLINT + 0.12, GLINT + 0.5)));
    if (g > 0) {
      const gx = 18, L = 14 + 90 * g, V = 4 + 22 * g, Dg = 3 + 9 * g;
      p.glow(gx, 0, 16 + 34 * g, S[3], 0.85 * g);
      p.glow(gx, 0, 6 + 10 * g, WHITE, 0.9 * g);
      p.line(gx - L, 0, gx + L, 0, WHITE);
      p.line(gx - L * 0.6, -1, gx + L * 0.6, -1, S[4]);
      p.line(gx - L * 0.6, 1, gx + L * 0.6, 1, S[4]);
      p.line(gx, -V, gx, V, WHITE);
      p.line(gx - Dg, -Dg, gx + Dg, Dg, S[3]);
      p.line(gx - Dg, Dg, gx + Dg, -Dg, S[3]);
      p.circle(gx, 0, 1.2 + 1.6 * g, WHITE);
    }
  }

  // 실은 끝까지 지평선으로 남되, 다 열릴 즈음 옅어짐
  if (open > 0.85) p.line(-106, 0, 106, 0, S[2], 1 - (open - 0.85) / 0.15);
}
