// Firebase 웹 앱 설정 (GDD 196장, C.323): 공개 값이다 — 보안은 Firestore 규칙(firestore.rules, 자기 uid 문서만)이 맡는다.
// 사용자가 Firebase 콘솔에서 만든 프로젝트 `bleach-74864`(공개 이름 '블리치 할로우 어센션', Firestore 서울, Google 로그인, 승인 도메인 atho3398.github.io).
// 게임 실행 중 AI API 호출 없음은 그대로(11-1) — 여기 값은 로그인·세이브 저장에만 쓴다.

export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyA5pLD9944s-mZF--LXBRbEWKJotB9Bsu4',
  authDomain: 'bleach-74864.firebaseapp.com',
  projectId: 'bleach-74864',
  storageBucket: 'bleach-74864.firebasestorage.app',
  messagingSenderId: '1032292783962',
  appId: '1:1032292783962:web:6aa17cf12dac238378c563',
} as const;

/** 계정 문서 모음 이름: `users/{uid}` = 그 계정 세이브의 목록·요약 (GDD 16-4 v6.336, C.616 — 옛: 문서 하나 = 슬롯 하나) */
export const CLOUD_COLLECTION = 'users';

/** 슬롯 원문 하위 모음: `users/{uid}/slots/{1|2|3}` (문서 크기 한도를 슬롯마다 따로 받는다) */
export const SLOT_SUBCOLLECTION = 'slots';
/** 문서 한도를 넘는 슬롯 원문의 조각 (C.936) */
export const PART_SUBCOLLECTION = 'parts';

/** 활성 기기 문서 모음 이름: `devices/{uid}` = 그 계정을 마지막으로 켠 기기 (GDD 199장 4, C.325) — 한 기기만 플레이 */
export const DEVICE_COLLECTION = 'devices';
