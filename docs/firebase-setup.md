# Firebase 콘솔에서 할 일 (로그인 세이브 연동)

> 코드로는 못 하는 일만 모았다. 프로젝트 = `bleach-74864`, 콘솔 = https://console.firebase.google.com/project/bleach-74864
> 규칙은 GDD 16-4, 코드는 `src/cloudSave.ts`·`src/cloudFirebase.ts`, 보안 규칙 원본은 레포 루트 `firestore.rules`.

## 체크리스트 (한 번만 하면 된다)

- [ ] **1. 익명 로그인 켜기** — Authentication > 로그인 방법(Sign-in method) > 제공업체 추가 > **익명** > 사용 설정 > 저장.
  - 안 켜면: [게스트로 시작]이 '게스트로 시작하지 못했다'로 실패한다(코드 `auth/admin-restricted-operation`).
- [ ] **2. Google · 이메일/비밀번호가 켜져 있는지 확인** — 같은 화면에 **Google**, **이메일/비밀번호**가 '사용 설정됨'인지.
- [ ] **3. 승인된 도메인 확인** — Authentication > 설정 > **승인된 도메인**에 `atho3398.github.io` 가 있는지(없으면 [도메인 추가]).
  - 없으면: Google 로그인 팝업이 `auth/unauthorized-domain` 으로 실패한다.
- [ ] **4. 보안 규칙 다시 게시** — Firestore Database > **규칙** 탭 > 편집기 내용을 전부 지우고 레포의 `firestore.rules` **전체**를 붙여 넣기 > **[게시]**.
  - 원본: https://github.com/atho3398/bleach-hollow-Ascension/blob/main/firestore.rules
  - 게시 뒤 규칙 탭 위쪽 날짜가 오늘로 바뀌고, 본문에 `match /slots/{slot}`·`match /users/{uid}/parts/{part}`·`match /devices/{uid}` 가 모두 보이면 새 판이다.
  - **2026-12-22(C.936) 에 `parts` 가 추가됐다 — 전에 게시했어도 한 번 더 게시한다.** 안 하면: 지금 저장은 그대로 되고, 아주 큰 세이브(약 1,600모험 이상)만 '세이브가 너무 커 올리지 못했습니다' 로 안 올라간다. 게시한 뒤 설정 > 기타 > 로그인 줄의 [다시 올리기]를 누르거나 게임을 다시 켠다.
  - 안 하면: 로그인은 되는데 저장이 안 올라간다 — 화면에 '클라우드 저장에 실패했습니다. (권한 없음)'.

## 확인 방법 (폰 + PC, 5분)

1. **PC**: 게임을 열고 설정 > 기타 > 로그인에서 Google 로그인 → 슬롯을 하나 만들고 조금 진행 → 로그인 줄이 '클라우드에 저장했다'로 바뀌는지 본다.
2. **콘솔**: Firestore Database > 데이터에 `users/{내 uid}` 문서와 그 아래 `slots/1`, 그리고 `devices/{내 uid}` 가 생겼는지 본다.
3. **폰**: 같은 계정으로 로그인 → PC 에서 만든 슬롯이 그대로 보이는지 본다(PC 에는 '다른 기기에서 로그인했다' 창이 뜬다).
4. **번갈아**: 폰에서 조금 진행 → PC 에서 [다시 이 기기에서 하기] → '다른 기기의 진행을 불러왔다'가 뜨고 폰 진행이 보이는지 본다. 반대로도 한 번.
5. **게스트**: 시크릿 창에서 [게스트로 시작] → 슬롯 만들기 → 설정 > 기타 > [계정 연동]으로 새 계정에 붙여 보고, 다른 기기에서 그 계정으로 로그인해 받아지는지 본다.

## 화면에 뜨는 실패 문구 → 원인

| 화면 문구 | 원인 | 할 일 |
|---|---|---|
| 클라우드 저장에 실패했습니다. (권한 없음) / 클라우드 세이브를 불러오지 못했습니다. (권한 없음) | 보안 규칙이 옛 판이거나 게시 안 됨 | 위 4번 |
| 게스트로 시작하지 못했다 … `auth/admin-restricted-operation` | 익명 로그인이 꺼져 있음 | 위 1번 |
| 로그인 실패 … `auth/unauthorized-domain` | 승인된 도메인에 게임 주소가 없음 | 위 3번 |
| 로그인 실패 … `auth/operation-not-allowed` | 그 로그인 방법(Google·이메일)이 꺼져 있음 | 위 2번 |
| … (데이터베이스 없음) | Firestore 데이터베이스가 없음 | Firestore Database > 데이터베이스 만들기(서울 `asia-northeast3`, 프로덕션 모드) 뒤 4번 |
| … (연결 불안정) / (응답 없음) | 네트워크 문제 — 콘솔 설정 아님 | 기다리면 다시 올린다. 설정 > 기타 > 로그인 줄의 [다시 올리기] |
| … (사용량 초과) | Firestore 무료 한도(하루 읽기 5만·쓰기 2만) 초과 | 다음 날 풀린다 |

자세한 문구(단계·오류 코드)는 설정 > 기타 > '로그인' 줄에 그대로 남는다 — 그 줄을 캡처해 주면 원인을 바로 알 수 있다.

## 코드 쪽 점검 (개발용)

- 가짜 서버 두 기기 시험: `npx vitest run tests/cloudAccount.test.ts tests/c904-cloud-sync.test.ts`
- 실제 SDK + 실제 규칙(에뮬레이터, Java 필요): `npx firebase-tools@13 emulators:exec --project demo-bha --only auth,firestore "npm run cloud:emulator-check"` (레포 루트 `firebase.json` 이 `firestore.rules` 를 물린다)
