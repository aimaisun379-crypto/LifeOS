/**
 * app.js — 应用入口
 * 初始化数据、注入导航与顶栏、绑定全局交互。
 */
(function () {
  'use strict';
  var NS = (window.LifeOS = window.LifeOS || {});
  const { seedIfEmpty, resetDemoData } = NS.seed;
  const { Data, subscribe } = NS.data;
  const { renderSidebar } = NS.sidebar;
  const { openFocusTimer } = NS.focusTimer;
  const { toast } = NS.toast;
  const { confirmDialog } = NS.modal;
  const { notifications } = NS.analytics;

  const ACCENTS = new Set(['violet', 'ocean', 'forest', 'sunset']);

  /** 统一应用深浅模式与主题色，保证所有页面启动口径一致 */
  function applyAppearance() {
    const s = Data.settings();
    document.documentElement.setAttribute('data-theme', s.theme === 'dark' ? 'dark' : 'light');
    document.documentElement.setAttribute('data-accent', ACCENTS.has(s.accent) ? s.accent : 'violet');
  }

  function crumb() {
    const map = {
      'index.html': 'Overview',
      'tasks.html': 'Tasks',
      'goals.html': 'Goals',
      'habits.html': 'Habits',
      'analytics.html': 'Analytics',
      'settings.html': 'Settings'
    };
    return map[location.pathname.split('/').pop() || 'index.html'] || 'Overview';
  }

  function renderNotifyPanel(panel) {
    const n = notifications();
    const base = location.pathname.includes('/pages/') ? '' : 'pages/';
    const section = (title, count, rows, moreHref) => `
      <div class="notify-section">
        <div class="notify-section-head"><span>${title} · ${count}</span><a href="${moreHref}">查看 →</a></div>
        ${rows || '<div class="notify-empty">暂无</div>'}
      </div>`;
    panel.innerHTML = `
      <div class="notify-head"><strong>通知中心</strong><span class="tiny muted">${n.count} 项待处理</span></div>
      <div class="notify-scroll">
        ${section('逾期任务', n.overdue.length,
          n.overdue.slice(0, 4).map((t) => `<a class="notify-item" href="${base}tasks.html"><span class="badge high">高</span><span style="flex:1">${t.title}</span><span class="tiny muted">${t.dueDate}</span></a>`).join(''), `${base}tasks.html`)}
        ${section('今日未打卡', n.habits.length,
          n.habits.slice(0, 4).map((h) => `<a class="notify-item" href="${base}habits.html"><span class="badge medium">习惯</span><span style="flex:1">${h.name}</span><span class="tiny muted">${h.target || ''}</span></a>`).join(''), `${base}habits.html`)}
        ${section('临近截止目标', n.soon.length,
          n.soon.slice(0, 3).map((g) => `<a class="notify-item" href="${base}goals.html"><span class="badge low">目标</span><span style="flex:1">${g.title}</span><span class="tiny muted">剩余 ${g.left} 天</span></a>`).join(''), `${base}goals.html`)}
      </div>`;
  }

  function renderTopbar() {
    const host = document.getElementById('topbar-root');
    if (!host) return;
    const d = new Date();
    const week = ['日', '一', '二', '三', '四', '五', '六'][d.getDay()];
    const profile = Data.profile();
    const dark = Data.settings().theme === 'dark';
    const pending = notifications().count;

    host.innerHTML = `
      <header class="topbar">
        <div class="crumb">LifeOS&nbsp; / &nbsp;<strong>${crumb()}</strong></div>
        <div class="topbar-spacer"></div>
        <span class="top-date">${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 · 星期${week}</span>
        <button class="icon-btn" id="focus-global" title="专注计时" aria-label="专注计时">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
        </button>
        <button class="icon-btn" id="theme-toggle" title="切换主题" aria-label="切换主题">
          ${dark
            ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>'
            : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M20 14.5A8.5 8.5 0 019.5 4a8.5 8.5 0 1010.5 10.5z"/></svg>'}
        </button>
        <div class="notify-wrap">
          <button class="icon-btn" id="notifications" title="通知" aria-label="通知">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 10-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg>
            ${pending ? '<span class="dot-badge"></span>' : ''}
          </button>
          <div class="notify-popover hidden" id="notify-panel"></div>
        </div>
        <div class="avatar" title="${profile.name}">${profile.initials || 'U'}</div>
      </header>`;

    host.querySelector('#theme-toggle').addEventListener('click', () => {
      const s = Data.settings();
      s.theme = s.theme === 'dark' ? 'light' : 'dark';
      Data.saveSettings(s);
      applyAppearance();
      renderTopbar();
      toast(`已切换到${s.theme === 'dark' ? '深色' : '浅色'}模式`, 'info');
    });

    const panel = host.querySelector('#notify-panel');
    host.querySelector('#notifications').addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = panel.classList.contains('hidden');
      document.querySelectorAll('.notify-popover').forEach((p) => p.classList.add('hidden'));
      if (willOpen) { renderNotifyPanel(panel); panel.classList.remove('hidden'); }
    });

    host.querySelector('#focus-global').addEventListener('click', () => openFocusTimer());
  }

  function bindGlobal() {
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.notify-wrap')) {
        document.querySelectorAll('.notify-popover').forEach((p) => p.classList.add('hidden'));
      }
    });
    window.addEventListener('lifeos:data-changed', () => {
      const btn = document.getElementById('notifications');
      if (!btn) return;
      const dot = btn.querySelector('.dot-badge');
      if (notifications().count && !dot) btn.insertAdjacentHTML('beforeend', '<span class="dot-badge"></span>');
      if (!notifications().count && dot) dot.remove();
    });
    document.getElementById('reset-demo')?.addEventListener('click', () => {
      confirmDialog('这会清空当前所有数据并恢复初始演示数据，确定继续吗？', () => {
        resetDemoData();
        window.dispatchEvent(new CustomEvent('lifeos:data-changed'));
        toast('演示数据已恢复');
      }, '重置演示数据');
    });
  }

  /** 统一头像为默认 U，并清理旧头像颜色字段；只迁移旧默认用户名 */
  function migrateProfile() {
    const p = Data.profile();
    if (!p) return;
    const oldDefault = p.name === '嘉晗' && p.initials === '嘉';
    const needsCleanup = oldDefault || p.initials !== 'U' || Object.prototype.hasOwnProperty.call(p, 'avatarColor');
    if (!needsCleanup) return;
    const { avatarColor, ...rest } = p;
    Data.saveProfile({
      ...rest,
      name: oldDefault ? '用户' : (p.name || '用户'),
      role: oldDefault ? '个人用户' : (p.role || '个人用户'),
      initials: 'U'
    });
  }

  function boot() {
    seedIfEmpty();
    migrateProfile();
    applyAppearance();
    renderSidebar();
    renderTopbar();
    bindGlobal();
    subscribe(() => window.dispatchEvent(new CustomEvent('lifeos:data-changed')));
    document.dispatchEvent(new CustomEvent('lifeos:ready'));
  }

  // 模块脚本在 readyState=interactive 时求值，延后到下一轮任务，
  // 保证各页面已注册 lifeos:ready 监听。
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(boot, 0));
  } else {
    setTimeout(boot, 0);
  }

  NS.app = { applyAppearance };
})();
