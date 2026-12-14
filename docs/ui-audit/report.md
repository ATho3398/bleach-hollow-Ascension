# UI 전수조사 보고서

만든 때: 2026-12-14T21:16:43.437Z · 도구: `npm run ui:audit` (scripts/ui-audit.cjs) · 화이트리스트: scripts/ui-audit/whitelist.cjs

- 검사한 화면·상태: **120** (작업 2개: late-hollow-land 60 · late-shinigami-land 60)
- 남은 문제(화이트리스트 밖): **0** 
- 화이트리스트로 뺀 것: 5
- 스크립트 오류·멈춤: 0

## 화이트리스트로 뺀 것 (의도된 배치)

- 겹침 `button.bha-room__status|상태 보기: 배부름 80, 컨디션 80, 광 ↔ button.bha-info.bha-room__statusinfo|상태 설명` — 상태 ⓘ 는 상태 박스 안 오른쪽 아래 모서리에 얹는 배치(GDD 104장 2·190장 3, room.css) — ⓘ 가 위라 따로 눌린다 (1곳)
- 겹침 `button.bha-room__status|상태 보기: 배부름 80, 컨디션 80, 광 ↔ svg.bha-icon|` — 상태 ⓘ 는 상태 박스 안 오른쪽 아래 모서리에 얹는 배치(GDD 104장 2·190장 3, room.css) — ⓘ 가 위라 따로 눌린다 (1곳)
- 카드 그림 작음 `button.bha-sgcell.bha-sgcell--filled|본체 슬롯 1번 칸 기합 · 진화체 메인 블` — 가방 [슬롯] 탭 블록 장착 칸 = C.803 사용자 확정 시안(B1·메인 칸 강조)의 칸·블록 크기 그대로 — 블록 그림을 키우면 시안 배치가 바뀐다(시안 세션 판단, 마스터에 보고) (1곳)
- 겹침 `button.bha-room__status|상태 보기: 배부름 80, 컨디션 80, 호 ↔ button.bha-info.bha-room__statusinfo|상태 설명` — 상태 ⓘ 는 상태 박스 안 오른쪽 아래 모서리에 얹는 배치(GDD 104장 2·190장 3, room.css) — ⓘ 가 위라 따로 눌린다 (1곳)
- 겹침 `button.bha-room__status|상태 보기: 배부름 80, 컨디션 80, 호 ↔ svg.bha-icon|` — 상태 ⓘ 는 상태 박스 안 오른쪽 아래 모서리에 얹는 배치(GDD 104장 2·190장 3, room.css) — ⓘ 가 위라 따로 눌린다 (1곳)

## 검사한 화면

### late-hollow-land (60)

- 방 — shots/late-hollow-land-001-방.png · 문제 2
- 방 › 수련장 — shots/late-hollow-land-002-방_수련장.png
- 방 › 수련장 › 본능 수련. 이기면 레스렉시온이 강해진다.. 수련치 6 — shots/late-hollow-land-003-방_수련장_본능_수련_이기면_레스렉시온이_강해진다_수련치_6.png
- 방 › 수련장 › 아란칼화. 클리어 후 레스렉시온을 쓸 수 있다.. 상대 — shots/late-hollow-land-004-방_수련장_아란칼화_클리어_후_레스렉시온을_쓸_수_있다_상대.png
- 방 › 책장 — shots/late-hollow-land-005-방_책장.png
- 방 › 책장 › 진화체 도감 — shots/late-hollow-land-006-방_책장_진화체_도감.png
- 방 › 책장 › 정렬 기준 기본 — 누르면 다음 기준 — shots/late-hollow-land-007-방_책장_정렬_기준_기본_누르면_다음_기준.png
- 방 › 책장 › 길리안 — shots/late-hollow-land-008-방_책장_길리안.png
- 방 › 책장 › 가시형 아쥬커스 — shots/late-hollow-land-009-방_책장_가시형_아쥬커스.png
- 방 › 책장 › 뱀형 아쥬커스 — shots/late-hollow-land-010-방_책장_뱀형_아쥬커스.png
- 방 › 책장 › 마르티요 지금 — shots/late-hollow-land-011-방_책장_마르티요_지금.png
- 방 › 가방 — shots/late-hollow-land-012-방_가방.png
- 방 › 가방 › 무기 — shots/late-hollow-land-013-방_가방_무기.png
- 방 › 가방 › 무기 › 손잡이 +0 / 100 — shots/late-hollow-land-014-방_가방_무기_손잡이_0_100.png
- 방 › 가방 › 무기 › 코등이 +0 / 100 — shots/late-hollow-land-015-방_가방_무기_코등이_0_100.png
- 방 › 가방 › 펫9 — shots/late-hollow-land-016-방_가방_펫9.png
- 방 › 가방 › 펫9 › 까마귀 — shots/late-hollow-land-017-방_가방_펫9_까마귀.png
- 방 › 가방 › 펫9 › 지옥나비 — shots/late-hollow-land-018-방_가방_펫9_지옥나비.png
- 방 › 가방 › 슬롯 — shots/late-hollow-land-019-방_가방_슬롯.png · 문제 1
- 방 › 가방 › 슬롯 › 본체 슬롯 1번 칸 기합 · 진화체 메인 블록(뺄 수  — shots/late-hollow-land-020-방_가방_슬롯_본체_슬롯_1번_칸_기합_진화체_메인_블록_뺄_수_.png
- 방 › 가방 › 타일17 — shots/late-hollow-land-021-방_가방_타일17.png
- 방 › 가방 › 타일17 › 합성 — shots/late-hollow-land-022-방_가방_타일17_합성.png
- 방 › 가방 › 소모품 — shots/late-hollow-land-023-방_가방_소모품.png
- 방 › 가방 › 소모품 › 약9 — shots/late-hollow-land-024-방_가방_소모품_약9.png
- 방 › 가방 › 소모품 › 약9 › 소형 회복약 보유 999 못 씀 — shots/late-hollow-land-025-방_가방_소모품_약9_소형_회복약_보유_999_못_씀.png
- 방 › 가방 › 소모품 › 약9 › 중형 회복약 보유 999 못 씀 — shots/late-hollow-land-026-방_가방_소모품_약9_중형_회복약_보유_999_못_씀.png
- 방 › 가방 › 소모품 › 전투 소모품1 — shots/late-hollow-land-027-방_가방_소모품_전투_소모품1.png
- 방 › 가방 › 소모품 › 전투 소모품1 › 전투 각성제 보유 999 칸에 넣기 — shots/late-hollow-land-028-방_가방_소모품_전투_소모품1_전투_각성제_보유_999_칸에_넣기.png
- 방 › 가방 › 소모품 › 출정품3 — shots/late-hollow-land-029-방_가방_소모품_출정품3.png
- 방 › 가방 › 소모품 › 출정품3 › 출정품 칸 1: 비어 있음 — shots/late-hollow-land-030-방_가방_소모품_출정품3_출정품_칸_1_비어_있음.png
- 방 › 가방 › 소모품 › 출정품3 › 출정품 칸 2: 비어 있음 — shots/late-hollow-land-031-방_가방_소모품_출정품3_출정품_칸_2_비어_있음.png
- 방 › 가방 › 소모품 › 출정품3 › 용기의 물약 보유 999 칸에 넣기 — shots/late-hollow-land-032-방_가방_소모품_출정품3_용기의_물약_보유_999_칸에_넣기.png
- 방 › 가방 › 소모품 › 출정품3 › 철피 물약 보유 999 칸에 넣기 — shots/late-hollow-land-033-방_가방_소모품_출정품3_철피_물약_보유_999_칸에_넣기.png
- 방 › 가방 › 소모품 › 각인0 — shots/late-hollow-land-034-방_가방_소모품_각인0.png
- 방 › 가방 › 소모품 › 각인0 › 각인 강화 — shots/late-hollow-land-035-방_가방_소모품_각인0_각인_강화.png
- 방 › 가방 › 소모품 › 각인0 › 각인 합성 — shots/late-hollow-land-036-방_가방_소모품_각인0_각인_합성.png
- 방 › 가방 › 소모품 › 기타4 — shots/late-hollow-land-037-방_가방_소모품_기타4.png
- 방 › 가방 › 소모품 › 기타4 › 노력치 초기화권 (−1) ×999 — shots/late-hollow-land-038-방_가방_소모품_기타4_노력치_초기화권_1_999.png
- 방 › 가방 › 소모품 › 기타4 › 노력치 초기화권 (−10) ×999 — shots/late-hollow-land-039-방_가방_소모품_기타4_노력치_초기화권_10_999.png
- 방 › 가방 › 소모품 › 입장권4 — shots/late-hollow-land-040-방_가방_소모품_입장권4.png
- 방 › 가방 › 소모품 › 입장권4 › 수련권 ×3 — shots/late-hollow-land-041-방_가방_소모품_입장권4_수련권_3.png
- 방 › 가방 › 소모품 › 입장권4 › 요일던전 입장권 ×2 — shots/late-hollow-land-042-방_가방_소모품_입장권4_요일던전_입장권_2.png
- 방 › 가방 › 소모품 › 주먹밥 ×999 — shots/late-hollow-land-043-방_가방_소모품_주먹밥_999.png
- 방 › 가방 › 소모품 › 초밥 ×999 — shots/late-hollow-land-044-방_가방_소모품_초밥_999.png
- 방 › 가방 › 스킨 — shots/late-hollow-land-045-방_가방_스킨.png
- 방 › 가방 › 스킨 › 펫9 — shots/late-hollow-land-046-방_가방_스킨_펫9.png
- 방 › 가방 › 스킨 › 공격 이펙트11 — shots/late-hollow-land-047-방_가방_스킨_공격_이펙트11.png
- 방 › 가방 › 스킨 › 공격 이펙트11 › 검은 영압 착용 — shots/late-hollow-land-048-방_가방_스킨_공격_이펙트11_검은_영압_착용.png
- 방 › 가방 › 스킨 › 공격 이펙트11 › 푸른 영압 착용 — shots/late-hollow-land-049-방_가방_스킨_공격_이펙트11_푸른_영압_착용.png
- 방 › 가방 › 스킨 › 이동 이펙트3 — shots/late-hollow-land-050-방_가방_스킨_이동_이펙트3.png
- 방 › 가방 › 스킨 › 이동 이펙트3 › 모래 착용 — shots/late-hollow-land-051-방_가방_스킨_이동_이펙트3_모래_착용.png
- 방 › 가방 › 스킨 › 이동 이펙트3 › 핏자국 착용 — shots/late-hollow-land-052-방_가방_스킨_이동_이펙트3_핏자국_착용.png
- 방 › 가방 › 스킨 › 키링3 — shots/late-hollow-land-053-방_가방_스킨_키링3.png
- 방 › 가방 › 스킨 › 키링3 › 가면 조각 착용 — shots/late-hollow-land-054-방_가방_스킨_키링3_가면_조각_착용.png
- 방 › 가방 › 스킨 › 키링3 › 뼈 방울 착용 — shots/late-hollow-land-055-방_가방_스킨_키링3_뼈_방울_착용.png
- 방 › 가방 › 스킨 › 기기3 — shots/late-hollow-land-056-방_가방_스킨_기기3.png
- 방 › 가방 › 스킨 › 연출·꾸밈31 — shots/late-hollow-land-057-방_가방_스킨_연출_꾸밈31.png
- 방 › 가방 › 스킨 › 연출·꾸밈31 › 영압 연기 착용 — shots/late-hollow-land-058-방_가방_스킨_연출_꾸밈31_영압_연기_착용.png
- 방 › 가방 › 스킨 › 연출·꾸밈31 › 푸른 불꽃 착용 — shots/late-hollow-land-059-방_가방_스킨_연출_꾸밈31_푸른_불꽃_착용.png
- 방 › 가방 › 스킨 › 특수0 — shots/late-hollow-land-060-방_가방_스킨_특수0.png

### late-shinigami-land (60)

- 방 — shots/late-shinigami-land-001-방.png · 문제 2
- 방 › 수련장 — shots/late-shinigami-land-002-방_수련장.png
- 방 › 수련장 › 참백도 수련. 이기면 만해가 강해진다.. 수련치 60/ — shots/late-shinigami-land-003-방_수련장_참백도_수련_이기면_만해가_강해진다_수련치_60_.png
- 방 › 수련장 › 만해 구상화. 클리어 후 만해를 쓸 수 있다.. 상대: — shots/late-shinigami-land-004-방_수련장_만해_구상화_클리어_후_만해를_쓸_수_있다_상대_.png
- 방 › 책장 — shots/late-shinigami-land-005-방_책장.png
- 방 › 책장 › 진화체 도감 — shots/late-shinigami-land-006-방_책장_진화체_도감.png
- 방 › 책장 › 정렬 기준 기본 — 누르면 다음 기준 — shots/late-shinigami-land-007-방_책장_정렬_기준_기본_누르면_다음_기준.png
- 방 › 책장 › 영술원 학생 — shots/late-shinigami-land-008-방_책장_영술원_학생.png
- 방 › 책장 › 평대원 노멀 — shots/late-shinigami-land-009-방_책장_평대원_노멀.png
- 방 › 가방 — shots/late-shinigami-land-010-방_가방.png
- 방 › 가방 › 무기 — shots/late-shinigami-land-011-방_가방_무기.png
- 방 › 가방 › 무기 › 손잡이 +0 / 100 — shots/late-shinigami-land-012-방_가방_무기_손잡이_0_100.png
- 방 › 가방 › 무기 › 코등이 +0 / 100 — shots/late-shinigami-land-013-방_가방_무기_코등이_0_100.png
- 방 › 가방 › 펫9 — shots/late-shinigami-land-014-방_가방_펫9.png
- 방 › 가방 › 펫9 › 까마귀 — shots/late-shinigami-land-015-방_가방_펫9_까마귀.png
- 방 › 가방 › 펫9 › 지옥나비 — shots/late-shinigami-land-016-방_가방_펫9_지옥나비.png
- 방 › 가방 › 슬롯 — shots/late-shinigami-land-017-방_가방_슬롯.png
- 방 › 가방 › 슬롯 › 참백도 슬롯 1번 칸 기합 일격 · 진화체 메인 블록( — shots/late-shinigami-land-018-방_가방_슬롯_참백도_슬롯_1번_칸_기합_일격_진화체_메인_블록_.png
- 방 › 가방 › 타일12 — shots/late-shinigami-land-019-방_가방_타일12.png
- 방 › 가방 › 타일12 › 합성 — shots/late-shinigami-land-020-방_가방_타일12_합성.png
- 방 › 가방 › 소모품 — shots/late-shinigami-land-021-방_가방_소모품.png
- 방 › 가방 › 소모품 › 약9 — shots/late-shinigami-land-022-방_가방_소모품_약9.png
- 방 › 가방 › 소모품 › 약9 › 소형 회복약 보유 999 못 씀 — shots/late-shinigami-land-023-방_가방_소모품_약9_소형_회복약_보유_999_못_씀.png
- 방 › 가방 › 소모품 › 약9 › 중형 회복약 보유 999 못 씀 — shots/late-shinigami-land-024-방_가방_소모품_약9_중형_회복약_보유_999_못_씀.png
- 방 › 가방 › 소모품 › 전투 소모품1 — shots/late-shinigami-land-025-방_가방_소모품_전투_소모품1.png
- 방 › 가방 › 소모품 › 전투 소모품1 › 전투 각성제 보유 999 칸에 넣기 — shots/late-shinigami-land-026-방_가방_소모품_전투_소모품1_전투_각성제_보유_999_칸에_넣기.png
- 방 › 가방 › 소모품 › 출정품3 — shots/late-shinigami-land-027-방_가방_소모품_출정품3.png
- 방 › 가방 › 소모품 › 출정품3 › 출정품 칸 1: 비어 있음 — shots/late-shinigami-land-028-방_가방_소모품_출정품3_출정품_칸_1_비어_있음.png
- 방 › 가방 › 소모품 › 출정품3 › 출정품 칸 2: 비어 있음 — shots/late-shinigami-land-029-방_가방_소모품_출정품3_출정품_칸_2_비어_있음.png
- 방 › 가방 › 소모품 › 출정품3 › 용기의 물약 보유 999 칸에 넣기 — shots/late-shinigami-land-030-방_가방_소모품_출정품3_용기의_물약_보유_999_칸에_넣기.png
- 방 › 가방 › 소모품 › 출정품3 › 철피 물약 보유 999 칸에 넣기 — shots/late-shinigami-land-031-방_가방_소모품_출정품3_철피_물약_보유_999_칸에_넣기.png
- 방 › 가방 › 소모품 › 각인0 — shots/late-shinigami-land-032-방_가방_소모품_각인0.png
- 방 › 가방 › 소모품 › 각인0 › 각인 강화 — shots/late-shinigami-land-033-방_가방_소모품_각인0_각인_강화.png
- 방 › 가방 › 소모품 › 각인0 › 각인 합성 — shots/late-shinigami-land-034-방_가방_소모품_각인0_각인_합성.png
- 방 › 가방 › 소모품 › 기타4 — shots/late-shinigami-land-035-방_가방_소모품_기타4.png
- 방 › 가방 › 소모품 › 기타4 › 노력치 초기화권 (−1) ×999 — shots/late-shinigami-land-036-방_가방_소모품_기타4_노력치_초기화권_1_999.png
- 방 › 가방 › 소모품 › 기타4 › 노력치 초기화권 (−10) ×999 — shots/late-shinigami-land-037-방_가방_소모품_기타4_노력치_초기화권_10_999.png
- 방 › 가방 › 소모품 › 입장권4 — shots/late-shinigami-land-038-방_가방_소모품_입장권4.png
- 방 › 가방 › 소모품 › 입장권4 › 수련권 ×3 — shots/late-shinigami-land-039-방_가방_소모품_입장권4_수련권_3.png
- 방 › 가방 › 소모품 › 입장권4 › 요일던전 입장권 ×2 — shots/late-shinigami-land-040-방_가방_소모품_입장권4_요일던전_입장권_2.png
- 방 › 가방 › 소모품 › 주먹밥 ×999 — shots/late-shinigami-land-041-방_가방_소모품_주먹밥_999.png
- 방 › 가방 › 소모품 › 초밥 ×999 — shots/late-shinigami-land-042-방_가방_소모품_초밥_999.png
- 방 › 가방 › 스킨 — shots/late-shinigami-land-043-방_가방_스킨.png
- 방 › 가방 › 스킨 › 펫9 — shots/late-shinigami-land-044-방_가방_스킨_펫9.png
- 방 › 가방 › 스킨 › 공격 이펙트11 — shots/late-shinigami-land-045-방_가방_스킨_공격_이펙트11.png
- 방 › 가방 › 스킨 › 공격 이펙트11 › 검은 영압 착용 — shots/late-shinigami-land-046-방_가방_스킨_공격_이펙트11_검은_영압_착용.png
- 방 › 가방 › 스킨 › 공격 이펙트11 › 푸른 영압 착용 — shots/late-shinigami-land-047-방_가방_스킨_공격_이펙트11_푸른_영압_착용.png
- 방 › 가방 › 스킨 › 이동 이펙트3 — shots/late-shinigami-land-048-방_가방_스킨_이동_이펙트3.png
- 방 › 가방 › 스킨 › 이동 이펙트3 › 모래 착용 — shots/late-shinigami-land-049-방_가방_스킨_이동_이펙트3_모래_착용.png
- 방 › 가방 › 스킨 › 이동 이펙트3 › 핏자국 착용 — shots/late-shinigami-land-050-방_가방_스킨_이동_이펙트3_핏자국_착용.png
- 방 › 가방 › 스킨 › 키링3 — shots/late-shinigami-land-051-방_가방_스킨_키링3.png
- 방 › 가방 › 스킨 › 키링3 › 지옥나비 착용 — shots/late-shinigami-land-052-방_가방_스킨_키링3_지옥나비_착용.png
- 방 › 가방 › 스킨 › 키링3 › 방울 착용 — shots/late-shinigami-land-053-방_가방_스킨_키링3_방울_착용.png
- 방 › 가방 › 스킨 › 기기3 — shots/late-shinigami-land-054-방_가방_스킨_기기3.png
- 방 › 가방 › 스킨 › 연출·꾸밈31 — shots/late-shinigami-land-055-방_가방_스킨_연출_꾸밈31.png
- 방 › 가방 › 스킨 › 연출·꾸밈31 › 영압 연기 착용 — shots/late-shinigami-land-056-방_가방_스킨_연출_꾸밈31_영압_연기_착용.png
- 방 › 가방 › 스킨 › 연출·꾸밈31 › 푸른 불꽃 착용 — shots/late-shinigami-land-057-방_가방_스킨_연출_꾸밈31_푸른_불꽃_착용.png
- 방 › 가방 › 스킨 › 특수0 — shots/late-shinigami-land-058-방_가방_스킨_특수0.png
- 방 › 가방 › 스킨 › 한정0 — shots/late-shinigami-land-059-방_가방_스킨_한정0.png
- 방 › 가방 › 스킨 › 한정0 › 헤어0 — shots/late-shinigami-land-060-방_가방_스킨_한정0_헤어0.png
