// 진화체 고유 능력(evoUnique.ts)에 엔진 안쪽 동작을 넘기는 연결

import { createRng, nextFloat } from '../../rng';
import { EXECUTE_TEXT, registerEvoApi } from '../evoUnique';
import { ABILITY_SEED_SALT, PLAYER_BLOCK_CATEGORY, emit, ticksOf } from './base';
import { blockMotionOf, blockMotionTarget } from './motion';
import { chainCapOf } from './status';
import { blockElementOf } from './stats';
import { evoBasicUnitOf, plainHitMultiplier, playerHit, playerHitMultiplier, unitDamage } from './damage';
import { addGauge } from './gauge';
import { dealDamage } from './hits';
import { evoSpawnMade, placeEvoBlock, spawnEvoDraw } from './spawns';
import { extraBasicAttack } from './attack';

registerEvoApi({
  spawnDraw: spawnEvoDraw,
  spawnMade: (s, element, family) => evoSpawnMade(s, element, family),
  place: placeEvoBlock,
  extraBasic: extraBasicAttack,
  unitOf(s, basis, element, ignore) {
    const p = s.params;
    if (basis === 'basic') return evoBasicUnitOf(s, ignore);
    if (basis === 'void') return p.voidPowerInAttacks * unitDamage(p) * plainHitMultiplier(s);
    const els = element ? [element] : [];
    return p.basicBlockPowerInAttacks * unitDamage(p) * playerHitMultiplier(s, els, PLAYER_BLOCK_CATEGORY, ignore).mult;
  },
  strike(s, amount, text, element, exact) {
    // exact (C.506): 이미 정해진 피해(막은 양·방금 평타 피해 비율) — 치명·특성 배율을 다시 붙이지 않는다 (섬뢰각 분신 '같은 피해')
    const damage = exact ? amount : playerHit(s, amount, false, element ? [element] : []).damage;
    if (text) emit(s, { kind: 'evo-proc', text, damage });
    dealDamage(s, damage, { kind: 'special', traitId: null, element });
  },
  dot(s, damage, element) {
    // 진화체 지속 피해 (C.515 토르멘타 자기장·비보라 독): 독 숫자와 같은 dot 사건. element = 그 지속 피해의 속성(독이면 독 속성 — 런 로그 dotKill, C.532)
    emit(s, { kind: 'dot', target: 'enemy', damage });
    dealDamage(s, damage, { kind: 'dot', traitId: null, element: null, ...(element ? { dotElement: element } : {}) });
  },
  elementOf(s, b) {
    if (b.kind === 'void') return 'void';
    return blockElementOf(s.params, b);
  },
  execute(s) {
    emit(s, { kind: 'evo-proc', text: EXECUTE_TEXT, damage: s.enemy.hp });
    s.evo!.procs[EXECUTE_TEXT] = (s.evo!.procs[EXECUTE_TEXT] ?? 0) + 1;
    dealDamage(s, s.enemy.hp + 1, { kind: 'special', traitId: null, element: null });
  },
  addGauge,
  ticksOf,
  rand: (s) => nextFloat((s.abilityRng ??= createRng((s.seed ^ ABILITY_SEED_SALT) >>> 0))),
  petStrike(s, amount, text, element) {
    // 펫이 같이 친 추가 피해 (C.643 카사도르): 펫 공격 사건(작은 이펙트·숫자)으로 — 펫이 없으면 보통 추가 피해. 발동 글자는 숫자 없이(숫자는 펫 공격 사건이)
    if (text) emit(s, { kind: 'evo-proc', text, damage: 0 });
    const pa = s.params.petAttack;
    if (!pa) {
      dealDamage(s, amount, { kind: 'special', traitId: null, element });
      return;
    }
    emit(s, { kind: 'pet-attack', petId: pa.petId, damage: amount });
    dealDamage(s, amount, { kind: 'pet', traitId: null, element });
  },
  spawnGift(s, element, family) {
    const n = s.tray.length;
    const ok = evoSpawnMade(s, element, family);
    if (ok && s.tray.length > n) s.tray[s.tray.length - 1]!.gift = true;
    return ok;
  },
  chainCap: (s) => chainCapOf(s),
  motionTicks(s, chain) {
    // 블록 몸동작 길이 (C.638 buff afterMotion): 몸동작 표가 없는 params(점검 도구·각본)는 0
    if (s.script || !s.params.motion) return 0;
    const sec = blockMotionTarget(s.params.motion, chain) ?? blockMotionOf(s.params, null, chain)?.total ?? 0;
    return sec > 0 ? ticksOf(s.params, sec) : 0;
  },
});
