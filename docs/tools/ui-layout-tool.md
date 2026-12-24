# UI 배치 · 그림 바꾸기 — 패치 툴의 탭 (C.978)
- 열기: https://atho3398.github.io/bleach-hollow-Ascension/tools/#layout · `#art`. 파일 안내·규칙·새 탭 더하기는 `docs/tools/patch-tool.md`.
- 배치 규칙: 방 물건 y 는 바닥 아래 끝 91.2 를 넘지 않는다 · 그림 키는 `prop.<x>`(공용)·월드맵 `place.<p>.<종족>` · 큰 업로드는 webp 로 줄인다 · 2MB 넘는 그림은 화면에 blob 주소로 건다(`runtimeUrl`) · 종족 분기 하드코딩 금지.
- 옛 `bha-layout-*.json` 은 배치 탭 [파일 불러오기]로 읽어 반영하면 된다.
- 새 방: 만들기·반영까지 된다. 게임에 잇는 것은 사용자가 용도를 알려 준 뒤.
