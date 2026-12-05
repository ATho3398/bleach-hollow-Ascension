// C.655 능력치 환산 (GDD 7-2·8-7 v6.382) 봇: 같은 공속 노력치 투자의 이득 — 일반 몸(평타 있음) vs 환산 몸(statConvert, 일반 공격 없음)
// 이득 = 공속 노력치 0(다른 노력치 그대로, 버림) 처치 시간 ÷ 최대치(공속 상한까지) 처치 시간. 사람형 봇, 일반·강적·보스 × 해방 전/후. 종족·진화체 분기 없음(데이터 statConvert 로 가름)
// 쓰는 법: vite-node scripts/c655-convert.ts [-- --share 0.3,0.5,0.7] [--star 4]
import { BALANCE } from '../src/config/balance';
import { evoFormEntry } from '../src/data/evolution/uniques';
import { evoProfileInvest, evoProfileTargets } from './lib/evoProfile';
import { maxInvest, measurePeakBody } from './lib/peakDifficulty';
import { median } from './lib/evoUniqueBalance';

const arg = (k: string) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : undefined; };
const shares = (arg('--share') ?? String(BALANCE.provisional.statConvert.blockSpeedShare)).split(',').map(Number);
const stars = (arg('--star') ?? '4,5').split(',').map(Number);
const seeds = { n: 1, e: 2, b: 2 };
const base = arg('--base') ?? 'max';
const targets = evoProfileTargets();
const isConv = (t: (typeof targets)[number]) => !!evoFormEntry(t.formId, t.factionId)?.ability?.statConvert;
const SC = BALANCE.provisional.statConvert as { blockSpeedShare: number };
const gainOf = (t: (typeof targets)[number], star: number) => {
  // --base none: 무투자 몸 + 공속 노력치만(상한까지) vs 무투자 — 블록 1.0초 상한에 안 닿는 칸에서 몫 자체를 잰다
  const m = maxInvest(t);
  const none = evoProfileInvest(t, 'none');
  const a = base === 'none' ? { ...none, ev: { ...(none.ev ?? {}), aspd: m.ev?.aspd ?? 0 } } : m;
  const b = { ...a, ev: { ...a.ev, aspd: 0 } };
  const ra = measurePeakBody(t, star, a, seeds); const rb = measurePeakBody(t, star, b, seeds);
  const g = (k: 'n' | 'e' | 'b') => (ra[k].secs > 0 && rb[k].secs > 0 ? rb[k].secs / ra[k].secs : NaN);
  return { n: g('n'), e: g('e'), b: g('b'), winA: ra, winB: rb };
};
for (const star of stars) {
  const ord = targets.filter((t) => !isConv(t)).map((t) => ({ t, g: gainOf(t, star) }));
  const f = (xs: number[]) => median(xs.filter((x) => Number.isFinite(x))).toFixed(3);
  for (const cat of ['physical', 'special', 'mixed']) {
    const sub = ord.filter((x) => x.t.category === cat);
    console.log(`[${base}] ★${star} 일반 몸 ${cat}(${sub.length}) 공속 투자 이득 ×  일반 ${f(sub.map((x) => x.g.n))} · 강적 ${f(sub.map((x) => x.g.e))} · 보스 ${f(sub.map((x) => x.g.b))}`);
  }
  console.log(`[${base}] ★${star} 일반 몸 전체(${ord.length}) ×  일반 ${f(ord.map((x) => x.g.n))} · 강적 ${f(ord.map((x) => x.g.e))} · 보스 ${f(ord.map((x) => x.g.b))}`);
  for (const sh of [0, ...shares]) {
    SC.blockSpeedShare = sh;
    for (const t of targets.filter(isConv)) {
      const g = gainOf(t, star);
      const w = (r: typeof g.winA) => `${Math.round(r.n.win * 100)}/${Math.round(r.e.win * 100)}/${Math.round(r.b.win * 100)}% ${r.n.secs.toFixed(1)}/${r.e.secs.toFixed(1)}/${r.b.secs.toFixed(1)}초`;
      console.log(`[${base}] ★${star} 환산 몸 ${t.formId}·${t.factionId}(${t.category}) 몫 ${sh}: 이득 × 일반 ${g.n.toFixed(3)} · 강적 ${g.e.toFixed(3)} · 보스 ${g.b.toFixed(3)} | 최대치 ${w(g.winA)} · 공속 0 ${w(g.winB)}`);
    }
  }
}
