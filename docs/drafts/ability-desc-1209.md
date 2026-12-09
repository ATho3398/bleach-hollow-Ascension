# 진화체 능력·특성 설명 문구 전·후 (C.753, 2026-12-09)

사용자 원문(2026-12-09, 가방 무기 탭 불 진화체 무기 능력 캡처): "안사라짐 시간으로 안사라짐 이게 왜필요한데. 지속시간 안써잇으면 당연히 안사라지겠지;; 그리고 표기 장난치냐. '3체인 사용 시 보유중인 불빛 스택을 모두 소모 후, 소모한 불빛 1스택 당 12% 데미지(이건 무슨 데미지의 12%인지 표기하고)&적에게 화상 부여' 이런식으로 써야지"

말투 규칙(GDD 8-7 v6.483): ① '[조건] 시 [효과]' ② '안 사라짐' 같은 지속 없음 표기 삭제, 지속이 있을 때만 '지속 n초' ③ % 는 무엇의 %인지(그 블록 피해 / 일반 공격 피해 / 최대 체력의 / 받는 피해 …) — 엔진 규칙(`uniques.json` rules·passives, `evoUnique.ts`)을 읽고 맞춤 ④ 스택·부여·소모·최대 n스택·지속 n초·방어 무시로 통일 ⑤ 한 줄 한 효과(줄바꿈), 하위 줄은 '· ' 로 시작 ⑥ 숫자 자리표시({키}) 그대로 ⑦ 속성 공통(화상·방어막 파열)은 무기 능력 상자 안 하위 줄.

**수치·효과는 바꾸지 않음(글만)** — BALANCE 그대로. 자리표시 변경 = 같은 수치를 다르게 보이게 한 것뿐(`{flatPer}`회분 → `{flatPer%}`, 특수 블록 설명에 이미 있던 수치 키 표시 등).

「확인」 = 옛 글과 엔진 동작이 달라 보여 **코드 기준**으로 쓴 줄 — 사용자·마스터 확인 바람.

## 1. 진화체 고유 능력·해방·특수 블록 (`src/data/evolution/uniques.json` forms)

| 진화체 · 종족 · 칸 | 전 | 후 | 확인 |
|---|---|---|---|
| t4:normal:physical · hollow · 고유 능력 | 일반 공격 {every}대마다 적에게 찢김 +1(최대 {max}), 찢김 1당 그 적이 받는 일반 공격 피해 +{perStack@perStackGrow%}. 블록을 쓰면 체인 수만큼 찢김을 소모해 1개당 그 블록에 일반 공격 {flatPer}회분 피해를 더한다 | 일반 공격 {every}회마다 적에게 찢김 스택 +1 부여 (최대 {max}스택)<br>찢김 1스택당 일반 공격 피해 +{perStack@perStackGrow%}<br>블록 사용 시 체인 수만큼 찢김 스택 소모, 소모한 1스택당 그 블록에 일반 공격 피해의 {flatPer%} 만큼 피해 추가 | 찢김 효과 = 내 일반 공격 피해 +(엔진 passive basicPower, 그 적에게 쌓인 스택 기준) |
| t4:normal:physical · hollow · 해방 | 일반 공격 {every}대마다 찢김 +1(최대 {max}) | 일반 공격 {every}회마다 찢김 스택 +1 (최대 {max}스택) |  |
| t4:normal:physical · shinigami · 고유 능력 | 전투 시작 때 블록 {startBlocks}개. 그 밖에는 폭주 블록 말고는 블록이 저절로 생기지 않는다. 일반 공격 {every}대마다 블록 1개(폭주 제외 무작위). 바에 쌓인 블록 1개당 공격 속도·일반 공격 피해 +{perBlock@perBlockGrow%} | 전투 시작 시 블록 {startBlocks}개 생성<br>폭주 블록 외에는 블록이 저절로 생기지 않음<br>일반 공격 {every}회마다 블록 1개 생성 (폭주 블록 제외 무작위)<br>바에 쌓인 블록 1개당 공격 속도 +{perBlock@perBlockGrow%} · 일반 공격 피해 +{perBlock@perBlockGrow%} |  |
| t4:normal:physical · shinigami · 해방 | 일반 공격 {every}대마다 블록 1개 | 일반 공격 {every}회마다 블록 1개 생성 |  |
| t4:water:physical · hollow · 고유 능력 | 블록을 쓸 때마다(체인·개수 무관) 물 스택 1({seconds}초, 스택마다 따로), 스택당 일반 공격 치명 확률 +{perStack@perStackGrow%}p(최대 {max}스택) | 블록 사용 시 물 스택 +1 (최대 {max}스택 · 스택마다 지속 {seconds}초)<br>물 1스택당 일반 공격 치명 확률 +{perStack@perStackGrow%}p |  |
| t4:water:physical · hollow · 해방 | 스택 지속 {seconds}초 · 최대 {max}스택 | 물 스택 지속 {seconds}초 · 최대 {max}스택 |  |
| t4:water:physical · shinigami · 고유 능력 | 수 블록을 쓸 때마다 {seconds}초 동안 일반 공격 치명 확률 +{perStack@perStackGrow%}p·치명 피해 +{critDmgPerStack%}(최대 {max}스택, 스택마다 따로). 일반 공격 {every}회마다 특수 블록 「노도 연격」 | 수 블록 사용 시 노도 스택 +1 (최대 {max}스택 · 스택마다 지속 {seconds}초)<br>노도 1스택당 일반 공격 치명 확률 +{perStack@perStackGrow%}p · 치명 피해 +{critDmgPerStack%}<br>일반 공격 {every}회마다 특수 블록 「노도 연격」 생성 |  |
| t4:water:physical · shinigami · 해방 | 스택 지속 {seconds}초 · 스택당 치명 확률 +{perStack@perStackGrow%}p · 치명 피해 +{critDmgPerStack%} | 노도 지속 {seconds}초 · 1스택당 일반 공격 치명 확률 +{perStack@perStackGrow%}p · 치명 피해 +{critDmgPerStack%} |  |
| t4:water:physical · shinigami · 특수 블록 rush | 누르면 일반 공격 {hits@hitsGrow#}회가 바로 나간다(각 +{bonus%}) | 사용 시 일반 공격 {hits@hitsGrow#}회 즉시 발동 (각 일반 공격 피해 +{bonus%}) |  |
| t4:fire:physical · hollow · 고유 능력 | 일반 공격마다 여우불 1({seconds}초, 하나씩 따로). 여우불이 있을 때 불 블록을 쓰면 적에게 화상 +여우불 개수×{foxBurn#}. 여우불이 {need}개 이상일 때 이미 화상인 적에게 불 블록을 쓰면 센 화상 — 화상 +여우불 개수×{foxBoost#} | 일반 공격 시 여우불 스택 +1 (스택마다 지속 {seconds}초)<br>여우불이 있을 때 불 블록 사용 시 적에게 화상 +(여우불 스택 × {foxBurn#}) 부여<br>여우불 {need}스택 이상이고 적이 이미 화상이면 대신 화상 +(여우불 스택 × {foxBoost#}) 부여 |  |
| t4:fire:physical · hollow · 해방 | 여우불 {seconds}초 · 화상 여우불 개수×{foxBurn#} · 센 화상 개수×{foxBoost#} | 여우불 지속 {seconds}초 · 화상 +(여우불 스택 × {foxBurn#}) · 센 화상 +(여우불 스택 × {foxBoost#}) |  |
| t4:fire:physical · shinigami · 고유 능력 | 일반 공격 {every}대마다 봉화 1(봉화당 일반 공격 피해 +{perBeacon%}). 봉화 {need}개면 다음 일반 공격이 「봉수 폭렬」 — 적 방어 {pierce%} 무시, 바의 불 블록 1개당 피해 +{perFire@fireGrow%}, 그 뒤 봉화 0 | 일반 공격 {every}회마다 봉화 스택 +1<br>봉화 1스택당 일반 공격 피해 +{perBeacon%}<br>봉화 {need}스택일 때 다음 일반 공격이 「봉수 폭렬」, 사용 후 봉화 스택 모두 소모<br>· 적 방어 {pierce%} 무시 · 바의 불 블록 1개당 그 일반 공격 피해 +{perFire@fireGrow%} |  |
| t4:fire:physical · shinigami · 해방 | 폭렬에 필요한 봉화 {need}개 · 봉화당 +{perBeacon%} | 「봉수 폭렬」에 필요한 봉화 {need}스택 · 봉화 1스택당 일반 공격 피해 +{perBeacon%} |  |
| t4:earth:physical · hollow · 고유 능력 | 전투를 시작할 때 갑각 보호막(최대 체력 {shield%}). 갑각이 남아 있는 동안 일반 공격 피해 +{basicBonus@bonusGrow%}. 깨지면 {regrow}초 뒤 다시 돋고, 일반 공격 1대마다 그 시간이 {cut}초 줄어든다 | 전투 시작 시 갑각 방어막 생성 (최대 체력의 {shield%})<br>갑각이 남아 있는 동안 일반 공격 피해 +{basicBonus@bonusGrow%}<br>갑각이 깨지면 {regrow}초 뒤 다시 생성, 일반 공격 1회마다 그 시간 −{cut}초 |  |
| t4:earth:physical · hollow · 해방 | 갑각 {shield%} · 깨질 때 깨진 양 ×{breakMult} 만큼 적에게 되돌린다 | 갑각 방어막 = 최대 체력의 {shield%}<br>갑각이 깨질 때 그 갑각이 막은 피해 ×{breakMult} 만큼 적에게 피해 |  |
| t4:earth:physical · shinigami · 고유 능력 | 일반 공격 간격 ×{slow}. 흙 블록이 생길 때마다 방어막 +최대 체력 {perSpawn%}(최대 {cap%}). 방어막 1%당 일반 공격 피해 +{perShield@perShieldGrow%}. 흙 블록을 쓰면 방어막 체인 수×{cutPerChain%}p 삭제 | 일반 공격 간격 ×{slow}<br>흙 블록 생성 시 방어막 +최대 체력의 {perSpawn%} (최대 체력의 {cap%}까지)<br>방어막(최대 체력 대비) 1%당 일반 공격 피해 +{perShield@perShieldGrow%}<br>흙 블록 사용 시 방어막 −최대 체력의 (체인 수 × {cutPerChain%}) |  |
| t4:earth:physical · shinigami · 해방 | 방어막이 막은 피해를 모아 만해가 끝날 때 그만큼({storedMult%}) 피해 | 만해 중 방어막이 막은 피해를 모아, 만해 종료 시 그 합의 {storedMult%} 만큼 적에게 피해 |  |
| t4:thunder:physical · hollow · 고유 능력 | 일반 공격마다 날갯짓 +1 — 1개당 일반 공격 간격 −{perStack@perStackGrow%}(최대 −{maxCut%}). 블록을 쓰면 날갯짓이 절반으로 | 일반 공격 시 날갯짓 스택 +1<br>날갯짓 1스택당 일반 공격 간격 −{perStack@perStackGrow%} (최대 −{maxCut%})<br>블록 사용 시 날갯짓 스택 절반 소모 |  |
| t4:thunder:physical · hollow · 해방 | 블록을 써도 안 줄어듦 · 최대 −{maxCut%} | 블록을 사용해도 날갯짓 스택 유지 · 일반 공격 간격 최대 −{maxCut%} |  |
| t4:thunder:physical · shinigami · 고유 능력 | 뇌 블록을 쓰면 다음 일반 공격 체인 수×{perChain}대 동안 분신이 1번 더 친다(같은 피해, 남은 것에 더함) | 뇌 블록 사용 시 다음 일반 공격 (체인 수 × {perChain})회 동안 분신이 같은 피해로 1번 더 공격 (남은 횟수에 더함) |  |
| t4:thunder:physical · shinigami · 해방 | 체인 수×{perChain}대 | 분신 공격 = 체인 수 × {perChain}회 |  |
| t4:normal:mixed · hollow · 고유 능력 | 블록은 원래 피해 그대로, 쓰면 {seconds@stepSecondsGrow}초 동안 일반 공격 피해 +체인 수×{perChain@stepGrow%}(다시 쓰면 큰 쪽으로 갱신) | 블록 피해는 그대로<br>블록 사용 시 {seconds@stepSecondsGrow}초 동안 일반 공격 피해 +(체인 수 × {perChain@stepGrow%}) (다시 쓰면 큰 값으로 갱신) |  |
| t4:normal:mixed · hollow · 해방 | {seconds@stepSecondsGrow}초 동안 체인 수×{perChain@stepGrow%} | 지속 {seconds@stepSecondsGrow}초 · 일반 공격 피해 +(체인 수 × {perChain@stepGrow%}) |  |
| t4:normal:mixed · shinigami · 고유 능력 | 일반 공격 피해는 공격력·지능 중 높은 쪽, 블록 피해는 공격력·지능의 평균으로 계산한다 | 일반 공격 피해는 공격력·지능 중 높은 쪽 기준<br>블록 피해는 공격력·지능 평균 기준 |  |
| t4:water:special · hollow · 고유 능력 | 체인 2 블록 치명 확률 +{crit2@critGrow%}p · 체인 3 +{crit3@critGrow%}p. 치명이 난 블록은 잔상 1개(같은 블록 1체인)를 바 끝에 남긴다(잔상은 잔상을 남기지 않음) | 2체인 블록 치명 확률 +{crit2@critGrow%}p · 3체인 블록 치명 확률 +{crit3@critGrow%}p<br>블록 치명 시 바 끝에 잔상 1개 생성 (같은 블록 1체인, 잔상은 잔상을 남기지 않음) |  |
| t4:water:special · hollow · 해방 | 체인 치명 보너스 2배(+{crit2@critGrow%}p · +{crit3@critGrow%}p) | 2체인 블록 치명 확률 +{crit2@critGrow%}p · 3체인 블록 치명 확률 +{crit3@critGrow%}p |  |
| t4:water:special · shinigami · 고유 능력 | 2체인을 {streak}번 연달아 쓰면 바 끝 빈 칸에 물·귀 블록 {made}개가 생기고 장마 +1(최대 {max}). 장마가 있으면 3체인만 치명 확률 +{crit@critGrow%}p·치명 피해 +{critDmg@critDmgGrow%}, 3체인을 쓰면 장마 −1. 체인 배율 ×{c1}/×{c2}/×{c3} | 블록 피해 배율: 1체인 ×{c1} · 2체인 ×{c2} · 3체인 ×{c3}<br>2체인을 {streak}회 연달아 사용 시 바 끝 빈 칸에 물·귀 블록 {made}개 생성 · 장마 스택 +1 (최대 {max}스택)<br>장마가 있으면 3체인 블록 치명 확률 +{crit@critGrow%}p · 치명 피해 +{critDmg@critDmgGrow%}<br>3체인 사용 시 장마 1스택 소모 | 체인 배율 = 블록 체인 피해 배율(chainMultipliers) — 확인 |
| t4:water:special · shinigami · 해방 | 3체인이 장마를 줄이지 않음 · 장마 최대 {max} | 3체인을 사용해도 장마 스택 유지 · 장마 최대 {max}스택 |  |
| t4:fire:special · hollow · 고유 능력 | 1체인 블록을 쓰면 불빛 +1(최대 {max}, 안 사라짐). 3체인을 쓰면 불빛을 모두 써서 1개당 위력 +{perGlow@glowGrow%}·적에게 화상 +{burnPerGlow#} | 1체인 블록 사용 시 불빛 스택 +1 (최대 {max}스택)<br>3체인 사용 시 보유 중인 불빛 스택을 모두 소모하고, 소모한 1스택당 그 블록 피해 +{perGlow@glowGrow%} · 적에게 화상 +{burnPerGlow#} 부여 | '위력' = blockMult = 그 블록 피해 +% |
| t4:fire:special · hollow · 해방 | 불빛 최대 {max} · 2체인도 불빛을 쓴다 | 불빛 최대 {max}스택 · 2체인 사용 시에도 불빛 스택을 모두 소모해 같은 효과 |  |
| t4:fire:special · shinigami · 고유 능력 | 불 블록을 쓰면 적에게 화상 +체인 수×{burnPerChain#}. 화상이 있는 적에게 귀 블록(불·귀)을 쓰면 다음 일반 공격 1회가 「석양」 — 지능 기준 일반 공격 ×{shotMult@shotGrow}, 불 속성(겹치지 않음, 충전 최대 {shotMax}회) | 불 블록 사용 시 적에게 화상 +(체인 수 × {burnPerChain#}) 부여<br>화상 상태인 적에게 귀 블록(불·귀) 사용 시 「석양」 충전 +1 (최대 {shotMax}회)<br>「석양」: 다음 일반 공격 1회가 지능 기준 일반 공격 피해 ×{shotMult@shotGrow} 불 속성 공격 |  |
| t4:fire:special · shinigami · 해방 | 귀 블록 체인 수만큼 충전(최대 {shotMax}회) · 「석양」 ×{shotMult@shotGrow} | 귀 블록 사용 시 「석양」 충전 +체인 수 (최대 {shotMax}회) · 「석양」 피해 ×{shotMult@shotGrow} |  |
| h4:frenzy · hollow · 고유 능력 | 블록을 쓰면 해방 게이지가 {gauge%} 더 찬다. 레스렉시온 중 블록을 쓰면 레스렉시온 +체인 수×{extend}초(레스렉시온 한 번마다 +{extendMax}초까지) | 블록 사용 시 차는 해방 게이지 +{gauge%}<br>레스렉시온 중 블록 사용 시 레스렉시온 지속 +(체인 수 × {extend}초) (레스렉시온 1회당 최대 +{extendMax}초) | '게이지가 50% 더 찬다' = 블록으로 차는 양 ×(1+gauge) |
| h4:frenzy · shinigami · 고유 능력 | 호로화 게이지 1당 주는 피해 +{perRisk%} | 호로화 게이지 1당 주는 피해 +{perRisk%} |  |
| h4:frenzy · shinigami · 해방 | 만해 순간 특수 블록 「흑귀」가 생겨 바의 폭주 블록과 새 폭주 블록을 흡수(1개당 폭주 블록 피해 {perVoid%}), 누르면 쌓인 만큼 피해 — 만해가 끝날 때까지 안 쓰면 자동 사용 | 만해 시작 시 특수 블록 「흑귀」 생성, 바의 폭주 블록과 만해 중 새로 생기는 폭주 블록을 흡수<br>「흑귀」 사용 시 흡수한 폭주 블록 1개당 폭주 블록 피해의 {perVoid%} 만큼 피해<br>만해 종료 시까지 안 쓰면 자동 사용 |  |
| h4:frenzy · shinigami · 특수 블록 maw | 흡수한 폭주 블록만큼 피해 | 흡수한 폭주 블록 1개당 폭주 블록 피해의 {perVoid%} 만큼 피해 |  |
| h4:void · hollow · 고유 능력 | 블록을 쓰면 {seconds@hollowSecondsGrow}초 동안 일반 공격 피해 +체인 수×{perChain@hollowGrow%}(새로 쓰면 갱신). 바 {bar}칸이 가득 찬 동안 {every}초마다 일반 공격 처형선 +{perLine%}p(전투 동안 유지, 최대 +{maxLine%}p). 허무 블록은 적막 블록으로 바뀐다 — 쓰면 {silenceSeconds}초 동안 일반 공격 처형선 +{silenceLine%}p(피해 없음) · 소멸선: 적 체력이 처형선 아래면 일반 공격이 처형한다(강적·보스는 처형 대신 그 아래에서 주는 피해가 커진다) | 블록 사용 시 {seconds@hollowSecondsGrow}초 동안 일반 공격 피해 +(체인 수 × {perChain@hollowGrow%}) (다시 쓰면 갱신)<br>바 {bar}칸이 가득 찬 동안 {every}초마다 일반 공격 처형선 +{perLine%}p (최대 +{maxLine%}p, 전투 동안 유지)<br>허무 블록이 적막 블록으로 바뀜: 사용 시 {silenceSeconds}초 동안 일반 공격 처형선 +{silenceLine%}p (피해 없음)<br>소멸선: 적 체력이 처형선 아래일 때 일반 공격 적중 시 처형<br>· 강적·보스는 처형 대신 처형선 아래에서 주는 피해 증가 |  |
| h4:void · hollow · 특수 블록 silence | 쓰면 {silenceSeconds}초 동안 일반 공격 처형선 +{silenceLine%}p (피해 없음, 새로 쓰면 갱신) | 사용 시 {silenceSeconds}초 동안 일반 공격 처형선 +{silenceLine%}p (피해 없음, 다시 쓰면 갱신) |  |
| h4:void · shinigami · 고유 능력 | 바 맨 앞 {fixed}칸 = 낙화 블록 고정. 3체인을 {within}초 안에 {streak}번 연달아 쓰면 허무 +1(모험 동안 유지), 허무 2개당 블록 처형선 +{perTwo%}(최대 {lineMax%}). 적 체력이 블록 처형선 아래면 낙화 블록이 켜지고 누르면 처형(강적·보스는 못 씀). 허무 블록은 낙화 블록으로 바뀐다(따로 생기지 않음) · 소멸선: 적 체력이 처형선 아래면 일반 공격이 처형한다(강적·보스는 처형 대신 그 아래에서 주는 피해가 커진다) | 바 맨 앞 {fixed}칸에 낙화 블록 고정<br>3체인을 {within}초 안에 {streak}회 연달아 사용 시 허무 스택 +1 (모험 동안 유지)<br>허무 2스택당 블록 처형선 +{perTwo%} (최대 {lineMax%})<br>적 체력이 블록 처형선 아래일 때 낙화 블록 사용 시 처형 (강적·보스에게는 사용 불가)<br>허무 블록은 낙화 블록으로 바뀜 (따로 생기지 않음)<br>소멸선: 적 체력이 처형선 아래일 때 일반 공격 적중 시 처형<br>· 강적·보스는 처형 대신 처형선 아래에서 주는 피해 증가 |  |
| h4:void · shinigami · 특수 블록 nil | 적 체력이 블록 처형선 아래면 누르면 처형 (강적·보스는 못 씀, 써도 칸은 그대로) | 적 체력이 블록 처형선 아래일 때 사용 시 처형 (강적·보스에게는 사용 불가, 써도 칸 유지) |  |
| t4:blood:physical · hollow · 고유 능력 | 바 첫 칸에 혈 블록 1개가 고정된다(써도 사라지지 않음 — 이 고정 블록은 더 생기지 않고, 다른 블록은 혈 블록도 평소대로). 내가 받은 피해의 {store%}를 그 블록에 저장(최대 = 최대 체력 {storeMax%}). 저장이 최대 체력 {useMin%} 이상일 때 쓰면 저장분 ×{useMult} 피해 + 그만큼 흡혈 회복(혈 흡혈과 같은 전투 상한), 저장은 {keep%}만 남는다 | 바 첫 칸에 혈 블록 1개 고정 (사용해도 유지)<br>고정 혈 블록은 더 생기지 않음 · 다른 혈 블록은 평소대로 생성<br>받은 피해의 {store%}를 그 블록에 저장 (최대 = 최대 체력의 {storeMax%})<br>저장량이 최대 체력의 {useMin%} 이상일 때 사용 시 저장량 ×{useMult} 만큼 피해 · 그 피해만큼 흡혈 회복 (혈 흡혈과 같은 전투 상한)<br>사용 후 저장량의 {keep%}만 남음 |  |
| t4:blood:physical · hollow · 해방 | 써도 저장 {keep%} 남음 · 최대 = 최대 체력 {storeMax%} | 사용 후 저장량의 {keep%} 유지 · 저장 최대 = 최대 체력의 {storeMax%} |  |
| t4:blood:physical · hollow · 특수 블록 vessel | 저장된 피해 ×{useMult} 피해 + 그만큼 회복 | 저장된 피해 ×{useMult} 만큼 피해 · 그만큼 회복 |  |
| t4:blood:physical · shinigami · 고유 능력 | 잃은 체력 1%당 일반 공격 피해 +{perLostPower%} · 일반 공격 간격 −{perLostInterval%}. 혈 블록을 쓰면 다음 일반 공격 피해의 체인 수×{healPerChain%} 회복 | 잃은 체력 1%당 일반 공격 피해 +{perLostPower%} · 일반 공격 간격 −{perLostInterval%}<br>혈 블록 사용 시 다음 일반 공격 피해의 (체인 수 × {healPerChain%}) 만큼 체력 회복 |  |
| t4:blood:physical · shinigami · 해방 | 만해 {releaseSeconds}초 · 체력이 {hpFloor} 아래로 안 떨어짐 · 만해 중 생긴 혈 블록 1개당 치명 확률 +{critPerBlood%}p·치명 피해 +{critDmgPerBlood%}(상한 무시) | 만해 {releaseSeconds}초 · 체력이 {hpFloor} 아래로 떨어지지 않음<br>만해 중 생긴 혈 블록 1개당 치명 확률 +{critPerBlood%}p · 치명 피해 +{critDmgPerBlood%} (치명 확률 상한 무시) |  |
| t4:water:mixed · hollow · 고유 능력 | 블록을 쓰면(원래 피해 그대로) 다음 일반 공격 — 1체인 {hits1}회·2체인 {hits2}회·3체인 {hits3}회 — 치명 확률 +{crit@critGrow%}p(블록 치명은 그대로). 다시 쓰면 남은 횟수에 더한다(최대 {max}회) | 블록 피해는 그대로<br>블록 사용 시 다음 일반 공격 1체인 {hits1}회 · 2체인 {hits2}회 · 3체인 {hits3}회 동안 치명 확률 +{crit@critGrow%}p (남은 횟수에 더함, 최대 {max}회) |  |
| t4:water:mixed · hollow · 해방 | 치명 확률 +{crit@critGrow%}p · 최대 {max}회 | 일반 공격 치명 확률 +{crit@critGrow%}p · 최대 {max}회 |  |
| t4:water:mixed · shinigami · 고유 능력 | 블록이 치명으로 맞으면 다음 일반 공격 {hits}회 치명 확정 | 블록 치명 시 다음 일반 공격 {hits}회 치명 확정 |  |
| t4:water:mixed · shinigami · 해방 | {hits}회 | 치명 확정 {hits}회 |  |
| t4:fire:mixed · hollow · 고유 능력 | 불 블록을 쓰면 적에게 화상 +체인 수×{burnPerChain#}. 화상을 1번 걸 때마다 {seconds}초 동안 열기 1 — 열기 1당 자기 블록(불·교) 생성 확률 +{spawnPer%}p · 주는 피해 +{dealtPer@dealtGrow%}(스택마다 따로, 최대 {max}) | 불 블록 사용 시 적에게 화상 +(체인 수 × {burnPerChain#}) 부여<br>불 블록 사용 시 열기 스택 +1 (최대 {max}스택 · 스택마다 지속 {seconds}초)<br>열기 1스택당 자기 블록(불·교) 생성 확률 +{spawnPer%}p · 주는 피해 +{dealtPer@dealtGrow%} | 옛 '화상을 1번 걸 때마다 열기 1' = 엔진은 불 블록 사용마다(같은 순간) — 코드 기준 |
| t4:fire:mixed · shinigami · 고유 능력 | 불 블록을 쓰면 다음 일반 공격 체인 수×{perChain}대가 불칼(대당 블록 1단계 피해 {bladePower%} 불 추가 피해, 지능), 남은 불칼에 더함(최대 {maxBlades}) | 불 블록 사용 시 불칼 충전 +(체인 수 × {perChain})회 (남은 횟수에 더함, 최대 {maxBlades}회)<br>불칼 일반 공격: 블록 1단계 피해의 {bladePower%} 만큼 불 피해 추가 (지능 기준) |  |
| t4:fire:mixed · shinigami · 해방 | 불칼 일반 공격마다 적에게 화상 +{bladeBurn#} · 불칼 최대 {maxBlades} | 불칼 일반 공격 시 적에게 화상 +{bladeBurn#} 부여 · 불칼 최대 {maxBlades}회 |  |
| t4:earth:mixed · hollow · 고유 능력 | 블록은 원래 피해 + 방어막(체인 수×최대 체력 {perChain%}, {shieldSeconds}초). 방어막이 받은 피해의 {reflect@reflectGrow%}를 적에게 반사(강공격으로 받은 피해는 반사 안 함) | 블록 피해는 그대로<br>블록 사용 시 방어막 +최대 체력의 (체인 수 × {perChain%}) (지속 {shieldSeconds}초)<br>방어막이 막은 피해의 {reflect@reflectGrow%}를 적에게 반사 (강공격은 반사 안 함) |  |
| t4:earth:mixed · hollow · 해방 | 반사 {reflect@reflectGrow%} | 반사 = 방어막이 막은 피해의 {reflect@reflectGrow%} |  |
| t4:earth:mixed · shinigami · 고유 능력 | 블록을 쓰면 방어막 +최대 체력 체인 수×{perChain%}(더함, 최대 {cap%}). 방어막이 남은 동안 일반 공격에 흙 추가 피해 +{extra%} | 블록 사용 시 방어막 +최대 체력의 (체인 수 × {perChain%}) (최대 체력의 {cap%}까지)<br>방어막이 남아 있는 동안 일반 공격 적중 시 그 일반 공격 피해의 {extra%} 만큼 흙 피해 추가 |  |
| t4:earth:mixed · shinigami · 해방 | 체인당 {perChain%} · 흙 추가 피해 +{extra%} | 방어막 체인당 최대 체력의 {perChain%} · 흙 피해 추가 = 일반 공격 피해의 {extra%} |  |
| t4:thunder:mixed · hollow · 고유 능력 | 2체인을 2번 연달아 쓰면(사이 다른 블록 없음) 바 끝에 특수 블록 「낙뢰」(최대 {maxOnBar}개). 낙뢰 = 체인 안 됨·늘 단일 — 뇌 1체인 피해 + {seconds@boltSecondsGrow}초 동안 일반 공격 간격 −{cut@cutGrow%}(다시 쓰면 시간 새로) | 2체인을 {streak}회 연달아 사용 시 (사이에 다른 블록 없음) 바 끝에 특수 블록 「낙뢰」 생성 (최대 {maxOnBar}개까지)<br>「낙뢰」: 체인 안 됨 · 사용 시 뇌 블록 1체인 피해 + {seconds@boltSecondsGrow}초 동안 일반 공격 간격 −{cut@cutGrow%} (다시 쓰면 시간 갱신) |  |
| t4:thunder:mixed · hollow · 해방 | {seconds@boltSecondsGrow}초 · 간격 −{cut@cutGrow%} | 지속 {seconds@boltSecondsGrow}초 · 일반 공격 간격 −{cut@cutGrow%} |  |
| t4:thunder:mixed · hollow · 특수 블록 bolt | 뇌 1체인 피해 + {seconds}초 동안 일반 공격 간격 −{cut%} | 사용 시 뇌 블록 1체인 피해 + {seconds}초 동안 일반 공격 간격 −{cut%} |  |
| t4:thunder:mixed · shinigami · 고유 능력 | 블록은 원래 피해 그대로 + 쓰면 {seconds@hasteSecondsGrow}초 동안 일반 공격 간격 −{cut@hasteGrow}초(겹치지 않고 갱신) | 블록 피해는 그대로<br>블록 사용 시 {seconds@hasteSecondsGrow}초 동안 일반 공격 간격 −{cut@hasteGrow}초 (겹치지 않고 갱신) |  |
| t4:thunder:mixed · shinigami · 해방 | {seconds@hasteSecondsGrow}초 동안 −{cut@hasteGrow}초 | 지속 {seconds@hasteSecondsGrow}초 · 일반 공격 간격 −{cut@hasteGrow}초 |  |
| t4:thunder:special · hollow · 고유 능력 | 2체인을 쓴 바로 다음에 3체인을 쓰면 {fieldSeconds}초 자기장 필드 — 초당 적 최대 체력 {fieldDot@dotGrow%} 피해 · 적 공격 속도 −{slow%}. 2체인을 2번 연달아 쓰면 {stormSeconds}초 강화 자기장(보통 필드를 대신) — 초당 {stormDot@dotGrow%} · 적 마법방어 −{magicCut%} · 공격 속도 −{slow%}. 켜진 동안 다시 조건을 채우면 시간만 새로(겹치지 않음) | 2체인 사용 직후 3체인 사용 시 자기장 필드 (지속 {fieldSeconds}초)<br>· 초당 적 최대 체력의 {fieldDot@dotGrow%} 피해 · 적 공격 속도 −{slow%}<br>2체인을 {streak}회 연달아 사용 시 강화 자기장 (지속 {stormSeconds}초, 보통 필드 대신)<br>· 초당 적 최대 체력의 {stormDot@dotGrow%} 피해 · 적 마법방어 −{magicCut%} · 적 공격 속도 −{slow%}<br>켜진 동안 조건을 다시 채우면 시간만 갱신 |  |
| t4:thunder:special · hollow · 해방 | 필드 {fieldSeconds}초 · 강화 {stormSeconds}초 · 마법방어 −{magicCut%} | 필드 {fieldSeconds}초 · 강화 자기장 {stormSeconds}초 · 적 마법방어 −{magicCut%} |  |
| t4:thunder:special · shinigami · 고유 능력 | 1체인을 쓰고 {gap1}초 안에 2체인을, 그 2체인을 쓰고 {gap2}초 안에 3체인을 쓰면(시간은 앞 블록 모션이 끝난 뒤부터) 「벽력 낙뢰」 — 그 3체인 피해 ×{boltMult@boltGrow} 뇌 피해를 한 번 더 준다 | 1체인 사용 후 {gap1}초 안에 2체인, 그 뒤 {gap2}초 안에 3체인 사용 시 「벽력 낙뢰」 (시간은 앞 블록 모션이 끝난 뒤부터)<br>「벽력 낙뢰」: 그 3체인 피해 ×{boltMult@boltGrow} 만큼 뇌 피해 추가 |  |
| t4:thunder:special · shinigami · 해방 | 이어 쓰는 시간 {gap1}초·{gap2}초 · 「벽력 낙뢰」 ×{boltMult@boltGrow} | 이어 쓰는 시간 {gap1}초 · {gap2}초 · 「벽력 낙뢰」 = 3체인 피해 ×{boltMult@boltGrow} |  |
| t4:poison:special · hollow · 고유 능력 | 3체인을 쓰면 다음에 새로 생기는 블록 1개가 독 블록. 블록은 원래 피해 + 체인 수만큼 독 스택, {need}스택에 닿으면 적에게 독({venomSeconds}초, 초당 적 최대 체력 {venomDot@venomGrow%}, 다시 걸리면 시간 새로) 뒤 스택 0 | 블록 피해는 그대로<br>3체인 사용 시 다음에 새로 생기는 블록 1개가 독 블록<br>블록 사용 시 독 스택 +체인 수<br>독 {need}스택 도달 시 스택 모두 소모, 적에게 맹독 부여 (지속 {venomSeconds}초, 다시 걸리면 시간 갱신)<br>· 맹독: 초당 적 최대 체력의 {venomDot@venomGrow%} 피해 |  |
| t4:poison:special · hollow · 해방 | {need}스택 · 독 {venomSeconds}초 | 맹독에 필요한 독 {need}스택 · 맹독 지속 {venomSeconds}초 |  |
| t4:poison:special · shinigami · 고유 능력 | 독 블록을 쓰면 적에게 칠보 +체인 수(최대 {chilboMax#}, 안 사라짐). 칠보가 {need#} 이상이면 칠보 {need#}를 써서 특수 블록 「단혼」을 만든다(바에 1개까지). 「단혼」을 쓰면 블록 1단계 ×{danPower} 독 피해, {hondokSeconds}초 동안 혼독 — 적의 독 지속 피해 +{hondok@hondokGrow%} | 독 블록 사용 시 적에게 칠보 스택 +체인 수 부여 (최대 {chilboMax#}스택)<br>칠보 {need#}스택 이상일 때 칠보 {need#}스택 소모, 특수 블록 「단혼」 생성 (바에 1개까지)<br>「단혼」 사용 시 블록 1단계 피해 ×{danPower} 독 피해 · 적에게 혼독 부여 (지속 {hondokSeconds}초)<br>· 혼독: 적이 받는 독 지속 피해 +{hondok@hondokGrow%} |  |
| t4:poison:special · shinigami · 해방 | 혼독 {hondokSeconds}초 · 독 지속 피해 +{hondok@hondokGrow%} | 혼독 지속 {hondokSeconds}초 · 적이 받는 독 지속 피해 +{hondok@hondokGrow%} |  |
| t4:poison:special · shinigami · 특수 블록 danhon | 쓰면 독 피해 + 혼독(적의 독 지속 피해 +) | 사용 시 블록 1단계 피해 ×{danPower} 독 피해 · 적에게 혼독 부여 (적이 받는 독 지속 피해 +{hondok%}) |  |
| h4:hunter · hollow · 고유 능력 | 펫을 데려온 전투에서만: 펫이 {petEvery}초마다 바 맨 앞 노멀 블록 1개를 사냥꾼 블록으로 바꾼다(사냥꾼 블록끼리만 체인). 노멀 블록이 없고 바가 사냥꾼 블록뿐이면 그중 1개를 강화(강화 1개당 그 체인 위력 +{plusPer%}). 사냥꾼 블록을 쓰면 펫이 같이 그 피해의 {petShare%}를 더 준다 | 펫을 데려온 전투에서만 발동<br>펫이 {petEvery}초마다 바 맨 앞 노멀 블록 1개를 사냥꾼 블록으로 변환 (사냥꾼 블록끼리만 체인)<br>노멀 블록이 없고 바가 사냥꾼 블록뿐이면 그중 1개를 강화<br>강화된 사냥꾼 블록 1개당 그 블록 피해 +{plusPer%}<br>블록 사용 시 펫이 그 블록 피해의 {petShare%} 만큼 추가 피해 | 옛 글 '사냥꾼 블록을 쓰면' — 엔진 규칙은 블록 종류 거르기 없음(모든 블록) → 코드 기준 '블록 사용 시'. 확인 |
| h4:hunter · shinigami · 고유 능력 | 펫 칸 +{petSlots}(2번째 펫 피해 {pet2Power%}). 일반 공격마다 표식 +1(최대 {maxMarks}, 다 차면 다음 공격에 0), 표식당 펫 공격력 +{perMark%} | 펫 칸 +{petSlots} (2번째 펫 피해 {pet2Power%})<br>일반 공격 시 표식 스택 +1 (최대 {maxMarks}스택, 다 찬 다음 공격에 0)<br>표식 1스택당 펫 공격력 +{perMark%} |  |
| h4:hunter · shinigami · 해방 | 표식당 내 치명 피해 +{critPerMark%} · 최대 {maxMarks} | 표식 1스택당 내 치명 피해 +{critPerMark%} · 표식 최대 {maxMarks}스택 |  |
| t4:normal:special · shinigami · 고유 능력 | 이 진화체만 체인 상한 {chainMax}. 4체인 = 3체인 기술 피해 ×{x4} 「사현」, 쓰면 블록 {made}개가 바로 생긴다 | 이 진화체만 체인 상한 {chainMax}<br>4체인 「사현」 = 3체인 피해 ×{x4}<br>4체인 사용 시 블록 {made}개 즉시 생성 |  |
| t4:normal:special · shinigami · 해방 | 체인 상한 {chainMax} · 5체인 = 3체인 기술 ×{x5} 「칠성」 · 4체인 이상이면 블록 {made}개 바로 | 체인 상한 {chainMax} · 5체인 「칠성」 = 3체인 피해 ×{x5}<br>4체인 이상 사용 시 블록 {made}개 즉시 생성 |  |
| t4:earth:special · hollow · 고유 능력 | 블록은 원래 피해 + 방어막 {shieldSeconds}초(1·2·3체인 = 최대 체력 {s1@shieldGrow%}/{s2@shieldGrow%}/{s3@shieldGrow%}). {shieldSeconds}초 끝까지 남은 방어막 ×{endMult} 만큼 적에게 피해 1번 | 블록 피해는 그대로<br>블록 사용 시 방어막 (지속 {shieldSeconds}초): 1체인 최대 체력의 {s1@shieldGrow%} · 2체인 {s2@shieldGrow%} · 3체인 {s3@shieldGrow%}<br>방어막이 {shieldSeconds}초 끝까지 남으면 남은 방어막 ×{endMult} 만큼 적에게 피해 |  |
| t4:earth:special · hollow · 해방 | 방어막 {shieldSeconds}초 · 남은 방어막 ×{endMult} | 방어막 지속 {shieldSeconds}초 · 남은 방어막 ×{endMult} 만큼 피해 |  |
| t4:earth:special · shinigami · 고유 능력 | 바에서 흙 블록 3개가 한 묶음(3체인)으로 모여 {hardSeconds}초 지나면 '굳음'. 굳은 3체인을 쓰면 피해 +{hardBonus%} + 방어막 최대 체력 {hardShield%}(굳지 않은 3체인은 방어막 없음) | 바에서 흙 블록 3개가 한 묶음(3체인)으로 {hardSeconds}초 유지 시 '굳음'<br>굳은 3체인 사용 시 그 블록 피해 +{hardBonus%} · 방어막 +최대 체력의 {hardShield%} |  |
| t4:earth:special · shinigami · 해방 | 굳는 시간 {hardSeconds}초 · 굳은 3체인 피해 +{hardBonus%} · 방어막 {hardShield%} | 굳는 시간 {hardSeconds}초 · 굳은 3체인 피해 +{hardBonus%} · 방어막 최대 체력의 {hardShield%} |  |
| h4:fusion:water+earth · hollow · 고유 능력 | 흙 블록을 쓰면 수비 자세, 물 블록을 쓰면 반격 자세(처음 = 수비). 수비 자세: 일반 공격마다 그 피해의 {guardShield%}만큼 방어막(최대 체력 {guardCap%}까지), 방어막이 막은 피해의 {store%}를 다음 일반 공격에 흙 피해로 더한다. 반격 자세: 맞으면 잃은 체력(최대 체력 1%당) 치명 확률 +{critPer%}p·치명 피해 +{critDmgPer%}, {counterSeconds}초(최대 +{critMax%}p·+{critDmgMax%}) | 흙 블록 사용 시 수비 자세 · 물 블록 사용 시 반격 자세 (처음은 수비 자세)<br>수비 자세: 일반 공격 시 그 일반 공격 피해의 {guardShield%} 만큼 방어막 (최대 체력의 {guardCap%}까지)<br>· 방어막이 막은 피해의 {store%}를 다음 일반 공격에 흙 피해로 추가<br>반격 자세: 피격 시 잃은 체력(최대 체력 대비) 1%당 치명 확률 +{critPer%}p · 치명 피해 +{critDmgPer%} (지속 {counterSeconds}초)<br>· 일반 공격·블록 모두 적용 · 최대 +{critMax%}p · +{critDmgMax%} |  |
| h4:fusion:water+earth · shinigami · 고유 능력 | 흙 블록을 쓰면 방어막(최대 체력 × 1·2·3체인 {s1%}·{s2%}·{s3%}, {shieldSeconds}초)과 적에게 흙 스택 +체인 수(최대 {earthMax#}). 물 블록을 쓰면 체인 수만큼 흙 스택을 진흙 스택으로 바꾼다(최대 {mudMax#}, 안 사라짐). 진흙 1당 적 공격 속도 −{mudSlow%}. 진흙이 있으면 일반 공격마다 남은 방어막 × {mudHit@mudGrow%} 흙 피해를 더 준다 | 흙 블록 사용 시 방어막 (지속 {shieldSeconds}초): 1체인 최대 체력의 {s1%} · 2체인 {s2%} · 3체인 {s3%}<br>흙 블록 사용 시 적에게 흙 스택 +체인 수 부여 (최대 {earthMax#}스택)<br>물 블록 사용 시 흙 스택을 체인 수만큼 소모, 소모한 만큼 진흙 스택 부여 (최대 {mudMax#}스택)<br>진흙 1스택당 적 공격 속도 −{mudSlow%}<br>진흙이 있고 방어막이 남아 있으면 일반 공격 시 남은 방어막 양의 {mudHit@mudGrow%} 만큼 흙 피해 추가 |  |
| h4:fusion:fire+thunder · hollow · 고유 능력 | 불 3체인을 쓰면 바 끝 빈 칸에 뇌 블록 {gift#}개, 뇌 3체인을 쓰면 불 블록 {gift#}개가 생긴다(받은 블록이 낀 3체인은 다시 블록을 주지 않음). 그 뒤 처음 쓰는 반대 속성 블록이 3체인이면 위력 +{bonus%}. 블록 피해 {baseCut%} | 블록 피해 {baseCut%}<br>불 3체인 사용 시 바 끝 빈 칸에 뇌 블록 {gift#}개 · 뇌 3체인 사용 시 불 블록 {gift#}개 생성 (받은 블록이 낀 3체인은 블록을 주지 않음)<br>그 뒤 처음 쓰는 반대 속성 블록이 3체인이면 그 블록 피해 +{bonus%} |  |
| h4:fusion:fire+thunder · shinigami · 고유 능력 | 불·뇌 블록은 서로 섞여 체인이 된다(불·뇌가 섞인 체인은 피해 {mixCut%}). 3체인 구성마다(순서 무관) — 불3: 화상을 모두 써서 1개당 그 블록 위력 +{perBurn%} · 불2뇌1: 화상 +{burnPlus#} · 불1뇌2: 화상 +{holdBurn#}, 다음 일반 공격 {holdHits#}번은 화상이 줄지 않는다 · 뇌3: 다음 일반 공격 {boltHits#}번에 블록 1단계 ×{boltPower} 뇌 피해를 더 준다 | 불·뇌 블록은 서로 섞여 체인됨 (섞인 체인은 그 블록 피해 {mixCut%})<br>블록 생성 속도 {mixSpawn%}<br>3체인 구성별 효과 (순서 무관)<br>· 불3: 화상 스택을 모두 소모, 소모한 1스택당 그 블록 피해 +{perBurn%}<br>· 불2·뇌1: 적에게 화상 +{burnPlus#} 부여<br>· 불1·뇌2: 적에게 화상 +{holdBurn#} 부여 · 다음 일반 공격 {holdHits#}회 동안 화상 스택이 줄지 않음<br>· 뇌3: 다음 일반 공격 {boltHits#}회에 블록 1단계 피해 ×{boltPower} 만큼 뇌 피해 추가 | '블록 생성 속도 −30%'(mixSpawn) 줄은 옛 글에 없던 것 — 엔진 passive spawnSpeed 그대로 글만 추가. 확인 |
| h4:restraint · hollow · 고유 능력 | 블록을 쓰면 다음 일반 공격 체인 수×{perChain#}번이 강화된다(남은 횟수에 더함, 최대 {moonMax#}) — 강화 일반 공격 피해 +{moonPower@moonGrow%} | 블록 사용 시 다음 일반 공격 (체인 수 × {perChain#})회 강화 (남은 횟수에 더함, 최대 {moonMax#}회)<br>강화 일반 공격: 일반 공격 피해 +{moonPower@moonGrow%} |  |
| h4:restraint · shinigami · 고유 능력 | 일반 공격이 없다 — 피해는 블록으로만(블록 생성 속도 +{spawn%}·블록 피해 +{power%}). 1·2체인 블록은 피해 {weakNeg%}, 쓰면 매화 +체인 수(최대 {plumMax#}, 안 사라짐). 3체인을 쓰면 매화를 모두 써서 1개당 그 블록 위력 +{perPlum@plumGrow%} | 일반 공격 없음<br>블록 생성 속도 +{spawn%} · 블록 피해 +{power%}<br>1·2체인 블록 피해 {weakNeg%}<br>1·2체인 사용 시 매화 스택 +체인 수 (최대 {plumMax#}스택)<br>3체인 사용 시 보유 중인 매화 스택을 모두 소모하고, 소모한 1스택당 그 블록 피해 +{perPlum@plumGrow%} |  |
| h4:awakened · hollow · 고유 능력 | 일반 공격 {every#}번째마다 특수 공격 — 피해 +{shot@shotGrow%} · 방어 {pierce%} 무시. 블록 몸동작 동안은 일반 공격이 멈춘다 | 일반 공격 {every#}회째마다 특수 공격: 그 일반 공격 피해 +{shot@shotGrow%} · 적 방어 {pierce%} 무시<br>블록 모션 동안 일반 공격 정지 |  |
| h4:awakened · shinigami · 고유 능력 | 특수 효과 없이 일반 공격·블록 피해 +{power@powerGrow%} | 일반 공격 피해 +{power@powerGrow%} · 블록 피해 +{power@powerGrow%} |  |
| h4:stable · hollow · 고유 능력 | 블록이 저절로 나오지 않고 일반 공격 {every#}번마다 1개 생긴다. 블록은 피해가 없고 쓰면 리스크 −{riskCut#}. 리스크가 0일 때 블록을 쓰면 다음 일반 공격 체인 수만큼 피해 +{calmPower%}. 일반 공격 피해 +{power@powerGrow%} | 블록이 저절로 생기지 않음, 일반 공격 {every#}회마다 블록 1개 생성<br>블록은 피해 없음, 사용 시 리스크 −{riskCut#}<br>리스크 0일 때 블록 사용 시 다음 일반 공격 (체인 수)회 피해 +{calmPower%}<br>일반 공격 피해 +{power@powerGrow%} |  |
| h4:stable · hollow · 해방 | 일반 공격 {every#}번마다 블록 1개 | 일반 공격 {every#}회마다 블록 1개 생성 |  |
| h4:stable · shinigami · 고유 능력 | 해방이 없다. 3체인을 {calmEvery#}번 쓸 때마다 {calmSeconds@calmGrow}초 동안 해방 효과 「명경」 — 공격 속도 +{calmAspd%}·블록 생성 속도 +{calmSpawn%}·주는 피해 +{calmDealt%}(해방 상태·모션·해방 블록은 없음) | 해방 없음<br>3체인 {calmEvery#}회 사용마다 {calmSeconds@calmGrow}초 동안 「명경」 (해방 상태·모션·해방 블록 없음)<br>· 공격 속도 +{calmAspd%} · 블록 생성 속도 +{calmSpawn%} · 주는 피해 +{calmDealt%} |  |
| h4:fail · hollow · 고유 능력 | 체력이 약하다 — 최대 체력 −{hpLow%}. 일반 공격 1번 = 지침 1, 블록 1번 = 지침 {perBlock#} — 지침 {tiredMax#}이면 {restSeconds}초 동안 헉헉대며 쉰다(일반 공격·블록 사용 없음, 블록은 계속 생김). 대신 일반 공격 피해 +{power%}·블록 피해 +{bpower%} | 최대 체력 −{hpLow%}<br>일반 공격 1회 = 지침 스택 +1 · 블록 1회 = 지침 스택 +{perBlock#}<br>지침 {tiredMax#}스택 도달 시 {restSeconds}초 동안 휴식 (일반 공격·블록 사용 불가, 블록 생성은 계속)<br>일반 공격 피해 +{power%} · 블록 피해 +{bpower%} |  |
| h4:fail · shinigami · 고유 능력 | 허술하다 — 일반 공격은 {basicMiss%} 확률로 빗나가고, 블록은 {blockMiss%} 확률로 한 체인 낮게 나간다(1체인은 빗나감). 대신 일반 공격 피해 +{power%}·블록 피해 +{bpower%} | 일반 공격 {basicMiss%} 확률로 빗나감<br>블록 {blockMiss%} 확률로 1체인 낮게 발동 (1체인은 빗나감)<br>일반 공격 피해 +{power%} · 블록 피해 +{bpower%} |  |
| h4:complete · hollow · 고유 능력 | 주속성이 불 → 흙 → 물 → 뇌 순으로 돈다(처음 = 불). 2체인을 쓰면 다음 주속성으로 바뀌고, 2체인 말고 블록을 {switchAt#}개 쓰면 저절로 바뀐다. 주속성 속성 피해 +(물·불·흙·뇌 속성 피해 중 가장 높은 값) +{mainFlat%}, 주속성 블록이 {mainWeight%} 더 자주 나온다 | 주속성이 불 → 흙 → 물 → 뇌 순으로 바뀜 (처음은 불)<br>2체인 사용 시 다음 주속성으로 변경 · 2체인 외 블록 {switchAt#}개 사용 시 자동 변경<br>주속성 속성 피해 +(물·불·흙·뇌 속성 피해 중 가장 높은 값) +{mainFlat%}<br>주속성 블록 출현 확률 +{mainWeight%} |  |
| h4:complete · shinigami · 고유 능력 | 물·불·흙·뇌 블록을 쓰면 그 빛깔이 켜진다(안 꺼짐). 켜진 빛깔 1개당 주는 피해 +{perLight%}. 네 빛깔이 다 켜진 뒤 쓰는 블록 1개는 위력 +{fullBonus%} — 그 뒤 빛깔이 모두 꺼진다. 일반 공격 {every#}번마다 블록 1개가 더 생긴다. 블록 피해 {baseCut%} | 블록 피해 {baseCut%}<br>물·불·흙·뇌 블록 사용 시 그 빛깔이 켜짐<br>켜진 빛깔 1개당 주는 피해 +{perLight%}<br>네 빛깔이 모두 켜진 뒤 블록 사용 시 그 블록 피해 +{fullBonus%}, 이후 빛깔 모두 꺼짐<br>일반 공격 {every#}회마다 블록 1개 추가 생성 |  |

## 2. 속성 공통 (`elementCommon` — 그 속성 진화체 고유 능력 끝에 붙음)

| 속성 | 전 | 후 |
|---|---|---|
| earth | 방어막이 깨지거나 사라지면 그 방어막 ×{quakeMult} 흙 피해 + 적 경직 {quakeStun}초 | 방어막이 깨지거나 시간이 다 돼 사라질 때 그 방어막 양 ×{quakeMult} 만큼 흙 피해 · 적 경직 {quakeStun}초 |
| fire | 화상: 불 블록을 쓰면 적에게 화상 +{burnAdd#}(최대 {burnMax#}, 시간으로 안 사라짐). 일반 공격·블록이 맞을 때마다 화상 1을 써서 그 공격 피해 × 화상 수 × {burnPct@burnGrow%} 만큼 방어·정신력 무시 불 피해를 더 준다 | 화상: 불 블록 사용 시 적에게 화상 +{burnAdd#} 부여 (최대 {burnMax#}스택)<br>· 일반 공격·블록 적중 시 화상 1스택 소모, 그 공격 피해 × 화상 스택 × {burnPct@burnGrow%} 만큼 방어·정신력 무시 불 피해 추가 |

## 3. 4단계 한 줄 특성 (`uniques.json` traits — 화면 글은 아래 4의 코드 조립 줄)

| 특성 | 전 | 후 |
|---|---|---|
| aspd10 | 공격 속도가 오른다. | 공격 속도 증가 |
| crit6 | 일반 공격 치명타 확률이 오른다. | 일반 공격 치명 확률 증가 |
| blockCrit6 | 블록 치명타 확률이 오른다. | 블록 치명 확률 증가 |
| chain3Power | 3체인 블록 위력이 오른다. | 3체인 블록 피해 증가 |
| offenseMax | 피해를 공격력·지능 중 높은 쪽으로 계산한다. | 피해를 공격력·지능 중 높은 쪽 기준으로 계산 |
| critDmg10 | 치명타 피해가 오른다. | 치명 피해 증가 |
| blockPower8 | 블록 위력이 오른다. | 블록 피해 증가 |
| spawnCut6 | 블록 생성 간격이 줄어든다. | 블록 생성 간격 감소 |
| aspd6 | 공격 속도가 오른다. | 공격 속도 증가 |
| drain3 | 주는 피해 일부만큼 체력을 회복한다. | 주는 피해의 일부만큼 체력 회복 |
| poisonDot12 | 내가 거는 독의 지속 피해가 오른다. | 내가 부여한 독의 지속 피해 증가 |
| obliteration | 적 체력이 처형선 아래면 일반 공격이 처형한다. 강적·보스는 처형 대신 그 아래에서 주는 피해가 커진다. | 적 체력이 처형선 아래일 때 일반 공격 적중 시 처형<br>강적·보스는 처형 대신 처형선 아래에서 주는 피해 증가 |
| blockPower6 | 블록 피해가 오른다. | 블록 피해 증가 |
| fireDmg8 | 불 속성 피해가 오른다. | 불 속성 피해 증가 |
| earthDmg8 | 흙 속성 피해가 오른다. | 흙 속성 피해 증가 |

## 4. 코드가 조립하는 특성 줄 (`src/engine/evolution/formAbilities.ts` effectSummary · `src/engine/traitShop.ts`)

| 곳 | 전 | 후 |
|---|---|---|
| 블록 피해 특성(균형 등) | 블록 위력 +n% | 블록 피해 +n% |
| 4단계 n체인 특성 | n체인 블록 위력 +n% | n체인 블록 피해 +n% |
| 피의 갈증 | 체력 n% 이하에서 공격 최대 +n% | 체력 n% 이하에서 내 공격 피해 최대 +n% |
| 점점 강해짐(rampUp) | n초마다 공격 +n% | n초마다 내 공격 피해 +n% |
| 불씨 쌓기 | … 1개당 일반 공격 +n% | … 1개당 일반 공격 피해 +n% |
| 물살 | 일반 공격이 연속으로 맞을 때마다 +n% | 일반 공격 연속 적중 시마다 일반 공격 피해 +n% |
| 단련 | 블록 1개 쓸 때마다 일반 공격 +n% | 블록 1개 사용 시마다 일반 공격 피해 +n% |
| 특성 상점 탈착 특성(집중) | 블록 치명 +n%p | 블록 치명 확률 +n%p |

## 5. 4단계 특성 풀 (`src/data/evolution/traitPool4.json` — 진화 결과·특성 칸 화면)

| 특성 | 전 | 후 |
|---|---|---|
| 질긴 몸 (jilgin) | 공격받을 때 {chance%} 확률로 그 피해 반감 | 피격 시 {chance%} 확률로 받는 피해 −50% |
| 기합 (gihap) | 전투마다 첫 일반 공격 {n#}번 피해 +{bonus%} | 전투마다 첫 일반 공격 {n#}회 일반 공격 피해 +{bonus%} |
| 단짝 (danjjak) | 적 체력이 많이 남았을수록 일반 공격 피해 증가 (적 체력 100%일 때 +{max%}) | 적 체력이 많이 남았을수록 일반 공격 피해 증가 (적 체력 100%일 때 +{max%}) |
| 강타 (kangta) | 일반 공격 {every#}번째마다 피해 +{bonus%} | 일반 공격 {every#}회째마다 그 일반 공격 피해 +{bonus%} |
| 연속 시전 (yeonsok) | 블록을 쓰고 {window#}초 안에 다시 블록을 쓰면 그 블록 피해 +{bonus%} | 블록 사용 후 {window#}초 안에 다시 블록 사용 시 그 블록 피해 +{bonus%} |
| 응집 (eungjip) | 3체인 블록을 쓰면 다음 블록 {n#}개 피해 +{bonus%} | 3체인 블록 사용 시 다음 블록 {n#}개 피해 +{bonus%} |
| 냉정 (naengjeong) | 리스크 오르는 양 −{pct%} | 리스크 증가량 −{pct%} |
| 수습 (suseup) | 이기면 체력 {pct%} 회복 | 전투 승리 시 최대 체력의 {pct%} 회복 |
| 급소 노리기 (geupso-norigi) | 일반 공격 치명 +{basic%p} | 일반 공격 치명 확률 +{basic%p} |
| 물길 (mulgil) | 일반 공격이 치명이면 다음 일반 공격이 {secs#}초 빨리 나감 | 일반 공격 치명 시 다음 일반 공격이 {secs#}초 빨리 발동 |
| 역류 (yeongnyu) | 공격받으면 {secs#}초 동안 일반 공격 치명 +{crit%p} | 피격 시 {secs#}초 동안 일반 공격 치명 확률 +{crit%p} |
| 급소 (geupso) | 치명 일반 공격 피해가 내 치명 확률 1%p당 {per#}% 더 커짐 | 치명 일반 공격 피해 +(내 치명 확률 1%p당 {per#}%) |
| 밀물 (milmul) | 바에 쌓인 블록 1개당 쓰는 블록 치명 +{per%p} (최대 {max#}개) | 바에 쌓인 블록 1개당 사용하는 블록 치명 확률 +{per%p} (최대 {max#}개) |
| 소용돌이 (soyongdori) | 블록이 치명이면 다음 블록 피해 +{bonus%} | 블록 치명 시 다음 블록 피해 +{bonus%} |
| 파문 (pamun) | 블록 치명 피해가 그 블록 체인 수 × {per%} 더 커짐 | 블록 치명 피해 +(그 블록 체인 수 × {per%}) |
| 물줄기 (muljulgi) | 일반 공격을 맞힌 뒤 {window#}초 안에 쓰는 블록 치명 +{crit%p} | 일반 공격 적중 후 {window#}초 안에 사용하는 블록 치명 확률 +{crit%p} |
| 신뢰 (sinroe) | 치명이 나면 {secs#}초 동안 치명 +{crit%p} (일반 공격·블록) | 치명 시 {secs#}초 동안 일반 공격·블록 치명 확률 +{crit%p} |
| 쌍물결 (ssangmulgyeol) | 일반 공격이 치명이면 다음 블록 +{bonus%}, 블록이 치명이면 다음 일반 공격 +{bonus%} | 일반 공격 치명 시 다음 블록 피해 +{bonus%}<br>블록 치명 시 다음 일반 공격 피해 +{bonus%} |
| 작열 (jagyeol) | 일반 공격 피해의 {basic%}를 방어 무시 피해로 더 줌 | 일반 공격 적중 시 그 일반 공격 피해의 {basic%} 만큼 방어 무시 피해 추가 |
| 격앙 (gyeogang) | 공격받으면 다음 일반 공격 1번 피해 +{bonus%} | 피격 시 다음 일반 공격 1회 피해 +{bonus%} |
| 투지 (tuji) | 일반 공격이 맞을 때마다 투지 +1 (최대 {max#}), 1개당 힘 +{per%} (폭주 중 꺼짐) | 일반 공격 적중 시 투지 스택 +1 (최대 {max#}스택)<br>투지 1스택당 힘 +{per%} (폭주 중 꺼짐) |
| 폭렬 (pongnyeol) | 일반 공격 {every#}번째마다 폭발해 피해 +{bonus%} | 일반 공격 {every#}회째마다 폭발, 그 일반 공격 피해 +{bonus%} |
| 열파 (yeolpa) | 블록 {every#}번째마다 피해 +{bonus%} | 블록 {every#}회째마다 그 블록 피해 +{bonus%} |
| 불꽃 해방 (bulkkot-haebang) | 블록 피해의 {block%}를 방어·정신력 무시 피해로 더 줌 | 블록 적중 시 그 블록 피해의 {block%} 만큼 방어·정신력 무시 피해 추가 |
| 연환 (yeonhwan) | 블록을 쓸 때마다 다음 블록 피해 +{per%} (최대 +{max%}, {decay#}초 동안 블록을 안 쓰면 0) | 블록 사용 시 다음 블록 피해 +{per%} (최대 +{max%})<br>{decay#}초 동안 블록을 안 쓰면 0 |
| 열기 (yeolgi) | 전투 {every#}초마다 힘·지능 +{per%} (최대 +{max%}) | 전투 {every#}초마다 힘·지능 +{per%} (최대 +{max%}) |
| 달아오름 (dalaoreum) | 일반 공격·블록 피해의 {basic%}를 방어·정신력 무시 피해로 더 줌 | 일반 공격·블록 적중 시 그 공격 피해의 {basic%} 만큼 방어·정신력 무시 피해 추가 |
| 양날 (yangnal) | 일반 공격 다음 블록, 블록 다음 일반 공격처럼 번갈아 맞히면 그 공격 피해 +{bonus%} | 일반 공격 → 블록 → 일반 공격처럼 번갈아 적중 시 그 공격 피해 +{bonus%} |
| 철권 (cheolgwon) | 공격받으면 받은 피해의 {ratio%}를 다음 일반 공격 피해에 더함 — {cd#}초마다 1번, 더하는 양은 내 일반 공격 피해의 {cap%}까지 | 피격 시 받은 피해의 {ratio%}를 다음 일반 공격 피해에 추가 ({cd#}초마다 1회, 최대 일반 공격 피해의 {cap%}) |
| 든든함 (deundeunham) | 전투마다 1번, 체력 {below%} 아래로 떨어지면 체력 {heal%} 회복 | 전투마다 1회, 체력이 {below%} 아래로 떨어지면 최대 체력의 {heal%} 회복 |
| 갑주 (gapju) | 한 번에 최대 체력 {above%}를 넘는 피해는 넘친 몫의 {cut%}를 막음 | 한 번에 최대 체력의 {above%}를 넘는 피해는 넘친 피해 −{cut%} |
| 절식 (jeolsik) | 모험 중 허기 오르는 양 −{pct%} | 모험 중 허기 증가량 −{pct%} |
| 흙벽 (heukbyeok) | 블록을 쓰면 {secs#}초 동안 방어막 (최대 체력 × 체인 수 × {perChain%}) | 블록 사용 시 방어막 +최대 체력의 (체인 수 × {perChain%}) (지속 {secs#}초) |
| 수호 (suho) | 공격받을 때마다 다음 블록 피해 +{bonus%} | 피격 시 다음 블록 피해 +{bonus%} |
| 굳건함 (gudgeonham) | 받은 피해가 쌓여 최대 체력 {at%}가 되면 다음 공격 1번 피해 무효 (쌓인 양은 다시 0부터) | 받은 피해가 쌓여 최대 체력의 {at%}가 되면 다음 피격 1회 피해 무효 (쌓인 양은 0으로) |
| 속공 (sokgong) | 공격 간격 −{pct%} | 일반 공격 간격 −{pct%} |
| 뇌명 (noemyeong) | 공격 간격이 노력치 한계보다 {step#}초 짧을 때마다 일반 공격 피해 +{per%} | 일반 공격 간격이 노력치 한계보다 {step#}초 짧을 때마다 일반 공격 피해 +{per%} |
| 질풍 (jilpung) | 공격 간격 −{secs#}초 (한계 0.3초 안) | 일반 공격 간격 −{secs#}초 (한계 0.3초) |
| 전광 (jeongwang) | 일반 공격 {every#}번을 맞히면 {secs#}초 동안 공격 간격이 한계(0.3초) | 일반 공격 {every#}회 적중 시 {secs#}초 동안 일반 공격 간격이 한계(0.3초) |
| 회복 (hoebok) | 전투가 끝날 때 바에 남은 블록 1개당 체력 {pct%} 회복 | 전투 종료 시 바에 남은 블록 1개당 최대 체력의 {pct%} 회복 |
| 격타 (gyeokta) | 블록을 쓰면 다음 일반 공격 {n#}번 피해 +{bonus%} | 블록 사용 시 다음 일반 공격 {n#}회 피해 +{bonus%} |
| 기습 (giseup) | 전투 시작 때 블록 +{n#}, 대신 그다음 블록 {slowNext#}개는 생기는 시간 +{slow%} | 전투 시작 시 블록 +{n#}개<br>그다음 블록 {slowNext#}개는 생성 시간 +{slow%} |
| 고양 (goyang) | 전투 {every#}초마다 힘·지능 +{per%} (최대 +{max%}) | 전투 {every#}초마다 힘·지능 +{per%} (최대 +{max%}) |
| 피의 굶주림 (piui-gumjurim) | 일반 공격 피해의 {pct%} 흡혈 (체력이 가득이면 그 몫을 다음 일반 공격에 더함) | 일반 공격 피해의 {pct%} 흡혈 (체력이 가득이면 그만큼 다음 일반 공격 피해에 추가) |
| 잃은 만큼 (ireun-mankeum) | 잃은 체력 1%당 일반 공격 +{per%} (최대 +{max%}) | 잃은 체력 1%당 일반 공격 피해 +{per%} (최대 +{max%}) |
| 쇠약 (soeyak) | 내 공격이 맞을 때마다 적 공격력 −{per%} (최대 −{max%}) | 내 공격 적중 시 적 공격력 −{per%} (최대 −{max%}) |
| 잠식 (jamsik) | 전투 시작 때 적 최대 체력 −{pct%} (강적·보스 −{elite%}) | 전투 시작 시 적 최대 체력 −{pct%} (강적·보스 −{elite%}) |
| 수렁 (sureong) | 공격이 맞을 때마다 적 수렁 +1 (최대 {max#}), 1개당 적 공격 간격 +{per%} | 공격 적중 시 적에게 수렁 스택 +1 부여 (최대 {max#}스택)<br>수렁 1스택당 적 공격 간격 +{per%} |
| 굳은 껍질 (gudeun-kkeopjil) | 전투 시작 방어막 {shield%}, 방어막이 있는 동안 공격마다 남은 방어막 {pct%} 피해 | 전투 시작 시 방어막 +최대 체력의 {shield%}<br>방어막이 있는 동안 공격 적중 시 남은 방어막의 {pct%} 만큼 피해 추가 |
| 균열 (gyunyeol) | 3체인 블록이 맞으면 {secs#}초 동안 블록 피해의 {pct%}를 방어·정신력 무시 피해로 더 줌 | 3체인 블록 적중 시 {secs#}초 동안 블록 적중마다 그 블록 피해의 {pct%} 만큼 방어·정신력 무시 피해 추가 |
| 과부하 (gwabuha) | 블록 {every#}개마다 다음 블록에 앞 {every#}개 피해 합의 {pct%}를 더함 | 블록 {every#}개마다 다음 블록에 앞 {every#}개 피해 합의 {pct%} 만큼 피해 추가 |
| 충만 (chungman) | 블록 바가 가득일 때 쓰는 블록 +{bonus%} | 블록 바가 가득일 때 사용하는 블록 피해 +{bonus%} |
| 공명 (gongmyeong) | 3체인 뒤 {secs#}초 동안 1·2체인도 3체인 배율 | 3체인 사용 후 {secs#}초 동안 1·2체인도 3체인 배율 |
| 다시 일어남 (dasi-ireonam) | 전투마다 1번, 쓰러질 피해를 받으면 체력 {hp%}로 버티고 {secs#}초 동안 일반 공격 피해 +{bonus%} | 전투마다 1회, 쓰러질 피해를 받으면 체력 {hp%}로 버팀<br>· 이후 {secs#}초 동안 일반 공격 피해 +{bonus%} |
| 깨달음 (kkaedareum) | 같은 적에게 일반 공격이 맞을 때마다 일반 공격 +{per%} (최대 +{max%}) | 같은 적에게 일반 공격 적중 시마다 일반 공격 피해 +{per%} (최대 +{max%}) |
| 피 냄새 (pi-naemsae) | 적 체력 {below%} 아래면 일반 공격 +{bonus%} | 적 체력이 {below%} 아래일 때 일반 공격 피해 +{bonus%} |
| 맞을수록 (majeulsurok) | 맞으면 분노 +1 (최대 {max#}, {secs#}초), 1개당 일반 공격 +{per%} | 피격 시 분노 스택 +1 (최대 {max#}스택 · 지속 {secs#}초)<br>분노 1스택당 일반 공격 피해 +{per%} |
| 응축 체인 (eungchuk) | 3체인 뒤 다음 블록 +{bonus%} | 3체인 사용 후 다음 블록 피해 +{bonus%} |
| 숙성 (suksung) | 블록이 바에 머문 1초당 +{per%} (최대 +{max%}) | 블록이 바에 머문 1초당 그 블록 피해 +{per%} (최대 +{max%}) |
| 고요 (goyo) | 적이 공격할 때마다 고요 +1 (최대 {max#}), 1개당 받는 피해 −{per%} | 적이 공격할 때마다 고요 스택 +1 (최대 {max#}스택)<br>고요 1스택당 받는 피해 −{per%} |
| 고요한 누적 (goyohan-nujeok) | 내 공격 {every#}번마다 적 최대 체력 {pct%} 피해 (강적·보스 반값) | 내 공격 {every#}회마다 적 최대 체력의 {pct%} 피해 (강적·보스는 절반) |
| 추격 신호 (chugyeok) | 펫 공격이 맞으면 내 다음 공격 피해 +{bonus%} (펫이 없으면 {noPetSecs#}초마다) | 펫 공격 적중 시 내 다음 공격 피해 +{bonus%} (펫이 없으면 {noPetSecs#}초마다) |
| 몰아붙이기 (molabutigi) | 적 체력 50%·25%를 처음 넘을 때 적 {secs#}초 경직, 그동안 내 공격 피해 +{bonus%} | 적 체력 50%·25%를 처음 넘을 때 적 경직 {secs#}초, 그동안 내 공격 피해 +{bonus%} |
| 깊은 소멸선 (gipeun-somyeol) | 처형선 +{add%p} (처형선 없는 몸은 적 체력 {fallbackBelow%} 아래 피해 +{fallback%}) | 처형선 +{add%p}<br>· 처형선이 없는 몸은 적 체력 {fallbackBelow%} 아래일 때 주는 피해 +{fallback%} |
| 번지는 허무 (beonjineun-heomu) | 공격이 {every#}번 맞을 때마다 처형선 +{add%p} (최대 +{max%p}, 처형선 없는 몸은 적 체력 {fallbackBelow%} 아래 피해 +{fallbackPer%}씩, 최대 +{fallbackMax%}) | 공격 {every#}회 적중마다 처형선 +{add%p} (최대 +{max%p})<br>· 처형선이 없는 몸은 적 체력 {fallbackBelow%} 아래일 때 주는 피해 +{fallbackPer%}씩 (최대 +{fallbackMax%}) |

바뀌지 않은 풀 특성(이미 말투 맞음): 완력·영압·집중·성장·대성장·만전·잔물결·일격·쌓은 기세·강골·단련·대지 수양·굳은 땅 등.
