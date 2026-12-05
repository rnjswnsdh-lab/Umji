/* 데이터 저장 어댑터
 * - local: 브라우저 localStorage (기본). 서버 전송 없음.
 * - sheets: Google Apps Script 웹앱 엔드포인트 (추후 연결용)
 *
 * Apps Script 계약(권장):
 *   GET  <endpoint>?action=load            -> { "state": { ... } }
 *   POST <endpoint>  body {action:'save', state:{...}} -> { "ok": true }
 * POST는 Content-Type text/plain으로 보냅니다(Apps Script CORS 회피용).
 */
(function () {
  'use strict';

  /* v3: 품목 원본을 data/items.json(8품목)으로 통일하며 저장 키를 올렸습니다 — v2에 남은 21품목이
   * 되살아나지 않게. v1·v2에 저장된 값은 지우지 않고 그대로 둡니다. */
  var STATE_KEY = 'umjifood.state.v3';
  var ENDPOINT_KEY = 'umjifood.apiEndpoint';

  function LocalApi() {}
  LocalApi.prototype.id = 'local';
  LocalApi.prototype.label = '이 브라우저';
  LocalApi.prototype.load = function () {
    try {
      var raw = localStorage.getItem(STATE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  };
  LocalApi.prototype.save = function (state) {
    var payload = JSON.parse(JSON.stringify(state));
    payload.savedAt = new Date().toISOString();
    localStorage.setItem(STATE_KEY, JSON.stringify(payload));
    return Promise.resolve(payload.savedAt);
  };
  LocalApi.prototype.reset = function () {
    localStorage.removeItem(STATE_KEY);
    return Promise.resolve();
  };

  function SheetsApi(url) { this.url = url; }
  SheetsApi.prototype.id = 'sheets';
  SheetsApi.prototype.label = 'Google Sheets';
  SheetsApi.prototype.load = function () {
    var url = this.url + (this.url.indexOf('?') === -1 ? '?' : '&') + 'action=load';
    return fetch(url, { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (j) { return j && j.state ? j.state : j; });
  };
  SheetsApi.prototype.save = function (state) {
    return fetch(this.url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'save', state: state, savedAt: new Date().toISOString() })
    }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return new Date().toISOString();
    });
  };
  SheetsApi.prototype.reset = function () {
    return fetch(this.url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'reset' })
    }).then(function () {});
  };

  window.DashApi = {
    LocalApi: LocalApi,
    SheetsApi: SheetsApi,
    endpoint: function () { return localStorage.getItem(ENDPOINT_KEY) || ''; },
    setEndpoint: function (url) {
      if (url) localStorage.setItem(ENDPOINT_KEY, url);
      else localStorage.removeItem(ENDPOINT_KEY);
    },
    create: function () {
      var url = localStorage.getItem(ENDPOINT_KEY);
      return url ? new SheetsApi(url) : new LocalApi();
    }
  };
})();
