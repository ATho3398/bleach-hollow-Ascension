// C.959: 상태 화면 왼쪽 칸 넘침 · 챕터 지도 흐린 이름 (실제 넘침 재기 = scripts/qa1222-proof.cjs status·chmap)
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const read = (p: string) => readFileSync(new URL(`../src/ui/${p}`, import.meta.url), 'utf8');

it('장비 합계 줄은 버튼 아래로 꺾이지 않는다', () => {
  const css = read('bha/shop.css');
  expect(css.match(/^\.bha-gearshortcut \{.*$/m)![0]).not.toContain('flex-wrap');
  expect(css).toMatch(/\.bha-gearshortcut > \.bha-small \{ flex: 1 1 0; min-width: 0;/);
});

it('챕터 지도에 스테이지 칸과 겹치는 배경 글자가 없다', () => {
  expect(read('chapterMapView.ts')).not.toContain('chmap__ghost');
  expect(read('bha/chapterMap.css')).not.toContain('chmap__ghost');
});
