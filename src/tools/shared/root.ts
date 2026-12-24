/** 게임이 놓인 자리 (툴 = <게임>/tools/). 그림·version.json 주소를 여기서 잡는다 */
export const ROOT: string = typeof location === 'undefined' ? '/' : new URL('../', location.href).href;
