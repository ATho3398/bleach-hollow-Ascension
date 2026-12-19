// 무기 형태 변경 창 (C.924, GDD 9-1 · 17절 테스트 모드 — 사용자 2026-12-19 "테스트모드 무기칸에 무기 형태 변경 만들어서, 코등이, 손잡이, 칼날 바꿀 수 있게"):
// 가방 무기 탭(테스트 모드만) [무기 형태 변경] → 공용 강화 팝업 틀: 왼쪽 = 조합한 칼 미리보기, 오른쪽 = 칼날·코등이·손잡이 줄마다 [◀] 이름(누르면 목록) [▶] + [기본으로].
// 고른 조합은 테스트 설정(localStorage, 세이브 밖)에만 — src/ui/testMode.ts setTestWeaponLook. 목록·자리는 src/engine/weaponLook.ts · src/data/weapons/parts.json.
import { cycleLook, DEFAULT_WEAPON_LOOK, isDefaultLook, lookOptions, WEAPON_LOOK_PARTS, type WeaponLook, type WeaponLookPart } from '../engine/weaponLook';
import { button, h } from './bha/dom';
import { openEnhancePopup } from './bha/enhancePopup';
import { pickDialog } from './pickDialog';
import { setTestWeaponLook, testWeaponLook } from './testMode';

const PART_LABEL: Record<WeaponLookPart, string> = { blade: '칼날', guard: '코등이', handle: '손잡이' };

export function openWeaponLookDialog(host: HTMLElement, o: { preview: () => HTMLElement; onChange: () => void }): void {
  let pic: HTMLElement | null = null;
  const cur = (): WeaponLook => testWeaponLook() ?? { ...DEFAULT_WEAPON_LOOK };
  const set = (l: WeaponLook): void => {
    setTestWeaponLook(l);
    pic?.querySelector('.bha-wplook__pv')?.replaceWith(o.preview());
    pop.refresh();
    o.onChange();
  };
  const info = (): HTMLElement => {
    const look = cur();
    const box = h('div', 'bha-wpinfo bha-wplook');
    const head = h('div', 'bha-wpinfo__head');
    head.append(h('h3', 'bha-wpinfo__name', '무기 형태 변경'));
    box.append(head);
    for (const p of WEAPON_LOOK_PARTS) {
      const opts = lookOptions(p);
      const i = Math.max(0, opts.findIndex((x) => x.id === look[p]));
      const now = opts[i]!;
      const row = h('div', 'bha-wplook__row');
      row.dataset.part = p;
      const name = button({
        label: now.name, size: 'small', variant: 'ghost',
        onClick: () => pickDialog({
          title: `${PART_LABEL[p]} 고르기`,
          body: p === 'blade' ? '칼 그림 하나 = 칼날 + 그 그림의 코등이·손잡이.' : `${PART_LABEL[p]} 그림 파일을 넣으면 여기에 뜹니다.`,
          options: opts.map((x) => ({ label: `${x.id === look[p] ? '✓ ' : ''}${x.name}`, key: x.id || 'default', onPick: () => set({ ...look, [p]: x.id }) })),
        }),
      });
      name.classList.add('bha-wplook__name');
      name.dataset.id = now.id;
      const t = h('span', 'bha-wplook__t', PART_LABEL[p]);
      t.append(h('small', 'bha-wplook__n', `${i + 1}/${opts.length}`));
      row.append(
        t,
        button({ label: `${PART_LABEL[p]} 이전`, iconOnly: true, icon: 'i-chevron-left', size: 'small', onClick: () => set(cycleLook(look, p, -1)) }),
        name,
        button({ label: `${PART_LABEL[p]} 다음`, iconOnly: true, icon: 'i-chevron-right', size: 'small', onClick: () => set(cycleLook(look, p, 1)) }),
      );
      box.append(row);
    }
    const reset = button({ label: '기본으로', icon: 'i-loop', size: 'small', onClick: () => set({ ...DEFAULT_WEAPON_LOOK }) });
    reset.disabled = isDefaultLook(look);
    box.append(reset, h('p', 'bha-test__note', '테스트 설정에만 저장합니다. 진짜 세이브·능력치는 그대로입니다.'));
    return box;
  };
  const pop = openEnhancePopup(host, {
    data: { look: '1' },
    label: '무기 형태 변경',
    pic: (p) => {
      pic = p;
      p.append(o.preview(), h('span', 'bha-wpzoom__t', '미리보기'));
    },
    info,
  });
}
