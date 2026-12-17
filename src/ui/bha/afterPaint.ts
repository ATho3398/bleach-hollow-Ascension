/**
 * 첫 화면을 그린 바로 뒤에 부른다 (C.882 — 창 열 때 끊김): 다음 프레임 콜백(rAF)은 그 프레임을 그리기 전에 돌아 같은 프레임에 섞이므로,
 * rAF 안에서 메시지를 하나 보내 그 프레임의 그리기가 끝난 뒤 작업으로 돌린다. 화면 아래(스크롤해야 보이는 곳)를 나중에 붙일 때 쓴다.
 * requestAnimationFrame 이 없으면(테스트) 바로 부른다.
 */
export function afterFirstPaint(fn: () => void): void {
  if (typeof requestAnimationFrame !== 'function') return fn();
  requestAnimationFrame(() => {
    if (typeof MessageChannel !== 'function') return void setTimeout(fn, 0);
    const ch = new MessageChannel();
    ch.port1.onmessage = () => {
      ch.port1.close();
      fn();
    };
    ch.port2.postMessage(0);
  });
}
