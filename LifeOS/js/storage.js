/**
 * storage.js — 本地存储封装
 * 数据集合：tasks / goals / habits / habitLogs / focusSessions / settings / profile
 */
(function () {
  'use strict';
  var NS = (window.LifeOS = window.LifeOS || {});

  const Storage = {
    get(key, fallback = null) {
      try {
        const raw = localStorage.getItem(`lifeos:${key}`);
        return raw === null ? fallback : JSON.parse(raw);
      } catch (err) {
        console.warn('[Storage.get]', key, err);
        return fallback;
      }
    },

    set(key, value) {
      try {
        localStorage.setItem(`lifeos:${key}`, JSON.stringify(value));
        return true;
      } catch (err) {
        console.warn('[Storage.set]', key, err);
        return false;
      }
    },

    remove(key) { localStorage.removeItem(`lifeos:${key}`); },

    clearAll() {
      Object.keys(localStorage)
        .filter((k) => k.startsWith('lifeos:'))
        .forEach((k) => localStorage.removeItem(k));
    }
  };

  const KEYS = {
    TASKS: 'tasks',
    GOALS: 'goals',
    HABITS: 'habits',
    HABIT_LOGS: 'habitLogs',
    FOCUS_SESSIONS: 'focusSessions',
    SETTINGS: 'settings',
    PROFILE: 'profile',
    SEEDED: 'seeded'
  };

  NS.storage = { Storage, KEYS };
})();
