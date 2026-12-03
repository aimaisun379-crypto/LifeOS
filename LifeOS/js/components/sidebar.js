/**
 * sidebar.js — 公共侧边栏
 * 主导航：Overview / Tasks / Goals / Habits / Analytics
 * 底部：Settings + 用户信息
 */
(function () {
  'use strict';
  var NS = (window.LifeOS = window.LifeOS || {});
  const { Data } = NS.data;

  const ICONS = {
    overview: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    tasks: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/>',
    goals: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    habits: '<path d="M12 3l2.4 5 5.6.8-4 4 .9 5.6L12 16l-4.9 2.4.9-5.6-4-4 5.6-.8z"/>',
    analytics: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 00-1.9-.3 1.7 1.7 0 00-1 1.6V21h-4v-.1a1.7 1.7 0 00-1-1.6 1.7 1.7 0 00-1.9.3l-.1.1L4.2 17l.1-.1a1.7 1.7 0 00.3-1.9 1.7 1.7 0 00-1.6-1H3v-4h.1a1.7 1.7 0 001.6-1 1.7 1.7 0 00-.3-1.9L4.2 7 7 4.2l.1.1a1.7 1.7 0 001.9.3A1.7 1.7 0 0010 3V3h4v.1a1.7 1.7 0 001 1.6 1.7 1.7 0 001.9-.3l.1-.1L19.8 7l-.1.1a1.7 1.7 0 00-.3 1.9 1.7 1.7 0 001.6 1H21v4h-.1a1.7 1.7 0 00-1.5 1z"/>'
  };

  const NAV = [
    { key: 'overview', label: 'Overview', zh: '总览', file: 'index.html' },
    { key: 'tasks', label: 'Tasks', zh: '任务', file: 'pages/tasks.html' },
    { key: 'goals', label: 'Goals', zh: '目标', file: 'pages/goals.html' },
    { key: 'habits', label: 'Habits', zh: '习惯', file: 'pages/habits.html' },
    { key: 'analytics', label: 'Analytics', zh: '分析', file: 'pages/analytics.html' }
  ];

  function currentKey() {
    const file = location.pathname.split('/').pop() || 'index.html';
    const map = { 'index.html': 'overview', 'tasks.html': 'tasks', 'goals.html': 'goals', 'habits.html': 'habits', 'analytics.html': 'analytics', 'settings.html': 'settings' };
    return map[file] || 'overview';
  }

  function href(file) {
    return location.pathname.includes('/pages/') ? (file.startsWith('pages/') ? file.slice(6) : '../index.html') : file;
  }

  function renderSidebar() {
    const active = currentKey();
    const profile = Data.profile();

    const main = NAV.map((item) => `
      <a class="nav-item ${active === item.key ? 'active' : ''}" href="${href(item.file)}">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[item.key]}</svg>
        <span>${item.label}<span class="tiny muted" style="margin-left:6px">${item.zh}</span></span>
      </a>`).join('');

    const host = document.getElementById('sidebar-root');
    if (!host) return;

    host.innerHTML = `
      <aside class="sidebar">
        <a class="brand" href="${href('index.html')}">
          <div class="brand-mark">L</div>
          <div><div class="brand-name">LifeOS</div><div class="brand-sub">ORGANIZE YOUR LIFE</div></div>
        </a>
        <div class="nav-caption">Workspace</div>
        <nav class="nav-list">${main}</nav>
        <div class="sidebar-bottom">
          <div class="nav-caption" style="padding-top:8px">System</div>
          <nav class="nav-list">
            <a class="nav-item ${active === 'settings' ? 'active' : ''}" href="${href('pages/settings.html')}">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS.settings}</svg>
              <span>Settings<span class="tiny muted" style="margin-left:6px">设置</span></span>
            </a>
          </nav>
          <div class="user-chip">
            <div class="avatar" style="width:34px;height:34px;font-size:12px">${profile.initials || 'U'}</div>
            <div style="min-width:0"><div class="user-name">${profile.name || '用户'}</div><div class="user-role">${profile.role || '个人用户'}</div></div>
          </div>
        </div>
      </aside>`;
  }

  NS.sidebar = { renderSidebar };
})();
