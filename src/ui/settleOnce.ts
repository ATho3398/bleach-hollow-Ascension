/** 전투 정산을 전투마다 한 번만 (C.510 → 원정 밖 전투까지): 판정 순간(onDecided)과 결과 창을 닫을 때(onEnd) 둘 다 불러도 fn 은 한 번만 돌고, 두 번째부터는 첫 결과를 그대로 준다.
 *  → 판정 순간 저장되므로 [결과 보기] 전에 다시 켜도 진 것이 없던 일이 되거나 보상이 사라지지 않고, 연타해도 보상이 두 번 들어오지 않는다 */
export function settleOnce<S extends object, R>(fn: (s: S) => R): (s: S) => R {
  const done = new WeakMap<S, { r: R }>();
  return (s) => {
    let d = done.get(s);
    if (!d) done.set(s, d = { r: fn(s) });
    return d.r;
  };
}
