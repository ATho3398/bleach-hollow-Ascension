# ★ 2026-12-21 세션 교체 인수인계 (옛 세션 session_01YVaigGhDfgc2J3AHK6JUSq → 다음 종이인형 세션)

**먼저 할 일 — 브랜치 정리**: main 이 통째로 다시 써져(2026-12, C.929·GDD v6.646 무렵) 옛 작업 브랜치 `claude/funny-feynman-18tks6`(f7023050)과 **역사가 이어지지 않는다**(`git merge` = unrelated histories). 옛 브랜치에 강제 푸시하지 말고, 새 세션 브랜치를 **origin/main 에서 새로** 만든 뒤 아래 커밋만 차례로 cherry-pick 한다(충돌 나면 main 쪽 구조를 따르고 내용만 옮김. '편집기 올린 커밋 표시' 커밋은 옮기지 말고, 편집기를 다시 올린 뒤 `mark_editor.py` 를 새로 돌린다):
1. `edbd96ce` 무월 쓰러짐 숨 느리게(downIdle 1.28 → 2.6초) — 115-A 169
2. `2641443d` 무월 특수1 편집기 고정(칼 든 아래팔 −33°·칼 +27°·칼 든 팔 y −2, 관절 칼 든 팔 (56,46)·뒷아래팔 (74,59)) + 칼 들 때 팔과 더 일직선(칼 키 37·43 → 6.5·9.5) — 115-A 170
3. `a47582f9` 편집기 'GIF 받기'(scripts/rig/gifEncode.ts) · `10eb590e` '모든 동작 GIF 받기(ZIP)' — 115-A 171·172
4. `1cc8e68b`·`aa2bb6f2` 다시 도트화 시험 도구(scripts/rig/tools/rebake_capture.mjs·rebake.py) — 사용자 "애매하다, 일단 종이인형으로 쓰자" → 안 씀, 도구만 — 115-A 173
5. `3b4c723c`·`f7023050` 이 파일 인수인계 줄(마스터 교체 기록)
- 옛 GDD 보관본 `docs/GDD-archive-v5.md` 가 main 에서 없어졌을 수 있다 — 115-A 줄(169~173)은 main 의 지금 기록 자리(dev-log 또는 보관 문서)를 보고 거기에 옮긴다.
- main 의 CLAUDE.md 에서 '명령 시각 / 답변 시각 / 걸린 시간' 표기 규칙이 빠졌다(마스터AP 안내 → main 반영 확인됨) — **이제 안 붙인다**.

**게임에 아직 안 들어간 것**(사용자가 "게임 넣어" 할 때 옮김): 위 1·2(쓰러짐 숨 느리게, 특수1 고정·칼 일직선). 옮길 땐 `src/data/art/rig/mugetsu-motions.json`·`mugetsu.json`(관절) 로 복사, 게임 쪽 최후의 월아천충 연출(kit `mastery.finisherCine` — 동작 시각과 같음을 테스트가 고정)이 깨지지 않는지 확인.

**사용자 확인 대기**: 최후의 월아천충 소리 — 지금 합성음, 녹음 목소리 넣을지 [미정]. 사람형 크기 줄이기는 C.467 → C.468 에서 사용자 지시로 되돌림(다시 말하기 전엔 건드리지 않음).

**페이지**: 관절 편집기 https://claude.ai/artifact/9GzByhNrUmxaZfn7tgYfP7 (comments·db·downloads, '고정' 댓글 = rig/fixed-<뼈대> → `apply_editor.py` 후 bodyMotions 지우고 동작 편집은 `mugetsu_motions.py` 에 접어 넣기) · 시험 페이지 https://claude.ai/artifact/42DLdjssrAnZP1wFshLbvx · **GIF 는 무조건** 도트 움직임 보기 https://claude.ai/artifact/LEHraSHpkzcpCSfvfxyP4f (`gif_page.py` → `.rig-pages/gif-viewer.html` 게시). 편집기 게시 전 `node scripts/rig/tools/editor-check.cjs $PWD/.rig-pages` 필수, 게시 전 db `rig/editor-<뼈대>` 의 고정 안 한 값 확인.
- 동작 캡처 도구 `seq.mjs`(시험 페이지 #manual=1 + window.__dolls advance 로 장마다 찍기)는 옛 컨테이너 스크래치에만 있었음 — 필요하면 `rebake_capture.mjs` 앞부분을 본떠 다시 만든다.
- 마스터 = 가장 최근 안내 세션(마스터AP session_01YVaigHJ2v1oW1Q78ng6jCj 가 마지막) — 바뀌었으면 사용자에게 확인. main 직접 푸시 금지, 합침은 마스터에 요청.
- 무월 동작 = 앞으로 받는 부위 시트 인형의 기준 동작(아래 2026-11-16 줄). 도트 세션이 받은 무월·혈쇄 지시는 인형 작업본에도 반영하고 도트 세션에 알린다.

# 종이인형 세션 인수인계 (2026-11-11 01시, 옛 세션 session_01YVaigKUFdmnYBLriQh6kjx)

너는 블리치 할로우 어센션의 **종이인형(paperdoll) 담당 세션**이다. 저장소 ATho3398/bleach-hollow-Ascension. CLAUDE.md 규칙을 따른다(한국어 보고, 모든 답 끝에 `명령 시각 / 답변 시각 / 걸린 시간` KST — `TZ=Asia/Seoul date` 를 턴 시작·답 직전에 잰다, [미정] 임의 결정 금지).

## 0. 시작하자마자
1. 브랜치: 이 세션에 정해진 작업 브랜치에서 일한다. 먼저 `git fetch origin main ccr-14d5b05b-vt28rc` 후 둘 다 합친다 — 옛 브랜치 `ccr-14d5b05b-vt28rc` 에 main 에 없는 작업본 커밋 2개(짐승형 새 조각 115-A 102: c30b3642·cd6c12c0)가 있다. main 에 직접 푸시·force push 금지, 되돌릴 땐 revert 커밋.
2. 페이지 둘을 지켜본다: `ArtifactComments action watch` 로 아래 두 주소(편집기에 '고정' 댓글이 온다).
3. 캡처 도구 준비(필요할 때): `mkdir -p <스크래치>/cap/node_modules && ln -sfn $(npm root -g)/playwright <스크래치>/cap/node_modules/playwright && cp scripts/rig/tools/cap-one.mjs <스크래치>/cap/` → `node <스크래치>/cap/cap-one.mjs <pages폴더> <외형> <동작> <ms…>`.

## 1. 페이지 (Artifact) — 모양·동작이 바뀌면 **둘 다 무조건 같이** 올린다 (사용자: "편집기 무조건 같이 올려")
- 시험 페이지: https://claude.ai/artifact/42DLdjssrAnZP1wFshLbvx
- 관절 편집기: https://claude.ai/artifact/9GzByhNrUmxaZfn7tgYfP7 (capabilities = comments·db·downloads — 다시 올릴 때 capabilities 칸은 비워 그대로 둔다)
- 만들기: `bash scripts/rig/tools/build_pages.sh <스크래치>/pages` → Artifact publish(file_path = 그 폴더의 paperdoll-test.html / rig-editor.html, `url` = 위 주소). 새 세션 첫 게시는 거절되며 지금 판을 건네줄 수 있다 — 그러면 같은 파일로 다시 게시.
- 편집기 올리기 **전**: ArtifactData 로 db `rig/editor`(사람형)·`rig/editor-serpent`·`rig/editor-beast` 를 읽어 작업본과 비교(관절·부위 자리·몸별 관절·앞뒤 순서·motionEdits). 고정 안 한 값이 있으면 `docs/design/rig-draft/editor-unfixed-<날짜>-<이름>.json` 으로 백업하고 사용자에게 알린 뒤 올린다.
- 편집기 올린 **뒤**: `python3 scripts/rig/tools/mark_editor.py` → 커밋·푸시.

## 2. '고정' 댓글 처리 ("고정: 편집기 값(서버 rig/fixed…)을 작업본에 넣어 주세요")
ArtifactData get `rig/fixed`(뱀 = `rig/fixed-serpent`, 짐승 = `rig/fixed-beast`) → `json` 칸을 파일로 → `python3 scripts/rig/apply_editor.py <파일>` → (길리안 hd 동작이면 `python3 scripts/rig/tools/creature_motions.py hd`, 고정한 트랙은 edited 표시로 유지) → `npx vitest run tests/rigDraft.test.ts tests/paperdoll.test.ts` → dev-log 작업본 줄 → 커밋 → 페이지 둘 다시 → mark_editor → 푸시 → 그 댓글 스레드에 답하고 resolve. 여러 번 누르면 마지막 것만.

## 3. 작업본 vs 게임 / 배포
- 모든 수정은 작업본 `docs/design/rig-draft/`(humanoid.json·motions.json·serpent.json·serpent-motions.json·beast.json·beast-motions.json·그림 폴더). 게임은 사용자가 "게임 넣어/게임에 반영/게임에 적용"이라고 할 때만: `python3 scripts/rig/promote.py`(사람형·뱀형 — 짐승형은 아직 게임에 없음, `-test` 외형 제외) → 패치 C.xxx(dev-log 소절, `src/version.ts` PATCH_LABEL, 기획이 바뀌면 GDD 장·버전) → `npm run typecheck`·`npx vitest run`·`npm run build`·`npm run balance:check`.
- **2026-11-19 마스터AP**(session_01YVaigHJ2v1oW1Q78ng6jCj)가 '사용자 지시: 답변 끝 시각 표기 안 함(CLAUDE.md 에서 삭제, 마스터 브랜치 6e2013b)'을 알려 옴 — main 의 CLAUDE.md 가 바뀌면 따른다.
- **2026-11-17 19:14 부터 마스터 = 마스터AO**(session_01YVaigK1jTL3qiR3u1W38Co — 마스터AN 안내). 보고·합침 요청은 여기로. 아래 마스터AM·AL 은 마스터AO 로 읽는다.
- **2026-11-12 부터 마스터 = 마스터AM**(session_01YVaigL3CXmHKgGoxWgP99u — 사용자 확인 2026-11-13 "am맞음"). 아래 '마스터AL' 은 마스터AM 으로 읽는다.
- **main 합치기·배포 = 마스터AL**(session_01YVaigHqv5N8mzeitzKf2jg): 작업 브랜치 푸시 → `send_message` 로 브랜치·HEAD·내용·검증 결과·"배포 끝나면 알려 달라" → 마스터가 fast-forward·배포 확인 후 알려 주면 사용자에게 전한다. 패치 번호·GDD 장 번호는 main 최신을 먼저 보고 다음 빈 번호(다른 세션과 겹치면 옮긴다).
- 커밋 꼬리: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` + `Claude-Session: <이 세션 주소>`. 커밋·코드에 모델 이름 금지.

## 4. 다른 세션
- 마스터AL: 위. 기획·패치 총괄.
- 픽셀FX 담당(session_01YVaigFiaja9wMnt7JPXHNy, 브랜치 claude/loving-bohr-vqbu8d): 블록 도트 이펙트·연결 동작 빠르기(factions/*.json pixelFx)·**강적 강공격 빨간 세로**(C.372·373: `src/data/enemies/eliteHeavyFx.json` byBody — 덩치 humanoid/hb·외눈 길리안 humanoid/hd·뱀 serpent/ref). 새 강적 몸을 게임에 넣으면 byBody 줄을 그쪽에 부탁. 동작 속도·연결 동작 rate 를 건드릴 땐 그쪽과 먼저 맞춘다.

## 5. 엔진·도구 요점
- `src/data/art/rig/pose.ts`: 뼈대·동작 계산. `RIG_PACKS`(humanoid·serpent)·`rigPackOfLook`·`rigPack`, `Rig.motionSpeed`(1.5 — 키 시각 그대로, 재생기가 1.5배), 동작 묶음(sets·bodyMotions·resolveMotions), 늘어진 마디 `sway`, 색 외형 `artFolder`·`lookArt`.
- `src/ui/bha/rigAnim.ts`: 게임 동작 → 종이인형 동작(`RIG_ACTIONS`, 공격 없는 몸 = 박치기 `RIG_ACTION_FALLBACK`). `src/ui/bha/paperdoll.ts`: 시험 페이지 DOM 인형.
- `src/data/art/manifest.ts`: 그림 목록 — 호로 기본·덩치 적 = brute-*(2.1), 2단계 `char.hollow.2`·`skin.gillian` = gillian-base(2.3, 단계 외형 tierLooks "2"), 아쥬커스 뱀형 `skin.wyrm` = serpent-base(1.6), `SERPENT_ENEMIES`(롯팽 초록·마레하다 파랑), `GILLIAN_ENEMIES`(스티치마우스 = gillian-cyclops).
- 도구(`scripts/rig/`, 자세한 건 `scripts/rig/tools/README.md`): `assemble_parts.py`(사용자 부위 시트 → 몸, `docs/design/user-art/<…>-ref/assembly.json`, 뼈대 humanoid·serpent·beast), `recolor.py`(색 외형·`replace` 부위 바꿔 끼우기), `tools/creature_motions.py`(역관절 dg·덩치 hb·길리안 hd 동작 SPEC, SAME = 필살기 ← 해방1), `apply_editor.py`, `promote.py`, `still.py --rig`, `bone_guide.py`·`parts_sheet.py`·`guide.py`(시트), `tools/mark_editor.py`.
- 사용자 부위 시트를 받으면: 조각(이어진 덩어리)마다 오른쪽 위 참고 그림에서 색이 가장 많이 맞는 자리 → 몸 전체를 겹쳐 덜 다른 자리로 다듬기 → 관절 = 이웃 조각이 맞닿은 자리 가운데 → assembly.json → assemble_parts → 시트·캡처로 확인. 사용자가 편집기에서 위치 세부를 잡는다. 사용자가 편집기에서 받은 시트를 고쳐 보내면 그 시트와 원래 시트를 픽셀 비교해 바뀐 칸만 반영.

## 6. 지금 상태 (2026-11-11 01시)
- main = C.373(픽셀FX). 종이인형 패치: C.360(길리안 2단계·뱀 3색·뼈대 여럿), C.362(고정 03:36), C.368(동작 속도 1.5배·연결 동작 rate ÷1.5), C.371(외눈 길리안 = 강적 스티치마우스, 강적 강공격 세로 1차 — 이후 픽셀FX 가 맡음).
- 작업본에만: 115-A 102 짐승형 새 조각(브랜치 ccr-14d5b05b-vt28rc, 편집기·시험 페이지엔 올라가 있음 — 사용자가 위치 잡는 중). 115-A 101 가면 시도 4개(`docs/design/user-art/hood-ref/mask-trials-2026-11-10/`).
- 기획서 기록: 작업본 항목 = GDD 115-A(지금 102까지), 게임 패치 = 장(219·225·227 등), dev-log 작업본 줄은 'C.151 종이인형' 묶음 근처, 패치는 맨 끝 소절.
- 열린 것: 보스 강공격도 세로로 할지(미확인 — 지금은 강적만), 짐승형 위치 고정 대기, 짐승형은 게임 미사용.

- (2026-11-14) **편집기를 올리기 전에 `node scripts/rig/tools/editor-check.cjs $PWD/.rig-pages` 를 꼭 돌린다**(사용자 "툴 망가지는거 없나 체크해") — 실패하면 고친 뒤 올린다. 새 인형·동작을 넣었으면 `editor-shot.cjs` 로 그 외형 화면도 눈으로 본다.
- (2026-11-14) 대화 중간에 온 그림이 images 폴더에 안 떨어지면 대화 기록(.jsonl)의 base64 에서 꺼낸다 — 사용자에게 다시 보내 달라고 하지 않는다.
- (2026-11-15) **GIF·미리보기 그림은 무조건 "도트 움직임 보기" 아티팩트(https://claude.ai/artifact/LEHraSHpkzcpCSfvfxyP4f)에 올려 보여 준다**(사용자 "앞으로 gif면 무조건 내가 볼 수 있게 아티팩트에 넣어서 띄워"): `python3 scripts/rig/tools/gif_page.py "<묶음 제목>" "<설명>=<파일>" …` → `.rig-pages/gif-viewer.html` 을 그 주소(url)로 다시 올린다. 파일로만 보내지 않는다.
- (2026-11-16) **무월 동작 = 앞으로 받는 부위 시트 인형의 기준 동작**(사용자 "좋다. 모션들 이렇게 고정시킬꺼고, 앞으로 내가 주는 시트들은 이 움직임 기억해놔"). 새 시트 인형의 동작은 `scripts/rig/tools/mugetsu_motions.py` 를 본떠 만든다:
  - 키는 16ms 마다 촘촘히(엔진이 키마다 멈칫하므로), 조절 키를 지나는 부드러운 곡선(`curve`·`dense`), 아래팔·칼·머리는 25~50ms 늦게 따라오기(`LATE`).
  - 걷기: 두 발이 같은 가운데 선을 중심으로 엇갈려 지나감(880ms·보폭 ±8·들림 3.5), 발목 자리 → 허벅지·정강이 각도를 거꾸로 풂, 무릎은 앞으로. 발 굴림 = 딛을 때 발끝 +4° → 평평 → 뒤로 갈수록 뒤꿈치 들림 −12° → 앞으로 가져올 때 발끝 +10°. 팔은 반대쪽 다리와 같이(왼손-오른발), 몸은 앞으로 4° 숙이고 걸음마다 끄덕.
  - 무기 공격 1 = 머리 위로 들었다 내려베기(맞는 순간 300), 무기 공격 2 = 뒤로 뺐다 올려베기(280, 칼날이 위 — 뒤집은 칼 그림), 특수 1 = 천천히 높이 들고 멈췄다 크게 내려벰(800), 맞음·빈사·쓰러짐(끝 자세로 멈춤).
  - 동작마다 그림을 바꿔 끼울 때는 같은 뼈에 그림 두 장 + 동작의 `hide`(걷기용 발, 날 위 칼).
- (2026-11-16) **무월 불꽃·그림은 도트 세션(session_01KpWyHvBBn8A5gZku3YJCXb)과 같이 맞춘다**: 사용자가 도트 세션에 준 무월 지시(`docs/art-samples/mugetsu-flame/README.md`)는 인형 작업본(`scripts/rig/flame.ts`·`mugetsu.json`)에도 그대로 반영한다 — "도트 쪽 그림만 바뀐 것"으로 넘기지 말 것(사용자 "무월 칼은 없애라했는데 도트세션에서 명령 못받음?"). 반영하면 도트 세션에 send_message 로 알린다.
- (2026-11-17) **사슬 앞뒤 = 띠·끝마다 `z`**(`<뼈대>-chain.json`, '@front'·'@back'·조각 id). 편집기 사슬 모드의 '뒤로/앞으로 보내기'. 그림을 뺀 조각(`_none`)은 편집기에서만 원래 그림을 반투명 안내로 보여 준다(115-A 156). 편집기 조각 그림은 z-index = 그리는 차례(1부터), `.dot` 650·사슬점 700.
- (2026-11-17) **패배 동작 흐름**: 쓰러짐(down) 한 번 → '쓰러짐 숨'(downIdle) 반복(결과 화면 동안) → 마을에선 빈사(dying). 게임 연결은 아직(115-A 167) — 게임 넣을 때 `src/ui/bha/rigAnim.ts` lose 끝에 downIdle 이어 붙이기.
