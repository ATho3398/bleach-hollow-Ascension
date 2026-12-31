// 테스트 패널 (GDD 38-4, C.88): 독 [더보기] → [테스트] (테스트 모드에서만). 탭 = 진화체 · 진화 · 능력치 · 특성 · 아이템 · 스킨 · 바로 전투 · 둥지·시간.
// C.181 (GDD 109장 7): 진화(다음 진화 바로 + 연출)·아이템 생성·스킨 끼워보기 탭, 시간 앞당기기 +10분·+1시간·+1일.
// C.186 (GDD 112장): '불러오기' 탭(우라하라·돌봄 요청·대기 보상·원정 이벤트 타일·바퀴 변이), 아이템 생성 = 장비 종류 × 특수 효과 전부·우라하라 물건, 오른쪽 [테스트 모드 끄기](확인 창).
// 목록(종족·진화체·특성·적·보스·★·탑 층)은 모두 데이터에서 읽는다. 값을 바꾸면 persist 로 테스트 칸에만 저장된다.
import { numText } from '../numText';
import { FACTIONS } from '../data/factions';
import { formName, FORM_TABLE, abilityName } from '../data/evolution';
import { formCategoryOf } from '../data/schema';
import { ELEMENT_IDS, elementName, isEnemyOnlyElement } from '../data/elements';
import { ATTACK_CATEGORY_WORDS } from '../data/hogyoku';
import { statName } from '../data/elements';
import { TRAINING_GAMES, type TrainingGameId } from '../engine/training';
import { STAT_IDS, type StatId } from '../data/schema';
import { enemyDexName } from '../data/enemies';
import { getTrait } from '../data/traits';
import { blockDisplayName, blockPlainName } from '../engine/evolution/formBlock';
import { blockFormOf } from './buildPanel';
import { bossName } from '../data/bosses';
import { BALANCE } from '../config/balance';
import { baseStatsOf, capTierOf, currentStats, elementDamageOf, evCaps, evCapsOf } from '../engine/evolution';
import { ELEMENT_DAMAGE_IDS } from '../engine/combat';
import { pickList, type PickList, type PickOption } from './bha/pickList';
import { elementDamageAbbr, elementDamagePct } from './bha/element';
import { MAX_DIFFICULTY, MAX_EXPEDITION_DIFFICULTY, recommendedDifficulty } from '../engine/difficulty';
import type { FactionConfig } from '../engine/faction';
import { CHAPTERS } from '../data/adventure';
import { isCleared } from '../engine/adventure';
import {
  advanceTestTime, createTestItem, testAddHogyokuMaterials, TEST_HOGYOKU_MATERIAL_STEP, testGrantTranscendent, testTrackIds, testTranscendents, testEvolveMode, testEvolveTo, testItemIds, testSkins, testUnwearAll, testWearCosmetic, testWearSkin,
  createTestGearList, getTestExpeditionForce, parseTestGearId, setTestExpeditionForce, testCallCare, testCallIdle, testCallWanderer, testClearChapters, testClearCare, testClearIdle,
  testEventTiles, testGearChoices, type TestGearChoice, testMutations, testRerollWanderer, testSendWanderer, TEST_IDLE_HOURS, TEST_WANDERER_TIERS,
  TEST_CURRENCY_NAMES, TEST_ITEM_KINDS, TEST_ITEM_KIND_NAMES, TEST_ITEM_MAX, TEST_TIME_STEPS, setTestWallet, type TestCurrency, type TestItemKind,
  resetStats, setAbility, setCustomStats, setElementDamage, TEST_ELEMENT_DAMAGE_MAX, setExtraDamage, TEST_EXTRA_DAMAGE_MAX, setForm, setNestValues, setTraitSlots, setTestEnhance, ownAllTestBlocks, clearTestSlots, testBlockIds, testFoes, TEST_SPEEDS, TOWER_FLOORS, type TestBattleChoice,
} from '../engine/testMode';
import { kitModeChoices, statBonusOf, switchKitMode, switchTrack, type SaveData } from '../game';
import { kitModesOf } from '../engine/transcendKit';
import type { FoodId } from '../engine/faction';
import { checkTitlesNow } from './titleDexView';
import { consumableName, gearGradeName, gearKindName, gearName } from '../inventory';
import { categoryName, cosmeticName, getCosmetic, getWandererItem, COSMETIC_ITEMS, WANDERER_GRADE_NAMES } from '../data/shop';
import { CARE_ACTIONS, homeHpOf, type CareAction } from '../engine/nest';
import { mutationName, tileName } from '../data/tiles';
import { blockCells } from './blockCells';
import { confirmDialog } from './confirmDialog';
import { getSkin } from '../data/skins';
import { MODEL_LOOK_GROUP_NAMES } from '../data/skins/lookOptions';
import { engraveGradeName, engraveName } from '../weapon';
import { GEAR_GRADES, GEAR_GRADE_NAMES, GEAR_ITEM_KINDS, getGearLegend, getGearNamed, type GearGrade, type GearKind } from '../data/gear';
import { isWorn } from '../shop';
import { button, el, info, panel, seg } from './bha/dom';
import { lcdHead, lcdPage } from './bha/lcdpage';
import { viewTitle } from './bha/viewtitle';
import { showToast } from './bha/nest';
import { disableTestMode, setTestSpeed, testSpeed } from './testMode';
import { setSpeed as setExpSpeed } from './expeditionView';
import { shownName } from './displayName';
import { shownAtStat, statForShown } from '../home';
import { HOGYOKU_MATERIAL_NAMES } from '../data/hogyoku';
import { HOGYOKU_TRACK_IDS } from '../engine/transcend';
import { DODGE_LEVELS } from '../engine/minigame/dodge';
import { materialHave } from '../engine/hogyokuMaterials';

export type TestTab = 'form' | 'stats' | 'traits' | 'items' | 'skins' | 'battle' | 'nest' | 'call' | 'transcend';
const TABS: { id: TestTab; label: string }[] = [
  { id: 'form', label: '진화' }, // C.607 (GDD 17절 v6.313): 옛 '진화체'·'진화' 두 탭을 하나로
  { id: 'stats', label: '능력치' },
  { id: 'traits', label: '블록' },
  { id: 'items', label: '아이템 생성' },
  { id: 'skins', label: '스킨' },
  { id: 'battle', label: '바로 전투' },
  { id: 'nest', label: '둥지·시간' },
  { id: 'call', label: '불러오기' },
  { id: 'transcend', label: '붕옥·초월자' },
];

export interface TestPanelHandlers {
  persist: () => void;
  /** 바로 전투 시작 */
  onBattle: (c: TestBattleChoice) => void;
  /** 미니게임 '피하기' 한 판 (C.1009 — 게임 안에서 여는 곳은 아직 없다) */
  onDodge?: (level: number) => void;
  /** 시간 앞당기기 (GDD 102-7·109장 7): 그 시간(분)만큼 지난 것처럼 — 패널이 셈한 뒤(advanceTestTime) 부른다. 방으로 가서 복귀 알림 */
  onTimeAdvanced?: (report: ReturnType<typeof advanceTestTime>) => void;
  /** 고른 진화체로 진화 (GDD 17절 v6.313, C.607): 진짜 진화 연출(3번 터치 취소 창 포함)을 틀고, 연출 애니가 끝나는 순간 testEvolveTo 로 진짜 진화 — 화면(app)이 한다 */
  onEvolveTo?: (formId: string) => void;
  /** 종족을 바꿔 테스트 칸을 새로 (전체 해금으로) */
  onNewFaction: (factionId: string) => void;
  /** [테스트 칸 초기화] */
  onReset: () => void;
  /** 수련장에서 뺀 옛 미니게임 한 판 (GDD 8-9 v6.725) */
  onMiniGame?: (game: TrainingGameId) => void;
  /** 진화체·종족이 바뀌어 방을 다시 그려야 할 때 (테마·그림) */
  onBodyChanged: () => void;
  /** 초월자 얻기·트랙 전환으로 지금 트랙이 바뀌었다 (C.434) — 방을 그 트랙으로 */
  onTrackChanged?: () => void;
}

/** 패널을 그린다. tab = 처음 보일 탭. 마지막 바로 전투 선택은 다음에 열 때 그대로 */
let lastBattle: TestBattleChoice | null = null;
let lastDodge = 1;
/** 마지막 아이템 생성 선택·꾸밈 선택 (다음에 열 때 그대로) */
let lastItem: { kind: TestItemKind; id: string; count: number; plus: number; gearKind: string; gearGrade: string } = { kind: 'gear', id: '', count: 1, plus: 0, gearKind: '', gearGrade: '' };
let lastCos: string | null = null;
/** 불러오기 탭 마지막 선택 (다음에 열 때 그대로) */
let lastCall: { tier: number; care: CareAction; idleHours: number } = { tier: 1, care: 'pet', idleHours: 4 };

/** 고르기 칸: 게임 안 목록 (C.190, GDD 116장 추가 5 — 브라우저 기본 select 는 휴대폰 OS 창이 세로 회전 출력에서 세로로 떴다) */
function select(options: PickOption[], value: string, aria: string): PickList {
  return pickList(options, value, aria, 'bha-test__select');
}

function numInput(value: number, min: number, max: number, aria: string): HTMLInputElement {
  const i = el('input', 'bha-test__input');
  i.type = 'number';
  i.inputMode = 'numeric';
  i.min = String(min);
  i.max = String(max);
  i.step = '1';
  i.value = String(value);
  i.setAttribute('aria-label', aria);
  return i;
}

const grid = (rows: [string, Node][]): HTMLElement => {
  const g = el('div', 'bha-test__grid');
  for (const [label, node] of rows) g.append(el('span', 'bha-test__label', label), node);
  return g;
};
const row = (...nodes: Node[]): HTMLElement => {
  const r = el('div', 'bha-test__row');
  r.append(...nodes);
  return r;
};
const note = (text: string): HTMLElement => el('p', 'bha-test__note', text);


/** root 안에서 스크롤된 칸들의 자리를 적어 두고, 다시 그린 뒤 같은 클래스·순서의 칸에 되돌린다 */
function keepScroll(root: HTMLElement): () => void {
  const key = (e: Element) => e.className;
  const saved = [root, ...root.querySelectorAll<HTMLElement>('*')].filter((e) => e.scrollTop > 0).map((e) => {
    const k = key(e);
    return { k, i: [...root.querySelectorAll(`*`)].filter((x) => key(x) === k).indexOf(e), top: e.scrollTop, self: e === root };
  });
  return () => {
    for (const s of saved) {
      const e = s.self ? root : [...root.querySelectorAll<HTMLElement>('*')].filter((x) => key(x) === s.k)[s.i];
      if (e) e.scrollTop = s.top;
    }
  };
}

/** 마지막으로 본 탭 (진화 연출·전투에서 돌아오면 그 탭) */
let lastTab: TestTab = 'form';

export function testPanelView(root: HTMLElement, faction: FactionConfig, save: SaveData, hd: TestPanelHandlers, tab: TestTab = lastTab): void {
  lastTab = tab;
  const fid = save.factionId;
  // 같은 탭을 다시 그릴 때(버튼을 누른 뒤)는 스크롤 자리를 지킨다 — 눌린 줄 아래 버튼이 맨 위로 튀지 않게 (C.186 ui-audit)
  const redraw = (t: TestTab = tab) => {
    const keep = t === tab ? keepScroll(root) : null;
    testPanelView(root, faction, save, hd, t);
    keep?.();
  };
  const saved = (msg: string) => {
    hd.persist();
    showToast({ eyebrow: '테스트', title: msg, meta: '테스트 칸에만 저장한다. 진짜 세이브는 그대로 남는다.' }, 0, 1600);
  };
  const stats = currentStats(save.evolution, fid, statBonusOf(save).total);
  const elemDmg = elementDamageOf(save.evolution);

  // 오른쪽: 지금 상태 요약
  const form = save.evolution.formId ? FORM_TABLE.find((f) => f.id === save.evolution.formId) : undefined;
  const summary = panel({ title: '지금 몸' }, info([
    { label: '종족', value: faction.name },
    { label: '진화체', value: form ? `${form.tier}단계 · ${shownName(formName(form, fid))}` : '1단계 (진화 전)' },
    ...STAT_IDS.map((s) => ({ label: statName(s, fid), value: String(stats[s]) })),
    { label: '속성 피해', value: ELEMENT_DAMAGE_IDS.map((id) => `${elementDamageAbbr(id, fid)} ${elementDamagePct(elemDmg[id] ?? 0)}`).join(' · ') },
    { label: '블록', value: save.build.slots.map((id) => (id ? blockPlainName(fid, id, blockFormOf(save.evolution)) : '—')).join(' · ') },
    { label: '고유 특성', value: save.evolution.ability ? abilityName(save.evolution.ability, fid) : '없음' },
    { label: '리스크·허기·컨디션', value: [save.nest.risk, save.nest.hunger, save.nest.condition].map((v) => Math.round(v)).join(' · ') }, // 소수 꼬리(20.00001…) 대신 정수 (C.182 UI 검수)
    { label: '골드·영옥', value: `${numText(save.shared.tradeCoins)} · ${numText(save.shared.jade)}` },
    { label: '테스트 배속', value: `×${testSpeed()}` }, // 능력치 공격속도·블록속도(C.446)와 헷갈리지 않게 (C.457)
  ]));
  // 우라하라 물건 (GDD 112장 2): 길이가 바뀌는 글이라 오른쪽 맨 아래 따로 (버튼 없는 칸 — 불러오기 탭 버튼이 안 움직이게)
  const visitNow = save.shared.wanderer.visit;
  const stockPanel = visitNow ? [panel({ title: '우라하라 물건', aside: `${visitNow.tier}단계` }, note(visitNow.stock.map((st) => `${getWandererItem(st.itemId)?.name ?? st.itemId}${st.sold ? ' (팔림)' : ''}`).join(' · ')))] : [];

  let body: Node[];
  if (tab === 'form') body = formTab();
  else if (tab === 'stats') body = statsTab();
  else if (tab === 'traits') body = traitsTab();
  else if (tab === 'battle') body = battleTab();
  else if (tab === 'items') body = itemsTab();
  else if (tab === 'skins') body = skinsTab();
  else if (tab === 'call') body = callTab();
  else if (tab === 'transcend') body = transcendTab();
  else body = nestTab();

  // 테스트 모드 끄기 (GDD 112장 1): 어느 탭에서나 왼쪽 맨 아래 — 확인 창 뒤 끈다 (설정 > [정보] 줄과 같은 동작)
  const quit = panel({ title: '테스트 모드' }, row(button({ label: '테스트 모드 끄기', icon: 'i-quit', variant: 'danger', onClick: () => confirmDialog({
    title: '테스트 모드 끄기',
    body: '진짜 세이브로 돌아가 처음부터 다시 연다. 테스트 칸은 지우지 않고 남는다. 다시 켜려면 설정 > [정보] 버전 줄을 7번 누른다.',
    yes: '끄기', no: '아니요', danger: true,
    onYes: disableTestMode,
  }) })), note('끄는 법: 여기, 또는 설정 > [정보] > [테스트 모드 끄기], 또는 주소에 ?test=0.'));

  // 머리의 탭 5개 줄 대신 제목 토글 "테스트 · 진화체 ▾" (C.114)
  const title = viewTitle(TABS.map((t) => ({ id: t.id, label: t.label })), tab, (id) => redraw(id as TestTab), { prefix: '테스트' });
  lcdPage(root, { cls: 'bha-test-page', cols: '3fr 2fr' }, lcdHead({ title, sub: '전체 해금된 테스트 칸이다. 진짜 세이브는 읽지도 쓰지도 않는다.' }), [...body, quit], [summary, ...stockPanel]);

  // ── 진화 (GDD 17절 v6.313, C.607 — 사용자 2026-12-02 "진화랑 진화체 나눠놓은 이유가 없어. 이거 통일시키고, 진화할 때, 내가 원하는 진화체로 진화할 수 있게"):
  //    진화체 하나를 고르면 → 지금 단계보다 높으면 진짜 진화 연출(해방 동작·진화 연출·3번 터치 취소·특수 연출 포함, 조건 무시) · 낮거나 같으면 연출 없이 바로 바꾸기
  function formTab(): Node[] {
    const fSel = select(FACTIONS.map((f) => ({ value: f.id, label: f.name })), fid, '종족');
    fSel.onchange = () => {
      if (fSel.value !== fid) hd.onNewFaction(fSel.value);
    };
    const t = save.evolution.tierIndex; // 지금 단계 = t + 1
    const tiers = [...new Set(FORM_TABLE.map((f) => f.tier))].sort((a, b) => a - b);
    // 이름 옆 (속성&공격 타입) — 예 '마르티요 (물&물리)'. 데이터(elements·formCategoryOf)에서 읽고, 있는 것만 (C.654 사용자 2026-12-05)
    const traitsOf = (f: (typeof FORM_TABLE)[number]): string => {
      const parts = [(f.elements ?? []).map((e) => elementName(e, fid)).join('·'), (() => { const c = formCategoryOf(f, fid); return c ? ATTACK_CATEGORY_WORDS[c] : ''; })()].filter(Boolean);
      return parts.length ? ` (${parts.join('&')})` : '';
    };
    const optOf = (f: (typeof FORM_TABLE)[number], group: string) => ({ value: f.id, label: `${shownName(formName(f, fid))}${traitsOf(f)}${f.hidden ? ' (히든)' : ''}${f.retired ? ' (옛)' : ''}`, group });
    // 맨 위 = 지금 단계에서 갈 수 있는 다음 단계 진화체(진화 연출), 아래 = 전체(다른 단계 — 위면 진화, 아래·같으면 바로 바꾸기)
    const next = FORM_TABLE.filter((f) => f.tier === t + 2);
    const opts = [
      ...next.map((f) => optOf(f, `다음 진화 · ${t + 2}단계`)),
      { value: '', label: '1단계 (진화 전)', group: '1단계 · 바로 바꾸기' },
      ...tiers.filter((n) => n !== t + 2).flatMap((n) => FORM_TABLE.filter((f) => f.tier === n).map((f) => optOf(f, `${n}단계 · ${n > t + 1 ? '진화' : '바로 바꾸기'}`))),
    ];
    const formSel = select(opts, next[0]?.id ?? save.evolution.formId ?? '', '진화체');
    const how = el('span', 'bha-test__label');
    const showHow = () => {
      const id = formSel.value || null;
      const f = id ? FORM_TABLE.find((x) => x.id === id) : undefined;
      how.textContent = testEvolveMode(save, id) === 'evolve'
        ? `진화 연출 → ${f?.tier}단계${f && f.tier > t + 2 ? ` (먼저 ${f.tier - 1}단계 몸으로 바꾼 뒤)` : ''}`
        : '바로 바꾸기 (연출 없음)';
    };
    formSel.onchange = showHow;
    showHow();
    const go = button({ label: '이 진화체로', icon: 'i-evolve', variant: 'primary', onClick: () => {
      const id = formSel.value || null;
      if (id !== null && testEvolveMode(save, id) === 'evolve') {
        if (hd.onEvolveTo) return hd.onEvolveTo(id);
        const r = testEvolveTo(save, id); // 연출을 틀 화면이 없으면(시험) 바로 진화
        if (!r.ok) return showToast({ eyebrow: '테스트', title: '진화 못 함', meta: r.reason }, 0, 1600);
        saved('진화했다');
        return hd.onBodyChanged();
      }
      if (!setForm(save, id)) return;
      saved('진화체를 바꿨다');
      hd.onBodyChanged();
    } });
    return [panel({ title: '진화', aside: `지금 ${t + 1}단계 · ${FORM_TABLE.length + 1}종` },
      info([{ label: '지금', value: `${faction.tierNames[t]}${form ? ` · ${shownName(formName(form, fid))}` : ''}` }]),
      grid([['종족', fSel.el], ['진화체', formSel.el], ['방법', how]]),
      row(go),
      note('지금 단계보다 높은 진화체 = 진짜 진화(진화 연출·3번 터치 취소·특수 연출, 블록 칸·특성·도감·칭호 같음). 속성·노력치 같은 판정 조건은 무시하고 고른 진화체로 간다. 두 단계 이상 위면 먼저 바로 아래 단계 몸으로 바꾼 뒤 진화한다.'),
      note('지금 단계보다 낮거나 같은 진화체 = 연출 없이 바로 바꾸기. 종족을 바꾸면 테스트 칸을 그 종족으로 새로 만든다(전체 해금). 능력치는 그 진화체의 종족값 + 지금 노력치·입력값이다.'))];
  }

  // ── 능력치 (C.457, GDD v6.081 8절 · 사용자 2026-11-15 "스탯 수치 표기 바꾸라니까 왜 아직 999로 기준"): 능력치 숫자 ↔ 실제 값 둘 다로 넣는다 —
  //    한쪽을 넣으면 다른 쪽이 바로 바뀐다(실제 값 → 능력치는 이분 탐색). 원값 999 기준 대신 프리셋 [이 단계 최대]·[속도 상한]
  function statsTab(): Node[] {
    const max = BALANCE.provisional.stats.statMax;
    const raw = currentStats(save.evolution, fid); // 입력 칸 = 붕옥·초월자 배율 전 숫자 (setCustomStats 와 같은 기준)
    const REAL: Partial<Record<StatId, { unit: string; step: string; digits: number }>> = {
      hp: { unit: '최대 체력', step: '1', digits: 0 },
      aspd: { unit: '초에 1번', step: '0.01', digits: 2 },
      bspd: { unit: '초에 1개', step: '0.01', digits: 2 },
      def: { unit: '받는 피해 ×', step: '0.01', digits: 2 },
      spr: { unit: '받는 피해 ×', step: '0.01', digits: 2 },
    };
    const realOf = (k: StatId, v: number) => shownAtStat(save, k, v).value;
    const fmt = (k: StatId, x: number) => (REAL[k]!.digits === 0 ? String(Math.ceil(x - 1e-6)) : x.toFixed(REAL[k]!.digits));
    const rows = STAT_IDS.map((k) => {
      const num = numInput(raw[k], 0, max, statName(k, fid));
      const r = REAL[k];
      let realIn: HTMLInputElement | null = null;
      if (r) {
        realIn = el('input', 'bha-test__input');
        realIn.type = 'number';
        realIn.inputMode = 'decimal';
        realIn.step = r.step;
        realIn.min = '0';
        realIn.value = fmt(k, realOf(k, raw[k]));
        realIn.setAttribute('aria-label', `${statName(k, fid)} 실제 값 (${r.unit})`);
        const ri = realIn;
        num.oninput = () => { ri.value = fmt(k, realOf(k, Number(num.value) || 0)); };
        ri.onchange = () => {
          const v = statForShown(save, k, Number(ri.value));
          num.value = String(v);
          ri.value = fmt(k, realOf(k, v)); // 닿을 수 있는 값으로 맞춘다 (상한·정수 능력치)
        };
      }
      return { k, num, real: realIn };
    });
    const elemInputs = ELEMENT_DAMAGE_IDS.map((id) => [id, numInput(elemDmg[id] ?? 0, 0, TEST_ELEMENT_DAMAGE_MAX, `${elementDamageAbbr(id, fid)} 피해 %`)] as const);
    // 추가 데미지 입력 (GDD 7-3 v6.399, C.672): 일반 공격·블록 %
    const xd = save.evolution.testExtraDamage;
    const extraInputs = [['basic', '일반 공격 추가 데미지 %', numInput(xd?.basic ?? 0, 0, TEST_EXTRA_DAMAGE_MAX, '일반 공격 추가 데미지 %')], ['block', '블록 추가 데미지 %', numInput(xd?.block ?? 0, 0, TEST_EXTRA_DAMAGE_MAX, '블록 추가 데미지 %')]] as const;
    const want = (): Partial<Record<StatId, number>> => Object.fromEntries(rows.map((r) => [r.k, Number(r.num.value)]));
    const apply = button({ label: '적용', icon: 'i-check', variant: 'primary', onClick: () => {
      setCustomStats(save, want());
      setElementDamage(save, Object.fromEntries(elemInputs.map(([id, i]) => [id, Number(i.value)])));
      setExtraDamage(save, { basic: Number(extraInputs[0][2].value), block: Number(extraInputs[1][2].value) });
      saved('능력치를 넣었다');
      redraw();
    } });
    const reset = button({ label: '진화체 기본값으로', icon: 'i-loop', onClick: () => {
      resetStats(save);
      saved('진화체 기본값으로 되돌렸다');
      redraw();
    } });
    // 프리셋: 이 단계 최대 = 종족값 + 능력치 하나 노력치 상한(각 능력치를 따로 끝까지 — 합계 상한은 무시) · 속도 상한 = 지금 특성·장비로 닿는 가장 빠른 간격(능력치만 0.5초·1.7초, 최종 0.3초·1초)에 닿는 가장 작은 능력치
    const top = button({ label: '이 단계 최대', icon: 'i-rare', size: 'small', onClick: () => {
      const base = baseStatsOf(save.evolution, fid);
      const per = evCapsOf(save.evolution).perStatOf; // 4단계 = 999 − 종족값 (C.575)
      for (const r of rows) {
        r.num.value = String(Math.min(max, base[r.k] + per[r.k]));
        r.num.oninput?.(new Event('input'));
      }
    } });
    const capBtn = button({ label: '속도 상한', icon: 'i-timer', size: 'small', onClick: () => {
      const C = BALANCE.provisional.combat;
      for (const r of rows) {
        if (r.k !== 'aspd' && r.k !== 'bspd') continue;
        // 두 단계 (GDD 7절 v6.373): 능력치만으로는 0.5초·1.7초 끝 — 지금 특성·장비로 닿는 가장 빠른 값(최종 상한 이상)에 처음 닿는 능력치
        const best = Math.max(r.k === 'aspd' ? C.attackSecondsMin : C.spawnSecondsMin, shownAtStat(save, r.k, BALANCE.provisional.stats.statMax).value);
        r.num.value = String(statForShown(save, r.k, best));
        r.num.oninput?.(new Event('input'));
      }
    } });
    const g = el('div', 'bha-test__grid bha-test__grid--3');
    g.append(el('span', 'bha-test__label', ''), el('span', 'bha-test__label', '능력치'), el('span', 'bha-test__label', '실제 값'));
    for (const r of rows) g.append(el('span', 'bha-test__label', statName(r.k, fid)), r.num, r.real ?? el('span', 'bha-test__label', '= 능력치'));
    for (const [id, i] of elemInputs) g.append(el('span', 'bha-test__label', `${elementDamageAbbr(id, fid)} 피해 %`), i, el('span'));
    for (const [k, label, i] of extraInputs) { i.dataset.testExtra = k; g.append(el('span', 'bha-test__label', label), i, el('span')); }
    return [panel({ title: '능력치 직접 입력', aside: '능력치 ↔ 실제 값' }, g, row(apply, reset), row(top, capBtn),
      note('능력치 숫자나 실제 값(최대 체력·공격 간격·블록 간격·받는 피해 ×) 중 하나를 넣으면 다른 쪽이 따라 바뀐다. [적용]해야 들어간다. 붕옥·초월자 보너스는 그 위에 더 붙는다.'),
      note('이 단계 최대 = 종족값 + 능력치 하나 노력치 상한(능력치마다 따로 끝까지). 속도 상한 = 공격 0.3초·블록 1초에 닿는 가장 작은 능력치(능력치 상한으로도 못 닿으면 상한값). 입력값은 모험·등급전·연습·바로 전투 모두에 쓰인다(노력치는 0으로).'))];
  }

  function traitsTab(): Node[] {
    // C.755 (GDD 8-3 v6.485 — 사용자 2026-12-09 "블록 … 테스트기능도"): 얻을 수 있는 블록만(공격·보스, 패시브·파츠 없음), 묶음 = 속성 이름, 항목 = '속성 + 계열' 이름
    const ids = testBlockIds();
    const bodyForm = blockFormOf(save.evolution); // 고유 블록 = 정해 둔 이름 (C.1000)
    const opts = [{ value: '', label: '— 노멀 블록 —' }, ...ids.map((id) => {
      const t = getTrait(id);
      return { value: id, label: blockDisplayName(fid, id, bodyForm), group: t.boss ? '보스 블록' : `${elementName(t.element, fid)} 속성` };
    })];
    const cells = blockCells(save.build);
    const sels = save.build.slots.map((id, i) => select(cells[i]!.kind === 'main' ? [{ value: id!, label: `${blockDisplayName(fid, id!, bodyForm)} (메인 잠금)` }] : cells[i]!.kind === 'locked' ? [{ value: '', label: '착용 불가' }] : opts, id ?? '', `블록 칸 ${cells[i]!.no}`));
    const abil = select([{ value: '', label: '없음' }, ...STAT_IDS.map((s) => ({ value: s, label: abilityName(s, fid) }))], save.evolution.ability ?? '', '고유 특성');
    const apply = button({ label: '적용', icon: 'i-check', variant: 'primary', onClick: () => {
      setTraitSlots(save, sels.map((s) => s.value || null));
      setAbility(save, (abil.value || null) as StatId | null);
      saved('블록을 넣었다');
      redraw();
    } });
    const ownAll = button({ label: '모든 블록 보유에 넣기', icon: 'i-absorb', onClick: () => {
      const n = ownAllTestBlocks(save);
      saved(n > 0 ? `블록 ${n}개를 보유에 넣었다` : '이미 모든 블록을 가졌다');
      redraw();
    } });
    const clear = button({ label: '칸 모두 노멀로', icon: 'i-close', onClick: () => {
      clearTestSlots(save);
      saved('블록 칸을 모두 비웠다');
      redraw();
    } });
    // 속성 강화 설정: 속성마다 0~100 + [적용]
    const max = BALANCE.provisional.absorb.enhance.max;
    const enh = el('div', 'bha-test__grid bha-test__grid--3');
    for (const elId of ELEMENT_IDS.filter((e) => !isEnemyOnlyElement(e))) {
      const input = numInput(Math.min(max, save.build.enhance?.[elId] ?? 0), 0, max, `${elementName(elId, fid)} 속성 강화`);
      input.dataset.testEnhance = elId;
      const go = button({ label: '적용', size: 'small', onClick: () => {
        const v = setTestEnhance(save, elId, Number(input.value));
        saved(`${elementName(elId, fid)} 속성 강화 ${v}/${max}`);
        redraw();
      } });
      enh.append(el('span', 'bha-test__label', `${elementName(elId, fid)}`), input, go);
    }
    return [panel({ title: '블록 고르기', aside: `${ids.length}종` },
      grid([...sels.map((s, i) => [`칸 ${i + 1}`, s.el] as [string, Node]), ['고유 특성', abil.el]]), row(apply), row(ownAll, clear),
      note(`같은 블록은 한 칸에만 넣는다. 목록 = 실제로 얻을 수 있는 블록(공격·보스)만. 고유 특성 = 진화 순간 노력치 방향(능력치 ${STAT_IDS.length}종).`)),
    panel({ title: '속성 강화', aside: `속성마다 0~${max}` }, enh,
      note('속성마다 숫자를 넣고 [적용]. 그 속성 공격 블록 위력이 오릅니다.'))];
  }

  function battleTab(): Node[] {
    const foes = testFoes();
    const prev = lastBattle;
    const foeSel = select(foes.map((f) => ({
      value: f.id,
      label: f.kind === 'boss' ? bossName(f.id, fid) : enemyDexName(f.def, fid), // 도감 표기 (GDD 6-7 v6.210)
      group: f.kind === 'boss' ? '보스' : f.def.class === 'elite' ? '강적' : '일반',
    })), prev?.foeId ?? foes[0]?.id ?? '', '상대');
    const starSel = select(Array.from({ length: MAX_EXPEDITION_DIFFICULTY }, (_, i) => ({ value: String(i + 1), label: `★${i + 1}` })), String(prev?.star ?? recommendedDifficulty(save.evolution.tierIndex)), '난이도');
    const streak = numInput(prev?.streak ?? 0, 0, BALANCE.provisional.difficulty.streak.maxClears, '연속 클리어');
    const floorSel = select([{ value: '', label: '탑 아님' }, ...Array.from({ length: TOWER_FLOORS }, (_, i) => ({ value: String(i + 1), label: `${i + 1}층` }))], prev?.floor ? String(prev.floor) : '', '탑 층');
    const dodgeSel = select(Array.from({ length: DODGE_LEVELS }, (_, i) => ({ value: String(i + 1), label: `${i + 1}단계` })), String(lastDodge), '피하기 단계');
    const go = button({ label: '전투 들어가기', icon: 'i-attack', variant: 'primary', onClick: () => {
      lastBattle = { foeId: foeSel.value, star: Number(starSel.value), streak: Number(streak.value) || 0, floor: floorSel.value ? Number(floorSel.value) : null };
      hd.onBattle(lastBattle);
    } });
    return [panel({ title: '바로 전투', aside: `${foes.length}종` },
      grid([['상대', foeSel.el], ['★', starSel.el], ['연속', streak], ['탑 층', floorSel.el]]), row(go),
      note('들어가면 적 없이 [적 설정] 창이 뜬다 — 여기 값이 창의 처음 값이다. 창에서 적 종류·★·체력/공격력 배율·공격 여부·무적을 정하고 [확인]하면 적이 나오고, 쓰러뜨리면 창이 다시 뜬다(내 체력은 이어짐).'),
      note('탑 층을 고르면 ★·배율은 층 규칙(★ = ⌈층/10⌉, 구간 안 층마다 +4%, 50층 +20%). 결과는 테스트 칸 런 로그에만 남는다.')),
    panel({ title: '미니게임 피하기' }, grid([['단계', dodgeSel.el]]), row(button({ label: '피하기 시작', icon: 'i-attack', onClick: () => {
      lastDodge = Number(dodgeSel.value);
      hd.onDodge?.(lastDodge);
    } })))];
  }

  function advance(minutes: number): void {
    const rep = advanceTestTime(save, minutes);
    hd.persist();
    hd.onTimeAdvanced?.(rep);
  }

  // ── 진화 (GDD 109장 7): 지금 몸에서 다음 진화를 바로 — 판정은 진짜 진화와 같다(장착 특성·노력치·배부름·컨디션), 연출 포함 ──
  // ── 아이템 생성 (GDD 109장 7): 장비·소모품·먹이·꾸밈·재화 → 개수·등급·강화 넣고 [생성] ──
  function itemLabel(kind: TestItemKind, id: string): { label: string; group?: string } {
    if (kind === 'gear') {
      const g = parseTestGearId(id);
      if (!g) return { label: id };
      const kindName = gearKindName(g.kind, faction).replace(/ \d+$/, '');
      if (g.named) return { label: `${getGearNamed(g.named)?.name ?? g.named} (${kindName})`, group: '이름 있는 영웅 장비' };
      if (g.legend) return { label: `${getGearLegend(g.legend)?.name ?? g.legend} (${kindName})`, group: '전설 이름 장비' }; // GDD 9-1 v6.268
      return { label: kindName }; // 종류 × 옵션 줄 이름은 고르기 목록이 만든다(gearOption)
    }
    if (kind === 'engrave') return { label: `${engraveName(id, faction)} (${engraveGradeName(id)})`, group: engraveGradeName(id) }; // 각인석 (C.583)
    if (kind === 'wanderer') {
      const w = getWandererItem(id);
      return { label: w?.name ?? id, group: w ? WANDERER_GRADE_NAMES[w.grade] : undefined };
    }
    if (kind === 'consumable') return { label: consumableName(id) };
    if (kind === 'food') return { label: faction.foodNames[id as FoodId] ?? id };
    if (kind === 'cosmetic') {
      const c = getCosmetic(id);
      return { label: c ? `${cosmeticName(c, faction)}${save.shared.cosmetics.includes(id) ? ' (보유)' : ''}` : id, group: c ? categoryName(c.category) : undefined };
    }
    return { label: TEST_CURRENCY_NAMES[id as TestCurrency] ?? id };
  }
  /** 골드·영옥 직접 설정 (C.938, 사용자 2026-12-22 "테스트모드에서 골드도 맘대로 설정가능하게"): 넣은 숫자 그대로가 된다(더하기 아님) */
  function walletPanel(): HTMLElement {
    const field = (value: number, aria: string): HTMLInputElement => {
      const i = el('input', 'bha-test__input');
      i.type = 'text'; // number 칸은 잘못 쓴 글을 빈 값으로 줘서 이유를 못 알려 준다
      i.inputMode = 'numeric';
      i.value = String(value);
      i.setAttribute('aria-label', aria);
      return i;
    };
    const gold = field(save.shared.tradeCoins, TEST_CURRENCY_NAMES.gold);
    const jade = field(save.shared.jade, TEST_CURRENCY_NAMES.jade);
    const why = note('넣은 숫자가 그대로 가진 양이 된다.');
    why.setAttribute('role', 'status');
    const apply = button({ label: '설정', icon: 'i-check', variant: 'primary', onClick: () => {
      const bad = setTestWallet(save, { gold: gold.value, jade: jade.value });
      if (bad) {
        why.textContent = bad;
        return;
      }
      saved(`${TEST_CURRENCY_NAMES.gold} ${numText(save.shared.tradeCoins)} · ${TEST_CURRENCY_NAMES.jade} ${numText(save.shared.jade)}`);
      redraw();
    } });
    apply.dataset.act = 'test-wallet';
    return panel({ title: '골드·영옥 설정' }, grid([[TEST_CURRENCY_NAMES.gold, gold], [TEST_CURRENCY_NAMES.jade, jade]]), row(apply), why);
  }
  function itemsTab(): Node[] {
    const kindSel = select(TEST_ITEM_KINDS.map((k) => ({ value: k, label: TEST_ITEM_KIND_NAMES[k] })), lastItem.kind, '분류');
    const idWrap = el('span');
    let idSel = select([], '', '품목');
    // 장비 = 1차 종류 · 2차 등급으로 좁힌 목록 (사용자 2026-12-23 "설정한 것만 그 설정에 맞는 장비만 뜨게해. 안하면 모든 장비 다뜨고") — 줄 값 = '등급 품목'
    const gearKindSel = select([{ value: '', label: '전체' }, ...GEAR_ITEM_KINDS.map((k) => ({ value: k, label: gearKindName(k, faction).replace(/ \d+$/, '') }))], lastItem.gearKind, '종류');
    const gradeSel = select([{ value: '', label: '전체' }, ...GEAR_GRADES.map((g) => ({ value: g, label: GEAR_GRADE_NAMES[g] }))], lastItem.gearGrade, '등급');
    const valueOf = (c: TestGearChoice) => `${c.grade} ${c.id}`;
    const listed = (): TestGearChoice[] => testGearChoices((gearKindSel.value || null) as GearKind | null, (gradeSel.value || null) as GearGrade | null);
    const picked = (): TestGearChoice | undefined => listed().find((c) => valueOf(c) === idSel.value);
    const gearOption = (c: TestGearChoice) => {
      const p = parseTestGearId(c.id)!;
      const kindName = gearKindName(p.kind, faction).replace(/ \d+$/, '');
      if (p.legend || p.named) return { value: valueOf(c), ...itemLabel('gear', c.id) };
      return { value: valueOf(c), label: gearName({ kind: p.kind, grade: c.grade, opt: p.opt ?? undefined }, faction), group: `${gearGradeName({ kind: p.kind, grade: c.grade })} ${kindName}` };
    };
    const none = note('조건에 맞는 장비가 없습니다.');
    none.setAttribute('role', 'status');
    none.dataset.gearNone = '';
    const fillIds = () => {
      const k = kindSel.value as TestItemKind;
      const gear = k === 'gear';
      const list = gear ? listed() : [];
      idSel = gear ? select(list.map(gearOption), lastItem.id, '품목') : select(testItemIds(k).map((id) => ({ value: id, ...itemLabel(k, id) })), k === lastItem.kind ? lastItem.id : '', '품목');
      const empty = gear && list.length === 0;
      idWrap.replaceChildren(empty ? none : idSel.el);
      for (const n of gearRows) n.hidden = !gear;
      all.disabled = !gear || empty; // 자리는 그대로 (버튼 자리 고정)
      make.disabled = empty;
    };
    const count = numInput(lastItem.count, 1, TEST_ITEM_MAX, '개수');
    const plus = numInput(lastItem.plus, 0, BALANCE.provisional.gear.maxPlus, '강화');
    const starSel = select(Array.from({ length: MAX_DIFFICULTY }, (_, i) => ({ value: String(i + 1), label: `★${i + 1}` })), String(recommendedDifficulty(save.evolution.tierIndex)), '★');
    const g = grid([['분류', kindSel.el], ['종류', gearKindSel.el], ['등급', gradeSel.el], ['품목', idWrap], ['개수', count], ['강화', plus], ['★', starSel.el]]);
    // 종류·등급·강화·★ 줄(이름 + 칸)은 장비만
    const cells = [...g.children] as HTMLElement[];
    const gearRows = [...cells.slice(2, 6), ...cells.slice(10)];
    const remember = () => { lastItem = { kind: kindSel.value as TestItemKind, id: idSel.value, count: Number(count.value) || 1, plus: Number(plus.value) || 0, gearKind: gearKindSel.value, gearGrade: gradeSel.value }; };
    const all = button({ label: '전부 한 개씩 받기', icon: 'i-rare', onClick: () => {
      remember();
      const list = listed();
      const made = createTestGearList(save, list, { plus: lastItem.plus, star: Number(starSel.value) });
      hd.persist();
      checkTitlesNow(save, faction, hd.persist, 'gear'); // 만든 장비로 열리는 칭호 (GDD 11-3) — 테스트 칸에만
      showToast({ eyebrow: '테스트', title: made > 0 ? `장비 ${made}개 생성` : '못 넣었다', meta: `목록에 뜬 장비 ${list.length}개를 한 번씩. 보관함(${BALANCE.provisional.gear.cap}칸)이 차면 멈춘다.` }, 0, 2000);
      redraw();
    } });
    const make = button({ label: '생성', icon: 'i-check', variant: 'primary', onClick: () => {
      const k = kindSel.value as TestItemKind;
      const choice = k === 'gear' ? picked() : undefined;
      if (k === 'gear' && !choice) return;
      remember();
      const made = createTestItem(save, { kind: k, id: choice?.id ?? idSel.value, count: lastItem.count, ...(choice ? { grade: choice.grade } : {}), plus: lastItem.plus, star: Number(starSel.value) });
      hd.persist();
      checkTitlesNow(save, faction, hd.persist, 'gear'); // 만든 장비로 열리는 칭호 (GDD 11-3) — 테스트 칸에만
      const name = choice ? gearOption(choice).label : itemLabel(k, idSel.value).label;
      showToast({ eyebrow: '테스트', title: made > 0 ? `${name} ×${made} 생성` : '못 넣었다', meta: made < lastItem.count ? '보관 상한·보관함 가득·이미 보유는 그만큼 빠진다.' : '테스트 칸에만 저장한다. 진짜 세이브는 그대로 남는다.' }, 0, 1800);
      redraw();
    } });
    for (const s of [kindSel, gearKindSel, gradeSel]) s.onchange = fillIds;
    fillIds();
    return [walletPanel(), panel({ title: '아이템 생성', aside: TEST_ITEM_KIND_NAMES[kindSel.value as TestItemKind] }, g, row(make, all),
      note('장비는 종류와 등급을 고르면 맞는 것만 목록에 뜬다(둘 다 전체 = 모든 장비). [전부 한 개씩 받기]는 목록에 뜬 장비만 만든다. 장신구에는 레어가 없고, 전설은 이름 장비뿐이다. 강화는 전설만(공통 효과 세 줄 모두 그 단계).'),
      note('우라하라 물건은 사는 것과 같은 효과를 공짜로 낸다. 식량·소모품·뽑기권은 보관 상한까지(수련권은 제한 없음), 장비는 보관함이 차면 멈춘다. 꾸밈은 1개(보유)다. 골드·영옥·붕옥 재료 3종·초월 조각은 상한이 없다.'))];
  }

  // ── 스킨 끼워보기 (GDD 109장 7): 가진 것 상관없이 이 종족 스킨·꾸밈 전부 착용·해제 ──
  function skinsTab(): Node[] {
    // 모델 고르기 (C.434, GDD 17절 v6.036): 단계 모델(종족 설정 단계 이름) · 초월자 외형 · 스킨(단계·시작 외형 포함) · 그림 대기(자기 그림 없음 — 지금 진화체 그림으로 보임)
    const skins = testSkins(fid);
    const skinSel = select([{ value: '', label: '— 기본(진화체) —' }, ...skins.map((k) => {
      const def = k.group === 'skin' ? getSkin(k.id) : undefined;
      const group = k.group === 'skin' ? (def?.tierLook ? '단계 외형' : def?.startOnly ? '시작 외형' : '스킨') : MODEL_LOOK_GROUP_NAMES[k.group];
      return { value: k.id, label: `${k.label}${k.waiting ? ' (그림 대기)' : ''}${save.skin === k.id ? ' (착용 중)' : ''}`, group };
    })], save.skin ?? '', '스킨');
    const wearSkin = button({ label: '착용', icon: 'i-check', variant: 'primary', onClick: () => {
      if (!testWearSkin(save, skinSel.value || null)) return;
      saved(skinSel.value ? '스킨을 입혔다' : '스킨을 벗겼다');
      hd.onBodyChanged();
      redraw();
    } });
    const offSkin = button({ label: '해제', icon: 'i-quit', onClick: () => {
      testWearSkin(save, null);
      saved('스킨을 벗겼다');
      hd.onBodyChanged();
      redraw();
    } });
    const wearables = COSMETIC_ITEMS.filter((c) => c.category !== 'skin');
    const cosSel = select(wearables.map((c) => ({ value: c.id, label: `${cosmeticName(c, faction)}${isWorn(save, c) ? ' (착용 중)' : ''}`, group: categoryName(c.category) })), lastCos ?? wearables[0]?.id ?? '', '꾸밈');
    const wearCos = button({ label: '착용', icon: 'i-check', variant: 'primary', onClick: () => {
      lastCos = cosSel.value;
      if (!testWearCosmetic(save, cosSel.value)) return;
      saved('꾸밈을 입혔다');
      hd.onBodyChanged();
      redraw();
    } });
    const offCos = button({ label: '그 분류 해제', icon: 'i-quit', onClick: () => {
      const c = getCosmetic(cosSel.value);
      lastCos = cosSel.value;
      if (!c || c.category === 'skin') return;
      delete save.wear[c.category as keyof typeof save.wear];
      saved(`${categoryName(c.category)} 해제`);
      hd.onBodyChanged();
      redraw();
    } });
    const offAll = button({ label: '전부 해제', icon: 'i-loop', variant: 'danger', onClick: () => {
      testUnwearAll(save);
      saved('스킨·꾸밈을 모두 벗겼다');
      hd.onBodyChanged();
      redraw();
    } });
    return [
      panel({ title: '스킨', aside: `${skins.length}종` }, grid([['스킨', skinSel.el]]), row(wearSkin, offSkin),
        note(skins.length ? '가진 것 상관없이 이 종족이 입을 수 있는 모델·스킨 전부를 보인다(단계 모델·초월자 외형·상점에 안 나오는 단계 외형 포함). 그림 대기 = 자기 그림이 아직 없어 지금 진화체 그림으로 보인다.' : '이 종족은 스킨 데이터가 없다.')),
      panel({ title: '꾸밈', aside: `${wearables.length}종` }, grid([['꾸밈', cosSel.el]]), row(wearCos, offCos), row(offAll),
        note('안 가진 꾸밈은 입힐 때 테스트 칸에 보유로 넣는다.')),
    ];
  }

  function nestTab(): Node[] {
    const sp = seg(TEST_SPEEDS.map((v) => ({ id: String(v), label: `×${v}` })), String(testSpeed()), (id) => {
      setTestSpeed(Number(id));
      setExpSpeed(testSpeed()); // 원정 시작 배속도 같이
      redraw();
    }, { small: true });
    const risk = numInput(save.nest.risk, 0, BALANCE.provisional.risk.limit, faction.riskGaugeName);
    const hunger = numInput(save.nest.hunger, 0, 100, '허기');
    const cond = numInput(save.nest.condition, 0, 100, '컨디션');
    const hp = numInput(Math.round(homeHpOf(save.nest) * 100), 0, 100, '체력 %');
    const apply = button({ label: '적용', icon: 'i-check', variant: 'primary', onClick: () => {
      setNestValues(save, { risk: Number(risk.value), hunger: Number(hunger.value), condition: Number(cond.value), hp: Number(hp.value) });
      saved('둥지 값을 넣었다');
      redraw();
    } });
    return [
      panel({ title: '속도 (전투·모험)' }, sp, note('전투는 전투 화면 배속에 곱한다. 모험은 시작 배속에 쓴다.')),
      panel({ title: '리스크·허기·컨디션·체력' }, grid([[faction.riskGaugeName, risk], ['허기', hunger], ['컨디션', cond], ['체력 %', hp]]), row(apply)),
      // 시간 앞당기기 (GDD 102-7·109장 7): 배부름·돌봄·대기 보상·먹이 한도(10분)·빈사(48시간)·사망을 바로 본다
      ...(hd.onTimeAdvanced ? [panel({ title: '시간 앞당기기' },
        row(...TEST_TIME_STEPS.map((t) => button({ label: t.label, icon: 'i-timer', size: 'small', variant: 'primary', onClick: () => advance(t.minutes) }))),
        row(...[12, 48, 72].map((hr) => button({ label: `+${hr}시간`, icon: 'i-timer', size: 'small', onClick: () => advance(hr * 60) }))),
        note('그 시간만큼 지난 것처럼 셈한다 (배부름·컨디션·교감·대기 보상·식사 10분 한도·돌봄 요청·빈사·사망). 셈한 뒤 방으로 간다.'))] : []),
      ...(hd.onMiniGame ? [panel({ title: '옛 수련 미니게임' },
        row(...TRAINING_GAMES.map((g) => button({ label: faction.training.games[g].name, icon: 'i-play', size: 'small', onClick: () => hd.onMiniGame!(g) }))),
        note('수련장에서 뺀 미니게임. 수련권·조건 없이 바로 한 판, 결과는 테스트 칸에 남는다.'))] : []),
      panel({ title: '테스트 칸' }, row(
        button({ label: '테스트 칸 초기화', icon: 'i-loop', variant: 'danger', onClick: hd.onReset }),
      ), note('초기화하면 테스트 칸을 지우고 처음 화면으로 간다. 테스트 모드 끄기는 맨 아래에 있다.')),
    ];
  }

  // ── 불러오기 (GDD 112장 2): 무작위로 뜨는 것을 바로 부른다. 줄마다 고르기 → [지금 부르기] · 걷기 ──
  // ── 붕옥·초월자 (C.434, GDD 17절 v6.036): 테스트 칸은 붕옥 등장·공명 + 두 캐릭터가 켜진 채. 초월자 6종 바로 얻기(추천안 = 합체 흐름 대신 바로 지급) · 트랙 전환 ──
  function transcendTab(): Node[] {
    const owned = new Set(save.transcendentDex.map((x) => x.id));
    const grants = testTranscendents().map((t) => button({
      label: `${t.name}${owned.has(t.id) ? ' ✓' : ''}`, icon: 'i-evolve', size: 'small', variant: owned.has(t.id) ? undefined : 'primary',
      onClick: () => {
        const r = testGrantTranscendent(save, t.id);
        if (!r) return;
        hd.persist();
        showToast({ eyebrow: '테스트', title: r === 'added' ? `초월자 ${t.name} 얻음` : `초월자 ${t.name} 트랙으로`, meta: '지금 캐릭터들을 이어받은 초월자 트랙(합체와 같은 이어받기). 두 캐릭터는 그대로 남는다.' }, 0, 1800);
        hd.onTrackChanged?.();
      },
    }));
    const tracks = testTrackIds(save);
    const nameOf = (t: (typeof tracks)[number]) => (t.transcendentId ? `초월자 ${testTranscendents().find((x) => x.id === t.transcendentId)?.name ?? t.transcendentId}` : `${FACTIONS.find((f) => f.id === t.factionId)?.name ?? t.factionId} 트랙`);
    const trackSel = select(tracks.map((t) => ({ value: t.id, label: `${nameOf(t)}${t.current ? ' (지금)' : ''}`, group: t.transcendentId ? '초월자' : '캐릭터' })), tracks.find((t) => !t.current)?.id ?? tracks[0]?.id ?? '', '트랙');
    const go = button({ label: '이 트랙으로', icon: 'i-swap', variant: 'primary', onClick: () => {
      if (!switchTrack(save, trackSel.value)) return;
      hd.persist();
      hd.onTrackChanged?.();
    } });
    const h = save.hogyoku;
    // 초월 조각 (GDD 12-4 v6.048, C.441): 전용 블록 강화 시험용
    const shards = button({ label: '초월 조각 +100', icon: 'i-rare', size: 'small', onClick: () => {
      save.shared.transcendShards += 100;
      hd.persist();
      showToast({ eyebrow: '테스트', title: `초월 조각 ${save.shared.transcendShards}`, meta: '상태 화면 「전용 블록 강화」에서 쓴다.' }, 0, 1800);
      redraw();
    } });
    // 붕옥 재료 3종 (C.457 사용자 2026-11-15 '붕옥 재료들 없어서 강화를 못 해봄'): 붕옥 > 개발의 강화 트랙 3개 재료
    const matLine = () => HOGYOKU_TRACK_IDS.map((t) => `${HOGYOKU_MATERIAL_NAMES[t]} ${materialHave(save, t)}`).join(' · ');
    const mats = button({ label: `재료 각 +${TEST_HOGYOKU_MATERIAL_STEP}`, icon: 'i-rare', size: 'small', variant: 'primary', onClick: () => {
      testAddHogyokuMaterials(save);
      hd.persist();
      showToast({ eyebrow: '테스트', title: `붕옥 재료 각 +${TEST_HOGYOKU_MATERIAL_STEP}`, meta: matLine() }, 0, 1800);
      redraw();
    } });
    // 전투 모드 (GDD 12-4 이치고 천년혈전, C.460): 모드 체인지 초월자를 그 모드로 바로 — 트랙이 없으면 얻고(위 '초월자 얻기'와 같음) 모드를 고른 뒤 그 트랙으로. 모험 중에도 바꿈(테스트)
    const modeBtns = testTranscendents().flatMap((t) => kitModesOf(t.id).length < 2 ? [] : kitModesOf(t.id).map((m) => button({
      label: `${t.name} · ${m.name}${save.transcendentId === t.id && kitModeChoices(save).find((c) => c.current)?.id === m.id ? ' ✓' : ''}`, icon: 'i-swap', size: 'small',
      onClick: () => {
        if (save.transcendentId !== t.id && !testGrantTranscendent(save, t.id)) return;
        switchKitMode(save, m.id, true);
        hd.persist();
        showToast({ eyebrow: '테스트', title: `${t.name} 전투 모드 ${m.name}`, meta: '상태 화면 「전투 모드」와 같다. 연습 전투·모험에서 바로 본다.' }, 0, 1800);
        hd.onTrackChanged?.();
      },
    })));
    return [
      ...(modeBtns.length ? [panel({ title: '전투 모드 (초월자)' }, row(...modeBtns), note('모드 체인지 초월자(이치고 기본/천년혈전)를 그 모드로 바로 간다. 없으면 얻고 간다.'))] : []),
      panel({ title: '붕옥 재료', aside: `각 +${TEST_HOGYOKU_MATERIAL_STEP}` }, row(mats), note(`${matLine()} — 붕옥 > 개발에서 강화 트랙 3개(재료별)를 올린다.`)),
      panel({ title: '초월자 얻기', aside: `${owned.size}/${testTranscendents().length}` }, row(...grants),
        note('누르면 그 초월자 트랙을 만들어 바로 간다(이미 있으면 그 트랙으로). 진짜 합체(개발 100%·1위 조건·두 캐릭터 초기화)는 거치지 않는다.')),
      panel({ title: '초월 조각', aside: String(save.shared.transcendShards) }, row(shards), note('초월자 전용 블록(아이젠·이치고 등 kit 블록) 강화 재료 — 상태 화면 「전용 블록 강화」. 진짜 게임에선 초월자로 이긴 전투마다 나온다.')),
      panel({ title: '초월자 트랙 전환', aside: `${tracks.length}개` }, grid([['트랙', trackSel.el]]), row(go),
        note(`붕옥 ${h.tabOpen ? '등장' : '닫힘'} · ${h.resonance ? '공명' : '공명 전'} — 테스트 칸은 늘 켜 둔다. 방 더보기의 트랙 전환과 같다.`)),
    ];
  }

  function callTab(): Node[] {
    const done = (msg: string, meta: string) => {
      hd.persist();
      showToast({ eyebrow: '테스트', title: msg, meta }, 0, 1800);
      redraw();
    };
    // 우라하라 (GDD 85장 5번): 숨은 단계 1~n → 그 단계 등급표로 물건을 뽑는다
    const visit = save.shared.wanderer.visit;
    const tierSel = select(Array.from({ length: TEST_WANDERER_TIERS }, (_, i) => ({ value: String(i + 1), label: `${i + 1}단계` })), String(visit?.tier ?? lastCall.tier), '상인 단계');
    const callW = button({ label: '지금 부르기', icon: 'i-check', variant: 'primary', onClick: () => {
      lastCall = { ...lastCall, tier: Number(tierSel.value) };
      testCallWanderer(save, lastCall.tier);
      done('우라하라를 불렀다', '밖으로 → 시장 → [우라하라]에서 산다. 15분 뒤 떠난다.');
    } });
    const rerollW = button({ label: '물건 다시 뽑기', icon: 'i-loop', disabled: !visit, onClick: () => {
      if (testRerollWanderer(save)) done('물건을 다시 뽑았다', '팔린 칸도 새로 채운다.');
    } });
    const sendW = button({ label: '보내기', icon: 'i-quit', disabled: !visit, onClick: () => {
      if (testSendWanderer(save)) done('우라하라를 보냈다', '다음 모험에서 다시 마주칠 수 있다.');
    } });
    // 돌봄 요청 (GDD 82장)
    const care = save.nest.careRequest;
    const careSel = select(CARE_ACTIONS.map((a) => ({ value: a, label: faction.nestActions[a] })), care?.action ?? lastCall.care, '돌봄 요청');
    const callC = button({ label: '지금 부르기', icon: 'i-check', variant: 'primary', disabled: save.nest.dead, onClick: () => {
      lastCall = { ...lastCall, care: careSel.value as CareAction };
      if (testCallCare(save, lastCall.care)) done('돌봄 요청을 띄웠다', `방에서 [${faction.nestActions[lastCall.care]}]로 응답한다. ${BALANCE.provisional.nest.careRequest.holdMinutes}분 동안 남는다.`);
    } });
    const clearC = button({ label: '걷기', icon: 'i-quit', disabled: !care, onClick: () => {
      if (testClearCare(save)) done('돌봄 요청을 걷었다', '다음 요청은 진짜 간격 뒤에 온다.');
    } });
    // 대기 보상 (GDD 92장)
    const idleSel = select(TEST_IDLE_HOURS.map((h) => ({ value: String(h), label: `${h}시간` })), String(lastCall.idleHours), '대기 보상 시간');
    const callI = button({ label: '지금 부르기', icon: 'i-check', variant: 'primary', onClick: () => {
      lastCall = { ...lastCall, idleHours: Number(idleSel.value) };
      if (testCallIdle(save, lastCall.idleHours)) done('대기 보상을 쌓았다', '방 [대기 보상] 아이콘에서 받는다. 허기·컨디션은 그대로다.');
    } });
    const clearI = button({ label: '비우기', icon: 'i-quit', disabled: !save.idlePending, onClick: () => {
      if (testClearIdle(save)) done('대기 보상을 비웠다', '받지 않고 버렸다.');
    } });
    // 원정 이벤트 타일·바퀴 변이 (GDD 25-5 ③④): 원정 안에서만 뜨므로 다음 자유 원정 출발 때 놓는다
    const force = getTestExpeditionForce();
    const evSel = select([{ value: '', label: '— 없음 —' }, ...testEventTiles(fid).map((id) => ({ value: id, label: tileName(id, fid) }))], force.eventTile ?? '', '이벤트 타일');
    const mutSel = select([{ value: '', label: '— 없음 —' }, ...testMutations().map((id) => ({ value: id, label: mutationName(id, fid) }))], force.mutation ?? '', '바퀴 변이');
    const callE = button({ label: '다음 모험에 부르기', icon: 'i-check', variant: 'primary', onClick: () => {
      const f = setTestExpeditionForce({ eventTile: evSel.value || null, mutation: mutSel.value || null });
      showToast({ eyebrow: '테스트', title: f.eventTile || f.mutation ? '다음 모험에 부른다' : '예약 없음', meta: '다음 스토리 모험 준비 단계에서 이벤트 타일은 첫 빈 칸에, 변이는 1바퀴에 놓인다.' }, 0, 1800);
      redraw();
    } });
    const clearE = button({ label: '예약 취소', icon: 'i-quit', disabled: !force.eventTile && !force.mutation, onClick: () => {
      setTestExpeditionForce({ eventTile: null, mutation: null });
      redraw();
    } });
    const forced = [force.eventTile ? tileName(force.eventTile, fid) : null, force.mutation ? mutationName(force.mutation, fid) : null].filter(Boolean).join(' · ');
    // 일반 모험 챕터 잠금 (C.720 — 검수 1208 #14): n챕터까지 일반 클리어로 → 다음 챕터·그 챕터들 어려움이 열린다
    const chapCleared = CHAPTERS.filter((c) => c.stages.every((st) => isCleared(save.adventure, st.id, 'normal'))).length;
    const chapSel = select(Array.from({ length: CHAPTERS.length + 1 }, (_, i) => ({ value: String(i), label: i === 0 ? '모두 잠금' : `${i}챕터까지` })), String(chapCleared), '클리어 처리할 챕터');
    const callChap = button({ label: '클리어 처리', icon: 'i-check', variant: 'primary', onClick: () => {
      const n = Number(chapSel.value);
      testClearChapters(save, n);
      done(n === 0 ? '챕터 기록을 지웠다' : `${n}챕터까지 클리어 처리했다`, n >= CHAPTERS.length ? '모든 챕터·어려움이 열렸다' : `${n + 1}챕터가 열렸다`);
    } });
    return [
      panel({ title: '챕터 잠금', aside: `${chapCleared}챕터 클리어` }, grid([['챕터', chapSel.el]]), row(callChap)),
      panel({ title: '우라하라', aside: visit ? `와 있음 · ${visit.tier}단계` : '없음' }, grid([['단계', tierSel.el]]), row(callW, rerollW, sendW),
        note('단계가 높을수록 영웅·전설 물건이 잘 나온다. 와 있으면 새 상인으로 바꾼다. 물건 목록은 오른쪽 맨 아래에 보인다.')),
      panel({ title: '돌봄 요청', aside: care ? `${faction.nestActions[care.action]} 요청 중` : '없음' }, grid([['요청', careSel.el]]), row(callC, clearC),
        note(save.nest.dead ? '사망 상태에서는 요청이 오지 않는다.' : '방 아래 독 버튼에 요청 표시가 붙는다.')),
      panel({ title: '대기 보상', aside: save.idlePending ? `${Math.round(save.idlePending.hours * 10) / 10}시간 쌓임` : '없음' }, grid([['시간', idleSel.el]]), row(callI, clearI),
        note('그 시간만큼 자동 모험을 한 것으로 쌓는다. 시간까지 흐르게 하려면 [둥지·시간] 탭의 시간 앞당기기를 쓴다.')),
      panel({ title: '모험 이벤트', aside: forced || '예약 없음' }, grid([['이벤트 타일', evSel.el], ['바퀴 변이', mutSel.el]]), row(callE, clearE),
        note('모험 안에서만 뜨는 것이라 다음 스토리 모험 출발 때 놓는다(첫 진화 전 모험은 제외). 예약은 이 실행 동안만 남는다.')),
    ];
  }
}
