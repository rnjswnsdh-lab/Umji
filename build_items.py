#!/usr/bin/env python3
"""data/items.json 생성 — 12월 품목 8개 단일 원본.

마진식(확정): 마진 = 판매가×0.8634 − 공급가, 마진율 = 마진 ÷ 판매가
  0.8634 = 1 − 쿠팡 수수료 11.66% − CS 2%
10% 확보 최소가 = 공급가 ÷ 0.7634 (10원 반올림)
공급가 상한(10%) = 채택 판매가 × 0.7634 (10원 내림)
판정: A 최저가 그대로 10% 이상 / B 10% 확보가가 상위 5위권 / C 둘 다 아님

필드 이름은 기존 대시보드(app.js·calc.js)와 같은 `wholesale`·`coupangLow`를 그대로 씁니다.
"""
import json
import math
import os

FEE = 11.66
CS = 2.0
CONV = round(1 - (FEE + CS) / 100, 4)      # 0.8634
DENOM = round(CONV - 0.10, 4)              # 0.7634
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "data", "items.json")


def r10(x):
    return int(math.floor(x / 10 + 0.5) * 10)


def d10(x):
    return int(math.floor(x / 10) * 10)


# 원본: dec.html 판정표(2026-12-05) · 🛡 judge_table.py · docs/supply-prices-2026-12.md
SPEC = [
    dict(id="P4", name="설향 딸기 1kg", spec="1kg · 500g×2팩 · 과수 500g당 25~50과",
         supply=18800, low=24900, mid=25900, high=32900,
         top5=[24900, 25500, 25600, 25900, 29800], lowRank="1위", lowReviews=680,
         price=28900, defence=26400, verdict="A",
         verdictNote="최저가 24,900원에서 마진 10.8% — 최저가 그대로 대응",
         minRank="최저가에서 이미 10% 이상",
         memo="특품 29,800~57,900원은 별도 상단 시장 · 1kg 8건 기준",
         exposure="최저 24,900원이 1위(리뷰 680) — 싼 가격이 이미 1위, 노출 여지 적음",
         shipNote="당일 출고 원칙(날씨 영향 시 익일) · 발주 마감 10:00",
         content=dict(status="review", note="12/2 레이아웃 목업 시안만 있음 — 실물 PNG 없음")),
    dict(id="P15", name="설향딸기 (상) 750g 1팩", spec="750g 1팩 · 과수 32~36과 · 에어셀 포장",
         supply=14100, low=19500, mid=29900, high=39900,
         top5=[19500, 28500, 29900, 29900, 39900], lowRank="최저(750g 20건)", lowReviews=36,
         price=19500, defence=None, verdict="A",
         verdictNote="최저가 19,500원에서 마진 14.0% — 1kg 라인보다 여유가 큼",
         minRank="최저가에서 이미 10% 이상",
         memo="1kg 라인의 규격 대안 — 둘 중 하나를 고르는 관계 · 750g 상위 20건 사실상 전부 3P, 최다 리뷰 36건",
         exposure="750g 원/kg 중앙값 39,867원(1kg 25,900원의 1.5배) — 22,900원이면 24.8%, 24,900원이면 29.7%",
         shipNote="당일 출고 원칙 · 발주 마감 10:00",
         content=dict(status="todo", note="시안 없음 — 1kg 라인 규격 대안")),
    dict(id="P5", name="가정용 황금향 5kg", spec="5kg · 노지 가정용(정품·로얄 아님)",
         supply=11200, low=14900, mid=19200, high=38310,
         top5=[14900, 14900, 16740, 18300, 18900], lowRank="4·7위", lowReviews=0,
         price=16900, defence=None, verdict="A",
         verdictNote="최저가 14,900원에서 마진 11.2% — 최저가 그대로 대응",
         minRank="최저가에서 이미 10% 이상",
         memo="CS 불가 특가 라인 · 38,310·36,530원은 프리미엄 대과(리뷰 2,275) 시장",
         exposure="최저 14,900원이 4·7위(리뷰 없음) — 싼데 1위는 아님",
         shipNote="출고일 1~2일 · 발주 마감 10:00",
         content=dict(status="review", note="12/2 레이아웃 목업 시안만 있음 — 실물 PNG 없음")),
    dict(id="P13", name="국내산 햇밤 2kg", spec="2kg · 가정용 · 옵션 미표기(랜덤과)",
         supply=7700, low=9900, mid=13800, high=19900,
         top5=[9900, 12510, 12700, 12800, 12900], lowRank="1위", lowReviews=27,
         price=16900, defence=13900, verdict="B",
         verdictNote="최저가 9,900원은 8.6%로 미달 — 10% 확보가 10,090원이 2위 자리",
         minRank="2위 자리",
         memo="12월 수요 급감 품목(검색 피크 10~11월) · 2kg 13건 기준 · 중 등급은 7,800원",
         exposure="최저 9,900원이 1위(리뷰 27) — 싼데 이미 1위(예외)",
         shipNote="당일~3일 출고(산지) · 발주 마감 10:00",
         content=dict(status="approved", note="썸네일·상세페이지 PNG · 상품 사진 자리는 비워 둠(공급처 이미지 예정)",
                      thumbUrl="docs/content/chestnut-2kg-thumbnail.png",
                      detailUrl="docs/content/chestnut-2kg-detail.png")),
    dict(id="P14", name="하우스 한라봉 3kg 중과", spec="3kg · 중과 12과 내외 · 박스 포함",
         supply=19100, low=23700, mid=25400, high=30200,
         top5=[23700, 24500, 24900, 24900, 25900], lowRank="4위", lowReviews=0,
         price=27900, defence=None, verdict="B",
         verdictNote="최저가 23,700원은 5.7%로 미달 — 10% 확보가 25,020원이 4~5위 사이",
         minRank="4~5위 사이",
         memo="당도 12brix 이상 · 재고 부족 시 상위 출고 · 3kg 상품 전부 리뷰 0(시장 신규)",
         exposure="최저 23,700원이 4위(리뷰 0) — 3kg 상품 전부 리뷰 0, 시장 자체가 신규",
         shipNote="출고까지 1~3일 · 발주 마감 10:00",
         content=dict(status="todo", note="시안 없음")),
    dict(id="P11", name="부사사과 5kg 가정용 중소과", spec="5kg · 22~35과 · 난좌포장",
         supply=8800, low=10900, mid=14650, high=19900,
         top5=[10900, 11900, 11900, 11900, 13400], lowRank="1위", lowReviews=20,
         price=13900, defence=11600, verdict="B",
         verdictNote="최저가 10,900원은 5.6%로 미달 — 10% 확보가 11,530원이 2위 자리",
         minRank="2위 자리",
         memo="경북 안동(북안동농협)·경북 일대 — 청송·영주 표기 불가 · 파손은 부분환불",
         exposure="최저 10,900원이 1위(리뷰 20) — 싼 가격이 이미 1위",
         shipNote="출고일 1일 · 발주 마감 10:00",
         content=dict(status="approved", note="산지 문구 '경북 안동·경북 일대'로 제작한 PNG",
                      thumbUrl="docs/content/apple-5kg-thumbnail.png",
                      detailUrl="docs/content/apple-5kg-detail.png")),
    dict(id="P1", name="서귀포 타이벡감귤 5kg 로얄과", spec="5kg · 2S–M 로얄과 · 노지 조생 타이벡",
         supply=8400, low=7900, mid=13590, high=26000,
         top5=[7900, 9200, 9300, 11900, 12800], lowRank="7위", lowReviews=0,
         price=14900, defence=13400, verdict="B",
         verdictNote="최저가 7,900원은 역마진 −20.0% — 10% 확보가 11,000원이 4위 자리",
         minRank="4위 자리",
         memo="CS 불가 특가 · 7,900~9,300원은 중대과·실속 라인 · 최다 리뷰 36건 자리",
         exposure="최저 7,900원이 7위(리뷰 없음) — 싼데 노출 낮음, 마케팅 여지",
         shipNote="당일 출고 · 발주 마감 10:00",
         content=dict(status="review", note="12/2 레이아웃 목업 시안만 있음 — 실물 PNG 없음")),
    dict(id="P2", name="서귀포 노지감귤 5kg 로얄과", spec="5kg · 2S–M 로얄과 · 노지 조생",
         supply=7800, low=8820, mid=10700, high=16900,
         top5=[8820, 9500, 9900, 10000, 10700], lowRank="10위", lowReviews=38,
         price=13900, defence=12400, verdict="C",
         verdictNote="최저가 8,820원에서 역마진 −2.1% · 10% 확보가 10,220원이 4~5위 사이에 끼어 가격으로 진입 불가",
         minRank="4~5위 사이(진입 불가)",
         memo="준오님 '패스' 확정 · 황금곳간 특가 6,000원 라인 등급 확인되면 재검토",
         exposure="최저 8,820원이 10위(리뷰 38) — 싸게 내놓고도 노출 안 됨",
         shipNote="당일 출고 · 발주 마감 10:00",
         content=dict(status="review", note="12/2 레이아웃 목업 시안만 있음 — 제외 품목")),
]

SUPPLIER_NAME = {  # items.json suppliers 배열의 key → 표시 이름
    "pangyi": "팡이유통", "sanji": "산지이음", "grove": "그로브", "bernice": "버니즈농장",
    "waldob": "월억도전", "goldgotgan": "황금곳간", "wawm": "우리농산물도매장터",
    "maruchaeum": "마루채움", "dumdum": "덤덤몰", "nongra": "농라", "barom": "바롬농수산",
    "jaefarm": "재팜", "salim": "살림팜", "bong": "봉이네농장", "sweetie": "따고담고",
    "camme": "캄므커머스", "onday": "온데이마켓", "garak": "가락시장", "nongpan": "농판",
}


def content_node(c, verdict):
    if c["status"] == "approved":
        links = [x for x in [
            {"label": "썸네일 PNG", "href": c.get("thumbUrl")},
            {"label": "상세페이지 PNG", "href": c.get("detailUrl")}] if x["href"]]
        return {"state": "done", "label": "실물 시안 완료", "note": c["note"], "links": links}
    if verdict == "C":
        return {"state": "hold", "label": "건너뜀", "note": "제외 품목 — 시안 제작 안 함", "links": []}
    if c["status"] == "review":
        return {"state": "progress", "label": "목업만", "note": c["note"], "links": []}
    return {"state": "todo", "label": "시안 없음", "note": c["note"], "links": []}


def pipeline_nodes(it):
    if it["verdict"] == "C":
        return [
            {"state": "hold", "label": "제외 확정", "note": "준오님 '패스' — 12월 등록 안 함", "links": []},
            {"state": "hold", "label": "—", "note": "", "links": []},
            {"state": "hold", "label": "—", "note": "", "links": []},
            {"state": "hold", "label": "—", "note": "", "links": []},
            {"state": "hold", "label": "—", "note": "", "links": []},
        ]
    return [
        {"state": "done", "label": "확정(A/B)", "note": "2026-12-05 쿠팡 최저가 기준 판정", "links": []},
        content_node(it["content"], it["verdict"]),
        {"state": "todo", "label": "미등록", "note": "쿠팡윙 등록은 준오님이 직접 · 지금 등록 0건", "links": []},
        {"state": "wait", "label": "준오님 승인 대기", "note": it["order"]["note"], "links": []},
        {"state": "wait", "label": "판매 전", "note": "등록·발주 뒤에 판매 시작", "links": []},
    ]


def make_items():
    out = []
    for s in SPEC:
        m = s["price"] * CONV - s["supply"]
        ml = s["low"] * CONV - s["supply"]
        cap = d10(s["price"] * DENOM)
        it = {
            "id": s["id"],
            "name": s["name"],
            "spec": s["spec"],
            "category": "과일",
            "supplierId": "SUP-pangyi",
            "supplier": "팡이유통",
            "ship": 0,
            "feePct": FEE,
            "csPct": CS,
            "price": s["price"],
            "defence": s["defence"],
            "priceStatus": "draft",
            "priceConfirmedAt": None,
            "margin": int(round(m)),
            "marginRate": round(m / s["price"] * 100, 1),
            "wholesale": s["supply"],
            "wholesaleSource": "팡이유통 2026-12-05 단가표 해당 SKU 줄(택배 포함)",
            "coupangLow": s["low"],
            "coupangMid": s["mid"],
            "coupangHigh": s["high"],
            "rivalLow": s["low"],
            "top5": s["top5"],
            "lowRank": s["lowRank"],
            "lowReviews": s["lowReviews"],
            "marginAtLow": int(round(ml)),
            "marginRateAtLow": round(ml / s["low"] * 100, 1),
            "minPrice10": r10(s["supply"] / DENOM),
            "minPrice10Rank": s["minRank"],
            "costCap10": cap,
            "capGap": cap - s["supply"],
            "capStatus": "ok",
            "verdict": s["verdict"],
            "verdictNote": s["verdictNote"],
            "memo": s["memo"],
            "exposureNote": s["exposure"],
            "shipNote": s["shipNote"],
            "content": {
                "status": s["content"]["status"],
                "note": s["content"]["note"],
                "updatedAt": "2026-12-05",
                "thumbUrl": s["content"].get("thumbUrl"),
                "detailUrl": s["content"].get("detailUrl"),
            },
            "listing": {
                "status": "todo",
                "category": "과일 > 제철과일" if s["verdict"] != "C" else "",
                "shipping": "무료배송",
                "checks": {"category": False, "price": False, "shipping": False,
                           "thumb": False, "detail": False},
                "registeredAt": None,
            },
            "order": {
                "status": "awaiting-approval",
                "label": "준오님 승인 대기",
                "note": "팡이유통 계좌이체(또는 예치금) — 발주·결제는 준오님 승인 뒤에만",
            },
        }
        it["pipeline"] = pipeline_nodes(it)
        out.append(it)
    return out


def make_suppliers():
    src = json.load(open(os.path.join(HERE, "data", "sourcing.json")))
    # 출고 가능 요일 — 공급처 공지·상품명, 2026-12-05 채널 조사(data/channel-20261205.json)에서
    # 확인된 문구만. 확인이 안 된 곳은 unknown(미확인)으로 두고 추정하지 않는다.
    #   yes = 주말(토·일) 거래·출고 확인 · partial = 일부만(주문 수집·특정 요일) · no = 평일만 · unknown = 미확인
    days = {
        "pangyi": ("no", "평일 — 공지 '운영시간 주말 제외 9:30~17:30' · 발주 마감 10:00",
                   "품목별 당일~3일 출고 · 절임배추 '주말을 제외한 월~금 출고' 상품 있음"),
        "bernice": ("no", "평일만 — 시트 공지 '주말(토,일)은 발주없습니다'",
                    "금~일 주문건은 월요일 출고 · '택배사 수거일정 O표시 날'만 발송"),
        "sanji": ("partial", "주말·공휴일 주문 수집 O(휴일 다음날 02시 수집) · CS 평일",
                  "품목별 '월/수/금 출고' · '3일(목) 출고 불가' · 발주 마감 08:30"),
        "garak": ("yes", "토요일 경매 O(02:00) · 일요일 휴장",
                  "경매 후 중도매인 인수 — 사업자·방문 필요"),
        "goldgotgan": ("no", "평일만 — 고객센터 평일 08:30~20:00 · 주말·공휴일 휴무",
                       "발주 마감 09:20 기본 · 사업자 승인 필요"),
        "waldob": ("unknown", "미확인 — 주말 출고 여부 시트·사이트에 표기 없음",
                   "물류출고 09:30 · 감귤·사과·밤·한라봉 4품목만 취급"),
    }
    out = []
    for s in src["suppliers"]:
        d = days.get(s["id"])
        out.append({
            "id": "SUP-" + s["id"],
            "name": s["name"],
            "type": s["type"],
            "pricePublic": s["price_public"],
            "ship": s["ship"],
            "cutoff": s["cutoff"],
            "cs": s["cs"],
            "settle": s["settle"],
            "days": d[1] if d else "미확인",
            "weekend": d[0] if d else "unknown",
            "daysNote": d[2] if d else "",
            "note": s["note"],
            "url": s["url"],
        })
    return out


def make_channels():
    """2026-12-05 채널 확대 조사 26건(산지·가락동·B2B·수입) — data/channel-20261205.json을 items.json으로 옮긴다."""
    path = os.path.join(HERE, "data", "channel-20261205.json")
    if not os.path.exists(path):
        return {"meta": {}, "rows": []}
    ch = json.load(open(path))
    rows = []
    for r in ch.get("rows", []):
        rows.append({
            "channel": r.get("ch"),
            "supplier": r.get("sup"),
            "item": r.get("item"),
            "spec": r.get("spec"),
            "price": r.get("price"),
            "perKg": r.get("per_kg"),
            "ship": r.get("ship"),
            "basePerKg": r.get("base_per_kg"),
            "diffPct": (round(r["diff_pct"], 3) if r.get("diff_pct") is not None else None),
            "cheap10": r.get("cheap10"),
            "cmp": r.get("cmp"),
            "cmpNote": r.get("cmp_note"),
            "off": r.get("off"),
            "days": r.get("days"),
            "weekend": r.get("weekend") or "unknown",
            "cutoff": r.get("cutoff"),
            "coupang": r.get("coupang"),
            "tel": r.get("tel"),
            "judge": r.get("judge"),
            "note": r.get("note"),
            "url": r.get("url"),
        })
    return {"meta": ch.get("meta", {}), "rows": rows}


def main():
    items = make_items()
    suppliers = make_suppliers()
    src = json.load(open(os.path.join(HERE, "data", "sourcing.json")))
    data = {
        "meta": {
            "project": "엄지푸드 쿠팡윙 위탁판매",
            "asOf": "2026-12-05",
            "basis": "쿠팡 최저가 기준(2026-12-05 비로그인 검색 실측)",
            "updatedLabel": "2026-12-05 15:50 (KST)",
            "feePct": FEE,
            "csPct": CS,
            "conv": CONV,
            "denom": DENOM,
            "targetPct": 10,
            "verdictCounts": {"A": sum(1 for i in items if i["verdict"] == "A"),
                              "B": sum(1 for i in items if i["verdict"] == "B"),
                              "C": sum(1 for i in items if i["verdict"] == "C")},
            "stateVersion": 3,
            "note": "이 파일이 12월 품목·공급가·판정의 유일한 원본입니다. index.html이 이 파일 하나를 읽고, dec.html·sourcing.html은 index.html의 해당 섹션으로 넘깁니다.",
        },
        "pipelineSteps": [
            {"key": "item", "label": "품목 확정"},
            {"key": "content", "label": "썸네일·상세페이지"},
            {"key": "listing", "label": "쿠팡윙 등록"},
            {"key": "order", "label": "공급처 발주·결제"},
            {"key": "sale", "label": "판매중"},
        ],
        "criteria": [
            "판정은 쿠팡 최저가로 합니다. 마진 = 판매가 × 0.8634 − 공급가(택배 포함), 마진율 = 마진 ÷ 판매가. 0.8634 = 1 − 쿠팡 수수료 11.66% − CS 2%.",
            "A = 최저가에 그대로 붙여도 마진 10% 이상 · B = 최저가 대응은 손해지만 10% 확보가로 올렸을 때 상위 5위권 · C = 둘 다 아니면 제외.",
            "10% 확보 최소가 = 공급가 ÷ 0.7634 (10원 반올림). 공급가 상한(10%) = 채택 판매가 × 0.7634 — 공급가가 이 선을 넘으면 판매 중단입니다.",
            "공급가는 팡이유통 2026-12-05 단가표의 해당 SKU 줄이고 모두 택배비 포함입니다. 권장가·방어가는 실행 조건일 뿐 판정 기준이 아닙니다.",
            "쿠팡윙 등록과 공급처 결제는 준오님이 합니다. 이 페이지는 결제·등록을 대신하지 않고 상태만 표시합니다.",
        ],
        "items": items,
        "suppliers": suppliers,
        "channelMeta": make_channels().get("meta", {}),
        "channelCandidates": make_channels().get("rows", []),
        "supplierSwitches": src.get("switch", []),
        "excluded": src.get("excluded", []),
    }
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write("\n")

    print("wrote", OUT)
    print(f"{'id':4} {'품목':26} {'공급가':>7} {'최저가':>7} {'마진율':>7} {'최소가':>7} {'판매가':>7} {'상한':>7} 판정")
    for i in data["items"]:
        print(f"{i['id']:4} {i['name'][:26]:26} {i['wholesale']:>7,} {i['coupangLow']:>7,} "
              f"{i['marginRateAtLow']:>+7.1f} {i['minPrice10']:>7,} {i['price']:>7,} {i['costCap10']:>7,} {i['verdict']}")


if __name__ == "__main__":
    main()
