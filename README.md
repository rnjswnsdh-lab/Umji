# 엄지푸드 진행상황 대시보드

엄지푸드 쿠팡윙 위탁판매 작업의 진행 상황을 준오님이 한 화면에서 확인하는 정적 대시보드입니다.
GitHub Pages로 배포되며, 데이터는 `data/dashboard.json` 한 파일만 고치면 화면에 반영됩니다.

- 배포 주소: https://rnjswnsdh-lab.github.io/umjifood-dashboard/

## 구성

```
index.html            화면 골격
assets/style.css      스타일 (모바일·태블릿·PC 반응형)
assets/app.js         dashboard.json을 읽어 렌더링 + 검색/필터/정렬
data/dashboard.json   진행 단계·자료 현황·후보 표·승인 큐·작업 로그
```

## 데이터 갱신

`data/dashboard.json`만 수정하고 커밋·푸시하면 1~2분 뒤 페이지에 반영됩니다.

- `stages[].status`: `in_progress` | `waiting` | `done`, `progress`: 0~100
- `meta.currentStage`: 상단 헤드라인에 쓰는 단계 번호
- `candidates.rows`: 1단계 산출물이 나오면 채웁니다. 비어 있으면 화면은 "분석 전" 안내 + 샘플 스키마로 동작합니다.
- `approvals[]`: 준오님 확인이 필요한 항목
- `logs[]`: `at`은 `YYYY-MM-DD HH:mm` (KST)

## 보안 원칙

이 저장소는 **공개**이고 페이지도 공개 주소로 열립니다. GitHub Free 계정은 Private 저장소의 Pages를
지원하지 않기 때문입니다(Private Pages는 Pro 이상). 따라서 다음은 절대 넣지 않습니다.

- 수급처 단가 원본 수치·상세 목록, 계좌·정산 정보
- 연락처(전화·이메일), 판매자 계정 ID·비밀번호
- 내부 문서/드라이브 원본 링크

화면에는 단계·진행률·자료 확보 여부·후보 요약 같은 **비민감 요약**만 둡니다.
상세 수치가 필요하면 케이에게 요청하세요.
