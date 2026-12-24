// 테스트 모드 화면 쪽 (GDD 38장, C.88): 켜기·끄기, 화면 위 "테스트" 띠, 설정 [정보]의 버전 줄(7번 누르면 켜짐), 다마고치 키링 1초 안 3번(GDD 109장 7, C.181), 속도 배율.
// 엔진 쪽(세이브 분리·전체 해금·값 넣기)은 src/engine/testMode.ts, 테스트 패널 화면은 testModePanel.ts.
import { countKeyringTap, countTap, loadTestConfig, resolveTestMode, saveTestConfig, setTestFlag, TEST_SPEEDS, TEST_TAPS, type TestConfig, type TestSpeed } from '../engine/testMode';
import { patchCount } from '../config/patch/runtime';
import { endPatchTry, patchTryOn, tryExtra } from '../config/patch/tryout';
import { versionLabel } from '../version';
import { DEFAULT_WEAPON_LOOK, resolveWeaponLook, type WeaponLook } from '../engine/weaponLook';
import { button, el } from './bha/dom';
import { showToast } from './bha/nest';

let active = false;
let cfg: TestConfig = { speed: 1 };

const local = (): Storage | null => {
  try {
    return localStorage;
  } catch {
    return null;
  }
};

/** 앱 시작 때 한 번: 주소(?test=1/0)·기기 표시로 켜졌는지 정하고, 켜졌으면 띠를 단다 */
export function initTestMode(): boolean {
  // 패치 툴 [내 게임에서 해보기] 탭 (C.976, GDD 17-5): 늘 테스트 세이브 칸 — 기기의 테스트 모드 표시는 남기지 않아 평소 게임은 그대로다
  active = patchTryOn() || resolveTestMode(location.search, local());
  if (active) {
    cfg = loadTestConfig(local());
    mountBand();
  }
  return active;
}

export const isTestMode = (): boolean => active;

/** 전투·원정 속도 배율 (테스트 모드가 아니면 늘 1) */
export const testSpeedMul = (): number => (active ? cfg.speed : 1);
export const testSpeed = (): TestSpeed => cfg.speed;
export function setTestSpeed(v: number): void {
  cfg = { ...cfg, speed: (TEST_SPEEDS as readonly number[]).includes(v) ? (v as TestSpeed) : 1 };
  saveTestConfig(local(), cfg);
}

/** 무기 형태 변경 (C.924): 테스트 모드면 고른 칼 조합(없는 부품은 기본으로), 아니면 null — 일반 게임은 늘 진화체 칼 그대로 */
export const testWeaponLook = (): WeaponLook | null => (active ? resolveWeaponLook(cfg.weaponLook) : null);
export function setTestWeaponLook(look: WeaponLook): void {
  cfg = { ...cfg, weaponLook: { ...DEFAULT_WEAPON_LOOK, ...look } };
  saveTestConfig(local(), cfg);
}

/** 화면 위 가장자리 작은 띠 (늘 보임, 누를 수 없음 — 해보기 탭만 [끄기]) */
function mountBand(): void {
  if (document.querySelector('.bha-testband')) return;
  const band = el('div', 'bha-testband', '테스트');
  band.setAttribute('role', 'status');
  band.setAttribute('aria-label', '테스트 모드 — 따로 된 테스트 세이브를 쓰는 중');
  if (patchTryOn()) {
    band.classList.add('is-try');
    band.textContent = `툴에서 고친 값 ${patchCount + tryExtra.n}개 적용 중`;
    band.setAttribute('aria-label', '패치 툴에서 고친 값으로 해보는 중 — 따로 된 테스트 세이브를 쓴다');
    const off = el('button', 'bha-testband__off', '끄기');
    off.type = 'button';
    off.onclick = endPatchTry;
    band.append(off);
  }
  document.body.append(band);
}

/** 주소에서 test 값을 빼고 다시 연다 (켜고 끄는 것은 처음부터 다시 — 저장소 바꿔 끼우기를 깔끔하게) */
function reloadWithout(): void {
  const url = new URL(location.href);
  url.searchParams.delete('test');
  history.replaceState(null, '', url.toString());
  location.reload();
}

export function enableTestMode(): void {
  setTestFlag(local(), true);
  reloadWithout();
}

export function disableTestMode(): void {
  if (patchTryOn()) return endPatchTry(); // 해보기 탭의 [테스트 모드 끄기] = 해보기 끄기
  setTestFlag(local(), false);
  reloadWithout();
}

/** 다마고치 모드 키링을 눌렀다 (GDD 109장 7, 이스터에그): 1초 안에 3번이면 테스트 모드를 켜고 다시 연다(테스트 세이브 칸). 이미 켜져 있으면 알림만 */
let keyTaps: number[] = [];
export function keyringTestTap(nowMs: number = Date.now()): void {
  const r = countKeyringTap(keyTaps, nowMs);
  keyTaps = r.taps;
  if (!r.fire) return;
  if (active) return void showToast({ eyebrow: '테스트 모드', title: '이미 켜져 있습니다', meta: '독 [더보기] → [테스트]' }, 0, 1400);
  enableTestMode();
}

/** 설정 > [정보] 줄: 버전 줄(7번 연속 누르면 테스트 모드)을 받아 누름을 붙이고, 테스트 모드면 [테스트 모드 끄기]를 돌려준다.
 *  버전 줄은 설명 글 한 줄 그대로 — 예전엔 같은 버전 글을 단추로 한 번 더 그려 오른쪽 조작 칸에서 글 위로 겹쳤다 (C.324) */
export function testInfoNodes(ver: HTMLElement = el('p', 'bha-faint', versionLabel())): Node[] {
  let taps = { count: 0, at: 0 };
  ver.classList.add('bha-testver');
  ver.onclick = () => {
    if (active) return;
    taps = countTap(taps, Date.now());
    const left = TEST_TAPS - taps.count;
    if (left <= 0) return enableTestMode();
    if (left <= 3) showToast({ eyebrow: '테스트 모드', title: `${left}번 더 누르면 켜집니다`, meta: '따로 된 테스트 세이브를 씁니다. 진짜 세이브는 그대로 남습니다.' }, 0, 1200);
  };
  const nodes: Node[] = [];
  if (active) nodes.push(button({ label: '테스트 모드 끄기', icon: 'i-quit', variant: 'danger', size: 'small', onClick: disableTestMode }));
  return nodes;
}
