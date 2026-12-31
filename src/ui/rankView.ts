// 등급전 화면 (GDD 11-2): 요일던전·보스전과 같은 틀(bha/stagePage) — 왼쪽 = 자리 블록 10개, 오른쪽 = 고른 자리의 상세창. 결과 화면은 rankResultView.
// 번호의 표시 이름은 종족 설정 rankNames·unrankedName 에서 읽는다 (엔진은 번호만, 종족 id 분기 없음). 번호 보유자는 자리 표시 데이터(provisional).
import { JADE_NAME } from '../data/economy';
import { featureLockScreen } from './bha/lockScreen';
import { BALANCE } from '../config/balance';
import { elementName } from '../data/elements';
import { RANK_COUNT, getHolder, type RankHolderDef } from '../data/ranks';
import { holderLookId } from '../data/ranks/look';
import { duelRuleOfHolder } from '../data/ranks/rules';
import { duelRuleView } from './duelRuleText';
import { enemyPatternKind } from '../data/enemies';
import { pickFaction } from '../data/schema';
import { elapsedSeconds, type CombatState } from '../engine/combat';
import { roomOf, type FactionConfig } from '../engine/faction';
import { stageEquivOf } from '../engine/contentLevels';
import { challengeTarget, holderRA, rankOf, rematchHolder, type ChallengeResult } from '../engine/rank';
import { artSkinOf, artTierIndexOf, rankChallenge, rankRematchable, type SaveData } from '../game';
import { combatPowerOfSave } from '../home';
import { recPowerVsLine } from './bha/combatPower';
import { fixParticles } from '../engine/josa';
import { unlockLockText } from '../engine/unlocks';
import { button, el, icon, panel, tag } from './bha/dom';
import { elementColor, elementDot } from './bha/element';
import { arenaSceneBg } from './bha/sceneBg';
import { pickStageItem, revealStageItem, stageArt, stageItem, stageLine, stageList } from './bha/stagePage';
import { enemyFaceBox, heroFaceBox } from './enemyFace';
import { iconInfo, type IconInfoRow } from './bha/expedition';
import { toward } from './bha/nestLogic';
import { lcdHead, lcdPage } from './bha/lcdpage';
import { splitApp } from './bha/split';
import { PATTERN_LABEL } from './practiceView';
import { ascensionUnlockText, battleLabels } from './labels';
import { playCosmeticFx } from './bha/cosmeticFx';
import { shownName } from './displayName';
import { asBack } from './bha/screenBack';
import { foeArtOf, heroArtOf, heroEl } from './bha/battle';
import type { ArtUrls } from '../data/art/manifest';

/** 번호(1~10, null = 무번호)의 종족별 표시 이름 */
export function rankLabel(faction: FactionConfig, n: number | null): string {
  return n === null ? faction.unrankedName : (faction.rankNames[n - 1] ?? `No.${n}`);
}

/** 번호 보유자 한 줄 설명: 속성 · 분류 · 패턴 */
function holderMeta(h: RankHolderDef, faction: FactionConfig): string {
  const cat = battleLabels(faction).families.find((f) => f.category === h.category)?.abbr;
  return `${elementName(h.element, faction.id)}${cat ? ` · ${cat}` : ''} · ${PATTERN_LABEL[enemyPatternKind(h)]}`;
}

/** 상대 규칙 한 줄 (GDD 11-2): 이름 + 효과 — 도전 전에 보여 준다 */
function ruleLine(h: RankHolderDef, faction: FactionConfig): HTMLElement[] {
  const v = duelRuleView(duelRuleOfHolder(h.id), faction);
  if (!v) return [];
  const text = el('span');
  text.append(el('b', '', `규칙 · ${v.name}`), ` ${v.line}`);
  const line = stageLine('i-title', text, 'bha-sdg__reward bha-rankrule');
  line.dataset.duelRule = v.name;
  return [line];
}

export interface RankHandlers {
  onChallenge: (holder: RankHolderDef) => void;
  /** 이긴 번호 재도전 (GDD 11-1): 상세창의 [재도전] */
  onRematch?: (n: number) => void;
  /** 머리 제목 (수련장 토글, GDD 99장 2). 없으면 글자 제목 */
  title?: Node;
}

/** 도전 전 안내 (C.68): 무번호에서 지면 내려갈 칸이 없어 그대로다 (엔진 rank.ts 규칙과 같게) */
export function rankStakeText(faction: Pick<FactionConfig, 'unrankedName'>, target: string, me: number | null): string {
  return `이기면 ${target}을(를) 빼앗고 상대는 한 칸 내려갑니다. ${me === null ? `지면 ${faction.unrankedName} 그대로입니다.` : '지면 한 칸 내려갑니다.'}`;
}

/** 전투 중 [그만두기] 확인 글: 그만두면 패배와 같다 (GDD 11-2) */
export function rankQuitText(faction: Pick<FactionConfig, 'unrankedName'>, me: number | null, rematch = false): string {
  if (rematch) return '그만두면 패배로 기록됩니다. 번호는 그대로입니다.'; // 이긴 번호 재도전 (GDD 11-1)
  return `그만두면 패배입니다. ${me === null ? `${faction.unrankedName} 그대로이고,` : '한 칸 내려가고,'} 모험을 한 번 다녀온 뒤에 다시 도전할 수 있습니다.`;
}

/** 진급 시험 잠김 한 줄 (GDD 174장 3): 방 물건 툴팁·토스트·화면 안내가 같이 쓴다. 조건 = 해금 표(unlocks.rankBattle), 이름 = 종족 설정 */
export function rankLockedText(faction: Pick<FactionConfig, 'tierNames' | 'ascension'>): string {
  return unlockLockText(faction, 'rankBattle'); // 잠김 한 줄 통일 (C.675)
}

/** 패배 문구 (C.68): 원래 무번호였으면 "한 칸 내려갔다" 대신 그대로라고 쓴다 */
export function rankLoseLine(faction: Pick<FactionConfig, 'unrankedName' | 'rankLoseText'>, res: Pick<ChallengeResult, 'before' | 'after'>): string {
  return res.before === null && res.after === null ? `패배. ${faction.unrankedName} 그대로입니다.` : faction.rankLoseText;
}

/** 자리 블록의 상태: 지금 도전할 자리 · 내 자리 · 이긴 자리(재도전만) · 잠김 */
export type RankSeatState = 'target' | 'mine' | 'won' | 'locked';

/** 사다리 10칸의 상태와 상대. 상대 = 그 칸에서 [도전]·[재도전]을 누르면 싸우는 사람 = 처음 그 번호의 보유자
 *  (사다리에서는 나만 자리를 옮기므로 아직 못 이긴 칸의 지금 주인도 늘 같다 — 엔진 rank.ts) */
export function rankSeats(save: SaveData): { n: number; state: RankSeatState; foe: RankHolderDef; rematch: boolean }[] {
  const me = rankOf(save.rank);
  const target = challengeTarget(save.rank)?.targetRank ?? null;
  return Array.from({ length: RANK_COUNT }, (_, i) => {
    const n = i + 1;
    const rematch = rankRematchable(save, n);
    return { n, state: n === me ? 'mine' : n === target ? 'target' : rematch ? 'won' : 'locked', foe: rematchHolder(n), rematch };
  });
}

/** 진급 시험 / 번호 쟁탈전 (GDD 11-2): 요일던전·보스전과 같은 틀 — 왼쪽 = 자리 블록 10개, 오른쪽 = 고른 자리의 상세창 */
export function rankView(root: HTMLElement, faction: FactionConfig, save: SaveData, h: RankHandlers): void {
  const r = save.rank;
  const me = rankOf(r);
  const sub = el('span');
  sub.append('지금 ', el('b', '', rankLabel(faction, me)), ` · ${r.wins}승 ${r.losses}패${r.history.everRanked ? ` · 최고 ${rankLabel(faction, r.history.best)}` : ''}`);
  const c = rankChallenge(save);
  const seats = rankSeats(save);
  const myPower = combatPowerOfSave(save);
  const foeName = (d: RankHolderDef): string => shownName(pickFaction(d.name, faction.id));

  // ── 왼쪽: 자리 블록 ──
  const list = stageList('등급표');
  const items = seats.map((s, i) => {
    const who = el('span', 'bha-rankseat__who');
    who.append(elementDot(s.foe.element, faction.id), foeName(s.foe));
    const mark = s.state === 'mine' ? tag('나', 'kind') : icon(s.state === 'target' ? 'i-attack' : s.state === 'won' ? 'i-check' : 'i-lock');
    const b = stageItem({
      key: `rank-${s.n}`, lead: s.state === 'mine' ? heroFaceBox(heroArtOf(roomOf(faction), faction.id, artTierIndexOf(save), artSkinOf(save)), 'bha-rankseat__face') : enemyFaceBox(holderLookId(s.foe, faction.id), 'bha-rankseat__face'), name: rankLabel(faction, s.n), sub: s.state === 'mine' ? '내 자리' : who,
      mark, locked: s.state === 'locked', cls: `bha-rankseat is-${s.state}`, onPick: () => show(i),
    });
    list.append(b);
    return b;
  });

  // ── 오른쪽: 상세창 ──
  const stage = el('div', 'bha-sdg__stage');
  function show(i: number): void {
    const { n, state, foe, rematch } = seats[i]!;
    pickStageItem(items, i);
    if (!c.ok && c.reason === 'locked') return void stage.replaceChildren(featureLockScreen(faction, 'rankBattle')); // 잠김 화면 공용 (C.675)
    const seat = rankLabel(faction, n);
    const again = state === 'mine' || state === 'won';
    const art = stageArt({
      bg: arenaSceneBg(faction), art: faction.arenaBg, foe: { art: foeArtOf(holderLookId(foe, faction.id)), aura: elementColor(foe.element) },
      eyebrow: again ? `${seat} · 재도전 상대` : seat, name: foeName(foe),
    });
    const info = el('div', 'bha-sdg__info');
    info.append(stageLine('i-attack', `${holderMeta(foe, faction)} · 비슷한 스테이지 ${stageEquivOf(holderRA(foe).R)}`), recPowerVsLine(myPower, holderRA(foe).R), ...ruleLine(foe, faction));
    const row = el('div', 'bha-sdg__go');
    const note = (text: string, iconId = 'i-lock'): HTMLElement => stageLine(iconId, text, 'bha-sdg__left bha-rankseat__note');
    if (again) {
      // 재도전 (GDD 11-1): 상대 = 처음 그 번호의 보유자, 번호·전적·보상 변화 없음
      info.append(stageLine('i-loop', `처음 ${seat}이던 상대 · 이겨도 져도 자리는 그대로 · 보상 없음`));
    } else {
      const jade = r.history.best === null || n < r.history.best ? ` · ${JADE_NAME} +${BALANCE.rank.recordJade}` : '';
      const down = me === null ? null : me + 1 > RANK_COUNT ? null : me + 1;
      info.append(stageLine('i-flag-win', state === 'target' ? `이기면 ${seat}${jade} · 지면 ${me === null ? `${faction.unrankedName} 그대로` : rankLabel(faction, down)}` : `이기면 ${seat}${jade}`));
    }
    const rematchBtn = (main: boolean): HTMLButtonElement => {
      const b = button({ label: '재도전', icon: 'i-loop', variant: main ? 'primary' : 'ghost', size: 'lg', onClick: () => h.onRematch!(n) });
      b.setAttribute('aria-label', `${seat} 재도전`);
      b.dataset.go = 'rematch';
      b.title = '이겨도 져도 내 자리는 그대로입니다';
      return b;
    };
    const canAgain = rematch && !!h.onRematch;
    if (state === 'locked') row.append(note(`${rankLabel(faction, n + 1)}에 오르면 도전할 수 있습니다.`));
    else if (again) {
      if (n === 1 && state === 'mine') row.append(note('더 오를 곳이 없습니다.', 'i-flag-win'));
      if (canAgain) row.append(rematchBtn(true));
    } else {
      if (!c.ok) row.append(note('졌습니다. 모험을 한 번 다녀오면 다시 도전할 수 있습니다.', 'i-timer'));
      if (canAgain) row.append(rematchBtn(false));
      if (c.ok) {
        const go = button({ label: `${seat}에 도전`, icon: 'i-attack', variant: 'primary', size: 'lg', onClick: () => h.onChallenge(getHolder(c.opponentId)) });
        go.dataset.go = 'rank';
        row.append(go);
      }
    }
    info.append(row);
    stage.replaceChildren(art, info);
  }
  const first = Math.max(0, seats.findIndex((s) => s.state === 'target'));
  show(first);

  const { app } = lcdPage(root, { cls: 'bha-tower bha-sdg bha-rankpage', cols: '1fr 2.2fr' }, lcdHead({ title: h.title ?? faction.rankBattleName, sub }), [list], [stage]);
  app.dataset.screen = 'rank';
  revealStageItem(list, items[first]);
}

export interface RankResultHandlers {
  onBack: () => void;
}

export function rankResultView(root: HTMLElement, faction: FactionConfig, holder: RankHolderDef, s: CombatState, res: ChallengeResult & { jade?: number }, h: RankResultHandlers): void {
  const labels = battleLabels(faction);
  const won = res.won;
  const name = shownName(pickFaction(holder.name, faction.id));
  const head = el('header', `bha-result bha-result--${won ? 'win' : 'lose'}`);
  const mark = el('span', 'bha-result__mark');
  mark.append(icon(won ? 'i-flag-win' : 'i-broken'));
  head.append(
    mark,
    el('span', 'bha-label', `${faction.rankBattleName} · ${name}`),
    el('h1', 'bha-result__title', won ? '승리' : labels.defeatState),
    el('p', 'bha-result__reason', res.rematch ? '재도전이라 번호는 그대로입니다.' : won ? faction.rankWinText.replace('{rank}', rankLabel(faction, res.after)) : rankLoseLine(faction, res)),
  );
  const rows: IconInfoRow[] = [
    ...(res.rematch ? [{ label: '재도전', icon: 'i-loop', value: rankLabel(faction, res.rematch) }] : []),
    { label: '내 등급', icon: 'i-title', mod: won && !res.rematch ? 'good' : undefined, value: `${rankLabel(faction, res.before)} → ${rankLabel(faction, res.after)}` },
    { label: `${name}`, icon: 'i-attack', value: `${rankLabel(faction, res.opponentBefore)} → ${rankLabel(faction, res.opponentAfter)}` },
    { label: '전투 시간', icon: 'i-timer', value: `${elapsedSeconds(s).toFixed(1)}초` },
    { label: `${labels.chain}3 발동`, icon: 'i-chain-3', value: `${s.chain3Count}회` },
    { label: '강공격 막기', icon: 'i-guard', value: `${s.guardSuccesses}회` },
  ];
  if (res.jade) rows.splice(1, 0, { label: '등급 신기록', icon: 'v2-gem', mod: 'good', value: `${JADE_NAME} +${res.jade}` });
  if (!won && !res.rematch) rows.push({ label: '재도전', icon: 'i-loop', value: '모험을 한 번 다녀온 뒤' });
  const dock = el('div', 'bha-dock');
  dock.append(asBack(button({ label: toward(faction.rankBattleName), icon: 'i-return', variant: 'primary', size: 'lg', onClick: h.onBack })));
  const app = splitApp(root, { cls: 'bha-resultpage', sticky: true }, null, [head, dock], [panel({}, iconInfo(rows))]);
  if (won) playCosmeticFx('win', app); // 승리 연출 꾸밈 (GDD 25-11): 등급 획득
}

/** 아란칼화 / 만해 구상화 결과 (GDD 126장 3, C.220 — 지금은 보스전 임시): 머리글 + 결과 줄 + [수련장으로] */
export function ascensionResultView(root: HTMLElement, faction: FactionConfig, won: boolean, lines: readonly string[], h: RankResultHandlers, formId: string | null = null, art?: ArtUrls): void {
  const labels = battleLabels(faction);
  const head = el('header', `bha-result bha-result--${won ? 'win' : 'lose'}`);
  const mark = el('span', 'bha-result__mark');
  mark.append(icon(won ? 'i-flag-win' : 'i-broken'));
  head.append(mark, el('span', 'bha-label', `${faction.ascension.name} · ${faction.ascension.foe}`), el('h1', 'bha-result__title', won ? '승리' : labels.defeatState));
  const body = panel({});
  // 깬 뒤 모습 (GDD 246장 1): 진화 결과 창과 같은 그림 칸 — 아란칼화(호로) = 아란칼 모델(성별 -f), 만해 구상화(사신) = 지금 모델
  if (won && art && (art.src || art.frames?.length || art.rig)) {
    const fig = el('div', 'bha-evolve__fig bha-evolve__fig--result');
    fig.dataset.evolveFig = '';
    fig.append(heroEl(art).root);
    body.append(fig);
  }
  for (const line of lines) body.append(el('p', 'bha-result__reason', line));
  const unlocked = won ? ascensionUnlockText(faction, formId) : ''; // GDD 198장: 진화체 레스렉시온·만해 이름. 고유 해방이 없는 진화체면 빈 글(C.1007)
  if (unlocked) body.append(el('p', 'bha-small', `이제 전투에서 ${unlocked}`));
  const dock = el('div', 'bha-dock');
  dock.append(asBack(button({ label: toward(faction.ascension.name), icon: 'i-return', variant: 'primary', size: 'lg', onClick: h.onBack })));
  const app = splitApp(root, { cls: 'bha-resultpage', sticky: true }, null, [head, dock], [body]);
  if (won) playCosmeticFx('win', app);
}
