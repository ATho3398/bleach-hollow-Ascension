// 카타나 한 자루 — 칼날 모양 변주판 (블리치 할로우 어센션 커스텀): katana(옆면 조립)와 같은 손잡이·셋파·코등이 옆면에 blade-forms 의 모양 변주 칼(하바키 포함)을 꽂음.
// 사용자 2026-12-17 "이거 근데 그 하바키 모양으로 구현하고, 하나의 카타나로도 만드는 그 공정 거칠 수 있음??"
// 칼 모양이 위(사모·초승달)·아래(7자)로 크게 벗어나므로 틀을 위아래로 키움(212×96, 손잡이 축 = 위에서 40px).
// 연출 = katana 와 같음: 코등이 금빛 훑기 → 칼날 빛줄기(하바키 뒤 칼날만) → 칼끝 별 한 번.
import { meta as katanaMeta, goldSweep, hiltFn, MACHI } from "./katana.js";
import { meta as formsMeta, formPath, formMap, formPixel, drawFormGlint } from "./blade-forms.js";

export const meta = {
  ...katanaMeta,
  name: "카타나 한 자루 (칼날 모양 변주)",
  desc: "A whole katana with a shape-variant blade (custom): the katana hilt, seppa and edge-on tsuba carrying a blade-forms blade with its habaki.",
  tags: [...katanaMeta.tags, "variant"],
  size: [212, 96],
  origin: [106, 40],
  options: { ...katanaMeta.options, form: formsMeta.options.form, rust: formsMeta.options.rust },
};

export function draw(p, t, o) {
  const [W, H] = meta.size, [ox, oy] = meta.origin;
  const { tb, gold } = goldSweep(t, o), hilt = hiltFn(t, o, gold);
  // 칼등 시작 = 마치. 양날 검은 가운데 능선을 손잡이 축(카타나 칼 가운데 높이)에
  const { F } = formPath(o.form, "habaki"), sx = MACHI.x, sy = F.double ? -0.3 : MACHI.y;
  const map = formMap(o.form, W, H, ox, oy, sx, sy), blade = formPixel(tb, o, o.form, gold, "habaki");
  p.shade(-ox, -oy, W - ox - 1, H - oy - 1, (x, y) => {
    const hc = hilt(x, y);
    if (hc !== undefined) return hc;
    const m = map.get(Math.floor(x + ox) + Math.floor(y + oy) * W);
    return m ? blade(m, x, y) : 0;
  });
  drawFormGlint(p, tb, o, o.form, (x, y) => [x + sx, y + sy], "habaki");
}
