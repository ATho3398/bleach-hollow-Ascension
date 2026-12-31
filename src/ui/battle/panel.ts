// 아래 판·위 줄: 블록 칸·해방·막기·소모품·장비·시간·화면 조립 (battleView.ts 에서 나눔, C.940)

import { BALANCE } from '../../config/balance';
import { canLiberate, timeLeftSeconds, voidChanceOf, kitRiskOf } from '../../engine/combat';
import { statusMarkRows } from '../bha/statusMarks';
import { riskText } from '../../data/help/riskText';
import { numLine, SECTION } from '../../data/help/textFormat';
import { infoTip } from '../bha/infoTip';
import { statusInfo } from '../bha/statusInfo';
import { el, icon } from '../bha/dom';
import { confirmDialog } from '../confirmDialog';
import { mountV2Root } from '../bha/v2/root';
import { keepOldIcons } from '../bha/iconMap';
import { v2Button, v2Chip, v2IconButton, v2Svg } from '../bha/v2/components';
import { v2StatusChip, v2TrayEl } from '../bha/v2/battle';
import { elementColor } from '../bha/element';
import { liberationHint } from '../labels';
import { libReadyEdge, libReadyNoticeEl } from '../bha/libReady';
import { mountBankaiAura } from '../bha/bankaiAura';
import { prefersReducedMotion } from '../fxSettings';
import { playCosmeticFx } from '../bha/cosmeticFx';
import { sceneBgEl } from '../bha/sceneBg';
import type { BattleCtx } from './ctx';

/** 아래 판·위 줄: 블록 칸·해방·막기·소모품·장비·시간·화면 조립 */
export function setupPanel(ctx: BattleCtx): void {
  const { opts, s, faction, root, labels, p, cap, foeHead, fieldTags, heroArt, hero, heroSecond, meMarks, foeMarks, units, floats, log, arena, fxFlash, fxLayer } = ctx;
  // ── 3. 내 상태 칩 (필드 아래 가운데, 나·적 체력 줄 사이 고정 자리 — C.183 UI 검수: 스킬창 범례 줄 오른쪽에 있을 때는 생기면 [막기]·[소모품] 버튼 위로 넘쳐 겹쳤다).
  //    영력(SP) 바·필살 블록은 C.118 에 삭제 (GDD 66장: 필살기는 저장형만) ──
  const voidChip = v2StatusChip('i-void', labels.voidBlock);
  // 전투 상태 칩 ⓘ (GDD 104장 2 — C.176 이 미룬 전투 칩, 공용 infoTip): 폰 = 누르면, PC = 올리면 설명 창
  // C.185 (GDD 111장 4): 전투 칩 ⓘ 창 = 한 줄 요약 → 하는 일 (수치 줄)
  voidChip.root.append(infoTip(labels.voidBlock, () => ({
    lead: '블록 자리를 빼앗는 손해 블록이다',
    groups: [{ title: SECTION.does, lines: [
      numLine('블록 생성', `${Math.round(voidChanceOf(p) * 100)}% 확률로 ${labels.voidBlock}(으)로 바뀐다`),
      numLine('사용', `${labels.riskGauge} +${p.riskPerVoidBlock}`, `${p.voidStunSeconds}초 경직(내 공격·블록 생성·블록 사용 멈춤, ${labels.role.guard}만 누를 수 있다)`),
    ] }],
  })));
  const meStatus = el('div', 'bha-v2status');
  meStatus.append(voidChip.root); // 체인3 사용 횟수 칩 삭제 (GDD 7-4, 사용자 2026-12-14 "전투화면에 3체인 몇번쓴지 왜보여주는거임? 없애") — 폭주 칩 자리는 그대로(맨 아래)

  // ── 4. 블록 바 (스킬창, 핸드오프 각인 컷) ──
  const tray = v2TrayEl(cap);
  tray.root.dataset.help = 'battle.tray';
  tray.grid.dataset.help = 'battle.runrow';
  const trayNote = el('p', 'bha-tray__note');
  // 블록 역할 범례(■공격 ■폭주 ■콤보 색 점)는 삭제 (GDD 7-4, 사용자 2026-12-14 "바랑 캐릭터 창 사이에 공격 폭주 있는거 머임? 필요해 이거?? 광기 수치 그냥 여기에 표시하면 될거같은데") — 그 자리 = 리스크 게이지 칩(아래)

  // 해방 카드 (GDD 83장, 핸드오프 영력 해방 카드: 스킬창 오른쪽 128px 세로): 블록과 같은 클릭 판정. 게이지가 차면 눌러 해방(한 전투 여러 번), 해방 중에는 남은 시간
  const libOn = p.liberationEnabled;
  // 오오라 색 = 내 속성 색 토큰 (GDD 83장 4번: 진화체 속성에 따라)
  const auraEl = p.playerElements[0];
  // C.216 (GDD 139장 3): 해방 카드·게이지 막대는 숨기고(게이지는 엔진에서 그대로 찬다) 내 캐릭터 그림 칸 전체가 해방 버튼.
  // 가득 차면 캐릭터 주변 아우라(.is-lib-ready), 해방 중 남은 시간은 머리 위 작은 숫자. 누름 판정·기기 ✓ 는 옛 해방 카드와 같다
  const libBtn = el('button', `bha-v2herolib is-disabled${labels.liberation.unique ? ' is-unique' : ''}`);
  libBtn.type = 'button';
  libBtn.dataset.help = 'battle.liberation';
  const libTime = el('span', 'bha-num bha-v2herolib__time');
  libBtn.append(libTime);
  // 무엇으로 차는지·해방 중 나오는 블록 한 줄 (GDD 95장 B2 ③, C.154): C.171(GDD 100장 #37) 범례 줄에서 빼고 해방 버튼 툴팁으로 (자세한 것은 도움말 battle.liberation)
  const hintFull = liberationHint();
  const hintDuring = hintFull.slice(hintFull.lastIndexOf(' · ') + 3); // 해방 중에는 나오는 블록만 ('해방 중 장착 탄·조')
  libBtn.title = hintFull;
  libBtn.hidden = !libOn;
  const libChip = v2Chip('', 'default', { icon: 'i-special' });
  libChip.classList.add('bha-v2libchip');
  const libChipValue = el('span');
  const libChipName = el('span', '', labels.liberation.name);
  libChip.append(libChipName, ' ', libChipValue);
  libChip.hidden = true;
  const libChipRoot = { root: libChip, value: libChipValue };
  // 스택 표시 (GDD 7-13 스택 표시, C.471 사용자 2026-11-17 "적한테 걸리는거면 적 체력바 위에, 나한테 쌓이는거면 내 체력바 위에. 작은 네모 아이콘으로"):
  // 영창·월아천충·최후의 월아천충·자세 스택·발도·자세 무너짐·유지·치명 버프·물공 버프·지속 피해·넉백 = 엔진 statusMarksOf(걸린 쪽·아이콘 = 데이터) → 걸린 쪽 체력 막대 바로 위 네모 줄(statusMarkRows)
  const marks = statusMarkRows(meMarks, foeMarks);
  // 자세 모드 (GDD 12-4 천년혈전, C.460): [자세] 버튼(범례 줄) — 자세 스택·발도·자세 무너짐·유지는 체력 막대 위 네모(C.471)
  const stanceKit = p.kit?.stance ?? null;
  const stanceBtn = stanceKit ? v2Button({ label: '자세', small: true, disabled: true }) : null;
  if (stanceBtn) {
    stanceBtn.classList.add('bha-kitrelease');
    stanceBtn.dataset.sc = 'stance';
    stanceBtn.title = `자세 바꾸기 (대기 ${stanceKit!.switchSeconds}초 · 만해 중엔 못 바꿈)`;
    stanceBtn.style.flexShrink = '0'; // 범례 줄에서 글자가 세로로 접히지 않게 (C.460 캡처 02)
    stanceBtn.style.whiteSpace = 'nowrap';
  }
  ctx.stanceShown = '';
  // 초월자 대사 띠 (GDD 12-4 v6.048): 반격 성공·되살아남 대사를 장면 가운데에 잠깐
  const kitLine = el('div', 'bha-kitline');
  kitLine.setAttribute('role', 'status');
  kitLine.setAttribute('aria-live', 'polite');
  kitLine.append(el('span', 'bha-kitline__text'));
  /** 마무리 평타 연출 자막 (C.473, GDD 12-4 v6.102): 지금 띄운 자막 번호 (−1 = 없음) · 자막 끄기 타이머(앞 자막 타이머가 다음 자막을 끄지 않게 하나만) */
  ctx.cineCaption = -1;
  ctx.cineCapTimer = 0;
  // 해방 컷인 (공통 연출 하나, 11-5 변주는 미정): 장면 위에 한 줄
  const libCut = el('div', 'bha-libcut');
  libCut.setAttribute('aria-hidden', 'true');
  libCut.append(el('span', 'bha-libcut__text', labels.liberation.cutin));
  // 해방 준비 (GDD 215장, C.353): 가득 차는 순간 '<해방 이름> 가능!' 알림 (이름 = 종족 설정). 옛 발밑 기운(.bha-libaura, 임시)은 C.473 삭제 — 준비 표시 = 만해 오라
  const libReadyNotice = libReadyNoticeEl();
  const libReadyRose = libReadyEdge();
  // 만해 오라 (GDD 15-6, C.461·C.473): 해방이 열린 동안만 몸 뒤 pixelfx 시트(해방 중엔 끔) — 색 = 내 속성, 크기 = 몸 키 비례. 모든 몸 같은 장치. 시트는 전투 시작 때 미리 받는다
  const bankaiAura = libOn && hero.body.parentElement
    ? mountBankaiAura(hero.body.parentElement, heroArt, auraEl, { reduced: prefersReducedMotion() })
    : null;
  // 막기 방어막 (GDD 241-B 2): 막는 동안 몸 둘레 반구 막(색 = --bha-guard 토큰). 보이는 것은 CSS(.is-guarding)
  const guardShield = el('span', 'bha-guardshield');
  guardShield.setAttribute('aria-hidden', 'true');
  hero.root.append(guardShield);

  // 막기 게이지·[소모품]·[장비] (GDD 105장 수정 v5.233 6번): 해방 알약 버튼 모양, 범례 줄 오른쪽 해방 옆. 못 쓸 때도 자리 그대로(흐리게)
  const actBtn = (kind: 'guard' | 'item' | 'gear', iconId: string, name: string) => {
    const b = el('button', `bha-panel bha-v2role bha-v2role--${kind} is-disabled`);
    b.type = 'button';
    const nameEl = el('span', 'bha-v2role__name', name);
    const meta = el('span', 'bha-v2role__meta');
    b.append(icon(iconId), nameEl, meta);
    b.dataset.sc = kind;
    return { root: b, meta };
  };
  const guardBtn = actBtn('guard', 'i-guard', labels.role.guard);
  const guardNameEl = guardBtn.root.querySelector<HTMLElement>('.bha-v2role__name')!;
  guardBtn.root.dataset.help = 'battle.guard'; // 각본 전투 카드 대상 (C.199)
  // 막기 게이지 (0 → 100%): 다 차야 누를 수 있다
  const guardBar = el('span', 'bha-v2role__bar');
  const guardFill = el('i');
  guardBar.append(guardFill);
  guardBtn.meta.replaceWith(guardBar);
  const itemBtn = actBtn('item', 'i-heal', '소모품');
  const gearBtn = actBtn('gear', 'i-attack', '장비');
  // 블록 생성 게이지는 삭제 (C.914 사용자 2026-12-17 "전투에서 블록 생성 속도 뜨는거 필요없나 싶다. 그냥 로드할 이미지만 늘어나고. 전투화면에서 없애") — 엔진 생성 타이머는 그대로, 봉인은 내 쪽 봉인 게이지
  const roles = el('div', 'bha-v2roles is-alone'); // 해방 카드가 캐릭터로 옮겨 가 버튼 줄은 오른쪽 끝 (C.216)
  // [막기] 누르는 자리만 위아래로 넓힌 틀 (GDD 7-4, C.1006): 도트 스킨의 clip-path 가 버튼 밖을 잘라 버튼 안 ::before 로는 못 넓힌다
  const guardHit = el('span', 'bha-v2rolehit');
  guardHit.append(guardBtn.root);
  guardHit.addEventListener('click', (e) => { if (e.target === guardHit) guardBtn.root.click(); });
  roles.append(guardHit, itemBtn.root, gearBtn.root);
  // 발동 장비(방패 부적·폭발석)는 삭제 (GDD 9-1 v6.384) — 발동 효과가 없으면 [장비] 버튼을 숨긴다(엔진 activeGear 는 그대로, 언제나 null)
  if (!p.activeGear) gearBtn.root.style.display = 'none';

  // 스킬창 (핸드오프 `.bha-skillpanel`, 아래 130px): 맨 윗줄 범례(+해방 중 표시) → 블록 바 8칸(왼쪽) → 해방 카드(오른쪽)
  const legendRow = el('div', 'bha-v2legendrow');
  legendRow.append(libChip);
  if (stanceBtn) libChip.before(stanceBtn);
  // 범례·칩은 줄어들지 않게
  libChip.style.flexShrink = '0';
  const controls = el('section', 'bha-skillpanel');
  controls.setAttribute('aria-label', '스킬창');
  controls.append(legendRow, roles, tray.root);
  if (libOn) units.querySelector('.bha-unit--me .bha-unit__fig')?.append(libBtn);

  // ── 7. 하단 컨트롤 ──
  // 배속 버튼은 C.118 에 삭제 — 1배 고정 (GDD 62장). 테스트 모드 속도 배율(GDD 38-4)만 남는다
  ctx.paused = false;
  /** 튜토리얼·도움말·조우 연출이 열려 있는 동안 true: 엔진 시간이 흐르지 않고 입력도 받지 않는다 (결정성에 영향 없음, engine/tutorial frameTicks) */
  ctx.overlayOpen = false;
  /** 이 전투에 실은 소모품 (빈 칸 고르기로 바뀔 수 있다, GDD 193장 6) */
  ctx.armedItem = opts.battleItem;
  ctx.tutorialOpen = false;
  ctx.stopped = false;
  /** 자동 진행 잠금 중 (C.732): 켜져 있으면 입력 잠금 덮개가 있고 결과 창이 저절로 넘어간다 */
  ctx.autoOn = !!opts.autoRun;
  ctx.autoResultTimer = 0;
  ctx.releaseAutoLock = (): void => undefined;
  /** C.139 (GDD 88장 4): 전투가 끝나거나(승패·포기·떠남) 화면을 떠날 때 hold 구독을 바로 푼다 */
  ctx.unhold = (): void => undefined;
  ctx.unaway = (): void => undefined;
  ctx.unflip = (): void => undefined;
  const stop = (): void => {
    ctx.stopped = true;
    heroSecond?.stop();
    ctx.unhold();
    ctx.unaway();
    ctx.unflip();
  };
  const halted = () => ctx.paused || ctx.overlayOpen || !!opts.hold?.on;

  const pauseBtn = v2IconButton({ label: '일시정지', icon: 'i-pause' });
  const helpBtn = v2IconButton({ label: '도움말', icon: 'i-help' });
  const timeNum = el('b', '', String(Math.ceil(timeLeftSeconds(s))));
  const timeEl = el('span', 'bha-num bha-v2time');
  timeEl.append(v2Svg('i-timer'), timeNum, el('span', 'bha-sm bha-t2', ' 초'));
  if (opts.timeFail) { timeEl.dataset.battle = 'time-fail'; timeEl.title = '이 시간을 넘기면 모험 실패 (보상 없음)'; } // 무한 모험 (C.767)
  // 위 오른쪽: 남은 시간 + 그만두기·로그·일시정지·도움말
  const bar = el('div', 'bha-v2bar');
  bar.append(timeEl);
  let quitBtn: HTMLButtonElement | null = null;
  if (opts.onQuit) {
    quitBtn = v2IconButton({ label: '그만두기', icon: 'i-quit' });
    quitBtn.onclick = () => quit();
    bar.append(quitBtn);
  }
  const logBtn = v2Button({ label: '로그', small: true });
  logBtn.style.minWidth = '44px';
  logBtn.setAttribute('aria-expanded', 'false');
  logBtn.dataset.help = 'battle.stage';
  logBtn.onclick = () => {
    log.hidden = !log.hidden;
    logBtn.classList.toggle('is-focus', !log.hidden);
    logBtn.setAttribute('aria-expanded', String(!log.hidden));
    if (!log.hidden) log.scrollTop = log.scrollHeight;
  };
  bar.append(logBtn, pauseBtn, helpBtn);
  if (opts.frenzy) {
    const fc = v2Chip(opts.frenzy, 'danger', { icon: 'i-risk' });
    fc.classList.add('bha-frenzychip');
    fc.append(infoTip(opts.frenzy, () => { const rt = riskText(faction); return { lead: rt.frenzyLead, groups: [{ title: SECTION.does, lines: rt.frenzyLines }] }; }));
    bar.prepend(fc);
  }

  // 공허 수치 칩 (C.131, GDD 77장 ⑥): 원정 중 전투만. 값 = 원정 수치 + 이번 전투 공허 블록으로 오른 만큼 (실시간)
  ctx.riskChipValue = null;
  ctx.riskChipRoot = null;
  // 게이지 모드 해방 (GDD 12-4 v6.052 붕옥 융합): 게이지 칩 옆 [해방 이름] 버튼 — 게이지가 문턱 이상이면 켜진다, 융합 중엔 강조.
  // 칩·버튼은 위 줄이 아니라 스킬창 범례 줄 (C.443: 위 줄에 두면 적 이름이 한 글자로 잘렸다 — c442/02)
  const riskRel = p.kit?.riskRelease ?? null;
  const kitRelBtn = riskRel ? v2Button({ label: labels.liberation.name, small: true, kind: 'danger', disabled: true }) : null;
  if (kitRelBtn) {
    kitRelBtn.classList.add('bha-kitrelease');
    kitRelBtn.dataset.sc = 'kit-release';
    kitRelBtn.title = `${labels.riskGauge} ${riskRel!.minRisk} 이상이면 ${labels.liberation.name} — ${riskRel!.minRisk} 밑이면 풀림`;
    kitRelBtn.addEventListener('click', () => {
      if (app.isConnected && !ctx.stopped && canLiberate(s) && !halted()) ctx.queue.push({ type: 'liberate' });
    });
    legendRow.append(kitRelBtn);
  }
  // 게이지 소모형 (GDD 12-4 v6.069 이치고): 호로화 칩 — 0 이 되면 같은 칩이 무월수련(이름·값)으로 바뀐다. 범례 줄
  const riskDrn = p.kit?.riskDrain ?? null;
  const riskChipName = el('span', '', labels.riskGauge);
  const riskChipExtra = el('span');
  if (opts.risk !== undefined || riskRel || riskDrn) {
    const rc = v2Chip('', 'danger', { icon: 'i-risk' });
    ctx.riskChipRoot = rc;
    rc.classList.add('bha-riskchip');
    ctx.riskChipValue = el('b', 'bha-num', String(Math.round(kitRiskOf(s) ?? opts.risk ?? 0)));
    // 원정 리스크 게이지 = 지금/최대 (GDD 7-4, C.867: 옛 위 막대 칩 → 블록 바 위 범례 자리). 초월자 게이지 칩은 값만(옛 그대로)
    const riskChipMax = riskRel || riskDrn ? '' : `/${BALANCE.provisional.risk.limit}`;
    const riskNum = el('span', 'bha-num');
    riskNum.append(ctx.riskChipValue, riskChipMax);
    rc.append(riskChipName, ' ', riskNum, riskChipExtra, infoTip(labels.riskGauge, () => statusInfo('risk', faction, Number(ctx.riskChipValue?.textContent ?? 0))));
    rc.setAttribute('aria-label', labels.riskGauge);
    if (kitRelBtn) kitRelBtn.before(rc);
    else legendRow.append(rc);
  }

  const flashVoid = el('div', 'bha-edgeflash bha-edgeflash--void');
  const flashHit = el('div', 'bha-edgeflash bha-edgeflash--hit');

  // 필드 위 한 줄: 왼쪽 = 적 이름·칩, 가운데 = 약점 칩, 오른쪽 = 시간·버튼
  const topRow = el('div', 'bha-v2toprow');
  topRow.append(foeHead, bar);
  if (opts.bg) {
    arena.classList.add('has-bg');
    arena.append(sceneBgEl(opts.bg, false));
  }
  arena.append(units, fieldTags, meStatus, topRow, fxLayer, floats, fxFlash, libCut, libReadyNotice, kitLine, log);
  const v2 = mountV2Root(root, faction, arena, controls, flashVoid, flashHit);
  const app = v2.root;
  app.classList.add('bha-battle'); // 해방 오오라·광기 테두리 같은 효과 CSS 가 이 클래스를 본다
  keepOldIcons(app); // C.302 (GDD 190장 2): 전투 화면 아이콘 = 옛(C.281) 그림. 화면이 바뀌면 루트째 떨어져 관찰도 끝난다
  if (auraEl) app.style.setProperty('--bha-aura', elementColor(auraEl));
  app.classList.toggle('is-frenzy', !!opts.frenzy);
  if (opts.boss || opts.enter) window.setTimeout(() => playCosmeticFx('enter', hero.root), 0); // 등장 연출 (GDD 25-11): 보스·등급전 입장

  /** 그만두기: 잃는 것이 있으면(quitConfirm) 전투를 멈춘 채 한 번 묻는다. done = 정말 끝낼 때 먼저 할 일(일시정지 창 등록 풀기) */
  const quit = (done?: () => void) => {
    const leave = () => {
      done?.();
      stop();
      opts.onQuit?.();
    };
    if (!opts.quitConfirm) return leave();
    if (ctx.overlayOpen || s.status !== 'playing') return;
    ctx.overlayOpen = true;
    ctx.attack.setPaused(true);
    const resume = () => {
      ctx.overlayOpen = false;
      ctx.attack.setPaused(halted());
    };
    confirmDialog({ ...opts.quitConfirm, yes: '그만두기', no: '계속 싸우기', focusNo: true, onYes: () => { resume(); leave(); }, onNo: resume });
  };

  Object.assign(ctx, {
    voidChip, tray, trayNote, libOn, libBtn, libTime, hintFull, hintDuring, libChipName, libChipRoot, marks, stanceKit, stanceBtn, kitLine, libCut,
    libReadyNotice, libReadyRose, bankaiAura, guardBtn, guardNameEl, guardFill, itemBtn, gearBtn, roles, legendRow, controls, stop, halted, pauseBtn,
    helpBtn, timeNum, timeEl, bar, riskRel, kitRelBtn, riskDrn, riskChipName, riskChipExtra, flashVoid, flashHit, app, quit,
  } satisfies Partial<BattleCtx>);
}
