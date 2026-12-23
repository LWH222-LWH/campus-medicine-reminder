/* =========================================================
 * 校园药品到期提醒与服药记录系统
 * 原生 JavaScript + localStorage，无第三方依赖
 * ========================================================= */
(function () {
  'use strict';

  var STORE_KEY = 'campus_medicine_data_v1';
  var SEED_FLAG = 'campus_medicine_seeded_v1';

  /* ---------------- 工具函数 ---------------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function todayStr() {
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function addDays(dateStr, n) {
    var d = new Date(dateStr + 'T00:00:00');
    d.setDate(d.getDate() + n);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function diffDays(fromStr, toStr) {
    var a = new Date(fromStr + 'T00:00:00').getTime();
    var b = new Date(toStr + 'T00:00:00').getTime();
    return Math.round((b - a) / 86400000);
  }
  function uid() { return 'm_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function hash(str) {
    var h = 0;
    for (var i = 0; i < str.length; i++) { h = (h * 31 + str.charCodeAt(i)) >>> 0; }
    return h;
  }
  function fmtCN(dateStr) {
    if (!dateStr) return '—';
    var p = dateStr.split('-');
    return p[0] + '年' + parseInt(p[1], 10) + '月' + parseInt(p[2], 10) + '日';
  }
  function weekdayCN(dateStr) {
    var d = new Date(dateStr + 'T00:00:00');
    return ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][d.getDay()];
  }

  /* ---------------- 数据层 ---------------- */
  var state = { medicines: [], checkins: {}, filter: 'all', keyword: '', recordDate: todayStr() };

  function load() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        var data = JSON.parse(raw);
        state.medicines = data.medicines || [];
        state.checkins = data.checkins || {};
      }
    } catch (e) {
      console.error('读取本地数据失败', e);
    }
  }
  function save() {
    localStorage.setItem(STORE_KEY, JSON.stringify({ medicines: state.medicines, checkins: state.checkins }));
  }

  /* 到期状态：>30 天正常；0~30 天即将过期；<0 已过期 */
  function statusOf(med) {
    var days = diffDays(todayStr(), med.expireDate);
    if (days < 0) return { key: 'expired', label: '已过期', days: days };
    if (days <= 30) return { key: 'soon', label: '即将过期', days: days };
    return { key: 'ok', label: '正常', days: days };
  }

  /* ---------------- 演示数据（相对今天生成，保证始终有预警） ---------------- */
  function seedData() {
    var t = todayStr();
    var demo = [
      { name: '维生素C片', spec: '100mg/片', dose: '1片', frequency: '2次/日', times: ['08:00', '20:00'], buy: addDays(t, -60), expire: addDays(t, 180), note: '饭后服用，补充维生素C' },
      { name: '布洛芬缓释胶囊', spec: '0.3g/粒', dose: '1粒', frequency: '2次/日', times: ['09:00', '21:00'], buy: addDays(t, -20), expire: addDays(t, 12), note: '饭后服用，胃不好慎用' },
      { name: '氯雷他定片', spec: '10mg/片', dose: '1片', frequency: '1次/日', times: ['08:30'], buy: addDays(t, -200), expire: addDays(t, -5), note: '抗过敏，过期请勿服用' },
      { name: '蒙脱石散', spec: '3g/袋', dose: '1袋', frequency: '3次/日', times: ['08:00', '14:00', '20:00'], buy: addDays(t, -15), expire: addDays(t, 25), note: '腹泻时服用，与其他药间隔1小时' },
      { name: '阿莫西林胶囊', spec: '0.25g/粒', dose: '2粒', frequency: '2次/日', times: ['08:00', '20:00'], buy: addDays(t, -30), expire: addDays(t, 420), note: '处方药，遵医嘱使用' },
      { name: '玻璃酸钠滴眼液', spec: '5ml/瓶', dose: '1~2滴', frequency: '2次/日', times: ['10:00', '22:00'], buy: addDays(t, -10), expire: addDays(t, 60), note: '缓解眼干，开封后尽快用完' },
      { name: '碳酸钙D3片', spec: '600mg/片', dose: '1片', frequency: '1次/日', times: ['19:00'], buy: addDays(t, -40), expire: addDays(t, 90), note: '随餐或餐后服用' },
      { name: '复方甘草片', spec: '复方/片', dose: '3片', frequency: '3次/日', times: ['08:00', '13:00', '18:00'], buy: addDays(t, -8), expire: addDays(t, 3), note: '止咳祛痰，不宜长期服用' }
    ];
    state.medicines = demo.map(function (m) {
      return { id: uid(), name: m.name, spec: m.spec, dose: m.dose, frequency: m.frequency, times: m.times, buyDate: m.buy, expireDate: m.expire, note: m.note, createdAt: new Date().toISOString() };
    });
    state.checkins = {};

    // 近 6 天历史打卡：用确定性哈希模拟约 80% 完成率，便于展示依从率图表
    for (var d = 6; d >= 1; d--) {
      var date = addDays(t, -d);
      state.medicines.forEach(function (med) {
        med.times.forEach(function (tm) {
          var key = med.id + '|' + date + '|' + tm;
          if (hash(key) % 10 < 8) {
            state.checkins[key] = { status: 'taken', takenAt: date + 'T' + tm + ':00' };
          } else {
            state.checkins[key] = { status: 'missed', takenAt: null };
          }
        });
      });
    }
    // 今日：按计划顺序标记前 3 个为已服，其余待服
    var todayPlan = buildPlan(t);
    todayPlan.forEach(function (item, idx) {
      if (idx < 3) {
        var k = item.key;
        state.checkins[k] = { status: 'taken', takenAt: t + 'T' + item.time + ':00' };
      }
    });
    save();
    localStorage.setItem(SEED_FLAG, '1');
  }

  /* ---------------- 服药计划与打卡 ---------------- */
  function buildPlan(dateStr) {
    var plan = [];
    state.medicines.forEach(function (med) {
      (med.times || []).forEach(function (tm) {
        var key = med.id + '|' + dateStr + '|' + tm;
        var rec = state.checkins[key];
        var status = rec ? rec.status : 'pending';
        plan.push({
          key: key, medId: med.id, name: med.name, dose: med.dose, time: tm,
          date: dateStr, status: status, takenAt: rec ? rec.takenAt : null
        });
      });
    });
    plan.sort(function (a, b) { return a.time < b.time ? -1 : a.time > b.time ? 1 : 0; });
    return plan;
  }
  function toggleCheckin(key) {
    var rec = state.checkins[key];
    if (rec && rec.status === 'taken') {
      delete state.checkins[key]; // 撤销
    } else {
      var parts = key.split('|');
      state.checkins[key] = { status: 'taken', takenAt: parts[1] + 'T' + parts[2] + ':00' };
    }
    save();
  }

  /* 近 n 天依从率：已服 / 计划总数 */
  function adherence(n) {
    var t = todayStr();
    var rows = [];
    for (var i = n - 1; i >= 0; i--) {
      var date = addDays(t, -i);
      var plan = buildPlan(date);
      var taken = plan.filter(function (p) { return p.status === 'taken'; }).length;
      var total = plan.length;
      rows.push({ date: date, taken: taken, total: total, rate: total ? Math.round(taken / total * 100) : 0 });
    }
    var sumTaken = rows.reduce(function (s, r) { return s + r.taken; }, 0);
    var sumTotal = rows.reduce(function (s, r) { return s + r.total; }, 0);
    return { rows: rows, overall: sumTotal ? Math.round(sumTaken / sumTotal * 100) : 0 };
  }

  /* ---------------- 渲染：仪表盘 ---------------- */
  function renderDashboard() {
    var t = todayStr();
    var total = state.medicines.length;
    var soon = state.medicines.filter(function (m) { return statusOf(m).key === 'soon'; }).length;
    var expired = state.medicines.filter(function (m) { return statusOf(m).key === 'expired'; }).length;
    var todayPlan = buildPlan(t);
    var pending = todayPlan.filter(function (p) { return p.status !== 'taken'; }).length;

    $('#stat-grid').innerHTML = [
      statCard('药品总数', total, '种', '', 'c-green'),
      statCard('即将过期', soon, '30 天内到期', 'c-amber'),
      statCard('已过期', expired, '请勿服用', 'c-red'),
      statCard('今日待服', pending, '共 ' + todayPlan.length + ' 次计划', 'c-blue')
    ].join('');

    // 到期预警（按剩余天数升序，取前 6）
    var warn = state.medicines.map(function (m) { return { m: m, st: statusOf(m) }; })
      .sort(function (a, b) { return a.st.days - b.st.days; }).slice(0, 6);
    $('#dash-expiry').innerHTML = warn.length ? warn.map(function (w) {
      var cls = w.st.key === 'expired' ? 'days-expired' : (w.st.key === 'soon' ? 'days-soon' : 'days-ok');
      var txt = w.st.key === 'expired' ? '已过期 ' + (-w.st.days) + ' 天' : '剩余 ' + w.st.days + ' 天';
      return '<div class="warn-item"><div class="w-main"><div class="w-name">' + escapeHtml(w.m.name) + '</div>' +
        '<div class="w-meta">有效期至 ' + fmtCN(w.m.expireDate) + ' · ' + escapeHtml(w.m.spec || '未填规格') + '</div></div>' +
        '<span class="w-days ' + cls + '">' + txt + '</span></div>';
    }).join('') : '<p style="color:var(--text-2);font-size:13px;">暂无药品，点击右上角“添加药品”开始记录。</p>';

    // 今日服药
    $('#dash-today').innerHTML = todayPlan.length ? todayPlan.map(function (p) {
      return todayItemHtml(p);
    }).join('') : '<p style="color:var(--text-2);font-size:13px;">今日暂无服药计划。</p>';

    renderChart('#dash-chart', adherence(7));
  }

  function statCard(label, num, sub, extra, cls) {
    return '<div class="stat-card ' + cls + '"><div class="label">' + label + '</div>' +
      '<div class="num">' + num + '</div><div class="sub">' + sub + '</div></div>';
  }

  function todayItemHtml(p) {
    var btn;
    if (p.status === 'taken') {
      btn = '<button class="check-btn done" data-check="' + p.key + '">✓ 已服</button>';
    } else {
      btn = '<button class="check-btn" data-check="' + p.key + '">打卡</button>';
    }
    return '<div class="today-item"><div class="t-main"><div class="t-name">' + escapeHtml(p.name) +
      ' <span style="font-weight:400;color:var(--text-2);font-size:12px;">' + escapeHtml(p.dose || '') + '</span></div>' +
      '<div class="t-meta">' + p.time + ' · ' + (p.status === 'taken' ? '已于 ' + (p.takenAt || '').slice(11) + ' 服用' : '待服用') + '</div></div>' + btn + '</div>';
  }

  /* ---------------- 渲染：药品库 ---------------- */
  function renderMedicine() {
    var kw = state.keyword.trim().toLowerCase();
    var list = state.medicines.filter(function (m) {
      if (state.filter !== 'all' && statusOf(m).key !== state.filter) return false;
      if (!kw) return true;
      var hay = (m.name + ' ' + (m.spec || '') + ' ' + (m.note || '') + ' ' + (m.dose || '')).toLowerCase();
      return hay.indexOf(kw) !== -1;
    });
    var tbody = $('#medicine-tbody');
    $('#medicine-empty').hidden = list.length !== 0;
    tbody.innerHTML = list.map(function (m) {
      var st = statusOf(m);
      var pill = '<span class="pill pill-' + st.key + '">' + st.label + '</span>';
      var daysTxt = st.key === 'expired' ? '<span class="days-expired">已过期 ' + (-st.days) + ' 天</span>'
        : '<span class="' + (st.key === 'soon' ? 'days-soon' : 'days-ok') + '">剩 ' + st.days + ' 天</span>';
      return '<tr>' +
        '<td><strong>' + escapeHtml(m.name) + '</strong></td>' +
        '<td>' + escapeHtml(m.spec || '—') + '</td>' +
        '<td>' + escapeHtml(m.dose || '—') + '<br><span style="color:var(--text-2);font-size:12px;">' + escapeHtml(m.frequency || '') + '</span></td>' +
        '<td>' + (m.times || []).map(escapeHtml).join('、') + '</td>' +
        '<td>' + fmtCN(m.expireDate) + '</td>' +
        '<td>' + daysTxt + '</td>' +
        '<td>' + pill + '</td>' +
        '<td><div class="row-actions"><button class="icon-btn" data-edit="' + m.id + '">编辑</button>' +
        '<button class="icon-btn del" data-del="' + m.id + '">删除</button></div></td>' +
        '</tr>';
    }).join('');
  }

  /* ---------------- 渲染：服药记录 ---------------- */
  function renderRecords() {
    var date = state.recordDate;
    $('#record-date').value = date;
    $('#record-day-title').textContent = date + ' ' + weekdayCN(date) + ' 服药计划';
    var plan = buildPlan(date);
    $('#record-plan').innerHTML = plan.length ? plan.map(function (p) {
      var statusPill = p.status === 'taken' ? '<span class="pill pill-taken">已服</span>'
        : (p.status === 'missed' ? '<span class="pill pill-missed">未服</span>' : '<span class="pill pill-pending">待服</span>');
      var btn = p.status === 'taken'
        ? '<button class="check-btn done undo" data-check="' + p.key + '">撤销打卡</button>'
        : '<button class="check-btn" data-check="' + p.key + '">标记已服</button>';
      return '<div class="record-item"><div class="r-main"><div class="r-name">' + escapeHtml(p.name) +
        ' <span style="font-weight:400;color:var(--text-2);font-size:12px;">' + escapeHtml(p.dose || '') + '</span></div>' +
        '<div class="r-meta">' + p.time + ' · ' + (p.status === 'taken' ? '打卡时间 ' + (p.takenAt || '').slice(11) : '尚未打卡') + '</div></div>' +
        statusPill + btn + '</div>';
    }).join('') : '<p style="color:var(--text-2);font-size:13px;">该日期没有服药计划。</p>';

    renderChart('#record-chart', adherence(7));

    // 最近打卡记录
    var hist = [];
    Object.keys(state.checkins).forEach(function (k) {
      var rec = state.checkins[k];
      var parts = k.split('|');
      hist.push({ key: k, medId: parts[0], date: parts[1], time: parts[2], status: rec.status, takenAt: rec.takenAt });
    });
    hist.sort(function (a, b) { return (b.takenAt || b.date + b.time).localeCompare(a.takenAt || a.date + a.time); });
    hist = hist.slice(0, 8);
    $('#record-history').innerHTML = hist.length ? hist.map(function (h) {
      var med = state.medicines.filter(function (m) { return m.id === h.medId; })[0];
      var name = med ? med.name : '（已删除药品）';
      var pill = h.status === 'taken' ? '<span class="pill pill-taken">已服</span>' : '<span class="pill pill-missed">未服</span>';
      return '<div class="history-item"><div class="r-main"><div class="r-name">' + escapeHtml(name) + '</div>' +
        '<div class="r-meta">' + h.date + ' ' + h.time + '</div></div>' + pill + '</div>';
    }).join('') : '<p style="color:var(--text-2);font-size:13px;">暂无打卡记录。</p>';
  }

  function renderChart(sel, data) {
    var max = 100;
    $(sel).innerHTML = data.rows.map(function (r) {
      var h = Math.round(r.rate / max * 100);
      var label = r.date.slice(5).replace('-', '/');
      return '<div class="bar-col"><div class="bar-val">' + r.rate + '%</div>' +
        '<div class="bar-track"><div class="bar-fill" style="height:' + h + '%"></div></div>' +
        '<div class="bar-label">' + label + '</div></div>';
    }).join('');
  }

  /* ---------------- 弹窗：新增 / 编辑 ---------------- */
  function openModal(med) {
    $('#modal-title').textContent = med ? '编辑药品' : '添加药品';
    $('#f-id').value = med ? med.id : '';
    $('#f-name').value = med ? med.name : '';
    $('#f-spec').value = med ? (med.spec || '') : '';
    $('#f-dose').value = med ? (med.dose || '') : '';
    $('#f-frequency').value = med ? (med.frequency || '') : '';
    $('#f-buy').value = med ? (med.buyDate || '') : todayStr();
    $('#f-expire').value = med ? (med.expireDate || '') : addDays(todayStr(), 90);
    $('#f-note').value = med ? (med.note || '') : '';
    var times = med && med.times && med.times.length ? med.times : ['08:00'];
    renderTimeChips(times);
    $('#modal-mask').hidden = false;
  }
  function closeModal() { $('#modal-mask').hidden = true; }

  function renderTimeChips(times) {
    var box = $('#f-times');
    box.innerHTML = '';
    times.forEach(function (tm) { addTimeChip(tm); });
  }
  function addTimeChip(val) {
    var box = $('#f-times');
    var chip = document.createElement('div');
    chip.className = 'time-chip';
    chip.innerHTML = '<input type="time" value="' + escapeHtml(val || '08:00') + '" />' +
      '<button type="button" title="删除该时间点">×</button>';
    chip.querySelector('button').addEventListener('click', function () { chip.remove(); });
    box.appendChild(chip);
  }
  function collectTimes() {
    return $all('#f-times input').map(function (i) { return i.value; }).filter(Boolean);
  }

  function submitForm(e) {
    e.preventDefault();
    var name = $('#f-name').value.trim();
    var expire = $('#f-expire').value;
    var times = collectTimes();
    if (!name) return toast('请填写药品名称');
    if (!expire) return toast('请选择有效期至');
    if (!times.length) return toast('请至少添加一个服药时间点');

    var id = $('#f-id').value;
    var payload = {
      name: name, spec: $('#f-spec').value.trim(), dose: $('#f-dose').value.trim(),
      frequency: $('#f-frequency').value.trim(), times: times,
      buyDate: $('#f-buy').value, expireDate: expire, note: $('#f-note').value.trim()
    };
    if (id) {
      var med = state.medicines.filter(function (m) { return m.id === id; })[0];
      if (med) Object.assign(med, payload);
      toast('药品信息已更新');
    } else {
      payload.id = uid();
      payload.createdAt = new Date().toISOString();
      state.medicines.push(payload);
      toast('药品已添加');
    }
    save();
    closeModal();
    renderAll();
  }

  /* ---------------- 视图切换 ---------------- */
  var VIEW_META = {
    dashboard: ['首页仪表盘', '查看药品到期预警与今日服药安排'],
    medicine: ['药品库', '管理药品信息、搜索与状态筛选'],
    records: ['服药记录', '每日打卡与近 7 天依从率统计'],
    about: ['系统说明', '功能、技术栈、数据与 AI 使用声明']
  };
  function switchView(view) {
    $all('.nav-item').forEach(function (b) { b.classList.toggle('active', b.dataset.view === view); });
    $all('.view').forEach(function (v) { v.classList.toggle('active', v.id === 'view-' + view); });
    $('#page-title').textContent = VIEW_META[view][0];
    $('#page-sub').textContent = VIEW_META[view][1];
    if (view === 'dashboard') renderDashboard();
    if (view === 'medicine') renderMedicine();
    if (view === 'records') renderRecords();
  }

  /* ---------------- Toast ---------------- */
  var toastTimer = null;
  function toast(msg) {
    var el = $('#toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 2200);
  }

  /* ---------------- 事件绑定 ---------------- */
  function bindEvents() {
    $all('.nav-item').forEach(function (b) {
      b.addEventListener('click', function () { switchView(b.dataset.view); });
    });
    $all('[data-goto]').forEach(function (b) {
      b.addEventListener('click', function () { switchView(b.dataset.goto); });
    });
    $('#btn-add-top').addEventListener('click', function () { openModal(null); });
    $('#btn-add-empty').addEventListener('click', function () { openModal(null); });
    $('#modal-close').addEventListener('click', closeModal);
    $('#btn-cancel').addEventListener('click', closeModal);
    $('#modal-mask').addEventListener('click', function (e) { if (e.target === $('#modal-mask')) closeModal(); });
    $('#medicine-form').addEventListener('submit', submitForm);
    $('#btn-add-time').addEventListener('click', function () { addTimeChip('08:00'); });

    $('#search-input').addEventListener('input', function (e) { state.keyword = e.target.value; renderMedicine(); });
    $all('#status-chips .chip').forEach(function (c) {
      c.addEventListener('click', function () {
        $all('#status-chips .chip').forEach(function (x) { x.classList.remove('active'); });
        c.classList.add('active');
        state.filter = c.dataset.status;
        renderMedicine();
      });
    });

    $('#record-date').addEventListener('change', function (e) { state.recordDate = e.target.value; renderRecords(); });
    $('#btn-today').addEventListener('click', function () { state.recordDate = todayStr(); renderRecords(); });

    // 事件委托：打卡 / 编辑 / 删除
    document.addEventListener('click', function (e) {
      var checkBtn = e.target.closest('[data-check]');
      if (checkBtn) { toggleCheckin(checkBtn.dataset.check); renderDashboard(); renderRecords(); return; }
      var editBtn = e.target.closest('[data-edit]');
      if (editBtn) {
        var med = state.medicines.filter(function (m) { return m.id === editBtn.dataset.edit; })[0];
        if (med) openModal(med);
        return;
      }
      var delBtn = e.target.closest('[data-del]');
      if (delBtn) {
        var m = state.medicines.filter(function (x) { return x.id === delBtn.dataset.del; })[0];
        if (m && confirm('确定删除「' + m.name + '」及其相关打卡记录吗？')) {
          state.medicines = state.medicines.filter(function (x) { return x.id !== m.id; });
          Object.keys(state.checkins).forEach(function (k) { if (k.indexOf(m.id + '|') === 0) delete state.checkins[k]; });
          save(); renderAll(); toast('已删除');
        }
      }
    });

    $('#btn-seed').addEventListener('click', function () {
      if (confirm('将用演示数据覆盖当前全部数据，确定继续吗？')) { seedData(); renderAll(); toast('已恢复演示数据'); }
    });
    $('#btn-clear').addEventListener('click', function () {
      if (confirm('确定清空全部药品与打卡数据吗？此操作不可恢复。')) {
        state.medicines = []; state.checkins = {}; save(); renderAll(); toast('已清空数据');
      }
    });
  }

  function renderAll() { renderDashboard(); renderMedicine(); renderRecords(); }

  /* ---------------- 初始化 ---------------- */
  function init() {
    $('#today-label').textContent = todayStr() + ' ' + weekdayCN(todayStr());
    load();
    if (!localStorage.getItem(SEED_FLAG) || state.medicines.length === 0) {
      seedData();
    }
    bindEvents();
    renderAll();
  }
  document.addEventListener('DOMContentLoaded', init);
})();
