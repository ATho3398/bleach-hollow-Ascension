// 실행 인자와 구간 표 (--check · --only= · --parallel 배분용 추정 시간)

export const check = process.argv.includes('--check');
// ── 구간 선택·병렬 실행 (C.108): 구간은 서로 독립(시드 고정, 공유 상태 없음)이라 --only=이름,… 으로 일부만 돌릴 수 있고,
//    --parallel 이면 이 프로세스가 구간(--only 가 있으면 그 구간만)을 워커 수(--workers=N, 기본 min(4, CPU))만큼 자식(--only)으로 나눠 돌린 뒤 출력을 모은다. 가드 판정·수치는 직렬과 같다.
//    진화 봇 세이브(campaign)가 필요한 구간은 자식마다 캠페인을 다시 만든다(약 60초, 중복 허용). seconds = 로컬 직렬 측정(배분용 추정치) ──
export const SECTIONS: { name: string; seconds: number }[] = [
  { name: 'combat', seconds: 230 }, { name: 'expedition', seconds: 5 }, { name: 'absorb', seconds: 25 }, { name: 'variants', seconds: 105 }, { name: 'boss1', seconds: 31 },
  { name: 'boss23', seconds: 107 }, { name: 'rebirth', seconds: 40 }, { name: 'policy', seconds: 211 }, { name: 'tree', seconds: 1 }, { name: 'equiv', seconds: 15 }, { name: 'abilities', seconds: 145 }, { name: 'evoUnique', seconds: 70 }, { name: 'evoProfile', seconds: 140 }, { name: 'peak', seconds: 60 },
  { name: 'phys', seconds: 77 }, { name: 'difficulty', seconds: 44 }, { name: 'laps', seconds: 120 }, { name: 'grounds', seconds: 101 }, { name: 'liberation', seconds: 2 }, { name: 'bosses', seconds: 2 }, { name: 'ladder', seconds: 40 }, { name: 'hogyoku', seconds: 1 },
  { name: 'leanings', seconds: 60 },
  { name: 'branch', seconds: 60 },
  { name: 'story', seconds: 310 },
  { name: 'content', seconds: 240 },
];
export const CAMPAIGN_SECONDS = 63;
export const CAMPAIGN_USERS = ['boss23', 'rebirth', 'phys', 'difficulty', 'laps', 'grounds', 'liberation', 'bosses', 'hogyoku', 'leanings', 'branch'];
const onlyArg = process.argv.find((a) => a.startsWith('--only='));
export const ONLY: Set<string> | null = onlyArg ? new Set(onlyArg.slice('--only='.length).split(',').filter(Boolean)) : null;
if (ONLY) for (const s of ONLY) if (!SECTIONS.some((x) => x.name === s) && s !== 'campaign') throw new Error(`모르는 구간 ${s} (${SECTIONS.map((x) => x.name).join(', ')})`);
export const want = (s: string): boolean => ONLY === null || ONLY.has(s);
export const needCampaign = want('campaign') || CAMPAIGN_USERS.some(want);
