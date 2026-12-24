// 데이터 JSON 을 패치에 태우는 빌드 플러그인 (C.976, GDD 17-5): src/data/**.json 을 import 하면 patchTree 를 거친 객체가 나온다.
// 새 데이터 파일도 저절로 들어간다. 그림·움직임 자료(data/art)는 뺀다 — 그림 도구 몫이고 크다.
import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';
import { balanceLabels } from './balanceLabels';

const DATA = /\/src\/data\/(?!art\/)([^?]+)\.json$/;
const LABELS = 'virtual:bha-balance-labels';

export function patchDataPlugin(): Plugin {
  return {
    name: 'bha-patch-data',
    enforce: 'post', // vite 의 json 처리 뒤 — 결과를 통째로 바꾼다
    resolveId: (id) => (id === LABELS ? `\0${LABELS}` : undefined),
    // 편집기에 쓰는 칸 이름: 밸런스 파일 주석에서 짧은 한국어 이름만 뽑는다 (주석 원문은 넣지 않는다)
    load: (id) => (id === `\0${LABELS}` ? `export default JSON.parse(${JSON.stringify(JSON.stringify(balanceLabels()))})` : undefined),
    transform(_code, id) {
      const m = DATA.exec(id.replace(/\\/g, '/'));
      if (!m) return undefined;
      const json = JSON.stringify(JSON.parse(readFileSync(id, 'utf8')));
      return { code: `import { patchTree } from '/src/config/patch/runtime.ts';\nconst raw = ${JSON.stringify(json)};\nexport default patchTree(${JSON.stringify(`data/${m[1]}`)}, JSON.parse(raw), raw);\n`, map: null };
    },
  };
}
