// C.1001 (GDD 8-7): 진화체 고유 블록 새 이름 — 두 종족 27몸 전부에 이름·한자·뜻이 있고 중복·빈 이름 없음, 옛 이름이 화면 글(src/data)에 남지 않음, 뜻 한자가 모두 게임 글꼴에 있음
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { FORM_TABLE, physElementOf } from '../src/data/evolution';
import { FACTIONS } from '../src/data/factions';
import { blockDisplayName, formBlockGloss, formMainTraitId } from '../src/engine/evolution/formBlock';
import { blockGlossText } from '../src/ui/blockArt';

const FORMS = FORM_TABLE.filter((f) => f.tier === 4 && !f.retired);
const OLD = ['밤울음 탄', '칠성 사현', '계단 물기', '천평 베기', '안개 잔상', '장마 일섬', '창꼬치 이빨', '백랑 가르기', '꾀는 불빛', '석양 불꽃', '숯불 물기', '불칼 베기', '성벽 부수기', '굳은 장벽', '등껍질 반사', '태산 내려베기',
  '폭풍 자기장', '운뢰 일섬', '질주 송곳니', '비전 섬광', '맹독 송곳니', '칠보 독침', '늪 되받기', '진흙 가르기', '화명 송곳니', '화륜 베기', '지친 할퀴기', '헛손질', '새벽 물기', '환혼 베기', '광란 할퀴기', '아귀 주먹', '달빛 탄',
  '한매 꽃잎', '잔잔한 탄', '명경 일섬', '사냥 할퀴기', '표식 주먹', '바위 자세', '암반 베기', '암반 자세', '피 튀기기', '혈참', '잔불 할퀴기', '잔불 베기', '잔불!', '물결 가르기', '물결 베기', '물결!', '전광 발톱', '전광 일섬', '전광!',
  '기합 일격', '기합!', '넉백!', '칠색 일섬', '적막 블록', '낙화 블록'];
const files = (d: string): string[] => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? files(p) : p.endsWith('.json') ? [p] : []; });
/** 데이터 속 화면 글 — '_' 로 시작하는 메모 칸은 뺀다 */
const texts = (v: unknown): string[] => (typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.entries(v).flatMap(([k, x]) => (k.startsWith('_') ? [] : texts(x))) : []);

describe('고유 블록 새 이름', () => {
  for (const f of FACTIONS) {
    it(`${f.id}: 27몸 전부 이름·한자·뜻 있음, 이름 중복 없음, 설명식 이름 없음`, () => {
      const names = FORMS.map((x) => blockDisplayName(f.id, formMainTraitId(x.id, f.id)!, x.id));
      expect(names).toHaveLength(27);
      expect(new Set(names).size).toBe(27);
      for (const [i, x] of FORMS.entries()) {
        const id = formMainTraitId(x.id, f.id)!, g = formBlockGloss(x.id, f.id, id);
        expect(names[i]!.trim(), x.id).toBeTruthy();
        expect(OLD, x.id).not.toContain(names[i]);
        expect(names[i], x.id).not.toMatch(/발톱|할퀴기|물기|베기|주먹/);
        expect(g!.ruby, x.id).toMatch(/^[一-鿿]+$/);
        expect(g!.meaning.trim(), x.id).toBeTruthy();
        expect(blockGlossText(f, id, x.id)).toBe(`${g!.ruby} · ${g!.meaning}`);
      }
      // 고유 블록이 아닌 블록·진화 전 몸에는 뜻 줄이 없다
      expect(blockGlossText(f, 't-water-a', null)).toBe('');
      expect(blockGlossText(f, 't-water-a', 't4:fire:physical')).toBe('');
    });
    it(`${f.id}: 물공 블록 발동 글자 = 블록 이름`, () => {
      for (const x of FORMS.filter((y) => y.label.category === 'physical')) {
        const d = physElementOf(x.label.elements[0]!);
        if (!d || !x.id.startsWith('t4:')) continue;
        expect(d.block.proc[f.id]).toBe(`${blockDisplayName(f.id, formMainTraitId(x.id, f.id)!, x.id)}!`);
      }
    });
  }
  it('이름 예: 표의 글자 그대로', () => {
    const n = (fid: string, id: string) => blockDisplayName(fid, formMainTraitId(id, fid)!, id);
    expect([n('hollow', 't4:thunder:physical'), n('hollow', 't4:fire:mixed'), n('hollow', 'h4:void'), n('hollow', 'h4:complete')]).toEqual(['알레테오', '콜미요 아르디엔테', '실렌시오', '콜미요 이리스']);
    expect([n('shinigami', 't4:thunder:physical'), n('shinigami', 't4:poison:special'), n('shinigami', 'h4:void'), n('shinigami', 'h4:complete')]).toEqual(['쌍영뇌격', '칠보절명', '낙화무흔', '사색윤광']);
  });
  it('옛 이름이 화면 글에 남지 않는다', () => {
    const left: string[] = [];
    for (const p of files('src/data')) for (const s of texts(JSON.parse(readFileSync(p, 'utf8')))) for (const o of OLD) if (s.includes(o)) left.push(`${p}: ${o}`);
    // 뜻 줄의 '무지개 송곳니'(虹牙)는 새 표의 뜻이라 목록에 없다
    expect(left).toEqual([]);
  });
  it('뜻 한자가 모두 갈무리11 서브셋에 있다', () => {
    const have = new Set([...readFileSync('src/ui/bha/fonts/galmuri11-hanja.chars.txt', 'utf8')]);
    const miss = FACTIONS.flatMap((f) => FORMS.flatMap((x) => [...formBlockGloss(x.id, f.id, formMainTraitId(x.id, f.id)!)!.ruby])).filter((c) => !have.has(c));
    expect(miss).toEqual([]);
  });
});
