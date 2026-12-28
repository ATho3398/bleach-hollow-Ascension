// 숫자 띄우기·번쩍임·공격 연출 준비 (battleView.ts 에서 나눔, C.940)

import { comboName } from '../../data/evolution';
import { type CombatEvent, blockMotionTarget, blockPaceOf } from '../../engine/combat';
import { FAMILY_TIERS, familyOf, type FamilyConfig } from '../../engine/faction';
import { floatPool, floatSpot, petFloatSpot, isFloatLabel, stackFloatGroup, floatNudgePx, afxNameBottomPct, foeArtOf, HURT_SPOTS, logLineEl, replayOnce, secondsText, damageTier, BATTLE_LOG_MAX, type FloatKind, type FloatOpts } from '../bha/battle';
import { ELEMENT_IDS } from '../../data/elements';
import { fxSheetName, prefetchPixelFx, readyPixelFx } from '../bha/pixelFx';
import { isFemaleRigLook } from '../../data/art/manifest';
import { elementLocalBox } from '../bha/viewport';
import { familySkillName } from '../labels';
import type { FxCue } from '../fx';
import { prefersReducedMotion } from '../fxSettings';
import { attackFx, fxModeOf, hitDelaysOf, motionsOf, type FamilyFxSpec } from '../attackFx';
import { familyStagesFor, type PixelBodySlot } from '../pixelAttack';
import { eliteHeavyFor, ELITE_HEAVY_ELEMENT, FX_REACH_FIELD } from '../attackFxConfig';
import { rigPackOfLook } from '../../data/art/rig/pose';
import { isTestMode, testSpeedMul } from '../testMode';
import type { LogLine } from './text';
import type { BattleCtx } from './ctx';

/** 숫자 띄우기·번쩍임·공격 연출 준비 */
export function setupFloats(ctx: BattleCtx): void {
  const { s, bf, labels, p, enemy, top, overTierName, fx, isBoss, foe, heroArt, hero, heroAnim, foeAnim, enemyHp, floats, log, arena, fxFlash, fxLayer, flashVoid, scripted } = ctx;
  // ── 사건 로그 · 플로팅 숫자 · 번쩍임 ──
  const lines: HTMLElement[] = [];
  let lastLine: { text: string; n: number; node: HTMLElement } | null = null;
  const say = (line: LogLine) => {
    // 같은 글이 이어지면 새 줄 대신 '×n' — 발동 글이 피해·해방 기록을 밀어내지 않게
    if (lastLine && lastLine.text === line.text && lastLine.node.isConnected) {
      lastLine.n++;
      const next = logLineEl(line.role, line.icon, `${line.text} ×${lastLine.n}`);
      lastLine.node.replaceWith(next);
      lines[lines.indexOf(lastLine.node)] = next;
      lastLine.node = next;
      return;
    }
    const node = logLineEl(line.role, line.icon, line.text);
    lastLine = { text: line.text, n: 1, node };
    log.append(node);
    lines.push(node);
    while (lines.length > BATTLE_LOG_MAX) lines.shift()!.remove();
    if (!log.hidden) log.scrollTop = log.scrollHeight;
  };
  let floatCount = 0;
  let petFloatCount = 0;
  let hurtCount = 0;
  let floatGroup: { tick: number; spot: { left: number; top: number }; below: boolean; number: HTMLElement | null; labels: HTMLElement[] } | null = null;
  const pool = floatPool(floats);
  /** 피해 숫자(내가 준 것·받은 것·공허)는 설정에서 끌 수 있다. 막기·회복·체인 표시는 그대로 */
  // 실측 기록 (GDD 224장, C.367): 테스트 모드(?test=1)에서만 — 피해 숫자 등장·타격 프레임·엔진 사건 시각. 평소에는 없음
  const probe: Record<string, unknown>[] | null = isTestMode() ? ((window as unknown as { __bhaProbe?: Record<string, unknown>[] }).__bhaProbe = []) : null;
  const note = (type: string, extra: Record<string, unknown>) => probe?.push({ t: performance.now(), tick: s.tick, stage: s.script?.stage ?? null, ...extra, type });
  const spawnFloat = (kind: FloatKind, text: string, opt: FloatOpts = {}) => {
    note('float', { kind, text });
    if (!fx.damageNumbers && (kind === 'attack' || kind === 'hurt' || kind === 'void')) return;
    const onMe = kind === 'hurt' || kind === 'void' || kind === 'guard' || kind === 'heal'; // 맞은 쪽 머리 위 (GDD 100장 #38)
    if (onMe) return void pool.show(kind, text, HURT_SPOTS[hurtCount++ % HURT_SPOTS.length]!, opt);
    // 펫 피해 숫자 (C.754): 내 숫자 묶음과 따로, 적 옆구리 자리 — 떠 있는 다른 글자와 겹치면 비킨다
    if (opt.pet) {
      const spot = petFloatSpot(petFloatCount++);
      const node = pool.show(kind, text, spot, opt);
      stackFloatGroup(node, [], false);
      nudgeFloatGroup({ tick: s.tick, spot, below: false, number: node, labels: [] });
      return;
    }
    // 같은 틱의 피해 숫자 + 이름 글자(기술 이름·체인·상성)는 한 자리에 — 이름은 숫자 위로 쌓아 겹치지 않게 (C.474). 숫자가 둘이면 새 자리
    const label = isFloatLabel(kind);
    if (!floatGroup || floatGroup.tick !== s.tick || (!label && floatGroup.number)) {
      // 장면 가운데 큰 기술 이름(체인 기술·콤보)이 떠 있으면 그 아래로 내린다 — 같은 높이의 숫자 자리 5곳이 모두 그 이름과 겹쳤다 (C.474 실측)
      const spot = floatSpot(floatCount++);
      const clear = afxNameBottomPct(fxLayer, floats);
      const below = clear !== null && clear > spot.top;
      floatGroup = { tick: s.tick, spot: below ? { left: spot.left, top: clear } : spot, below, number: null, labels: [] };
    }
    const node = pool.show(kind, text, floatGroup.spot, opt);
    if (label) floatGroup.labels.push(node);
    else floatGroup.number = node;
    stackFloatGroup(floatGroup.number, floatGroup.labels, floatGroup.below);
    nudgeFloatGroup(floatGroup);
  };
  /** 다른 틱에 뜬 글자 묶음과 겹치면 위아래로 비킨다 (C.701 버그 수정 — '지침!/협공!' 겹침): 자리 목록(FLOAT_SPOTS)은 이웃 칸이 4~6% 차이라
   *  묶음이 연달아 뜨면 앞 글자와 겹쳤다. 기기 안 좌표(elementLocalBox)로 재고 top 에 px 를 더한다 */
  const nudgeFloatGroup = (g: NonNullable<typeof floatGroup>) => {
    const mine = [g.number, ...g.labels].filter((x): x is HTMLElement => !!x);
    if (!mine.length) return;
    const top0 = `${g.spot.top}%`;
    for (const m of mine) m.style.top = top0;
    // 도트 숫자는 그림이 상자 밖(위·옆)으로 나간다 (C.717) — 닿는 거리까지 넓혀 잰다
    const reachBox = (n: HTMLElement) => {
      const b = elementLocalBox(n);
      const k = n.offsetHeight > 0 ? b.height / n.offsetHeight : 1;
      const up = (Number(n.dataset.reachUp ?? 0) || 0) * k, down = (Number(n.dataset.reachDown ?? 0) || 0) * k, side = (Number(n.dataset.reachSide ?? 0) || 0) * k;
      return { left: b.left - side, right: b.right + side, top: b.top - up, bottom: b.bottom + down };
    };
    const boxes = mine.map(reachBox);
    const group = { left: Math.min(...boxes.map((b) => b.left)), right: Math.max(...boxes.map((b) => b.right)), top: Math.min(...boxes.map((b) => b.top)), bottom: Math.max(...boxes.map((b) => b.bottom)) };
    const others = [...floats.children].filter((c): c is HTMLElement => c instanceof HTMLElement && !c.hidden && !('pixDone' in c.dataset) && !mine.includes(c)).map(reachBox);
    const host = elementLocalBox(floats);
    // 아래 끝 = 적 체력 막대 윗변 (C.717): 글자가 체력 숫자를 덮지 않게 — 넘치면 위로 올린 뒤 다시 비키기
    const hpTop = enemyHp.root.isConnected ? elementLocalBox(enemyHp.root).top : host.bottom;
    const bounds = { top: host.top, bottom: Math.min(host.bottom, hpTop - 2) };
    let shift = floatNudgePx(group, others, bounds, 6); // 틈 6px = 나타날 때 1.15배 번짐 몫
    if (group.bottom + shift > bounds.bottom) {
      const up = bounds.bottom - group.bottom;
      shift = up + floatNudgePx({ ...group, top: group.top + up, bottom: group.bottom + up }, others, bounds, 6);
      // 위아래 어디도 다 비지 않으면: 체력 막대 위에 붙여 두고(막대를 덮지 않음) 가장 덜 겹치는 높이 — 거의 사라진 앞 글자와 겹치는 편이 낫다
      if (group.bottom + shift > bounds.bottom) shift = bounds.bottom - group.bottom;
    }
    if (shift !== 0) for (const m of mine) m.style.top = `calc(${top0} + ${Math.round(shift)}px)`;
  };
  /** 번쩍임: 한 번에 한 종류만 */
  const FLASH_CLASSES = ['is-chain2', 'is-chain3', 'is-guard', 'is-cast', 'is-special', 'is-win', 'is-lose'];
  const flash = (cls: string, ms = 500) => {
    fxFlash.classList.remove(...FLASH_CLASSES);
    replayOnce(fxFlash, cls, ms);
  };
  /** 화면 흔들림은 무대(블록 바 밖)만, 짧게. 블록 판정 좌표에는 영향이 없다 */
  const shake = () => {
    if (fx.shake) replayOnce(arena, 'is-shake', 320);
  };
  const cues: FxCue[] = [];
  // 블록 도트 이펙트 시트 미리 받기 (이펙트 배치 도구 확정 값, 종족 설정 families[].pixelFx): 속성 색이면 속성 8색, 원래 색이면 한 장. 못 받은 시트는 그 이펙트만 빠진다
  // 몸마다 따로(GDD 230장): 내 몸(뼈대/몸 id)에 따로 맞춘 블록이 있으면 그것 — 사람형은 공통(stages)
  const heroBodyKey = (() => {
    const look = heroArt.rig?.look;
    const pack = look ? rigPackOfLook(look) : undefined;
    return pack && look ? `${pack.id}/${pack.rig.looks[look]!.body}` : null;
  })();
  const stagesOf = (f: FamilyConfig) => familyStagesFor(f.pixelFx, heroBodyKey);
  const sheets: string[] = []; // 아래에서 모아 화면이 뜬 뒤 나눠 받는다 (전투 시작 끊김)
  for (const f of bf.families)
    for (const st of stagesOf(f) ?? [])
      for (const L of st.layers) for (const el of L.color === 'element' ? ELEMENT_IDS : [null]) sheets.push(fxSheetName(L.fx, el));
  // 계열별 공격 (GDD 19-2): 연출 종류는 종족 설정 계열 데이터(fx)에서, 기술 이름은 17-3 단계 기술 이름
  // 단계 고유 연출 (C.63): 종족 설정 tiers[].fx·fxLook 이 있으면 그 단계만 다르게 (예 세로 오스큐라스 = 검은 빔 + 녹색 테두리)
  const familyFx = (id: string, stage: number): FamilyFxSpec | null => {
    const f = familyOf(bf, id);
    if (!f) return null;
    const t = f.tiers[stage - 1];
    return { fx: t?.fx ?? f.fx, look: t?.fxLook ?? null, motion: f.motion ?? null, rigMotion: t?.rigMotion ?? null, pixel: stagesOf(f)?.[stage - 1] ?? null };
  };
  // 블록 도트 이펙트 (이펙트 배치 도구 확정 값): 치는 쪽 몸동작 칸(종이인형 여성 외형 = female, 남성 = male, 프레임 그림 = frames)
  // 여성 외형(해방 등 '-f-' 를 품은 것 포함, C.398) = 여 칸
  const bodySlot = (): PixelBodySlot => (heroArt.rig ? (isFemaleRigLook(heroArt.rig.look) ? 'female' : 'male') : 'frames');
  // 타격 지연 (GDD 214장, C.357): 엔진이 피해를 넣는 시각 = 실제 동작 데이터(종이인형 hit 시각·프레임 hit 장·도트 연출 첫 반응)의 타격 순간. 전투가 시작되기 전(틱 0)에만 — 종족 무관, 숫자만 넘긴다
  // 튜토리얼 각본 전투(GDD 224장 2): 블록 도트 연결 동작을 처음부터(휘두르기 → 타격 프레임 = 피해) — 지연 표도 그 기준
  // 강적 강공격 = 빨간 세로 (GDD 227장): 보스가 아닌 강적만. 시트(혈 속성 = 빨강)를 미리 받아 둔다 — 못 받으면 그 이펙트만 빠진다
  // 강적 강공격 세로 (GDD 227장): 이 적 몸(뼈대/몸 id)의 블록 — 입 자리가 몸마다 다르다. 종이인형이 아니면 덩치 값
  const foeRigLook = foeArtOf(ctx.opts.foeLook ?? enemy.id)?.rig?.look;
  const foePack = foeRigLook ? rigPackOfLook(foeRigLook) : undefined;
  const foeBodyKey = foePack && foeRigLook ? `${foePack.id}/${foePack.rig.looks[foeRigLook]!.body}` : null;
  // 강적 강공격 + 튜토리얼 각본 전투의 강공격(각본 강공격·막기 단계, GDD 227장 보충 6 — 사용자 "튜토 강공격도 fx 반영 해야지?")에 빨간 세로. 일반 몬스터 평소 강공격·보스는 그대로
  const heavyPixel = (enemy.class === 'elite' || scripted) && !isBoss ? eliteHeavyFor(foeBodyKey) : null;
  if (heavyPixel) for (const L of heavyPixel.layers) sheets.push(fxSheetName(L.fx, L.color === 'element' ? ELITE_HEAVY_ELEMENT : null));
  // 진화체 고유 능력 발동 연출 시트 (C.584 규칙 fx — 흙 '지각 파열')
  for (const r of s.params.evo?.ability.rules ?? []) if (r.fx) sheets.push(fxSheetName(r.fx.sheet, r.fx.element ?? null));
  prefetchPixelFx(sheets);
  if (s.tick === 0) s.params.hitDelay = hitDelaysOf({ player: heroAnim, enemy: foeAnim, slot: bodySlot(), familyIds: bf.families.map((f) => f.id), familyFx, fallback: s.params.hitDelay, bodyWindup: !!s.script, heavyPixel });
  // 몸동작 표 (GDD 7-2 '빠른 간격의 모션'·'모션 중엔 평타 없음', C.448): 실제 동작 데이터의 몸동작 길이(이펙트 제외) — 종족 무관, 숫자만
  if (s.tick === 0 && s.params.motion) s.params.motion = motionsOf({ player: heroAnim, slot: bodySlot(), familyIds: bf.families.map((f) => f.id), familyFx, fallback: s.params.motion });
  /** 공격 연출 (GDD 17-4): 사건이 난 뒤 연출만 얹는다. 모션 줄이기·화면 흔들림 끔이면 돌진 없이 번쩍임만 */
  if (isTestMode()) (window as unknown as { __bhaHeroAnim?: unknown }).__bhaHeroAnim = heroAnim; // 시험 모드만: 내 몸 재생기 (C.914 블록 모션 실측 scripts/c914-tan-measure.cjs)
  const attack = attackFx({
    // C.216 (GDD 138장): 나 = 오른쪽(왼쪽으로 공격), 적 = 왼쪽(오른쪽으로 공격)
    player: { root: hero.root, body: hero.body, dir: -1, anim: heroAnim },
    enemy: { root: foe, body: foe.querySelector<HTMLElement>('.bha-foe__body')!, dir: 1, anim: foeAnim },
    top,
    mode: fxModeOf(prefersReducedMotion(), fx.shake),
    unit: () => 1.6, // 장면이 커졌으므로 물러남·밀림 거리도 함께 키운다
    maxReach: () => arena.offsetWidth * FX_REACH_FIELD, // 몸통박치기는 필드 폭의 18% 만 앞으로 (적까지 가지 않는다, GDD 99장 4)
    layer: fxLayer,
    familyFx,
    heavyPixel,
    // 블록 도트 이펙트 (이펙트 배치 도구 확정 값): 시트
    pixelSheet: readyPixelFx,
    bodySlot,
    nameOf: (e) => {
      if (e.kind !== 'block' || e.damage <= 0) return null;
      if (e.block === 'combo') return { name: e.traitId ? comboName(e.traitId, bf.id) : '콤보', ult: true };
      if (e.block !== 'skill' || e.role !== 'attack') return null;
      const name = overTierName(e.chain) ?? familySkillName(labels, e.family, Math.min(e.chain, FAMILY_TIERS));
      return name ? { name } : null;
    },
    shake,
    onHitFrame: probe ? (side, guarded, tier) => note('hit-frame', { side, guarded, tier }) : undefined,
    onSwingFrame: probe ? (side, tier) => note('swing-frame', { side, tier }) : undefined,
    // 블록 모션 기준 길이 (GDD 7절 v6.106, C.476): 엔진과 같은 표 — 화면은 블록마다 실제 동작 길이 ÷ 이 값으로 재생
    blockLength: (chain) => blockMotionTarget(s.params.motion, chain),
    blockPace: (nat, chain) => blockPaceOf(s.params.motion, nat, chain),
  });
  if (testSpeedMul() !== 1) attack.setSpeed(testSpeedMul());
  const n0 = (v: number) => String(Math.round(v));
  /** 피해 크기 기준 (C.63): 내 기본 공격 1회 피해(육성·환경 반영) / 적 쪽은 기본 공격 피해 단위 */
  const myUnit = p.playerAttackDamage * p.growthMultiplier * p.playerPowerMultiplier * p.attackPowerMultiplier;
  const hurtUnit = p.playerAttackDamage;
  /** 블록 사건의 피해 숫자·상성 문구·체인 표시 */
  const blockFloats = (e: Extract<CombatEvent, { kind: 'block' }>) => {
    if (e.block === 'void') {
      spawnFloat('void', `−${n0(e.damage)}`, { iconId: 'i-void' });
      replayOnce(flashVoid, 'is-on', 900);
    } else if (e.block === 'skill' && e.role === 'guard') {
      spawnFloat('guard', secondsText(e.guardSeconds), { iconId: 'i-guard' });
    } else if (e.block === 'skill' && e.role === 'heal') {
      spawnFloat('heal', n0(e.heal));
    } else if (e.noDamage) {
      // 피해 없는 진화체 블록 (GDD v6.133, C.499): 피해 숫자 없음
    } else {
      const ult = e.block === 'combo' || e.block === 'liberation';
      spawnFloat('attack', `−${n0(e.damage)}`, { weak: e.matchup === 'strong', chained: e.chain > 1, size: damageTier(e.damage, myUnit, { chain: e.chain, ult }), critical: !!e.crit, element: e.element });
    }
    // 상성 문구('효과가 굉장하다'·'효과가 별로인 듯하다') 띄우지 않음 (C.704, 사용자 2026-12-08 "효과가 굉장하다 안보여 빼") — 피해 숫자 표시는 그대로
    if (e.chain > 1) {
      // 계열 공격은 단계 기술 이름을 공격 연출이 장면 위쪽에 크게 띄운다(GDD 19-2). 그 밖(막기·회복·기본 블록)은 체인 N. 초월자 전용 블록은 기술 이름(아래 react)
      if (!familySkillName(labels, e.family, e.chain) && !e.kitName && !(e.role === 'attack' && e.family && overTierName(e.chain))) spawnFloat('chain', `${labels.chain}${e.chain}!`, { chain3: e.chain >= top });
      flash(e.chain >= top ? 'is-chain3' : 'is-chain2');
    }
    if (e.block === 'combo') flash('is-special', 600);
  };
  /** 경화수월 분신 (GDD 12-4 v6.048): 내 몸 그림을 반투명으로 복제해 적 쪽으로 미끄러지게 — 0.6초 뒤 지운다 */
  const kitClone = (delayMs = 0) => {
    if (prefersReducedMotion()) return;
    const go = () => {
      const ghost = hero.root.cloneNode(true) as HTMLElement;
      // 캔버스로 그리는 몸(움직이는 도트 그림)은 복제해도 그림이 비어 있다 — 지금 프레임을 옮겨 그린다 (C.460 캡처 04)
      const from = hero.root.querySelectorAll('canvas');
      ghost.querySelectorAll('canvas').forEach((c, i) => {
        const src = from[i];
        if (!src || src.width === 0 || src.height === 0) return;
        c.width = src.width;
        c.height = src.height;
        try { c.getContext('2d')?.drawImage(src, 0, 0); } catch { /* 그릴 수 없는 캔버스면 빈 채로 */ }
      });
      ghost.classList.add('bha-kitclone');
      ghost.removeAttribute('data-help');
      ghost.setAttribute('aria-hidden', 'true');
      hero.root.parentElement?.append(ghost);
      window.setTimeout(() => ghost.remove(), 650);
    };
    if (delayMs > 0) window.setTimeout(go, delayMs); else go();
  };
  /** 혈쇄참월 분신 (C.460): 같은 평타의 분신 둘은 겹치지 않게 0.2초 차이로 */
  let cloneSeq = 0;
  let cloneSeqTimer = 0;
  const stanceClone = () => {
    kitClone(cloneSeq * 200);
    cloneSeq++;
    window.clearTimeout(cloneSeqTimer);
    cloneSeqTimer = window.setTimeout(() => { cloneSeq = 0; }, 60);
  };

  Object.assign(ctx, { say, probe, note, spawnFloat, flash, shake, cues, attack, n0, myUnit, hurtUnit, blockFloats, kitClone, stanceClone } satisfies Partial<BattleCtx>);
}
