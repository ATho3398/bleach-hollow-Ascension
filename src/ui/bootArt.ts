// 켤 때 로딩의 그림 목록 (C.902, GDD 16-4·17절 — 사용자 2026-12-17 "처음 접속 로딩 때 이미지 관련해서 다 불러오는 방식은 안됨??
// 로그인 정보를 확인중입니다도 띄우지 말고, 로딩중... 하면서 필요한 로드들 다 하면 되잖아"):
//   필수(must) = 로딩이 끝나기 전에 받고 디코드까지 끝내 들고 있는 그림 — 방·처음 여는 창(가방·스킨·펫·책장·상태)에 바로 보이는 것.
//   나중(later) = 로딩 뒤 한가할 때 이어서(preDecodeIdle) — 적·전투 배경·장면·초월자 조각 등.
//   기기 디자인 원본(3000px 급, 장당 디코드 약 30MB)은 지금 입은 앞면만 — 나머지는 카드용 작은 그림(art-thumb)만.
// 종족 분기 없음: 파일 이름 규칙과 세이브·종족 설정에서 읽는다.
import { ART_FILES } from '../data/art/files';
import { ART_THUMBS, type ArtThumb } from '../data/art/thumbs';
import type { ArtUrls } from '../data/art/manifest';
import { artUrls } from '../data/art/manifest';
import { lookLayers, RIG_PACKS } from '../data/art/rig/pose';
import { roomOf, type FactionConfig } from '../engine/faction';
import { artSkinOf, artTierIndexOf, carriedPetsOf, roomKeyOf, type SaveData } from '../game';
import { combatEvolutionOf, kitActive } from '../engine/evolution';
import { blockArtUrls } from './blockArt';
import { deviceArt, getCosmetic } from '../data/shop/index';
import { roomCharArt } from './bha/room';
import { petArtSrc, petStillOf } from './bha/pet';
import { dexArtUrls } from './dexView';
import { skinArtUrls } from './lcdScreens';
import { skinPreviewUrls } from './bha/skinPick';
import { deviceCardUrls } from './bha/deviceCards';
import { CLOUD_BOOT_WAIT_MS } from '../cloudSave';

const BASE = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';

/** 로딩 최대 대기 (provisional 8초): 넘으면 남은 그림은 뒤에서 이어 받고 처음 화면. 로그인·서버 판 확인 대기(CLOUD_BOOT_WAIT_MS)와 같은 값 한 곳 (C.905) */
export const BOOT_PRELOAD_MAX_MS = CLOUD_BOOT_WAIT_MS;

/** 방·창에 바로 보이는 작은 그림 (public/art/ 맨 위 파일 이름 앞부분) — 필수 */
export const BOOT_MUST_PREFIXES: readonly string[] = ['place-', 'prop-', 'logo-', 'el-', 'item-', 'icon-', 'hogyoku-', 'food-', 'gear-', 'weapon-'];
/** 켤 때 아예 받지 않는 그림 — 기기 디자인 원본(크다 · 입은 것만 필수로 따로) */
export const BOOT_SKIP_PREFIXES: readonly string[] = ['device-'];

export interface BootArtPlan {
  must: string[];
  later: string[];
}

const artPath = (f: string, base = BASE): string => `${base}art/${f}`;

/** 세이브와 상관없는 목록: 필수 = 작은 그림 분류 + 정지 그림(-still) + 카드용 작은 그림 전부, 나중 = 그 밖(기기 원본 빼고) */
export function bootStaticArt(files: readonly string[] = ART_FILES, thumbs: Readonly<Record<string, ArtThumb>> = ART_THUMBS, base = BASE): BootArtPlan {
  const must: string[] = Object.values(thumbs).map((t) => `${base}${t.thumb}`);
  const later: string[] = [];
  for (const f of files) {
    if (BOOT_SKIP_PREFIXES.some((p) => f.startsWith(p))) continue;
    if (BOOT_MUST_PREFIXES.some((p) => f.startsWith(p)) || /-still\.(png|webp)$/.test(f)) must.push(artPath(f, base));
    else later.push(artPath(f, base));
  }
  return { must, later };
}

/** 캐릭터 그림 하나의 주소 전부: 정지 그림·2프레임·프레임 애니·종이인형 부위(해방 외형 포함) */
export function artUrlsOf(a: ArtUrls | null | undefined): string[] {
  if (!a) return [];
  const out: string[] = [];
  if (a.src) out.push(a.src);
  if (a.frames) out.push(...a.frames);
  for (const c of Object.values(a.anims ?? {})) if (c) out.push(...c.frames);
  if (a.layers) out.push(...a.layers.back, ...a.layers.front);
  if (a.rig) {
    const pack = RIG_PACKS.find((p) => p.id === (a.rig!.rigId ?? 'humanoid'));
    const looks = pack?.rig.looks;
    if (pack && looks?.[a.rig.look]) {
      const rel = looks[a.rig.look]?.release;
      for (const look of [a.rig.look, ...(typeof rel === 'string' && looks[rel] ? [rel] : [])]) {
        try {
          for (const l of lookLayers(pack.rig, look)) out.push(`${a.rig.partBase}${l.art}.png`);
        } catch { /* 외형 정의 깨짐 — 그 자리에서 다시 */ }
      }
    }
  }
  return out;
}

/** 지금 세이브(마지막으로 한 슬롯)에 따라 필수: 방 배경·지금 캐릭터·데리고 다니는 펫·입은 기기 앞면·책장·스킨 카드 그림 */
export function bootSaveArt(save: SaveData, faction: FactionConfig, test = false): { must: string[]; boxes: string[]; cards: string[] } {
  const room = roomOf(faction, save.wear?.talk, roomKeyOf(save));
  const must: string[] = [];
  const scene = artUrls(room.sceneArt, BASE).src;
  if (scene) must.push(scene);
  must.push(...artUrlsOf(roomCharArt(room, faction.id, artTierIndexOf(save), artSkinOf(save))));
  const { pet, pet2 } = carriedPetsOf(save);
  for (const p of [pet, pet2]) {
    const src = p ? petArtSrc(p.id, faction) : null;
    if (src) must.push(src, petStillOf(src));
  }
  const dev = getCosmetic(save.wear?.device);
  const devArt = dev && dev.category === 'device' ? deviceArt(dev) : null;
  if (devArt) must.push(artPath(devArt.front.replace(/^art\//, '')));
  must.push(...blockArtUrls(faction, save.build.slots, kitActive(save.evolution) ? null : combatEvolutionOf(save.evolution).formId)); // 착용한 블록 그림만 — 나머지는 방이 뜬 뒤 한가할 때 (C.998)
  const cards = [...dexArtUrls(faction, save), ...skinArtUrls(faction, save)];
  must.push(...cards);
  // 카드 그림 상자 미리 재기 (C.886 Worker) — 처음 여는 창에서 화면 스레드 훑기 0
  const boxes = [...cards, ...skinPreviewUrls(faction, save, test), ...deviceCardUrls(save, faction)];
  return { must, boxes, cards };
}

/** 문서의 글꼴(@font-face) 전부 받기 — 처음 화면 글자가 대체 글꼴로 깜빡이지 않게 */
export function loadAllFonts(): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return Promise.resolve();
  const all: Promise<unknown>[] = [];
  document.fonts.forEach((f) => all.push(f.load().catch(() => undefined)));
  return Promise.all(all).then(() => undefined);
}

export interface BootLoadDeps {
  decode: (urls: readonly string[], onEach: () => void) => Promise<void>;
  idle: (urls: readonly string[]) => void;
  boxes: (urls: readonly string[]) => unknown;
  boxesSettled: () => Promise<void>;
  fonts: () => Promise<void>;
  now: () => number;
  wait: (ms: number) => Promise<void>;
}

export interface BootLoadResult<C> {
  cloud: C;
  /** 최대 대기를 넘겨 남은 것을 뒤로 넘겼나 */
  timedOut: boolean;
  ms: number;
  done: number;
  total: number;
}

/**
 * 켤 때 로딩 한 번 (C.902): 글꼴 · 세이브와 상관없는 필수 그림 · 로그인 복원/계정 판 맞추기(cloud)를 같이 시작하고,
 * cloud 가 끝나면(계정 판이 이 기기에 들어온 뒤) 마지막 슬롯 세이브로 필수 그림·카드 상자 재기를 더한다. 진행은 onProgress(done, total) — total 은 늘어난다.
 * maxMs 를 넘으면 기다리지 않고 끝(받던 것은 뒤에서 계속). 끝나면 나중 그림을 한가할 때 큐(preDecodeIdle)에 넣는다.
 */
export async function runBootLoad<C>(o: {
  cloud: Promise<C>;
  saveArt: () => { must: string[]; boxes: string[] } | null;
  /** 로그인·서버 판 확인이 아직 남았나 (C.905) — 그러면 확인 전에 이 기기 세이브 그림부터 같이 받는다 */
  cloudPending?: boolean;
  onProgress: (done: number, total: number) => void;
  maxMs?: number;
  plan?: BootArtPlan;
  deps: BootLoadDeps;
}): Promise<BootLoadResult<C>> {
  const d = o.deps;
  const t0 = d.now();
  const plan = o.plan ?? bootStaticArt();
  const must = [...new Set(plan.must.filter(Boolean))]; // 같은 주소는 한 번 (진행 막대 n / m 이 끝까지 차게)
  let done = 0;
  let total = must.length + 2; // + 글꼴 · 로그인/계정 맞추기
  let finished = false;
  const tick = (): void => { done++; if (!finished) o.onProgress(done, total); };
  o.onProgress(0, total);
  const fontsP = d.fonts().then(tick, tick);
  const staticP = d.decode(must, tick);
  let cloudVal!: C;
  const seen = new Set(must);
  const saveP: Promise<unknown>[] = [];
  let boxesCounted = false;
  // 세이브 그림 더하기: 이미 받는 주소는 빼고, 상자 재기 기다림은 한 번만 막대에 센다
  const addSave = (): void => {
    let sa: { must: string[]; boxes: string[] } | null = null;
    try { sa = o.saveArt(); } catch { sa = null; }
    if (!sa) return;
    const more = [...new Set(sa.must.filter(Boolean))].filter((u) => !seen.has(u));
    for (const u of more) seen.add(u);
    total += more.length + (boxesCounted ? 0 : 1);
    d.boxes(sa.boxes);
    saveP.push(d.decode(more, tick));
    if (!boxesCounted) { boxesCounted = true; saveP.push(d.boxesSettled().then(tick, tick)); }
  };
  // C.905: 로그인·서버 판 확인이 남았으면 이 기기 마지막 슬롯 그림을 먼저 같이 받는다(확인이 느려도 그림이 기다리지 않음) — 확인 뒤 서버 판이 바꾼 것만 더 받는다
  if (o.cloudPending) addSave();
  const cloudP = o.cloud.then((r) => {
    cloudVal = r;
    addSave();
    tick();
    return Promise.all(saveP); // 확인 전·뒤에 더한 것 전부
  });
  const all = Promise.all([fontsP, staticP, cloudP]).then(() => false);
  const timedOut = await Promise.race([all, d.wait(Math.max(0, (o.maxMs ?? BOOT_PRELOAD_MAX_MS) - (d.now() - t0))).then(() => true)]);
  finished = true;
  await o.cloud.then((r) => { cloudVal = r; }); // 로그인 맞추기 최대 대기(CLOUD_BOOT_WAIT_MS)는 로딩 상한과 같은 값이고 먼저 잰다(C.905)
  d.idle(plan.later);
  return { cloud: cloudVal, timedOut, ms: d.now() - t0, done, total };
}
