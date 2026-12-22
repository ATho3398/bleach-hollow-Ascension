# 아이콘 저장소 (아티팩트)

- 주소: https://claude.ai/artifact/E4UgcPPwBphFBod4USjnsQ (slug 69c31817-28f1-43e4-bc8d-74111b38fa7f)
- 사용자 2026-12-22 "어디 아티팩트로 이미지 저장소같은거 하나 만들어서 … 만든거 다 넣어놔".
- 고치는 법: `python3 build.py` → `data.js`·`files.txt`(올릴 파일 = 탭 앞 경로 as, 뒤 실제 경로) → publish_files(slug, base_version = 마지막 버전).
  - 확정 = `docs/design/user-art/block-icons/README.md` 표, 시안 = `docs/design/icon-draft/<속성|food>/icons.json` + `png/`(+ `gif/`).
- 로고 원본(블리치 공식 표지 모양)은 넣지 않았다.
