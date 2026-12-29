// 블록 한 칸 그림 (GDD 7-6 v6.385, C.658 — 사용자 2026-11-19 · 2026-12-05): 바탕(둥근 사각형) → 안 그림 → 테두리 3줄(바깥 두 줄 + 음영 한 줄) 순서로 겹친다.
// 모양은 public/art/block/mask·ring·shade.png(62×62, 반지름 20 — scripts/block-icons/bake.cjs 가 굽는다), 색은 블록 종류의 토큰(--bha-attr-* 등)으로 CSS 가 칠한다.
// 안 그림은 사용자가 확정한 그림만(src/data/blockArt.json). 키가 없으면 글자(계열 약어·폭주·자기 이름)를 띄운다(C.665 — 옛 C.658 빈 칸). 종족 분기 없음 — 키는 종족 설정 families[].blockArt · 해방 데이터 blockArt 에서 온다.
// 전투 블록 바·체인 판·장착 칸·가방 블록 카드·흡수 후보 카드가 모두 이 함수 하나로 그린다.
import BLOCK_ART from '../../data/blockArt.json';
import { getElement } from '../../data/elements';

/** 블록 종류 (`bha-block--*`): 공격 = 속성 id, 나머지 = 역할 고정 색 (kit = 초월자 전용 블록) */
export type BlockTileKind = 'normal' | 'fire' | 'thunder' | 'water' | 'earth' | 'poison' | 'blood' | 'kyo' | 'guard' | 'heal' | 'void' | 'kit' | 'release';

/** 역할 블록 색 토큰 (속성 블록은 속성 토큰 --bha-attr-<id>, 전투 루트 밖에서는 속성 데이터 토큰으로 받친다) */
const ROLE_COLOR: Partial<Record<BlockTileKind, string>> = {
  guard: 'var(--bha-guard)', heal: 'var(--bha-heal)', void: 'var(--bha-void)', kit: 'var(--bha-rare)', release: 'var(--bha-accent-hi)', kyo: 'var(--bha-seal)',
};

/** 블록 종류 → 칠할 색 (CSS 값, 순수). 새 색은 없다 — 모두 기존 토큰 */
export function blockTileColor(kind: BlockTileKind): string {
  return ROLE_COLOR[kind] ?? `var(--bha-attr-${kind}, var(${getElement(kind).color}))`;
}

const ART_BASE = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';

/** 확정 그림 키인가 (순수) */
export function isBlockArt(key: string | null | undefined): key is string {
  return !!key && Object.prototype.hasOwnProperty.call(BLOCK_ART.place, key);
}

/** 그림 키 → 그림 주소 (순수). 모르는 키 = null (빈 칸) */
export function blockArtUrl(key: string | null | undefined): string | null {
  return isBlockArt(key) ? `${ART_BASE}art/block/${key}.png` : null;
}

/** 그림 없는 블록 글자 → 줄 (순수, C.665): '_' 또는 공백에서 나누고 한 줄 최대 4자 · 최대 2줄 (예 '노도 연격' → ['노도', '연격'], '폭주' → ['폭주']) */
export function blockTileLines(text: string | null | undefined): string[] {
  const words = (text ?? '').replace(/_/g, ' ').trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  for (const w of words) {
    const ch = Array.from(w);
    for (let i = 0; i < ch.length; i += 4) lines.push(ch.slice(i, i + 4).join(''));
  }
  return lines.slice(0, 2);
}

/** 블록 칸 그림: size = 'md'(62px, 1배 — 전투 블록 바) | 'lg'(124px, 2배 — 상세 그림) | 'sm'(31px, ½ — 장착 칸·후보 카드 표시).
 *  text = 확정 그림이 없을 때 안에 띄울 글자 (GDD 7-6 v6.392 사용자 2026-12-06 "블록 그림 없는건 일단 텍스트라도 띄우삼", C.665 — 계열 약어 / 폭주 / 특수 블록 자기 이름).
 *  그림이 있으면 그림만(글자 없음) */
export function blockTileEl(kind: BlockTileKind, art: string | null | undefined, size: 'sm' | 'md' | 'lg' = 'md', text?: string | null): HTMLElement {
  const t = document.createElement('span');
  t.className = `bha-btile bha-btile--${size}`;
  t.dataset.kind = kind;
  t.style.setProperty('--blk', blockTileColor(kind));
  t.setAttribute('aria-hidden', 'true');
  const url = blockArtUrl(art);
  if (url) {
    const img = document.createElement('img');
    img.className = 'bha-btile__art';
    img.src = url;
    img.alt = '';
    img.draggable = false;
    t.dataset.art = art!;
    t.append(img);
  } else {
    const lines = blockTileLines(text);
    if (lines.length) {
      const tx = document.createElement('span');
      tx.className = 'bha-btile__text';
      // 글자 크기: 한 줄 1~2자 = 크게, 그 밖(3~4자·두 줄) = 작게 — 크기는 글꼴 토큰만
      tx.dataset.fit = lines.length === 1 && Array.from(lines[0]!).length <= 2 ? 'big' : 'small';
      tx.textContent = lines.join('\n');
      t.dataset.text = lines.join(' ');
      t.append(tx);
    }
  }
  const ring = document.createElement('span');
  ring.className = 'bha-btile__ring';
  const shade = document.createElement('span');
  shade.className = 'bha-btile__shade';
  t.append(ring, shade);
  return t;
}
