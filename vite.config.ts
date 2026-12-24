import { createHash } from 'node:crypto';
import { execSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { defineConfig, type UserConfig } from 'vite';
import { splitIsListsPlugin } from './scripts/css/splitIsLists';
import { uiTextPlugin } from './scripts/patch/uiText/plugin';
import { patchDataPlugin } from './scripts/patch/vitePlugin';
import { parsePatch, patchHash, textHash } from './src/config/patch/core';

// 버전 표시: 빌드 시점의 git 짧은 커밋 해시와 빌드 날짜(UTC). git 이 없으면 dev
function gitCommit(): string {
  try {
    return execSync('git rev-parse --short=7 HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim() || 'dev';
  } catch {
    return 'dev';
  }
}

// 빌드 고유 id (GDD 184장, C.283): 앱에 넣고 dist/version.json 에도 같은 값을 쓴다 — 켤 때 둘이 다르면 새 버전
const BUILD_ID = `${gitCommit()}-${Date.now().toString(36)}`;

// 그림 파일 조회 (GDD 17-6, 26장): public/art/ 안의 png·webp 이름을 빌드 시 모아 앱에 넣는다(런타임에 없는 파일을 요청하지 않는다).
// 한 단계 아래 폴더(프레임 애니, 예 char-hollow-1/idle-1.png)는 `폴더/파일` 이름으로 함께 모은다
function artFiles(): string[] {
  try {
    if (!existsSync('public/art')) return [];
    const out: string[] = [];
    for (const f of readdirSync('public/art')) {
      if (/\.(png|webp|webm|mp4)$/i.test(f)) out.push(f);
      else if (statSync(`public/art/${f}`).isDirectory()) {
        for (const g of readdirSync(`public/art/${f}`)) if (/\.(png|webp)$/i.test(g)) out.push(`${f}/${g}`);
      }
    }
    return out.sort();
  } catch {
    return [];
  }
}

// 그림 내용 표지 (C.981, GDD 17절 '카드 그림 맞춤'): artFiles() 와 같은 순서로 파일마다 SHA-1 앞 6자리를 이어 붙인 한 줄 — 기기에 저장한 그림 상자가 지금 그림의 것인지 본다
function artMarks(files: string[]): string {
  return files.map((f) => createHash('sha1').update(readFileSync(`public/art/${f}`)).digest('hex').slice(0, 6)).join('');
}

// 프레임 애니 폴더의 선택 파일 anim.json (GDD 26-4): 폴더 이름 → 내용. 깨진 파일은 무시한다
function artAnims(): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  try {
    if (!existsSync('public/art')) return out;
    for (const f of readdirSync('public/art')) {
      const p = `public/art/${f}/anim.json`;
      if (!existsSync(p)) continue;
      try {
        out[f] = JSON.parse(readFileSync(p, 'utf8'));
      } catch {
        /* 깨진 anim.json 은 기본 속도로 */
      }
    }
  } catch {
    /* 없음 */
  }
  return out;
}

// 배경 음악 파일 조회 (GDD 24-4): public/audio/bgm/ 안의 mp3·ogg 이름을 빌드 시 모은다 (없으면 무음)
function bgmFiles(): string[] {
  try {
    return existsSync('public/audio/bgm') ? readdirSync('public/audio/bgm').filter((f) => /\.(mp3|ogg)$/i.test(f)).sort() : [];
  } catch {
    return [];
  }
}

// 오프라인 플레이 (GDD 60장): 빌드 산출물 전체를 미리 캐시하는 서비스 워커 dist/sw.js 를 쓴다.
// 캐시 버전은 파일 목록과 내용의 해시라 파일이 하나라도 바뀌면 새 워커로 인식된다. dev 서버에서는 쓰지 않는다
function walkDist(dir: string, base = ''): string[] {
  const out: string[] = [];
  for (const f of readdirSync(`${dir}/${base}`.replace(/\/$/, ''))) {
    const rel = base ? `${base}/${f}` : f;
    if (statSync(`${dir}/${rel}`).isDirectory()) out.push(...walkDist(dir, rel));
    else if (rel !== 'sw.js' && !rel.endsWith('.map')) out.push(rel);
  }
  return out.sort();
}
/** JSON 파일 내용 표지 (빈칸·줄바꿈 무시) */
const jsonHash = (path: string): string => textHash(JSON.stringify(JSON.parse(readFileSync(path, 'utf8'))));
/** Firebase SDK 를 한 덩어리로 (C.323): 미리 캐시 목록에서 빼고(아래), 로그인할 때만 받는다 */
const isFirebaseChunk = (f: string) => /^assets\/firebase-[^/]*\.js$/.test(f);
/** 패치 툴과 옛 도구 주소 — 게임 미리 캐시·서비스 워커에 섞지 않는다 */
const isToolFile = (f: string) => f.startsWith('art-studio/') || f.startsWith('tools/') || f === 'try.html';
function pwaPlugin() {
  let outDir = 'dist';
  return {
    name: 'bha-pwa',
    apply: 'build' as const,
    enforce: 'post' as const,
    configResolved(c: { build: { outDir: string } }) {
      outDir = c.build.outDir;
    },
    closeBundle() {
      const dir = outDir;
      if (!existsSync(dir)) return;
      const files = walkDist(dir);
      const hash = createHash('sha1');
      let bytes = 0;
      for (const f of files) {
        const buf = readFileSync(`${dir}/${f}`);
        bytes += buf.length;
        hash.update(f).update(buf);
      }
      // 플레이리스트 음원(GDD 97장)은 약 27MB 라 미리 받지 않는다 — 재생할 곡만 그때 불러온다
      // C.284 렉 (GDD 186장 1): 그림(art·icons)·이펙트(fx)는 버전과 상관없는 그림 캐시에 내용 해시로 — 바뀐 파일만 다시 받는다. fx 는 나중(1)에 천천히
      // 탑 움직이는 배경 영상(art/tower-bga-*.webm·mp4, GDD 6-16)은 커서 미리 받지 않는다 — 탑 화면에서 그때 읽는다
      const isVideo = (f: string) => /\.(webm|mp4)$/i.test(f);
      const isMedia = (f: string) => !isVideo(f) && /^(art|art-thumb|fx|icons)\//.test(f); // art-thumb = 카드용 작은 그림 (C.887)
      const media: Record<string, [string, number]> = {};
      for (const f of files) if (isMedia(f)) media[f] = [createHash('sha1').update(readFileSync(`${dir}/${f}`)).digest('hex').slice(0, 12), f.startsWith('fx/') ? 1 : 0];
      // C.323 (GDD 196장): Firebase SDK 덩어리(assets/firebase-*.js)는 미리 받지 않는다 — 로그인 버튼을 누르거나 이미 로그인된 기기에서 동적 import 로 받고, 그 뒤엔 워커가 평소대로 캐시한다
      const precache = ['./', ...files.filter((f) => f !== 'index.html' && !f.startsWith('audio/playlist/') && !isVideo(f) && !isMedia(f) && !isFirebaseChunk(f) && !isToolFile(f))];
      const version = hash.digest('hex').slice(0, 12);
      const src = readFileSync('scripts/sw-template.js', 'utf8')
        .replace('__VERSION__', version)
        .replace('__PRECACHE__', JSON.stringify(precache, null, 1))
        .replace('/*__MEDIA__*/ {}', JSON.stringify(media));
      writeFileSync(`${dir}/sw.js`, src);
      writeFileSync(`${dir}/pwa-info.json`, JSON.stringify({ version, build: BUILD_ID, files: precache.length + Object.keys(media).length, bytes }) + '\n');
      // C.283: 작은 버전 파일(미리 캐시 목록 밖 — 워커가 손대지 않는다). 앱이 켜자마자 no-store 로 본다. patch·layout·place = 담긴 패치·배치·그림 배치 표지(C.976 · C.978 — 패치 툴이 반영 완료를 확인)
      writeFileSync(`${dir}/version.json`, JSON.stringify({ build: BUILD_ID, patch: patchHash(parsePatch(readFileSync('src/config/patch/patch.json', 'utf8'))), layout: jsonHash('src/config/patch/layout.json'), place: jsonHash('src/data/art/artPlace.json') }) + '\n');
    },
  };
}

const ART_LIST = artFiles();
const DEFINE = {
  __BUILD_COMMIT__: JSON.stringify(gitCommit()),
  __BUILD_ID__: JSON.stringify(BUILD_ID),
  __ART_FILES__: JSON.stringify(ART_LIST),
  __ART_MARKS__: JSON.stringify(artMarks(ART_LIST)),
  __ART_ANIMS__: JSON.stringify(artAnims()),
  __BGM_FILES__: JSON.stringify(bgmFiles()),
  __BUILD_DATE__: JSON.stringify(new Date().toISOString().slice(0, 10)),
};

// 패치 툴 (C.976 · C.978, GDD 17-5): `vite build --mode tools` 로 게임 빌드 뒤에 따로 — tools/index.html → dist/tools/.
// 게임 덩어리(나눔·CSS 순서)와 서비스 워커 미리 캐시(게임 빌드 closeBundle 이 먼저 쓴다)에 섞이지 않는다
/** 툴은 한 칸 아래(tools/)에 있어 게임 그림 주소(BASE_URL + 'art/…')의 앞을 '../' 로 바꾼다 */
const toolBasePlugin = {
  name: 'bha-tool-base',
  enforce: 'pre' as const,
  transform: (code: string, id: string) => (/\/src\/.*\.ts$/.test(id) && code.includes('BASE_URL') ? code.replace(/\(import\.meta as [^)]*\)\.env\?\.BASE_URL \?\? '\/'/g, "'../'") : null),
};
const TOOLS_CONFIG = {
  base: './',
  plugins: [toolBasePlugin, uiTextPlugin('list'), patchDataPlugin()],
  // 배치 탭이 게임 화면을 그대로 그린다 — 게임 빌드와 같은 선택자 변환
  css: { postcss: { plugins: [splitIsListsPlugin()] } },
  define: DEFINE,
  build: {
    outDir: 'dist',
    emptyOutDir: false,
    copyPublicDir: false,
    assetsDir: 'tools/assets',
    rollupOptions: { input: { tool: 'tools/index.html', layout: 'tools/layout.html', check: 'tools/check.html' } },
  },
};

// 해보기용 게임 (C.979): `vite build --mode try` → dist/try.html + dist/tools/play/. 같은 게임인데 화면 글 자리마다 편집본을 읽는 고리가 있다.
// 평소 게임(index.html)에는 고리가 없어 용량·속도가 그대로고, 서비스 워커는 tools/ 를 건드리지 않는다
/** 방금 만든 게임 빌드의 id — 다르면 해보기 게임이 '새 버전'으로 알고 다시 시작한다 */
function gameBuildId(): string {
  try {
    return (JSON.parse(readFileSync('dist/version.json', 'utf8')) as { build: string }).build;
  } catch {
    return BUILD_ID;
  }
}
const TRY_CONFIG = {
  base: './',
  plugins: [
    uiTextPlugin('live'),
    patchDataPlugin(),
    {
      name: 'bha-try-html',
      enforce: 'post' as const,
      generateBundle(_o: unknown, bundle: Record<string, { fileName: string }>) {
        const h = bundle['index.html'];
        if (h) h.fileName = 'try.html';
      },
    },
  ],
  css: { postcss: { plugins: [splitIsListsPlugin()] } },
  define: { ...DEFINE, __BUILD_ID__: JSON.stringify(gameBuildId()) },
  build: {
    outDir: 'dist',
    emptyOutDir: false,
    copyPublicDir: false,
    assetsDir: 'tools/play',
    rollupOptions: { output: { manualChunks: (id: string) => (/node_modules\/(@firebase|firebase)\//.test(id) ? 'firebase' : undefined) } },
  },
};
/** 테스트·점검(vite-node)은 기본 글 그대로. BHA_PATCH=on 이면 고친 글을 굽고, BHA_UI_TEXT=mark 면 모든 글에 표시를 붙인다(판정·세이브에 글이 안 쓰이는지 보는 점검) */
const textMode = process.env.BHA_UI_TEXT === 'mark' ? 'mark' as const : process.env.VITEST || (process.argv[1] ?? '').includes('vite-node') ? (process.env.BHA_PATCH === 'on' ? 'bake' as const : null) : 'bake' as const;
const uiTextBake = () => uiTextPlugin(textMode);

// 상대 경로로 빌드해 GitHub Pages(/bleach-hollow-ascension/) 등 어느 경로에 올려도 동작하게 한다
export default defineConfig(({ mode }) => (mode === 'tools' ? TOOLS_CONFIG : mode === 'try' ? TRY_CONFIG : ({
  base: './',
  plugins: [uiTextBake(), patchDataPlugin(), pwaPlugin()],
  // 선택자 변환 (C.881, GDD 17절): 맨 끝이 여러 갈래 :is()/:where() 뿐인 규칙을 갈래마다 나눠 브라우저가 '모든 요소'에 대 보지 않게 — 뜻·우선순위 그대로 (scripts/css/splitIsLists.ts)
  css: { postcss: { plugins: [splitIsListsPlugin()] } },
  build: {
    rollupOptions: {
      output: {
        // Firebase 패키지 전부를 assets/firebase-*.js 하나로 (C.323, GDD 196장) — 게임 본 덩어리·미리 캐시에 섞이지 않는다
        manualChunks: (id: string) => (/node_modules\/(@firebase|firebase)\//.test(id) ? 'firebase' : undefined),
      },
    },
  },
  define: DEFINE,
  test: { testTimeout: 60_000 },
} as UserConfig)));
