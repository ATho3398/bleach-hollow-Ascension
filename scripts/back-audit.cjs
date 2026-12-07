// 뒤로 전수 검수 (C.666, GDD 14-4 뒤로 규칙 — 사용자 2026-12-06 "상태에서 뒤로가기가 안먹는다. 이거 외에도 안먹는 경우 싹다검수돌려").
// 화면마다 눌러서 '한 단계 깊어지는' 것(새 화면·창·펼친 줄·화면 안 상세)을 모두 찾아 열고, 기기 ◀ · Esc · 폰 뒤로(popstate)를 눌러
// 정확히 연 곳으로 돌아오는지 본다. 깊이 2까지 따라 들어간다(창 안의 창). 세이브 두 벌: 테스트 모드 전부 해금 + 일반 진행(처음 몇 바퀴).
// 실행: node scripts/back-audit.cjs [결과 폴더] [--only=화면이름,…] [--keys=back,esc,pop]   (BACK_AUDIT_TAMAGO=1 = 다마고치 모드 켠 갈래)
//   서버: C276_URL 이 있으면 그 주소, 없으면 vite 를 띄운다. 결과 = <폴더>/back-audit.json + 콘솔 표
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const args = process.argv.slice(2);
const OUT = path.resolve(args.find((a) => !a.startsWith('--')) || path.join(__dirname, '..', 'docs/captures/back-audit'));
const ONLY = (args.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const KEYS = ((args.find((a) => a.startsWith('--keys=')) || '--keys=back,esc,pop').slice(7)).split(',');
const MAX_PER_STATE = Number((args.find((a) => a.startsWith('--max=')) || '--max=40').slice(6));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** 누르면 안 되는 것: 되돌릴 수 없거나(초기화·환생·삭제) 다른 흐름으로 빠지는 것(모험 출발·전투 시작은 아래 '잠긴 화면' 경우가 따로 본다) */
const SKIP = /처음 화면|로그아웃|삭제|초기화|환생|내보내기|불러오기|백업|전체 화면|다마고치|뒤집기|출발|모험 시작|^시작|시작하기|도전|입장|돌입|전투 들어가기|다시 굴리기|굴리기|뽑기|제작하기|합성하기|강화하기|구매|사기$|판매|팔기|받기|설치|업데이트|새로 고침|로그인|게스트|이어하기|새 게임|캐릭터 바꾸기|바꾸기$|진화하기|승급|해방하기|확인$|저장$|^예$|재우기|먹이|교감|손질|식사/;

/** 지금 상태 표지: 화면 스택 · 등록된 창 수 · 맨 위 창 이름 · 화면 안 '닫기/돌아가기'류 버튼 · 펼친 줄 · 등록 안 된 창 */
function sigInPage() {
  const vis = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
  const lcd = document.querySelector('.bha-lcd');
  const layers = [...document.querySelectorAll('[data-dev-layer]')].filter((e) => e.isConnected && !e.hasAttribute('data-input-gate') && !e.closest('.bha-toast'));
  const top = layers[layers.length - 1];
  const lab = (e) => (e.getAttribute('aria-label') || e.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 24);
  const inLayer = (e) => layers.some((l) => l.contains(e));
  const scope = top ?? lcd;
  const subBack = scope ? [...scope.querySelectorAll('button')].filter((b) => vis(b) && !b.closest('.bha-dev__btn') && !b.hasAttribute('data-space-back') && (top || !inLayer(b)) && /^(닫기|돌아가기|이전|뒤로|목록|목록으로|취소|← .*|◀.*)$/.test(lab(b))).map(lab).sort() : [];
  const expanded = scope ? [...scope.querySelectorAll('[aria-expanded="true"]')].filter(vis).length : 0;
  const host = lcd ?? document.body;
  const unreg = [...host.querySelectorAll('.bha-layer, [role="dialog"], .bha-dialog, .bha-modal')].filter((e) => vis(e) && !e.closest('[data-dev-layer]') && !e.hasAttribute('data-input-gate') && !e.closest('.bha-toast') && !e.closest('.bha-tut')).length;
  return {
    nav: document.documentElement.dataset.bhaNav || '',
    layers: layers.length,
    top: top ? `${(top.className || '').split(' ').filter((c) => c.startsWith('bha-')).slice(0, 2).join('.')}:${lab(top.querySelector('[role="dialog"], h1, h2, h3, .bha-dialog__title, .bha-panel__title') || top).slice(0, 16)}` : '',
    subBack,
    expanded,
    unreg,
    paused: !!document.querySelector('.bha-pause, [data-pause]'),
    toast: document.querySelector('.bha-toast')?.textContent?.replace(/\s+/g, ' ').trim().slice(0, 40) ?? '',
  };
}
/** 규칙대로 '한 단계'가 스택과 다른 곳: [연 칸 글자(정규식), 뒤로 뒤 화면 스택 끝] — 우라하라 칩 = 시장의 우라하라 창으로 들어감(시장 경유, GDD 5-5) */
const EXPECT = [[/^우라하라 남은 시간/, />market$/]];
const same = (a, b) => a.nav === b.nav && a.layers === b.layers && a.top === b.top && a.subBack.join('|') === b.subBack.join('|') && a.expanded === b.expanded && a.unreg === b.unreg;
const depthOf = (s) => s.nav.split('>').length * 100 + s.layers * 10 + s.subBack.length + s.expanded + s.unreg;
const deeper = (a, b) => b.nav.split('>').length > a.nav.split('>').length || (b.nav.startsWith(a.nav) && (b.layers > a.layers || b.subBack.length > a.subBack.length || b.expanded > a.expanded || b.unreg > a.unreg));
const show = (s) => `${s.nav}${s.layers ? ` +창${s.layers}(${s.top})` : ''}${s.subBack.length ? ` +안[${s.subBack.join(',')}]` : ''}${s.expanded ? ` +펼침${s.expanded}` : ''}${s.unreg ? ` +미등록창${s.unreg}` : ''}`;

/** 누를 후보: 맨 위 창(없으면 LCD) 안의 보이는 버튼·탭 아닌 칸. key = 다시 찾을 표지 */
function candidatesInPage(skipSrc) {
  const SKIPRE = new RegExp(skipSrc);
  const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2 && getComputedStyle(e).visibility !== 'hidden'; };
  const layers = [...document.querySelectorAll('[data-dev-layer]')].filter((e) => !e.hasAttribute('data-input-gate'));
  const scope = layers[layers.length - 1] ?? document.querySelector('.bha-lcd');
  if (!scope) return [];
  const lab = (e) => (e.getAttribute('aria-label') || e.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 24);
  const els = [...scope.querySelectorAll('button, [role="button"], .bha-itemcard, [data-item], [data-place], [data-spot], [data-prop]')]
    .filter((e) => vis(e) && !e.disabled && e.getAttribute('aria-disabled') !== 'true' && e.getAttribute('role') !== 'tab' && !e.closest('[role="tablist"]') && !e.closest('.bha-dev__btn') && !e.hasAttribute('data-space-back') && !e.hasAttribute('data-exit') && !e.hasAttribute('data-back'));
  const seen = new Set();
  const out = [];
  for (const e of els) {
    if (els.some((o) => o !== e && o.contains(e))) continue; // 바깥 칸만
    const l = lab(e);
    if (!l || SKIPRE.test(l) || /^(닫기|돌아가기|이전|뒤로|목록|목록으로|취소|아니요|아니오)$/.test(l)) continue;
    const ds = Object.entries(e.dataset).filter(([k]) => !/sel|focus|hold|devLayer/i.test(k)).map(([k, v]) => `${k}=${v}`).join(',');
    const cls = (e.className && typeof e.className === 'string' ? e.className : '').split(' ').filter((c) => c.startsWith('bha-') && !c.startsWith('is-')).slice(0, 1).join('');
    // 같은 종류 칸(목록 행·카드)은 하나만: 클래스 + 데이터 키 이름
    const kind = `${cls}|${Object.keys(e.dataset).filter((k) => !/sel|focus|hold/i.test(k)).join(',')}`;
    const key = `${cls}|${ds}|${ds ? '' : l.replace(/[0-9.,×%+·:\-]+/g, '#')}`; // 숫자(배부름 80 등)는 시간이 지나면 바뀐다 — 데이터 키가 있으면 글자는 안 쓴다
    const sk = /itemcard|row|slot|cell|card|chip|tile|item/.test(cls) || /item|slot|idx|id/.test(Object.keys(e.dataset).join(',')) ? kind : key;
    if (seen.has(sk)) continue;
    seen.add(sk);
    out.push({ key, label: l });
  }
  return out;
}
function clickByKeyInPage(key) {
  const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2; };
  const layers = [...document.querySelectorAll('[data-dev-layer]')].filter((e) => !e.hasAttribute('data-input-gate'));
  const scope = layers[layers.length - 1] ?? document.querySelector('.bha-lcd');
  const lab = (e) => (e.getAttribute('aria-label') || e.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 24);
  for (const e of scope.querySelectorAll('button, [role="button"], .bha-itemcard, [data-item], [data-place], [data-spot], [data-prop]')) {
    if (!vis(e)) continue;
    const ds = Object.entries(e.dataset).filter(([k]) => !/sel|focus|hold|devLayer/i.test(k)).map(([k, v]) => `${k}=${v}`).join(',');
    const cls = (e.className && typeof e.className === 'string' ? e.className : '').split(' ').filter((c) => c.startsWith('bha-') && !c.startsWith('is-')).slice(0, 1).join('');
    if (`${cls}|${ds}|${ds ? '' : lab(e).replace(/[0-9.,×%+·:\-]+/g, '#')}` === key) {
      e.scrollIntoView({ block: 'nearest' });
      if (e.hasAttribute('data-dev-press')) e.dispatchEvent(new CustomEvent('bha-press'));
      e.click();
      return true;
    }
  }
  return false;
}

/** 세이브 두 벌: full = 테스트 모드(전부 해금 + 물건·재화), normal = 테스트 모드 아닌 진짜 새 세이브(튜토리얼만 건너뜀). 돌려주는 값 = 열 주소 뒤 꼬리 */
async function seedSave(page, url, kind) {
  await page.goto(`${url}?test=${kind === 'full' ? 1 : 0}`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async (kind) => {
    const tm = await import('/src/engine/testMode.ts');
    const slots = await import('/src/saveSlots.ts');
    const game = await import('/src/game.ts');
    const now = Date.now();
    const full = kind === 'full';
    const store = full ? tm.testStorage(localStorage) : localStorage;
    const s = full ? tm.newTestSave('hollow', now) : game.newSaveData('hollow', now);
    s.name = '시험';
    s.gender = 'male';
    s.help.tutorialSeen = true;
    for (const id of Object.keys(s.help.guides ?? {})) s.help.guides[id] = 'done';
    if (s.help.guides) s.help.guides['first-run'] = 'done';
    if (full) {
      tm.fillAllUnlocked(s, now);
      tm.fillAllPets(s, now);
      tm.setForm(s, 't4:blood:physical', now);
      tm.openTestHogyoku(s, now);
      tm.testRefillSpecial(s);
      s.shared.tradeCoins = 99999;
      s.shared.wanderer.visit = { at: now, runId: 1, tier: 1, stock: [{ itemId: 'w-med-cure', price: 210, sold: false }, { itemId: 'w-calm', price: 80, sold: false }] }; // 우라하라 와 있음
      // 가방 칸마다 물건이 있어야 상세 창·고르기 창을 열어 본다
      for (const kind of ['gear', 'engrave', 'consumable', 'food', 'cosmetic', 'wanderer']) for (const id of tm.testItemIds(kind).slice(0, kind === 'gear' ? 6 : 3)) tm.createTestItem(s, { kind, id, count: kind === 'gear' ? 1 : 2, ...(kind === 'gear' ? { grade: 'legend' } : {}) }, now);
      for (const id of tm.testItemIds('currency')) tm.createTestItem(s, { kind: 'currency', id, count: 99999 }, now);
    }
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
  }, kind);
  return `?test=${kind === 'full' ? 1 : 0}`;
}

/** 탭 목록 (맨 위 창 또는 LCD): 이름 = 글자 */
function tabsInPage() {
  const layers = [...document.querySelectorAll('[data-dev-layer]')].filter((e) => !e.hasAttribute('data-input-gate'));
  const scope = layers[layers.length - 1] ?? document.querySelector('.bha-lcd');
  if (!scope) return [];
  return [...scope.querySelectorAll('[role="tab"]')].filter((e) => e.getClientRects().length > 0 && !e.disabled && e.getAttribute('aria-disabled') !== 'true')
    .map((e) => (e.getAttribute('aria-label') || e.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 24)).filter(Boolean);
}
function clickTabInPage(label) {
  const layers = [...document.querySelectorAll('[data-dev-layer]')].filter((e) => !e.hasAttribute('data-input-gate'));
  const scope = layers[layers.length - 1] ?? document.querySelector('.bha-lcd');
  const t = [...scope.querySelectorAll('[role="tab"]')].find((e) => (e.getAttribute('aria-label') || e.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 24) === label);
  if (!t) return false;
  t.click();
  return true;
}

module.exports = { sigInPage, candidatesInPage, clickByKeyInPage, tabsInPage, clickTabInPage, seedSave, SKIP };

if (require.main === module) (async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const result = { rows: [], errors: [], states: 0 };
  const WORKERS = Number(process.env.BACK_AUDIT_WORKERS || 3);
  for (const kind of (process.env.BACK_AUDIT_SAVES || 'full,normal').split(',')) {
    // BACK_AUDIT_ROOT = 시작 경로(JSON: {k:후보 키} | {t:탭 이름} | {s:CSS 선택자}, 예 [{"s":"[data-dock=more]"},{"s":".bha-homedock__tray button:has-text('테스트')"}]) — 한 갈래만 다시 볼 때
    const root = process.env.BACK_AUDIT_ROOT ? JSON.parse(process.env.BACK_AUDIT_ROOT) : [];
    const queue = [{ route: root, name: root.length ? `방 > ${root.map((r) => r.t ?? r.s ?? r.k.split('|').pop() ?? r.k).join(' > ')}` : '방' }];
    const done = new Set();
    let budget = Number(process.env.BACK_AUDIT_STATES || 400);
    let busy = 0;
    const worker = async () => {
      const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
      page.on('pageerror', (e) => result.errors.push(`${kind}: ${e.message}`));
      const sig = () => page.evaluate(sigInPage);
      const settle = (ms = 600) => wait(ms);
      const dismiss = async () => {
        for (let i = 0; i < 5; i++) {
          const b = page.locator('.bha-lcd [data-dev-layer] button').filter({ hasText: /^(확인|닫기|건너뛰기|나중에|계속)$/ }).first();
          if (!(await b.count())) break;
          await b.click({ timeout: 600 }).catch(() => {});
          await wait(250);
        }
      };
      const q = await seedSave(page, srv.url, kind);
      const home = async () => {
        await page.goto(`${srv.url}${q}`);
        await page.getByRole('button', { name: '이어하기' }).first().click({ timeout: 6000 }).catch(() => {});
        await page.waitForFunction(() => document.documentElement.dataset.bhaNav === 'room', null, { timeout: 8000 }).catch(() => {});
        await wait(900);
        await dismiss();
        await page.mouse.move(1, 1); // 마우스가 ⓘ 위에 남아 '올림 설명'이 열린 채 시작하지 않게
        // BACK_AUDIT_TAMAGO=1: 다마고치 모드를 켠 채로 (C.669 — 모드 중에도 ◀ = 화면 뒤로)
        if (process.env.BACK_AUDIT_TAMAGO && !(await page.evaluate(() => document.documentElement.classList.contains('bha-tama-on')))) {
          await page.keyboard.press('KeyB');
          await page.waitForFunction(() => document.documentElement.classList.contains('bha-tama-on'), null, { timeout: 4000 }).catch(() => result.errors.push(`${kind}: 다마고치 모드 안 켜짐`));
          await wait(900);
        }
      };
      /** 경로(단계 목록)를 따라 다시 연다. 단계 = {k:키} 누름 | {t:탭 이름} */
      const reach = async (route) => {
        await home();
        for (const st of route) {
          const ok = st.s ? await page.locator(st.s).first().click({ timeout: 3000 }).then(() => true, () => false) : st.t ? await page.evaluate(clickTabInPage, st.t) : await page.evaluate(clickByKeyInPage, st.k);
          if (!ok) return false;
          await settle(st.t ? 500 : 900);
        }
        return true;
      };
      let armed = null;
      const press = async (how) => {
        const hit = page.locator('.bha-tama__hit[data-hit="back"]:not([hidden])');
        if (how === 'back' && (await hit.count())) await hit.first().click({ timeout: 2000 }); // 그림 기기를 입은 다마고치 모드 = 그림 위 누름 영역
        else if (how === 'back') await page.locator('.bha-dev__btn--back').first().click({ timeout: 2000 }).catch(async () => {
          // 기기 ◀ 가 다른 것에 가려 눌리지 않으면 그것도 실패다 — 표에 남기고 강제로 누른다
          result.errors.push(`${kind}: ◀ 버튼이 가려짐 @ ${await page.evaluate(() => document.documentElement.dataset.bhaNav)}`);
          await page.locator('.bha-dev__btn--back').first().click({ force: true, timeout: 2000 }).catch(() => {});
        });
        else if (how === 'esc') await page.keyboard.press('Escape');
        else if (how === 'bksp') await page.keyboard.press('Backspace');
        else {
          armed = await page.evaluate(() => !!history.state?.bhaTrap);
          await page.evaluate(() => history.back());
        }
        await settle(how === 'pop' ? 1100 : 650);
      };
      while (true) {
        const st = queue.shift();
        if (!st) {
          if (busy === 0) break;
          await wait(500);
          continue;
        }
        if (budget-- <= 0) break;
        busy++;
        try {
          if (!(await reach(st.route))) { result.errors.push(`${kind}: 경로 못 감 ${st.name}`); continue; }
          const S = await sig();
          const tabNow = await page.evaluate(() => { const l = [...document.querySelectorAll('[data-dev-layer]')]; const sc = l[l.length - 1] ?? document.querySelector('.bha-lcd'); return sc?.querySelector('[role="tab"][aria-selected="true"]')?.textContent?.trim() ?? ''; });
          const id = `${S.nav}#${S.layers}#${S.top}#${S.subBack.join(',')}#${S.expanded}#${S.unreg}#${tabNow}`;
          if (done.has(id)) continue;
          done.add(id);
          result.states++;
          // 탭: 처음 본 상태의 다른 탭들을 각각 상태로 넣는다 (탭 누름 자체는 뒤로 검사 대상이 아님 — 같은 화면 안 이동)
          for (const t of await page.evaluate(tabsInPage)) if (t !== tabNow && !st.route.some((r) => r.t === t)) queue.push({ route: [...st.route, { t }], name: `${st.name} [${t}]` });
          const cands = (await page.evaluate(candidatesInPage, SKIP.source)).slice(0, MAX_PER_STATE);
          console.log(`[${kind}] ${st.name} — ${show(S)} 후보 ${cands.length}`);
          let dirty = false;
          for (const c of cands) {
            if (dirty || !same(await sig(), S)) { if (!(await reach(st.route))) break; dirty = false; }
            if (!(await page.evaluate(clickByKeyInPage, c.key))) continue;
            await settle();
            const D = await sig();
            if (same(D, S) || !deeper(S, D)) { if (!same(D, S)) dirty = true; continue; }
            const name = `${st.name} > ${c.label}`;
            const lockedTop = /!$/.test(D.nav);
            for (const how of KEYS) {
              if (how !== KEYS[0]) {
                if (!same(await sig(), S) && !(await reach(st.route))) break;
                await page.evaluate(clickByKeyInPage, c.key);
                await settle();
                if (!same(await sig(), D)) continue;
              }
              await press(how);
              const A = await sig();
              let verdict = same(A, S) ? 'ok' : 'FAIL';
              // 펼친 줄(독 먹이·소모품·더보기)을 연 채 다른 화면으로 갔다 돌아오면 줄은 닫혀 있다 — 펼침만 다르면 통과
              if (verdict === 'FAIL' && S.expanded > 0 && A.expanded === 0 && same({ ...A, expanded: S.expanded }, S)) verdict = 'ok(펼침 닫힘)';
              if (verdict === 'FAIL' && EXPECT.some(([l, n]) => l.test(c.label) && n.test(A.nav) && A.layers === 0)) verdict = 'ok(규칙)';
              // 잠긴 화면(전투·원정·결과): 뒤로 = 일시정지·확인 창·[확인]류 — 창이 열리거나 화면이 바뀌면 통과 (GDD 14-4)
              if (verdict === 'FAIL' && lockedTop && !same(A, D)) verdict = 'ok(잠김)'; // 일시정지가 열림 · 연출이 넘어감 · 결과로 감
              result.rows.push({ save: kind, path: name, opened: show(D), key: how, after: show(A), expect: show(S), verdict, toast: A.toast, ...(how === 'pop' ? { armed } : {}) });
              if (verdict === 'FAIL') console.log(`  ✗ ${how} ${name}: 열림 ${show(D)} → 뒤로 뒤 ${show(A)} (기대 ${show(S)})${A.toast ? ` 안내 '${A.toast}'` : ''}${how === 'pop' ? ` 덫 ${armed}` : ''}`);
              dirty = !same(A, S);
            }
            if (st.route.filter((r) => r.k).length < 3 && !lockedTop) queue.push({ route: [...st.route, { k: c.key }], name });
          }
        } catch (e) {
          result.errors.push(`${kind}: ${st.name}: ${String(e.message).split('\n')[0]}`);
        } finally {
          busy--;
        }
      }
      await page.close();
    };
    await Promise.all(Array.from({ length: WORKERS }, () => worker()));
  }
  await browser.close();
  srv.stop?.();
  const fails = result.rows.filter((r) => r.verdict === 'FAIL');
  fs.writeFileSync(path.join(OUT, 'back-audit.json'), JSON.stringify({ ...result, fails: fails.length, checks: result.rows.length }, null, 1));
  console.log(`\n상태 ${result.states} · 검사 ${result.rows.length} · 실패 ${fails.length} · 오류 ${result.errors.length}`);
  for (const f of fails) console.log(`FAIL [${f.save}] ${f.key} ${f.path}\n   열림 ${f.opened}\n   뒤 ${f.after}\n   기대 ${f.expect}${f.toast ? `\n   안내 ${f.toast}` : ''}`);
  for (const e of result.errors.slice(0, 40)) console.log('ERR', e);
  process.exit(0);
})();
