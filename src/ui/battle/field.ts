// 무대: 이름·상태 칩·체력 줄·몸 그림·펫 (battleView.ts 에서 나눔, C.940)

import { raceTag } from '../bha/raceTag';
import { enemyPatternKind } from '../../data/enemies';
import { formReleaseCutin, tryGetForm } from '../../data/evolution';
import { pickFaction } from '../../data/schema';
import { maxChain, evoExecLinesOf, chainCapOf, evoChainTierOf, evoHardenName } from '../../engine/combat';
import { evoText } from '../../data/evolution/uniques';
import { statusMarkRow } from '../bha/statusMarks';
import { petName } from '../../inventory';
import { petBuddy, setPetStanding } from '../bha/pet';
import { roomOf } from '../../engine/faction';
import { el } from '../bha/dom';
import { setV2GaugeCap, v2Chip, v2Gauge, v2Notice } from '../bha/v2/components';
import { setHpBar, type HpBar } from '../bha/v2/battle';
import { animOf, switchAnim } from '../bha/animPlayer';
import { heroEl, heroAltEl, foeArtOf, foeEl, heroArtOf, PATTERN_VIEW, headGaugeEl, type HeadGauge, hpNumbers } from '../bha/battle';
import { elementColor, elementDot, elementMark } from '../bha/element';
import { elementName } from '../../data/elements';
import { layeredArt } from '../../data/art/manifest';
import { tryGetTranscendent } from '../../data/transcendents';
import { battleLabels } from '../labels';
import { LIVE_FLAMES, mountLiveFlame } from '../bha/liveFlame';
import { hookAudioUnlock } from '../fx';
import { loadFxSettings, prefersReducedMotion } from '../fxSettings';
import { shownName } from '../displayName';
import { safeStorage } from './text';
import type { BattleCtx } from './ctx';

/** 무대: 이름·상태 칩·체력 줄·몸 그림·펫 */
export function setupField(ctx: BattleCtx): void {
  const { opts, faction, s } = ctx;
  // 전투 기반 (C.436): 블록·계열·해방 이름은 기반 종족(bf), 리스크·패배 상태·사냥터 같은 트랙 몫은 트랙 종족(faction)
  const bf = opts.combatFaction ?? faction;
  const labels = {
    ...battleLabels(bf, opts.tierIndex ?? 0, s.params.liberationUnique, s.params.liberationUnique ? formReleaseCutin(opts.formId ? tryGetForm(opts.formId) : undefined, bf.id) : null),
    riskGauge: faction.riskGaugeName, defeatState: faction.defeatStateName, huntingGround: faction.huntingGroundName, factionName: faction.name,
  };
  // 초월자 해방 이름 (GDD 12-4 v6.048 — 아이젠 = 붕옥 융합): 초월자 데이터 kit.liberationName
  if (s.params.kit) labels.liberation = { ...labels.liberation, name: s.params.kit.liberationName, cutin: s.params.kit.riskRelease || s.params.kit.riskDrain ? s.params.kit.liberationName : `${s.params.kit.liberationName}!` };
  const p = s.params;
  const enemy = s.enemy.def;
  const enemyName = shownName(pickFaction(enemy.name, faction.id));
  const top = maxChain(p);
  /** 지금 체인 상한 (C.514 현음: 진화체 chainExtend — 4, 만해 5). 바 묶음·체인 표시는 이것, 체인3 칩·연출 단계는 top(계열 단계) */
  const capNow = () => chainCapOf(s);
  /** 계열 단계를 넘긴 체인의 기술 이름 (C.514 현음 '사현'·'칠성') */
  const overTierName = (chain: number): string | null => {
    const t = chain > top ? evoChainTierOf(s, chain) : null;
    return t ? evoText(t.name, bf.id) : null;
  };
  const hardName = evoText(evoHardenName(p) ?? undefined, bf.id);
  const cap = p.trayCapacity;
  /** 설정 화면 '전투 효과' (피해 숫자·진동·효과음·흔들림). 전투 시작 때 읽는다 */
  const fx = loadFxSettings(safeStorage());
  if (fx.sound) hookAudioUnlock();
  /** 적 속성 칩 (GDD 20-2): 적 속성만 — 약점 속성은 보여 주지 않는다 (C.704, 사용자 2026-12-08 "전투창에 적 약점 속성 보여주지 마". 상성 계산은 그대로) */
  // 보스 기믹 element 는 전투 중 속성이 바뀐다 (GDD 35장) — 칩은 지금 속성(s.enemy.def)으로 다시 그린다
  const fillElementChip = (c: HTMLElement): HTMLElement => {
    const elId = s.enemy.def.element;
    c.replaceChildren(elementMark(elId, faction.id));
    return c;
  };
  const elementChip = (): HTMLElement => fillElementChip(el('span', 'bha-chip bha-chip--attr'));
  /** 적 속성 = 적 체력 바 앞(왼쪽) 동그란 속성 그림만 (GDD 7-4, 사용자 2026-12-14 "별도 카드로 적 속성 띄우지 말고, 그냥 체력바 앞에 속성 이미지 동그란거만"): 바 위치·폭은 그대로, 바 앞 여백에 */
  const foeElDot = el('span', 'bha-v2hp__el');
  const fillFoeElDot = (): void => {
    foeElDot.replaceChildren(elementDot(s.enemy.def.element, faction.id));
    foeElDot.title = elementName(s.enemy.def.element, faction.id);
  };
  fillFoeElDot();

  // ── 1. 적 이름·약점 (필드 위 한 줄 왼쪽, v2 칩) ──
  const foeName = el('div', 'bha-v2foename');
  const foeTitle = el('h1', 'bha-display bha-lg bha-v2foename__text', enemyName);
  foeTitle.title = enemyName; // 칩에 밀려 말줄임이 되어도 전체 이름 (C.160)
  foeName.append(foeTitle, ...(s.enemy.def.hideRace ? [] : [raceTag(s.enemy.def, faction.id)])); // 적 종족 글자 (GDD 6-7)
  const isBoss = !!opts.boss || (!!s.boss && !s.boss.setup.rule); // 상대 규칙이 보스 장치만 빌린 전투는 보스가 아니다 (GDD 11-2)
  if (isBoss) foeName.append(v2Chip('보스', 'danger')); // 보스 기믹이 있으면 보스 (테스트 바로 전투는 opts.boss 없이 들어온다, C.160)
  else if (enemy.class === 'elite') foeName.append(v2Chip('강적', 'danger'));
  const foeHead = el('header', 'bha-v2foehead');
  foeHead.append(foeName);
  // 필드 가운데 칩 줄 (C.160, 핸드오프 Battle.dc.html 의 '강공격·봉인' 칩 자리 left 290·top 45): 알림·임시·패턴·페이즈·졸개 칩을 나·적 그림 사이에 세로로 쌓는다.
  // 위 한 줄에 다 넣으면 적 이름이 말줄임으로 사라지고 칩끼리 겹쳤다 (GDD 98장 A5)
  const fieldTags = el('div', 'bha-v2fieldtags');
  if (opts.notice) fieldTags.append(v2Notice('', opts.notice, 'i-info'));

  const patternView = PATTERN_VIEW[enemyPatternKind(enemy)];
  const patternChipEl = (): HTMLElement => v2Chip(patternView!.label, 'default', { icon: patternView!.icon });
  if (opts.rule) {
    const ruleChip = v2Chip(`규칙 · ${opts.rule.name}`, 'danger', { icon: 'i-info' });
    ruleChip.title = opts.rule.line;
    ruleChip.dataset.duelRule = opts.rule.name;
    fieldTags.append(ruleChip);
  }
  if (patternView) fieldTags.append(patternChipEl());
  // 보스 페이즈 칩 (GDD 25-3): 지금 페이즈 / 전체 페이즈
  const phaseChip = v2Chip('', 'danger', { icon: 'i-warn' });
  phaseChip.classList.add('bha-battle__phase');
  const phaseText = () => `페이즈 ${s.boss?.phase ?? 1}/${(s.boss?.setup.phases.length ?? 0) + 1}`;
  if (s.boss && !s.boss.setup.rule) {
    phaseChip.append(el('span', '', phaseText()));
    fieldTags.append(phaseChip);
  }
  // 졸개 칩 (보스 기믹 summon, GDD 35장): 졸개가 서 있는 동안 체력 표시
  const minionText = el('span');
  const minionChip = v2Chip('', 'danger', { icon: 'i-guard' });
  minionChip.classList.add('bha-battle__minion');
  minionChip.append(minionText);
  minionChip.hidden = true;
  if (s.boss?.setup.gimmick === 'summon') fieldTags.append(minionChip);

  // ── 2. 유닛 두 칸: 머리 위 게이지 / 그림 / 체력 바 (GDD 18-6, 핸드오프 필드 200px) ──
  // 머리 위 게이지: 적 = 강공격 예고(시전 바, 항상 한 칸 자리를 지킨다) + 방어 자세, 나 = 봉인 + 막기. 엔진 이벤트·상태에서 읽기만 한다
  const castGauge = headGaugeEl('cast', 'i-cast', '강공격 예고');
  const stanceGauge = headGaugeEl('stance', 'i-guard');
  const sealGauge = headGaugeEl('seal', 'i-seal');
  const guardGauge = headGaugeEl('guard', 'i-guard');
  const weakenGauge = headGaugeEl('weaken', 'i-heal');
  ctx.blockedUntil = 0;
  ctx.blockedDamage = 0;
  const heads = (...gauges: HeadGauge[]): HTMLElement => {
    const h = el('div', 'bha-unit__heads');
    h.append(...gauges.map((g) => g.root));
    return h;
  };
  const foeHeads = heads(castGauge, stanceGauge);
  foeHeads.dataset.help = 'battle.cast';
  const meHeads = heads(sealGauge, guardGauge, weakenGauge);
  const totals = { seal: 0, guard: 0, stance: 0, weaken: 0 };

  const foe = foeEl(enemy.class === 'elite' ? 'foe-b' : 'foe-a', elementColor(enemy.element), foeArtOf(opts.foeLook ?? enemy.id, opts.foeWeapon));
  // 내 그림 한 장 (몸통박치기 연출 대상, GDD 17-4). 그림 파일이 없으면 자리표시 도형
  const heroArt = heroArtOf(roomOf(faction), faction.id, opts.tierIndex ?? 0, opts.skinId);
  const hero = heroEl(heroArt);
  // 두 번째 해방 중 몸 그림 (C.456 무월 — 초월자 데이터 kit.mastery.releaseArt, 몸 뒤·몸 앞 불꽃 레이어). 데이터·그림 파일이 없으면 null(그림 그대로)
  const secondArtKey = s.params.kit ? tryGetTranscendent(s.params.kit.id)?.kit?.mastery?.releaseArt : undefined;
  const secondArt = secondArtKey ? layeredArt(secondArtKey, (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/') : null;
  const heroSecond = secondArt ? heroAltEl(hero.body, secondArt) : null;
  // 프레임 애니 (GDD 26장): 있는 동작만. 없으면 null / 없는 동작은 기존 연출. 해방 중 바꿔 입은 몸이 종이인형이면(C.465 무월) 그동안 그 몸이 동작을 받는다
  const heroAnimBase = animOf(hero.root);
  const heroAnim = heroSecond?.anim ? switchAnim(heroAnimBase, heroSecond.anim, () => heroSecond.on) : heroAnimBase;
  // 실시간 불꽃 (C.461, 도트 세션 live.py): 그림 데이터 layers.live 가 있으면 몸 뒤를 캔버스로 — 불이 장면에 남아 돌진하면 뒤로 끌린다. 동작 줄이기면 PNG 레이어 그대로
  const liveData = secondArt?.layers?.live ? LIVE_FLAMES[secondArt.layers.live] ?? null : null;
  const liveFlame = liveData && secondArt && hero.body.parentElement && !prefersReducedMotion()
    ? mountLiveFlame(hero.body.parentElement, hero.body, liveData, {
      scale: secondArt.fieldScale ?? secondArt.scale,
      dyPct: secondArt.offsetY,
      dashOf: () => {
        const t = getComputedStyle(hero.root).transform;
        if (!t || t === 'none') return [0, 0];
        const m = new DOMMatrixReadOnly(t);
        return [m.e, m.f];
      },
    })
    : null;
  const foeAnim = animOf(foe);

  // 체력 바 (핸드오프 게이지 hp·foe + 숫자 "78 / 108" — 숫자는 막대 안, GDD 127장 1): 값만 제자리에서 바꾼다
  const hpBar = (kind: 'hp' | 'foe', label: string, now: number, max: number): HpBar => {
    const root = el('div', 'bha-v2hp');
    const gauge = v2Gauge(kind, 100, { width: '184px', label });
    const num = el('span', 'bha-num bha-sm bha-b');
    const nowEl = el('span', '', String(now));
    const maxEl = el('span', 'bha-t2', ` / ${max}`);
    maxEl.style.fontWeight = '500';
    num.append(nowEl, maxEl);
    root.append(gauge, num);
    return { root, gauge, nowEl, maxEl };
  };
  const enemyHp = hpBar('foe', '적 체력', hpNumbers(s.enemy.hp, s.enemy.maxHp).now, hpNumbers(s.enemy.hp, s.enemy.maxHp).max);
  // 빈사 중 내 체력 = 지금 / 원래 최대 (GDD 3절 v6.320, C.610): 엔진 최대(상한 10%) × playerHpShown — 막대도 원래 최대 기준, 상한 위는 막힌 구간
  const shownMaxHp = (): number => s.player.maxHp * (s.params.playerHpShown ?? 1);
  const playerHp = hpBar('hp', '내 체력', hpNumbers(s.player.hp, shownMaxHp()).now, hpNumbers(s.player.hp, shownMaxHp()).max);
  setV2GaugeCap(playerHp.gauge, s.params.playerHpShown && s.params.playerHpShown > 1 ? 1 / s.params.playerHpShown : null);
  playerHp.root.dataset.help = 'battle.hp'; // 각본 전투 카드 대상 (C.199)
  hero.root.dataset.help = 'battle.hero'; // 각본 전투 '일반 공격은 자동' 카드 대상 (GDD 224장 1)
  /** 적 체력 바: 무적 적(수련장 기본 훈련 인형 · 적 설정 창 '무적', GDD 8-9 v6.316)은 늘 가득 + 숫자 '∞' (C.605) */
  const foeImmortal = s.params.enemyImmortal === true;
  const drawEnemyHp = (): void => {
    if (!foeImmortal) return setHpBar(enemyHp, s.enemy.hp, s.enemy.maxHp);
    setHpBar(enemyHp, s.enemy.maxHp, s.enemy.maxHp);
    if (enemyHp.nowEl.textContent !== '∞') enemyHp.nowEl.textContent = '∞';
    if (enemyHp.maxEl.textContent !== '') enemyHp.maxEl.textContent = '';
  };
  if (foeImmortal) enemyHp.root.dataset.immortal = '';
  enemyHp.root.prepend(foeElDot);
  drawEnemyHp();
  setHpBar(playerHp, s.player.hp, shownMaxHp());
  // 처형선 (GDD 8-8, C.499 — 사용자 "블록용 처형 선은 다른 색으로"): 적 체력 막대 위 세로선 두 개 — 평타선(처형 특성)·블록선(처형 특수 블록)
  const execLines = { basic: el('span', 'bha-execline'), block: el('span', 'bha-execline bha-execline--block') };
  execLines.basic.hidden = true;
  execLines.block.hidden = true;
  enemyHp.gauge.append(execLines.basic, execLines.block);
  let execShown = '';
  const drawExecLines = (): void => {
    const L = s.evo || s.params.abilityEffects.execute ? evoExecLinesOf(s) : { basic: 0, block: 0 };
    const key = `${L.basic}|${L.block}`;
    if (key === execShown) return;
    execShown = key;
    for (const k of ['basic', 'block'] as const) {
      const node = execLines[k];
      node.hidden = !(L[k] > 0);
      node.style.left = `${Math.round(L[k] * 1000) / 10}%`;
      node.title = `${k === 'basic' ? '처형선(일반 공격)' : '처형선(블록)'} ${Math.round(L[k] * 1000) / 10}%`;
    }
  };
  drawExecLines();
  // 스택 네모 줄 (GDD 7-13, C.471): 체력 막대 바로 위 — 내 것 = 내 막대, 적에게 건 것 = 적 막대
  const meMarks = statusMarkRow('self');
  const foeMarks = statusMarkRow('foe');
  const unit = (cls: string, headsEl: HTMLElement, fig: HTMLElement, hp: HTMLElement, markRow: HTMLElement): HTMLElement => {
    const u = el('div', `bha-unit ${cls}`);
    const figBox = el('div', 'bha-unit__fig');
    figBox.append(fig);
    const hpBox = el('div', 'bha-unit__hp');
    hpBox.append(markRow, hp);
    u.append(headsEl, figBox, hpBox);
    return u;
  };
  /** 처형 원이 틱 사이를 매끄럽게 줄어들게 — 실시간 루프의 쌓인 시간(ms). 루프가 정해지면 바꿔 끼운다 */
  ctx.execAcc = () => 0;
  const units = el('div', 'bha-v2units');
  const foeUnit = unit('bha-unit--foe', foeHeads, foe, enemyHp.root, foeMarks);
  units.append(unit('bha-unit--me', meHeads, hero.root, playerHp.root, meMarks), foeUnit);
  // 허무 적 처형 막기 (GDD 8-8 v6.160 ④, C.531): 전투 화면 가운데 원형 표식 + 바깥에서 줄어드는 원 테두리 — 테두리가 표식에 닿는 순간 누른다
  const execRing = el('button', 'bha-execring');
  execRing.type = 'button';
  execRing.hidden = true;
  execRing.setAttribute('aria-label', '처형 막기');
  execRing.dataset.sc = 'execute-guard';
  execRing.append(el('span', 'bha-execring__ring'), el('span', 'bha-execring__label', '막기'));
  units.append(execRing);
  // 테스트 모드 적 설정 (C.457): 적 자리를 비우고 그 자리에 [적 설정] 버튼
  if (opts.emptyFoe) {
    foeUnit.classList.add('is-empty');
    if (opts.emptyFoe.slot) foeUnit.append(opts.emptyFoe.slot);
  }
  // 펫 (GDD 241-D 4): 데리고 간 펫이 내 옆에서 같이 때린다 — 공격 때 앞으로 튀는 연출 + 피해 숫자
  const petId = s.params.petAttack?.petId ?? null;
  const petEl = petBuddy(petId, petName(petId ?? '', faction), faction, s.params.petAttack?.skin); // 펫 스킨 (C.650)
  if (petEl) {
    petEl.classList.add('bha-pet--battle');
    setPetStanding(petEl); // 전투 중 = 걷기 한 장을 멈춘 서 있는 자세 (C.819)
    units.querySelector('.bha-unit--me .bha-unit__fig')?.append(petEl);
  }
  // 2번째 칸 펫 (GDD 8-7 1차 추성 펫 칸 +1, C.506): 1번째 펫 오른쪽
  const pet2Id = s.params.petAttack2?.petId ?? null;
  const pet2El = petBuddy(pet2Id, petName(pet2Id ?? '', faction), faction);
  if (pet2El) {
    pet2El.classList.add('bha-pet--battle', 'bha-pet--second');
    setPetStanding(pet2El);
    units.querySelector('.bha-unit--me .bha-unit__fig')?.append(pet2El);
  }

  const floats = el('div', 'bha-battle__floats');
  // 사건 로그 (C.63, GDD 28장 3번): 가운데 실시간 안내 대신 [로그] 버튼으로 여는 목록. 닫혀 있으면 안 보인다(일시정지 없이 겹쳐 본다)
  const log = el('div', 'bha-log bha-battle__logpanel');
  log.setAttribute('role', 'log');
  log.setAttribute('aria-label', '전투 기록');
  log.hidden = true;
  // 필드 (핸드오프 `.bha-field`, 위 200px): 위 한 줄 / 나·적 그림 / 체력 바 / 강공격 예고 띠 / 피해 숫자. 그 위에 UI 패널을 띄우지 않는다
  const arena = el('section', 'bha-field bha-battle__arena');
  arena.setAttribute('aria-label', '전투 필드');
  // 효과 레이어: 번쩍임 한 장(투명도만 애니메이션). 조작을 막지 않는다
  const fxFlash = el('div', 'bha-fxflash');
  fxFlash.setAttribute('aria-hidden', 'true');
  // 계열 공격 효과·기술 이름 레이어 (GDD 19-2): 자국·투사체·광선·이름이 여기 뜬다. 조작을 막지 않는다
  const fxLayer = el('div', 'bha-afx-layer');
  fxLayer.setAttribute('aria-hidden', 'true');

  Object.assign(ctx, {
    bf, labels, p, enemy, enemyName, top, capNow, overTierName, hardName, cap, fx, elementChip, foeElDot, fillFoeElDot, isBoss, foeHead, fieldTags,
    patternView, phaseChip, phaseText, minionText, minionChip, castGauge, stanceGauge, sealGauge, guardGauge, weakenGauge, totals, foe, heroArt, hero,
    heroSecond, heroAnim, liveFlame, foeAnim, enemyHp, shownMaxHp, playerHp, drawEnemyHp, drawExecLines, meMarks, foeMarks, units, execRing, petEl,
    pet2El, floats, log, arena, fxFlash, fxLayer,
  } satisfies Partial<BattleCtx>);
}
