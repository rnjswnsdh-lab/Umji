/* 엄지푸드 진행상황 대시보드 — data/dashboard.json 렌더러 */
(function () {
  'use strict';

  var STAGE_LABEL = { in_progress: '진행 중', waiting: '대기', done: '완료' };
  var STAGE_CHIP = { in_progress: 'run', waiting: '', done: 'done' };
  var TYPE_ICON = { sheet: '📊', pdf: '📄', doc: '📝', folder: '📁' };
  var SRC_LABEL = {
    parsed: { text: '원자료 추출', cls: 'done' },
    received: { text: '확보', cls: 'brand' },
    check: { text: '확인 필요', cls: 'warn' }
  };

  function el(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function won(n) {
    if (n == null || n === '' || isNaN(Number(n))) return '—';
    return Number(n).toLocaleString('ko-KR');
  }
  function pct(n) {
    if (n == null || isNaN(Number(n))) return '—';
    return Number(n).toFixed(1).replace(/\.0$/, '') + '%';
  }
  function fmtUpdated(d) {
    if (!d) return '';
    if (d.updatedLabel) return '최근 갱신 ' + d.updatedLabel;
    try {
      return '최근 갱신 ' + new Date(d.updatedAt).toLocaleString('ko-KR', { dateStyle: 'short', timeStyle: 'short' });
    } catch (e) { return ''; }
  }

  var DATA = null;

  /* ───────── hero ───────── */
  function renderHero(d) {
    var stages = d.stages || [];
    var total = stages.length || 1;
    var sum = stages.reduce(function (a, s) { return a + (Number(s.progress) || 0); }, 0);
    var percent = Math.max(0, Math.min(100, Math.round(sum / total)));

    var ring = el('ring-fg');
    var C = 2 * Math.PI * 52;
    if (ring) {
      ring.style.strokeDasharray = C;
      ring.style.strokeDashoffset = C * (1 - percent / 100);
    }
    el('ring-pct').textContent = percent + '%';
    el('ring').setAttribute('aria-label', '전체 진행률 ' + percent + '퍼센트');

    var cur = d.meta && d.meta.currentStage;
    var curStage = stages.filter(function (s) { return s.id === cur; })[0];
    if (curStage) {
      var t = esc(curStage.title);
      el('hero-title').innerHTML = '지금은 <span class="accent">' + curStage.id + '단계</span> — ' + t;
    }
    if (d.meta && d.meta.subtitle) el('hero-lede').textContent = d.meta.subtitle;

    el('stat-row').innerHTML = (d.stats || []).map(function (s) {
      return '<li><span class="s-label">' + esc(s.label) + '</span>' +
        '<span class="s-value">' + esc(s.value) + '</span>' +
        '<span class="s-hint">' + esc(s.hint || '') + '</span></li>';
    }).join('');
  }

  /* ───────── timeline ───────── */
  function renderTimeline(d) {
    var html = (d.stages || []).map(function (s) {
      var label = STAGE_LABEL[s.status] || s.status;
      var chipCls = STAGE_CHIP[s.status] == null ? '' : STAGE_CHIP[s.status];
      var tasks = (s.tasks || []).map(function (t) {
        var mark = t.state === 'done' ? '✓' : '';
        return '<li class="state-' + esc(t.state) + '"><span class="tick" aria-hidden="true">' + mark + '</span><span>' +
          esc(t.label) + '</span></li>';
      }).join('');
      var bar = s.status === 'done' ? 100 : (Number(s.progress) || 0);
      return '<li class="step is-' + esc(s.status) + '">' +
        '<div class="step-num" aria-hidden="true">' + s.id + '</div>' +
        '<div class="step-body">' +
          '<div class="step-top"><span class="step-title">' + esc(s.title) + '</span>' +
            '<span class="chip ' + chipCls + '">' + esc(label) + (s.status === 'in_progress' ? ' · ' + bar + '%' : '') + '</span></div>' +
          '<p class="step-sum">' + esc(s.summary) + '</p>' +
          '<ul class="step-tasks">' + tasks + '</ul>' +
          (bar > 0 ? '<div class="step-bar" aria-hidden="true"><i style="width:' + bar + '%"></i></div>' : '') +
          (s.output ? '<p class="step-out"><b>산출물</b> · ' + esc(s.output) + '</p>' : '') +
        '</div></li>';
    }).join('');
    el('timeline').innerHTML = html;
  }

  /* ───────── sources ───────── */
  function srcCard(f) {
    var st = SRC_LABEL[f.state] || { text: f.state, cls: '' };
    return '<article class="src">' +
      '<div class="src-top"><span class="src-ico" aria-hidden="true">' + (TYPE_ICON[f.type] || '📄') + '</span>' +
        '<span class="src-name" title="' + esc(f.name) + '">' + esc(f.name) + '</span></div>' +
      '<div class="src-row"><span class="src-meta">' + esc(f.supplier || '') +
        (f.received && f.received !== '—' ? ' · ' + esc(f.received) : '') + '</span>' +
        '<span class="chip ' + st.cls + '">' + esc(st.text) + '</span></div>' +
      '<p class="src-state">' + esc(f.analysis || '') + '</p>' +
      '</article>';
  }
  function renderSources(d) {
    var s = d.sources || {};
    if (s.targetsTitle) el('src-sub').textContent = s.targetsTitle + ' + 기존 자료 ' + (s.existing || []).length + '건';
    var tg = el('src-targets');
    tg.className = 'src-grid';
    tg.innerHTML = (s.targets || []).map(srcCard).join('');
    var ex = el('src-existing');
    ex.className = 'src-grid';
    ex.innerHTML = (s.existing || []).map(srcCard).join('');
  }

  /* ───────── candidates ───────── */
  var UI = { q: '', cat: 'all', sort: 'marginPct-desc', sample: false };

  function rowsFor() {
    var c = DATA.candidates || {};
    var base = UI.sample ? (c.sampleRows || []) : (c.rows || []);
    return base;
  }
  function fillCategories() {
    var col = el('cat');
    var cats = {};
    (DATA.candidates && DATA.candidates.rows || []).forEach(function (r) { if (r.category) cats[r.category] = 1; });
    (DATA.candidates && DATA.candidates.sampleRows || []).forEach(function (r) { if (r.category) cats[r.category] = 1; });
    var list = Object.keys(cats);
    col.innerHTML = '<option value="all">전체 카테고리</option>' +
      list.map(function (c) { return '<option value="' + esc(c) + '">' + esc(c) + '</option>'; }).join('');
    col.disabled = list.length === 0;
  }

  function cell(col, row) {
    var v = row[col.key];
    var label = ' data-label="' + esc(col.label) + '"';
    var val;
    if (col.type === 'won') {
      return '<td class="num"' + label + '>' + won(v) + '</td>';
    }
    if (col.type === 'pct') {
      var cls = v >= 15 ? 'pct hi' : 'pct lo';
      return '<td class="num"' + label + '><span class="' + cls + '">' + pct(v) + '</span></td>';
    }
    if (col.type === 'chip') {
      var tag = 'tag';
      if (v === '우위' || v === '후보') tag += ' up';
      if (v === '열위' || v === '보류') tag += ' down';
      return '<td' + label + '><span class="' + tag + '">' + esc(v) + '</span></td>';
    }
    if (col.key === 'name') {
      val = esc(v);
      if (row.sample) val += ' <span class="tag sample">샘플</span>';
      return '<td class="name"' + label + '>' + val + '</td>';
    }
    return '<td' + label + '>' + esc(v == null ? '—' : v) + '</td>';
  }

  function renderCandidates() {
    var c = DATA.candidates || {};
    var cols = c.columns || [];
    el('cand-head').innerHTML = '<tr>' + cols.map(function (col) {
      var cls = col.type === 'won' || col.type === 'pct' ? ' class="num"' : '';
      return '<th' + cls + ' scope="col">' + esc(col.label) + '</th>';
    }).join('') + '</tr>';

    var note = el('cand-note');
    if (c.status === 'pending') {
      note.hidden = false;
      note.textContent = c.note || '1단계 산출물이 나오면 이 표에 반영됩니다.';
    } else {
      note.hidden = true;
    }

    var rows = rowsFor().filter(function (r) {
      var okQ = !UI.q || (String(r.name || '') + ' ' + String(r.category || '')).toLowerCase().indexOf(UI.q.toLowerCase()) !== -1;
      var okC = UI.cat === 'all' || r.category === UI.cat;
      return okQ && okC;
    });

    var key = UI.sort.split('-')[0];
    var dir = UI.sort.split('-')[1] === 'desc' ? -1 : 1;
    rows.sort(function (a, b) {
      var x = a[key], y = b[key];
      if (typeof x === 'string' || typeof y === 'string') {
        return String(x || '').localeCompare(String(y || ''), 'ko') * dir;
      }
      return ((Number(x) || 0) - (Number(y) || 0)) * dir;
    });

    el('cand-body').innerHTML = rows.map(function (r) {
      return '<tr>' + cols.map(function (col) { return cell(col, r); }).join('') + '</tr>';
    }).join('');

    var empty = el('cand-empty');
    var wrap = el('cand-table');
    if (rows.length === 0) {
      empty.hidden = false;
      wrap.style.display = 'none';
      if (UI.sample) {
        empty.innerHTML = '<b>조건에 맞는 샘플 행이 없습니다</b>검색어나 필터를 지워 보세요.';
      } else if ((DATA.candidates.rows || []).length === 0) {
        empty.innerHTML = '<b>아직 분석 결과가 없습니다</b>1단계(단가표·트렌드 분석)가 끝나면 품목 후보와 마진이 여기에 자동 반영됩니다.<br />' +
          '표 구조를 미리 보려면 위의 <strong>샘플 행 보기</strong>를 켜세요.';
      } else {
        empty.innerHTML = '<b>조건에 맞는 품목이 없습니다</b>검색어나 필터를 지워 보세요.';
      }
    } else {
      empty.hidden = true;
      wrap.style.display = '';
    }

    var foot = el('cand-foot');
    foot.textContent = UI.sample
      ? '표시된 ' + rows.length + '행은 화면 확인용 가짜 샘플입니다. 실제 단가·판매가가 아닙니다.'
      : '표시 ' + rows.length + '행 · 마진은 위탁단가·쿠팡 수수료·배송비·반품 리스크 반영값 기준입니다.';
  }

  function bindCandidateUI() {
    var q = el('q');
    q.addEventListener('input', function () { UI.q = q.value.trim(); renderCandidates(); });
    el('cat').addEventListener('change', function (e) { UI.cat = e.target.value; renderCandidates(); });
    el('sort').addEventListener('change', function (e) { UI.sort = e.target.value; renderCandidates(); });
    var sw = el('show-sample');
    sw.addEventListener('change', function () {
      UI.sample = sw.checked;
      if (UI.sample && el('cat').value !== 'all') { UI.cat = 'all'; el('cat').value = 'all'; }
      renderCandidates();
    });
  }

  /* ───────── approvals ───────── */
  function renderQueue(d) {
    el('queue').innerHTML = (d.approvals || []).map(function (a) {
      var pr = a.priority === '높음' ? 'warn' : (a.priority === '낮음' ? '' : 'run');
      return '<li>' +
        '<div class="q-title">' + esc(a.title) + '<span class="chip ' + pr + '">우선순위 ' + esc(a.priority || '보통') + '</span></div>' +
        '<div class="q-right"><span class="chip">' + esc(a.status || '대기') + '</span></div>' +
        '<p class="q-detail">' + esc(a.detail) + '</p>' +
        '</li>';
    }).join('');
  }

  /* ───────── logs ───────── */
  function renderLogs(d) {
    var list = (d.logs || []).slice().sort(function (a, b) {
      return String(b.at).localeCompare(String(a.at));
    });
    el('logs').innerHTML = list.map(function (l) {
      return '<li><time>' + esc(l.at) + '</time><div>' +
        '<div class="log-t">' + esc(l.title) +
          (l.type ? ' <span class="badge ' + esc(l.type) + '">' + esc({ data: '자료', build: '구축', plan: '계획' }[l.type] || l.type) + '</span>' : '') +
        '</div>' +
        (l.detail ? '<p class="log-d">' + esc(l.detail) + '</p>' : '') +
        '</div></li>';
    }).join('');
  }

  /* ───────── boot ───────── */
  function renderAll(d) {
    DATA = d;
    if (d.meta) {
      if (d.meta.project) document.title = '엄지푸드 진행상황 대시보드';
      if (d.meta.project) el('brand-title').textContent = '엄지푸드 진행상황';
      el('updated').textContent = fmtUpdated(d.meta);
      if (d.meta.privacyNote) el('privacy').textContent = d.meta.privacyNote;
      if (d.meta.dataFile) el('datafile').textContent = d.meta.dataFile;
    }
    renderHero(d);
    renderTimeline(d);
    renderSources(d);
    fillCategories();
    renderCandidates();
    renderQueue(d);
    renderLogs(d);
    window.__dashReady = true;
    window.__dashData = { stages: (d.stages || []).length, rows: ((d.candidates || {}).rows || []).length };
  }

  fetch('data/dashboard.json', { cache: 'no-store' })
    .then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    })
    .then(function (d) {
      renderAll(d);
      bindCandidateUI();
    })
    .catch(function (err) {
      window.__dashError = String(err && err.message || err);
      el('fatal').hidden = false;
      el('updated').textContent = '데이터 로드 실패';
    });
})();
