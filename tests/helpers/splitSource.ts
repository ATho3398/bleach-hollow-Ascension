// 역할별로 나눈 큰 파일(C.934)을 글자로 검사할 때: 입구 파일 + 나눈 폴더 안 파일 전부를 이어 붙여 돌려준다.
// 나누지 않은 파일은 그 파일 글 그대로. 새로 파일을 나누면 SPLIT_DIRS 에 한 줄 더한다.
import { existsSync, readdirSync, readFileSync } from 'node:fs';

export const SPLIT_DIRS: Record<string, string> = {
  'src/game.ts': 'src/game',
  'src/engine/combat/combat.ts': 'src/engine/combat/core',
  'src/config/balance.ts': 'src/config/balance',
  'scripts/balance.ts': 'scripts/balance',
};

export function readSplit(path: string): string {
  const dir = SPLIT_DIRS[path];
  const parts = dir && existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.ts')).sort().map((f) => `${dir}/${f}`) : [];
  return [path, ...parts].map((p) => readFileSync(p, 'utf8')).join('\n');
}
