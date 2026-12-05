/* 상태 저장소 — 시드 JSON + 브라우저 저장값 병합, 변경 알림, 내보내기/불러오기 */
(function () {
  'use strict';

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function deepMerge(base, over) {
    var out = clone(base || {});
    Object.keys(over || {}).forEach(function (k) {
      var v = over[k];
      if (v && typeof v === 'object' && !Array.isArray(v) &&
          out[k] && typeof out[k] === 'object' && !Array.isArray(out[k])) {
        out[k] = deepMerge(out[k], v);
      } else {
        out[k] = v;
      }
    });
    return out;
  }

  /** 시드 배열에 저장값을 덮어쓰고, 시드에 없는 저장 항목은 뒤에 붙입니다.
   *  단, 시드에서 빠진 '샘플' 항목은 되살리지 않습니다(예전 샘플 품목·수급처가 새 데이터 위에 남는 것 방지). */
  function mergeArr(seedArr, storedArr) {
    var out = (seedArr || []).map(clone);
    var idx = {};
    out.forEach(function (o, i) { idx[o.id] = i; });
    (storedArr || []).forEach(function (st) {
      if (!st || !st.id) return;
      if (idx[st.id] != null) out[idx[st.id]] = deepMerge(out[idx[st.id]], st);
      else if (!st.sample) { idx[st.id] = out.length; out.push(clone(st)); }
    });
    return out;
  }

  var Store = {
    seed: null,
    state: null,
    api: null,
    savedAt: null,
    saveError: null,
    _listeners: [],
    _timer: null,

    init: function () {
      var self = this;
      this.api = window.DashApi.create();
      var get = function (path) {
        return fetch(path, { cache: 'no-store' }).then(function (r) {
          if (!r.ok) throw new Error(path + ' HTTP ' + r.status);
          return r.json();
        });
      };
      // 품목·공급처의 원본은 data/items.json 하나. 나머지(단계·승인·발주·기록)는 data/dashboard.json.
      return Promise.all([get('data/dashboard.json'), get('data/items.json')])
        .then(function (both) {
          var dash = both[0], items = both[1];
          var seed = dash;
          seed.items = items.items || [];
          seed.suppliers = items.suppliers || [];
          seed.config = dash.config || {};
          seed.meta = Object.assign({}, dash.meta || {}, {
            basis: (items.meta || {}).basis || (dash.meta || {}).basis,
            updatedLabel: (items.meta || {}).updatedLabel || (dash.meta || {}).updatedLabel
          });
          self.seed = seed;
          self.itemsMeta = items.meta || {};
          return Promise.resolve(self.api.load()).catch(function () { return null; });
        })
        .then(function (stored) {
          self.state = self.merge(self.seed, stored);
          self.savedAt = stored && stored.savedAt ? stored.savedAt : null;
          return self.state;
        });
    },

    merge: function (seed, stored) {
      var base = {
        config: clone(seed.config || {}),
        items: (seed.items || []).map(clone),
        suppliers: (seed.suppliers || []).map(clone),
        orders: (seed.orders || []).map(clone),
        ledger: clone(seed.ledger || { rows: [] })
      };
      if (!stored) return base;
      var storedOrders = (Array.isArray(stored.orders) ? stored.orders : []).filter(function (o) { return o && !o.sample; });
      var storedLedger = (stored.ledger && Array.isArray(stored.ledger.rows)) ? stored.ledger.rows : null;
      var ledger = clone(base.ledger);
      // 검증용 임시 행(L-TEST-*)은 저장값에 남아 있어도 화면에 되살리지 않습니다.
      var dropTest = function (r) { return r && !/^L-TEST/i.test(String(r.id || '')); };
      if (storedLedger && storedLedger.length) ledger.rows = storedLedger.filter(dropTest).map(clone);
      if (Array.isArray(ledger.rows)) ledger.rows = ledger.rows.filter(dropTest);
      return {
        config: deepMerge(base.config, stored.config || {}),
        items: mergeArr(seed.items, stored.items),
        suppliers: mergeArr(seed.suppliers, stored.suppliers),
        orders: storedOrders.length ? storedOrders.map(clone) : base.orders,
        ledger: ledger
      };
    },

    get: function () { return this.state; },
    cfg: function () { return (this.state && this.state.config) || {}; },

    item: function (id) {
      return (this.state.items || []).filter(function (i) { return i.id === id; })[0] || null;
    },
    supplier: function (id) {
      return (this.state.suppliers || []).filter(function (s) { return s.id === id; })[0] || null;
    },
    supplierName: function (id) {
      var s = this.supplier(id);
      return s ? s.name : '수급처 미지정';
    },

    /** 변경 + 저장 예약 + 구독자 알림 */
    patch: function (fn, opts) {
      fn(this.state);
      this.emit();
      if (!opts || opts.save !== false) this.scheduleSave();
      else this.markDirty();
    },

    markDirty: function () { this._dirty = true; this.emitSaved(); },

    scheduleSave: function () {
      var self = this;
      this._dirty = true;
      this.emitSaved();
      clearTimeout(this._timer);
      this._timer = setTimeout(function () { self.saveNow(); }, 450);
    },

    saveNow: function () {
      var self = this;
      return this.api.save(this.state).then(function (at) {
        self.savedAt = at || new Date().toISOString();
        self._dirty = false;
        self.saveError = null;
        self.emitSaved();
      }).catch(function (e) {
        self.saveError = String(e && e.message || e);
        self.emitSaved();
      });
    },

    onChange: function (fn) { this._listeners.push(fn); },
    emit: function () {
      var s = this.state;
      this._listeners.forEach(function (fn) { try { fn(s); } catch (e) { console.error(e); } });
      this.emitSaved();
    },
    emitSaved: function () {
      document.dispatchEvent(new CustomEvent('store:saved', { detail: { at: this.savedAt, dirty: !!this._dirty, error: this.saveError } }));
    },

    /* ── 집계 ── */
    stats: function () {
      var s = this.state || { items: [], orders: [] };
      var items = s.items || [];
      var confirmed = items.filter(function (i) { return i.priceStatus === 'confirmed'; }).length;
      var approved = items.filter(function (i) { return i.content && i.content.status === 'approved'; }).length;
      var registered = items.filter(function (i) { return i.listing && i.listing.status === 'registered'; }).length;
      var pendingOrders = (s.orders || []).filter(function (o) { return o.status === 'pending'; }).length;
      var margins = items.filter(function (i) { return i.price > 0; }).map(function (i) {
        return window.Calc.breakdown(i, s.config).marginPct;
      }).filter(function (v) { return typeof v === 'number' && isFinite(v); });
      var avg = margins.length ? margins.reduce(function (a, b) { return a + b; }, 0) / margins.length : 0;
      return {
        total: items.length, confirmed: confirmed, approved: approved,
        registered: registered, pendingOrders: pendingOrders, avgMarginPct: avg
      };
    },

    /* ── 내보내기 / 불러오기 ── */
    exportJson: function () {
      return JSON.stringify({
        app: 'umjifood-dashboard',
        version: 1,
        exportedAt: new Date().toISOString(),
        state: this.state
      }, null, 2);
    },

    importJson: function (obj) {
      var s = obj && obj.state ? obj.state : obj;
      if (!s || typeof s !== 'object') throw new Error('JSON 형식이 아닙니다.');
      if (!s.items || !Array.isArray(s.items)) throw new Error('items 배열이 없습니다.');
      this.state = {
        config: deepMerge(this.seed.config || {}, s.config || {}),
        items: mergeArr(this.seed.items, s.items),
        suppliers: mergeArr(this.seed.suppliers, s.suppliers || []),
        orders: Array.isArray(s.orders) ? s.orders : (this.seed.orders || []),
        ledger: (s.ledger && Array.isArray(s.ledger.rows))
          ? deepMerge(this.seed.ledger || {}, s.ledger)
          : clone(this.seed.ledger || { rows: [] })
      };
      this.emit();
      return this.saveNow();
    },

    resetToSeed: function () {
      var self = this;
      return this.api.reset().then(function () {
        self.state = self.merge(self.seed, null);
        self.savedAt = null;
        self.emit();
        return self.saveNow();
      });
    }
  };

  window.Store = Store;
})();
