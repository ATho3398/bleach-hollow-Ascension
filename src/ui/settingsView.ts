// 설정 화면 (GDD 14-3·103장, C.178): 탭 4개 화면 / 소리 / 전투 / 기타. 바꾼 값은 임시이고 [저장]을 눌러야 반영된다(소리 크기는 움직이는 동안 미리 듣기).
// [저장] 없이 뒤로(◀·Esc·폰 뒤로가기·닫기)면 "바꾼 설정을 저장할까요?" [저장][저장 안 함][취소].
// 공통 설정(기기 전체, 항목마다 localStorage 키) + 게임 안에서는 [공통]/[이 슬롯] 토글 — 슬롯 설정(세이브 settings)은 항목별로 공통보다 우선(settingsScope.ts).
import { coverHalfLines } from './bha/itemUi';
import { button, el, enableRangeDrag, icon } from './bha/dom';
import { fixParticles } from '../engine/josa';
import { endScreen, screenSignal } from './bha/screenScope';
import { coverTutorials, getOverlayHost, registerLayer } from './bha/overlayHost';
import { registerCancelHook } from './bha/shortcuts';
import { BG_CREDIT } from '../data/art/backgrounds';
import { lcdHead, lcdPage } from './bha/lcdpage';
import { testInfoNodes } from './testMode';
import { LEGACY_POINTER_SETTINGS_KEY } from './pointer';
import { applyCalmMode, defaultFxSettings, loadCommonFxSettings, prefersReducedMotion, saveFxSettings, type SettingsStorage } from './fxSettings';
import { emitFeedback, hookAudioUnlock } from './fx';
import { KEY_HINTS_EVENT, loadCommonKeyHints, saveKeyHints } from './keyHints';
import { loadTrayFlip, saveTrayFlip, TRAY_FLIP_EVENT } from './trayFlip';
import { bgm, bgmBarOf, defaultBgmSettings, loadBgmSettings, saveBgmSettings, withBgmBar, withSlotBgm } from './bgm';
import { loadTamagoPrefs, saveTamagoPrefs, TAMAGO_EVENT } from './bha/tamagoLogic';
import { setTiltPref } from './bha/tamago';
import { openInstall } from './installView';
import { detectPlatform, installMode, installPrompt, isStandalone, loadInstallPrefs } from '../pwaInstall';
import { FULLSCREEN_EVENT, fullscreenSupported, isAppMode, isFullscreen, loadFullscreenStart, saveFullscreenStart, toggleFullscreen } from './fullscreen';
import { currentViewState, loadViewScale, saveViewScale, shrunkNote, VIEW_SCALE_EVENT, VIEW_SCALES, type ViewScalePref } from './viewScale';
import { confirmDialog } from './confirmDialog';
import { showToast } from './bha/nest';
import { parseSlotSettings, setActiveSlotSettings, slotSettingsHost, SLOT_SETTING_KEYS, type SlotSettings } from './settingsScope';
import { versionLabel } from '../version';
import { GENDER_LABEL } from '../engine/gender';
import { cloudPanelNodes, type CloudUi } from './cloudView';

/** 설정 탭 (GDD 103장 2) */
export const SETTINGS_TABS = [
  { id: 'screen', label: '화면' },
  { id: 'sound', label: '소리' },
  { id: 'battle', label: '전투' },
  { id: 'etc', label: '기타' },
] as const;
export type SettingsTab = (typeof SETTINGS_TABS)[number]['id'];

/** 막대 키보드 ◀▶ 한 번에 움직이는 양 */
export const VOLUME_KEY_STEP = 5;

/** 설정 화면이 다루는 공통 값 전부 (슬롯 설정이 되는 것은 SLOT_SETTING_KEYS) */
export interface CommonValues {
  damageNumbers: boolean;
  vibration: boolean;
  shake: boolean;
  sfxVolume: number;
  bgmVolume: number;
  keyHints: boolean;
  repeat: boolean;
  excluded: string[];
  tamago: boolean;
  tilt: boolean;
  viewScale: ViewScalePref;
  fsStart: boolean;
  /** [블록 생성 위치 반전] (GDD 7절 v6.206, C.541): 켜면 칸 1 이 맨 왼쪽 — 기기 공통 */
  trayFlip: boolean;
}
type BoolKey = { [K in keyof CommonValues]: CommonValues[K] extends boolean ? K : never }[keyof CommonValues];
type VolumeKey = 'sfxVolume' | 'bgmVolume';

const storageOrNull = (): SettingsStorage | null => {
  try {
    return localStorage;
  } catch {
    return null;
  }
};

export function readCommonValues(storage: SettingsStorage | null): CommonValues {
  const fx = loadCommonFxSettings(storage);
  const m = loadBgmSettings(storage);
  const t = loadTamagoPrefs(storage);
  return {
    damageNumbers: fx.damageNumbers, vibration: fx.vibration, shake: fx.shake, sfxVolume: fx.sfxVolume,
    bgmVolume: bgmBarOf(m), keyHints: loadCommonKeyHints(storage), repeat: m.repeat, excluded: [...m.excluded],
    tamago: t.on, tilt: t.tilt, viewScale: loadViewScale(storage), fsStart: loadFullscreenStart(storage),
    trayFlip: loadTrayFlip(storage),
  };
}

/** [기본값 복원]이 되돌리는 항목 (전투 효과·소리·음악 목록) */
function defaultsOf(cur: CommonValues): CommonValues {
  const fx = defaultFxSettings(prefersReducedMotion());
  const m = defaultBgmSettings();
  return { ...cur, damageNumbers: fx.damageNumbers, vibration: fx.vibration, shake: fx.shake, sfxVolume: fx.sfxVolume, bgmVolume: bgmBarOf(m), repeat: m.repeat, excluded: [...m.excluded] };
}

const sameValue = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** 저장된 값(공통 + 지금 슬롯 설정)을 화면·소리에 다시 건다: 배경음 크기, 흔들림(움직임 줄이기), 단축키 배지 */
export function applySettingsNow(storage: SettingsStorage | null = storageOrNull()): void {
  try {
    const p = bgm();
    p.setSettings({ ...withSlotBgm(loadBgmSettings(storage)), track: p.settings.track });
  } catch {
    /* 음악은 부가 기능 */
  }
  applyCalmMode(storage);
  try {
    window.dispatchEvent(new CustomEvent(KEY_HINTS_EVENT));
  } catch {
    /* 표시 전용 */
  }
}

/** 바뀐 공통 값만 각 저장 키에 쓴다 */
function writeCommon(storage: SettingsStorage | null, before: CommonValues, after: CommonValues): void {
  const fx = loadCommonFxSettings(storage);
  saveFxSettings(storage, { ...fx, damageNumbers: after.damageNumbers, vibration: after.vibration, shake: after.shake, sfxVolume: after.sfxVolume, sound: after.sfxVolume > 0 });
  if (before.bgmVolume !== after.bgmVolume) saveBgmSettings(storage, withBgmBar(loadBgmSettings(storage), after.bgmVolume));
  // 반복·목록 제외는 재생기를 거쳐야 지금 곡이 맞게 넘어간다 (재생기가 공통 저장에 쓴다)
  const p = bgm();
  if (p.settings.repeat !== after.repeat) p.toggleRepeat();
  for (const id of new Set([...before.excluded, ...after.excluded])) {
    if (p.settings.excluded.includes(id) !== after.excluded.includes(id)) p.toggleExcluded(id);
  }
  if (before.keyHints !== after.keyHints) saveKeyHints(storage, after.keyHints);
  if (before.tamago !== after.tamago) {
    saveTamagoPrefs(storage, { ...loadTamagoPrefs(storage), on: after.tamago });
    window.dispatchEvent(new CustomEvent(TAMAGO_EVENT));
  }
  if (before.viewScale !== after.viewScale) {
    saveViewScale(storage, after.viewScale);
    window.dispatchEvent(new CustomEvent(VIEW_SCALE_EVENT));
  }
  if (before.fsStart !== after.fsStart) saveFullscreenStart(storage, after.fsStart);
  if (before.trayFlip !== after.trayFlip) {
    saveTrayFlip(storage, after.trayFlip);
    window.dispatchEvent(new CustomEvent(TRAY_FLIP_EVENT)); // 전투 중 일시정지 → 설정에서 바꿔도 블록 바가 바로 따라간다
  }
}

/** 켬/끔 줄 (C.170, GDD 100장 #76): 왼쪽 이름 + (슬롯 표시) + 오른쪽 작은 스위치(켬 = 초록, 끔 = 회색). 선택 표시는 줄 테두리(.bha-sel)만 */
function switchRow(label: string): { b: HTMLButtonElement; tag: HTMLElement; paint: (on: boolean) => void } {
  const b = el('button', 'bha-setswitch');
  b.type = 'button';
  b.setAttribute('role', 'switch');
  b.classList.add('bha-setrow');
  const track = el('span', 'bha-setswitch__track');
  track.append(el('i', 'bha-setswitch__knob'));
  const tag = scopeTag();
  const text = el('span', 'bha-setrow__text');
  text.append(el('span', 'bha-setswitch__label', label));
  b.append(text, tag, track);
  return {
    b,
    tag,
    paint: (on) => {
      b.classList.toggle('is-checked', on);
      b.setAttribute('aria-checked', String(on));
    },
  };
}

/** 줄마다 '지금 어느 쪽 값인지' 작은 표시 (GDD 103장 5): 슬롯 / 슬롯 우선 / 공통만 */
function scopeTag(): HTMLElement {
  const t = el('span', 'bha-tag bha-tag--kind bha-settings__scope');
  t.hidden = true;
  return t;
}

/** 레이어로 열린 설정의 닫기 X (도움말과 같은 모양) */
const closeX = (onClose: () => void): HTMLButtonElement => button({ label: '닫기', icon: 'i-close', iconOnly: true, variant: 'ghost', onClick: onClose });

/** 설명 줄 (#77): 넘치면 줄바꿈으로 다 보인다 — 말줄임 없음 (C.190, GDD 116장 3 사용자 "설명짤리는걸 왜 ...으로 대체해") */
const hintLine = (text: string): HTMLElement => el('p', 'bha-faint bha-settings__hint', text);

/** 설정 한 줄 (리디자인 v2 S16, GDD 183장): 왼쪽 이름 + 한 줄 설명 | 오른쪽 조작. 44px 이상, 두 열 격자의 한 칸 */
function setRow(label: string, control?: Node): HTMLElement {
  const row = el('div', 'bha-setrow');
  const text = el('span', 'bha-setrow__text');
  text.append(el('b', 'bha-setrow__label', label));
  row.append(text);
  if (control) addCtl(row, control);
  return row;
}
function addCtl(row: HTMLElement, control: Node): void {
  const ctl = el('span', 'bha-setrow__ctl');
  ctl.append(control);
  row.append(ctl);
}
const isHint = (n: Node): n is HTMLElement => n instanceof HTMLElement && n.matches('p.bha-faint, p.bha-settings__hint');

/** 묶음 = 줄 여러 개 (183장 S16: 패널 테두리·제목 없이 같은 44px 줄 두 열). 묶음 이름은 읽기 도구에만 남는다.
 *  켬/끔 줄(스위치)은 그대로 한 줄, 그 밖의 조작(버튼·고르기·막대)은 '묶음 이름 | 조작' 줄로 감싸고, 뒤따르는 설명은 바로 앞 줄 안 둘째 줄로 들어간다 */
const panel = (title: string, ...n: Node[]): HTMLElement => {
  const p = el('section', 'bha-setgroup');
  p.setAttribute('aria-label', title);
  let cur: HTMLElement | null = null;
  let hasCtl = false;
  for (const node of n) {
    if (isHint(node)) {
      if (!cur) {
        cur = setRow(title);
        hasCtl = false;
        p.append(cur);
      }
      node.classList.add('bha-setrow__hint');
      let text = cur.querySelector(':scope > .bha-setrow__text');
      if (!text) {
        text = el('span', 'bha-setrow__text');
        cur.append(text);
      }
      text.append(node);
    } else if (node instanceof HTMLElement && node.matches('button.bha-setswitch')) {
      cur = node;
      hasCtl = true;
      p.append(node);
    } else if (node instanceof HTMLElement && node.matches('.bha-slider')) {
      cur = el('div', 'bha-setrow bha-setrow--slider');
      cur.append(node);
      hasCtl = true;
      p.append(cur);
    } else if (cur && !hasCtl && !cur.matches('.bha-setswitch')) {
      addCtl(cur, node);
      hasCtl = true;
    } else if (cur && hasCtl && cur.matches('.bha-setrow:not(.bha-setswitch):not(.bha-setrow--slider)')) {
      // 같은 묶음의 조작이 더 있으면 같은 줄 오른쪽에 (묶음 이름 줄이 두 번 생기지 않게)
      cur.querySelector(':scope > .bha-setrow__ctl')!.append(node);
    } else {
      cur = setRow(title, node);
      hasCtl = true;
      p.append(cur);
    }
  }
  return p;
};

export interface SettingsViewOpts {
  onHelp?: () => void;
  onBackup?: () => void;
  /** 레이어로 열렸을 때 닫기 (X·뒤로) */
  onClose?: () => void;
  /** 화면으로 열렸을 때 한 칸 뒤로 (저장 확인 창 뒤에 부른다) */
  onBack?: () => void;
  /** 시작 화면에서 연 설정: 공통만 (슬롯 토글 없음, GDD 103장 1) */
  commonOnly?: boolean;
  /** 처음 열 탭 */
  tab?: SettingsTab;
  /** 설정 > 기타 [이름·성별 바꾸기] (GDD 199장 7): 게임 안에서 연 설정 화면만 (시작 화면·전투 일시정지 설정은 없음) */
  onIdentity?: () => void;
  /** 클라우드 세이브 로그인 (GDD 196장, C.323): 없으면(테스트 모드) 줄이 없다 */
  cloud?: CloudUi;
}

/** 설정을 화면 위 레이어로 연다 (C.170, GDD 100장 #41: 전투 일시정지의 [설정] — 전투 화면을 지우지 않는다). 뒤로·Esc·X 로 닫는다(바꾼 게 있으면 저장 확인). 돌려주는 함수로 바로 닫는다 */
export function settingsOverlay(onClose: () => void): () => void {
  const layer = el('div', 'bha-layer bha-settings-layer');
  layer.setAttribute('role', 'dialog');
  layer.setAttribute('aria-modal', 'true');
  layer.setAttribute('aria-label', '설정');
  let closed = false;
  let unregister = () => {};
  let uncover = () => {};
  const close = () => {
    if (closed) return;
    closed = true;
    unregister();
    uncover();
    endScreen(layer); // 이 레이어 설정 화면이 건 window 리스너를 푼다
    layer.remove();
    onClose();
  };
  const ctl = settingsView(layer, { onClose: () => ctl.requestClose(close) });
  getOverlayHost().append(layer);
  uncover = coverTutorials(layer); // 튜토리얼 카드·강조 틀은 설정 창이 열린 동안 숨는다 (GDD 194장 1·3)
  unregister = registerLayer(layer, () => ctl.requestClose(close));
  return close;
}

export interface SettingsControl {
  /** 바꾼 게 있으면 저장 확인 창을 띄우고, 고른 뒤(취소 제외) then 을 부른다 */
  requestClose(then: () => void): void;
  readonly dirty: boolean;
}

export function settingsView(root: HTMLElement, o: SettingsViewOpts = {}): SettingsControl {
  const storage = storageOrNull();
  const host = o.commonOnly ? null : slotSettingsHost();
  let commonSaved = readCommonValues(storage);
  let common: CommonValues = structuredClone(commonSaved);
  let slotSaved: SlotSettings = host?.read() ?? {};
  let slot: SlotSettings = { ...slotSaved };
  // 이름·성별 (GDD 199장 7, C.326): 슬롯에만 있는 값 — 설정 > 기타 [이름·성별 바꾸기] 화면에서 바로 바꾼다 (설정 [저장]과 따로)
  const identityHost = host?.identity ?? null;
  // 공통/이 슬롯 나누기는 화면에서 뺐다 (GDD 159장 13): 늘 공통 값을 고친다. 옛 세이브에 남은 슬롯 값은 그 줄을 고치면 지워져 공통을 따른다
  const scope = 'common' as 'common' | 'slot';
  let tab: SettingsTab = o.tab ?? 'screen';
  let note = '';
  const slotable = (k: keyof CommonValues): k is keyof SlotSettings => (SLOT_SETTING_KEYS as readonly string[]).includes(k);
  const editable = (k: keyof CommonValues) => scope === 'common' || slotable(k);
  /** 화면에 보이는 값 = 지금 쓰이는 값: 이 슬롯에 남은 값이 있으면 그것 → 없으면 공통 */
  const val = <K extends keyof CommonValues>(k: K): CommonValues[K] => {
    if (host && slotable(k)) {
      const v = slot[k as keyof SlotSettings];
      if (v !== undefined) return v as CommonValues[K];
    }
    return common[k];
  };
  const setVal = <K extends keyof CommonValues>(k: K, v: CommonValues[K]) => {
    common[k] = v;
    if (slotable(k)) delete (slot as Record<string, unknown>)[k];
  };
  const commonDirty = () => !sameValue(common, commonSaved);
  const slotDirty = () => !sameValue(parseSlotSettings(slot), parseSlotSettings(slotSaved));
  const isDirty = () => commonDirty() || (host !== null && slotDirty());

  const paints: (() => void)[] = [];
  const tagPaint = (tag: HTMLElement, k: keyof CommonValues) => {
    // 줄마다 붙던 '슬롯'·'공통만' 꼬리표는 뺐다 (GDD 159장 13)
    void k;
    tag.textContent = '';
    tag.hidden = true;
  };

  // ── 줄 만들기 ──
  const boolRow = (k: BoolKey, label: string, after?: (on: boolean) => void): HTMLButtonElement => {
    const sw = switchRow(label);
    sw.b.dataset.set = k;
    sw.b.onclick = () => {
      if (!editable(k)) return;
      setVal(k, !val(k));
      after?.(val(k));
      paintAll();
    };
    paints.push(() => {
      sw.paint(val(k));
      sw.b.disabled = !editable(k);
      tagPaint(sw.tag, k);
    });
    return sw.b;
  };

  /** 소리 막대 (GDD 103장 3): 0~100, 끌기·누르기·키보드 ◀▶ 5씩, 0 = 끔. 움직이는 동안 미리 듣기(배경음 = 그 크기로, 효과음 = 놓을 때 한 번) */
  const volumeRow = (k: VolumeKey, label: string, preview: (v: number) => void): HTMLElement => {
    const box = el('div', 'bha-slider bha-settings__bar');
    box.dataset.set = k;
    const id = `bha-set-${k}`;
    const input = el('input', 'bha-slider__input');
    input.id = id;
    input.type = 'range';
    input.min = '0';
    input.max = '100';
    input.step = '1';
    input.setAttribute('aria-label', label);
    const out = el('output', 'bha-slider__value');
    out.htmlFor.add(id);
    const tag = scopeTag();
    const head = el('div', 'bha-slider__head');
    const name = el('label', 'bha-slider__label', label);
    name.htmlFor = id;
    const right = el('span', 'bha-settings__barval');
    right.append(tag, out);
    head.append(name, right);
    box.append(head, input);
    const show = (v: number) => {
      input.value = String(v);
      out.textContent = v === 0 ? '끔' : String(v);
      input.style.setProperty('--pct', String(v / 100));
      input.setAttribute('aria-valuetext', v === 0 ? '끔' : `${v}`);
    };
    const set = (v: number, done: boolean) => {
      if (!editable(k)) return;
      const c = Math.max(0, Math.min(100, Math.round(v)));
      setVal(k, c);
      show(c);
      preview(c);
      if (done) previewDone(k, c);
      paintMeta();
    };
    input.oninput = () => set(Number(input.value), false);
    input.onchange = () => set(Number(input.value), true);
    // 끌어서 원하는 값에 놓기 (103장 수정 v5.242): 누르는 동안 따라가고 놓을 때 확정·미리 듣기 1회
    enableRangeDrag(input, (v) => set(v, false), (v) => set(v, true));
    input.addEventListener('keydown', (e) => {
      const d = e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : 0;
      if (d === 0 || e.key === 'ArrowUp' || e.key === 'ArrowDown') return; // 위/아래는 기기 선택 이동
      e.preventDefault();
      set(val(k) + d * VOLUME_KEY_STEP, true);
    });
    paints.push(() => {
      show(val(k));
      input.disabled = !editable(k);
      tagPaint(tag, k);
    });
    return box;
  };
  const previewBgm = (v: number) => {
    try {
      const p = bgm();
      p.setSettings(withBgmBar(p.settings, v));
    } catch {
      /* 음악은 부가 */
    }
  };
  const previewDone = (k: VolumeKey, v: number) => {
    if (k !== 'sfxVolume' || v === 0) return;
    hookAudioUnlock();
    emitFeedback('guard', { vibration: false, sound: true, sfxVolume: v });
  };

  /** 고르는 줄: 고른 칸에 ✓. 체크는 안 고른 칸에도 자리를 차지(숨김) — 고를 때마다 버튼 폭·위치가 바뀌지 않게 (GDD 114장, C.182 머리 토글과 같은 규칙) */
  const pickRow = <V,>(options: readonly V[], label: (v: V) => string, get: () => V, set: (v: V) => void, enabled: () => boolean, tagOf: (tag: HTMLElement) => void): HTMLElement => {
    const row = el('div', 'bha-settings__choices');
    const btns = options.map((v) => {
      const b = button({ label: label(v), size: 'small' });
      b.replaceChildren(icon('i-check'), label(v));
      b.onclick = () => {
        if (!enabled()) return;
        set(v);
        paintAll();
      };
      return { v, b };
    });
    const tag = scopeTag();
    row.append(...btns.map((x) => x.b), tag);
    paints.push(() => {
      for (const { v, b } of btns) {
        const on = get() === v;
        b.classList.toggle('is-on', on);
        b.setAttribute('aria-pressed', String(on));
        b.disabled = !enabled();
      }
      tagOf(tag);
    });
    return row;
  };
  const choiceRow = <K extends 'viewScale'>(k: K, options: readonly CommonValues[K][], label: (v: CommonValues[K]) => string): HTMLElement =>
    pickRow(options, label, () => val(k), (v) => setVal(k, v), () => editable(k), (tag) => tagPaint(tag, k));

  // ── 화면 탭 ──
  // 줄마다 설명 글 삭제 (C.720 — 검수 1208 #10, 마스터 설명 글 금지 상시 지시): 이름·조작만, 상태 한 줄(전체 화면 중·이름·성별 값·로그인 상태)만 남김
  // 성별 (GDD 114장)은 화면 탭에서 기타 탭 [이름·성별 바꾸기]로 옮겼다 (GDD 199장 7, C.326)
  const tamaPanel = panel('다마고치 모드',
    boolRow('tamago', '다마고치 모드'),
    boolRow('tilt', '기울기로 흔들기'),
  );
  tamaPanel.dataset.panel = 'tamago';
  // 전체 화면 (GDD 46장): 지원하지 않는 브라우저(아이폰 사파리 등)에서는 패널 자체를 만들지 않는다. [전체 화면]은 설정이 아니라 바로 하는 동작
  const fsBtn = button({ label: '전체 화면', icon: 'i-frame', size: 'small', onClick: () => void toggleFullscreen().then(paintFs) });
  fsBtn.dataset.set = 'fullscreen';
  const paintFs = () => {
    fsBtn.classList.toggle('is-on', isFullscreen());
    fsBtn.setAttribute('aria-pressed', String(isFullscreen()));
  };
  // 앱 모드(홈 화면 앱이 display-mode fullscreen, GDD 156장 2·166장 1): 이미 꽉 찼으므로 버튼·시작 진입 없이 한 줄 — API 를 부르면 크롬 안내가 뜬다.
  // standalone(상태바 보임)은 전체 화면이 아니라 탭과 같이 버튼을 보인다 (166장 1·3)
  const appMode = isAppMode();
  const fsPanel = appMode
    ? panel('전체 화면', hintLine('전체 화면 중'))
    // 설명은 한 줄씩 — 브라우저·기기 사정 설명은 뺐다 (GDD 159장 12)
    : panel('전체 화면', fsBtn, boolRow('fsStart', '시작할 때 전체 화면'));
  fsPanel.dataset.panel = 'fullscreen';
  paintFs();
  const fsPanels: HTMLElement[] = appMode || fullscreenSupported() ? [fsPanel] : [];
  // 화면 크기 (GDD 17-5): PC 에서만 적용
  const sizeNote = el('p', 'bha-faint');
  const paintSize = () => {
    const st = currentViewState();
    sizeNote.textContent = !st.pc
      ? '컴퓨터에서만 바뀝니다'
      : shrunkNote({ ...st.view }, common.viewScale) ?? '';
    sizeNote.hidden = !sizeNote.textContent;
  };
  const sizePanel = panel('화면 크기', choiceRow('viewScale', VIEW_SCALES, (v) => `${v}배`), sizeNote);
  // 단축키 표시 (GDD 18-5): 버튼 구석의 키 글자 배지. 컴퓨터에서만 보인다
  const keyPanel = panel('단축키', boolRow('keyHints', '단축키 표시'), ...(currentViewState().pc ? [] : [hintLine('컴퓨터에서만 보입니다')]));

  // ── 탭 판은 그 탭을 처음 볼 때 만든다 (C.885 — 창 열 때 끊김 4차): 옛 = 네 탭 판을 열 때 전부 만들었다(처음 열기의 코드 첫 실행·요소 만들기).
  //    판을 만들며 건 그리기 함수(paints)는 renderTab 이 만든 직후 한 번 돌린다. 값(common)은 판과 따로라 안 만든 탭의 값도 [저장]·[기본값 복원]에 그대로 실린다 ──
  const once = <T,>(build: () => T): (() => T) => {
    let v: { v: T } | null = null;
    return () => (v ??= { v: build() }).v;
  };
  const soundBody = once((): HTMLElement[] => {
    // ── 소리 탭 (GDD 24-4·97장·103장 3) ──
    const soundPanel = panel('소리',
      volumeRow('bgmVolume', '배경음', previewBgm),
      volumeRow('sfxVolume', '효과음', () => {}),
    );
    const musicNodes: HTMLElement[] = [];
    const nowLine = el('p', 'bha-faint');
    const listRows = bgm().playlist.map((t) => {
      const row = el('div', 'bha-bgmlist__row');
      const playBtn = button({ label: '▶', size: 'small' });
      const exBtn = button({ label: '', size: 'small', variant: 'ghost' });
      exBtn.title = '목록에 포함';
      exBtn.classList.add('bha-bgmlist__ex');
      playBtn.setAttribute('aria-label', `${t.name} 재생`);
      playBtn.onclick = () => { bgm().playTrack(t.id); paintMusic(); };
      exBtn.onclick = () => {
        if (!editable('excluded')) return;
        common.excluded = common.excluded.includes(t.id) ? common.excluded.filter((x) => x !== t.id) : [...common.excluded, t.id];
        paintAll();
      };
      const name = el('span', 'bha-bgmlist__name', t.name);
      const mark = el('span', 'bha-bgmlist__mark');
      name.append(mark);
      row.append(name, playBtn, exBtn);
      return { t, row, mark, playBtn, exBtn };
    });
    const paintMusic = () => {
      const p = bgm();
      const cur = p.currentTrack;
      nowLine.textContent = p.playlist.length === 0 ? '' : cur ? `지금 곡: ${cur.name}` : '재생할 곡 없음';
      for (const r of listRows) {
        const ex = common.excluded.includes(r.t.id);
        const now = cur?.id === r.t.id;
        r.row.classList.toggle('is-on', now);
        r.row.classList.toggle('is-off', ex);
        r.mark.textContent = now ? ' · 재생 중' : '';
        r.playBtn.classList.toggle('is-on', now);
        r.playBtn.setAttribute('aria-pressed', String(now));
        // '목록에 포함 ✓' 토글 (#78): 빼면 줄이 흐려진다. 체크는 빼도 자리를 그대로 차지(흐린 체크) — 재생 버튼이 움직이지 않게 (GDD 110장 1번)
        r.exBtn.replaceChildren(icon('i-check'), ex ? '빠짐' : '포함');
        r.exBtn.setAttribute('aria-pressed', String(!ex));
        r.exBtn.setAttribute('aria-label', `${r.t.name} 목록에 포함${ex ? ' 안 함' : ''}`);
        r.exBtn.disabled = !editable('excluded');
      }
    };
    paints.push(paintMusic);
    if (listRows.length > 0) {
      const listBox = el('div', 'bha-bgmlist');
      listBox.append(...listRows.map((r) => r.row));
      const ctl = el('div', 'bha-bgmlist__ctl');
      ctl.append(boolRow('repeat', '현재 곡만 반복'), button({ label: '다음 곡', size: 'small', onClick: () => { bgm().next(); paintMusic(); } }));
      // 음악 목록 = 한 판 (두 열 전체): 머리 '음악 목록' 하나 → '지금 곡 · 반복 · 다음 곡' 줄 → 곡 목록 → 설명
      const music = el('section', 'bha-setgroup');
      music.setAttribute('aria-label', '음악 목록');
      const box = el('div', 'bha-setrow bha-setrow--music');
      const bar = el('div', 'bha-music__bar');
      nowLine.classList.add('bha-music__now');
      bar.append(nowLine, ctl);
      box.append(el('b', 'bha-setrow__label', '음악 목록'), bar, listBox);
      music.append(box);
      musicNodes.push(music);
    }
    if (listRows.length > 0 && typeof setInterval === 'function') {
      // 곡이 저절로 넘어가면 이름·표시를 따라간다 (화면이 끝나면 멈춘다)
      const signal = screenSignal(root);
      const poll = setInterval(() => { if (nowLine.isConnected) paintMusic(); }, 1000);
      signal.addEventListener('abort', () => clearInterval(poll));
    }
    return [soundPanel, ...musicNodes];
  });

  const battleBody = once((): HTMLElement[] => {
    // ── 전투 탭 (전투 연출 — 소리와 분리, GDD 103장 2) ──
    const fxPanel = panel('전투 효과',
      boolRow('damageNumbers', '피해 숫자'),
      boolRow('vibration', '진동', (on) => { if (on) emitFeedback('chain2', { vibration: true, sound: false }); }),
      boolRow('shake', '화면 흔들림'),
    );
    const ctlPanel = panel('조작',
      // [블록 생성 위치 반전] (GDD 7절 v6.206, C.541): 기본 끔 = 칸 1 이 맨 오른쪽(오른쪽부터 채워짐)
      boolRow('trayFlip', '블록 생성 위치 반전'));
    return [fxPanel, ctlPanel];
  });

  const etcBody = once((): HTMLElement[] => {
    // ── 기타 탭 ──
    // 버전 줄은 한 번만 (C.324): 이 글 줄 자체가 7번 누르면 테스트 모드 — 같은 글을 단추로 또 그리지 않는다
    const verLine = el('p', 'bha-faint', versionLabel());
    const info = panel('정보', verLine, el('p', 'bha-faint bha-settings__credit', BG_CREDIT), ...testInfoNodes(verLine));
    info.classList.add('bha-setgroup--wide'); // 버전·출처 글이 길어 두 열을 다 쓴다
    // 앱 설치 (GDD 68장): 큰 안내창을 다시 연다. 이미 앱으로 열렸거나 설치했으면 알려 준다
    const installNodes: Node[] = [];
    const standalone = isStandalone();
    if (standalone || loadInstallPrefs(storage).installed) installNodes.push(el('p', 'bha-faint', standalone ? '지금 홈 화면 앱으로 실행 중입니다. 인터넷 없이도 열립니다.' : '이미 설치했습니다. 홈 화면의 아이콘으로 열면 인터넷 없이도 플레이할 수 있습니다.'));
    if (!standalone) {
      const canInstall = installMode(detectPlatform(navigator.userAgent), installPrompt() !== null) !== 'none';
      const b = button({ label: '앱 설치', icon: 'i-play', size: 'small', onClick: () => openInstall({ auto: false }) });
      b.disabled = !canInstall;
      installNodes.push(b, el('p', 'bha-faint', canInstall ? '홈 화면에 설치하면 인터넷 없이도 플레이할 수 있습니다.' : '이 브라우저에서는 설치 창을 열 수 없습니다. 주소창의 설치 아이콘이나 브라우저 메뉴를 확인합니다.'));
    }
    const installPanel = panel('앱 설치', ...installNodes);
    const reset = button({
      label: '기본값 복원', icon: 'i-loop', size: 'small',
      onClick: () => {
        try {
          storage?.removeItem?.(LEGACY_POINTER_SETTINGS_KEY);
        } catch {
          /* 저장소를 못 쓰면 지울 것도 없다 */
        }
        common = defaultsOf(common);
        previewBgm(common.bgmVolume);
        note = '기본값으로 바꿨습니다';
        paintAll();
      },
    });
    paints.push(() => { reset.disabled = scope !== 'common'; }); // 늘 켜짐 (공통만 고친다)
    // 기타 = 줄마다 버튼 하나 (183장 S16)
    const etcPanel = panel('기본값 복원', reset);
    if (o.onHelp) etcPanel.append(...panel('도움말', button({ label: '도움말', icon: 'i-help', size: 'small', onClick: o.onHelp })).childNodes);
    if (o.onBackup) etcPanel.append(...panel('세이브 백업', button({ label: '세이브 백업', icon: 'i-check', size: 'small', onClick: o.onBackup })).childNodes);
    // 이름·성별 (GDD 199장 7, C.326): 버튼 하나 + 지금 값 한 줄. 바꾼 설정이 저장 안 됐으면 먼저 저장 확인 창
    if (identityHost && o.onIdentity) {
      const onIdentity = o.onIdentity;
      const now = identityHost.read();
      const idBtn = button({ label: '이름·성별 바꾸기', icon: 'i-swap', size: 'small', onClick: () => requestClose(onIdentity) });
      idBtn.dataset.set = 'identity';
      etcPanel.append(...panel('이름·성별', idBtn, hintLine(`${now.name ?? '이름 없음'} · ${GENDER_LABEL[now.gender]}`)).childNodes);
    }
    // 로그인·클라우드 세이브 (GDD 196장, C.323): 한 줄 — 버튼 하나(로그인 전 [Google 로그인] · 뒤 [로그아웃], 같은 자리) + 상태 설명. 상태가 바뀌면 글만 바뀐다
    const cloudNodes = o.cloud ? cloudPanelNodes(o.cloud) : null;
    if (cloudNodes) {
      etcPanel.append(...panel('로그인', cloudNodes.button, cloudNodes.emailButton, cloudNodes.retryButton, cloudNodes.hint).childNodes);
      cloudNodes.button.closest('.bha-setrow')?.classList.add('bha-setrow--cloud'); // 설명 줄 수가 바뀌어도 버튼은 줄 위쪽 같은 자리
      paints.push(cloudNodes.paint);
    }
    const slotPanels: HTMLElement[] = [];
    if (host) {
      // 옛 세이브에 이 캐릭터만 쓰던 값이 남아 있을 때만 보인다 (GDD 159장 13: 공통/이 슬롯 나누기는 뺐다)
      const clearBtn = button({ label: '지우기', icon: 'i-close', variant: 'danger', size: 'small', onClick: () => askClearSlot() });
      clearBtn.dataset.set = 'slot-clear';
      const slotPanel = panel('이 캐릭터만 쓰던 설정', clearBtn);
      paints.push(() => {
        const has = parseSlotSettings(slotSaved) !== null || parseSlotSettings(slot) !== null;
        clearBtn.disabled = !has;
        slotPanel.hidden = !has;
      });
      slotPanels.push(slotPanel);
    }
    if (cloudNodes && o.cloud) screenSignal(root).addEventListener('abort', o.cloud.onChange(cloudNodes.paint)); // 로그인·올리기 상태가 바뀌면 글이 따라간다
    return [info, installPanel, etcPanel, ...slotPanels];
  });

  const TAB_BODY: Record<SettingsTab, () => HTMLElement[]> = {
    screen: () => [...fsPanels, tamaPanel, sizePanel, keyPanel],
    sound: soundBody,
    battle: battleBody,
    etc: etcBody,
  };

  // ── 머리: [공통]/[이 슬롯] 토글 · [저장] · (레이어면) X ──
  const saveBtn = button({ label: '저장', icon: 'i-check', onClick: () => { doSave(); } });
  saveBtn.classList.add('bha-settings__save');
  saveBtn.dataset.set = 'save';
  const aside: HTMLElement[] = [];
  let scopeBtns: { id: 'common' | 'slot'; b: HTMLButtonElement }[] = [];
  if (host && scope === 'slot') {
    const seg = el('div', 'bha-seg bha-seg--sm bha-settings__scopes');
    seg.setAttribute('role', 'tablist');
    seg.setAttribute('aria-label', '설정 범위');
    scopeBtns = (['common', 'slot'] as const).map((id) => {
      const b = el('button', 'bha-seg__item');
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.dataset.scope = id;
      b.onclick = () => {
        note = '';
        paintAll();
      };
      seg.append(b);
      return { id, b };
    });
    aside.push(seg);
  }
  aside.push(saveBtn);
  if (o.onClose) aside.push(closeX(o.onClose));
  const tabsBox = el('div', 'bha-tabs bha-settings__tabs');
  tabsBox.setAttribute('role', 'tablist');
  tabsBox.setAttribute('aria-label', '설정 분류');
  // 머리 아래 상태 줄(저장 여부 글) 삭제 (C.720 — 검수 1208 #6: 두 줄로 꺾여 탭 줄이 밀림). 저장 안 한 값 = [저장] 빨간 점, 저장·초기화 = 알림 한 줄
  const head = lcdHead({ title: '설정', aside });
  // 탭은 머리 줄 제목 바로 오른쪽, [저장]은 머리 오른쪽 고정 (183장 S16)
  head.insertBefore(tabsBox, head.querySelector('.bha-lcdpage__aside'));

  const grid = el('div', 'bha-settings__grid');
  // 본문이 판보다 길면 바닥에 '▼ 더 있음' (C.324, 공용 띠 .bha-more--sticky · GDD 168장 3): 폰은 스크롤 막대가 안 보여 맨 아래 줄(로그인 등)이 잘린 채 끝난 것처럼 보였다.
  // 띠는 grid 를 감싼 스크롤 칸(.bha-lcdpage__col) 바닥에 붙고, 끝까지 내리면 숨는다
  // GDD 241-A 6: 띠는 스크롤 칸 밖(본문 바닥 위에 겹침)에 둔다 — 스크롤 칸 안(sticky)에 있으면 끝에서 띠가 숨을 때 스크롤 높이가 줄어 위치가 튀고,
  // 폰에서 한 번 끌어 끝에 닿은 손짓이 끊겨 두 번 끌어야 했다. 본문 칸(.bha-settings__grid)도 스크롤 칸이 아니게(바깥 열 하나만 스크롤)
  const more = el('div', 'bha-more bha-settings__more', '▼ 더 있음');
  more.setAttribute('aria-hidden', 'true');
  more.hidden = true;
  const syncMore = (): void => {
    const sc = grid.parentElement;
    if (sc) more.hidden = sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 2;
    if (sc) coverHalfLines(sc, more); // C.814: 띠 위 끝에 걸친 줄까지 덮기 (공용 moreHint 와 같게)
  };
  const pickTab = (id: SettingsTab) => {
    tab = id;
    renderTab();
  };
  const renderTab = () => {
    // 탭 4개 = v2 .bha-tabs (183장 S16): 머리 줄 제목 오른쪽. 고른 탭은 is-on
    tabsBox.replaceChildren(...SETTINGS_TABS.map((t) => {
      const b = el('button', t.id === tab ? 'bha-tab is-on' : 'bha-tab', t.label);
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(t.id === tab));
      b.dataset.tab = t.id;
      b.onclick = () => pickTab(t.id);
      return b;
    }));
    const had = paints.length;
    grid.replaceChildren(...TAB_BODY[tab]());
    for (const p of paints.slice(had)) p(); // 방금 만든 판의 값 칠하기
    grid.dataset.tab = tab;
    grid.scrollTop = 0;
    if (grid.parentElement) grid.parentElement.scrollTop = 0; // 실제로 스크롤되는 칸은 바깥 열
    more.hidden = true; // 탭을 바꾸면 다시 잰다
    requestAnimationFrame(syncMore);
  };

  function paintMeta(): void {
    const dirty = isDirty();
    saveBtn.disabled = !dirty;
    saveBtn.classList.toggle('bha-btn--primary', dirty);
    saveBtn.classList.toggle('is-dirty', dirty);
    for (const { id, b } of scopeBtns) {
      const on = id === scope;
      b.setAttribute('aria-selected', String(on));
      // 체크 아이콘은 늘 두고 안 고른 쪽은 숨김 — 고를 때마다 두 버튼 폭·위치가 바뀌던 문제 (C.182 UI 검수)
      b.replaceChildren(icon('i-check'), id === 'common' ? '공통' : '이 슬롯');
    }
    if (note) showToast({ eyebrow: '설정', title: note }, 0, 1800);
    note = '';
  }
  function paintAll(): void {
    for (const p of paints) p();
    paintSize();
    paintMeta();
  }

  function doSave(): void {
    if (!isDirty()) return;
    const tiltChanged = commonSaved.tilt !== common.tilt;
    if (commonDirty()) writeCommon(storage, commonSaved, common);
    if (host && slotDirty()) {
      const s = parseSlotSettings(slot);
      host.write(s);
      setActiveSlotSettings(s);
    }
    commonSaved = structuredClone(common);
    slotSaved = { ...slot };
    applySettingsNow(storage);
    if (tiltChanged) {
      // 기울기는 켤 때 움직임 허용을 묻는다(아이폰). 못 받으면 꺼진 채로
      void setTiltPref(common.tilt).then((ok) => {
        if (common.tilt && !ok) {
          common.tilt = commonSaved.tilt = false;
          paintAll();
        }
      });
    }
    note = '저장했습니다';
    paintAll();
  }
  function discard(): void {
    common = structuredClone(commonSaved);
    slot = { ...slotSaved };
    applySettingsNow(storage);
    paintAll();
  }
  let asking = false;
  function requestClose(then: () => void): void {
    if (asking) return;
    if (!isDirty()) return then();
    asking = true;
    confirmDialog({
      title: '바꾼 설정 저장',
      body: '저장하지 않으면 설정을 연 때 값으로 돌아갑니다.',
      yes: '저장', no: '취소',
      alt: { label: '저장 안 함', onClick: () => { asking = false; discard(); then(); } },
      onYes: () => { asking = false; doSave(); then(); },
      onNo: () => { asking = false; },
    });
  }
  function askClearSlot(): void {
    if (!host) return;
    confirmDialog({
      title: `${host.label} 설정 지우기`,
      body: '이 캐릭터만 쓰던 값을 지우고 다른 캐릭터와 같은 설정을 씁니다.',
      yes: '지우기', no: '아니요', danger: true,
      onYes: () => {
        host.write(null);
        setActiveSlotSettings(null);
        slot = {};
        slotSaved = {};
        applySettingsNow(storage);
        note = '이 캐릭터 설정을 지웠습니다';
        paintAll();
      },
    });
  }

  const page = lcdPage(root, { cls: 'bha-settings-page', cols: 'minmax(0, 1fr)' }, head, [grid], []);
  page.app.dataset.screen = 'settings';
  const scroller = grid.parentElement;
  if (scroller) {
    (scroller.parentElement ?? scroller).append(more);
    scroller.addEventListener('scroll', syncMore, { passive: true });
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(syncMore).observe(grid);
  }
  renderTab();
  paintAll();

  // 화면 크기(키보드 단축키)·다마고치 모드·전체 화면이 밖에서 바뀌어도 문구가 따라간다. C.139 (GDD 88장 6): 이 화면이 끝나면(다음 화면이 그려지면) 한 번에 풀린다.
  // 전체 화면 미지원이면 패널도 구독도 없다
  const signal = screenSignal(root);
  const listen = (type: string, paint: () => void) => window.addEventListener(type, paint, { signal });
  /** 밖(단축키 B·+/−)에서 바뀐 값은 아직 고치지 않은 줄이면 따라간다 */
  const syncOutside = () => {
    const now = readCommonValues(storage);
    for (const k of ['tamago', 'tilt', 'viewScale'] as const) {
      if (common[k] === commonSaved[k]) (common as unknown as Record<string, unknown>)[k] = now[k];
      (commonSaved as unknown as Record<string, unknown>)[k] = now[k];
    }
    paintAll();
  };
  listen(VIEW_SCALE_EVENT, syncOutside);
  listen(TAMAGO_EVENT, syncOutside);
  if (fsPanels.length > 0) listen(FULLSCREEN_EVENT, paintFs);
  // 탭 좌우 오가기: ◀▶ (막대에 있을 때는 막대가 먼저 받는다). 확인 창이 떠 있으면 무시
  window.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || asking || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    if (!page.app.isConnected || getOverlayHost().querySelector('.bha-confirm')) return;
    const at = SETTINGS_TABS.findIndex((t) => t.id === tab);
    const next = SETTINGS_TABS[(at + (e.key === 'ArrowRight' ? 1 : -1) + SETTINGS_TABS.length) % SETTINGS_TABS.length]!;
    e.preventDefault();
    pickTab(next.id);
  }, { signal });
  // 화면으로 열렸을 때 뒤로(◀ 버튼·Esc·폰 뒤로가기): 바꾼 게 있으면 저장 확인 창이 먼저 (설정 화면 안에서 가로챈다 — 앱 뒤로 처리는 그대로)
  if (!o.onClose) {
    const unhook = registerCancelHook((top) => {
      if (!page.app.isConnected) return 'gone';
      if (top || asking || !isDirty()) return false;
      requestClose(() => o.onBack?.());
      return true;
    }, { button: true });
    signal.addEventListener('abort', unhook);
  }

  return {
    requestClose,
    get dirty() { return isDirty(); },
  };
}
