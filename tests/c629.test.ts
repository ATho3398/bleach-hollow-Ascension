// C.629 (GDD 6-17 v6.347): 보물 상자 = 조우 → 공격으로 열기 → 아이콘 바둑판 결과 → 칸 눌러 상세
// 사용자 "튜토든 뭐든 보물상자를 저렇게 알림창으로만 띄우면 안되지. 몬스터 조우마냥 상자 조우하고, 잠시 멈춰서 공격하면 상자 열리고 그럼 거기서 알림창 띄워서
//        뭐뭐 떴는지 바둑판식 이미지로 보여줘야지. 누르면 템별 상세설명 뜨고."
// DOM 환경이 없어 연출은 화면 코드 문자열로, 결과 칸·지급은 엔진으로 본다
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { advance, branchChoices, createExpedition, enterBranchNode, resolveEvent, treasureLootOf } from '../src/engine/expedition';
import { bagIconId } from '../src/ui/bha/lootGrid';
import { uiSource } from './helpers/uiSource';

const src = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('결과 칸 (엔진, 순수)', () => {
  it('정해 둔 보물 = 물건·먹이 칸들 · 무작위 보물 = 먹이 1 또는 골드 칸 하나 · 0개 칸 없음', () => {
    expect(treasureLootOf({ supply: { items: { 'med-cure': 1 }, food: { tutorial: 1 } } })).toEqual([{ kind: 'item', id: 'med-cure', n: 1 }, { kind: 'food', id: 'tutorial', n: 1 }]);
    expect(treasureLootOf({ food: 'sushi' })).toEqual([{ kind: 'food', id: 'sushi', n: 1 }]);
    expect(treasureLootOf({ gold: 30 })).toEqual([{ kind: 'gold', id: 'gold', n: 30 }]);
    expect(treasureLootOf({ gold: 0 })).toEqual([]);
    expect(treasureLootOf({ supply: { items: { 'med-cure': 0 }, food: {} } })).toEqual([]);
    expect(treasureLootOf(undefined)).toEqual([]);
  });
  it('튜토리얼 미로 보물 방: 상자 결과 = 구급상자 1 · 첫 끼니 1, [확인](resolveEvent) 뒤 다시 걷기 · 정산 몫 +1(지급 규칙 그대로)', () => {
    const e = createExpedition({ factionId: 'hollow', seed: 4, hunger: 10, condition: 100, deck: [], tutorial: true, branch: { dungeon: 'tutorial' } });
    for (let g = 0; g < 10 && branchChoices(e).length < 2; g++) advance(e);
    enterBranchNode(e, branchChoices(e)[0]!);
    for (let g = 0; g < 4 && e.phase === 'moving'; g++) advance(e); // 갈래 첫 칸 = 빈 길, 2걸음 뒤 보물 (C.694)
    expect(e.phase).toBe('event');
    expect(treasureLootOf(e.eventPending?.treasure).map((l) => `${l.kind}:${l.id}×${l.n}`)).toEqual(['item:med-cure×1', 'food:tutorial×1']);
    expect(resolveEvent(e, null)).toMatchObject({ ok: true });
    expect(e.phase).toBe('moving');
    expect(e.branch!.supplies).toBe(1);
  });
});

describe('상자 조우 연출 (화면 코드)', () => {
  const v = uiSource('expeditionView');
  it('모든 보물 방(튜토리얼 포함) = 상자 조우 — 옛 글 창(묻힌 보물 + [챙긴다]) 없음', () => {
    expect(v).toContain("if (exp.eventPending?.event === 'treasure') return startChest();");
    expect(v).not.toContain("label: '챙긴다'");
    expect(v).not.toContain("ev.event === 'treasure' || ev.event === 'trap'");
  });
  it('① 상자가 적처럼 앞에서 다가와 서고 캐릭터가 멈춘다(이벤트 단계 = 원정 시간 멈춤) · 새로 연 화면도 상자부터', () => {
    expect(v).toContain('ahead.chest(speed, () => {');
    expect(v).toContain('if (isChestEvent()) startChest();');
    const a = src('src/ui/bha/walkAhead.ts');
    expect(a).toContain('img.src = CHEST_ART.closed;'); // C.633: 진짜 보물 상자 도트(닫힘·열림) — 옛 prop-chest.png(방 가방 그림)
    expect(a).toContain('if (state === \'open\' && img) img.src = CHEST_ART.open;');
  });
  it('② 평타 동작 1회(attack 동작, 없으면 앞으로 들어가기) → 타격 순간 상자 흔들림 + 타격 이펙트(hit-spark) → 열림', () => {
    expect(v).toContain("const r = anim?.has('attack') ? anim.play('attack') : null;");
    expect(v).toContain("ahead.chestState('hit');");
    expect(v).toContain("void loadPixelFx('hit-spark')");
    expect(v).toContain("ahead.chestState('open');");
  });
  // C.632 (GDD 6-12 v6.350): 바둑판·상세는 공용 획득 보상 바둑판(rewardGrid · 칸 옆 말풍선)으로 바뀜 — 옛 lootGrid·openLootDetail(가방 상세 창) 시험 자리
  it('③ 결과 = 공용 획득 보상 바둑판 · ④ 칸 누르면 옆 말풍선(save 로 보유 수) · ⑤ [확인] = 챙기고 다시 걷기 · 자동 모드 = 잠깐 뒤 저절로 닫힘', () => {
    expect(v).toContain('body.append(rewardGrid(h.rewardItems ? h.rewardItems(specs) : rewardItemsOf(faction, null, specs)');
    expect(uiSource('app')).toContain('rewardItems: (specs: RewardSpec[]) => rewardItemsOf(faction, save, specs)');
    expect(v).toContain("const ok = button({ label: '확인', icon: 'i-check', variant: 'primary', onClick: takeChest });");
    expect(v).toContain("if (exp.branch?.auto) clock.set('phase', 1500, takeChest);");
    expect(v).toContain('const r = resolveEvent(exp, null);');
  });
  it('칸 그림 = 가방 카드와 같은 아이콘(같은 함수) · 골드 = 재화 칩 동전', () => {
    expect(uiSource('lcdScreens')).toContain('return bagArt(e.id, e.category);'); // C.741: 먹이 = 그림(있으면) — 같은 공용 함수(lootGrid)
    expect(bagIconId('med-cure', 'consumable')).toBe('i-heal'); // 빈사 약 = 체력 아이콘 (상점과 같음)
    expect(bagIconId('sushi', 'food')).toBe('i-hunger');
    expect(src('src/ui/rewardItems.ts')).toContain("art: () => iconArt('v2-coin')");
  });
  it('bha 클래스·토큰만 (새 색 없음)', () => {
    const css = src('src/ui/bha/encounter.css') + src('src/ui/bha/expedition.css');
    const chestCss = css.slice(css.indexOf('/* 보물 상자 (GDD 6-17 v6.347)'), css.indexOf('/* 상자를 때리는 캐릭터'));
    expect(chestCss).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(/i);
    const gridCss = css.slice(css.indexOf('/* 보물 상자 결과 창'), css.indexOf('@media (prefers-reduced-motion: reduce) { .bha-lootcell'));
    expect(gridCss).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(/i);
  });
});
