// 엽전 (블리치 할로우 어센션 커스텀): 완전한 동그라미 테두리(코드로 그림) + 안쪽 판은 사용자 도트의 한자·질감·명암 그대로.
// 사용자 2026-12-08 "엽전은 디자인 참고만 해서, 완전 동그라미로 다시 그려줘" · "한자랑 저 내부 오묘한 질감과 그라데이션은 살려야지. 픽셀fx써서 다시".
import { hex } from "../../core/index.js";
export const meta = { name: "Yeopjeon", desc: "A round brass coin with a square hole and four characters, still.", tags: ["coin", "icon", "static"], size: [32, 32], origin: [16, 16], duration: 0.5, loop: true, fps: 2, bg: "none", options: { seed: 1 } };
const ROWS = ["......aaabbbccca......", "....aadbbcccccccaa....", "...aeefecggghgcccca...", "...abbghhhccchggdcca..", "..adbhhijkkchhllgmcna.", ".ambgkoolcccchkijhcna.", ".adehjoilhkccfkloohnfa", "addgijjjiikkkhkiklhpfa", "amghkqkkddddqqfkilkhnf", "mmhkqqcherrrrrqhfcchns", "cmhkhhsheraaaaqhhphhss", "cnhccpphegaaaaqhpppkst", "cnhkhphhegaaaaehhphhnt", "cnhkcpehegaaaacpfpphnf", "anphchhgemmmmmpghhphps", "apphhkkhgheeshhlilhcta", "asfnhijjjkhmhhioilipsa", ".asfcijiikccchliieesa.", "..attcliichchlklddoa..", "...atfqqikkkkkidmja...", "....asffcccccddoja....", ".....aassoooossaa....."];
const PAL = {"a": "#000000", "b": "#fcdd88", "c": "#e4a738", "d": "#fad371", "e": "#ebb54c", "f": "#d3922c", "g": "#532e11", "h": "#593212", "i": "#764615", "j": "#834e16", "k": "#643a14", "l": "#6d4114", "m": "#f6c65a", "n": "#d8972e", "o": "#895016", "p": "#db9c31", "q": "#ecb242", "r": "#4d2a10", "s": "#a5651d", "t": "#c17d23"};
const K = hex("#000000"), RIM = ["#fcdd88", "#f6c65a", "#e4a738", "#d8972e", "#a5651d"].map(hex);
const R = 11, IN = 9.4;
export function draw(p) {
  p.circle(0, 0, R + 1, K);                       // 검정 외곽 1칸
  p.circle(0, 0, R, (d, ang) => {                 // 테두리: 왼쪽 위 밝게 → 오른쪽 아래 어둡게
    const l = -(Math.cos(ang) + Math.sin(ang)) / Math.SQRT2;
    return RIM[l > 0.6 ? 0 : l > 0.15 ? 1 : l > -0.35 ? 2 : l > -0.75 ? 3 : 4];
  });
  // 안쪽: 원본 도트 그대로(반지름 IN 안쪽만)
  const rows = ROWS.map((r, y) => [...r].map((ch, x) => (Math.hypot(x - 10.5, y - 10.5) <= IN ? ch : ".")).join(""));
  p.sprite(CACHE || (CACHE = rows), PAL, -11, -11);
}
let CACHE = null;
