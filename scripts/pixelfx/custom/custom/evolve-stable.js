// 안정형 진화 (블리치 할로우 어센션 커스텀, 바스트로데 특수 진화 '안정형'(교감 100 · 한 번도 무너지지 않음) 전용 연출 — 모델 없이 화면 한 장):
// 어두운 바탕에 은색 실 한 가닥이 바람에 나풀거리다 → 양 끝이 당겨지며 '핑!' — 바탕이 새까매지고 실은 팽팽한 수평선으로, 떨림이 잦아들며 빛이 실을 타고 흐름.
// 화면 바탕을 이 이펙트가 직접 칠한다.
// 사용자 2026-12-01 "걍 어두운 배경에, 은색 실 나풀거리다가, 핑!하면서 배경 검어지고, 실은 팽팽히 수평으로 당겨지는 식으로 해보자."
// 바탕 일렁임·점묘 = pixelfx weather/_lib.js field·sample·bayer (MIT, THIRD_PARTY_NOTICES.md).
import { fit, rng, hex, seg, ease, WHITE } from "../../core/index.js";
import { field, sample, bayer } from "../weather/_lib.js";

// 단계 시각(초): 나풀거림 0~1.45 · 당겨짐 1.45~1.7 · 핑 1.7 · 떨림 잦아듦 1.7~2.6 · 빛이 실을 타고 흐름 2.3~3.1 · 걷힘 3.1~3.5
const PULL = 1.45, PING = 1.7, GLIDE0 = 2.3, GLIDE1 = 3.1, END = 3.5;

export const meta = {
  name: "안정형 진화",
  desc: "Stable evolution (custom): a silver thread flutters loose in the dark, then snaps taut with a ping; the screen goes black and the thread hums, a dead-level line.",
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
    // 길고 느린 물결이 바람 방향으로 흘러가고, 짧은 물결이 그 위를 살랑 — 각지지 않게 긴 물결 위주
    const w =
      12 * Math.sin(x * 0.028 - t * 2.2) +
      6 * Math.sin(x * 0.062 + t * 3.1 + 1.1) +
      2 * Math.sin(x * 0.13 - t * 5.0 + 2.3);
    return slack * (w * gust + 5 * Math.sin(t * 1.1));
  }
  const ag = t - PING, u = (x + 112) / 224;
  return (
    3.2 * Math.exp(-ag * 4.5) * Math.sin(Math.PI * u * 3) * Math.cos(ag * 62) +
    1.2 * Math.exp(-ag * 7) * Math.sin(Math.PI * u * 7) * Math.cos(ag * 140)
  );
}

export function draw(p, t, o) {
  if (t >= END) return;
  const D = fit(o.dark, 4), S = fit(o.silver, 5), BLACK = hex("#000000"), F = field(o.seed, 128, 64);
  const after = t >= PING, ag = t - PING, out = seg(t, GLIDE1, END);

  // ── 1. 바탕: 핑 전엔 어둡게 느리게 일렁이는 바람결(점묘), 핑 순간 새까맣게
  if (!after) {
    const dim = 1 - 0.6 * seg(t, PULL, PING); // 당겨질수록 바람결이 가라앉음
    p.shade(-106, -49, 106, 49, (x, y) => {
      const n = sample(F, x * 0.05 - t * 1.6 + 20, y * 0.09 + Math.sin(x * 0.02 + t) * 0.6) * 0.7 + sample(F, x * 0.12 - t * 3.2, y * 0.12 + 40) * 0.3;
      const k = Math.max(0, Math.min(3, 0.6 + (n - 0.3) * 3.6 * dim)), i = Math.floor(k);
      return D[Math.min(3, i + (k - i > bayer(x, y) ? 1 : 0))];
    });
  } else p.rect(-106, -49, 212, 98, BLACK);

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
  let prevX = -112, prevY = threadY(-112, t);
  for (let x = -111; x <= 112; x += 1) {
    const y = threadY(x, t), slope = y - prevY;
    let c;
    if (!after) {
      const sheen = Math.sin(x * 0.07 - t * 5.5); // 흘러가는 윤기
      c = slope < -0.6 && sheen > 0.3 ? S[4] : slope < -0.2 || sheen > 0.75 ? S[3] : slope > 0.6 ? S[1] : S[2];
    } else {
      const run = Math.abs(x) - ag * 520; // 핑 순간 가운데에서 양 끝으로 달리는 빛
      const glide = t > GLIDE0 && t < GLIDE1 ? Math.abs(x - (-120 + 240 * ease.inOutSine(seg(t, GLIDE0, GLIDE1)))) < 9 : false;
      c = run > -14 && run < 0 ? WHITE : glide ? WHITE : Math.abs(slope) > 0.35 ? S[2] : S[3];
    }
    p.line(prevX, prevY, x, y, c);
    prevX = x;
    prevY = y;
  }

  // ── 4. 핑: 가운데 번쩍(가로로 긴 빛 + 짧은 세로 빛) + 실 둘레 빛, 위아래로 퍼지는 가는 울림선 두 줄
  if (after) {
    const fl = 1 - seg(ag, 0, 0.35);
    if (fl > 0) {
      p.glow(0, 0, 40 * fl + 6, S[3], 0.7 * fl);
      const L = 30 + 70 * ease.outCubic(seg(ag, 0, 0.12));
      p.line(-L, 0, L, 0, WHITE);
      p.line(0, -10 * fl, 0, 10 * fl, WHITE);
    }
    const hum = 1 - seg(ag, 0, 0.7); // 울림: 수평선 위아래로 벌어지며 옅어짐
    if (hum > 0) {
      const d = 2 + 26 * ease.outCubic(seg(ag, 0, 0.7));
      p.shade(-106, -d - 1, 106, d + 1, (x, y) => (Math.abs(Math.abs(y) - d) < 0.6 && hum * (1 - Math.abs(x) / 130) > bayer(x, y) ? S[1] : 0));
    }
    // 실 둘레 은은한 빛 (계속)
    p.shade(-106, -2, 106, 2, (x, y) => (y !== 0 && 0.35 * (1 - Math.abs(x) / 150) > bayer(x, y) ? S[0] : 0));
  }

  // ── 5. 걷힘: 점묘로 검게 (다음 = 새 진화체)
  if (out > 0) p.shade(-106, -49, 106, 49, (x, y) => (ease.inQuad(out) > bayer(x, y) ? BLACK : 0));
}
