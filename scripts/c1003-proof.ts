// C.1003 proof (GDD 9-1·17-5): 툴에서 옵션 넣고·빼고·옮기고·되돌리기 → 해보기 게임의 장비 상세·전투 → 가짜 GitHub 에 반영. 칭호·펫·진화체도 하나씩. 진짜 저장소에는 아무것도 올리지 않는다
// 실행: npm run build && npx vite preview --port 4399 & npx vite-node scripts/c1003-proof.ts
import assert from 'node:assert';
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { emptyPatch, parsePatch, printPatch, PATCH_PATH } from '../src/config/patch/core';
import { equipGear, grantGear, rollGear } from '../src/engine/gear';
import { fillAllPets, newTestSave, setForm, testClearChapters, testStorage } from '../src/engine/testMode';
import { touchSlot, writeSlotSave } from '../src/saveSlots';
import { wearTitle } from '../src/titleWear';
import { fakeGitHub } from '../tests/helpers/fakeGitHub';

const { chromium } = createRequire(import.meta.url)('playwright');
type Page = any; // eslint-disable-line
const URL0 = process.env.URL0 ?? 'http://localhost:4399/';
const OUT = process.env.OUT ?? 'docs/captures/c1003';
mkdirSync(OUT, { recursive: true });
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const FORM = 't4:blood:physical';
const TITLE = 'hidden-rank-1';

/** 왕건을 낀 · 칭호를 단 · 펫을 데리고 있는 테스트 세이브 */
function makeSave(): Record<string, string> {
  const all: Record<string, string> = {};
  const mem = { getItem: (k: string) => all[k] ?? null, setItem: (k: string, v: string) => void (all[k] = v), removeItem: (k: string) => void delete all[k], key: (i: number) => Object.keys(all)[i] ?? null, get length() { return Object.keys(all).length; }, clear: () => undefined } as Storage;
  const now = Date.now();
  const s = newTestSave('hollow', now);
  s.name = '시험';
  s.gender = 'male';
  s.help.tutorialSeen = true;
  setForm(s, FORM, now);
  testClearChapters(s, 2);
  fillAllPets(s, now);
  s.shared.pets.active = 'pet-gold';
  for (const g of Object.keys(s.help.guides)) (s.help.guides as Record<string, string>)[g] = 'done';
  const it = grantGear(s.shared.gear, rollGear({ grade: 'legendary', star: 4, legend: 'lg-ouken', kind: 'armor' }, () => 0.5), now)!;
  equipGear(s.shared.gear, it.uid);
  if (!s.titles.some((t) => t.titleId === TITLE)) s.titles.push({ titleId: TITLE, at: now, trigger: 'test', snapshot: {}, seen: true } as never);
  assert(wearTitle(s, TITLE), '칭호를 달았다');
  const store = testStorage(mem);
  writeSlotSave(store, s, 1);
  touchSlot(store, 1, now);
  return all;
}
const save = makeSave();

/** 창·단추가 화면 안에 있고, 보이는 단추가 모두 40px 이상인가 */
const fits = (p: Page, sel: string): Promise<{ inside: boolean; small: string[]; box: number[] }> => p.evaluate((q: string) => {
  const d = document.querySelector(q)!;
  const r = d.getBoundingClientRect();
  const small = [...d.querySelectorAll('button, input, select')].filter((b) => { const x = b.getBoundingClientRect(); return x.width > 0 && (x.height < 39.5 || x.width < 39.5); }).map((b) => `${b.textContent || (b as HTMLInputElement).ariaLabel} ${Math.round(b.getBoundingClientRect().width)}×${Math.round(b.getBoundingClientRect().height)}`);
  return { inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, small, box: [r.left, r.top, r.right, r.bottom].map(Math.round) };
}, sel);

async function openItem(tool: Page, find: string, id: string): Promise<void> {
  const back = tool.locator('.bha-pt-back');
  if (await back.isVisible()) await back.click();
  await tool.locator('.bha-pt-search').fill(find);
  await wait(350);
  await tool.locator(`[data-item="${id}"]`).first().click();
  await tool.locator('.bha-pt-fx').waitFor();
}
const lines = (tool: Page): Promise<string[]> => tool.locator('.bha-pt-fxrow .bha-pt-fxline').evaluateAll((n: Element[]) => n.map((x) => x.firstChild!.textContent!));
async function pick(tool: Page, group: string, detail: string | null, shot?: (n: string) => Promise<void>): Promise<void> {
  await tool.getByRole('button', { name: '옵션 추가', exact: true }).click();
  const box = tool.locator('.bha-pt-fxpick');
  const ok = async (): Promise<void> => { const f = await fits(tool, '.bha-pt-fxpick'); assert(f.inside, `창이 화면 밖 ${f.box}`); assert.deepEqual(f.small, []); };
  assert.deepEqual((await box.locator('.bha-pt-fxopt b').allTextContents()).slice(0, 3), ['스탯 증가', '속도 증가', '회복']);
  await ok();
  await shot?.('kinds');
  await box.locator('.bha-pt-fxopt').filter({ has: tool.locator('b', { hasText: new RegExp(`^${group}$`) }) }).click();
  if (detail) {
    await ok();
    await shot?.('details');
    await box.locator('.bha-pt-fxopt').filter({ has: tool.locator('b', { hasText: new RegExp(`^${detail}$`) }) }).click();
  }
  await ok();
  await shot?.('numbers');
}
const putIn = (tool: Page): Promise<void> => tool.getByRole('button', { name: '이 옵션 넣기' }).click();

async function run(browser: Page, phone: boolean): Promise<void> {
  const name = phone ? '폰 가로' : 'PC';
  const ctx = await browser.newContext({ viewport: phone ? { width: 844, height: 390 } : { width: 1280, height: 760 }, isMobile: phone, hasTouch: phone, deviceScaleFactor: 2 });
  await ctx.addInitScript((s: Record<string, string>) => { if (!location.protocol.startsWith('http')) return; if (!localStorage.getItem('__seed')) { for (const k in s) localStorage.setItem(k, s[k]!); localStorage.setItem('__seed', '1'); } }, save);
  const hub = fakeGitHub({ [PATCH_PATH]: printPatch(emptyPatch()), 'src/config/patch/layout.json': readFileSync('src/config/patch/layout.json', 'utf8') }, { runs: [{ status: 'in_progress', conclusion: null }] });
  await ctx.route('https://api.github.com/**', async (route: any) => { // eslint-disable-line
    const r = route.request();
    const x = await hub.f(r.url(), { method: r.method(), headers: { Authorization: r.headers().authorization ?? '' }, ...(r.postData() ? { body: r.postData() } : {}) });
    await route.fulfill({ status: x.status, json: await x.json() });
  });
  const errors: string[] = [];
  ctx.on('page', (p: Page) => p.on('pageerror', (e: Error) => errors.push(e.message)));
  const tool = await ctx.newPage();
  const shot = async (n: string): Promise<void> => { await wait(120); await tool.screenshot({ path: `${OUT}/${n}.png` }); };
  await tool.goto(`${URL0}tools/#values`);
  await tool.locator('.bha-pt-search').waitFor();

  // 1) 왕건: 지능 +10% 넣기
  await openItem(tool, '왕건', 'gear:lg-ouken');
  const start = await lines(tool);
  await pick(tool, '스탯 증가', '지능', async (n) => { if (!phone && n === 'kinds') await shot('1-pc-kinds'); if (phone && n === 'details') await shot('5-phone-details'); if (phone && n === 'numbers') await shot('6-phone-numbers'); });
  await tool.locator('.bha-pt-fxpick .bha-pt-fxnum').fill('10');
  assert.equal(await tool.locator('.bha-pt-fxsay').innerText(), '지능 +10%');
  await putIn(tool);
  assert.deepEqual(await lines(tool), [...start, '지능 +10%']);
  // 2) 강공격 옵션 빼기 → 바로 되돌리기 → 다시 빼기
  const row = (i: number): Page => tool.locator('.bha-pt-fxrow').nth(i);
  await row(1).getByRole('button', { name: /빼기$/ }).click();
  assert.equal((await lines(tool)).length, 2);
  await tool.locator('.bha-pt-fxgone').getByRole('button', { name: '되돌리기' }).click();
  assert.deepEqual(await lines(tool), [...start, '지능 +10%']);
  await row(1).getByRole('button', { name: /빼기$/ }).click();
  // 3) 순서 바꾸기 → 위 막대의 [되돌리기] → 다시
  await row(1).getByRole('button', { name: '위로' }).click();
  assert.deepEqual(await lines(tool), ['지능 +10%', start[0]]);
  await tool.locator('[data-undo]').click();
  assert.deepEqual(await lines(tool), [start[0], '지능 +10%']);
  await row(1).getByRole('button', { name: '위로' }).click();
  // 4) 종류 바꾸기 (수치는 이어진다) → 되돌리기, 새 회복 넣기
  await row(1).locator('.bha-pt-fxkind').click();
  await tool.locator('.bha-pt-fxpick .bha-pt-fxopt').filter({ hasText: '정신력' }).click();
  assert.deepEqual(await lines(tool), ['지능 +10%', '정신력 +25%']);
  await tool.locator('[data-undo]').click();
  if (!phone) {
    // 찾기 + 키보드만으로: 회복 → 아래 화살표 → Enter → Enter
    await tool.getByRole('button', { name: '옵션 추가', exact: true }).focus();
    await tool.keyboard.press('Enter');
    await tool.keyboard.type('시간마다');
    await tool.keyboard.press('Enter');
    await tool.keyboard.press('Escape'); // 한 단계 뒤로
    assert.equal(await tool.locator('.bha-pt-fxfind').count(), 1);
    await tool.keyboard.type('초마다');
    await tool.keyboard.press('ArrowDown');
    await tool.keyboard.press('Enter');
    await tool.keyboard.press('Enter');
    await tool.keyboard.press('Escape');
  } else {
    await pick(tool, '회복', '시간마다 회복');
    await putIn(tool);
  }
  assert.deepEqual(await lines(tool), ['지능 +10%', start[0], '5초마다 체력 1% 회복']);
  // 하나 더 넣으면 '이미 있음', 너무 센 값은 노란 경고
  await pick(tool, '스탯 증가', '지능');
  await tool.locator('.bha-pt-fxpick .bha-pt-fxnum').fill('200');
  const said = await tool.locator('.bha-pt-fxpick').innerText();
  assert.match(said, /이미 있음 — 더해집니다/);
  assert.match(said, /세 배를 넘습니다/);
  await tool.getByRole('button', { name: '닫기' }).click();
  assert.equal(await tool.locator('.bha-pt-fxpick').count(), 0);
  const c = await fits(tool, '.bha-pt-fx');
  assert.deepEqual(c.small, []);
  await tool.locator('.bha-pt-fx').scrollIntoViewIfNeeded();
  if (phone) await tool.locator('.bha-pt-fxrow').first().evaluate((n: Element) => n.scrollIntoView({ block: 'center' }));
  await tool.waitForFunction(() => !document.querySelector('.bha-pt-toast'));
  await shot(phone ? '7-phone-card' : '2-pc-card');

  // 5) 칭호 · 펫 · 진화체 하나씩
  const other: [string, string, string, string | null, string][] = [['title', '', `title:${TITLE}`, '치명타 확률', '치명'], ['pet', '', 'pet:pet-gold', '공격속도', '속도 증가'], ['form', '', `form:${FORM}`, '항상', '피해 증가']];
  for (const [cat, , id, det, group] of other) {
    const back = tool.locator('.bha-pt-back');
    if (await back.isVisible()) await back.click();
    await tool.locator('.bha-pt-search').fill('');
    await tool.locator('.bha-pt-cat').filter({ hasText: { title: '칭호', pet: '펫', form: '진화체' }[cat]! }).first().click();
    await wait(200);
    await tool.locator(`[data-item="${id}"]`).click();
    const before = await lines(tool);
    await pick(tool, group, det);
    await putIn(tool);
    assert.equal((await lines(tool)).length, before.length + 1, id);
  }

  // 6) 해보기 게임: 장비 상세 · 전투
  const [game] = await Promise.all([ctx.waitForEvent('page'), tool.getByRole('button', { name: '내 게임에서 해보기' }).click()]);
  await game.waitForLoadState();
  await wait(2000);
  await game.getByRole('button', { name: '이어하기' }).click();
  await wait(2200);
  for (let i = 0; i < 4; i++) await game.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 250 }).catch(() => {});
  await openOuken(game);
  const detail = (await game.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ');
  assert.match(detail, /지능 \+10%/);
  assert.match(detail, /5초마다 체력 1% 회복/);
  assert.doesNotMatch(detail, /적 강공격 피해 −50%/);
  if (!phone) await game.screenshot({ path: `${OUT}/3-try-gear.png` });
  const fx = await fight(game);
  assert.deepEqual(fx.tickHeal, [{ seconds: 5, heal: 0.01 }]);
  assert.equal(fx.heavyTaken, 0);
  assert(fx.dealt > 0.1, `칭호 10% + 진화체 (${fx.dealt})`);
  assert(fx.attackSpeed > 0, '펫');
  assert(fx.heals > 0, '회복이 실제로 터졌다');
  if (phone) await game.screenshot({ path: `${OUT}/8-phone-fight.png` });

  // 7) 게임에 반영 (가짜 GitHub)
  await tool.bringToFront();
  await tool.evaluate(() => { location.hash = 'publish'; });
  await wait(500);
  const pub = (await tool.locator('.bha-pt-changes').innerText()).replace(/\s+/g, ' ');
  assert.match(pub, /왕건 — 옵션/);
  assert.match(pub, /뺌: 적 강공격 피해 −50%/);
  assert.match(pub, /넣음: 지능 \+10%/);
  await tool.evaluate(() => localStorage.setItem('bha-studio-gh-token', 'github_pat_FAKE'));
  await tool.reload();
  await tool.locator('.bha-pt-changes').waitFor();
  if (!phone) await shot('4-pc-publish');
  const up = tool.locator('.bha-pt-panel button.bha-btn--primary').filter({ hasText: /올리기|반영/ }).first();
  await up.click();
  for (let i = 0; i < 100 && hub.text(PATCH_PATH) === printPatch(emptyPatch()); i++) {
    await wait(300);
    if (i === 60) console.log((await tool.locator('body').innerText()).slice(0, 900));
    const y = tool.locator('dialog.bha-pt-dialog button.bha-btn--primary');
    if (await y.count()) await y.first().click().catch(() => {});
  }
  const sent = parsePatch(hub.text(PATCH_PATH)!);
  assert.deepEqual(sent.values['data/gear/gear#legends/@lg-ouken/unique']!.v, [{ kind: 'stat', stat: 'int', pct: 10 }, { kind: 'stat', stat: 'def', pct: 25 }, { kind: 'tickHeal', seconds: 5, heal: 1 }]);
  assert.equal(Object.keys(sent.values).length, 4);
  assert(!JSON.stringify([hub.text(PATCH_PATH), hub.messages]).includes('FAKE'));
  assert.deepEqual(errors, []);
  console.log(name, '통과', { fx, message: Object.values(hub.messages)[0], pub: pub.slice(0, 260) });
  await ctx.close();
}

async function openOuken(p: Page): Promise<void> {
  await p.getByRole('button', { name: /^장비/ }).first().click({ timeout: 4000 }).catch(async () => {
    await p.getByRole('button', { name: /가방/ }).first().click({ timeout: 4000 });
  });
  await wait(900);
  // 오른쪽 목록의 왕건 = 첫 누름은 고르기, 다시 누르면 상세 창
  for (let i = 0; i < 3 && !(await p.getByText('고유 효과').first().isVisible().catch(() => false)); i++) {
    await p.locator('button[aria-label*="왕건"]').last().click({ timeout: 4000 });
    await wait(500);
  }
}
const tapClose = async (p: Page): Promise<void> => { for (let i = 0; i < 2; i++) { await p.keyboard.press('Escape'); await wait(500); } };
/** 테스트 패널의 [바로 전투]로 진짜 전투 → 전투에 실린 고유 효과와 회복 횟수 */
async function fight(p: Page): Promise<Record<string, any>> { // eslint-disable-line
  await tapClose(p);
  for (let i = 0; i < 4 && !(await p.getByRole('button', { name: /더보기/ }).first().isVisible().catch(() => false)); i++) { await p.keyboard.press('Escape'); await wait(500); }
  await p.getByRole('button', { name: /더보기/ }).first().click({ timeout: 4000 });
  await wait(400);
  await p.getByRole('button', { name: '테스트', exact: true }).first().click({ timeout: 3000 });
  await wait(700);
  await p.locator('.bha-test-page .bha-viewtitle, .bha-test-page [aria-haspopup]').first().click({ timeout: 2000 }).catch(() => {});
  await wait(300);
  await p.getByRole('option', { name: '바로 전투' }).first().click({ timeout: 3000 });
  await wait(600);
  await p.getByRole('button', { name: '전투 들어가기' }).first().click({ timeout: 3000 });
  await wait(800);
  const ok = p.getByRole('button', { name: '확인', exact: true }).filter({ visible: true });
  if (await ok.count()) await ok.last().click({ timeout: 3000 });
  await p.waitForFunction(() => (window as any).__bhaCombat?.tick > 12, null, { timeout: 15000 }); // eslint-disable-line
  await p.evaluate(() => { const s = (window as any).__bhaCombat; s.enemy.maxHp *= 200; s.enemy.hp = s.enemy.maxHp; s.player.maxHp *= 9; s.player.hp = s.player.maxHp / 2; s.params.timeLimitSeconds = 1e6; }); // eslint-disable-line
  await p.waitForFunction(() => (window as any).__bhaCombat.ufx.procs.tickHeal > 0, null, { timeout: 15000 }); // eslint-disable-line
  return p.evaluate(() => { const s = (window as any).__bhaCombat; const u = s.params.unique; return { tickHeal: u.tickHeal, heavyTaken: u.heavyTaken, dealt: u.dealt, attackSpeed: u.attackSpeed, crit: s.params.critChance, heals: s.ufx.procs.tickHeal }; }); // eslint-disable-line
}

const browser = await chromium.launch();
const only = process.env.ONLY;
const done = await Promise.allSettled([only === 'phone' ? null : run(browser, false), only === 'pc' ? null : run(browser, true)]);
await browser.close();
const bad = done.filter((x) => x.status === 'rejected');
for (const b of bad) console.error((b as PromiseRejectedResult).reason);
process.exit(bad.length ? 1 : 0);
