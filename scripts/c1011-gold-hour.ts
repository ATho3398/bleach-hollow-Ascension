// C.1011 측정 (GDD 8-9 수련 강화 비용): 4단계 몸이 스토리 모험으로 실제 버는 1시간 골드 — 이어 깨기 봇(storyChain)이 그 스테이지에 처음 닿은 몸으로 한 번 더 돌아
// 받은 골드 ÷ (걷기 + 전투 시간). 장비를 파는 골드는 빼고 잰다. 실행: npx vite-node scripts/c1011-gold-hour.ts -- --p=0 [--upto=6-6]
import { goldAvailable } from '../src/engine/expedition';
import { chainPlayerOf, playChain, runStage } from './lib/storyChain';

const arg = (k: string, d: string): string => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const p = Number(arg('p', '0')), upto = arg('upto', '6-6');
let sec = 0, gold = 0;
try {
  playChain({ ...chainPlayerOf(p), maxTries: 3, onEntry: (b) => {
    if (b.stage === upto) throw new Error('끝');
    if (b.tier < 4) return;
    const e = runStage(structuredClone(b.save), b.stage, 5000 + p);
    const t = e.elapsedSeconds + e.battles.reduce((a, x) => a + (x.durationSeconds ?? 0), 0), g = goldAvailable(e);
    sec += t; gold += g;
    console.log(`봇${p} ${b.stage} ${e.endReason} ${(t / 60).toFixed(1)}분 골드 ${g} → 1시간 ${Math.round((g / t) * 3600)}`);
  } });
} catch (e) { if ((e as Error).message !== '끝') throw e; }
console.log(`봇${p} 합계 ${(sec / 3600).toFixed(2)}시간 · 골드 ${gold} · 1시간 ${Math.round((gold / sec) * 3600)}`);
