/* 마진 계산 — 순수 함수만 둡니다. */
(function () {
  'use strict';

  function num(v, d) {
    var n = Number(v);
    return isFinite(n) ? n : (d || 0);
  }

  function roundWon(n) { return Math.round(n / 10) * 10; }

  /** 원가(공급가+배송비). 공개 페이지에는 공급단가를 싣지 않으므로,
   *  기준 판매가에서의 마진율(marginRate)로부터 원가를 역산해 쓴다. */
  function costOf(item, cfg) {
    var ship = num(item.ship);
    if (item.wholesale != null && item.wholesale !== '' && isFinite(Number(item.wholesale))) {
      return num(item.wholesale) + ship;
    }
    var p = num(item.price);
    var f = item.feePct != null && item.feePct !== '' ? num(item.feePct) : num(cfg && cfg.feePct, 11.66);
    var c = item.csPct != null && item.csPct !== '' ? num(item.csPct) : num(cfg && cfg.csPct, 2);
    var rate = num(item.marginRate);
    return p * (1 - (f + c + rate) / 100);
  }

  var Calc = {
    num: num,
    costOf: costOf,

    /** 판매가 기준 마진 분해 */
    breakdown: function (item, cfg) {
      var price = num(item.price);
      var ship = num(item.ship);
      var feePct = item.feePct != null && item.feePct !== '' ? num(item.feePct) : num(cfg.feePct);
      var csPct = item.csPct != null && item.csPct !== '' ? num(item.csPct) : num(cfg.csPct);

      var fee = Math.round(price * feePct / 100);
      var cs = Math.round(price * csPct / 100);
      var cost = Math.round(costOf(item, cfg));
      var margin = price - cost - fee - cs;
      var marginPct = price > 0 ? (margin / price) * 100 : 0;

      return {
        price: price, ship: ship,
        feePct: feePct, csPct: csPct, fee: fee, cs: cs,
        cost: cost, margin: margin, marginPct: marginPct
      };
    },

    /** 목표 마진율을 만족하는 최소 판매가 */
    minPriceFor: function (item, cfg) {
      var feePct = item.feePct != null && item.feePct !== '' ? num(item.feePct) : num(cfg.feePct);
      var csPct = item.csPct != null && item.csPct !== '' ? num(item.csPct) : num(cfg.csPct);
      var target = num(cfg.targetMarginPct, 15);
      var denom = 1 - (feePct + csPct + target) / 100;
      if (denom <= 0.01) return null;
      return roundWon(Math.round(costOf(item, cfg)) / denom);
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
      var min = num(cfg.minMarginPct, 12);
      if (b.price <= 0) return { label: '미정', cls: '' };
      if (b.marginPct < min) return { label: '보류', cls: 'down', reason: '마진율 ' + b.marginPct.toFixed(1) + '% < 기준 ' + min + '%' };
      if (c.label === '열위') return { label: '검토', cls: '', reason: '경쟁 최저가보다 ' + Math.round(c.diff).toLocaleString('ko-KR') + '원 높음' };
      if (c.label === '—') return { label: '검토', cls: '', reason: '경쟁 최저가 미입력' };
      return { label: '후보', cls: 'up', reason: '' };
    }
  };

  window.Calc = Calc;
})();
