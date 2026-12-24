// 반영 전 점검 화면 (C.976): <html data-bha-patch="draft"> 라 편집본이 얹힌 게임 코드가 켜진다. 켜지다 멈추면 그 까닭을, 켜지면 짧은 점검 결과를 툴에 알린다.
const say = (bad: string[]): void => parent.postMessage({ type: 'bha-patch-check', bad }, location.origin);
import('../config/patch/smoke')
  .then((m) => say(m.patchSmoke()))
  .catch((e: unknown) => say([`고친 값으로는 게임이 켜지지 않습니다 (${e instanceof Error ? e.message : String(e)})`]));
export {};
