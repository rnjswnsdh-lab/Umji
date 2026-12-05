/* 공급가 잠금 — 간단한 화면 가림 장치.
 *
 * · 비밀번호는 코드에 들어 있지 않습니다. 처음 쓰는 사람이 화면에서 직접 정하고,
 *   그 브라우저(localStorage)에만 해시로 저장됩니다. 서버로 보내지 않습니다.
 * · 비밀번호를 잊으면 '다시 설정'으로 새로 정하면 됩니다(가려진 값 자체는 데이터에 있음).
 * · 열림 상태는 탭을 닫으면 풀립니다(sessionStorage).
 * · 표시할 값은 <span data-secret="base64"> 형태로 두고, 열렸을 때만 글자로 풀어 보여 줍니다.
 */
(function () {
  'use strict';

  var PW_KEY = 'umji.lock.pw.v1';
  var OPEN_KEY = 'umji.lock.open';
  var MASK = '••••';
  var subs = [];
  var panel = null;

  function ls() { try { return window.localStorage; } catch (e) { return null; } }
  function ss() { try { return window.sessionStorage; } catch (e) { return null; } }

  function readPw() {
    var s = ls();
    if (!s) return null;
    try { return JSON.parse(s.getItem(PW_KEY) || 'null'); } catch (e) { return null; }
  }
  function writePw(o) {
    var s = ls();
    if (!s) return null;
    try { s.setItem(PW_KEY, JSON.stringify(o)); return true; } catch (e) { return false; }
  }

  function randomSalt() {
    var a = new Uint8Array(16);
    if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(a);
    else for (var i = 0; i < a.length; i++) a[i] = Math.floor(Math.random() * 256);
    var out = '';
    for (var j = 0; j < a.length; j++) out += ('0' + a[j].toString(16)).slice(-2);
    return out;
  }

  function hex(buf) {
    var b = new Uint8Array(buf), out = '';
    for (var i = 0; i < b.length; i++) out += ('0' + b[i].toString(16)).slice(-2);
    return out;
  }

  /* crypto.subtle이 없는 환경(file:// 등)을 위한 단순 해시. 잠금 용도로만 씁니다. */
  function weakHash(salt, pw) {
    var s = salt + '\u0000' + pw, h1 = 0x811c9dc5, h2 = 0x01000193;
    for (var r = 0; r < 3; r++) {
      for (var i = 0; i < s.length; i++) {
        var c = s.charCodeAt(i);
        h1 = ((h1 ^ c) * 16777619) >>> 0;
        h2 = ((h2 + c * (i + 1)) * 2654435761) >>> 0;
      }
    }
    return ('00000000' + h1.toString(16)).slice(-8) + ('00000000' + h2.toString(16)).slice(-8);
  }

  function hash(salt, pw) {
    var subtle = window.crypto && window.crypto.subtle;
    var text = salt + '\u0000' + pw;
    if (!subtle || !window.TextEncoder) return Promise.resolve(weakHash(salt, pw));
    return subtle.digest('SHA-256', new TextEncoder().encode(text)).then(hex).catch(function () {
      return weakHash(salt, pw);
    });
  }

  function decode(b64) {
    if (b64 == null) return '';
    try { return decodeURIComponent(escape(window.atob(b64))); }
    catch (e) {
      try { return window.atob(b64); } catch (e2) { return ''; }
    }
  }

  function emit() {
    syncBody();
    apply();
    syncButtons();
    subs.forEach(function (fn) { try { fn(Lock.isOpen()); } catch (e) { console.error(e); } });
    document.dispatchEvent(new CustomEvent('umji:lockchange', { detail: { open: Lock.isOpen() } }));
  }

  function syncBody() {
    if (!document.body) return;
    document.body.classList.toggle('lock-open', Lock.isOpen());
  }

  function syncButtons() {
    var list = document.querySelectorAll('[data-lock-btn]');
    for (var i = 0; i < list.length; i++) {
      var b = list[i];
      var open = Lock.isOpen();
      var label = open
        ? (b.getAttribute('data-lock-label-close') || '공급가 잠그기')
        : (Lock.hasPassword()
            ? (b.getAttribute('data-lock-label-open') || '공급가 열기')
            : (b.getAttribute('data-lock-label-set') || '공급가 잠금 설정'));
      b.textContent = label;
      b.setAttribute('aria-pressed', open ? 'true' : 'false');
    }
  }

  var Lock = {
    hasPassword: function () { var p = readPw(); return !!(p && p.salt && p.hash); },
    isOpen: function () { var s = ss(); return !!(s && s.getItem(OPEN_KEY) === '1'); },

    /** 이 브라우저에서만 쓰는 비밀번호를 정합니다. */
    setPassword: function (pw) {
      var salt = randomSalt();
      return hash(salt, pw).then(function (h) {
        if (!writePw({ salt: salt, hash: h, at: new Date().toISOString() })) {
          throw new Error('이 브라우저에 저장할 수 없습니다(저장 공간이 막혀 있음).');
        }
        var s = ss();
        if (s) s.setItem(OPEN_KEY, '1');
        emit();
        return true;
      });
    },

    /** 정해 둔 비밀번호와 맞는지 확인하고, 맞으면 이 탭에서 엽니다. */
    unlock: function (pw) {
      var p = readPw();
      if (!p) return Promise.reject(new Error('정해 둔 비밀번호가 없습니다.'));
      return hash(p.salt, pw).then(function (h) {
        if (h !== p.hash) throw new Error('비밀번호가 맞지 않습니다.');
        var s = ss();
        if (s) s.setItem(OPEN_KEY, '1');
        emit();
        return true;
      });
    },

    forget: function () {
      var s = ls();
      if (s) s.removeItem(PW_KEY);
      Lock.close();
    },

    close: function () {
      var s = ss();
      if (s) s.removeItem(OPEN_KEY);
      emit();
    },

    toggle: function () { if (Lock.isOpen()) Lock.close(); else openPanel(); },
    openPanel: function () { openPanel(); },

    onChange: function (fn) { subs.push(fn); },

    text: decode,

    /** [data-secret] 요소를 지금 상태에 맞춰 가리거나 풀어 보여 줍니다. */
    apply: function (root) {
      var scope = root || document;
      var open = Lock.isOpen();
      var nodes = scope.querySelectorAll('[data-secret]');
      for (var i = 0; i < nodes.length; i++) {
        var n = nodes[i];
        var raw = n.getAttribute('data-secret');
        if (n.hasAttribute('data-secret-always')) { n.textContent = decode(raw); continue; }
        n.textContent = open ? decode(raw) : MASK;
        n.classList.toggle('is-masked', !open);
      }
    }
  };

  window.UmjiLock = Lock;

  /* ───────── 패널 ───────── */
  function openPanel() {
    if (Lock.isOpen()) { Lock.close(); return; }
    var setting = !Lock.hasPassword();
    if (panel) panel.remove();
    panel = document.createElement('div');
    panel.setAttribute('id', 'umji-lock-panel');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-labelledby', 'umji-lock-title');
    panel.innerHTML =
      '<style>' +
        '#umji-lock-panel{position:fixed;inset:0;z-index:9999;display:grid;place-items:center;padding:18px;background:#10141866}' +
        '#umji-lock-panel .ulp{width:min(420px,100%);background:#fff;border-radius:14px;padding:18px 18px 16px;box-shadow:0 18px 50px #0004;font-family:"Noto Sans KR",system-ui,sans-serif;color:#1f2328}' +
        '#umji-lock-panel h3{margin:0 0 6px;font-size:16px;font-weight:800;letter-spacing:-.01em}' +
        '#umji-lock-panel p{margin:0 0 12px;font-size:12px;line-height:1.6;color:#5b6470}' +
        '#umji-lock-panel label{display:block;font-size:12px;font-weight:700;margin:10px 0 4px}' +
        '#umji-lock-panel input{width:100%;box-sizing:border-box;font:inherit;font-size:14px;padding:9px 11px;border:1px solid #d8dce2;border-radius:9px}' +
        '#umji-lock-panel .ulp-err{color:#c02626;font-size:12px;font-weight:700;margin:8px 0 0;min-height:16px}' +
        '#umji-lock-panel .ulp-foot{display:flex;gap:8px;justify-content:flex-end;align-items:center;margin-top:14px}' +
        '#umji-lock-panel button{font:inherit;font-size:13px;font-weight:700;padding:9px 14px;border-radius:9px;border:1px solid #d8dce2;background:#fff;cursor:pointer}' +
        '#umji-lock-panel button.primary{background:#e05a24;border-color:#e05a24;color:#fff}' +
        '#umji-lock-panel button.link{border:0;background:none;color:#5b6470;font-weight:700;padding:6px 0;margin-right:auto;text-decoration:underline}' +
      '</style>' +
      '<div class="ulp">' +
        '<h3 id="umji-lock-title">' + (setting ? '공급가 잠금 비밀번호 정하기' : '공급가 잠금 열기') + '</h3>' +
        '<p>공급가는 위탁처와의 계약상 공개 배포가 곤란해 가려 둡니다. 비밀번호는 <b>이 브라우저에만</b> 저장되고 어디로도 보내지 않습니다. 화면 가림용 잠금이라, 잊으면 다시 정하면 됩니다.</p>' +
        '<form id="ulp-form" autocomplete="off">' +
          '<label for="ulp-pw">' + (setting ? '새 비밀번호 (4자 이상)' : '비밀번호') + '</label>' +
          '<input id="ulp-pw" type="password" inputmode="text" />' +
          (setting ? '<label for="ulp-pw2">한 번 더</label><input id="ulp-pw2" type="password" inputmode="text" />' : '') +
          '<p class="ulp-err" id="ulp-err"></p>' +
          '<div class="ulp-foot">' +
            (!setting ? '<button type="button" class="link" id="ulp-reset">비밀번호 다시 설정</button>' : '<span style="margin-right:auto"></span>') +
            '<button type="button" id="ulp-cancel">닫기</button>' +
            '<button type="submit" class="primary">' + (setting ? '정하고 열기' : '열기') + '</button>' +
          '</div>' +
        '</form>' +
      '</div>';
    document.body.appendChild(panel);

    var $ = function (sel) { return panel.querySelector(sel); };
    var err = $('#ulp-err');
    var pw = $('#ulp-pw');
    pw.focus();

    $('#ulp-cancel').addEventListener('click', closePanel);
    panel.addEventListener('click', function (e) { if (e.target === panel) closePanel(); });
    var reset = $('#ulp-reset');
    if (reset) reset.addEventListener('click', function () { Lock.forget(); openPanel(); });

    $('#ulp-form').addEventListener('submit', function (e) {
      e.preventDefault();
      err.textContent = '';
      var v = pw.value || '';
      if (v.length < 4) { err.textContent = '4자 이상으로 정해 주세요.'; pw.focus(); return; }
      if (setting) {
        var v2 = $('#ulp-pw2').value || '';
        if (v !== v2) { err.textContent = '두 입력이 다릅니다.'; return; }
        Lock.setPassword(v).then(closePanel).catch(function (ex) { err.textContent = ex.message; });
      } else {
        Lock.unlock(v).then(closePanel).catch(function (ex) { err.textContent = ex.message; pw.select(); });
      }
    });
  }

  function closePanel() {
    if (panel) { panel.remove(); panel = null; }
  }

  document.addEventListener('click', function (e) {
    var btn = e.target.closest && e.target.closest('[data-lock-btn]');
    if (!btn) return;
    e.preventDefault();
    Lock.toggle();
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && panel) closePanel();
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { syncBody(); apply(); syncButtons(); });
  } else {
    syncBody(); apply(); syncButtons();
  }
})();
