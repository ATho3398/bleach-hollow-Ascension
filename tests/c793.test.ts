// C.793 (GDD 5-2·9-4 v6.517): 가방 위 탭 재편(펫 위 탭 · 기타/입장권 = 소모품 하위 탭) · 펫 창 = 상세 + 강화 한 창 · 펫 카드 그림 칸 가운데(모든 장 합집합 상자)
import { describe, expect, it } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { bagGroupOf } from '../src/ui/lcdScreens';
import { petCardBox } from '../src/ui/bha/pet';
import cardFit from '../src/data/pets/cardFit.json';
import { uiSource } from './helpers/uiSource';

const read = (p: string) => readFileSync(p, 'utf8');

describe('C.793 가방 탭', () => {
  const l = uiSource('lcdScreens');
  it('위 탭 순서 = 무기·장비·펫·슬롯·타일·소모품·스킨, 기타 위 탭 없음', () => {
    expect(l).toMatch(/\{ id: 'weapon'[^\n]*\{ id: 'gear'[^\n]*\{ id: 'pet', label: '펫'[^\n]*\{ id: 'slots'[^\n]*\{ id: 'tiles'[^\n]*\{ id: 'items'[^\n]*\{ id: 'skin'/);
    expect(l).not.toContain("id: 'material'");
    expect(l).toContain("type ChestTab = 'weapon' | 'gear' | 'pet' | 'slots' | 'tiles' | 'items' | 'skin';");
  });
  it('소모품 하위 탭 기타·입장권: 수련권 = 입장권, 제련석·노력치 물건 = 기타, 특수던전 입장권 3종', () => {
    expect(bagGroupOf({ id: 'training-ticket', category: 'etc' })).toBe('ticket');
    expect(bagGroupOf({ id: 'refine-stone', category: 'etc' })).toBe('etc');
    expect(l).toContain("['etc', '기타'], ['ticket', '입장권']");
    expect(l).toContain('TICKET_KINDS.map((k) => ({ k, n: ticketsLeft(save.tower.tickets, k, now) }))');
  });
  it('펫 탭 = 이름만 큰 그림 카드, 누르면 펫 창 · 장비 탭 펫 칸은 장비 탭 안 펫 분류 그대로(C.799 복원)', () => {
    expect(l).toContain("if (e.category === 'pet') return openPet(faction, save, e.id, changed);");
    expect(l).toContain("detail: e.category === 'pet' ? undefined : cardDetailOf(e)");
    const eq = read('src/ui/equipView.ts');
    expect(eq).not.toContain('hd.openPets');
    expect(eq).toMatch(/ui\.tab = 'pet'/);
  });
});

describe('C.793 펫 창 = 상세 + 강화', () => {
  const v = read('src/ui/petView.ts');
  it('값 줄 같은 틀 카드(C.820: 펫 공격력·펫 공격 속도 — 단계·값만, 강화 = [펫 강화]) + 공통 특성 3칸 + [데리고 가기/두고 가기] 하나', () => {
    expect(v).toContain("const card = h('div', 'bha-petup');");
    expect(v).toContain("key: 'pet-enhance', label: () => '펫 강화'");
    expect(v).toContain("const slots = h('div', 'bha-pettraits');");
    expect(v.match(/key: on \? 'leave' : 'take'/g)).toHaveLength(1);
    expect(v).not.toContain("'강화하기'");
    const css = read('src/ui/bha/screens-lcd.css');
    const blk = css.slice(css.indexOf('/* C.793 (GDD 9-4 v6.517)'), css.indexOf('/* 잠김 화면 공용'));
    expect(blk).toContain('.bha-petup {');
    expect(blk).not.toMatch(/#[0-9a-f]{3,6}\b|rgb\(/i);
  });
});

describe('C.793 펫 카드 가운데', () => {
  it('모든 펫 그림에 합집합 상자, 제자리 그림 = 판 전체(몸 무게중심 가운데)', () => {
    const boxes = cardFit.boxes as Record<string, { x: number; y: number; w: number; h: number }>;
    for (const f of ['pet-hell-butterfly-card.webp', 'pet-bone-crow-card.webp', 'pet-lost-soul.webp', 'pet-kon.webp']) {
      expect(boxes[f]).toBeTruthy();
      expect(existsSync(`public/art/${f}`)).toBe(true);
    }
    expect(boxes['pet-hell-butterfly-card.webp']!.x).toBe(0);
    expect(petCardBox('/x/art/pet-hell-butterfly-card.webp')).toEqual(boxes['pet-hell-butterfly-card.webp']);
    expect(read('src/ui/bha/itemUi.ts')).toContain('box.dataset.box');
  });
});
