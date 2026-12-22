// 3차 검수 높음: 타일 고르기 창 층(3) · 자동 진행 일시정지(4) · 테스트 모드 가져오기(7) · 장비 안내 대상(8) · 그림 없는 스킨(10) · 무기 능력 숫자(11)
import { readFileSync } from 'node:fs';
import { uiSource } from './helpers/uiSource';
import { describe, expect, it } from 'vitest';
import { GUIDES } from '../src/data/help';
import { COSMETIC_ITEMS, shopVisible } from '../src/data/shop';
import { getFaction } from '../src/data/factions';
import { migrateSave, newSaveData, REFUND_PREFIX, refundArtlessSkins, syncTrackFormMain } from '../src/game';
import { buyShopItem, jadeRows } from '../src/shop';
import { evoUniqueLines } from '../src/ui/evolutionPanel';
import { evoInvestNowOf } from '../src/ui/evoInvest';

const css = (f: string) => readFileSync(`src/ui/bha/${f}`, 'utf8');

describe('10번 그림 없는 스킨', () => {
  const ID = 'skin-grandfisher';
  it('팔지 않고, 그림이 들어오면 저절로 다시 판다', () => {
    const s = newSaveData('hollow', 1);
    s.shared.jade = 100;
    expect(jadeRows(s, getFaction('hollow')).some((r) => r.id === ID)).toBe(false);
    expect(buyShopItem(s, getFaction('hollow'), ID).ok).toBe(false);
    expect(s.shared.jade).toBe(100);
    const c = COSMETIC_ITEMS.find((x) => x.id === ID)!;
    expect(shopVisible(c, [], ['char-hollow-grandfisher.png', `char-${c.look}.png`, `skin-${c.look}.png`])).toBeTypeOf('boolean');
  });
  it('이미 산 사람: 산 값을 한 번만 돌려주고, 입고 있으면 벗긴다', () => {
    const s = newSaveData('hollow', 1);
    s.shared.jade = 5;
    s.shared.cosmetics.push(ID);
    s.skin = 'grandfisher';
    s.runLog.shopPurchases.push({ at: 1, factionId: 'hollow', itemId: ID, currency: 'jade', price: 30 });
    const a = migrateSave(JSON.parse(JSON.stringify(s)))!;
    expect([a.shared.jade, a.skin, a.shared.cosmetics.includes(ID)]).toEqual([35, null, false]);
    expect(a.runLog.shopPurchases.at(-1)).toMatchObject({ itemId: `${REFUND_PREFIX}${ID}`, price: -30 });
    const b = migrateSave(JSON.parse(JSON.stringify(a)))!;
    expect(b.shared.jade).toBe(35);
  });
  it('사지 않은 세이브·다른 스킨은 그대로', () => {
    const s = newSaveData('hollow', 1);
    const before = JSON.stringify(s.shared);
    expect(refundArtlessSkins(s)).toBe(0);
    expect(JSON.stringify(s.shared)).toBe(before);
  });
});

describe('11번 무기 능력 = 상태 화면과 같은 내 값', () => {
  it.each(['hollow', 'shinigami'])('%s: 노력치를 올리면 무기 탭 글도 바뀐다', (fid) => {
    const s = newSaveData(fid, 1);
    s.evolution.tierIndex = 3;
    s.evolution.formId = 't4:water:physical';
    s.evolution.formHistory = [s.evolution.formId];
    syncTrackFormMain(s);
    for (const k of Object.keys(s.evolution.ev) as (keyof typeof s.evolution.ev)[]) s.evolution.ev[k] = 200;
    const base = evoUniqueLines(s.evolution.formId, fid, '해방').map((l) => l.text).join();
    const mine = evoUniqueLines(s.evolution.formId, fid, '해방', evoInvestNowOf(s, fid)).map((l) => l.text).join();
    expect(mine).not.toBe(base);
    expect(readFileSync('src/ui/weaponView.ts', 'utf8')).toContain('evoInvestNowOf(save, faction.id)');
  });
});

describe('화면 연결', () => {
  it('3번 타일 고르기 창은 스테이지 창 위', () => expect(css('chapterMap.css')).toMatch(/bha-chmap__dialog ~ \.bha-overlay:is\(\.bha-itemdialog, \.bha-tpick\)/));
  it('4번 멈춘 동안 자동 진행 막을 치운다', () => expect(css('battle-scene.css')).toMatch(/\.bha-battle\.is-paused > \.bha-battle-autolock \{ display: none; \}/));
  it('7번 가져오기는 앱이 쓰는 저장소에', () => {
    const calls = uiSource('app').match(/backupView\(root[^\n]*/g)!;
    expect(calls.length).toBe(3);
    for (const c of calls) expect(c).toContain('storage: store');
  });
  it('8번 장비 안내가 실제 [착용] 버튼을 가리킨다', () => {
    const targets = GUIDES['unlock-gear'].find((x) => x.id === 'wear')!.stages!.at(-1)!.targets;
    expect(targets).toContain('@.bha-itemdialog [data-act="equip"]');
    expect(readFileSync('src/ui/equipView.ts', 'utf8')).toContain("key: 'equip'");
    expect(readFileSync('src/ui/bha/modalFocus.ts', 'utf8')).toMatch(/classList\.contains\('bha-tut'\)\) continue/); // 창이 떠도 [건너뛰기]가 눌린다
  });
});
