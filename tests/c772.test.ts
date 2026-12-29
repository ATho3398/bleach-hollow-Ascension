// C.772 (GDD 9-3·9-4 v6.502): 가방 장비 탭 — 펫 [데리고 가기] 블록 버튼 · 칸 누르면 그 분류 탭(소모품 칸 = 고르기 창) · 장신구 [착용] 하나 → 칸 고르기 상태 · 날아다니는 펫 카드 = 제자리 그림
import { describe, expect, it } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { findArtFile } from '../src/data/art/files';
import { getPet } from '../src/data/pets';

const read = (p: string) => readFileSync(p, 'utf8');

describe('C.772 버튼 모양', () => {
  it('상세 창 아래 줄 보조 행동(ghost)도 블록 버튼 — 글자만 뜨는 버튼 없음', () => {
    const v = read('src/ui/bha/itemUi.ts');
    expect(v).toContain("variant: a.variant === 'ghost' ? undefined : a.variant ?? 'primary'");
  });
  it('펫 [데리고 가기] = 주 버튼, 전설 [변환][세공] · 가방 창 [닫기] 블록', () => {
    expect(read('src/ui/petView.ts')).toContain("variant: on ? undefined : 'primary'");
    expect(read('src/ui/legendGearView.ts')).toContain("variant: act === 'optUp' ? 'primary' : undefined");
    for (const f of ['src/ui/evItemDialog.ts', 'src/ui/bha/healBag.ts', 'src/ui/pickDialog.ts']) expect(read(f)).not.toContain("label: '닫기', variant: 'ghost'");
  });
});

describe('C.772 장비 칸', () => {
  const v = read('src/ui/equipView.ts');
  it('칸 = 그 분류 탭 + 선택 표시, 소모품 칸 = 고르기 창(빼기 포함), 상세 창 없음', () => {
    expect(v).toContain("on: ui.slot === s && ui.tab === GEAR_SLOT_KIND[s],");
    expect(v).not.toContain('function openBattleItem');
    expect(v).not.toMatch(/if \(bid\) return open/);
    expect(v).toContain("key: 'out', label: `빼기 · ");
  });
  it('장신구 = [착용] 하나 → 칸 고르기(자동으로 빈 칸 넣지 않음), n에 착용 버튼 없음', () => {
    expect(v).not.toContain('에 착용${cur');
    expect(v).toContain("key: 'equip', label: () => `착용${full ? ' (교체)' : ''}`");
    expect(v).toContain('pickGearSlot(faction, save, slots, (s) => { if (equipGearItem(save, uid, s)) changed(); })');
    expect(v).toContain('pickWearSlot(page, targets');
    expect(read('src/ui/bha/wear.ts')).toContain("page.classList.add('is-slotpick')");
    expect(v).not.toMatch(/hollow|shinigami/);
  });
  it('칸 고르기 CSS = 토큰만', () => {
    const css = read('src/ui/bha/shop.css');
    const blk = css.slice(css.indexOf('/* C.772 (GDD 9-3)'));
    expect(blk).toContain('.bha-slotpick {');
    expect(blk).not.toMatch(/#[0-9a-f]{3,6}\b|rgb\(/i);
  });
});

describe('C.772 펫 카드 제자리 그림', () => {
  it('날아다니는 펫(지옥나비·까마귀·그림자 박쥐) = <그림 키>-card 파일, 원본(방·모험)은 그대로', () => {
    const files = ['pet-hell-butterfly-card.webp', 'pet-bone-crow-card.webp', 'pet-shadow-bat-card.webp'];
    for (const f of files) expect(existsSync(`public/art/${f}`)).toBe(true);
    for (const id of ['pet-butterfly', 'pet-gold']) {
      const art = getPet(id)!.art;
      expect(findArtFile(`${art}-card`, files)).toBe(`art/${art.replace('.', '-')}-card.webp`);
      expect(existsSync(`public/art/${art.replace('.', '-')}.webp`)).toBe(true);
    }
    expect(read('src/ui/bha/pet.ts')).toContain('petCardSrc(petId, faction) ?? petArtSrc(petId, faction)');
  });
});
