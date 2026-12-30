# 스킬 아이콘 = 스킬 블록 그림 (제작형)
- 용도: 전투 스킬 블록 64종 아이콘(공격 블록: 계열 아이콘 + 속성 색, 64×64). 기획서 15절·19-3 '그림 대기'(스킬 블록 64).
- 링크: 인계 문서 = 이 파일 · 그림 가이드 `docs/design/user-art/block-guide/`(`block-guide-64.png`, `block-guide-64-layer.png`) · 게임 반영 폴더 `public/art/block-<키>.webp`(C.998, 106장 — 배정표 `src/data/blockArtMap.json`, 굽기 `scripts/block-icons/bake.cjs`) · 빠진 아이콘 목록 생성 `docs/drafts/missing-icons-xlsx.py`(파일명 규칙 `<종족>-<속성>-<타입>-<형태>.png`).
- 종류: 제작형(그림 묶음 하나당 세션 하나). 상시 세션 없음.
- 직통 세션: 미확인(사용자 확인 대기).
- 현재 상태: 가이드·일부 그림(11장)만 있음. 전체 64종은 사용자 그림 대기(저장소에서 도구·세션 기록은 찾지 못함 — 위 파일이 찾은 전부).
- 남은 일: 사용자가 그림을 보내면 `docs/design/` 에 원본을 두고 배정표에 연결(코드 일은 코딩 세션) · 빠진 목록은 `missing-icons-xlsx.py` 로 다시 뽑는다.
- 새 세션이 읽을 것: CLAUDE.md → `docs/gdd/15-art-visuals.md`(grep '블록') → `docs/design/user-art/block-guide/` → 이 파일.
