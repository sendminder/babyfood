# 이유식 추천과 관찰 기록의 기준

[기획안으로 돌아가기](../PLAN.md) · 근거 확인 2026년 12월 14일 · 한국 가정용 제품 초안

이 문서는 공개 지침을 화면과 추천 규칙으로 옮긴 설계안이다. 임상 검수는 아직 진행하지 않았다. 아래 **근거**는 기관의 안내를 요약한 것이고 **제품 적용**은 개발 시 검증할 설계 선택이다. 월령 범위나 추천 보류 정책을 의학적 금기로 표시하지 않는다.

## 1. 언제부터 어떤 식사를 제안할까

| 근거 | 제품 적용 |
|---|---|
| 생후 약 6개월에 목을 가누고, 지지받아 앉고, 입안의 음식을 삼킬 수 있는지 본다. 이유식과 모유·분유 수유를 함께 고려한다. [질병관리청 영유아 식이영양](https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=5212) | 월령만으로 시작·질감 전환을 정하지 않는다. 준비 상태를 모르면 ‘준비 신호 확인’과 수동 기록을 제공한다. 수유를 자동으로 줄이는 기능은 두지 않는다. |
| 국내 안내는 시작기에 소량으로 시작해 7~8개월 무렵 1~2회, 9~11개월 무렵 2~3회로 늘리는 예를 든다. [질병관리청의 이유식 진행 방법](https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=5212) | [자동 모드](PLANNING.md#월령과-끼니-수는-이렇게-계산해요)는 식단 날짜별로 6개월 1끼, 7~8개월 2끼, 9~11개월 3끼를 제안한다. 이는 식단을 편집하기 위한 기본값이다. 직접 선택한 횟수, 질감과 분량은 성장에 따라 임의로 변경하지 않는다. |
| WHO는 6~8개월 2~3회, 9~23개월 3~4회로 늘려가는 국제 지침을 제시한다. 소량으로 시작하고 질감과 다양성을 점진적으로 넓힌다. [WHO 영유아 수유와 보충식](https://www.who.int/health-topics/complementary-feeding/) | 국가별 예시를 합쳐 단일 기준을 만들지 않는다. 한국어 화면의 기본 예시는 국내 자료에서 가져오고 출처를 표시한다. 일일 목표 달성률은 만들지 않는다. |
| 철분이 풍부한 살코기와 철분 강화 곡류 등을 규칙적으로 포함하고 다양한 식품을 경험하도록 돕는다. [질병관리청 영유아 빈혈·식사 관리](https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=5212) · [WHO 6~23개월 보충식 지침](https://www.who.int/publications/i/item/9789240081864) | 쓸 수 있는 후보 중 철분 공급원이 있는 메뉴와 다양한 식품군을 우선한다. 적합한 후보가 없으면 그 사실을 알린다. 식단에 포함된 재료로 빈혈이나 하루 영양 충족 여부를 판정하지 않는다. |
| 음식에 손을 뻗고 입을 여는 행동은 배고픔, 밀어내거나 고개를 돌리는 행동은 포만 신호일 수 있다. [CDC 배고픔·포만 신호](https://www.cdc.gov/infant-toddler-nutrition/mealtime/signs-your-child-is-hungry-or-full.html) | ‘더 먹이세요’ 대신 ‘아이가 고개를 돌리면 잠시 멈춰 보세요’를 사용한다. 양이 적어도 칭찬·감점·보충 목표를 만들지 않는다. 평소와 다른 섭취나 성장이 걱정되면 진료 상담을 안내한다. |

미숙아, 삼킴 문제, 성장에 대한 우려, 치료식이나 개별 지시가 있는 경우에는 일반 식단 자동 적용을 보류한다. 보호자가 의료진과 정한 메뉴를 직접 기록하고 조회할 수 있게 한다. 이는 첫 버전의 지원 범위에 따른 결정이다.

## 2. ‘첫 재료’와 알레르기 관련 기능

**목적은 먹은 사실과 이후 변화를 정확히 남기는 것**이다. 식품 알레르기를 확인하는 경구유발시험은 응급 대처가 가능한 의료 환경에서 진행해야 한다. 집에서 피부에 문질러 확인하는 방법, 단계별 증량 시험, 반응 후 자동 재시도, ‘알레르기 없음’ 표시는 제공하지 않는다. [질병관리청 아나필락시스 진단 및 검사](https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=6684) · [ASCIA 영아 식품 알레르기 예방 지침, 권고 8](https://allergy.org.au/hp/prevention/infant-feeding-guidelines/)

### 첫 재료를 정할 때

1. **한 번에 하나씩.** 건강 상태가 양호할 때 새 식품을 하나씩 추가하며 며칠간 반응을 살핀다. 앱은 다른 재료가 모두 익숙한 메뉴에 보호자가 고른 한 가지만 배치한다. 처음부터 한 가지 재료만 준비하는 경우도 허용한다. 관찰 중 다른 새 재료는 자동으로 추가하지 않는다. 모든 아기에게 같은 대기 일수나 ‘3일 통과’를 적용하지 않는다. [질병관리청 이유식 원칙](https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=5212)
2. **불필요하게 늦추지 않기.** 발달 준비가 된 일반 영아에게 알레르기 예방을 이유로 특정 재료를 일괄 연기하지 않는다. 완전히 익힌 달걀, 발달에 적합하게 준비한 땅콩 등은 첫 재료 안내에서 찾을 수 있게 한다. 도입 후 별다른 반응이 관찰되지 않았고 보호자가 계속 먹이기로 한 식품은 다양하게 다시 제안한다. 반복 일정은 선택 사항이다. [ASCIA 2026 권고 2~5, 9~11](https://allergy.org.au/hp/prevention/infant-feeding-guidelines/)
3. **상담이 중요한 경우.** 이전 식품 반응, 심한 아토피 피부염, 강한 가족력 등이 있으면 새 식품 도입 전 상담을 안내한다. 심한 습진 또는 달걀 알레르기가 있으면 미국 NIAID는 땅콩 도입을 생후 4~6개월부터 검토하도록 권고하므로 앱의 추천 시작 월령까지 기다리라는 메시지를 띄우지 않는다. 어린 월령에도 조기 상담 안내가 보여야 한다. 시기·검사·장소는 의료진이 판단한다. [질병관리청 영유아 식품 알레르기](https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=5212) · [NIAID 땅콩 알레르기 예방 부록 지침 1](https://pmc.ncbi.nlm.nih.gov/articles/PMC5217343/)
4. **성분 확인.** ‘우유 제외’라면 우유가 들어간 요구르트·치즈·분유 사용 레시피까지 확인한다. ‘달걀/계란’, ‘쇠고기/소고기’ 같은 별칭은 같은 원재료로 연결한다. 국내 표시 대상과 개별 아이의 제외 식품을 각각 관리한다. 포장지의 원재료와 혼입 주의 문구를 직접 확인하도록 안내한다. 원재료가 불확실한 시판식은 일기에 남길 수 있지만 자동 추천에는 넣지 않는다. [식약처 알레르기 유발 식품 표시 안내](https://www.foodsafetykorea.go.kr/portal/board/boardDetail.do?bbs_no=bbs001&menu_grp=MENU_NEW01&menu_no=3120&ntctxt_no=1091412)

### 식사 후에는 세 가지를 분리한다

| 질문 | 저장할 것 | 잘못된 추론을 막는 규칙 |
|---|---|---|
| 실제 먹었나? | 재료별 먹음·안 먹음·모름, 시각, 조리 형태와 양 | 계획·거부·미확인은 섭취 횟수에 넣지 않는다. 앱 사용 전 먹어본 재료의 첫 날짜를 지어내지 않는다. |
| 무엇을 봤나? | 아직 미기록·지금까지 특이사항 못 봄·이상 반응 의심, 시점, 증상, 사진·메모 선택 | 저장 직후 ‘이상 없음’을 채우지 않는다. 나중에 증상을 추가할 수 있다. 여러 재료를 먹었다고 원인을 단정하지 않는다. |
| 다음에 추천해도 되나? | 보호자가 다시 쓸 재료, 추천 보류, 의료진 지시로 제외, 단순 선호 제외 | 시간이 지나거나 식사 기록이 지워져도 보류·의료진 제외를 자동 해제하지 않는다. 증상 의심 시 해당 메뉴와 관련 후보를 재검토한다. |

**상담용 요약**에는 어떤 음식을 어떻게 조리해 언제 먹었는지, 증상 시작 시각과 경과, 취한 조치를 시간순으로 보여준다. 사용자가 기기에서 열어 보여줄 수 있게 한다. 진단명과 원인 추정 점수는 넣지 않는다. 여러 음식을 오래 제한하는 결정은 의료진과 상의하도록 안내한다. [질병관리청 식품 알레르기 예방관리](https://health.kdca.go.kr/healthinfo/biz/health/ntcnInfo/healthSourc/thtimtCntnts/thtimtCntntsView.do?thtimt_cntnts_sn=81)

### 반응을 기록한 뒤 식단에서 달라지는 점

**의심한 원재료와 관련된 메뉴**는 즉시 추천을 멈춘다. 예를 들어 보호자가 직접 입력한 ‘두유’를 의심 재료로 고르면, 재료 수첩에는 ‘두유’를 그대로 남기고 ‘대두’를 함께 보류한다. 대두를 포함하는 두부 메뉴는 오늘의 추천, 식단 초안과 교체, 준비 목록, 조리 이어보기에서 제외된다. 처음 먹는 다른 재료를 제안하는 기능도 상담 전까지 멈춘다. 원인을 특정하지 못했다면 전체 자동 추천과 단계별 조리 안내를 보류한다. 일기와 진료용 이력은 계속 열 수 있다.

이 규칙은 앱이 잠시 추천을 멈추는 범위다. 특정 알레르기를 진단하거나 식품군 전체를 장기간 제한하라는 의미는 없다. 실제로 어떤 식품을 피하고 다시 먹을지는 의료진과 결정한다. [질병관리청 영유아 식이영양](https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=5212)과 FARE의 [대두](https://www.foodallergy.org/living-food-allergy/food-allergy-essentials/common-allergens/soy), [우유](https://www.foodallergy.org/living-food-allergy/food-allergy-essentials/common-allergens/milk), [달걀](https://www.foodallergy.org/living-food-allergy/food-allergy-essentials/common-allergens/egg), [생선](https://www.foodallergy.org/living-food-allergies/food-allergy-essentials/common-allergens/fish) 자료를 참고했다. 앱은 명시적으로 선택한 재료와 등록된 별칭·원재료만 확인한다. 제품명이나 사진에서 성분과 교차 접촉 여부를 알아낼 수 없다.

**재료 수첩 → 상담 후 설정 관리**에서 상담한 항목을 선택하고 확인한다. 이전의 관련 식사를 다시 관찰하라는 요청은 종료하고, 당시의 식사·증상 기록과 실제 첫 섭취 날짜는 유지한다. 보류를 풀어도 해당 재료를 자동으로 먹어본 재료 목록에 넣지 않는다. 같은 날 다시 기록한 섭취도 별도 확인하며, 이전 식사에 남긴 관찰 결과를 가져오지 않는다. 다른 화면에서 반응 기록이 추가됐다면 보류 내역을 새로 확인해야 한다.

### 응급 상황 안내

> **숨쉬기 힘들거나 갑자기 축 처지거나 혀·목이 붓는 등 심한 반응이 의심되면 즉시 119에 연락하세요.**<br>
> 의심 음식을 중단하고, 처방받은 자가주사용 에피네프린이 있으면 지시받은 대로 즉시 사용하세요. 호전돼도 응급실 진료가 필요합니다. 기록은 나중에 해도 됩니다.

‘이상 반응이 있어요’를 누르면 위 안내와 **119 전화**를 먼저 보여준다. 증상 선택, 로그인, 사진, 기록 완료, 네트워크 연결이 전제되어서는 안 된다. 위 증상은 예시다. 앱에서 중증도를 배제하거나 판정하지 않는다. 한국 기준 번호이며 자동 발신하지 않는다. [질병관리청 아나필락시스 증상과 응급처치](https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=6684) · [식이영양 중 영유아 반응](https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=5212)

## 3. 레시피 공개 전 확인표

- **재료와 형태**　첫돌 전에는 꿀이 든 음식도 제외한다. 생우유를 주된 음료로 제안하지 않는다. 조리 재료와 음료를 구분하고 우유 알레르기 제한은 양쪽에 적용한다. 기본 레시피에 소금·설탕을 더하지 않는다. [질병관리청 이유식 원칙](https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=5212)
- **질식 예방**　통견과·견과 조각, 되직한 견과 버터 한 덩이, 통포도, 단단한 생채소, 생선 가시 등 위험한 형태를 거른다. 아기를 바로 앉히고 먹는 동안 곁에서 지켜보도록 안내한다. [CDC 질식 위험과 예방](https://www.cdc.gov/infant-toddler-nutrition/foods-and-drinks/choking-hazards.html)
- **조리와 보관**　손과 도구를 깨끗이 하고 육류·생선·달걀은 충분히 익힌다. 조리한 음식은 되도록 바로 먹인다. 국내 지침의 일반 보관 예시는 냉장 24시간 이내, 냉동 1주 이내다. 조리 일시를 표시해 1회씩 소분하고 해동한 음식은 재냉동하지 않는다. 아기가 먹다 남긴 것은 재사용하지 않는다. 기한만으로 안전을 보장하지 않는다. [질병관리청 이유식 만들고 보관하는 방법](https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=5212)
- **수치와 출처**　기본은 식품군과 철분 공급원 표시다. 이후 수치를 추가할 경우 [식약처 K-FIND 영양성분 DB](https://various.foodsafetykorea.go.kr/nutrient/general/down/list.do)의 이용 조건, 식품 코드, 판본, 가식부, 조리 상태, 단위를 확인한다. 결측값을 0으로 처리하지 않는다.

## 4. 누가 어떤 내용을 검토하나

1. 레시피마다 원재료와 복합 성분, 질감, 조리 전후 기준량, 알레르기 표시, 대체재, 조리·보관법, 근거 URL·확인일, 검토자·검토일, 버전을 남긴다.
2. 영유아 영양 전문가가 식품군 배치와 분량·조리 재현성을 확인하고, 소아청소년과 및 알레르기 전문가가 도입 조건·보류 기준·응급 문구를 검토한다. 검토 전 예시는 실제 자동 추천 목록에 넣지 않는다.
3. 지침이 달라지면 영향받는 추천 규칙, 레시피와 테스트를 함께 갱신한다. 앱은 적용한 콘텐츠 버전을 보여준다. 오프라인에서 즉시 최신 자료를 반영할 수 없다는 점을 고려해 검토 기한이 지난 추천은 보류하고 일기와 응급 안내는 유지한다.

## 토핑 이유식과 기기 조리

- 쌀죽과 익힌 토핑의 분량을 각각 계산한다. 첫 재료는 자동 식단에 한 번만 넣고, 여러 끼를 모아서 준비하는 목록에서는 첫 재료 중량을 제외한다. 거부하거나 섭취 여부가 불분명하면 첫 섭취로 계산하지 않는다.
- 보관할 쌀죽은 조리 후 1시간 이내에 식혀 곧바로 냉장 또는 냉동한다. 재가열은 한 번으로 제한하고, 속까지 충분히 가열한 다음 아이에게 맞는 온도로 식힌다. [NHS 이유식 보관과 재가열](https://www.nhs.uk/best-start-in-life/baby/weaning/safe-weaning/storing-and-reheating-food/)
- 육류·생선은 뼈와 가시를 확인하고 아이에게 맞게 갈거나 다진다. 익힌 재료의 사진은 시각적 예시로만 사용한다. [NHS 안전한 재료 손질](https://www.nhs.uk/best-start-in-life/baby/weaning/safe-weaning/preparing-food-safely/)
- 두유제조기는 쌀죽 베이스를 만드는 도구로 다룬다. 재료별 조리법, 유아 섭취량 또는 알레르기 여부를 기기 기능명으로 판단하지 않는다. [마이아 마이쿠커 적용 범위와 자료](KITCHEN.md)
