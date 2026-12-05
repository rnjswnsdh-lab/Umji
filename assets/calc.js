/* 마진 계산 — 순수 함수만 둡니다.
 *
 * 원가 규칙 (2026-12-05 수정)
 *  - 공급가(wholesale)가 있으면 **항상 그 값**을 원가로 씁니다. 공급가·판매가를 바꾸면 마진이 따라 움직입니다.
 *  - 공급가가 없을 때만(비었거나 0) 기준 판매가의 마진율(marginRate)에서 원가를 역산합니다.
 *    역산은 예전 데이터를 위한 폴백이고, 이 경우 마진율은 판매가를 바꿔도 고정입니다.
 *  - 공급가도 마진율도 없으면 원가를 모르는 품목입니다(costKnown=false). 마진은 '—'로 표시합니다.
 */
(function () {
  'use strict';

  function num(v, d) {
    var n = Number(v);
    return isFinite(n) ? n : (d || 0);
  }

  function roundWon(n) { return Math.round(n / 10) * 10; }

  /** 공급가가 실제로 들어 있는가 — null·''·0은 '없음'으로 봅니다. */
  function hasWholesale(item) {
    if (!item) return false;
    var v = item.wholesale;
    if (v == null || v === '') return false;
    var n = Number(v);
    return isFinite(n) && n > 0;
  }

  /** marginRate 역산 폴백이 가능한가 */
  function hasRate(item) {
    if (!item) return false;
    var v = item.marginRate;
    if (v == null || v === '') return false;
    return isFinite(Number(v));
  }

  /** 원가의 근거: 'wholesale'(실제 공급가) | 'rate'(마진율 역산) | null(모름) */
  function costSource(item) {
    if (hasWholesale(item)) return 'wholesale';
    if (hasRate(item)) return 'rate';
    return null;
  }

  function feePctOf(item, cfg) {
    return item.feePct != null && item.feePct !== '' ? num(item.feePct) : num(cfg && cfg.feePct, 11.66);
  }
  function csPctOf(item, cfg) {
    return item.csPct != null && item.csPct !== '' ? num(item.csPct) : num(cfg && cfg.csPct, 2);
  }

  /** 원가(공급가+배송비) */
  function costOf(item, cfg) {
    var ship = num(item.ship);
    if (hasWholesale(item)) return num(item.wholesale) + ship;
    if (hasRate(item)) {
      var p = num(item.price);
      return p * (1 - (feePctOf(item, cfg) + csPctOf(item, cfg) + num(item.marginRate)) / 100);
    }
    return 0;
  }

  var Calc = {
    num: num,
    costOf: costOf,
    hasWholesale: hasWholesale,
    hasRate: hasRate,
    costSource: costSource,

    /** 판매가 기준 마진 분해 */
    breakdown: function (item, cfg) {
      var price = num(item.price);
      var ship = num(item.ship);
      var feePct = feePctOf(item, cfg);
      var csPct = csPctOf(item, cfg);
      var source = costSource(item);

      var fee = Math.round(price * feePct / 100);
      var cs = Math.round(price * csPct / 100);
      var cost = Math.round(costOf(item, cfg));
      var known = source !== null && price > 0;
      var margin = known ? price - cost - fee - cs : null;
      var marginPct = known && price > 0 ? (margin / price) * 100 : null;

      return {
        price: price, ship: ship,
        feePct: feePct, csPct: csPct, fee: fee, cs: cs,
        cost: cost, costKnown: known, source: source,
        wholesale: hasWholesale(item) ? num(item.wholesale) : null,
        margin: margin, marginPct: marginPct
      };
    },

    /** 목표 마진율을 만족하는 최소 판매가 (원가를 모르면 null) */
    minPriceFor: function (item, cfg) {
      if (costSource(item) === null) return null;
      var feePct = feePctOf(item, cfg);
      var csPct = csPctOf(item, cfg);
      var target = num(cfg && cfg.targetMarginPct, 15);
      var denom = 1 - (feePct + csPct + target) / 100;
      if (denom <= 0.01) return null;
      var cost = Math.round(costOf(item, cfg));
      if (cost <= 0) return null;
      return roundWon(Math.round(cost / denom));
    },

    /** 경쟁 최저가 대비 위치 */
    competitiveness: function (item) {
      var price = num(item.price);
      var rival = num(item.rivalLow);
      if (!rival || !price) return { label: '—', cls: '', ratio: null, diff: null };
      var ratio = price / rival;
      var diff = price - rival;
      if (ratio <= 1) return { label: '우위', cls: 'up', ratio: ratio, diff: diff };
      if (ratio <= 1.03) return { label: '보통', cls: '', ratio: ratio, diff: diff };
      return { label: '열위', cls: 'down', ratio: ratio, diff: diff };
    },

    /** 판정: 마진 하한선 + 가격 경쟁력 */
    verdict: function (item, cfg) {
      var b = Calc.breakdown(item, cfg);
      var c = Calc.competitiveness(item);
      var min = num(cfg && cfg.minMarginPct, 12);
      if (!b.costKnown) return { label: '미정', cls: '', reason: '공급가 미확인 — 공급가를 넣어야 마진이 계산됩니다' };
      if (b.price <= 0) return { label: '미정', cls: '', reason: '판매가 미입력' };
      if (b.marginPct < min) return { label: '보류', cls: 'down', reason: '마진율 ' + b.marginPct.toFixed(1) + '% < 기준 ' + min + '%' };
      if (c.label === '열위') return { label: '검토', cls: '', reason: '경쟁 최저가보다 ' + Math.round(c.diff).toLocaleString('ko-KR') + '원 높음' };
      if (c.label === '—') return { label: '검토', cls: '', reason: '경쟁 최저가 미입력' };
      return { label: '후보', cls: 'up', reason: '' };
    }
  };

  window.Calc = Calc;
})();
