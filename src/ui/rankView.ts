// 등급전 화면 (GDD 21장, C.49): 왼쪽 = 번호 사다리(No.1 → No.10 → 무번호), 오른쪽 = 지금 도전할 상대와 [도전] / 막힌 이유. 결과 화면은 rankResultView.
// 번호의 표시 이름은 종족 설정 rankNames·unrankedName 에서 읽는다 (엔진은 번호만, 종족 id 분기 없음). 번호 보유자는 자리 표시 데이터(provisional).
import { JADE_NAME } from '../data/economy';
import { featureLockScreen } from './bha/lockScreen';
import { BALANCE } from '../config/balance';
import { elementName } from '../data/elements';
import { RANK_COUNT, getHolder, type RankHolderDef } from '../data/ranks';
import { duelRuleOfHolder } from '../data/ranks/rules';
import { duelRuleView } from './duelRuleText';
import { enemyPatternKind } from '../data/enemies';
import { pickFaction } from '../data/schema';
import { elapsedSeconds, type CombatState } from '../engine/combat';
import type { FactionConfig } from '../engine/faction';
import { powerText } from './specialDungeonView';
import { holderAt, holderRA, PLAYER_ID, rankOf, rematchHolder, type ChallengeResult } from '../engine/rank';
import { rankChallenge, rankRematchable, type SaveData } from '../game';
import { combatPowerOfSave } from '../home';
import { recPowerLine } from './bha/combatPower';
import { fixParticles } from '../engine/josa';
import { button, el, icon, notice, panel, tag } from './bha/dom';
import { elementDot, paintElement } from './bha/element';
import { iconInfo, type IconInfoRow } from './bha/expedition';
import { toward } from './bha/nestLogic';
import { lcdHead, lcdPage } from './bha/lcdpage';
import { splitApp } from './bha/split';
import { PATTERN_LABEL } from './practiceView';
import { ascensionUnlockText, battleLabels } from './labels';
import { playCosmeticFx } from './bha/cosmeticFx';
import { shownName } from './displayName';
import { asBack } from './bha/screenBack';
import { heroEl } from './bha/battle';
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
  const line = el('p', 'bha-small bha-rankrule');
  line.dataset.duelRule = v.name;
  line.append(el('b', '', `규칙 · ${v.name}`), ` ${v.line}`);
  return [line];
}

export interface RankHandlers {
  onChallenge: (holder: RankHolderDef) => void;
  /** 이긴 번호 재도전 (GDD 11-1): 목록 줄의 [재도전] */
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

/** 진급 시험 잠김 한 줄 (GDD 174장 3): 방 물건 툴팁·토스트·화면 안내가 같이 쓴다. 해금 단계 = BALANCE.rank.unlockTierIndex, 이름 = 종족 설정 */
export function rankLockedText(faction: Pick<FactionConfig, 'tierNames' | 'rankBattleName'>): string {
  return `${faction.tierNames[BALANCE.rank.unlockTierIndex]} 진화 후 해방`; // 잠김 한 줄 통일 (C.675 — 옛 '…이(가) 되면 …이(가) 열린다')
}

/** 패배 문구 (C.68): 원래 무번호였으면 "한 칸 내려갔다" 대신 그대로라고 쓴다 */
export function rankLoseLine(faction: Pick<FactionConfig, 'unrankedName' | 'rankLoseText'>, res: Pick<ChallengeResult, 'before' | 'after'>): string {
  return res.before === null && res.after === null ? `패배. ${faction.unrankedName} 그대로입니다.` : faction.rankLoseText;
}

/** 상대 카드 + 규칙 한 줄 (도전·재도전 공용) */
function foeCard(faction: FactionConfig, save: SaveData, holder: RankHolderDef, n: number): HTMLElement[] {
  const card = paintElement(el('div', 'bha-rankfoe'), holder.element);
  const mark = el('span', 'bha-foerow__mark');
  mark.append(elementDot(holder.element, faction.id));
  const body = el('div');
  const nm = el('span', 'bha-foerow__name', `${rankLabel(faction, n)} · ${shownName(pickFaction(holder.name, faction.id))}`);
  body.append(nm, el('span', 'bha-foerow__meta', holderMeta(holder, faction)), recPowerLine(combatPowerOfSave(save), holderRA(holder).R)); // 권장 전투력 (GDD 11-2 v6.495, C.764)
  card.append(mark, body);
  return [card, ...ruleLine(holder, faction)];
}

export function rankView(root: HTMLElement, faction: FactionConfig, save: SaveData, h: RankHandlers): void {
  const r = save.rank;
  const me = rankOf(r);
  const sub = el('span');
  sub.append('지금 ', el('b', '', rankLabel(faction, me)), ` · ${r.wins}승 ${r.losses}패 `);

  // ── 왼쪽: 사다리 ──
  const list = el('ol', 'bha-ranklist');
  list.setAttribute('aria-label', '등급표');
  if (h.onRematch && rankRematchable(save, RANK_COUNT)) list.classList.add('has-again'); // 오른쪽에 [재도전] 열
  // 번호 칸만 (GDD 159장 42): 맨 아래 무번호 줄(내 줄)과 줄 앞 순번은 뺐다 — 이름이 이미 번호를 말한다. 내가 번호를 달면 그 줄에 '나'
  for (let n = 1; n <= RANK_COUNT; n++) {
    const id = holderAt(r, n)!;
    const mine = id === PLAYER_ID;
    const row = el('li', `bha-rankrow${mine ? ' is-me' : ''}`);
    const name = el('span', 'bha-rankrow__name', rankLabel(faction, n));
    const who = el('span', 'bha-rankrow__who');
    if (mine) who.append(tag('나', 'kind'));
    else {
      const holder = getHolder(id);
      who.append(elementDot(holder.element, faction.id), shownName(pickFaction(holder.name, faction.id)), ' ', el('span', 'bha-faint', powerText(holderRA(holder).R)));
    }
    // 이긴 적 있는 번호는 처음 그 번호의 상대와 다시 싸울 수 있다 (GDD 11-1, 사용자 2026-12-22): 번호는 그대로
    if (h.onRematch && rankRematchable(save, n)) {
      const again = button({ label: '재도전', size: 'small', variant: 'ghost', onClick: () => showRematch(n) });
      again.setAttribute('aria-label', `${rankLabel(faction, n)} 재도전`);
      row.append(name, who, again);
    } else row.append(name, who);
    list.append(row);
  }

  // ── 오른쪽: 도전 ──
  const right: HTMLElement[] = [];
  let rematchPane: HTMLElement | null = null;
  const c = rankChallenge(save);
  if (c.ok) {
    const holder = getHolder(c.opponentId);
    right.push(
      ...foeCard(faction, save, holder, c.targetRank),
      // '이기면 …을(를) 빼앗고 …' 설명 줄 삭제 (C.720 — 검수 1208 #10). 규칙은 도움말 [진급 시험]
      // 버튼 = "<상대 번호>에 도전" (C.68: 사신 이름이 "석차 도전"이라 "석차 도전 도전"으로 겹쳤다)
      button({ label: `${rankLabel(faction, c.targetRank)}에 도전`, icon: 'i-attack', variant: 'primary', size: 'lg', onClick: () => h.onChallenge(holder) }),
    );
  } else if (c.reason === 'locked') {
    right.push(featureLockScreen(faction, 'rankBattle')); // 잠김 화면 공용 (C.675)
  } else if (c.reason === 'top') {
    right.push(notice('good', `${rankLabel(faction, 1)} — 더 오를 곳이 없습니다.`, { icon: 'i-flag-win', title: '정상' }));
  } else {
    const holder = getHolder(c.opponentId!);
    right.push(notice('warn', `${shownName(pickFaction(holder.name, faction.id))}에게 졌습니다. 모험을 한 번 다녀온 뒤 다시 도전할 수 있습니다.`, { icon: 'i-timer', title: '재도전 대기' }), ...ruleLine(holder, faction));
  }
  if (r.history.everRanked) right.push(el('p', 'bha-faint', `최고 기록 ${rankLabel(faction, r.history.best)}`));

  // 재도전 (GDD 11-1): 오른쪽 칸을 그 번호의 처음 상대로 바꿔 규칙을 먼저 보여 준다. 번호는 그대로
  function showRematch(n: number): void {
    const pane = right[0]?.parentElement ?? rematchPane;
    if (!pane) return;
    rematchPane = pane;
    const go = button({ label: `${rankLabel(faction, n)} 재도전`, icon: 'i-loop', variant: 'primary', size: 'lg', onClick: () => h.onRematch!(n) });
    pane.replaceChildren(
      ...foeCard(faction, save, rematchHolder(n), n),
      el('p', 'bha-small', '이겨도 져도 번호는 그대로입니다.'),
      go,
      button({ label: '돌아가기', variant: 'ghost', onClick: () => pane.replaceChildren(...right) }),
    );
    go.scrollIntoView?.({ block: 'nearest' });
  }

  lcdPage(root, { cls: 'bha-rankpage', cols: 'minmax(0, 1.1fr) minmax(0, 0.9fr)' }, lcdHead({ title: h.title ?? faction.rankBattleName, sub }), [list], right);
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
  if (won) body.append(el('p', 'bha-small', `이제 전투에서 ${ascensionUnlockText(faction, formId)}`)); // GDD 198장: 진화체 레스렉시온·만해 이름
  const dock = el('div', 'bha-dock');
  dock.append(asBack(button({ label: toward(faction.ascension.name), icon: 'i-return', variant: 'primary', size: 'lg', onClick: h.onBack })));
  const app = splitApp(root, { cls: 'bha-resultpage', sticky: true }, null, [head, dock], [body]);
  if (won) playCosmeticFx('win', app);
}
