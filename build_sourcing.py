# -*- coding: utf-8 -*-
"""[레거시 2026-12-05] 공급처 비교 데이터(sourcing.json) 생성 스크립트.

이 스크립트가 만들던 sourcing.html은 이제 **index.html ② 공급처 비교 섹션으로 합쳐졌고**
(구 주소는 그 섹션으로 리다이렉트) — 여기서 sourcing.html을 다시 생성하지 않습니다.
공급처·품다 표의 정본은 `data/items.json`입니다(이 스크립트는 sourcing.json 원자료 생성용으로만 남깁니다).
마진식: m = 1 - c/p - 0.1366  (쿠팡 수수료 11.66% + CS 2%, 배송비 0)
"""
import json, os

FEE = 0.1366

# ---------- 우리 12월 품목 ----------
items = [
    dict(id="straw", name="설향 딸기 1kg", spec="500g×2팩 · 과수 500g당 25~50과",
         unit_kg=1.0, sale=28900, defence=26400, sale_kg=28900, def_kg=26400,
         comp=dict(min=24900, mid=25900, max=32900), alts=[]),
    dict(id="citrus", name="서귀포 노지감귤 5kg 로얄과", spec="2S–M · 박스 포함",
         unit_kg=5.0, sale=13900, defence=12400, sale_kg=2780, def_kg=2480,
         comp=dict(min=8820, mid=10700, max=16900), alts=[]),
    dict(id="gold", name="가정용 황금향 5kg", spec="노지 · 가정용(정품과 구분)",
         unit_kg=5.0, sale=16900, defence=None, sale_kg=3380, def_kg=None,
         comp=dict(min=14900, mid=19200, max=38310), alts=[]),
    dict(id="apple", name="부사사과 5kg 가정용 중소과", spec="22~35과 · 난좌포장",
         unit_kg=5.0, sale=13900, defence=11600, sale_kg=2780, def_kg=2320,
         comp=dict(min=10900, mid=14650, max=19900), alts=[]),
    dict(id="chestnut", name="햇밤 2kg", spec="가정용 · 부여·공주",
         unit_kg=2.0, sale=16900, defence=13900, sale_kg=8450, def_kg=6950,
         comp=dict(min=9900, mid=13800, max=19900), alts=[]),
    dict(id="taibek", name="서귀포 타이벡감귤 5kg 로얄과", spec="2S–M · 노지 조생 타이벡 (12월 보류)",
         unit_kg=5.0, sale=14900, defence=13400, sale_kg=2980, def_kg=2680,
         comp=dict(min=7900, mid=13590, max=26000), alts=[]),
    dict(id="hallabong", name="하우스 한라봉 2.5kg", spec="중과 10~12과 · 12/7 첫 출하",
         unit_kg=3.0, sale=27900, defence=None, sale_kg=9300, def_kg=None,
         comp=dict(min=23700, mid=25400, max=30200), alts=[]),
]

# ---------- 공급처 ----------
suppliers = [
    dict(id="pangyi", name="팡이유통", type="위탁 도매(공유 단가시트)", items_count="과일 1,086행 · 유가격 1,418행",
         price_public="공개 (Google 공유시트, 로그인 불필요)", cond_public="공개 (공지·CS 규정 탭)",
         url="https://docs.google.com/spreadsheets (팡이유통 상품 리스트)", url_label="공유 시트",
         ship="무료 (제주·도서산간 별도)", cutoff="시트 미표기 · 출고 1~3일", cs="24시간 접수 · 특가/가정용 CS 불가",
         settle="계좌이체(시트 표기 없음)", note="현재 12월 7품목 기준선. 최저가 비교의 기준."),
    dict(id="sanji", name="(주)산지이음", type="위탁 도매(셀러용 新 위탁단가)", items_count="국산과일 283행 · 유가격 1,752행",
         price_public="공개 (공유 시트)", cond_public="공개 (공지사항·CS 안내)",
         url="https://sanzieumb2b.oopy.io/", url_label="산지이음",
         ship="택배비 4,000원 별도 (구간 3,500원)", cutoff="오전 08:30 산지출고", cs="제주 발송 CS 불가 · 24시간",
         settle="계좌이체", note="감귤 출고지연 이력(12/1). 5kg 라인은 4.5kg·5kg 단가가 높아 경쟁력 낮음."),
    dict(id="grove", name="그로브(과일그로브) B2B", type="위탁/B2B 단가표", items_count="과일 925행 · 유가격 836행",
         price_public="공개 (공유 시트)", cond_public="공개 (공지사항)",
         url="https://docs.google.com/spreadsheets (B2B 상품 단가 공급표)", url_label="공유 시트",
         ship="수산·축산 제외 무료배송", cutoff="오전 10:00 (일부 09:00/09:30) · 취소 09:00 이전", cs="수령 48시간 · 사진 3종",
         settle="계좌이체", note="타이벡·황금향 5kg 라인이 팡이보다 1.5~2배 비쌈. 사과 실속형은 근접."),
    dict(id="bernice", name="버니즈농장 품목리스트", type="위탁 도매", items_count="국내과일 813행 · 유가격 2,422행",
         price_public="공개 (공유 시트)", cond_public="공개 (공지 FAQ)",
         url="https://docs.google.com/spreadsheets (품목리스트)", url_label="공유 시트",
         ship="공급가에 배송비 포함 · 제주 +4,000 / 도서산간 +6,000", cutoff="시트 미표기", cs="24시간 · 서베이 폼 접수",
         settle="정산 당일(기업은행)", note="딸기 1kg 28,200원으로 팡이(18,800)보다 9,400원 비쌈. 품절이 셀 배경색 표시."),
    dict(id="waldob", name="월억도전", type="위탁 B2B (walldob2b)", items_count="공개 옵션 303건 (2026-11-30 목록)",
         price_public="공개 (상품목록·상품페이지)", cond_public="일부 공개 (상품별 배송비·출고)",
         url="https://walldob2b.com", url_label="월억도전",
         ship="무료배송 (제주·도서산간 별도)", cutoff="오전 09:30 (물류출고)", cs="채널톡 · 상품별 CS 조건",
         settle="계좌이체·예치금(사이트 정책)", note="감귤·사과·밤·한라봉 4품목만 취급. 딸기·황금향·타이벡 없음. 감귤 5kg 4,900원이 전체 최저."),
    dict(id="goldgotgan", name="황금곳간", type="위탁 도매 플랫폼", items_count="전체 2,589종 · 농산물 1,609종 (12/5 기준)",
         price_public="부분 공개 (옵션 2개 공개, 나머지 로그인)", cond_public="공개 (이용안내 FAQ)",
         url="https://goldgotgan.com", url_label="황금곳간",
         ship="상품별 (무료·고정·수량별) · 제주 +5,000 / 도서산간 +5,000", cutoff="오전 09:20 기본 (상품별 표기)",
         cs="공급사 처리 · 상품별 안내", settle="예치금(무통장 충전) · 출금 화·목",
         note="사업자 승인 필요. 밤 1kg 5,700원·감귤 5kg 6,000~7,200원으로 최저군. 5kg 옵션 다수는 로그인 후 가격."),
    dict(id="wawm", name="우리농산물도매장터", type="도매 오픈마켓((주)농산물도매거래소)", items_count="국내과일 카테고리 공개 (20건/페이지)",
         price_public="공개 (누구나 할인가 표시)", cond_public="공개 (FAQ·결제안내)",
         url="https://www.wawm.kr", url_label="우리농산물도매장터",
         ship="상품별 (무료·3,000·4,000원)", cutoff="18시 결제 → 다음 영업일 출고 (상품별 당일마감 표기)",
         cs="수령 48시간 · 중량이의 저울 사진", settle="무통장·예치금 (카드 불가)",
         note="비회원 주문 가능. 10kg·3kg 위주라 5kg 단가 비교는 환산 필요."),
    dict(id="maruchaeum", name="마루채움", type="발주관리 시스템(협력업체 전용, 어드민플러스)", items_count="비공개 (로그인 후)",
         price_public="비공개 (협력업체 로그인 필요)", cond_public="비공개",
         url="https://maruchaeum.adminplus.co.kr/partner", url_label="마루채움",
         ship="미확인", cutoff="미확인", cs="미확인", settle="미확인",
         note="대표 이승주(사업자 264-09-00761). 로그인 화면만 공개 — 가입·승인 없이는 단가·품목 확인 불가. 2026-12-01 로그인 시도는 '거래처 정보 없음'으로 실패."),
    dict(id="dumdum", name="덤덤몰", type="종합 할인몰(주식회사 아크컴퍼니)", items_count="신선과일 카테고리 없음 (식품/영양·주방·가전·PC·생활·뷰티·반려동물·의료)",
         price_public="공개 (소비자가)", cond_public="비공개(위탁 조건 없음)",
         url="https://dumdum.co.kr", url_label="덤덤몰",
         ship="일반 택배 정책", cutoff="해당 없음", cs="일반 교환·반품", settle="해당 없음",
         note="대표 권기용(사업자 196-23-02633, 부산). 신선과일 위탁 공급처가 아니라 소비재 할인몰 — 우리 7품목과 무관."),
    dict(id="nongra", name="농라 (농산물 수산물 직거래 장터)", type="산지 직거래 카페((주)농라)", items_count="카페 전체글 355만 · 과일 게시판 12개(귤·감·사과·딸기·밤 등)",
         price_public="공개 (판매자 게시글에 가격 표기)", cond_public="일부 공개 (규정·입점비 안내)",
         url="https://cafe.naver.com/tlsxh", url_label="농라 카페",
         ship="판매자 개별 (대부분 무료배송 표기)", cutoff="판매자별", cs="판매자 책임 (카페는 중개자)",
         settle="판매자별 · 농라에프 결제",
         note="멤버 1,424,409명. 판매자 등록 유료·등급제. 오늘 게시글 예: 청송 부사 5kg 28,900원, 10kg 25,000원(그린감귤농장)."),
    dict(id="barom", name="바롬농수산", type="위탁(경락가 공급)", items_count="과일 56종·농산물 87종·수산 59종 (202종 캘린더)",
         price_public="비공개 (상담 후 단가표 전달)", cond_public="공개 (FAQ)",
         url="https://baromfarm.com", url_label="바롬농수산",
         ship="옵션별 무료/수량별 · 제주·도서산간 상자당 추가", cutoff="14:00 마감 → 당일 발주",
         cs="수령 3일 내 사진 접수 · 교환/반품/부분환불", settle="무통장·예치금·외상(허용 거래처)",
         note="가입비·월회비 0원, 사업자 승인. 재팜·살림팜·돌쇠의 농수산·봉이네농장과 같은 운영사(대표 안재성, 010-8498-2893)."),
    dict(id="jaefarm", name="재팜(대한민국 제철 농수산)", type="위탁", items_count="농산물·과일·수산·축산·가공 (카테고리 5종)",
         price_public="비공개 (상담 후 실시간 단가표)", cond_public="공개 (FAQ)",
         url="https://jaefarm.com", url_label="재팜",
         ship="마감 내 발주 당일 출고", cutoff="마감 내 발주", cs="압상·변질 CS 일원화", settle="상담 후 확정",
         note="바롬농수산과 동일 운영사. 월 22만건 출고 표기 — 규모 지표만 공개, 단가 비공개."),
    dict(id="salim", name="살림팜", type="위탁 도매", items_count="농산물·과일·축산·가공 4대 카테고리",
         price_public="비공개 (상담 후 실시간 단가표)", cond_public="공개 (FAQ)",
         url="https://salimfarm.com", url_label="살림팜",
         ship="당일 출고 · 송장 회신", cutoff="마감 내 발주", cs="자사 직접 처리", settle="판매 건별 공급가 정산",
         note="대표 안재성(사업자 217-81-52013, 김해) — 바롬·재팜과 같은 사업자. 별개 후보로 세지 말 것."),
    dict(id="bong", name="봉이네 농장", type="위탁(경락가)", items_count="사과·감귤·한라봉·샤인머스캣·딸기·밤·대추 등 16종 표기",
         price_public="비공개 (예시 단가만 공개)", cond_public="공개 (FAQ)",
         url="https://bongfarm.com", url_label="봉이네 농장",
         ship="산지직송 당일출고", cutoff="마감 내 주문", cs="증빙 준비부터 함께 대응", settle="판매 후 정산",
         note="같은 운영사. 예시표(감귤 5kg 시중 15,000 → 11,200)는 '이해를 돕기 위한 예시'라고 명시 — 실제 단가로 쓰면 안 됨."),
    dict(id="sweetie", name="따고담고", type="위탁·B2B 쇼핑몰", items_count="국내과일·수입과일·농산물·수산 카테고리 (공개 상품)",
         price_public="비공개 (로그인 후 가격)", cond_public="공개 (이용안내)",
         url="https://www.sweetiefood.com/wholesale", url_label="따고담고",
         ship="상품별 배송비·추가배송비", cutoff="상품별 발주마감 · 발송 달력", cs="상품별 정책 · 사진 접수", settle="결제 조건 화면 안내",
         note="회원가입 후 사업자 전환·승인. 상품 이미지 제공, 쿠팡·네이버·토스 마켓 연동."),
    dict(id="camme", name="캄므커머스", type="위탁 공급(1차 벤더)", items_count="100여 종 (사과·제주감귤·나주배·샤인머스캣·복숭아 등)",
         price_public="비공개 (상담·제안 후)", cond_public="일부 공개 (정산 당일, 송장 보내는 사람 변경 등)",
         url="https://cammeinc.com", url_label="캄므커머스",
         ship="셀러 고객에게 직접 발송(보내는 사람 셀러명)", cutoff="당일 출고 원칙", cs="공급사 처리", settle="정산 당일",
         note="누적 셀러 1만 명·당일 출고율 98% 표기. 비파괴 당도선별기 보유. 단가는 상담 후."),
    dict(id="onday", name="온데이마켓", type="위탁(농산물 위탁판매)", items_count="부사사과(문경)·햇수미감자·호박고구마·노지귤·샤인머스캣 등",
         price_public="비공개 (입점 문의 후)", cond_public="비공개",
         url="https://ondaymarket.com", url_label="온데이마켓",
         ship="산지 직배송", cutoff="미확인", cs="미확인", settle="미확인",
         note="대표 정진문(사업자 116-10-69-088, 경북 안동). 입점 신청은 게시판·메일로만 — 단가표 공개 없음."),
    dict(id="garak", name="가락시장(서울시농수산식품공사)", type="공영도매시장 경매", items_count="일 거래 전 품목 (12/5 과일 다수)",
         price_public="공개 (경락가·등급별)", cond_public="공개 (경매·중도매인 거래 규정)",
         url="https://www.garak.co.kr", url_label="가락시장",
         ship="중도매인 상차·배송 별도", cutoff="경매 시간(품목별)", cs="원물 상태 책임 · 중도매인 협의",
         settle="현금·계좌 (중도매인)", 
         note="경락가는 수수료(도매시장법인 4~6%)·하차비·운송비 제외. 실제 사입은 중도매인과 거래(사업자·방문 필요)."),
    dict(id="nongpan", name="농판", type="B2B 공급가 비교 플랫폼", items_count="품목별 업체·규격 비교 (예: 감 27곳·192규격)",
         price_public="공개 (업체별 규격 단가·변동)", cond_public="일부 (업체 페이지)",
         url="https://nongpan.kr", url_label="농판",
         ship="업체별", cutoff="업체별", cs="업체별", settle="업체별",
         note="여러 공급업체의 같은 규격 단가를 나란히 보여주는 구조 — 다음 조사에서 품목 페이지별로 뜯어볼 가치가 가장 큼."),
]

# ---------- 가격 (확인된 값만) ----------
P = []
def add(sup, item, spec, price, unit_kg, cond, url, grade="확정", note="", date="2026-12-05"):
    P.append(dict(supplier=sup, item=item, spec=spec, price=price, unit_kg=unit_kg,
                  price_per_kg=round(price/unit_kg, 0), conditions=cond, source_url=url,
                  checked_at=date, grade=grade, note=note))

# --- 팡이유통 (기준선) ---
G = "공유 시트(팡이유통 상품 리스트) · 2026-12-05 스냅샷"
add("pangyi","straw","설향 딸기 1kg (과수 500g당 25~50과)",18800,1.0,"CS 불가 · 무료배송 · 1~3일 출고",G,note="C/S 불가 라인")
add("pangyi","straw","설향 딸기 (특) 750g × 1팩",17000,0.75,"CS 불가 · 750g 기준",G)
add("pangyi","straw","설향 딸기 (특) 750g × 2팩",30400,1.5,"CS 불가 · 1.5kg",G)
add("pangyi","citrus","서귀포 노지감귤 5kg 로얄과(2S-M)",7800,5.0,"특가 C/S 불가 · 박스 포함",G,note="현재 12월 기준선")
add("pangyi","citrus","서귀포 노지감귤 5kg 대과(L-2L)",6100,5.0,"특가 C/S 불가",G)
add("pangyi","citrus","당일출고 감귤/타이벡 5kg",6000,5.0,"특가 C/S 불가",G)
add("pangyi","gold","가정용 황금향 5kg",11200,5.0,"특가 C/S 불가 · 상위 출고",G,note="기준선")
add("pangyi","gold","제주 황금향 5kg 중소과(정품)",13800,5.0,"특가 C/S 불가",G)
add("pangyi","apple","(특가) 부사사과 중소과 5kg 22~35과",8800,5.0,"가정용 품위 · C/S 불가 · 난좌+박스",G,note="기준선")
add("pangyi","apple","(초특가) 부사사과 5kg (랜덤과)",6500,5.0,"못난이 품위 · C/S 불가",G)
add("pangyi","chestnut","햇밤 2kg (중)",7700,2.0,"가정용 C/S 불가 · 박스 포함",G,note="기준선")
add("pangyi","chestnut","수출용 프리미엄 햇밤 2kg (중)",9000,2.0,"C/S 가능 (CS율 1% 미만)",G)
add("pangyi","taibek","서귀포 타이벡감귤 5kg 로얄과(2S-M)",8400,5.0,"특가 C/S 불가",G)
add("pangyi","taibek","물가안정 타이벡감귤 로얄과 5kg",7200,5.0,"물가안정 라인 · 낮은 등급",G)
add("pangyi","hallabong","하우스 한라봉 3kg 중과",19100,3.0,"재고부족 시 상위 출고",G,note="dec.html 기준선")
add("pangyi","hallabong","가정용 한라봉 2.5kg 중과(10~12과)",20600,2.5,"가정용 · 12/7 첫 출하",G)

# --- 산지이음 ---
S = "공유 시트(新 위탁단가_셀러용) · 2026-12-05 스냅샷"
add("sanji","straw","메리 스트로베리 설향 1kg (24-48입, 고령)",38400,1.0,"택배비 4,000원 별도",S)
add("sanji","straw","논산 생딸기 설향 특 700g (24-35구)",25000,0.7,"택배비 별도 · 목요일만 출고 불가",S)
add("sanji","citrus","제주 햇 감귤 조생 노지감귤 5kg 대과",7200,5.0,"택배비 4,000원 별도",S)
add("sanji","citrus","제주 햇 감귤 조생 노지감귤 5kg 중대과",7900,5.0,"택배비 별도",S)
add("sanji","gold","제주 황금향 5kg 중소과",16800,5.0,"택배비 4,000원 별도 · 11/20 첫 출하",S)
add("sanji","apple","가정용 부사사과 5kg 소과",10700,5.0,"택배비 별도 · C/S 불가",S)
add("sanji","apple","부사 세척사과 5kg 중소과",18000,5.0,"택배비 별도 · 신규",S)
add("sanji","taibek","조생 타이벡 감귤 4.5kg 로얄과(S-M)",21500,4.5,"택배비 별도 · 5kg 아님",S)
add("sanji","hallabong","써니트 한라봉 3kg",21800,3.0,"택배비 4,000원 별도",S)

# --- 그로브 B2B ---
B = "공유 시트(B2B 상품 단가 공급표 · 그로브) · 2026-12-05 스냅샷"
add("grove","straw","설향딸기 중과 2팩",19500,1.0,"무료배송 · 48시간 CS · 10:00 마감",B,grade="추정",note="1팩 중량 표기 없음(500g 가정)")
add("grove","citrus","노지 조생 타이벡 로얄소과(2S-S) 5kg",11500,5.0,"무료배송 · 10:00 마감",B)
add("grove","gold","하우스 가성비 황금향 5kg",13000,5.0,"무료배송",B)
add("grove","gold","하우스 황금향 중소과 5kg",14000,5.0,"무료배송",B)
add("grove","apple","부사사과 소과 5kg (28-34과)",10300,5.0,"무료배송 · 박스+난좌",B)
add("grove","apple","가정용 경북 부사사과 5kg 중소(31-34과)",11700,5.0,"무료배송",B)
add("grove","taibek","[제휴G] 노지 조생 타이벡 로얄과 5kg",16200,5.0,"무료배송 · 일시품절 표기",B)
add("grove","taibek","[파트너쉽G] 제주 타이벡 로얄과 5kg",18900,5.0,"무료배송 · 박스+에어쉘",B)

# --- 버니즈농장 ---
N = "공유 시트(품목리스트 · 버니즈농장) · 2026-12-05 스냅샷"
add("bernice","straw","설향 딸기 특(20구) x2 1kg 내외",28200,1.0,"배송비 포함(제주 +4,000) · 24시간 CS",N)
add("bernice","citrus","서귀포 노지감귤 로얄과 5kg",9000,5.0,"배송비 포함",N,grade="추정",note="12-02 브리핑 기록값 — 12-05 시트에서 재확인 못함")
add("bernice","apple","[B-014] 부사 미색못난이 5kg 소과(30-32과)",9600,5.0,"배송비 포함 · 못난이 등급",N)
add("bernice","apple","[B-014] 부사 미색못난이 5kg 중소(23-28과)",10700,5.0,"배송비 포함",N)
add("bernice","taibek","특가 타이벡 로얄과 5kg",14800,5.0,"배송비 포함 · 특가",N,grade="추정",note="12-02 기록값")

# --- 월억도전 (2026-11-30 상품목록) ---
W = "https://walldob2b.com 상품목록(2026-11-30 23:10 다운로드)"
add("waldob","citrus","(자체물류) 조생귤 L~2L 대과 5kg (실중량 4.5kg)",4900,4.5,"무료배송 · 제주·도서산간 별도",W,note="표기 '박스포함 5kg' → 실중량 4.5kg 기준 환산")
add("waldob","citrus","(자체물류) 조생귤 대과 10kg (실중량 9kg)",6900,9.0,"무료배송",W)
add("waldob","citrus","[가격인하] 제주 극조생 감귤 5kg 로얄과(S~M)",9000,5.0,"무료배송 · 산지출고",W)
add("waldob","apple","[리뉴얼] 부사 B급 가정용 소과 5kg(26과)",9800,5.0,"무료배송",W,note="B급(가정용)")
add("waldob","apple","[리뉴얼] 부사 A급 가정용 중소과 5kg(23~24과)",14100,5.0,"무료배송",W)
add("waldob","chestnut","햇밤 대 2kg (박스포함)",9800,2.0,"무료배송",W)
add("waldob","chestnut","햇밤 대 실중량 2kg",10550,2.0,"무료배송",W)
add("waldob","hallabong","제주 한라봉 가정용 혼합과 3kg",16700,3.0,"무료배송",W)
add("waldob","hallabong","제주 한라봉 가정용 혼합과 2kg",13200,2.0,"무료배송",W)

# --- 황금곳간 (공개 옵션가) ---
H = "https://goldgotgan.com"
add("goldgotgan","citrus","[박포] 조생감귤 5kg 10kg",7200,5.0,"발주 09:20 · 제주 +5,000 · 공급사 직발송",H+" (검색 '감귤')",note="첫 옵션(5kg) 가격")
add("goldgotgan","citrus","특가★ 조생 감귤 5kg",6000,5.0,"동일",H+" (검색 '감귤')",note="특가 라인")
add("goldgotgan","citrus","제주 조생 감귤 로얄과 (1kg 옵션)",6600,1.0,"동일",H+" (검색 '감귤')",note="1kg 첫 옵션 — 5kg 가격은 로그인 후")
add("goldgotgan","gold","황금향 가정용 혼합과 (1kg 옵션)",7800,1.0,"동일",H+" (검색 '황금향')",note="1kg 첫 옵션 — 5kg는 로그인 후")
add("goldgotgan","apple","부사사과 가정용 (1kg 옵션)",4600,1.0,"동일",H+" (검색 '사과')")
add("goldgotgan","apple","특가★ 부사사과 2kg",5900,2.0,"동일",H+" (검색 '사과')")
add("goldgotgan","apple","경북 부사사과 A급 가정용 중소과 10kg",20700,10.0,"동일",H+" (검색 '사과')")
add("goldgotgan","straw","[산지C] 설향딸기 500g",15300,0.5,"동일",H+" (검색 '딸기')")
add("goldgotgan","straw","설향딸기 (500g / 800g 옵션)",18500,0.5,"동일",H+" (검색 '딸기')",note="첫 옵션 500g 기준")
add("goldgotgan","chestnut","[산지H] 햇 밤 1kg",5700,1.0,"동일",H+" (검색 '밤')")
add("goldgotgan","chestnut","국내산 함양 햇밤 1kg",7000,1.0,"동일",H+" (검색 '밤')")
add("goldgotgan","taibek","제주 타이백 조생감귤 5kg",6500,5.0,"동일",H+" (검색 '감귤')")
add("goldgotgan","taibek","[12~14브릭스] 가정용 타이벡 감귤 로얄과 2S~S (2kg 옵션)",8300,2.0,"동일",H+" (검색 '감귤')")
add("goldgotgan","hallabong","한라봉 (1kg 옵션)",10700,1.0,"동일",H+" (검색 '한라봉')")
add("goldgotgan","hallabong","한라봉 중 (1kg 옵션)",11200,1.0,"동일",H+" (검색 '한라봉')")

# --- 우리농산물도매장터 ---
A = "https://www.wawm.kr/good/list?category=22 (국내과일)"
add("wawm","citrus","제주 햇 감귤 극조생 10kg 대과(L-2L)",9800,10.0,"무통장·비회원 주문 · 상품별 배송비",A)
add("wawm","citrus","제주감귤 서귀포감귤 3kg 대과",6900,3.0,"동일",A)
add("wawm","gold","제주 황금향 2kg 중소과(10-20입)",8900,2.0,"동일",A)
add("wawm","apple","부사 세척사과 2kg 소과(10-14과)",8300,2.0,"동일",A)
add("wawm","apple","가정용 햇 부사사과 소과 2kg(10-14과)",6800,2.0,"동일",A)
add("wawm","taibek","조생 스테비아농법 타이벡감귤 3kg 중대(L)",8000,3.0,"동일",A)
add("wawm","taibek","극조생 타이벡 감귤 2.5kg 중대과 L-2L",11600,2.5,"동일",A)

# --- 가락시장 경락가 (2026-12-05) ---
K = "https://www.garakprice.com/ (서울시농수산식품공사 공공데이터, 2026-12-05 경매)"
add("garak","straw","딸기 설향 1kg상자 · 상",13274,1.0,"경락가 · 수수료·하차비 별도 · 중도매인 거래",K,note="특 14,552 / 중 12,197 / 하 7,531")
add("garak","citrus","감귤(온주) 5kg상자 · 중",6479,5.0,"경락가 · 수수료·하차비 별도",K,note="상 11,060 / 특 22,811 / 하 3,617")
add("garak","citrus","감귤 극조생 5kg상자 · 중",5058,5.0,"경락가 · 별도 비용",K)
add("garak","apple","사과 부사 10kg상자 · 중",22536,10.0,"경락가 · 별도 비용",K,note="상 90,819 / 특 130,000 / 하 11,119 — 상·하 편차 큼")
add("garak","hallabong","만감 한라봉 3kg상자 · 중",18757,3.0,"경락가 · 별도 비용",K,note="상 30,605 / 특 35,000")

# --- 농라 (판매자 게시글 표기 가격) ---
R = "https://cafe.naver.com/tlsxh (2026-12-05 13:36~13:52 게시글)"
add("nongra","citrus","(그린감귤농장) 10kg 25,000원",25000,10.0,"판매자 직접 · 무료택배 표기",R,grade="확정",note="게시글 제목에 가격 표기 — 농라 '귤 감 곶감' 게시판")
add("nongra","apple","(청송1급수사과) 햇부사 5kg 28,900원 / 10kg 정품 38,900원",28900,5.0,"판매자 직접 · 전국 무료택배",R,note="소비자 판매가 — 도매 사입가 아님")

# ---------- 계산 ----------
by_item = {i["id"]: [] for i in items}
for p in P:
    by_item[p["item"]].append(p)

for it in items:
    u = it["unit_kg"]
    c = it["comp"]
    # 원가 상한 역산: 판매가 × (1 − 수수료 0.1366 − 목표마진)
    c["cap20_mid"] = round(c["mid"]*(1-FEE-0.20))
    c["cap15_mid"] = round(c["mid"]*(1-FEE-0.15))
    c["cap20_min"] = round(c["min"]*(1-FEE-0.20))
    c["cap15_min"] = round(c["min"]*(1-FEE-0.15))
    c["cap20_mid_kg"] = round(c["mid"]*(1-FEE-0.20)/u, 0)
    c["cap15_mid_kg"] = round(c["mid"]*(1-FEE-0.15)/u, 0)
    c["cap20_min_kg"] = round(c["min"]*(1-FEE-0.20)/u, 0)
    it["comp"] = c
    rows = by_item[it["id"]]
    for r in rows:
        # 소포장(우리 규격보다 작은 팩)은 원/kg이 구조적으로 높아 순위·판정에서 제외
        r["comparable"] = r["unit_kg"] >= u - 0.001
        r["margin_at_sale"] = round((1 - r["price_per_kg"]/it["sale_kg"] - FEE)*100, 1)
        r["margin_at_defence"] = (round((1 - r["price_per_kg"]/it["def_kg"] - FEE)*100, 1)
                                  if it["def_kg"] else None)
        r["margin_at_min_kg"] = round((1 - r["price_per_kg"]/(c["min"]/u) - FEE)*100, 1)
        if not r["comparable"]:
            r["verdict"] = "규격 다름"
            r["gap_won"] = None
        else:
            gap_kg = r["price_per_kg"] - c["cap20_mid_kg"]
            r["gap_won"] = round(gap_kg * u)
            if gap_kg <= 0:
                r["verdict"] = "경쟁 가능"
            elif r["price_per_kg"] <= c["cap15_mid_kg"]:
                r["verdict"] = "원가 -%s원" % f"{r['gap_won']:,}"
            else:
                r["verdict"] = "경쟁 불가"
    base = [r for r in rows if r["supplier"]=="pangyi"]
    base_m = base[0]["margin_at_sale"] if base else None
    for r in rows:
        r["delta_pp"] = round(r["margin_at_sale"] - base_m, 1) if base_m is not None else None
    ranked = sorted([r for r in rows if r["grade"]=="확정" and r["comparable"]],
                    key=lambda x: x["price_per_kg"])
    it["rank"] = [dict(supplier=r["supplier"], spec=r["spec"], price=r["price"],
                       per_kg=r["price_per_kg"], margin=r["margin_at_sale"],
                       verdict=r["verdict"], gap=r["gap_won"]) for r in ranked]
    it["best"] = ranked[0]["supplier"] if ranked else None
    it["best_per_kg"] = ranked[0]["price_per_kg"] if ranked else None
    it["base_per_kg"] = base[0]["price_per_kg"] if base else None
    it["base_margin"] = base_m

# ---------- 선정 후보 (요약 ①) ----------
PICKS = {
    "straw":     ("pangyi", "설향 딸기 1kg (과수 500g당 25~50과)", "권장가 28,900원 유지 조건 · 중간가(25,900)에 붙이면 15% 미달(-323원)"),
    "citrus":    ("pangyi", "서귀포 노지감귤 5kg 로얄과(2S-M)", "로얄과 등급 유지 · 타이벡/특가 라인으로 내리면 43%대"),
    "gold":      ("pangyi", "가정용 황금향 5kg", "16,900원 단일가 기준"),
    "apple":     ("pangyi", "(특가) 부사사과 중소과 5kg 22~35과", "가정용 품위 · C/S 불가 조건"),
    "chestnut":  ("pangyi", "햇밤 2kg (중)", "12월 수요 급감 — 등록은 선택"),
    "taibek":    ("goldgotgan", "제주 타이백 조생감귤 5kg", "사업자 승인·예치금 필요 · 등급 표기 확인 후"),
    "hallabong": ("waldob", "제주 한라봉 가정용 혼합과 3kg", "2.5kg 옵션은 20,600원(8,240/kg) — 3kg 라인이 유리"),
}
plan = []
for it in items:
    sup, spec, note = PICKS[it["id"]]
    r = [x for x in P if x["item"]==it["id"] and x["supplier"]==sup and x["spec"]==spec][0]
    plan.append(dict(item=it["id"], item_name=it["name"], supplier=sup, spec=spec,
                     price=r["price"], per_kg=r["price_per_kg"], sale=it["sale"],
                     margin=r["margin_at_sale"], verdict=r["verdict"], note=note))
switch = [
    dict(item="taibek", item_name="타이벡감귤 5kg", frm="팡이유통 8,400원 (30.0%)",
         to="황금곳간 6,500원", gain="+12.7%p (42.7%)"),
    dict(item="hallabong", item_name="한라봉 3kg", frm="팡이유통 19,100원 (17.9%)",
         to="월억도전 16,700원", gain="+8.6%p (26.5%)"),
    dict(item="citrus", item_name="노지감귤 5kg", frm="팡이유통 로얄과 7,800원 (30.2%)",
         to="황금곳간 특가 5kg 6,000원", gain="+13.0%p (43.2%)"),
]
by_item_pick = None

data = dict(
    meta=dict(generated="2026-12-05", basis="2026-12-05 확인 공개자료",
              fee=dict(coupang=0.106, vat=0.1, cs=0.02, total=0.1366),
              note="원/kg은 표기 중량 기준(박스 포함 중량 표기 상품은 실중량이 5~10% 적음). 가락시장 경락가는 수수료·하차비·운송비 제외."),
    items=items, suppliers=suppliers, prices=P, plan=plan, switch=switch,
    excluded=[])
os.makedirs("data", exist_ok=True)
with open("data/sourcing.json","w",encoding="utf-8") as f:
    json.dump(data, f, ensure_ascii=False, indent=1)
print("prices", len(P), "suppliers", len(suppliers))
for it in items:
    print(it["name"], "| base/kg", it["base_per_kg"], "| best", it["best"], it["best_per_kg"], "| margin base", it["base_margin"], "best", it["rank"][0]["margin"] if it["rank"] else None)
