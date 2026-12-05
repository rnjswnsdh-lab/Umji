/* 엄지푸드 진행상황 대시보드 — 화면 렌더러 + 컨트롤 */
(function () {
  'use strict';

  var App = {
    tab: 'overview',
    filter: { q: '', cat: 'all', sort: 'marginPct-desc', confirmedOnly: false },
    calc: null
  };

  /* ───────── 유틸 ───────── */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function won(n) {
    if (n == null || n === '' || isNaN(Number(n))) return '—';
    return Number(n).toLocaleString('ko-KR');
  }
  function pct(n, d) {
    if (n == null || isNaN(Number(n))) return '—';
    return Number(n).toFixed(d == null ? 1 : d).replace(/\.0$/, '') + '%';
  }
  function nowLabel() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') +
      ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  function catEmoji(cat) {
    return ({ '과일': '🍊', '채소': '🥬', '수산': '🦑', '축산': '🥩', '가공': '🍱', '선물세트': '🎁' })[cat] || '🍯';
  }
  var CONTENT_STATUS = {
    todo: { label: '시안 대기', cls: '' },
    requested: { label: '수정 요청', cls: 'warn' },
    working: { label: '제작 중', cls: 'run' },
    review: { label: '검토 요청', cls: 'brand' },
    approved: { label: '승인 완료', cls: 'done' }
  };
  var LISTING_STATUS = {
    todo: { label: '미착수', cls: '' },
    ready: { label: '등록 준비', cls: 'brand' },
    registered: { label: '등록 완료', cls: 'done' }
  };
  var ORDER_STATUS = {
    pending: { label: '승인 대기', cls: 'warn' },
    approved: { label: '승인됨 · 발주 진행', cls: 'run' },
    ordered: { label: '발주 완료', cls: 'done' },
    hold: { label: '보류', cls: '' }
  };
  var STAGE_LABEL = { in_progress: '진행 중', waiting: '대기', done: '완료' };

  /* ───────── 부트 ───────── */
  document.addEventListener('DOMContentLoaded', function () {
    bindTopbar();
    Store.onChange(function () { render(); });
    Store.init().then(function () {
      App.calc = initCalc();
      render();
      updateSaved({ at: Store.savedAt, dirty: false });
    }).catch(function (err) {
      console.error(err);
      $('#view').innerHTML =
        '<div class="card" style="text-align:center"><h2 style="font-size:17px;margin-bottom:8px">데이터를 불러오지 못했습니다</h2>' +
        '<p style="color:#6b7280;font-size:13px">data/dashboard.json 응답을 확인해 주세요. (' + esc(err.message) + ')</p>' +
        '<button class="btn" style="margin-top:14px" onclick="location.reload()">새로 고침</button></div>';
    });
  });

  function initCalc() {
    var cfg = Store.cfg();
    var first = (Store.get().items || [])[0] || {};
    var pick = function (v, d) { return (v == null || v === '' || isNaN(Number(v))) ? d : Number(v); };
    return {
      /* 0은 '아직 안 넣음'으로 봅니다(공급가 0원으로 계산하지 않음). */
      wholesale: 0,
      ship: pick(cfg.ship, 0),
      feePct: pick(cfg.feePct, 11),
      csPct: pick(cfg.csPct, 1.5),
      price: 0,
      target: pick(cfg.targetMarginPct, 15)
    };
  }

  /* ───────── 탭 ───────── */
  $('#tabs').addEventListener('click', function (e) {
    var btn = e.target.closest('[data-tab]');
    if (!btn) return;
    App.tab = btn.getAttribute('data-tab');
    $$('.tab').forEach(function (b) {
      var on = b === btn;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  /* ───────── 렌더 ───────── */
  function render() {
    var view = $('#view');
    var s = Store.get();
    var pending = (s.orders || []).filter(function (o) { return o.status === 'pending'; }).length;
    var badge = $('#tab-badge');
    badge.textContent = pending;
    badge.hidden = pending === 0;

    if (App.tab === 'overview') view.innerHTML = viewOverview();
    else if (App.tab === 'pricing') view.innerHTML = viewPricing();
    else if (App.tab === 'content') view.innerHTML = viewContent();
    else if (App.tab === 'listing') view.innerHTML = viewListing();
    else if (App.tab === 'orders') view.innerHTML = viewOrders();
    else if (App.tab === 'ledger') view.innerHTML = viewLedger();
    else view.innerHTML = viewOverview();
  }

  /* ───────── 1. 개요 ───────── */
  function viewOverview() {
    var seed = Store.seed;
    var st = Store.stats();
    var stages = seed.stages || [];
    var sum = stages.reduce(function (a, x) { return a + (Number(x.progress) || 0); }, 0);
    var percent = Math.max(0, Math.min(100, Math.round(sum / (stages.length || 1))));
    var cur = stages.filter(function (x) { return x.id === (seed.meta.currentStage || 1); })[0] || stages[0];
    var C = 2 * Math.PI * 52;

    return '' +
    '<section class="card" style="background:linear-gradient(180deg,#fffaf7,#fff);border-color:#f6d8c6">' +
      '<div style="display:flex;gap:14px;align-items:center;justify-content:space-between;flex-wrap:wrap">' +
        '<div>' +
          '<p class="eyebrow" style="margin-bottom:4px">2026-12-05 쿠팡 최저가 기준</p>' +
          '<h2 style="font-size:18px;font-weight:800;letter-spacing:-.02em;margin:0">12월 품목 판정 — A 2 · B 4 · C 1</h2>' +
          '<p style="font-size:12.5px;color:#6b7280;margin-top:5px">마진 = 판매가×0.8634 − 공급가(수수료 11.66% + CS 2%) · 쿠팡 최저가에서 10%가 나오는지로 A/B/C를 가렸습니다. 공급가 상한(10%)과 전일 대비 변동은 매일 07:30 점검이 봅니다.</p>' +
        '</div>' +
        '<a class="btn" href="./dec.html">표 보기 →</a>' +
      '</div>' +
    '</section>' +

    '<section class="card hero">' +
      '<div class="hero-left">' +
        '<div class="ring" role="img" aria-label="전체 진행률 ' + percent + '퍼센트">' +
          '<svg viewBox="0 0 120 120" class="ring-svg" aria-hidden="true">' +
            '<circle class="ring-bg" cx="60" cy="60" r="52"></circle>' +
            '<circle class="ring-fg" cx="60" cy="60" r="52" style="stroke-dasharray:' + C + ';stroke-dashoffset:' + (C * (1 - percent / 100)) + '"></circle>' +
          '</svg>' +
          '<div class="ring-txt"><b>' + percent + '%</b><span>전체 진행률</span></div>' +
        '</div>' +
      '</div>' +
      '<div class="hero-right">' +
        '<p class="eyebrow">' + esc(seed.meta.project) + '</p>' +
        '<h1>지금은 <span class="accent">' + (cur ? cur.id : 1) + '단계</span> — ' + esc(cur ? cur.title : '') + '</h1>' +
        '<p class="lede">' + esc(seed.meta.subtitle || '') + '</p>' +
        '<ul class="stat-row">' +
          '<li><span class="s-label">현재 단계</span><span class="s-value">' + (cur ? cur.id : 1) + ' / ' + stages.length + '</span><span class="s-hint">' + esc(cur ? STAGE_LABEL[cur.status] : '') + '</span></li>' +
          '<li><a href="#" data-goto="pricing"><span class="s-label">판매가 확정</span><span class="s-value">' + st.confirmed + ' / ' + st.total + '</span><span class="s-hint">클릭해 확정하기</span></a></li>' +
          '<li><a href="#" data-goto="content"><span class="s-label">콘텐츠 승인</span><span class="s-value">' + st.approved + ' / ' + st.total + '</span><span class="s-hint">썸네일·상세 시안</span></a></li>' +
          '<li><a href="#" data-goto="listing"><span class="s-label">쿠팡윙 등록</span><span class="s-value">' + st.registered + ' / ' + st.total + '</span><span class="s-hint">체크리스트</span></a></li>' +
          '<li><a href="#" data-goto="orders"><span class="s-label">발주 승인 대기</span><span class="s-value">' + st.pendingOrders + '</span><span class="s-hint">건별 승인</span></a></li>' +
        '</ul>' +
      '</div>' +
    '</section>' +

    /* 파이프라인 */
    '<section class="card">' +
      '<div class="sec-head"><h2>5단계 파이프라인</h2>' +
        '<p class="sec-sub">수급처 → 판매가 확정 → 콘텐츠 → 등록 → 주문·발주 → 배송·후기</p></div>' +
      '<ol class="timeline">' + stages.map(stepHtml).join('') + '</ol>' +
    '</section>' +

    /* 자료 현황 */
    '<section class="card">' +
      '<div class="sec-head"><h2>구글 드라이브 수급처 자료 현황</h2>' +
        '<p class="sec-sub">' + esc(seed.sources.targetsTitle || '') + ' + 기존 자료 ' + (seed.sources.existing || []).length + '건</p></div>' +
      '<div class="src-grid">' + (seed.sources.targets || []).map(srcCard).join('') + '</div>' +
      '<h3 class="sub-h">기존 자료</h3>' +
      '<div class="src-grid">' + (seed.sources.existing || []).map(srcCard).join('') + '</div>' +
    '</section>' +

    /* 승인 큐 */
    '<section class="card">' +
      '<div class="sec-head"><h2>준오님 확인·승인 대기</h2>' +
        '<p class="sec-sub">케이가 임의로 정하지 않고 준오님 결정을 기다리는 항목입니다</p></div>' +
      '<ul class="queue">' + (seed.approvals || []).map(function (a) {
        var pr = a.priority === '높음' ? 'warn' : (a.priority === '낮음' ? '' : 'run');
        return '<li><div class="q-title">' + esc(a.title) + '<span class="chip ' + pr + '">우선순위 ' + esc(a.priority) + '</span></div>' +
          '<div class="q-right"><span class="chip">' + esc(a.status || '대기') + '</span></div>' +
          '<p class="q-detail">' + esc(a.detail) + '</p></li>';
      }).join('') + '</ul>' +
    '</section>' +

    /* 로그 */
    '<section class="card">' +
      '<div class="sec-head"><h2>최근 작업 로그</h2><p class="sec-sub">최신 순</p></div>' +
      '<ul class="logs">' + (seed.logs || []).slice().sort(function (a, b) {
        return String(b.at).localeCompare(String(a.at));
      }).map(function (l) {
        return '<li><time>' + esc(l.at) + '</time><div><div class="log-t">' + esc(l.title) +
          (l.type ? ' <span class="badge ' + esc(l.type) + '">' + esc({ data: '자료', build: '구축', plan: '계획' }[l.type] || l.type) + '</span>' : '') +
          '</div>' + (l.detail ? '<p class="log-d">' + esc(l.detail) + '</p>' : '') + '</div></li>';
      }).join('') + '</ul>' +
    '</section>' +

    '<p class="foot">' + esc(seed.meta.privacyNote || '') +
      '<br>데이터 기준 ' + esc(seed.meta.updatedLabel || '') + ' · 화면 값은 이 브라우저에 저장됩니다.</p>';
  }

  function stepHtml(s) {
    var chip = s.status === 'in_progress' ? 'run' : (s.status === 'done' ? 'done' : '');
    var bar = s.status === 'done' ? 100 : (Number(s.progress) || 0);
    return '<li class="step is-' + esc(s.status) + '">' +
      '<div class="step-num" aria-hidden="true">' + s.id + '</div>' +
      '<div class="step-body">' +
        '<div class="step-top"><span class="step-title">' + esc(s.title) + '</span>' +
          '<span class="chip ' + chip + '">' + esc(STAGE_LABEL[s.status] || s.status) + (s.status === 'in_progress' ? ' · ' + bar + '%' : '') + '</span></div>' +
        '<p class="step-sum">' + esc(s.summary) + '</p>' +
        '<ul class="step-tasks">' + (s.tasks || []).map(function (t) {
          return '<li class="state-' + esc(t.state) + '"><span class="tick" aria-hidden="true">' + (t.state === 'done' ? '✓' : '') + '</span><span>' + esc(t.label) + '</span></li>';
        }).join('') + '</ul>' +
        (bar > 0 ? '<div class="step-bar" aria-hidden="true"><i style="width:' + bar + '%"></i></div>' : '') +
        (s.output ? '<p class="step-out"><b>산출물</b> · ' + esc(s.output) + '</p>' : '') +
      '</div></li>';
  }

  function srcCard(f) {
    var map = { parsed: ['원자료 추출', 'done'], received: ['확보', 'brand'], check: ['확인 필요', 'warn'] };
    var st = map[f.state] || [f.state, ''];
    var icon = { sheet: '📊', pdf: '📄', doc: '📝', folder: '📁' }[f.type] || '📄';
    return '<article class="src">' +
      '<div class="src-top"><span class="src-ico" aria-hidden="true">' + icon + '</span>' +
        '<span class="src-name" title="' + esc(f.name) + '">' + esc(f.name) + '</span></div>' +
      '<div class="src-row"><span class="src-meta">' + esc(f.supplier || '') +
        (f.received && f.received !== '—' ? ' · ' + esc(f.received) : '') + '</span>' +
        '<span class="chip ' + st[1] + '">' + esc(st[0]) + '</span></div>' +
      '<p class="src-state">' + esc(f.analysis || '') + '</p></article>';
  }

  /* ───────── 2. 품목·마진 ───────── */
  function viewPricing() {
    var s = Store.get();
    var cfg = s.config;
    var items = s.items || [];
    var st = Store.stats();

    var cats = {};
    items.forEach(function (i) { if (i.category) cats[i.category] = 1; });
    var catList = Object.keys(cats);
    var list = filteredItems();

    return '' +
    '<section class="card" style="background:#fffaf7;border-color:#f6d8c6;padding:12px 16px">' +
      '<p style="font-size:12.5px;color:#8a3d18;margin:0;line-height:1.6">12월 품목 판정(2026-12-05 쿠팡 최저가 기준 A/B/C)은 <a href="./dec.html" style="color:var(--brand);font-weight:800;text-decoration:underline">12월 등록 품목</a>에 있습니다. 이 탭은 계산기·운영용입니다.</p>' +
    '</section>' +
    '<section class="card">' +
      '<div class="sec-head"><h2>마진 계산기</h2>' +
        '<p class="sec-sub">공급가를 넣으면 그 값이 원가가 되고, 공급가·판매가를 고칠 때마다 마진율·마진액·최소 판매가가 바로 다시 계산됩니다. 입력한 값은 이 브라우저에만 남습니다.</p></div>' +
      '<div class="calc">' +
        '<div class="calc-inputs">' +
          calcField('공급가', 'wholesale', App.calc.wholesale, '원') +
          calcField('택배비', 'ship', App.calc.ship, '원') +
          calcField('쿠팡 수수료', 'feePct', App.calc.feePct, '%') +
          calcField('반품/CS 충당', 'csPct', App.calc.csPct, '%') +
          calcField('판매가', 'price', App.calc.price, '원') +
          calcField('목표 마진율', 'target', App.calc.target, '%') +
        '</div>' +
        '<div class="calc-out" id="calc-out">' + calcOutHtml() + '</div>' +
      '</div>' +
      '<div class="calc-foot">' +
        '<button class="btn ghost sm" data-act="calc-save" type="button">수수료·택배비·CS·목표마진을 기본값으로 저장</button>' +
        '<span class="hint">현재 기본값: 수수료 ' + esc(cfg.feePct) + '% · 택배비 ' + won(cfg.ship) + '원 · CS ' + esc(cfg.csPct) + '% · 최소 마진 ' + esc(cfg.minMarginPct) + '%</span>' +
      '</div>' +
    '</section>' +

    '<section class="card">' +
      '<div class="sec-head"><h2>유망 품목 마진·경쟁력 비교</h2>' +
        '<p class="sec-sub">공급가를 바꾸면 그 값으로 원가가 고정되고, 마진율·마진액·목표 최소 판매가·경쟁력 판정이 즉시 다시 계산됩니다.</p></div>' +
      '<p class="banner">' + (items.length && items.every(function (i) { return i.sample; })
        ? '지금 표시된 품목은 <b>샘플</b>입니다. 1단계 단가표 분석이 끝나면 실제 후보로 바뀝니다.'
        : '판매가 확정 → 콘텐츠 제작 → 쿠팡윙 등록 순서로 진행하세요.') + '</p>' +
      '<div class="toolbar">' +
        '<label class="field grow"><span class="sr">검색</span>' +
          '<input type="search" id="pq" placeholder="품목·카테고리 검색" value="' + esc(App.filter.q) + '" autocomplete="off"></label>' +
        '<label class="field"><span class="sr">카테고리</span><select id="pcat">' +
          '<option value="all">전체 카테고리</option>' +
          catList.map(function (c) { return '<option value="' + esc(c) + '"' + (App.filter.cat === c ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') +
        '</select></label>' +
        '<label class="field"><span class="sr">정렬</span><select id="psort">' +
          [['marginPct-desc', '마진율 높은 순'], ['price-asc', '판매가 낮은 순'], ['name-asc', '품목 이름순']]
            .map(function (o) { return '<option value="' + o[0] + '"' + (App.filter.sort === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') +
        '</select></label>' +
        '<label class="switch"><input type="checkbox" id="ponly"' + (App.filter.confirmedOnly ? ' checked' : '') + '><span>확정만</span></label>' +
      '</div>' +
      '<div class="table-wrap" id="p-table-wrap"' + (list.length ? '' : ' hidden') + '><table class="cand-table"><thead><tr>' +
        '<th scope="col">품목</th><th class="num" scope="col">공급가</th><th class="num" scope="col">배송비</th>' +
        '<th class="num" scope="col">판매가</th><th class="num" scope="col">마진율</th>' +
        '<th class="num" scope="col">공급가 상한(10%)</th><th scope="col">상한 판정</th>' +
        '<th class="num" scope="col">쿠팡 최저가</th><th scope="col">경쟁력</th><th scope="col">판정</th><th scope="col">확정</th>' +
      '</tr></thead><tbody id="p-body">' + pricingRows(list) + '</tbody></table></div>' +
      '<div class="empty" id="p-empty"' + (list.length ? ' hidden' : '') + '><b>조건에 맞는 품목이 없습니다</b>검색어나 필터를 지워 보세요.</div>' +
      '<p class="table-foot" id="p-summary">' + pricingSummary() + '</p>' +
    '</section>';
  }

  function calcField(label, key, value, unit) {
    return '<label class="cf"><span class="cf-label">' + label + '</span>' +
      '<span class="cf-input"><input type="number" min="0" step="' + (unit === '%' ? '0.1' : '100') + '" inputmode="numeric" ' +
        'data-act="calc" data-key="' + key + '" value="' + value + '"><em>' + unit + '</em></span></label>';
  }

  function calcOutHtml() {
    var c = App.calc;
    var fake = { wholesale: c.wholesale, ship: c.ship, feePct: c.feePct, csPct: c.csPct, price: c.price, rivalLow: 0 };
    var b = Calc.breakdown(fake, { feePct: c.feePct, csPct: c.csPct });
    var min = Calc.minPriceFor(fake, { feePct: c.feePct, csPct: c.csPct, targetMarginPct: c.target });
    var minMarginPct = Store.cfg().minMarginPct || 12;
    var needCost = !Calc.costSource(fake);
    var needPrice = !(Number(c.price) > 0);
    var ok = b.costKnown && b.marginPct >= minMarginPct;
    var head = !b.costKnown
      ? '<div class="co-main bad"><span class="co-label">마진율</span><b>—</b><span class="co-pct">' +
          (needCost ? '공급가를 넣으면 바로 계산됩니다' : '판매가를 넣으면 바로 계산됩니다') + '</span></div>'
      : '<div class="co-main ' + (ok ? 'ok' : 'bad') + '">' +
          '<span class="co-label">마진율</span>' +
          '<b>' + pct(b.marginPct) + '</b>' +
          '<span class="co-pct">' + (ok ? '기준 ' + minMarginPct + '% 이상' : '기준 ' + minMarginPct + '% 미달') + ' · 마진 ' + won(b.margin) + '원' +
            (b.source === 'rate' ? ' · 역산 원가' : '') + '</span>' +
        '</div>';
    return head +
      '<dl class="co-list">' +
        '<div><dt>판매가</dt><dd>' + won(b.price) + '원</dd></div>' +
        (Calc.hasWholesale(fake)
          ? '<div><dt>· 공급가</dt><dd>' + won(b.wholesale) + '원</dd></div>'
          : '<div><dt>· 공급가</dt><dd>—</dd></div>') +
        '<div><dt>· 수수료 ' + b.feePct + '%</dt><dd>' + won(b.fee) + '원</dd></div>' +
        '<div><dt>· 반품/CS ' + b.csPct + '%</dt><dd>' + won(b.cs) + '원</dd></div>' +
        '<div' + (b.costKnown ? '' : ' class="co-target"') + '><dt>마진액</dt><dd>' + (b.costKnown ? won(b.margin) + '원' : '—') + '</dd></div>' +
        '<div class="co-target"><dt>목표 ' + c.target + '% 최소 판매가</dt><dd>' + (min ? won(min) + '원' : '계산 불가') + '</dd></div>' +
      '</dl>';
  }

  function filteredItems() {
    var items = (Store.get().items || []).slice();
    var f = App.filter;
    var cats = {};
    items.forEach(function (i) { if (i.category) cats[i.category] = 1; });
    if (f.cat !== 'all' && !cats[f.cat]) f.cat = 'all';
    if (f.confirmedOnly) items = items.filter(function (i) { return i.priceStatus === 'confirmed'; });
    if (f.cat !== 'all') items = items.filter(function (i) { return i.category === f.cat; });
    if (f.q) {
      var q = f.q.toLowerCase();
      items = items.filter(function (i) {
        return (i.name + ' ' + i.category + ' ' + Store.supplierName(i.supplierId)).toLowerCase().indexOf(q) !== -1;
      });
    }
    var key = f.sort.split('-')[0], dir = f.sort.split('-')[1] === 'desc' ? -1 : 1;
    items.sort(function (a, b) {
      var x, y;
      if (key === 'name') { return String(a.name).localeCompare(String(b.name), 'ko') * dir; }
      if (key === 'marginPct' || key === 'margin') {
        x = Calc.breakdown(a, Store.cfg())[key === 'margin' ? 'margin' : 'marginPct'];
        y = Calc.breakdown(b, Store.cfg())[key === 'margin' ? 'margin' : 'marginPct'];
        return (x - y) * dir;
      }
      x = Number(a[key]) || 0; y = Number(b[key]) || 0;
      return (x - y) * dir;
    });
    return items;
  }

  function pricingRows(list) {
    if (!list || !list.length) return '';
    return list.map(function (it) {
      var mv = Calc.marketVerdict(it);
      return '<tr data-row="' + esc(it.id) + '"' + (mv === 'C' ? ' class="row-off"' : '') + '>' + rowCells(it) + '</tr>';
    }).join('');
  }

  /** 마진율 칸에 딸리는 보조줭: 마진액·목표 최소 판매가 */
  function marginSubHtml(it, b) {
    if (!b.costKnown) return '공급가 미확인';
    var min = Calc.minPriceFor(it, Store.cfg());
    var parts = ['마진 ' + won(b.margin) + '원'];
    if (b.source === 'rate') parts.push('역산 원가');
    if (min) parts.push('목표 최소 ' + won(min) + '원');
    return parts.join(' · ');
  }

  /** 공급가 칸 — 공급가를 직접 고칠 수 있고, 고치면 그 행의 마진이 바로 다시 계산됩니다. */
  function wholesaleCell(it) {
    var has = Calc.hasWholesale(it);
    return '<input class="cell-input" type="number" min="0" step="100" inputmode="numeric" ' +
        'data-act="wholesale" data-id="' + esc(it.id) + '" value="' + (has ? Number(it.wholesale) : '') + '" ' +
        'placeholder="미확인" aria-label="' + esc(it.name) + ' 공급가">';
  }

  /** 공급가 상한 칸 — 마진 10%를 지키는 최대 공급가와 초과액 */
  function capCellHtml(it, cs) {
    var gap = (cs.gap != null && cs.gap > 0)
      ? '<span class="row-sub">상한 초과 +' + won(Math.round(cs.gap)) + '원</span>' : '';
    return '<span id="m-' + esc(it.id) + '-capwrap">' +
      '<span id="m-' + esc(it.id) + '-cap">' + (cs.cap10 != null ? won(cs.cap10) + '원' : '—') + '</span>' + gap + '</span>';
  }

  function capTagHtml(it, cs) {
    var title = cs.status === 'unknown'
      ? '공급가를 넣으면 상한 판정이 됩니다'
      : '공급가 ' + won(cs.wholesale) + '원 / 상한 ' + won(cs.cap10) + '원 · 마진 ' + pct(cs.marginPct);
    return '<span class="tag ' + Calc.capCls(cs.status) + '" id="m-' + esc(it.id) + '-capst" title="' + esc(title) + '">' +
      esc(Calc.capLabel(cs.status)) + '</span>';
  }

  /** 쿠팡 실측 최저가 — coupangLow(2026-12-05 조사)가 있으면 그 값, 없으면 경쟁 최저가 */
  function marketLow(it) {
    return Number(it.coupangLow) > 0 ? Number(it.coupangLow) : Number(it.rivalLow) || 0;
  }

  function lowCellHtml(it) {
    var mv = Calc.marketVerdict(it);
    var m = Calc.marginAt(it, marketLow(it), Store.cfg());
    var sub = (it.coupangLow && m.rate != null)
      ? '<span class="row-sub">최저가 마진 ' + m.rate.toFixed(1) + '%</span>' : '';
    return won(marketLow(it)) +
      (mv ? ' <span class="tag ' + Calc.marketVerdictCls(mv) + '" title="' + esc(Calc.marketVerdictLabel(mv)) + '">' + esc(mv) + '</span>' : '') + sub;
  }

  function rowCells(it) {
    var b = Calc.breakdown(it, Store.cfg());
    var comp = Calc.competitiveness(it);
    var v = Calc.verdict(it, Store.cfg());
    var cs = Calc.capStatus(it, Store.cfg());
    var isC = it.priceStatus === 'confirmed';
    var has = Calc.hasWholesale(it);
    var minMarginPct = Store.cfg().minMarginPct || 12;
    var pctCls = b.costKnown ? (b.marginPct >= minMarginPct ? 'pct hi' : 'pct lo') : 'pct';
    return '<td class="name" data-label="품목"><button class="link" data-act="open-item" data-id="' + esc(it.id) + '">' + esc(it.name) + '</button>' +
        ' <span class="tag sample">' + (it.sample ? '샘플' : '분석') + '</span>' +
        '<span class="row-sub">' + esc(Store.supplierName(it.supplierId)) + '</span></td>' +
      '<td class="num" data-label="공급가">' + wholesaleCell(it) + '</td>' +
      '<td class="num" data-label="배송비">' + (Number(it.ship) ? won(it.ship) : '무료') + '</td>' +
      '<td class="num" data-label="판매가">' +
        (isC
          ? '<span class="locked">' + won(it.price) + '</span> <span class="tag up">확정</span>'
          : '<input class="cell-input" type="number" min="0" step="100" inputmode="numeric" data-act="price" data-id="' + esc(it.id) + '" value="' + it.price + '" aria-label="' + esc(it.name) + ' 판매가">') +
      '</td>' +
      '<td class="num mcell" data-label="마진율"><span class="' + pctCls + '" id="m-' + esc(it.id) + '-pct">' + pct(b.marginPct) + '</span>' +
        '<span class="row-sub" id="m-' + esc(it.id) + '-sub">' + marginSubHtml(it, b) + '</span>' +
        (!has ? '<span class="tag sample">공급가 미확인</span>' : '') + '</td>' +
      '<td class="num" data-label="공급가 상한(10%)">' + capCellHtml(it, cs) + '</td>' +
      '<td data-label="상한 판정">' + capTagHtml(it, cs) + '</td>' +
      '<td class="num" data-label="쿠팡 최저가">' + lowCellHtml(it) + '</td>' +
      '<td data-label="경쟁력"><span class="tag ' + comp.cls + '" id="m-' + esc(it.id) + '-comp">' + esc(comp.label) + '</span></td>' +
      '<td data-label="판정"><span class="tag ' + v.cls + '" id="m-' + esc(it.id) + '-verdict" title="' + esc(v.reason || '') + '">' + esc(v.label) + '</span></td>' +
      '<td data-label="확정">' +
        '<label class="tickbox"><input type="checkbox" data-act="confirm-price" data-id="' + esc(it.id) + '"' + (isC ? ' checked' : '') + '>' +
        '<span class="sr">판매가 확정</span></label></td>';
  }

  function pricingSummary() {
    var items = Store.get().items || [];
    var st = Store.stats();
    var cfg = Store.cfg();
    var below = 0, unknown = 0, overCap = 0, stop = 0;
    items.forEach(function (i) {
      var b = Calc.breakdown(i, cfg);
      var cs = Calc.capStatus(i, cfg);
      if (!b.costKnown) unknown++;
      else if (b.marginPct < (cfg.minMarginPct || 12)) below++;
      if (cs.status === 'warn') overCap++;
      if (cs.status === 'stop') stop++;
    });
    return '총 ' + items.length + '품목 · 확정 ' + st.confirmed + '건 · 평균 마진율 ' + pct(st.avgMarginPct) +
      ' · 마진 기준 미달 ' + below + '건' + (unknown ? ' · 공급가 미확인 ' + unknown + '건' : '') +
      ' · ' + (cfg.capMarginPct || 10) + '% 상한 초과 ' + (overCap + stop) + '건' +
      (stop ? ' (판매 중단 ' + stop + '건)' : '');
  }

  /* ───────── 3. 콘텐츠 ───────── */
  function viewContent() {
    var items = Store.get().items || [];
    var approved = items.filter(function (i) { return i.content && i.content.status === 'approved'; }).length;
    return '<section class="card">' +
      '<div class="sec-head"><h2>썸네일·상세페이지 시안</h2>' +
        '<p class="sec-sub">기존 엄지푸드 상세페이지 톤을 기준으로 만들 시안입니다. 카드를 누르면 미리보기와 수정 요청 메모를 남길 수 있습니다.</p></div>' +
      '<p class="banner">시안 미리보기는 <b>레이아웃 확인용 자동 생성 화면</b>입니다. 실제 이미지 파일은 제작 단계에서 이 자리에 들어갑니다.</p>' +
      '<div class="content-grid">' + items.map(contentCard).join('') + '</div>' +
      '<p class="table-foot">승인 ' + approved + ' / ' + items.length + ' 품목</p>' +
    '</section>';
  }

  function contentCard(it) {
    var cs = (it.content && it.content.status) || 'todo';
    var meta = CONTENT_STATUS[cs] || { label: cs, cls: '' };
    return '<article class="cc">' +
      '<button class="cc-thumb" data-act="open-content" data-id="' + esc(it.id) + '" aria-label="' + esc(it.name) + ' 시안 보기">' +
        thumbMock(it) +
      '</button>' +
      '<div class="cc-body">' +
        '<div class="cc-top"><span class="cc-name">' + esc(it.name) + '</span>' +
          '<span class="chip ' + meta.cls + '">' + esc(meta.label) + '</span></div>' +
        '<p class="cc-note">' + (it.content && it.content.note ? esc(it.content.note) : '메모 없음') + '</p>' +
        '<div class="cc-actions">' +
          '<button class="btn sm ghost" data-act="open-content" data-id="' + esc(it.id) + '" type="button">시안 보기·메모</button>' +
          (cs === 'approved'
            ? '<button class="btn sm ghost" data-act="unapprove-content" data-id="' + esc(it.id) + '" type="button">승인 취소</button>'
            : '<button class="btn sm" data-act="approve-content" data-id="' + esc(it.id) + '" type="button">승인</button>') +
        '</div>' +
      '</div></article>';
  }

  function thumbMock(it) {
    if (it.content && it.content.thumbUrl) {
      return '<img class="mt-img-real" src="' + esc(it.content.thumbUrl) + '" alt="">';
    }
    return '<div class="mock-thumb">' +
      '<span class="mt-badge">산지직송</span>' +
      '<span class="mt-emoji" aria-hidden="true">' + catEmoji(it.category) + '</span>' +
      '<span class="mt-title">' + esc(String(it.name).replace(/^\[샘플\]\s*/, '')) + '</span>' +
      '<span class="mt-price"><b>' + won(it.price) + '원</b></span>' +
      '<span class="mt-ship">오늘출발 · 무료배송</span>' +
    '</div>';
  }

  function detailMock(it) {
    var b = Calc.breakdown(it, Store.cfg());
    var name = String(it.name).replace(/^\[샘플\]\s*/, '');
    return '<div class="mock-detail">' +
      '<div class="md-hero">' +
        '<span class="md-badge">' + esc(it.category || '신선식품') + '</span>' +
        '<span class="md-emoji" aria-hidden="true">' + catEmoji(it.category) + '</span>' +
        '<h4>' + esc(name) + '</h4>' +
        '<p class="md-price"><s>' + won(Math.round(Number(it.price) * 1.2 / 100) * 100) + '원</s> <b>' + won(it.price) + '원</b></p>' +
        '<p class="md-ship">' + esc(it.listing && it.listing.shipping || '무료배송') + ' · 산지직송</p>' +
      '</div>' +
      '<div class="md-sec">' +
        '<h5>이 상품의 포인트</h5>' +
        '<ul class="md-points">' +
          '<li><b>산지에서 바로</b> 중간 유통 없이 수급처에서 출고</li>' +
          '<li><b>신선 포장</b> 아이스팩·완충재 포장으로 파손 최소화</li>' +
          '<li><b>오늘 주문</b> 오전 마감 전 주문 시 당일 출고</li>' +
        '</ul>' +
      '</div>' +
      '<div class="md-sec">' +
        '<h5>상품 정보</h5>' +
        '<table class="md-table"><tbody>' +
          '<tr><th>원산지</th><td>국내산</td></tr>' +
          '<tr><th>중량</th><td>' + esc(name.replace(/^.*?(\d+(\.\d+)?\s*(kg|g|과|미|마리|팩))/, '$1') || '상품명 참조') + '</td></tr>' +
          '<tr><th>보관</th><td>수령 후 냉장 보관</td></tr>' +
          '<tr><th>배송</th><td>' + esc(it.listing && it.listing.shipping || '무료배송') + '</td></tr>' +
        '</tbody></table>' +
      '</div>' +
      '<div class="md-sec">' +
        '<h5>교환·반품 안내</h5>' +
        '<p class="md-p">신선식품 특성상 수령 후 단순 변심 반품은 어렵습니다. 상품 이상 시 수령 후 24시간 내 사진과 함께 문의해 주세요. 확인 후 교환 또는 환불 처리합니다.</p>' +
      '</div>' +
      '<div class="md-foot">마진율 ' + pct(b.marginPct) + ' · 금액은 공개하지 않습니다.</div>' +
    '</div>';
  }

  /* ───────── 4. 쿠팡윙 등록 ───────── */
  var CHECKS = [
    { key: 'category', label: '카테고리·노출 위치 확인' },
    { key: 'price', label: '판매가 확정본과 일치' },
    { key: 'shipping', label: '배송조건·출고 마감 확인' },
    { key: 'thumb', label: '썸네일 규격·문구 확인' },
    { key: 'detail', label: '상세페이지 이미지 반영' }
  ];

  function viewListing() {
    var items = Store.get().items || [];
    return '<section class="card">' +
      '<div class="sec-head"><h2>쿠팡윙 등록 체크리스트</h2>' +
        '<p class="sec-sub">쿠팡윙 계정을 연동하기 전에는 이 화면이 등록 준비 상태를 기록합니다. 실제 등록은 준오님 승인 후 실행합니다.</p></div>' +
      '<p class="banner">판매가가 <b>확정</b>되고 콘텐츠가 <b>승인</b>되어야 등록 완료 처리가 열립니다.</p>' +
      '<div class="list-grid">' + items.map(listingCard).join('') + '</div>' +
    '</section>';
  }

  function listingCard(it) {
    var L = it.listing || { checks: {} };
    var checks = L.checks || {};
    var done = CHECKS.filter(function (c) { return checks[c.key]; }).length;
    var ready = done === CHECKS.length;
    var priceOk = it.priceStatus === 'confirmed';
    var contentOk = it.content && it.content.status === 'approved';
    var canRegister = ready && priceOk && contentOk;
    var st = LISTING_STATUS[L.status || 'todo'];

    return '<article class="lc">' +
      '<div class="lc-head"><span class="lc-name">' + esc(it.name) + '</span>' +
        '<span class="chip ' + st.cls + '">' + esc(st.label) + '</span></div>' +
      '<div class="lc-meta">' +
        '<span class="' + (priceOk ? 'ok-t' : 'warn-t') + '">판매가 ' + won(it.price) + '원 · ' + (priceOk ? '확정' : '미확정') + '</span>' +
        '<span class="' + (contentOk ? 'ok-t' : 'warn-t') + '">콘텐츠 ' + (contentOk ? '승인' : '미승인') + '</span>' +
      '</div>' +
      '<div class="lc-fields">' +
        '<label class="field"><span class="cf-label">카테고리</span>' +
          '<input type="text" data-act="listing-field" data-id="' + esc(it.id) + '" data-field="category" value="' + esc(L.category || '') + '" placeholder="예: 과일 > 제철과일"></label>' +
        '<label class="field"><span class="cf-label">배송조건</span>' +
          '<select data-act="listing-field" data-id="' + esc(it.id) + '" data-field="shipping">' +
            ['무료배송', '유료 2,500원', '유료 3,000원', '수급처 무료배송', '조건부 무료']
              .map(function (o) { return '<option' + ((L.shipping || '무료배송') === o ? ' selected' : '') + '>' + o + '</option>'; }).join('') +
          '</select></label>' +
      '</div>' +
      '<ul class="checklist">' + CHECKS.map(function (c) {
        return '<li><label class="tickline"><input type="checkbox" data-act="listing-check" data-id="' + esc(it.id) + '" data-key="' + c.key + '"' +
          (checks[c.key] ? ' checked' : '') + (L.status === 'registered' ? ' disabled' : '') + '><span>' + c.label + '</span></label></li>';
      }).join('') + '</ul>' +
      '<div class="readiness"><div class="bar"><i style="width:' + Math.round(done / CHECKS.length * 100) + '%"></i></div>' +
        '<span>' + done + ' / ' + CHECKS.length + '</span></div>' +
      '<div class="lc-actions">' +
        (L.status === 'registered'
          ? '<span class="tag up">등록 완료 ' + esc((L.registeredAt || '').slice(0, 16)) + '</span>' +
            '<button class="btn sm ghost" data-act="unregister" data-id="' + esc(it.id) + '" type="button">등록 취소</button>'
          : '<button class="btn sm" data-act="register" data-id="' + esc(it.id) + '" type="button"' + (canRegister ? '' : ' disabled') + '>등록 완료 처리</button>') +
      '</div>' +
    '</article>';
  }

  /* ───────── 5. 발주·결제 ───────── */
  var PAY_METHODS = ['계좌이체', '선충전', '카드', '현금', '외상(월결제)'];

  function viewOrders() {
    var s = Store.get();
    var orders = s.orders || [];
    var pending = orders.filter(function (o) { return o.status === 'pending'; });
    var totalPending = pending.reduce(function (a, o) { return a + (Number(o.total) || 0); }, 0);

    return '' +
    '<section class="card">' +
      '<div class="sec-head"><h2>발주·결제 승인 대기 큐</h2>' +
        '<p class="sec-sub">돈이 나가는 단계입니다. 승인 버튼은 <b>승인 상태만 기록</b>하고 실제 이체·결제는 일어나지 않습니다.</p></div>' +
      '<div class="alert">' +
        '<b>승인 대기 ' + pending.length + '건 · 합계 ' + won(totalPending) + '원</b>' +
        '<span>승인 후 케이가 수급처 발주서를 만들고, 준오님이 실제 결제를 확인하는 순서입니다.</span>' +
      '</div>' +
      '<ul class="orders">' + (orders.length ? orders.map(orderCard).join('') : '<li class="empty"><b>주문이 없습니다</b>쿠팡윙 주문 수집이 연결되면 여기에 쌓입니다.</li>') + '</ul>' +
    '</section>' +

    '<section class="card">' +
      '<div class="sec-head"><h2>수급처 결제 정보</h2>' +
        '<p class="sec-sub">결제 방식과 정산 계좌를 적어 두는 자리입니다. 입력값은 이 브라우저에만 저장되고 서버로 보내지 않습니다.</p></div>' +
      '<div class="sup-grid">' + (s.suppliers || []).map(supplierCard).join('') + '</div>' +
      '<p class="table-foot">계좌번호는 화면에서 가려 두었습니다. <b>내보내기 JSON에는 그대로 담기므로</b> 공개된 곳에 올리지 마세요.</p>' +
    '</section>';
  }

  /* ───────── 6. 발주·마진 기록 ───────── */
  function viewLedger() {
    var s = Store.get();
    var lg = s.ledger || { rows: [] };
    var rows = (lg.rows || []).filter(function (r) { return r && !/^L-TEST/i.test(String(r.id || '')); }).sort(function (a, b) { return String(b.date || '').localeCompare(String(a.date || '')); });
    var live = rows.filter(function (r) { return !r.cancelled; });
    var cancelled = rows.length - live.length;
    var cancelRate = rows.length ? (cancelled / rows.length * 100) : 0;
    var avgMargin = live.length ? live.reduce(function (a, r) { return a + (Number(r.marginPct) || 0); }, 0) / live.length : 0;
    var qty = live.reduce(function (a, r) { return a + (Number(r.qty) || 0); }, 0);
    var gmv = live.reduce(function (a, r) { return a + (Number(r.price) || 0) * (Number(r.qty) || 0); }, 0);

    var by = {};
    rows.forEach(function (r) {
      var k = r.itemName || r.itemId || '(품목 없음)';
      if (!by[k]) by[k] = { name: k, n: 0, qty: 0, mSum: 0, mN: 0, cancel: 0 };
      by[k].n += 1;
      if (r.cancelled) by[k].cancel += 1;
      else {
        by[k].qty += Number(r.qty) || 0;
        if (r.marginPct != null && r.marginPct !== '') { by[k].mSum += Number(r.marginPct) || 0; by[k].mN += 1; }
      }
    });
    var itemRows = Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return b.n - a.n; });

    var sample = JSON.stringify({
      id: 'L-20261202-01', date: '2026-12-02', itemId: 'P1', itemName: '서귀포 타이벡감귤 5kg 로얄과',
      supplier: '팡이유통', channel: '쿠팡', qty: 20, price: 13900, marginPct: 29.5,
      cancelled: false, cancelNote: '', ship: '무료', note: '오전 10시 마감 전 발주'
    }, null, 2);

    return '' +
    '<section class="card">' +
      '<div class="sec-head"><h2>발주·마진 기록</h2>' +
        '<p class="sec-sub">발주 1건 = 1행. 이 기록이 쌓일수록 “어떤 품목을 언제 얼마에 발주하면 남는지”가 남습니다 — 쉽게 따라올 수 없는 부분입니다.</p></div>' +
      '<div class="alert"><b>누적 ' + rows.length + '건 · 취소 ' + cancelled + '건(취소율 ' + pct(cancelRate) + ') · 평균 마진율 ' + pct(avgMargin) + '</b>' +
        '<span>정상 발주 ' + live.length + '건 · 수량 ' + won(qty) + '개 · 판매가 기준 금액 ' + won(gmv) + '원</span></div>' +
      '<p class="banner">공급가와 마진액은 <b>공개 페이지에 표시하지 않습니다</b>(마진율·판매가만). 공급가는 로컬 비공개 파일 <code>work/umjifood/발주기록_비공개.json</code>에 같은 <code>id</code>로 보관합니다.</p>' +
      '<div class="scroll"><table class="cand-table">' +
        '<thead><tr><th>발주일</th><th>품목</th><th>채널</th><th>수량</th><th>판매가</th><th>마진율</th><th>배송비</th><th>취소</th><th>메모</th></tr></thead><tbody>' +
        (rows.length ? rows.map(function (r) {
          return '<tr>' +
            '<td>' + esc(r.date || '—') + '</td>' +
            '<td><b>' + esc(r.itemName || r.itemId || '—') + '</b></td>' +
            '<td>' + esc(r.channel || '—') + '</td>' +
            '<td>' + won(r.qty) + '</td>' +
            '<td>' + (Number(r.price) ? won(r.price) + '원' : '—') + '</td>' +
            '<td>' + pct(r.marginPct) + '</td>' +
            '<td>' + esc(r.ship || '—') + '</td>' +
            '<td>' + (r.cancelled ? '<span class="chip warn">취소</span>' : '<span class="chip done">정상</span>') + '</td>' +
            '<td>' + esc(r.cancelNote || r.note || '') + '</td>' +
          '</tr>';
        }).join('') : '<tr><td colspan="9"><div class="empty"><b>기록이 없습니다</b>첫 발주가 나가면 아래 형식으로 한 줄 추가하면 바로 이 표에 쌓입니다.</div></td></tr>') +
        '</tbody></table></div>' +
    '</section>' +

    '<section class="card">' +
      '<div class="sec-head"><h2>품목별 누적</h2>' +
        '<p class="sec-sub">어느 품목이 실제로 남았는지 — 다음 달 발주량을 정하는 근거</p></div>' +
      '<div class="scroll"><table class="cand-table">' +
        '<thead><tr><th>품목</th><th>발주 건수</th><th>정상 수량</th><th>평균 마진율</th><th>취소</th></tr></thead><tbody>' +
        (itemRows.length ? itemRows.map(function (r) {
          return '<tr><td><b>' + esc(r.name) + '</b></td><td>' + r.n + '</td><td>' + won(r.qty) + '</td><td>' +
            (r.mN ? pct(r.mSum / r.mN) : '—') + '</td><td>' + (r.cancel ? r.cancel + '건' : '—') + '</td></tr>';
        }).join('') : '<tr><td colspan="5"><div class="empty"><b>집계할 기록이 없습니다</b>발주 기록이 1건 이상 쌓이면 품목별로 자동 집계됩니다.</div></td></tr>') +
        '</tbody></table></div>' +
    '</section>' +

    '<section class="card">' +
      '<div class="sec-head"><h2>기록 추가 형식</h2>' +
        '<p class="sec-sub"><code>data/dashboard.json</code>의 <code>ledger.rows</code> 배열에 아래 형식으로 한 줄 추가 → 배포 후 자동 반영</p></div>' +
      '<pre class="lg-fmt">' + esc(sample) + '</pre>' +
      '<p class="table-foot">공급가를 남겨야 하면 같은 <code>id</code>로 로컬 비공개 파일에 <code>supplyCost</code>·<code>marginAmount</code>를 적습니다. 화면의 값은 브라우저 저장값(localStorage)이 있으면 그 값이 우선합니다.</p>' +
    '</section>';
  }

  function orderCard(o) {
    var it = Store.item(o.itemId);
    var sup = Store.supplier(o.supplierId);
    var st = ORDER_STATUS[o.status] || { label: o.status, cls: '' };
    return '<li class="oc">' +
      '<div class="oc-main">' +
        '<div class="oc-top"><span class="oc-id">' + esc(o.id) + '</span>' +
          '<span class="chip ' + st.cls + '">' + esc(st.label) + '</span>' +
          (o.sample ? '<span class="tag sample">샘플</span>' : '') + '</div>' +
        '<p class="oc-item">' + esc(it ? it.name : '(품목 삭제됨)') + ' × ' + esc(o.qty) + '</p>' +
        '<p class="oc-sub">' + esc(sup ? sup.name : '수급처 미지정') + ' · ' + esc(sup ? sup.payMethod : '-') +
          ' · ' + esc(o.orderedAt || '') + '</p>' +
      '</div>' +
      '<div class="oc-money"><b>' + won(o.total) + '원</b>' +
        '<span>단가 ' + won(o.unitPrice) + (Number(o.shipCost) ? ' + 배송 ' + won(o.shipCost) : '') + '</span></div>' +
      '<div class="oc-actions">' +
        (o.status === 'pending'
          ? '<button class="btn sm" data-act="approve-order" data-id="' + esc(o.id) + '" type="button">발주 승인</button>' +
            '<button class="btn sm ghost" data-act="hold-order" data-id="' + esc(o.id) + '" type="button">보류</button>'
          : o.status === 'approved'
            ? '<button class="btn sm" data-act="complete-order" data-id="' + esc(o.id) + '" type="button">발주 완료</button>' +
              '<button class="btn sm ghost" data-act="hold-order" data-id="' + esc(o.id) + '" type="button">보류</button>'
            : o.status === 'hold'
              ? '<button class="btn sm ghost" data-act="approve-order" data-id="' + esc(o.id) + '" type="button">다시 승인</button>'
              : '<span class="tag up">처리 완료</span>') +
      '</div>' +
    '</li>';
  }

  function supplierCard(sup) {
    var acct = sup.accountNo || '';
    var masked = acct ? acct.replace(/\d(?=\d{3})/g, '•') : '';
    return '<article class="sc">' +
      '<div class="sc-head"><span class="sc-name">' + esc(sup.name) + '</span>' +
        (sup.sample ? '<span class="tag sample">샘플</span>' : '') + '</div>' +
      '<label class="field"><span class="cf-label">결제 방식</span>' +
        '<select data-act="sup-field" data-id="' + esc(sup.id) + '" data-field="payMethod">' +
          PAY_METHODS.map(function (m) { return '<option' + (sup.payMethod === m ? ' selected' : '') + '>' + m + '</option>'; }).join('') +
        '</select></label>' +
      '<div class="sc-row">' +
        '<label class="field"><span class="cf-label">은행</span>' +
          '<input type="text" data-act="sup-field" data-id="' + esc(sup.id) + '" data-field="bank" value="' + esc(sup.bank || '') + '" placeholder="예: 국민"></label>' +
        '<label class="field"><span class="cf-label">예금주</span>' +
          '<input type="text" data-act="sup-field" data-id="' + esc(sup.id) + '" data-field="holder" value="' + esc(sup.holder || '') + '" placeholder="예금주"></label>' +
      '</div>' +
      '<label class="field"><span class="cf-label">계좌번호 <em class="mini">' + (masked ? '저장됨' : '미입력') + '</em></span>' +
        '<span class="acct"><input type="password" data-act="sup-field" data-id="' + esc(sup.id) + '" data-field="accountNo" value="' + esc(acct) + '" placeholder="계좌번호" autocomplete="off">' +
        '<button type="button" class="mini-btn" data-act="toggle-acct" aria-label="계좌번호 보기">보기</button></span></label>' +
      (sup.payMethod === '선충전'
        ? '<label class="field"><span class="cf-label">충전 잔액</span>' +
          '<span class="cf-input"><input type="number" min="0" step="10000" data-act="sup-field" data-id="' + esc(sup.id) + '" data-field="prepaid" value="' + (sup.prepaid || 0) + '"><em>원</em></span></label>'
        : '') +
      '<p class="sc-memo">' + esc(sup.settleMemo || '') + '</p>' +
    '</article>';
  }

  /* ───────── 이벤트 ───────── */
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-act],[data-goto],[data-close]');
    if (!t) return;

    if (t.hasAttribute('data-close')) { closeModal(); return; }

    var goto = t.getAttribute('data-goto');
    if (goto) {
      e.preventDefault();
      switchTab(goto);
      return;
    }

    var act = t.getAttribute('data-act');
    var id = t.getAttribute('data-id');

    switch (act) {
      case 'calc-save': saveCalcDefaults(); break;
      case 'open-item': openItemModal(id); break;
      case 'open-content': openContentModal(id); break;
      case 'approve-content': setContentStatus(id, 'approved'); break;
      case 'unapprove-content': setContentStatus(id, 'review'); break;
      case 'register': registerItem(id); break;
      case 'unregister': unregisterItem(id); break;
      case 'approve-order': setOrderStatus(id, 'approved'); break;
      case 'hold-order': setOrderStatus(id, 'hold'); break;
      case 'complete-order': setOrderStatus(id, 'ordered'); break;
      case 'toggle-acct': {
        var inp = t.parentNode.querySelector('input');
        var show = inp.type === 'password';
        inp.type = show ? 'text' : 'password';
        t.textContent = show ? '가리기' : '보기';
        break;
      }
      case 'item-modal-save': closeModal(); break;
    }
  });

  document.addEventListener('input', function (e) {
    var t = e.target;
    var act = t.getAttribute && t.getAttribute('data-act');
    if (!act) return;

    if (t.id === 'pq') {
      App.filter.q = t.value.trim();
      rerenderPricing();
      return;
    }

    if (act === 'calc') {
      var key = t.getAttribute('data-key');
      App.calc[key] = Number(t.value) || 0;
      $('#calc-out').innerHTML = calcOutHtml();
      return;
    }

    if (act === 'price') {
      var id = t.getAttribute('data-id');
      var v = Math.max(0, Number(t.value) || 0);
      Store.item(id).price = v;
      refreshRow(id);
      Store.scheduleSave();
      return;
    }

    if (act === 'wholesale') {
      var wid = t.getAttribute('data-id');
      var wit = Store.item(wid);
      var raw = String(t.value == null ? '' : t.value).replace(/[^0-9.]/g, '');
      var wv = raw === '' ? 0 : Number(raw);
      /* 공급가를 비우면(또는 0) '미확인'으로 두고, 그때만 예전 마진율 역산으로 돌아갑니다. */
      wit.wholesale = (isFinite(wv) && wv > 0) ? wv : null;
      refreshRow(wid);
      Store.scheduleSave();
      return;
    }

    if (act === 'item-field') {
      var iid = t.getAttribute('data-id');
      var f = t.getAttribute('data-field');
      var it = Store.item(iid);
      var val = t.type === 'number' ? (Number(t.value) || 0) : t.value;
      if (f.indexOf('.') !== -1) {
        var parts = f.split('.');
        it[parts[0]] = it[parts[0]] || {};
        it[parts[0]][parts[1]] = val;
      } else it[f] = val;
      if (f === 'price' && it.priceStatus === 'confirmed') {
        it.priceStatus = 'draft';
        it.priceConfirmedAt = null;
        toast('판매가를 바꿔 확정이 해제됐습니다. 다시 확정해 주세요.');
      }
      if (f === 'price' || f === 'wholesale' || f === 'ship' || f === 'feePct' || f === 'csPct') {
        var out = $('#im-out');
        if (out) out.innerHTML = itemMarginHtml(it);
      }
      Store.scheduleSave();
      return;
    }

    if (act === 'sup-field') {
      var sid = t.getAttribute('data-id');
      var sf = t.getAttribute('data-field');
      var sup = Store.supplier(sid);
      sup[sf] = t.type === 'number' ? (Number(t.value) || 0) : t.value;
      Store.scheduleSave();
      return;
    }

    if (act === 'listing-field') {
      var iid2 = t.getAttribute('data-id');
      var lf = t.getAttribute('data-field');
      var item = Store.item(iid2);
      item.listing = item.listing || {};
      item.listing[lf] = t.value;
      Store.scheduleSave();
      return;
    }

    if (act === 'content-note') {
      var cid = t.getAttribute('data-id');
      var ci = Store.item(cid);
      ci.content = ci.content || {};
      ci.content.note = t.value;
      ci.content.updatedAt = nowLabel();
      Store.scheduleSave();
      return;
    }
  });

  document.addEventListener('change', function (e) {
    var t = e.target;
    var act = t.getAttribute && t.getAttribute('data-act');

    if (t.id === 'pq') { App.filter.q = t.value.trim(); rerenderPricing(); return; }
    if (t.id === 'pcat') { App.filter.cat = t.value; rerenderPricing(); return; }
    if (t.id === 'psort') { App.filter.sort = t.value; rerenderPricing(); return; }
    if (t.id === 'ponly') { App.filter.confirmedOnly = t.checked; rerenderPricing(); return; }
    if (t.id === 'content-status') { setContentStatus(t.getAttribute('data-id'), t.value, true); return; }

    if (act === 'confirm-price') {
      var it = Store.item(t.getAttribute('data-id'));
      it.priceStatus = t.checked ? 'confirmed' : 'draft';
      it.priceConfirmedAt = t.checked ? nowLabel() : null;
      Store.scheduleSave();
      var row = document.querySelector('tr[data-row="' + it.id + '"]');
      if (row) row.innerHTML = rowCells(it);
      var psum = $('#p-summary');
      if (psum) psum.textContent = pricingSummary();
      toast(t.checked ? '판매가를 확정했습니다. ' + won(it.price) + '원' : '확정을 해제했습니다.');
      return;
    }

    if (act === 'listing-check') {
      var item = Store.item(t.getAttribute('data-id'));
      item.listing = item.listing || { checks: {} };
      item.listing.checks = item.listing.checks || {};
      item.listing.checks[t.getAttribute('data-key')] = t.checked;
      var all = CHECKS.every(function (c) { return item.listing.checks[c.key]; });
      if (item.listing.status !== 'registered') item.listing.status = all ? 'ready' : 'todo';
      Store.patch(function () {});
      return;
    }

    if (act === 'sup-field') {
      var sup = Store.supplier(t.getAttribute('data-id'));
      var sf2 = t.getAttribute('data-field');
      sup[sf2] = t.value;
      if (sf2 === 'payMethod') Store.patch(function () {});
      else Store.scheduleSave();
      return;
    }
  });

  function switchTab(tab) {
    App.tab = tab;
    $$('.tab').forEach(function (b) {
      var on = b.getAttribute('data-tab') === tab;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function rerenderPricing() {
    var body = $('#p-body');
    var list = filteredItems();
    if (body) body.innerHTML = pricingRows(list);
    var wrap = $('#p-table-wrap'), empty = $('#p-empty');
    if (wrap) wrap.hidden = list.length === 0;
    if (empty) empty.hidden = list.length > 0;
    var sum = $('#p-summary');
    if (sum) sum.textContent = pricingSummary();
  }

  function refreshRow(id) {
    var it = Store.item(id);
    var b = Calc.breakdown(it, Store.cfg());
    var comp = Calc.competitiveness(it);
    var v = Calc.verdict(it, Store.cfg());
    var cs = Calc.capStatus(it, Store.cfg());
    var minMarginPct = Store.cfg().minMarginPct || 12;
    var set = function (suffix, html) {
      var n = document.getElementById('m-' + id + '-' + suffix);
      if (n) n.outerHTML = html;
    };
    var pctCls = b.costKnown ? (b.marginPct >= minMarginPct ? 'pct hi' : 'pct lo') : 'pct';
    set('pct', '<span class="' + pctCls + '" id="m-' + id + '-pct">' + pct(b.marginPct) + '</span>');
    set('sub', '<span class="row-sub" id="m-' + id + '-sub">' + marginSubHtml(it, b) + '</span>');
    set('comp', '<span class="tag ' + comp.cls + '" id="m-' + id + '-comp">' + esc(comp.label) + '</span>');
    set('verdict', '<span class="tag ' + v.cls + '" id="m-' + id + '-verdict" title="' + esc(v.reason || '') + '">' + esc(v.label) + '</span>');
    var capNode = document.getElementById('m-' + id + '-capwrap');
    if (capNode) capNode.outerHTML = capCellHtml(it, cs);
    var capTag = document.getElementById('m-' + id + '-capst');
    if (capTag) capTag.outerHTML = capTagHtml(it, cs);
    var sum = $('#p-summary');
    if (sum) sum.textContent = pricingSummary();
  }

  function saveCalcDefaults() {
    Store.patch(function (s) {
      s.config.feePct = App.calc.feePct;
      s.config.ship = App.calc.ship;
      s.config.csPct = App.calc.csPct;
      s.config.targetMarginPct = App.calc.target;
    });
    toast('기본값을 저장했습니다. 새 품목 계산에 적용됩니다.');
  }

  function setContentStatus(id, status, keepOpen) {
    Store.patch(function () {
      var it = Store.item(id);
      it.content = it.content || {};
      it.content.status = status;
      it.content.updatedAt = nowLabel();
    });
    if (!keepOpen) closeModal();
    toast('콘텐츠 상태를 "' + ((CONTENT_STATUS[status] || {}).label || status) + '"(으)로 바꿨습니다.');
  }

  function registerItem(id) {
    var it = Store.item(id);
    if (!it) return;
    it.listing = it.listing || {};
    confirmModal('쿠팡윙 등록 완료로 표시할까요?', it.name + ' — 실제 쿠팡윙 등록은 준오님이 계정에서 확인한 뒤 진행합니다. 여기서는 상태만 기록합니다.', function () {
      Store.patch(function () {
        it.listing.status = 'registered';
        it.listing.registeredAt = nowLabel();
      });
      toast('등록 완료로 기록했습니다.');
    });
  }

  function unregisterItem(id) {
    Store.patch(function () {
      var it = Store.item(id);
      it.listing = it.listing || {};
      it.listing.status = 'ready';
      it.listing.registeredAt = null;
    });
  }

  function setOrderStatus(id, status) {
    var o = (Store.get().orders || []).filter(function (x) { return x.id === id; })[0];
    if (!o) return;
    if (status === 'approved') {
      confirmModal('발주를 승인할까요?',
        '주문 ' + o.id + ' · ' + won(o.total) + '원\n\n승인은 기록만 남습니다. 실제 계좌이체·결제는 준오님이 직접 하거나, 연동 후 별도로 실행합니다.',
        function () {
          Store.patch(function () { o.status = 'approved'; o.approvedAt = nowLabel(); });
          toast('승인으로 기록했습니다. 실제 결제는 아직 일어나지 않았습니다.');
        });
      return;
    }
    Store.patch(function () {
      o.status = status;
      o.updatedAt = nowLabel();
    });
  }

  /* ───────── 모달 ───────── */
  function openModal(html) {
    var m = $('#modal');
    $('#modal-box').innerHTML = html;
    m.hidden = false;
    document.body.style.overflow = 'hidden';
    var f = $('#modal-box').querySelector('input,select,textarea,button');
    if (f) f.focus({ preventScroll: true });
  }
  function closeModal() {
    var wasOpen = !$('#modal').hidden;
    $('#modal').hidden = true;
    $('#modal-box').innerHTML = '';
    document.body.style.overflow = '';
    if (wasOpen && window.Store && Store.get()) render();
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !$('#modal').hidden) closeModal();
  });

  function itemMarginHtml(it) {
    var cfg = Store.cfg();
    var b = Calc.breakdown(it, cfg);
    var v = Calc.verdict(it, cfg);
    var cs = Calc.capStatus(it, cfg);
    var min = Calc.minPriceFor(it, cfg);
    return '<div class="im-row"><span>공급가</span><b>' + (Calc.hasWholesale(it) ? won(it.wholesale) + '원' : '미확인') + '</b></div>' +
      '<div class="im-row"><span>마진액</span><b>' + (b.costKnown ? won(b.margin) + '원' : '—') + '</b></div>' +
      '<div class="im-row"><span>목표 ' + (cfg.targetMarginPct || 15) + '% 최소 판매가</span><b>' + (min ? won(min) + '원' : '—') + '</b></div>' +
      '<div class="im-row"><span>공급가 상한(' + (cs.capPct || (cfg.capMarginPct || 10)) + '%)</span><b>' + (cs.cap10 != null ? won(cs.cap10) + '원' : '—') + '</b></div>' +
      '<div class="im-row"><span>상한 판정</span><span class="tag ' + Calc.capCls(cs.status) + '">' + esc(Calc.capLabel(cs.status)) + '</span></div>' +
      '<div class="im-row"><span>마진율</span><b class="' + (b.costKnown && b.marginPct >= (cfg.minMarginPct || 12) ? 'ok-t' : 'warn-t') + '">' + pct(b.marginPct) + '</b></div>' +
      '<div class="im-row"><span>판정</span><span class="tag ' + v.cls + '">' + esc(v.label) + '</span></div>' +
      (cs.gap != null && cs.gap > 0 ? '<p class="im-reason">공급가가 ' + (cs.capPct || 10) + '% 상한을 ' + won(Math.round(cs.gap)) + '원 넘었습니다.</p>' : '') +
      (v.reason ? '<p class="im-reason">' + esc(v.reason) + '</p>' : '') +
      (!Calc.hasWholesale(it) && Calc.hasRate(it) ? '<p class="im-reason">공급가가 없어 기준 판매가의 마진율(' + esc(it.marginRate) + '%)로 원가를 역산했습니다. 공급가를 넣으면 그 값으로 계산합니다.</p>' : '');
  }

  function openItemModal(id) {
    var it = Store.item(id);
    if (!it) return;
    App._modalItem = id;
    openModal(
      '<div class="modal-head"><h3 id="modal-title">' + esc(it.name) + '</h3>' +
        '<button class="x" data-close="1" aria-label="닫기">✕</button></div>' +
      '<div class="modal-body">' +
        '<div class="im-grid">' +
          numField('공급가', 'wholesale', it.wholesale, '원') +
          numField('택배비', 'ship', it.ship, '원') +
          numField('쿠팡 수수료', 'feePct', it.feePct, '%') +
          numField('반품/CS 충당', 'csPct', it.csPct, '%') +
          numField('판매가', 'price', it.price, '원') +
          numField('경쟁 최저가', 'rivalLow', it.rivalLow, '원') +
        '</div>' +
        '<div class="im-out" id="im-out">' + itemMarginHtml(it) + '</div>' +
        '<label class="field mt12"><span class="cf-label">메모</span>' +
          '<textarea rows="3" data-act="item-field" data-id="' + esc(it.id) + '" data-field="memo" placeholder="이 품목에 대한 메모">' + esc(it.memo || '') + '</textarea></label>' +
      '</div>' +
      '<div class="modal-foot">' +
        '<span class="hint">' + (it.priceStatus === 'confirmed' ? '확정된 판매가입니다. 바꾸면 확정이 해제됩니다.' : '값을 바꾸면 바로 저장됩니다.') + '</span>' +
        '<button class="btn" data-close="1" type="button">닫기</button>' +
      '</div>'
    );
  }

  function numField(label, field, value, unit) {
    return '<label class="cf"><span class="cf-label">' + label + '</span>' +
      '<span class="cf-input"><input type="number" min="0" step="' + (unit === '%' ? '0.1' : '100') + '" inputmode="numeric" ' +
        'data-act="item-field" data-id="' + esc(App._modalItem || '') + '" data-field="' + field + '" value="' + (value == null ? '' : value) + '"><em>' + unit + '</em></span></label>';
  }

  function openContentModal(id) {
    var it = Store.item(id);
    if (!it) return;
    App._modalItem = id;
    var cs = (it.content && it.content.status) || 'todo';
    openModal(
      '<div class="modal-head"><h3 id="modal-title">' + esc(it.name) + ' · 시안</h3>' +
        '<button class="x" data-close="1" aria-label="닫기">✕</button></div>' +
      '<div class="modal-body">' +
        '<div class="tabs-sm" id="pv-tabs">' +
          '<button class="is-on" data-pv="thumb" type="button">썸네일</button>' +
          '<button data-pv="detail" type="button">상세페이지</button>' +
        '</div>' +
        '<div class="pv pv-thumb" id="pv-thumb">' + thumbMock(it) + '</div>' +
        '<div class="pv pv-detail" id="pv-detail" hidden>' + detailMock(it) + '</div>' +
        '<div class="pv-actions">' +
          '<label class="field"><span class="cf-label">제작 상태</span>' +
            '<select id="content-status" data-id="' + esc(it.id) + '">' +
              Object.keys(CONTENT_STATUS).map(function (k) {
                return '<option value="' + k + '"' + (cs === k ? ' selected' : '') + '>' + CONTENT_STATUS[k].label + '</option>';
              }).join('') + '</select></label>' +
          '<label class="field grow"><span class="cf-label">수정 요청 메모</span>' +
            '<textarea rows="3" data-act="content-note" data-id="' + esc(it.id) + '" placeholder="예: 가격 강조 줄이고, 산지 문구를 위로">' + esc((it.content && it.content.note) || '') + '</textarea></label>' +
        '</div>' +
      '</div>' +
      '<div class="modal-foot">' +
        '<span class="hint">' + (it.content && it.content.updatedAt ? '최근 수정 ' + esc(it.content.updatedAt) : '') + '</span>' +
        '<div class="foot-btns">' +
          '<button class="btn ghost" data-close="1" type="button">닫기</button>' +
          (cs === 'approved'
            ? '<button class="btn" data-act="unapprove-content" data-id="' + esc(it.id) + '" type="button">승인 취소</button>'
            : '<button class="btn" data-act="approve-content" data-id="' + esc(it.id) + '" type="button">이 시안 승인</button>') +
        '</div>' +
      '</div>'
    );

    $$('#pv-tabs [data-pv]').forEach(function (b) {
      b.addEventListener('click', function () {
        $$('#pv-tabs [data-pv]').forEach(function (x) { x.classList.toggle('is-on', x === b); });
        var which = b.getAttribute('data-pv');
        $('#pv-thumb').hidden = which !== 'thumb';
        $('#pv-detail').hidden = which !== 'detail';
      });
    });
  }

  function confirmModal(title, body, onOk) {
    openModal(
      '<div class="modal-head"><h3 id="modal-title">' + esc(title) + '</h3>' +
        '<button class="x" data-close="1" aria-label="닫기">✕</button></div>' +
      '<div class="modal-body"><p class="confirm-body">' + esc(body).replace(/\n/g, '<br>') + '</p></div>' +
      '<div class="modal-foot"><span class="hint">기록만 저장됩니다</span>' +
        '<div class="foot-btns"><button class="btn ghost" data-close="1" type="button">취소</button>' +
        '<button class="btn" id="ok" type="button">확인</button></div></div>'
    );
    $('#ok').addEventListener('click', function () { closeModal(); onOk(); });
  }

  /* ───────── 상단 버튼 ───────── */
  function bindTopbar() {
    $('#btn-export').addEventListener('click', function () {
      var blob = new Blob([Store.exportJson()], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'umjifood-dashboard-' + nowLabel().replace(/[-: ]/g, '') + '.json';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
      toast('JSON으로 내보냈습니다. 공개된 곳에 올리지 마세요.');
    });

    $('#btn-import').addEventListener('click', function () { $('#import-file').click(); });
    $('#import-file').addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0];
      if (!f) return;
      var r = new FileReader();
      r.onload = function () {
        try {
          Store.importJson(JSON.parse(r.result));
          toast('불러왔습니다.');
        } catch (err) {
          toast('불러오기 실패: ' + err.message);
        }
      };
      r.readAsText(f);
      e.target.value = '';
    });

    $('#btn-reset').addEventListener('click', function () {
      confirmModal('샘플 상태로 되돌릴까요?', '이 브라우저에 저장된 판매가 확정·메모·계좌 입력이 모두 지워집니다. 내보내기로 먼저 백업할 수 있습니다.', function () {
        Store.resetToSeed().then(function () { toast('초기 상태로 되돌렸습니다.'); });
      });
    });

    document.addEventListener('store:saved', function (e) { updateSaved(e.detail); });
  }

  function updateSaved(d) {
    var el2 = $('#saved');
    if (!el2) return;
    if (d && d.error) { el2.textContent = '저장 실패'; el2.classList.add('bad'); return; }
    el2.classList.remove('bad');
    if (d && d.dirty) { el2.textContent = '저장 중…'; return; }
    if (Store.api && Store.api.id === 'sheets') { el2.textContent = 'Sheets 동기화됨'; return; }
    el2.textContent = '이 브라우저에 저장됨' + (d && d.at ? ' · ' + hhmm(d.at) : '');
  }

  function hhmm(iso) {
    try {
      var d = new Date(iso);
      return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    } catch (e) { return ''; }
  }

  var toastTimer;
  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 2600);
  }

  window.__umji = { App: App, Store: Store };
})();
