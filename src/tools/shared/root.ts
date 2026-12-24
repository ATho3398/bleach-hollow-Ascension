/** 게임이 놓인 자리 (툴 = <게임>/tools/patch/). 그림·version.json 주소를 여기서 잡는다 */
export const ROOT: string = typeof location === 'undefined' ? '/' : new URL('../../', location.href).href;
/** 게임 그림 함수가 만든 주소('./art/…')를 툴 자리에서 맞는 주소로 바꾼다 */
export function fixArt<T extends Element>(root: T): T {
  for (const n of root.querySelectorAll('img[src], image[href]')) {
    const at = n.tagName.toLowerCase() === 'img' ? 'src' : 'href';
    const v = n.getAttribute(at)!;
    if (v.startsWith('./')) n.setAttribute(at, ROOT + v.slice(2));
  }
  return root;
}
