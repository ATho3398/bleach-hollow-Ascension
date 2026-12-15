// 속성 로고 광택 한 박자 (C.883 — 창 열 때 끊김 ⑤, GDD 20-2·17절): 예전엔 로고마다 3초짜리 CSS 애니메이션이 따로 돌아,
// 빛줄기가 지나가지 않는 2.3초 동안에도 프레임마다 로고 스타일을 다시 계산했다(책장 로고 59개 ≈ 3ms/프레임@6배).
// 이제 전역 시계 하나가 3초마다 문서 맨 위(<html>)에 data-bha-shine 을 0.73초 켜고, 그동안만 모든 로고가 같은 빛줄기(22장)를 함께 넘긴다.
// 나머지 시간엔 애니메이션이 아예 없다. 빛줄기 도중에 새로 뜬 로고는 그 자리부터 끝까지만 보일 수 있다(사용자 승인 — 반짝임 중간부터 보여도 됨).

/** 한 바퀴(ms) — 옛 3초 그대로 */
export const SHINE_CYCLE_MS = 3000;
/** 빛줄기 길이(ms) = 90장 중 앞 22장 (옛 키프레임 24.444…% × 3초) */
export const SHINE_SWEEP_MS = (22 / 90) * SHINE_CYCLE_MS;
/** 빛줄기가 끝난 뒤 표지를 걷기까지 여유(ms) — 마지막 장(멈춘 그림 = 첫 장과 같은 그림)이 확실히 찍힌 뒤 */
const OFF_PAD_MS = 60;
/** 켜는 표지 (CSS: html[data-bha-shine] .bha-eldot--logo) */
export const SHINE_ATTR = 'data-bha-shine';
const LOGO_SELECTOR = '.bha-eldot--logo';

let started = false;

/** 다음 박자까지 남은 ms — 모든 화면이 같은 박자 (performance.now() 기준 3초 눈금) */
export function msToNextShine(now: number): number {
  const r = now % SHINE_CYCLE_MS;
  return r === 0 ? 0 : SHINE_CYCLE_MS - r;
}

/** 시계를 켠다 (로고를 처음 만들 때 한 번). 문서가 없으면 아무 일도 안 한다 */
export function startShineClock(doc: Document | null = typeof document === 'undefined' ? null : document): void {
  if (started || !doc || typeof setTimeout === 'undefined') return;
  started = true;
  const root = doc.documentElement;
  const now = (): number => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  const beat = (): void => {
    // 숨은 탭이거나 화면에 로고가 없으면 이번 박자는 건너뛴다 (표지를 바꾸는 것도 스타일 무효화라)
    if (!doc.hidden && doc.querySelector(LOGO_SELECTOR)) {
      root.setAttribute(SHINE_ATTR, '');
      setTimeout(() => root.removeAttribute(SHINE_ATTR), SHINE_SWEEP_MS + OFF_PAD_MS);
    }
    const n = msToNextShine(now());
    setTimeout(beat, n < SHINE_CYCLE_MS / 4 ? n + SHINE_CYCLE_MS : n); // 타이머가 조금 일찍 깨어나도 같은 박자를 두 번 치지 않게
  };
  setTimeout(beat, msToNextShine(now()));
}

/** 테스트용: 다시 켤 수 있게 */
export function resetShineClockForTest(): void {
  started = false;
}
