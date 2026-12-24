// C.979 화면 증명용 테스트 세이브: 브라우저 저장소에 넣을 { 열쇠: 글 } 을 JSON 으로 찍는다 (빌드한 게임에는 모듈 주소가 없어 밖에서 만든다)
import { newTestSave, setForm, testClearChapters, testStorage } from '../src/engine/testMode';
import { touchSlot, writeSlotSave } from '../src/saveSlots';

const all: Record<string, string> = {};
const mem = { getItem: (k: string) => all[k] ?? null, setItem: (k: string, v: string) => void (all[k] = v), removeItem: (k: string) => void delete all[k], key: (i: number) => Object.keys(all)[i] ?? null, get length() { return Object.keys(all).length; }, clear: () => undefined } as Storage;
const store = testStorage(mem);
const now = Date.now();
const s = newTestSave('hollow', now);
s.name = '시험';
s.gender = 'male';
s.help.tutorialSeen = true;
setForm(s, 't4:blood:physical', now);
testClearChapters(s, 2);
for (const g of Object.keys(s.help.guides)) (s.help.guides as Record<string, string>)[g] = 'done';
writeSlotSave(store, s, 1);
touchSlot(store, 1, now);
console.log(`SAVE${JSON.stringify(all)}`);
