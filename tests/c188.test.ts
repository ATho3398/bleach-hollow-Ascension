// C.188 성별 선택 (GDD 114장): 슬롯마다 남성/여성(기본 남성) · 외형이 갈리는 단계 = 종족 설정 genderLookFromTier · 여성 그림 키 `-f` 없으면 지금 그림 · 런 로그 성별 · 테스트 패널 진화체 이름 shownName
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { activeGender, DEFAULT_GENDER, genderLookNote, parseGender, setActiveGender, usesFemaleLook } from '../src/engine/gender';
import { charArt } from '../src/data/art/manifest';
import { ART_FILES } from '../src/data/art/files';
import { getFaction } from '../src/data/factions';
import { parseFactionConfig } from '../src/engine/faction';
import { migrateSave, newSaveData, MIN_LOADABLE_SAVE_FORMAT, recordExpedition, SAVE_FORMAT_VERSION } from '../src/game';
import { createExpedition } from '../src/engine/expedition';
import { shownName } from '../src/ui/displayName';
import { useLegacyMigrations } from './helpers/legacyGate';
import { uiSource } from './helpers/uiSource';

// C.446: 게임은 형식 87 미만을 열지 않는다(MIN_LOADABLE_SAVE_FORMAT 87) — 이 파일의 옛 형식 마이그레이션 시험 동안만 문턱을 내린다
useLegacyMigrations();

const read = (p: string) => readFileSync(p, 'utf8');

afterEach(() => setActiveGender(null));

describe('성별 값 (114장 1)', () => {
  it('기본 남성, 모르는 값은 남성', () => {
    expect(DEFAULT_GENDER).toBe('male');
    expect(parseGender('female')).toBe('female');
    expect(parseGender('x')).toBe('male');
    expect(parseGender(undefined)).toBe('male');
    setActiveGender('female');
    expect(activeGender()).toBe('female');
    setActiveGender(3);
    expect(activeGender()).toBe('male');
  });
});

describe('외형이 갈리는 단계 = 종족 설정 (114장 2)', () => {
  it('호로 5(아란칼 모습 = 아란칼화를 깬 그림 단계, C.220)·사신 1, 단계 번호는 1부터', () => {
    expect(getFaction('hollow').genderLookFromTier).toBe(4);
    expect(getFaction('hollow').ascension.artTier).toBe(5);
    expect(getFaction('shinigami').genderLookFromTier).toBe(1);
    expect(usesFemaleLook('female', 3, 5)).toBe(false); // 4단계 = 남녀 같음
    expect(usesFemaleLook('female', 4, 5)).toBe(true);
    expect(usesFemaleLook('male', 4, 5)).toBe(false);
    expect(usesFemaleLook('female', 0, 1)).toBe(true);
    expect(usesFemaleLook('female', 4, undefined)).toBe(false);
  });
  it('설정 검사: 1 이상 정수만', () => {
    const base = JSON.parse(read('src/data/factions/hollow.json'));
    expect(() => parseFactionConfig({ ...base, genderLookFromTier: 0 })).toThrow(/genderLookFromTier/);
    expect(() => parseFactionConfig({ ...base, genderLookFromTier: 2.5 })).toThrow(/genderLookFromTier/);
    expect(parseFactionConfig({ ...base, genderLookFromTier: undefined }).genderLookFromTier).toBeUndefined();
  });
  it('코드에 종족 분기 없음', () => {
    for (const p of ['src/engine/gender.ts', 'src/data/art/manifest.ts', 'src/ui/settingsView.ts']) expect(read(p)).not.toMatch(/=== '(hollow|shinigami)'/);
  });
  it('안내 문구는 종족 설정의 단계 이름으로', () => {
    expect(genderLookNote(getFaction('hollow').tierNames, 5, getFaction('hollow').ascension)).toBe('아란칼화 클리어 후부터 모습이 달라집니다.'); // C.407 (GDD 241-C 10): '깬 뒤' → '클리어 후'
    expect(genderLookNote(getFaction('shinigami').tierNames, 1)).toMatch(/^처음부터/);
  });
});

describe('그림 연결 (114장 3): 여성 키 -f 가 있으면 그걸, 없으면 지금 그림', () => {
  const files = ['char-hollow-5.png', 'char-hollow-5-f.png', 'char-hollow-4.png', 'skin-arrwatera.png', 'skin-arrwaterb-f.png'];
  it('진화체 그림: 4단계(바스트로데)부터 여성 = -f (C.606 genderLookFromTier 4), 3단계는 남녀 같음, 남성은 늘 지금 그림', () => {
    expect(charArt('hollow', 4, 'char.hollow', '/', {}, files, null, {}, 'female').src).toBe('/art/char-hollow-5-f.png');
    expect(charArt('hollow', 4, 'char.hollow', '/', {}, files, null, {}, 'male').src).toBe('/art/char-hollow-5.png');
    expect(charArt('hollow', 3, 'char.hollow', '/', {}, ['char-hollow-4.png', 'char-hollow-4-f.png'], null, {}, 'female').src).toBe('/art/char-hollow-4-f.png');
    expect(charArt('hollow', 2, 'char.hollow', '/', {}, ['char-hollow-3.png', 'char-hollow-3-f.png'], null, {}, 'female').src).toBe('/art/char-hollow-3.png');
  });
  it('스킨: 여성 그림이 없으면 같은 스킨의 지금 그림, 스킨 그림도 없으면 진화체 그림', () => {
    expect(charArt('hollow', 4, 'char.hollow', '/', {}, files, 'arrwatera', {}, 'female').src).toBe('/art/skin-arrwatera.png');
    expect(charArt('hollow', 4, 'char.hollow', '/', {}, files, 'arrwaterb', {}, 'female').src).toBe('/art/skin-arrwaterb-f.png');
    expect(charArt('hollow', 4, 'char.hollow', '/', {}, files, 'arrfirea', {}, 'female').src).toBe('/art/char-hollow-5-f.png');
  });
  it('기본값은 지금 열린 슬롯의 성별', () => {
    setActiveGender('female');
    expect(charArt('hollow', 4, 'char.hollow', '/', {}, files).src).toBe('/art/char-hollow-5-f.png');
  });
  it('지금 빌드: 한 장 여성 그림(-f 파일)은 없고, 여성 외형은 종이인형 -f (C.189, GDD 115장) — 호로 바스트로데(4단계) 전은 남녀 같다', () => {
    expect(ART_FILES.some((f) => /-f\.(png|webp)$|-f\//.test(f))).toBe(false);
    const art = (fid: string, t: number, g: 'male' | 'female') => charArt(fid, t, getFaction(fid).room?.characterArt ?? '', '/', undefined, ART_FILES, null, undefined, g);
    expect(art('hollow', 0, 'female')).toEqual(art('hollow', 0, 'male'));
    expect(art('hollow', 2, 'female')).toEqual(art('hollow', 2, 'male'));
    for (const [fid, t, look] of [['hollow', 3, 'arrancar-base'], ['hollow', 4, 'arrancar-base'], ['shinigami', 0, 'shinigami-soul'], ['shinigami', 1, 'shinigami-student'], ['shinigami', 2, 'shinigami-base']] as const) {
      expect(art(fid, t, 'male').rig?.look, `${fid}${t}`).toBe(look);
      expect(art(fid, t, 'female').rig?.look, `${fid}${t}`).toBe(`${look}-f`);
      expect(art(fid, t, 'female').src).toBe(`/art/rig/humanoid/still/${look}-f.png`);
    }
  });
});

describe('세이브 (114장 4, 61장: 마이그레이션 없음)', () => {
  it('형식·문턱 52, 새 세이브 남성, 저장·불러오기로 남고 깨진 값은 남성', () => {
    expect(SAVE_FORMAT_VERSION).toBeGreaterThanOrEqual(63); // C.326 이름
    expect(MIN_LOADABLE_SAVE_FORMAT).toBe(87); // C.226 · C.225 · C.220 · C.223 · C.213 · C.198: 문턱 54 고정(123장 6) // C.195
    const s = newSaveData('hollow');
    expect(s.gender).toBe('male');
    s.gender = 'female';
    expect(migrateSave(JSON.parse(JSON.stringify(s)))!.gender).toBe('female');
    expect(migrateSave({ ...JSON.parse(JSON.stringify(s)), gender: 'x' })!.gender).toBe('male');
  });
  it('런 로그 원정 기록에 성별', () => {
    expect(read('src/engine/runLog.ts')).toContain('gender?: Gender;');
    // C.509 (점검B 6): 소스 글자 대신 실제 원정 정산 기록을 본다
    const s = newSaveData('shinigami', 1);
    s.gender = 'female';
    const exp = createExpedition({ factionId: s.factionId, seed: 7, hunger: 20, condition: 80, deck: [], build: s.build, evolution: s.evolution });
    Object.assign(exp, { phase: 'ended', outcome: 'returned', endReason: 'returned', lapsCompleted: 1 });
    recordExpedition(s, exp, 1000);
    expect(s.runLog.runs.at(-1)!.gender).toBe('female');
  });
});

describe('설정 화면 · 테스트 패널', () => {
  it('성별은 설정 > 기타 [이름·성별 바꾸기] (C.326 GDD 199장 7 — 화면 탭 성별 줄에서 옮김), 체크 자리 고정', () => {
    const v = read('src/ui/settingsView.ts');
    expect(v).toContain("idBtn.dataset.set = 'identity';");
    expect(v).toContain('b.replaceChildren(icon(\'i-check\'), label(v));');
    expect(read('src/ui/bha/components/v2-shared.css')).toContain('.bha-settings__choices .bha-btn[aria-pressed="false"] .bha-icon { visibility: hidden; }'); // C.296 공용
    expect(uiSource('app')).toContain('setActiveGender(save?.gender);');
  });
  it('테스트 패널 진화체 이름은 shownName (밑줄 없음)', () => {
    expect(shownName('아란칼_노멀_조')).toBe('아란칼 노멀 조');
    const t = read('src/ui/testModePanel.ts');
    expect(t).not.toMatch(/[^(]formName\(form, fid\)/);
    expect(t).toContain('shownName(formName(form, fid))');
  });
});
