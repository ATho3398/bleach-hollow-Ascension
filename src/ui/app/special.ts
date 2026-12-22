// 탑·요일던전·보스전·레이드 (app.ts 에서 나눔, C.940)

import { applyPracticeRisk } from '../../engine/practiceArena';
import { settleOnce } from '../settleOnce';
import { trait4CondsOfNest } from '../../engine/evolution/traitPool';
import { liberationStartGaugeOf, type CombatParams, type CombatState } from '../../engine/combat';
import { buildCombatParams } from '../../engine/absorb';
import { fixParticles } from '../../engine/josa';
import { applyEvolutionToParams } from '../../engine/evolution';
import { hasLaps, applyCareToParams, createExpedition, type ExpeditionState } from '../../engine/expedition';
import { towerResultView, towerView } from '../towerView';
import { bossRushName, dailyName, powerText, raidName, specialDungeonView, specialHead, specialHubView, specialResultView } from '../specialDungeonView';
import { bossRushDiffRA, bossRushEnemy, createSpecialCombat, dailyRA, raidDiffRA, dailyEnemies, dayStartOf, hpFractionAfter, dailyOpenText, dailyOpenToday, type BossRushEntry, type DailyDungeonId, type RaidEntry, type SpecialMode, type SpecialTab } from '../../engine/specialDungeon';
import { contentStar } from '../../engine/contentLevels';
import { createTowerCombat, towerFloor, type TowerFloor } from '../../engine/tower';
import { difficultyText, marketOf, specialDungeonLabels, towerFloorText, towerLabels, type FactionConfig } from '../../engine/faction';
import { battleCareOf, artSkinOf, petsUnlocked, carriedPetsOf, battleItemUnlocked, liberationAccess, recordTowerBattle, enterSpecial, recordSpecialBattle, settleSpecialRun, specialState, towerTicketDrop, artTierIndexOf, type SaveData, statBonusOf, hogyokuDamageOfSave } from '../../game';
import { armEnterFx } from '../bha/cosmeticFx';
import { battleView, type BattleViewOptions } from '../battleView';
import { specialSceneBg, towerSceneBg } from '../bha/sceneBg';
import { setBgm } from '../bgm';
import { showTitleToasts } from '../titleDexView';
import { rewardItemsOf, towerRewardSpecs } from '../rewardItems';
import { showToast } from '../bha/nest';
import { applyGearToParams } from '../../engine/gear';
import { loadoutCarry } from '../../weapon';
import { applyPetsToParams, carriedPet } from '../../engine/pet';
import { battleItemEffectOf, consumableName, fillBattleSlot, lapItemLock, LAP_ITEM_USED, RUN_ITEM_USED, ownedBattleItems, spendBattleItem, spendLapItem } from '../../inventory';
import { battleItemBrief } from '../../shop';
import { testRefillSpecial } from '../../engine/testMode';
import { battleBasis } from './labels';
import type { AppCtx } from './ctx';

/** 탑·요일던전·보스전·레이드 */
export function installSpecial(ctx: AppCtx): void {
  const { testOn, nav, root } = ctx;
  // ── 특수던전 (GDD 6-16 v6.017 → v6.246, C.427·C.564 — 옛 도전의 탑 36장 → 139장 1): 월드맵 장소. 위 탭 [탑][요일던전][보스전], 처음 = 탑. 뒤로 = 월드맵.
  //    탑 = 한 층 = 전투 한 판(체력 가득, 흡수 없음, 리스크·허기·컨디션 그대로). 요일던전·보스전도 같은 전투 엔진·같은 규칙(리스크·배부름 변화 없음) ──
  let specialTab: SpecialTab = 'tower';
  // C.805 (사용자 2026-12-10 "특수던전도 수련장처럼 종류들 블록형태로 띄워."): 월드맵에서 들어오면 처음 = 종류 카드 4장(specialHubView).
  //   카드를 누르면 그 종류 화면(옛 탭 화면 그대로 — 위 탭으로 서로 오감), 뒤로 = 카드 화면 → 월드맵
  function towerScreen(faction: FactionConfig): void {
    if (!ctx.save) return;
    const onHelp = (): void => ctx.openHelp('expedition', false);
    const renderTab = (): void => {
      setBgm('expedition');
      const hd = { onTab: (t: SpecialTab) => { specialTab = t; renderTab(); }, onHelp };
      if (specialTab === 'tower') {
        towerView(root, faction, ctx.save!, { onChallenge: (f) => towerBattle(faction, f), onHelp: hd.onHelp }, specialHead(faction, 'tower', hd));
      } else {
        specialState(ctx.save!); // 주·날이 바뀌었으면 횟수 비움
        if (testOn) testRefillSpecial(ctx.save!); // 테스트 칸: 이미 다 쓴 옛 테스트 칸도 다시 열린다 (C.457)
        specialDungeonView(root, faction, ctx.save!, specialTab, {
          ...hd,
          onDaily: (id, star, practice) => startSpecialRun(faction, { mode: 'daily', target: id, star, practice }),
          onBoss: (e, star, practice) => startSpecialRun(faction, { mode: 'boss', target: e.id, star, entry: e, practice }),
          onRaid: (e, star, practice) => startRaid(faction, e, star, practice),
        });
      }
      root.scrollTop = 0;
    };
    const renderHub = (): void => {
      setBgm('expedition');
      specialState(ctx.save!);
      if (testOn) testRefillSpecial(ctx.save!);
      specialHubView(root, faction, ctx.save!, { onPick: (t) => { specialTab = t; nav.push({ id: 'tower', locked: false, render: renderTab }); }, onHelp });
      root.scrollTop = 0;
    };
    nav.push({ id: 'tower', locked: false, render: renderHub });
  }

  // ── 토벌전 (C.566, GDD 6-16 v6.246 '보스전의 모험판'): 모험 엔진 고정 길 1바퀴(expedition raid 옵션) — 걷기·전투 화면은 모험 그대로, 정산은 특수던전 ──
  const raidRuns = new WeakMap<ExpeditionState, { entry: RaidEntry; star: number; practice: boolean; battles: CombatState[] }>();
  const raidCaption = (faction: FactionConfig, exp: ExpeditionState): string => {
    const rr = raidRuns.get(exp)!;
    return `${specialDungeonLabels(faction).tabs.raid}${rr.practice ? ' 연습' : ''} · ${raidName(faction, rr.entry)} · ${difficultyText(faction, rr.star)}`;
  };

  /** 토벌전 한 입장: 토벌전 입장권 1장(연습은 없이) → 고정 길 걷기·전투(체력 이어감, 흡수·전리품·타일 없음) → 보스를 이기면 끝 → 특수던전 정산·결과 */
  function startRaid(faction: FactionConfig, e: RaidEntry, star: number, practice: boolean): void {
    if (!ctx.save || ctx.careBlocked(ctx.save)) return;
    const s0 = ctx.save;
    if (!practice && !enterSpecial(s0, 'raid', e.id, Date.now(), star)) {
      const L = specialDungeonLabels(faction);
      showToast({ eyebrow: L.name, title: fixParticles(`${L.tickets.raid}이(가) 없습니다`), meta: `월요일 05:00 에 채움 · ${marketOf(faction).props.wanderer}` }, 0, 1800);
      return;
    }
    if (testOn) testRefillSpecial(s0);
    ctx.persist();
    const exp = createExpedition({
      factionId: faction.id,
      seed: Math.floor(Math.random() * 2 ** 32),
      hunger: s0.nest.hunger,
      condition: s0.nest.condition,
      bond: s0.nest.bond,
      rebirths: s0.rebirth.count,
      deck: [],
      risk: s0.nest.risk,
      build: s0.build,
      evolution: s0.evolution,
      liberationTrained: liberationAccess(s0).trained,
      statBonus: statBonusOf(s0).total,
      hogyokuDamage: hogyokuDamageOfSave(s0),
      groundId: e.def.ground,
      difficulty: contentStar(raidDiffRA(e, star).R), // ★ 별칭 (바퀴 공격 배율·특수 적 문턱) — 세기는 raid.ra (코딩 F)
      gear: loadoutCarry(s0),
      pet: petsUnlocked(s0) ? carriedPet(s0.shared.pets) : null,
      pet2: carriedPetsOf(s0).pet2,
      hpFraction: 1, // 특수던전 = 체력 가득으로 시작 (판끼리는 이어 간다)
      care: { weak: false, tired: false, ...battleCareOf(s0) }, // 빈사: 체력 10%·속도 절반 — 다른 원정 밖 전투와 같게 (GDD 3절)
      raid: { road: e.def.road, bossId: e.boss.id, ra: raidDiffRA(e, star) },
    });
    raidRuns.set(exp, { entry: e, star, practice, battles: [] });
    ctx.activeExp = exp;
    nav.push({
      id: 'expedition', locked: true,
      render: () => {
        armEnterFx();
        ctx.showExpedition(faction, exp, `${raidName(faction, e)} 개시!`);
        root.scrollTop = 0;
      },
    });
  }

  /** 토벌전 끝 정산 (recordExpedition 대신 특수던전 정산 — 모험 보상·흡수·걸음·배부름은 남기지 않는다) → 결과 화면 함수 */
  function prepareRaidEnd(faction: FactionConfig, exp: ExpeditionState): () => void {
    ctx.activeExp = null;
    const rr = raidRuns.get(exp)!;
    const s0 = ctx.save!;
    const total = Object.keys(rr.entry.def.road).length + 1;
    const res = settleSpecialRun(s0, { mode: 'raid', target: rr.entry.id, bossId: rr.entry.boss.id, star: rr.star, battles: rr.battles, total, quit: exp.endReason === 'abort', practice: rr.practice });
    ctx.persist();
    return () => {
      nav.replace({
        id: 'special-result', locked: true,
        render: () => {
          specialResultView(root, faction, s0, { mode: 'raid', practice: rr.practice, ...(exp.endReason === 'exhausted' ? { left: 'exhausted' as const } : exp.endReason === 'abort' || exp.endReason === 'returned' ? { left: 'quit' as const } : {}), target: rr.entry.id, name: raidName(faction, rr.entry), star: rr.star, total, battles: rr.battles }, res, { onBack: () => nav.pop() });
          root.scrollTop = 0;
        },
      });
      if (!rr.practice) showTitleToasts(s0, faction, ctx.persist);
    };
  }

  /** 특수던전 요일던전·보스전 한 입장: 입장권 1장 차감(실패·나가기도 차감) → 전투 n판(체력 이어감) → 정산 → 결과.
   *  연습(C.564, GDD 6-16 v6.248) = 입장권 없이 같은 적·같은 ★, 판 기록·도감·보상·빈사 사망 없음(런 로그에 연습 표시만) */
  function startSpecialRun(faction: FactionConfig, run: { mode: SpecialMode; target: string; star: number; entry?: BossRushEntry; practice?: boolean }): void {
    if (!ctx.save || ctx.careBlocked(ctx.save)) return;
    const s0 = ctx.save;
    const practice = !!run.practice;
    if (!practice && !enterSpecial(s0, run.mode, run.target, Date.now(), run.star)) {
      const L = specialDungeonLabels(faction);
      const id = run.target as Parameters<typeof dailyOpenToday>[0];
      if (run.mode === 'daily' && !dailyOpenToday(id, Date.now())) return void showToast({ eyebrow: L.name, title: `오늘은 닫힘 — ${dailyOpenText(id)}` }, 0, 2400);
      showToast({ eyebrow: L.name, title: fixParticles(`${L.tickets[run.mode]}이(가) 없습니다`), meta: `${run.mode === 'daily' ? '매일' : '월요일'} 05:00 에 채움 · ${marketOf(faction).props.wanderer}` }, 0, 1800);
      return;
    }
    if (testOn) testRefillSpecial(s0); // 테스트 칸은 입장권을 쓰지 않는다 (C.457: 깨고 나오면 [이번 주 끝]으로 잠겨 진행이 막혔다)
    ctx.persist();
    const enemies = run.mode === 'daily' ? dailyEnemies(run.target as DailyDungeonId, run.star, dayStartOf(Date.now())) : [bossRushEnemy(run.entry!, run.star)];
    const runR = run.mode === 'daily' ? dailyRA(run.star).R : bossRushDiffRA(run.entry!, run.star).R;
    const bossId = run.mode === 'boss' ? run.entry!.bossId : undefined;
    const name = run.mode === 'daily' ? dailyName(faction, run.target as DailyDungeonId) : bossRushName(faction, run.entry!);
    const done: CombatState[] = [];
    let settled = false;
    const settle = (quit: boolean) => {
      if (settled) return null;
      settled = true;
      const res = settleSpecialRun(s0, { mode: run.mode, target: run.target, bossId, star: run.star, battles: done, total: enemies.length, quit, practice });
      ctx.persist();
      return res;
    };
    /** 한 판 정산 — 판정 순간 한 번 (C.510 과 같은 규칙): 판 기록·도감, 마지막 판이면 보상까지. 더 싸울 판이 있으면 null */
    const decide = settleOnce((st: CombatState) => {
      if (!practice) recordSpecialBattle(s0, st); // 연습은 판 기록·적 도감 없음
      done.push(st);
      if (st.status === 'won' && done.length < enemies.length) { ctx.persist(); return null; }
      return settle(false);
    });
    const fight = (i: number, hp: number, first: boolean): void => {
      const e = {
        id: 'special-battle', locked: true,
        render: () => {
          const params = sideBattleParams(s0, !!bossId || enemies[i]!.class === 'elite');
          if (practice) applyPracticeRisk(params, s0.nest.risk); // 연습 = 방의 감응도로 시작 (GDD 12-4)
          const enemy = enemies[i]!; // C.565: 탑의 주인 다시 싸우기 삭제 — 보스 이름 = 보스전 데이터
          const s = createSpecialCombat(enemy, runR, params, Math.floor(Math.random() * 2 ** 32), hp, bossId); // 적 기준 능력치 = 단계·난이도 R (코딩 F)
          setBgm(bossId ? 'boss' : enemy.class === 'elite' ? 'elite' : 'battle');
          const bgKey = run.mode === 'daily' ? specialDungeonLabels(faction).daily[run.target]?.art : specialDungeonLabels(faction).bossArt[run.target];
          battleView(root, faction, s, {
            ...(practice ? {} : battleItemOpts(s0, s)), // 연습은 소모품을 쓰지 않는다 (끝나면 원래 상태 그대로)
            tierIndex: artTierIndexOf(s0),
            ...battleBasis(s0),
            skinId: artSkinOf(s0),
            banner: `${specialDungeonLabels(faction).name}${practice ? ' 연습' : ''} · ${name} · ${difficultyText(faction, run.star)}${enemies.length > 1 ? ` · ${i + 1}/${enemies.length}판` : ''}`,
            ...(bossId ? { boss: { eyebrow: '보스' }, enter: true } : {}),
            bg: specialSceneBg(bgKey ?? faction.arenaBg),
            onQuit: () => { settle(true); nav.pop(); },
            onDecided: decide,
            ...(practice ? {} : { quitConfirm: { title: '전투 그만두기', body: '보상이 없고, 쓴 입장권은 돌아오지 않습니다.' } }),
            onEnd: (st) => {
              const res = decide(st);
              if (!res) return fight(i + 1, hpFractionAfter(st), false);
              nav.replace({
                id: 'special-result', locked: true,
                render: () => {
                  specialResultView(root, faction, s0, { mode: run.mode, practice, target: run.target, name, star: run.star, total: enemies.length, battles: done }, res, {
                    onBack: () => nav.pop(),
                  });
                  root.scrollTop = 0;
                },
              });
              showTitleToasts(s0, faction, ctx.persist);
            },
          });
          root.scrollTop = 0;
        },
      };
      if (first) nav.push(e);
      else nav.replace(e);
    };
    fight(0, 1, true);
  }

  /** 원정 밖 전투(탑·특수던전) 공통 전투 파라미터: 빌드·진화·해방 시작 게이지·장비(strong = 강적·보스 피해)·펫·빈사 */
  function sideBattleParams(s0: SaveData, strong: boolean): Partial<CombatParams> {
    const params = buildCombatParams(s0.build, s0.factionId);
    applyEvolutionToParams(params, s0.evolution, s0.factionId, statBonusOf(s0).total, s0.training.completed, hogyokuDamageOfSave(s0));
    if (params.trait4) params.trait4 = { ...params.trait4, conds: trait4CondsOfNest(s0.nest, s0.rebirth.count) }; // 4단계 특성 조건 (GDD 8-6)
    params.liberationStartGauge = liberationStartGaugeOf();
    applyGearToParams(params, loadoutCarry(s0), strong);
    applyPetsToParams(params, carriedPet(s0.shared.pets), carriedPetsOf(s0).pet2); // 펫 공격·고유 버프·공통 특성 (GDD 9-4 v6.377, C.650) · 2번째 칸 펫 (C.506)
    applyCareToParams(params, battleCareOf(s0)); // 빈사: 체력 10%·속도 절반 (GDD 102장 수정)
    return params;
  }

  /** 전투 [소모품] (GDD 108장 3번·105장 수정 3): 장비 화면 소모품 칸에 든 것을 이 전투에 싣고, 쓰면 보관 개수 −1 후 저장. 칸이 비었거나 0개면 버튼 비활성 */
  function armBattleItem(sv: SaveData, st: CombatState): BattleViewOptions['battleItem'] {
    const it = battleItemUnlocked(sv) ? battleItemEffectOf(sv) : null; // 전투 소모품 칸 = 2단계부터 (GDD 10-2, C.518)
    st.params.battleItem = it;
    if (!it) return undefined;
    return { count: sv.shared.items[it.id] ?? 0, onUse: () => { spendBattleItem(sv, it.id); ctx.persist(); } };
  }

  /** 전투 화면 소모품 옵션 (GDD 108장 3번 · 193장 6): 실은 소모품 + 칸이 비었을 때 [소모품]으로 고르기(고르면 칸에 넣고 저장, 이 전투에 싣는다) */
  function battleItemOpts(sv: SaveData, st: CombatState): Pick<BattleViewOptions, 'battleItem' | 'pickBattleItem'> {
    return {
      battleItem: armBattleItem(sv, st),
      pickBattleItem: {
        options: () => (battleItemUnlocked(sv) ? ownedBattleItems(sv) : []).map((id) => ({ id, label: `${consumableName(id)} ×${sv.shared.items[id] ?? 0} · ${battleItemBrief(id)}` })),
        pick: (id) => {
          if (!battleItemUnlocked(sv) || !fillBattleSlot(sv, id)) return undefined;
          ctx.persist();
          return armBattleItem(sv, st);
        },
      },
    };
  }

  /** 모험(원정) 전투 소모품 (GDD 212장 1·2): 소모품 칸에 끼운 것만, 걷기·전투 어디서든 바퀴당 1번. 이번 바퀴에 이미 썼으면 싣지 않고 버튼 흐림('씀'),
   *  쓰면 1개 줄이고 바퀴 사용을 남긴 뒤 저장. 빈 칸 고르기 창은 없음(193장 6 의 전투 중 고르기 — 212장 4 가 우선, 바꾸기는 바퀴 끝 창) */
  function expBattleItemOpts(sv: SaveData, exp: ExpeditionState, st: CombatState): Pick<BattleViewOptions, 'battleItem' | 'lapItem'> {
    const lock = lapItemLock(sv, exp);
    const spent = lock === LAP_ITEM_USED || lock === RUN_ITEM_USED;
    const it = spent || !battleItemUnlocked(sv) ? null : battleItemEffectOf(sv);
    st.params.battleItem = it;
    const lapItem = { spentId: spent ? sv.shared.battleItem : null, ...(hasLaps(exp) ? {} : { noLaps: true }) };
    if (!it) return { battleItem: undefined, lapItem };
    // 222장 6: 쓰면 세이브만 저장 — 원정 중간 저장은 전투 직전 그대로(다시 켜면 battleEntry 로 되돌림), 바퀴 사용 기록은 전투가 끝날 때 저장
    return { battleItem: { count: sv.shared.items[it.id] ?? 0, onUse: () => { spendLapItem(sv, exp, it.id); ctx.persist(); } }, lapItem };
  }

  /** 탑 전투 화면 (결과에서 [다음 층]·[다시 도전]으로 올 때는 같은 자리를 바꿔 끼운다) */
  function towerBattle(faction: FactionConfig, f: TowerFloor, again = false): void {
    if (ctx.save && ctx.careBlocked(ctx.save)) return;
    const e = { id: 'tower-battle', locked: true, render: () => { runTower(faction, f); root.scrollTop = 0; } };
    if (again) nav.replace(e);
    else nav.push(e);
  }

  function runTower(faction: FactionConfig, f: TowerFloor): void {
    if (!ctx.save) return;
    const s0 = ctx.save;
    const params = sideBattleParams(s0, f.kind === 'elite' || !!f.bossId); // 장비 (GDD 91장): 강적·보스 층이면 강적 피해도
    // 꼭대기 보스 이름은 종족 설정 (적 정의의 이름을 그 문구로 바꿔 끼운다)
    const floor = f.final ? { ...f, enemy: { ...f.enemy, name: { '*': towerLabels(faction).finalBossName } } } : f;
    const s = createTowerCombat(floor, params, Math.floor(Math.random() * 2 ** 32));
    setBgm(f.bossId ? 'boss' : f.kind === 'elite' ? 'elite' : 'battle');
    const decide = settleOnce((done: CombatState) => {
      const start = { ...s0.evolution.ev }; // 결과 노력치 칩 (GDD 217장 3) — 탑은 지금 노력치를 주지 않아 보통 칩 없음
      const res = recordTowerBattle(s0, f, done);
      ctx.persist();
      return { res, evRow: { start, end: { ...s0.evolution.ev } } };
    });
    battleView(root, faction, s, {
      ...battleItemOpts(s0, s),
      tierIndex: artTierIndexOf(s0),
      ...battleBasis(s0),
      skinId: artSkinOf(s0),
      banner: `${towerLabels(faction).name} · ${towerFloorText(faction, f.floor)} · ${powerText(f.ra.R)}`,
      ...(f.bossId ? { boss: { eyebrow: '보스' }, enter: true } : {}),
      ...(towerTicketDrop(f, s.seed) ? { winRewards: rewardItemsOf(faction, ctx.save, [{ kind: 'ticket', n: 1 }]) } : {}), // 강적·보스 층 수련권 (GDD 216장 1) — recordTowerBattle 과 같은 굴림
      bg: towerSceneBg(faction, f),
      onQuit: () => nav.pop(),
      onDecided: decide,
      onEnd: (done) => {
        const { res, evRow } = decide(done);
        nav.replace({
          id: 'tower-result', locked: true,
          render: () => {
            towerResultView(root, faction, f, done, res, {
              onNext: res.won && res.next !== null ? () => towerBattle(faction, towerFloor(res.next!), true) : null,
              onAgain: () => towerBattle(faction, f, true),
              onBack: () => nav.pop(),
            }, evRow, rewardItemsOf(faction, ctx.save, towerRewardSpecs(res))); // 획득 보상 바둑판 (GDD 6-12 v6.350)
            root.scrollTop = 0;
          },
        });
        showTitleToasts(s0, faction, ctx.persist);
      },
    });
  }

  Object.assign(ctx, { towerScreen, raidRuns, raidCaption, prepareRaidEnd, battleItemOpts, expBattleItemOpts } satisfies Partial<AppCtx>);
}
