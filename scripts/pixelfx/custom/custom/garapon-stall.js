// 가라퐁 가판대 배경 (블리치 할로우 어센션 커스텀): custom/garapon 과 같은 45도 각도의 상점 가판대 구석.
// 뒤 두 벽(나무 판자) + 줄무늬 차양 + 경품 선반(상자·캡슐) + 붉은 등롱, 기계가 올라앉는 판매대 윗면.
// 사용자 2026-12-21 "배경도 넣어줄래? 상점 가판대배경". 그림 1장(정지) — 기준점 = 가라퐁 시트의 기준점(바닥판 가운데)과 같은 자리.
import { hex, clamp, rand, mix } from "../../core/index.js";
import { K, proj, lam, box, bar, faceN, woodC, M, metalC, IsoRenderer } from "./_iso.js";

export const meta = {
  name: "Garapon stall",
  desc: "Backdrop for the garapon: a corner of a market stall at 45 degrees with striped awnings, prize shelves, red lanterns and a wooden counter.",
  tags: ["custom", "gacha", "background", "loop"],
  size: [192, 144],
  origin: [86, 100],
  duration: 1 / 30,
  loop: true,
  fps: 30,
  bg: "sky",
  options: {
    palette: ["#1c1614", "#2a1f1b", "#3a2a22", "#4b352a", "#5e4130", "#704d35", "#835a3b", "#966843", "#a8774c", "#b98756", "#c99862", "#d8aa70"],
    awning: ["#5a1420", "#8a1e2c", "#b8323a", "#e8dcc4", "#f6eedc"],
    seed: 1,
  },
};

const RED = ["#3a0c10", "#6a1418", "#a0201e", "#d63a2a", "#ff7a4a", "#ffc890"].map(hex);
const GOODS = [
  ["#1e2a52", "#2e4a8a", "#4a72c0", "#86aee8"],
  ["#1e4a2a", "#2e7a3e", "#4aa85a", "#94dc8e"],
  ["#5a3a10", "#9a6a18", "#d4a02a", "#f6dc7a"],
  ["#4a1a4a", "#7a2e7a", "#ac50aa", "#e09ae0"],
  ["#5a1a1a", "#9a2e2a", "#d0503e", "#f4a08a"],
].map((g) => g.map(hex));
const R3 = new IsoRenderer([-86, 106], [-100, 44]);

// 벽 끝 좌표 (기계 좌표)
const WA = -40, WB = -40; // 벽 A = p 가 WA 인 면(왼쪽 뒤), 벽 B = s 가 WB 인 면(오른쪽 뒤)
const TOP = -98, CNT = 30; // 벽 꼭대기 q, 판매대 높이

function scene(C, AW) {
  const objs = [];
  const add = (planes, c, rad, shade) => objs.push({ planes, c, rad, shade });
  // 판매대 (윗면 q = 0)
  const counter = box(-44, 96, 0, CNT, -44, 72);
  add(counter, [26, 15, 14], 140, (P, k) => {
    const l = lam(faceN(counter, k));
    if (k === 3) { // 윗면: 넓은 판자
      const pl = Math.floor((P[2] + 60) / 9), ip = P[2] + 60 - pl * 9;
      return ip < 0.9 ? woodC(C, l, 2, 4.6) : woodC(C, l, rand(pl, Math.floor(P[0] / 7), 3) < 0.2 ? 1 : 0, 4.6);
    }
    return woodC(C, l, 0, 3.6);
  });
  // 뒤 벽 두 면: 세로 판자
  const wallA = box(WA - 4, WA, TOP, CNT, WB - 4, 72);
  add(wallA, [WA - 2, -30, 10], 140, (P, k) => {
    const l = lam(faceN(wallA, k)), pl = Math.floor((P[2] + 60) / 7), ip = P[2] + 60 - pl * 7;
    return ip < 0.9 ? C[1] : woodC(C, l, rand(pl, Math.floor(P[1] / 9), 5) < 0.25 ? 1 : 0, 2.8);
  });
  const wallB = box(WA - 4, 96, TOP, CNT, WB - 4, WB);
  add(wallB, [26, -30, WB - 2], 140, (P, k) => {
    const l = lam(faceN(wallB, k)), pl = Math.floor((P[0] + 60) / 7), ip = P[0] + 60 - pl * 7;
    return ip < 0.9 ? C[1] : woodC(C, l, rand(pl, Math.floor(P[1] / 9), 6) < 0.25 ? 1 : 0, 2.6);
  });
  // 줄무늬 차양: 벽 꼭대기에서 앞으로 비스듬히
  const stripe = (u, l, low) => {
    const red = Math.floor((u + 60) / 6) % 2 === 0, c = red ? AW[clamp(Math.round(1.4 + l * 1.4), 0, 2)] : AW[clamp(Math.round(3.4 + l * 1.2), 3, 4)];
    return low ? mix(c, hex("#1c1614"), 0.35) : c;
  };
  const awA = bar([WA, TOP + 6, 14], [WA + 14, TOP + 16, 14], 1.6, 120);
  add(awA, [WA + 7, TOP + 11, 14], 90, (P, k) => stripe(P[2], lam(faceN(awA, k)), P[0] > WA + 12.5));
  const awB = bar([28, TOP + 6, WB], [28, TOP + 16, WB + 14], 140, 1.6);
  add(awB, [28, TOP + 11, WB + 7], 100, (P, k) => stripe(P[0], lam(faceN(awB, k)), P[2] > WB + 12.5));
  // 선반 두 단 + 경품
  const goods = (shelfQ, along, fixed, alongA) => {
    for (let i = 0; i < 7; i++) {
      const u = alongA + 4 + i * 12 + rand(i, shelfQ, 3) * 3, G = GOODS[Math.floor(rand(i, shelfQ, 7) * GOODS.length)];
      const big = rand(i, shelfQ, 9) < 0.5, h = big ? 9 : 6, w = big ? 7 : 5;
      if (rand(i, shelfQ, 11) < 0.35) {
        // 캡슐(위 반 = 색, 아래 반 = 흰)
        const c = along === "s" ? [fixed + 4, shelfQ - 3.2, u] : [u, shelfQ - 3.2, fixed + 4];
        objs.push({
          sphere: [c[0], c[1], c[2], 3.2], sq: 0, c, rad: 5,
          shade(P) {
            const n = [(P[0] - c[0]) / 3.2, (P[1] - c[1]) / 3.2, (P[2] - c[2]) / 3.2], l = lam(n);
            if (Math.abs(n[1]) < 0.12) return M[2];
            return n[1] < 0 ? G[clamp(Math.round(1.6 + l * 1.6), 0, 3)] : M[clamp(Math.round(3.6 + l * 2), 2, 6)];
          },
        });
        continue;
      }
      const pl = along === "s" ? box(fixed + 1, fixed + 1 + w, shelfQ - h, shelfQ, u - w / 2, u + w / 2) : box(u - w / 2, u + w / 2, shelfQ - h, shelfQ, fixed + 1, fixed + 1 + w);
      const cc = along === "s" ? [fixed + 4, shelfQ - h / 2, u] : [u, shelfQ - h / 2, fixed + 4];
      add(pl, cc, 9, (P, k) => {
        const l = lam(faceN(pl, k)), band = Math.abs(P[1] - (shelfQ - h * 0.55)) < 0.8;
        return band ? G[3] : G[clamp(Math.round(1.5 + l * 1.6), 0, 3)];
      });
    }
  };
  for (const q of [-66, -38]) {
    const shA = box(WA, WA + 9, q, q + 1.6, WB, 72);
    add(shA, [WA + 4, q, 14], 90, (P, k) => woodC(C, lam(faceN(shA, k)), 0, 5));
    const shB = box(WA, 96, q, q + 1.6, WB, WB + 9);
    add(shB, [28, q, WB + 4], 100, (P, k) => woodC(C, lam(faceN(shB, k)), 0, 5));
    goods(q, "s", WA, -10);
    goods(q, "p", WB, 24);
  }
  // 판매대 위 캡슐 바구니 (나무 테 + 캡슐 무더기)
  const bp = [58, 70], bs = [20, 34];
  const bk = [box(bp[0], bp[1], -4, 0, bs[0], bs[1])];
  for (const b of bk) add(b, [64, -2, 27], 12, (P, k) => woodC(C, lam(faceN(b, k)), Math.abs(P[1] + 2) < 0.6 ? 2 : 0, 5.4));
  const pile = [[61, 23, 0], [65.5, 23.5, 2], [61.5, 28, 1], [66, 28.5, 4], [62, 32, 3], [66.5, 32.5, 0], [63.8, 26, 2], [64, 30.5, 4]];
  pile.forEach(([pp, ss, g], i) => {
    const G = GOODS[g], top = i >= 6, c = [pp, top ? -7.2 : -5, ss];
    objs.push({
      sphere: [c[0], c[1], c[2], 2.6], sq: 0, c, rad: 4,
      shade(P) {
        const n = [(P[0] - c[0]) / 2.6, (P[1] - c[1]) / 2.6, (P[2] - c[2]) / 2.6], l = lam(n);
        if (Math.abs(n[1]) < 0.14) return M[2];
        return n[1] < 0 ? G[clamp(Math.round(1.8 + l * 1.6), 0, 3)] : M[clamp(Math.round(3.8 + l * 2), 2, 6)];
      },
    });
  });
  // 등롱 (차양 B 앞 끝에 매달림)
  for (const lp of [6, 62]) {
    const c = [lp, TOP + 32, WB + 15], r = 5;
    const cord = box(lp - 0.4, lp + 0.4, TOP + 16, TOP + 25, WB + 14.6, WB + 15.4);
    add(cord, [lp, TOP + 20, WB + 15], 8, () => C[0]);
    for (const dq of [-r * 1.3, r * 1.3]) {
      const cap = box(lp - 2.2, lp + 2.2, c[1] + dq - 1, c[1] + dq + 1, c[2] - 2.2, c[2] + 2.2);
      add(cap, [lp, c[1] + dq, c[2]], 6, (P, k) => metalC(lam(faceN(cap, k)) - 0.6));
    }
    objs.push({
      sphere: [c[0], c[1], c[2], r], sq: -0.3, c, rad: 10,
      shade(P) {
        const n = [(P[0] - c[0]) / r, (P[1] - c[1]) / (r * 1.3), (P[2] - c[2]) / r], l = lam(n);
        if (Math.abs(Math.sin(n[1] * 7)) < 0.18) return RED[1]; // 대나무 살
        return RED[clamp(Math.round(2.6 + l * 1.6), 1, 5)];
      },
    });
  }
  return objs;
}

export function draw(p, t, o) {
  const C = o.palette.map(hex), AW = o.awning.map(hex);
  while (C.length < 12) C.push(C[C.length - 1]);
  R3.render(p, scene(C, AW));
  // 등롱 빛 + 판매대 위 따뜻한 빛
  for (const lp of [6, 62]) {
    const [X, Y] = proj(lp, TOP + 32, WB + 15);
    p.glow(X + 0.5, Y + 0.5, 22, RED[4], 0.35);
    p.glow(X + 0.5, Y + 0.5, 6, RED[5], 0.3);
  }
  const [cx, cy] = proj(10, 0, 0);
  p.glow(cx, cy, 70, hex("#ffcf8a"), 0.12);
}
