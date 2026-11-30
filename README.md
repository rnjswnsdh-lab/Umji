# 엄지푸드 진행상황 대시보드

엄지푸드 쿠팡윙 위탁판매 작업을 준오님이 직접 확인하고 컨트롤하는 정적 대시보드입니다.
GitHub Pages로 배포되고, 데이터는 `data/dashboard.json`(기본값) + 브라우저 저장값(localStorage)으로 동작합니다.

- 배포 주소: https://rnjswnsdh-lab.github.io/Umji/
- 저장소: https://github.com/rnjswnsdh-lab/Umji

## 화면 구성

| 탭 | 내용 |
| --- | --- |
| 개요 | 전체 진행률·5단계 파이프라인 타임라인, 드라이브 수급처 자료 현황, 준오님 승인 대기 큐, 최근 작업 로그 |
| 품목·마진 | 마진 계산기(위탁공급가+택배비+쿠팡 수수료+반품/CS 충당), 판매가 실시간 재계산, 목표 마진 최소 판매가, 품목별 판매가 확정 |
| 콘텐츠 | 품목별 썸네일·상세페이지 시안 미리보기(모달), 수정 요청 메모, 제작 상태·승인 |
| 쿠팡윙 등록 | 카테고리·판매가·배송조건 + 5개 체크리스트, 등록 준비율, 등록 완료 기록 |
| 발주·결제 | 수급처별 결제 방식·정산 계좌 슬롯, 주문 건별 발주 승인 / 보류 / 발주 완료 |

## 동작 방식

- 화면에서 바꾼 값(판매가, 확정, 메모, 계좌, 승인 상태)은 **브라우저 localStorage**에 저장됩니다. 서버로 보내지 않습니다.
- 상단 `내보내기`로 JSON 백업, `불러오기`로 복원, `↺`로 샘플 상태 초기화.
- 같은 브라우저에서만 값이 유지됩니다. 다른 기기와 맞추려면 JSON을 내보내/불러오기 하거나 아래 백엔드를 연결합니다.

### 백엔드 연결 (추후)

`assets/api.js`에 어댑터가 분리되어 있습니다.

- 기본: `LocalApi` (localStorage)
- 연결: `SheetsApi` — Google Apps Script 웹앱 엔드포인트를 `localStorage['umjifood.apiEndpoint']`에 넣으면 자동 사용.
  - `GET <endpoint>?action=load` → `{ "state": {...} }`
  - `POST <endpoint>` body `{action:'save', state:{...}}` (Content-Type: text/plain)

## 데이터 갱신

`data/dashboard.json`을 고쳐 커밋하면 1~2분 뒤 페이지에 반영됩니다. 브라우저에 저장된 값이 있으면 그 값이 우선하고,
JSON에 새 품목을 추가하면 목록에 함께 나타납니다.

- `stages[].status`: `in_progress` | `waiting` | `done`, `progress`: 0~100
- `config`: 기본 수수료·택배비·CS 충당·최소/목표 마진율
- `items[]`: 품목 후보(단가·판매가·경쟁 최저가·콘텐츠·등록 상태)
- `suppliers[]`, `orders[]`: 수급처 결제 정보와 발주 큐
- `logs[]`: `at`은 `YYYY-MM-DD HH:mm` (KST)

## 배포

- GitHub Pages 소스: **`gh-pages` 브랜치 / (root)** — 저장소에 `gh-pages` 브랜치를 push하면 GitHub이 Pages를 자동 생성합니다.
- 수정 반영: `git push origin main` 후 `git push origin main:gh-pages`
- (선택) Settings → Pages에서 소스를 `main`으로 바꾸면 gh-pages 없이 main만으로 배포됩니다.

## 보안 원칙

이 저장소는 **공개**이고 페이지도 공개 주소로 열립니다. GitHub Free 계정은 Private 저장소의 Pages를 지원하지 않습니다(Pro 이상).
따라서 저장소에는 다음을 넣지 않습니다.

- 수급처 단가 원본 수치·상세 목록, 계좌·정산 정보
- 연락처, 판매자 계정 ID·비밀번호
- 내부 문서/드라이브 원본 링크

샘플 품목·샘플 수급처는 모두 `[샘플]` 표기된 가짜 값입니다. 실제 값은 화면에서 입력해 브라우저에만 두거나,
비공개 Sheets 백엔드를 연결해 보관하세요. **내보내기 JSON에는 입력한 계좌번호가 그대로 담기므로 공개된 곳에 올리지 마세요.**
