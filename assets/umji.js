/* 엄지푸드 한 장 — 12월 품목 판정 · 공급처 · 진행 파이프라인
 * data/items.json 하나만 읽어서 세 섹션을 그립니다. (품목표·판정 기준은 여기 한 벌뿐)
 */
(function () {
  'use strict';

  var won = function (n) {
    if (n == null || n === '' || isNaN(Number(n))) return '—';
    return Number(n).toLocaleString('ko-KR');
  };
  var pct = function (n) {
    if (n == null || isNaN(Number(n))) return '—';
    var v = Number(n);
    return (v > 0 ? '+' : '') + v.toFixed(1) + '%';
  };
  var mcls = function (n) { return n == null ? '' : (n >= 10 ? 'm-hi' : n > 0 ? 'm-mid' : 'm-low'); };
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  var V_TAG = { A: 'a', B: 'b', C: 'c' };
  function shortVerdict(it) {
    if (it.verdict === 'A') return '최저가 그대로 대응';
    if (it.verdict === 'B') return '10%가로 ' + (it.minPrice10Rank || '상위 5위');
    return '제외';
  }
  function minSub(it) {
    if (it.verdict !== 'A') return it.minPrice10Rank || '';
    var d = Number(it.coupangLow) - Number(it.minPrice10);
    return d > 0 ? '최저가보다 ' + d.toLocaleString('ko-KR') + '원 낮음' : '최저가와 같음';
  }
  var V_TEXT = { A: 'A · 최저가 대응', B: 'B · 10%가로 상위 5위', C: 'C · 제외' };

  function hero(d) {
    var c = d.meta.verdictCounts || {};
    var items = d.items || [];
    var contentDone = items.filter(function (i) { return i.content && i.content.status === 'approved'; }).length;
    var listed = items.filter(function (i) { return i.listing && i.listing.status === 'registered'; }).length;
    var paid = items.filter(function (i) { return i.order && i.order.status === 'paid'; }).length;
    var live = items.filter(function (i) { return i.sale && i.sale.status === 'live'; }).length;
    var sellable = items.filter(function (i) { return i.verdict !== 'C'; }).length;

    return '' +
      '<section class="card hero-card">' +
        '<div class="hero-top">' +
          '<div>' +
            '<p class="eyebrow">2026-12-05 · 쿠팡 최저가 기준 · 품목표 한 벌</p>' +
            '<h1>12월 등록 품목 <b>A 3 · B 4 · C 1</b></h1>' +
            '<p class="lede">마진 = 판매가 × 0.8634 − 공급가(택배 포함). 최저가에 그대로 붙여 <b>10% 이상이면 A</b>, ' +
              '10% 확보가로 올렸을 때 <b>상위 5위권이면 B</b>, 둘 다 아니면 <b>C(제외)</b>입니다.</p>' +
          '</div>' +
          '<div class="verdict-kpis">' +
            '<div class="vk a"><b>' + (c.A || 0) + '</b><span>A 최저가 대응</span></div>' +
            '<div class="vk b"><b>' + (c.B || 0) + '</b><span>B 10%가 상위 5위</span></div>' +
            '<div class="vk c"><b>' + (c.C || 0) + '</b><span>C 제외</span></div>' +
          '</div>' +
        '</div>' +
        '<ul class="flow-kpis">' +
          '<li><b>' + contentDone + ' / ' + sellable + '</b><span>썸네일·상세 실물 시안</span></li>' +
          '<li><b>' + listed + ' / ' + sellable + '</b><span>쿠팡윙 등록</span></li>' +
          '<li class="wait"><b>' + (sellable - paid) + '건</b><span>발주·결제 준오님 승인 대기</span></li>' +
          '<li><b>' + live + '</b><span>판매중</span></li>' +
        '</ul>' +
      '</section>';
  }

  function itemsTable(d) {
    var rows = (d.items || []).map(function (it) {
      return '<tr class="v-' + it.verdict + '">' +
        '<td class="name" data-label="품목">' + esc(it.name) +
          '<span class="opt">' + esc(it.spec) + '</span>' +
          '<span class="memo">' + esc(it.memo) + '</span></td>' +
        '<td data-label="공급가"><span class="price">' + won(it.wholesale) + '원</span>' +
          '<span class="sub">' + esc(it.supplier) + (it.shipNote ? ' · ' + esc(it.shipNote.split(' · ')[0]) : '') + '</span></td>' +
        '<td data-label="쿠팡 최저가"><span class="price">' + won(it.coupangLow) + '원</span>' +
          '<span class="sub">중간 ' + won(it.coupangMid) + ' / 최고 ' + won(it.coupangHigh) + '</span></td>' +
        '<td data-label="최저가 마진율"><span class="' + mcls(it.marginRateAtLow) + '">' + pct(it.marginRateAtLow) + '</span>' +
          '<span class="sub">마진 ' + won(it.marginAtLow) + '원</span></td>' +
        '<td data-label="10% 확보 최소가"><span class="' + (it.verdict === 'A' ? 'sub-only' : 'price') + '">' + won(it.minPrice10) + '원</span>' +
          '<span class="sub">' + esc(minSub(it)) + '</span></td>' +
        '<td class="t5" data-label="상위 5위 가격">' + (it.top5 || []).map(won).join(' · ') + '</td>' +
        '<td data-label="채택 판매가"><span class="price">' + won(it.price) + '원</span>' +
          '<span class="sub">' + (it.defence ? '방어 ' + won(it.defence) + '원 · ' : '') + '마진 ' + pct(it.marginRate) + '</span></td>' +
        '<td data-label="공급가 상한(10%)"><span class="price">' + won(it.costCap10) + '원</span>' +
          '<span class="sub">여유 ' + (it.capGap >= 0 ? '+' : '') + won(it.capGap) + '원</span></td>' +
        '<td data-label="판정"><span class="v-tag ' + (V_TAG[it.verdict] || '') + '" title="' + esc(it.verdictNote) + '">' + esc(it.verdict) + '</span>' +
          '<span class="sub">' + esc(shortVerdict(it)) + '</span></td>' +
        '</tr>';
    }).join('');

    return '<table class="uni-table">' +
      '<colgroup><col style="width:18%"><col style="width:10%"><col style="width:10%"><col style="width:8%">' +
      '<col style="width:8%"><col style="width:12%"><col style="width:9%"><col style="width:8%"><col style="width:17%"></colgroup>' +
      '<thead><tr>' +
        '<th>품목 · 규격</th><th>공급가</th><th>쿠팡 최저가<br><span class="th-sub">12/5 실측</span></th>' +
        '<th>최저가 기준<br>마진율</th><th>10% 확보<br>최소가</th><th>상위 5위 가격</th>' +
        '<th>채택 판매가</th><th>공급가 상한<br><span class="th-sub">10%</span></th><th>판정</th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table>';
  }

  var WK = {
    yes:     ['we', '★ 주말'],
    partial: ['part', '일부'],
    no:      ['wd', '평일만'],
    unknown: ['unk', '미확인']
  };
  function wkTag(code) {
    var t = WK[code] || WK.unknown;
    return '<span class="day-tag ' + t[0] + '">' + t[1] + '</span>';
  }

  function suppliersTable(d) {
    var sups = d.suppliers || [];
    var rows = sups.map(function (s) {
      return '<tr>' +
        '<td class="name" data-label="업체"><a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.name) + '</a>' +
          '<span class="opt">' + esc(s.type) + '</span></td>' +
        '<td data-label="단가 공개">' + esc(s.pricePublic) + '</td>' +
        '<td data-label="배송·마감">' + esc(s.ship) + '<span class="sub">' + esc(s.cutoff) + '</span></td>' +
        '<td data-label="CS·정산">' + esc(s.cs) + '<span class="sub">' + esc(s.settle) + '</span></td>' +
        '<td data-label="출고 가능 요일">' + wkTag(s.weekend) + '<span class="sub">' + esc(s.days) + '</span>' +
          (s.daysNote ? '<span class="sub">' + esc(s.daysNote) + '</span>' : '') + '</td>' +
        '<td class="memo-cell" data-label="메모">' + esc(s.note) + '</td>' +
        '</tr>';
    }).join('');

    var cnt = { yes: 0, partial: 0, no: 0, unknown: 0 };
    sups.forEach(function (s) { cnt[s.weekend] = (cnt[s.weekend] || 0) + 1; });

    return '<div class="day-summary">' +
        '<span class="day-tag we">★ 주말 출고·거래 확인 ' + cnt.yes + '곳</span>' +
        '<span class="day-tag part">일부 ' + cnt.partial + '곳</span>' +
        '<span class="day-tag wd">평일만 ' + cnt.no + '곳</span>' +
        '<span class="day-tag unk">미확인 ' + cnt.unknown + '곳</span>' +
        '<span class="day-total">전체 ' + sups.length + '곳</span>' +
      '</div>' +
      '<p class="src-note">출고 요일은 공급처 공지·상품명·2026-12-05 채널 조사에 적힌 것만 넣었습니다. 확인이 안 된 곳은 <b>미확인</b>으로 두고 추정하지 않았습니다 — ' +
        '주말까지 되는 곳은 ' + cnt.yes + '곳(가락시장 토요일 경매), 주문만 주말에 받는 곳이 ' + cnt.partial + '곳(산지이음)입니다.</p>' +
      '<table class="uni-table sup-table">' +
        '<colgroup><col style="width:17%"><col style="width:13%"><col style="width:16%"><col style="width:15%"><col style="width:20%"><col style="width:19%"></colgroup>' +
        '<thead><tr><th>업체 · 유형</th><th>단가 공개</th><th>배송 · 발주 마감</th><th>CS · 정산</th>' +
        '<th>출고 가능 요일</th><th>메모</th></tr></thead><tbody>' + rows + '</tbody></table>';
  }

  function channelTable(d) {
    var rows = d.channelCandidates || [];
    if (!rows.length) return '';
    var priced = rows.filter(function (r) { return r.perKg != null; });
    var cheap = rows.filter(function (r) { return r.cheap10; });
    var yes = rows.filter(function (r) { return r.weekend === 'yes'; });
    var no = rows.filter(function (r) { return r.weekend === 'no'; });
    var chs = [];
    rows.forEach(function (r) { if (chs.indexOf(r.channel) < 0) chs.push(r.channel); });

    var body = chs.map(function (ch) {
      var trs = rows.filter(function (r) { return r.channel === ch; }).map(function (r) {
        var pctTxt = r.diffPct == null ? '미확인' : (r.diffPct > 0 ? '+' : '') + r.diffPct.toFixed(1) + '%';
        var cls = r.diffPct == null ? '' : (r.diffPct <= -10 ? 'm-hi' : (r.diffPct > 0 ? 'm-low' : ''));
        return '<tr>' +
          '<td class="name" data-label="업체">' + esc(r.supplier) +
            '<span class="opt">' + esc(r.spec) +
            (r.cmp == 'diff' ? ' <span class="cmp-tag diff" title="' + esc(r.cmpNote || '') + '">등급 다름</span>'
              : r.cmp == 'same' ? ' <span class="cmp-tag same" title="' + esc(r.cmpNote || '') + '">등급 동급</span>' : '') +
            '</span></td>' +
          '<td data-label="품목">' + esc(r.item) + '</td>' +
          '<td data-label="공급가">' + (r.price == null ? '<span class="sub">미확인</span>' : '<span class="price">' + won(r.price) + '원</span>') +
            '<span class="sub">' + (r.perKg == null ? '' : won(Math.round(r.perKg)) + '원/kg · ') + esc(r.ship || '') + '</span></td>' +
          '<td data-label="현재 대비"><span class="' + cls + '">' + pctTxt + '</span>' +
            '<span class="sub">현재 ' + (r.basePerKg == null ? '–' : won(Math.round(r.basePerKg)) + '원/kg') + '</span></td>' +
          '<td data-label="출고·마감">' + esc(r.days) + '<span class="sub">' + esc(r.cutoff) + '</span></td>' +
          '<td data-label="주말">' + wkTag(r.weekend) + '</td>' +
          '<td class="memo-cell" data-label="연락·판단">' + esc(r.tel) + '<span class="sub">' + esc(r.judge) + '</span></td>' +
          '</tr>';
      }).join('');
      return '<tr class="ch-row"><td colspan="7"><b>' + esc(ch) + '</b> <span class="day-total">' + rows.filter(function (r) { return r.channel === ch; }).length + '건</span></td></tr>' + trs;
    }).join('');

    return '<div class="ch-head">' +
        '<h3>채널 확대 후보 — 산지·가락동·B2B·수입 ' + rows.length + '건</h3>' +
        '<p class="sec-sub">2026-12-05 추가 조사 · 가격 확인 ' + priced.length + '건 · 현재 공급가(팡이·택배 포함) 대비 10% 이상 싼 곳 ' + cheap.length + '건 · ★ 주말 ' + yes.length + '곳 / 평일만 ' + no.length + '곳</p>' +
      '</div>' +
      '<table class="uni-table ch-table">' +
        '<colgroup><col style="width:19%"><col style="width:12%"><col style="width:13%"><col style="width:9%"><col style="width:17%"><col style="width:7%"><col style="width:23%"></colgroup>' +
        '<thead><tr><th>업체 · 규격</th><th>품목</th><th>공급가</th><th>현재 대비</th><th>출고 · 마감</th><th>주말</th><th>연락 · 판단</th></tr></thead>' +
        '<tbody>' + body + '</tbody></table>' +
      '<p class="src-note"><b>★</b> = 토·일·연휴에 주문 또는 출고가 되는 곳 · <b>평일만</b> = 공급사 안내에 주말 휴무가 적힌 곳 · <b>미확인</b> = 공개 자료에 요일 표기가 없는 곳. ' +
        '등급·규격이 다른 행(로얄과 ↔ 대과 등)은 단가를 그대로 비교하면 안 됩니다. 신선식품은 쿠팡 로켓그로스 입고가 안 되므로 입고 예약은 해당 없음입니다.</p>';
  }

  function pipelineTable(d) {
    var steps = d.pipelineSteps || [];
    var head = steps.map(function (s) { return '<th>' + esc(s.label) + '</th>'; }).join('');
    var rows = (d.items || []).map(function (it) {
      var nodes = it.pipeline || [];
      var cells = steps.map(function (st, i) {
        var n = nodes[i] || { state: 'todo', label: '—', note: '' };
        var links = (n.links || []).map(function (l) {
          return '<a class="node-link" href="' + esc(l.href) + '" target="_blank" rel="noopener">' + esc(l.label) + ' ↗</a>';
        }).join('');
        return '<td data-label="' + esc(st.label) + '">' +
          '<span class="node ' + esc(n.state) + '">' + esc(n.label) + '</span>' +
          (n.note ? '<span class="sub">' + esc(n.note) + '</span>' : '') + links + '</td>';
      }).join('');
      return '<tr class="v-' + it.verdict + '">' +
        '<td class="name" data-label="품목">' + esc(it.name) + '<span class="opt">' + esc(it.verdict) + ' · ' + won(it.price) + '원</span></td>' +
        cells + '</tr>';
    }).join('');
    return '<table class="uni-table pipe-table">' +
      '<thead><tr><th style="width:18%">품목</th>' + head + '</tr></thead><tbody>' + rows + '</tbody></table>' +
      '<p class="src-note">시안이 있는 품목은 파일이 바로 열립니다(햇밤·부사사과). <b>발주·결제는 전부 “준오님 승인 대기”</b>이고, 이 페이지에서 결제·등록을 대신하지 않습니다.</p>';
  }

  function criteria(d) {
    return '<details class="criteria"><summary>이 표를 읽는 기준 (한 곳에만)</summary><ul>' +
      (d.criteria || []).map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ul></details>';
  }

  function render(d) {
    document.getElementById('hero').innerHTML = hero(d);
    document.getElementById('items-body').innerHTML = itemsTable(d) + criteria(d);
    document.getElementById('suppliers-body').innerHTML = suppliersTable(d) + channelTable(d);
    document.getElementById('pipeline-body').innerHTML = pipelineTable(d);
    var badge = document.getElementById('count-badge');
    if (badge) badge.textContent = (d.items || []).length + '품목 · A ' + d.meta.verdictCounts.A +
      ' / B ' + d.meta.verdictCounts.B + ' / C ' + d.meta.verdictCounts.C;
    var up = document.getElementById('updated');
    if (up) up.textContent = '기준 ' + d.meta.updatedLabel;
  }

  document.addEventListener('DOMContentLoaded', function () {
    fetch('data/items.json', { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(render)
      .catch(function (e) {
        ['hero', 'items-body', 'suppliers-body', 'pipeline-body'].forEach(function (id) {
          var el = document.getElementById(id);
          if (el) el.innerHTML = '<p class="src-note" style="color:#b3261e">data/items.json을 불러오지 못했습니다: ' + esc(e.message || e) + '</p>';
        });
      });
  });
})();
