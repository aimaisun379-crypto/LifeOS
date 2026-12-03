/**
 * focus-timer.js — 全局专注浮层
 * 基于结束时间戳计算剩余，避免标签页休眠造成偏差。
 * 支持开始/暂停/继续/提前结束、专注与休息模式、轮次显示。
 */
(function () {
  'use strict';
  var NS = (window.LifeOS = window.LifeOS || {});
  const { Data, uid } = NS.data;
  const { isoDate } = NS.analytics;
  const { toast } = NS.toast;

  const state = {
    mode: 'focus',
    running: false,
    totalMs: 25 * 60 * 1000,
    remainMs: 25 * 60 * 1000,
    endAt: 0,
    timer: null,
    round: 1,
    taskId: null,
    elapsedMs: 0
  };

  function fmt(ms) {
    const s = Math.max(0, Math.ceil(ms / 1000));
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }

  function settings() {
    const s = Data.settings();
    return {
      focus: (Number(s.focusMinutes) || 25) * 60000,
      break: (Number(s.breakMinutes) || 5) * 60000
    };
  }

  function panelHtml() {
    const cfg = settings();
    const tasks = Data.tasks().filter((t) => t.status !== 'completed' && t.status !== 'archived');
    return `
      <div class="focus-panel" role="dialog" aria-modal="true" aria-label="专注计时器">
        <div class="row-between">
          <div style="text-align:left">
            <div class="tiny muted" style="letter-spacing:.14em">FOCUS SESSION</div>
            <div style="font-weight:650;font-size:16px">专注中心</div>
          </div>
          <button class="icon-btn" data-close aria-label="关闭" type="button">×</button>
        </div>
        <div class="focus-task" data-task-name>未选择任务</div>
        <div class="focus-ring">
          <svg viewBox="0 0 220 220">
            <circle class="track" cx="110" cy="110" r="98"/>
            <circle class="bar" cx="110" cy="110" r="98" stroke-dasharray="616" stroke-dashoffset="0"/>
          </svg>
          <div>
            <div class="focus-time" data-time>25:00</div>
            <div class="focus-mode" data-mode>专注模式 · 25 分钟</div>
          </div>
        </div>
        <div class="focus-round" data-round>第 1 轮 · 专注 25 / 休息 5</div>
        <div class="focus-custom">
          <label>自定义时长（分钟）</label>
          <div class="focus-custom-row">
            <span>专注</span><input class="input" type="number" min="1" max="180" data-focus-min value="${Math.round(cfg.focus / 60000)}">
            <span>休息</span><input class="input" type="number" min="1" max="60" data-break-min value="${Math.round(cfg.break / 60000)}">
            <button class="btn btn-sm" data-apply-duration type="button">应用</button>
          </div>
        </div>
        <div style="margin-top:12px">
          <select class="select" data-task>
            <option value="">不关联任务（自由专注）</option>
            ${tasks.map((t) => `<option value="${t.id}">${t.title}</option>`).join('')}
          </select>
        </div>
        <div class="segmented" style="margin-top:10px;display:flex">
          <button class="active" data-mode-btn="focus" style="flex:1" type="button">专注模式</button>
          <button data-mode-btn="break" style="flex:1" type="button">休息模式</button>
        </div>
        <div class="focus-actions">
          <button class="btn btn-primary" data-toggle type="button">开始</button>
          <button class="btn" data-reset type="button">重置</button>
          <button class="btn btn-ghost" data-finish type="button">结束</button>
        </div>
        <div class="tiny muted" style="margin-top:14px">结束后按实际时长写入专注记录，Dashboard 与 Analytics 自动更新。</div>
      </div>`;
  }

  function paint(root) {
    const time = root.querySelector('[data-time]');
    if (!time) return;
    time.textContent = fmt(state.remainMs);
    const bar = root.querySelector('.bar');
    bar.setAttribute('stroke-dashoffset', String(616 * (1 - state.remainMs / state.totalMs)));
    const cfg = settings();
    root.querySelector('[data-mode]').textContent = state.mode === 'focus'
      ? `专注模式 · ${cfg.focus / 60000} 分钟`
      : `休息模式 · ${cfg.break / 60000} 分钟`;
    root.querySelector('[data-round]').textContent = `第 ${state.round} 轮 · 专注 ${cfg.focus / 60000} / 休息 ${cfg.break / 60000}`;
    root.querySelector('[data-toggle]').textContent = state.running ? '暂停' : (state.remainMs < state.totalMs ? '继续' : '开始');
  }

  function saveSession(minutes) {
    if (minutes <= 0) return;
    const task = state.taskId ? Data.getTask(state.taskId) : null;
    Data.addFocusSession({
      id: uid('fs'),
      taskId: state.taskId || null,
      duration: minutes,
      category: task ? task.category : '工作',
      startTime: Date.now() - state.elapsedMs,
      date: isoDate(new Date())
    });
    toast(`已记录 ${minutes} 分钟专注，统计已更新`);
    window.dispatchEvent(new CustomEvent('lifeos:data-changed'));
  }

  function stop(root, record = false) {
    clearInterval(state.timer);
    state.timer = null;
    if (record && state.mode === 'focus') {
      saveSession(Math.max(1, Math.round(state.elapsedMs / 60000)));
    }
    state.running = false;
    state.elapsedMs = 0;
    const cfg = settings();
    state.totalMs = state.mode === 'focus' ? cfg.focus : cfg.break;
    state.remainMs = state.totalMs;
    paint(root);
  }

  function tick(root) {
    if (!state.running) return;
    const remain = state.endAt - Date.now();
    state.elapsedMs = state.totalMs - Math.max(0, remain);
    state.remainMs = Math.max(0, remain);
    paint(root);
    if (remain <= 0) {
      const wasFocus = state.mode === 'focus';
      if (wasFocus) {
        saveSession(Math.max(1, Math.round(state.totalMs / 60000)));
        state.round += 1;
        state.mode = 'break';
        const cfg = settings();
        state.totalMs = cfg.break;
        state.remainMs = cfg.break;
        root.querySelectorAll('[data-mode-btn]').forEach((b) => b.classList.toggle('active', b.dataset.modeBtn === 'break'));
        toast('本轮专注完成，进入休息', 'info');
      } else {
        state.mode = 'focus';
        const cfg = settings();
        state.totalMs = cfg.focus;
        state.remainMs = cfg.focus;
        root.querySelectorAll('[data-mode-btn]').forEach((b) => b.classList.toggle('active', b.dataset.modeBtn === 'focus'));
        toast('休息结束，准备下一轮专注', 'info');
      }
      state.running = false;
      clearInterval(state.timer);
      state.timer = null;
      state.elapsedMs = 0;
      paint(root);
    }
  }

  function openFocusTimer(taskId = null) {
    document.querySelector('.focus-overlay')?.remove();
    const cfg = settings();
    state.mode = 'focus';
    state.totalMs = cfg.focus;
    state.remainMs = cfg.focus;
    state.running = false;
    state.elapsedMs = 0;
    state.taskId = taskId;

    const overlay = document.createElement('div');
    overlay.className = 'focus-overlay';
    overlay.innerHTML = panelHtml();
    document.body.appendChild(overlay);

    const select = overlay.querySelector('[data-task]');
    if (taskId) select.value = taskId;
    const updateName = () => {
      const t = state.taskId ? Data.getTask(state.taskId) : null;
      overlay.querySelector('[data-task-name]').textContent = t ? `当前任务：${t.title}` : '自由专注';
    };
    updateName();

    overlay.addEventListener('click', (e) => {
      if (e.target === overlay || e.target.closest('[data-close]')) {
        clearInterval(state.timer);
        state.timer = null;
        state.running = false;
        overlay.remove();
        return;
      }

      const modeBtn = e.target.closest('[data-mode-btn]');
      if (modeBtn) {
        clearInterval(state.timer);
        state.timer = null;
        state.running = false;
        state.elapsedMs = 0;
        state.mode = modeBtn.dataset.modeBtn;
        const c = settings();
        state.totalMs = state.mode === 'focus' ? c.focus : c.break;
        state.remainMs = state.totalMs;
        overlay.querySelectorAll('[data-mode-btn]').forEach((b) => b.classList.toggle('active', b === modeBtn));
        paint(overlay);
        return;
      }

      if (e.target.closest('[data-toggle]')) {
        state.taskId = select.value || null;
        updateName();
        if (state.running) {
          state.remainMs = Math.max(0, state.endAt - Date.now());
          state.elapsedMs = state.totalMs - state.remainMs;
          state.running = false;
          clearInterval(state.timer);
          state.timer = null;
        } else {
          state.endAt = Date.now() + state.remainMs;
          state.running = true;
          state.timer = setInterval(() => tick(overlay), 250);
        }
        paint(overlay);
        return;
      }

      if (e.target.closest('[data-apply-duration]')) {
        const s = Data.settings();
        let fm = parseInt(overlay.querySelector('[data-focus-min]').value, 10);
        let bm = parseInt(overlay.querySelector('[data-break-min]').value, 10);
        fm = Number.isFinite(fm) ? Math.min(180, Math.max(1, fm)) : 25;
        bm = Number.isFinite(bm) ? Math.min(60, Math.max(1, bm)) : 5;
        s.focusMinutes = fm; s.breakMinutes = bm;
        Data.saveSettings(s);
        overlay.querySelector('[data-focus-min]').value = fm;
        overlay.querySelector('[data-break-min]').value = bm;
        state.running = false;
        clearInterval(state.timer);
        state.timer = null;
        state.elapsedMs = 0;
        state.totalMs = state.mode === 'focus' ? fm * 60000 : bm * 60000;
        state.remainMs = state.totalMs;
        paint(overlay);
        toast(`时长已更新：专注 ${fm} 分钟 / 休息 ${bm} 分钟`, 'success');
        return;
      }

      if (e.target.closest('[data-reset]')) {
        state.running = false;
        clearInterval(state.timer);
        state.timer = null;
        state.elapsedMs = 0;
        state.remainMs = state.totalMs;
        paint(overlay);
        toast('计时器已重置', 'info');
        return;
      }

      if (e.target.closest('[data-finish]')) {
        stop(overlay, true);
        toast('专注已结束', 'info');
      }
    });

    select.addEventListener('change', () => { state.taskId = select.value || null; updateName(); });
    paint(overlay);
  }

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const overlay = document.querySelector('.focus-overlay');
    if (!overlay || document.querySelector('.modal-mask')) return;
    e.preventDefault();
    clearInterval(state.timer);
    state.timer = null;
    state.running = false;
    overlay.remove();
  });

  NS.focusTimer = { openFocusTimer };
})();
