// 아이폰 = 가로로 들고 하기 (GDD 14절 v6.348, C.628): 아이폰은 웹에 화면 방향 고정을 허락하지 않고 세로에선 상태 바도 못 숨긴다.
// 그래서 아이폰을 세로로 쥐면 게임을 90° 돌려 그리지 않고 '가로로 돌려 주세요' 화면을 띄우고, 그동안 게임은 자리 비움(appAway 'turn')으로 멈춘다.
// 가로로 돌리면 바로 게임. 갤럭시·안드로이드(가로 고정 시도 + 실패 시 CSS 회전)·아이패드·PC 는 그대로. 종족 분기 없음.
// 레퍼런스: 가로 전용 웹게임(포키·크레이지게임즈 류)의 'rotate your device' 화면 · Phaser Scale Manager 방향 이벤트(멈춤 + 안내).
import { el, icon } from './dom';
import { setAppAway } from './appAway';

/** 아이폰(아이팟)인가 — 아이패드(데스크톱 UA = MacIntel)는 빼고 지금처럼 돌려 그린다 */
export function isIphoneLike(nav: { userAgent?: string }): boolean {
  return /iPhone|iPod/.test(nav.userAgent ?? '');
}

/** '가로로 돌려 주세요' 화면을 띄울 때: 아이폰이고 지금 화면이 세로 */
export function needsTurn(iphone: boolean, w: number, h: number): boolean {
  return iphone && h > w;
}

/** 안내 문구 (담백한 말, GDD 14-6) */
export const TURN_LINES = ['가로로 돌려서 하세요', '세로 방향 고정이 켜져 있으면 제어 센터에서 끄세요'] as const;

/** 안내 화면을 만든다. set(on) 으로 켜고 끈다(켜면 문서에 bha-turning, 게임은 자리 비움) */
export function createTurnGate(): { el: HTMLElement; set: (on: boolean) => void; isOn: () => boolean } {
  const gate = el('div', 'bha-turn');
  gate.setAttribute('role', 'alertdialog');
  gate.setAttribute('aria-label', TURN_LINES[0]);
  gate.hidden = true;
  const art = el('div', 'bha-turn__art');
  art.setAttribute('aria-hidden', 'true');
  const phone = el('span', 'bha-turn__phone');
  phone.append(el('span', 'bha-turn__screen'));
  art.append(phone, icon('i-loop', 'lg', 'bha-turn__arrow'));
  gate.append(art, el('p', 'bha-turn__title', TURN_LINES[0]), el('p', 'bha-turn__hint', TURN_LINES[1]));
  let on = false;
  return {
    el: gate,
    set(next: boolean) {
      if (next === on) return;
      on = next;
      gate.hidden = !on;
      document.documentElement.classList.toggle('bha-turning', on);
      setAppAway(on, 'turn');
    },
    isOn: () => on,
  };
}
