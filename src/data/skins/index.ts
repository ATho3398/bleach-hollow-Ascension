// 스킨 데이터 표 (GDD 25-1·26-5, C.55): 단계와 상관없이 외형 전체를 덮는 그림. 그림 키는 `skin-<id>` (id 는 영문 소문자로 고정, 표시 이름은 바뀔 수 있다).
// 종족 필드로 목록을 거르므로 코드에 종족 이름이 들어가지 않는다. 'all' = 모든 종족 공용.
// 성별 (GDD 114장, C.188): 여성 그림은 같은 키 뒤에 `-f` — 스킨 `skin-<id>-f.png`(폴더면 `skin-<id>-f/`), 진화체 `char-<종족>-<단계>-f.png`. 남성 = 지금 이름 그대로.
//   여성이고 종족 설정 genderLookFromTier 단계 이상일 때만 `-f` 를 먼저 찾고, 없으면 지금 그림(남성)으로 보인다. 그 전 단계는 남녀 같은 그림(`-f` 를 넣어도 안 쓴다).
import { FACTIONS, getFaction } from '../factions'; // 히든 '폭주' 외형 이름 = 종족 설정 frenzyName (C.213, GDD 136장 2 — 옛 이름 폐기)
import { TRANSCENDENTS, type TranscendentDef, type TranscendentHumanSkinDef } from '../transcendents';

export interface SkinDef {
  /** 파일 이름에 쓰는 고정 id (영문 소문자) */
  id: string;
  /** 표시 이름 (가칭이면 목록에 "(가칭)"이 붙는다) */
  name: string;
  /** 입을 수 있는 종족 id, 또는 'all' */
  factionId: string;
  /** 이름이 가칭인가 (바뀔 수 있다) */
  tentativeName: boolean;
  /** 임시 데이터 (이름·종족 provisional). 열림은 상점 보유(GDD 25-9, shared.cosmetics)로 정한다 */
  provisional: true;
  /** 시작 전용 (GDD 51): 새 세이브 뽑기(종족 설정 startLooks)로만 얻고 상점에서 팔지 않는다 */
  startOnly?: true;
  /** 단계 외형 (GDD 53, 종족 설정 tierLooks): 진화 때 정해져 자동으로 입혀진다. 상점·스킨 패널에는 안 나온다 */
  tierLook?: true;
  /** 없앤 모델 (GDD 246장 2): 옛 세이브에 남은 id 를 읽을 때만 쓴다 — 고르는 목록·도감·편집기·상점 품목에는 안 나온다(이름은 대신 보이는 모델 이름) */
  retired?: true;
  /** 캐릭터 스킨 분류 (GDD 5절 '캐릭터 스킨 분류' v6.044): 진화체(form) · 특수(special = 원작 캐릭터를 따온 스킨) · 한정(limited = 이벤트 스킨) */
  cls: SkinClass;
  /** 진화체 스킨의 단계 (1부터) — 종족 설정 skinGroups(없으면 단계 이름)의 중분류로 간다 */
  tier?: number;
  /** 한정 스킨의 중분류 */
  limited?: LimitedSub;
  /** 숨은 조건 스킨 (GDD 15절 '속성 스킨', C.850): 이 속성을 흡수한 누적 수(진화 상태 lifeElementAbsorbs)가 기준(BALANCE.provisional.skinUnlock.elementAbsorbs)에 닿으면 홈에서 얻는다.
   *  조건은 화면 어디에도 안 보인다 — 못 얻은 동안 스킨 탭에는 '???' 잠긴 칸만. 상점에서 팔지 않는다 */
  unlockElement?: string;
  /** 색 묶음 (v6.044 '색상은 상세 창에서'): 같은 group 의 스킨은 목록에 한 칸 + 상세 창 색 칩. variant = 색 id(속성 id — 견본 색은 속성 색 토큰, 종족 설정 skinColors 의 색 id) */
  look?: { group: string; groupName: string; variant: string };
  /** 없앤 외형을 옛 세이브에서 입고 있었으면 대신 입히는 스킨 id (종족 설정 skinColors.replaces, C.884) — 불러올 때 바꾼다 */
  replacedBy?: string;
  /** 색 고르는 기본 스킨의 색 이름 (종족 설정 skinColors, C.875): 있으면 스킨 창 카드 하나 + 색 칩(고르면 바로 입음, 못 연 색 = 자물쇠 칩) */
  colorName?: string;
}

export const SKIN_CLASSES = ['form', 'special', 'limited'] as const;
export type SkinClass = (typeof SKIN_CLASSES)[number];
export const LIMITED_SUBS = ['set', 'hair', 'outfit'] as const;
export type LimitedSub = (typeof LIMITED_SUBS)[number];

// GDD 243장 9-7: 화면에 '(가칭)'이 보이던 시작 외형·스킨 이름 = 지금 이름을 정식으로(tentativeName false) — 그림·수치는 provisional 그대로
const BASE_SKINS: readonly SkinDef[] = [
  { id: 'grandfisher', name: '그랜드피셔', factionId: 'hollow', tentativeName: false, provisional: true, cls: 'special' },
  { id: 'mantis', name: '사마귀', factionId: 'hollow', tentativeName: false, provisional: true, startOnly: true, cls: 'form', tier: 1 },
  { id: 'brute', name: '거구', factionId: 'hollow', tentativeName: false, provisional: true, startOnly: true, cls: 'form', tier: 1 },
  { id: 'ghoul', name: '망령', factionId: 'hollow', tentativeName: false, provisional: true, startOnly: true, cls: 'form', tier: 1 },
  { id: 'shackled', name: '속박자', factionId: 'hollow', tentativeName: false, provisional: true, startOnly: true, cls: 'form', tier: 1 },
  // 아쥬커스 외형 (GDD 53 → 240장, 사용자 2026-11-12): 진화 순간 노력치 1위 능력치로 모델이 정해지고(힘 가시형·지능 뱀형·체력 외팔형·정신력 거미형·속도 속도형·방어 짐승형),
  // 히든 진화체는 부유형. 진화체 속성(물·불·흙·뇌)이면 같은 모델의 속성 색 외형(id 뒤에 속성 id — 예 wyrmwater, 아래 AJUCHAS_ELEMENT_SKINS) — 노멀은 보라.
  // id 는 옛 세이브에 저장된 값이라 그대로 두고 이름·그림만 바꿨다(옛 이름: 갑충·사슴·코뿔소·뱀·표범·전갈). 새형(raptor, 옛 속도+지능 쌍)은 표에서 빠졌고 옛 세이브용으로 속도형 그림
  { id: 'carapace', name: '가시형', factionId: 'hollow', tentativeName: false, provisional: true, startOnly: true, tierLook: true, cls: 'form', tier: 3, look: { group: 'carapace', groupName: '가시형', variant: 'normal' } },
  { id: 'stag', name: '뱀형', factionId: 'hollow', tentativeName: false, provisional: true, startOnly: true, tierLook: true, cls: 'form', tier: 3, look: { group: 'stag', groupName: '뱀형', variant: 'normal' } },
  { id: 'rhino', name: '외팔형', factionId: 'hollow', tentativeName: false, provisional: true, startOnly: true, tierLook: true, cls: 'form', tier: 3, look: { group: 'rhino', groupName: '외팔형', variant: 'normal' } },
  { id: 'wyrm', name: '거미형', factionId: 'hollow', tentativeName: false, provisional: true, startOnly: true, tierLook: true, cls: 'form', tier: 3, look: { group: 'wyrm', groupName: '거미형', variant: 'normal' } },
  { id: 'panther', name: '속도형', factionId: 'hollow', tentativeName: false, provisional: true, startOnly: true, tierLook: true, cls: 'form', tier: 3, look: { group: 'panther', groupName: '속도형', variant: 'normal' } },
  { id: 'scorpion', name: '짐승형', factionId: 'hollow', tentativeName: false, provisional: true, startOnly: true, tierLook: true, cls: 'form', tier: 3, look: { group: 'scorpion', groupName: '짐승형', variant: 'normal' } },
  { id: 'wraith', name: '부유형', factionId: 'hollow', tentativeName: false, provisional: true, startOnly: true, tierLook: true, cls: 'form', tier: 3, look: { group: 'wraith', groupName: '부유형', variant: 'normal' } },
  // 옛 새형 (GDD 246장 2, 사용자 2026-11-12 "모델중에 옛 새형 이거 없애"): 목록에서 삭제. id 는 옛 세이브용으로 남아 불러오면 속도형(그림·이름 그대로 속도형)으로 보인다
  { id: 'raptor', name: '속도형', factionId: 'hollow', tentativeName: false, provisional: true, startOnly: true, tierLook: true, cls: 'form', tier: 3, retired: true, look: { group: 'panther', groupName: '속도형', variant: 'normal' } },
  // 길리안 외형 (GDD 219장 1, 사용자 2026-11-10 "길리안은, 길리안 단계 진화체로 게임에 넣고"): 2단계(길리안)에 닿으면 능력치와 상관없이 이 외형 — 종이인형 길리안(몸 hd)
  { id: 'gillian', name: '길리안', factionId: 'hollow', tentativeName: false, provisional: true, startOnly: true, tierLook: true, cls: 'form', tier: 2 },
  // 길리안 외눈형 (GDD 241-C 4, C.406): 숨은 모습 — 종족 설정 specialLooks 조건을 채우고 2단계로 진화하면 이 외형(종이인형 길리안 외눈 가면)
  { id: 'gilliancyclops', name: '길리안 외눈형', factionId: 'hollow', tentativeName: false, provisional: true, startOnly: true, tierLook: true, cls: 'form', tier: 2 },
];
/** 시작 스킨·색 (GDD 15절 '시작 모습·색 고르기', C.850 → C.875 — 이름·조건 수치 provisional): 종족 설정 skinColors 의 색 하나 = 스킨 하나(0단계 덩치 색만 바꾼 그림, manifest skin.<id>).
 *  같은 look.group 이라 스킨 창에는 카드 하나 + 색 칩 줄. element 가 있는 색 = 그 속성 누적 흡수로 열리는 색(unlockElement). 1단계 진화체 스킨이라 진화하면 단계 외형이 덮는다(시작 외형과 같은 규칙) */
export function skinColorDefs(): SkinDef[] {
  return FACTIONS.flatMap((f) => {
    const sc = f.skinColors;
    if (!sc) return [];
    return sc.colors.map((c): SkinDef => ({ id: c.skin, name: `${c.name} ${sc.name}`, factionId: f.id, tentativeName: true, provisional: true, startOnly: true, cls: 'form', tier: sc.tier,
      ...(c.element !== undefined ? { unlockElement: c.element } : {}), look: { group: sc.group, groupName: sc.name, variant: c.id }, colorName: c.name }));
  });
}
const START_SKINS: readonly SkinDef[] = skinColorDefs();

/** 아란칼(5단계) 외형 (GDD 54, C.110): 속성 8 × 칸 4 + 히든 4. 종족 설정 formLooks 가 진화체 id → 이 id 로 잇는다(그림 `skin-arr<속성><칸 a~d>.png`, 예 `skin-arrwaterb.png` = 물 2번 칸). 상점·스킨 패널·시작 추첨에는 안 나온다.
 *  그림은 C.187(GDD 113)에 전부 지웠다 — C.892 에 5단계 진화체 그림(char-hollow-5)도 지워 자리 표시로 보이고, 새 그림은 `public/art/` 에 같은 이름 파일만 넣으면 코드 수정 없이 붙는다 */
const ARRANCAR_ELEMENTS: readonly (readonly [string, string])[] = [['normal', '노멀'], ['water', '물'], ['fire', '불'], ['earth', '흙'], ['thunder', '뇌'], ['blood', '혈'], ['poison', '독'], ['kyo', '허무']];
const ARRANCAR_SKINS: readonly SkinDef[] = [
  ...ARRANCAR_ELEMENTS.flatMap(([id, name]) => [1, 2, 3, 4].map((n): SkinDef => ({ id: `arr${id}${'abcd'[n - 1]}`, name: `아란칼 ${name} ${n}`, factionId: 'hollow', tentativeName: true, provisional: true, startOnly: true, tierLook: true, cls: 'form', tier: 5, look: { group: `arr${'abcd'[n - 1]}`, groupName: `아란칼 ${n}`, variant: id } }))),
  ...([['limit', getFaction('hollow').frenzyName], ['restraint', '절제'], ['hunter', '강적 사냥꾼'], ['reborn', '환생']] as const).map(([_k, name], i): SkinDef => ({ id: `arrhidden${'abcd'[i]}`, name: `아란칼 ${name}`, factionId: 'hollow', tentativeName: true, provisional: true, startOnly: true, tierLook: true, cls: 'form', tier: 5 })),
];

/** 아쥬커스 모델의 속성 색 외형 (GDD 240장): `<모델 id><속성 id>`(예 wyrmwater) — 종족 설정 tierLooks 의 elementSuffix 가 진화체 속성으로 고른다 */
export const AJUCHAS_MODEL_SKINS = ['carapace', 'stag', 'rhino', 'wyrm', 'panther', 'scorpion', 'wraith'] as const;
export const AJUCHAS_ELEMENT_NAMES: readonly (readonly [string, string])[] = [['water', '물'], ['fire', '불'], ['earth', '흙'], ['thunder', '뇌']];
const AJUCHAS_ELEMENT_SKINS: readonly SkinDef[] = AJUCHAS_MODEL_SKINS.flatMap((id) => {
  const base = BASE_SKINS.find((x) => x.id === id)!;
  return AJUCHAS_ELEMENT_NAMES.map(([el, name]): SkinDef => ({ ...base, id: `${id}${el}`, name: `${base.name}(${name})`, look: { group: id, groupName: base.name, variant: el } }));
});

/** 색 카드가 대신하는 옛 외형 (GDD 15절, C.884 — 사용자 2026-12-15 "호로 다른 색 다 빼고, 보라랑 속성별 색만 놔둬"): 종족 설정 skinColors.replaces 의 스킨은
 *  retired(목록·추첨·상점 밖, 옛 세이브 id 읽기만) + replacedBy = 그 카드의 첫 색. 종족 이름으로 나누지 않는다 */
function retireReplaced(list: readonly SkinDef[]): SkinDef[] {
  return list.map((d) => {
    const f = FACTIONS.find((x) => x.id === d.factionId && x.skinColors?.replaces?.includes(d.id));
    return f ? { ...d, retired: true as const, replacedBy: f.skinColors!.colors[0]!.skin } : d;
  });
}

/** 스킨 표 전부 (옛 세이브 읽기용 retired 포함 — getSkin 이 쓴다) */
const ALL_SKINS: readonly SkinDef[] = retireReplaced([...BASE_SKINS, ...START_SKINS, ...AJUCHAS_ELEMENT_SKINS, ...ARRANCAR_SKINS]);
/** 목록에 나오는 스킨 (없앤 모델 retired 제외 — GDD 246장 2) */
export const SKINS: readonly SkinDef[] = ALL_SKINS.filter((s) => !s.retired);


export function getSkin(id: string | null | undefined): SkinDef | undefined {
  return id ? ALL_SKINS.find((s) => s.id === id) : undefined;
}

/** 이 종족이 입을 수 있는 스킨 (공용 포함) */
export function skinsFor(factionId: string): SkinDef[] {
  return SKINS.filter((s) => s.factionId === 'all' || s.factionId === factionId);
}

/** 이 종족이 입을 수 있는 스킨 id 인가 */
export function canWear(factionId: string, skinId: string | null | undefined): boolean {
  return !!skinId && skinsFor(factionId).some((s) => s.id === skinId);
}

export function skinLabel(s: SkinDef): string {
  return s.name; // '(가칭)' 꼬리표 없음 (C.769 — 게임 화면에 임시·가칭 표시 없음, 테스트 모드 포함)
}

/** 스킨의 그림 키 (files.ts 의 키 규칙: skin.<id> → skin-<id>) */
export function skinArtKey(id: string): string {
  return `skin.${id}`;
}

// ── 모델 고르기 전용 외형 (GDD 17절 '테스트 모드 보강' v6.036, C.434) ──
// 상점 스킨이 아니라 그림 자체를 고르는 id. 저장값은 save.skin 그대로(형식 변경 없음) — charArt 가 접두로 알아본다.
//   tier:<n>[:m|f] = n단계(1부터, 종족 설정 단계 + 깬 뒤 그림 단계 ascension.artTier) 기본 모델. :m/:f 가 붙으면 그 성별 그림으로 고정
//   transcendent:<초월자 id> = 초월자 그림(art)·조각 모델(model) — transcendents.json 에 그림/모델이 있는 초월자만
// 종족 이름·초월자 id 로 나누지 않는다: 단계 이름은 종족 설정 tierNames·ascension.lookName, 초월자 목록은 데이터에서.

export const TIER_LOOK_PREFIX = 'tier:';
export const TRANSCENDENT_LOOK_PREFIX = 'transcendent:';
/** 초월자 인간형 모델 스킨 (GDD 12-4 v6.052, C.443): 'trskin:<초월자 id>:<스킨 id>' */
export const TRANSCENDENT_SKIN_PREFIX = 'trskin:';

/** 단계 모델 id (gender 를 주면 그 성별 그림으로 고정) */
export function tierLookId(tier: number, gender?: 'male' | 'female'): string {
  return `${TIER_LOOK_PREFIX}${tier}${gender ? `:${gender === 'female' ? 'f' : 'm'}` : ''}`;
}

/** 단계 모델 id 읽기: 아니면 null */
export function parseTierLookId(id: string | null | undefined): { tier: number; gender?: 'male' | 'female' } | null {
  const m = typeof id === 'string' ? /^tier:([1-9]\d*)(?::([mf]))?$/.exec(id) : null;
  if (!m) return null;
  return { tier: Number(m[1]), ...(m[2] ? { gender: m[2] === 'f' ? ('female' as const) : ('male' as const) } : {}) };
}

/** 이 종족의 단계 모델 칸 (1부터): 종족 단계 중 단계 외형 표(tierLooks)가 덮지 않는 단계 + 깬 뒤 그림 단계(ascension.lookChange·artTier).
 *  단계 외형 표가 있는 단계(호로 길리안·아쥬커스)·색 카드 단계(skinColors.tier)는 그 외형들이 스킨 목록에 따로 있어 빼고, 이름은 종족 설정 단계 이름 */
export function tierLookTiers(factionId: string): { tier: number; name: string; merged?: number[] }[] {
  const f = getFaction(factionId);
  // 색 카드(종족 설정 skinColors, C.884)가 있는 단계도 뺀다 — 그 단계 기본 모습 = 색 카드 하나(옛 'n단계' 단계 모델 카드와 둘로 갈리던 것)
  const out = f.tierNames.map((name, i) => ({ tier: i + 1, name })).filter((t) => !f.tierLooks?.[String(t.tier)] && f.skinColors?.tier !== t.tier);
  const A = f.ascension;
  if (A.lookChange && A.artTier !== undefined && A.artTier > f.tierNames.length) out.push({ tier: A.artTier, name: A.lookName ?? A.name });
  // 그림이 같은 단계 = 카드 하나 (종족 설정 tierSkinMerge): 묶음의 첫 단계가 대표
  return out.flatMap((t) => {
    const g = mergeOfTier(factionId, t.tier);
    return !g ? [t] : g.tiers[0] === t.tier ? [{ tier: t.tier, name: g.name, merged: g.tiers }] : [];
  });
}

/** 이 단계가 든 스킨 묶음 (종족 설정 tierSkinMerge) */
const mergeOfTier = (factionId: string, tier: number) => getFaction(factionId).tierSkinMerge?.find((g) => g.tiers.includes(tier));

/** 단계 모델 id 를 묶음 대표 id 로 (예 tier:4:f → tier:3:f). 묶음이 아니면 그대로 — 세이브를 읽을 때 쓴다 */
export function mergedTierLook(factionId: string, id: string | null): string | null {
  const p = parseTierLookId(id);
  const g = p ? mergeOfTier(factionId, p.tier) : undefined;
  return p && g ? tierLookId(g.tiers[0]!, p.gender) : id;
}

/** 이 종족이 고를 수 있는 단계 모델 id 인가 */
export function validTierLook(factionId: string, id: string | null | undefined): boolean {
  const p = parseTierLookId(id);
  return !!p && tierLookTiers(factionId).some((t) => t.tier === p.tier);
}

/** 그림/모델이 있는 초월자 (스킨으로 입힐 수 있는 것) */
export function transcendentLooks(): TranscendentDef[] {
  return TRANSCENDENTS.filter((t) => t.art !== undefined || t.model !== undefined);
}

export function transcendentLookId(transcendentId: string): string {
  return `${TRANSCENDENT_LOOK_PREFIX}${transcendentId}`;
}

/** 초월자 외형 id → 초월자 (그림/모델이 있는 것만, 아니면 undefined) */
export function transcendentOfLook(id: string | null | undefined): TranscendentDef | undefined {
  if (typeof id !== 'string' || !id.startsWith(TRANSCENDENT_LOOK_PREFIX)) return undefined;
  const tid = id.slice(TRANSCENDENT_LOOK_PREFIX.length);
  return transcendentLooks().find((t) => t.id === tid);
}

export function transcendentSkinLookId(transcendentId: string, skinId: string): string {
  return `${TRANSCENDENT_SKIN_PREFIX}${transcendentId}:${skinId}`;
}

/** 초월자 인간형 스킨 id → 초월자 + 스킨 (아니면 undefined) */
export function transcendentSkinOfLook(id: string | null | undefined): { t: TranscendentDef; skin: TranscendentHumanSkinDef } | undefined {
  if (typeof id !== 'string' || !id.startsWith(TRANSCENDENT_SKIN_PREFIX)) return undefined;
  const [tid, sid] = id.slice(TRANSCENDENT_SKIN_PREFIX.length).split(':');
  const t = TRANSCENDENTS.find((x) => x.id === tid);
  const skin = t?.humanSkins?.find((x) => x.id === sid);
  return t && skin ? { t, skin } : undefined;
}

/** 초월자에 딸린 외형(기본 그림·조각 모델 또는 인간형 스킨)이면 그 초월자 (보유 확인·초월자 트랙 표시용) */
export function transcendentOfAnyLook(id: string | null | undefined): TranscendentDef | undefined {
  return transcendentOfLook(id) ?? transcendentSkinOfLook(id)?.t;
}

/** 모델 고르기 전용 외형(단계 모델·초월자·초월자 인간형 스킨)으로 올바른 id 인가 — 세이브 읽기 정리에 쓴다(보유 확인은 입힐 때) */
export function validModelLook(factionId: string, id: string | null | undefined): boolean {
  return validTierLook(factionId, id) || transcendentOfAnyLook(id) !== undefined;
}
