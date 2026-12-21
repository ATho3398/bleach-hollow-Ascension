# UI 배치 도구 · 그림 바꾸기 (도구형)
- 용도: 방(두 종족)·월드맵·시장의 물건 위치·크기·이름·그림 바꾸기, 소모품 등 그림 교체(배율·각도·위치). 기획서 17절.
- 링크: 배치 도구 = 배포 주소 `?layout` (https://atho3398.github.io/bleach-hollow-Ascension/?layout) · 그림 바꾸기 = `/art-studio/` · 허브 `/tools/`.
- 파일: 배치 도구 코드는 `src/ui/` 의 layout 관련 파일(grep `layout`), 그림 바꾸기 = `art-studio/index.html`, 빌드 `vite build --mode studio`(`vite.config.ts` STUDIO_CONFIG).
- 규칙: 게임 메뉴에서 링크 안 함 · 서비스 워커가 안 건드림 · 내보내기 json 은 사용자가 올리면 코딩 세션이 종족 json(room·market·worldmap)에 반영.
- 현재 상태: 상시 세션 없앰(12-21). 고칠 일이 생길 때만 새 세션. 인계 미수신 — 옛 세션 session_01YVaigGR7HvgTSRhU9Hv12h.
- 남은 일: 없음(요청 시).
- 새 세션이 읽을 것: 이 문서 → `docs/gdd/17-tech-deploy-tools.md` 의 'UI 배치 도구'·'그림 바꾸기 도구' 항목.
