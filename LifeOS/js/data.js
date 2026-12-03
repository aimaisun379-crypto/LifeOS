/**
 * data.js — 统一数据访问接口
 * 所有写操作经此发出变更事件，页面订阅后重绘。
 */
(function () {
  'use strict';
  var NS = (window.LifeOS = window.LifeOS || {});
  const { Storage, KEYS } = NS.storage;

  const listeners = new Set();

  function emit(type) {
    listeners.forEach((fn) => fn({ type }));
  }

  /** 本地日期，避免 UTC 换算在凌晨 0–8 点把完成日期记成前一天 */
  function localDate() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  const Data = {
    profile: () => Storage.get(KEYS.PROFILE, { name: '用户', initials: 'U', bio: '' }),
    settings: () => Storage.get(KEYS.SETTINGS, { theme: 'light', accent: 'violet', defaultRange: 7 }),
    goals: () => Storage.get(KEYS.GOALS, []),
    tasks: () => Storage.get(KEYS.TASKS, []),
    habits: () => Storage.get(KEYS.HABITS, []),
    habitLogs: () => Storage.get(KEYS.HABIT_LOGS, []),
    focusSessions: () => Storage.get(KEYS.FOCUS_SESSIONS, []),
    stages: () => Storage.get('goalStages', {}),

    saveProfile(v) {
      const { avatarColor, ...rest } = v || {};
      Storage.set(KEYS.PROFILE, { ...rest, initials: 'U' });
      emit(KEYS.PROFILE);
    },
    saveSettings(v) { Storage.set(KEYS.SETTINGS, v); emit(KEYS.SETTINGS); },
    saveGoals(v) { Storage.set(KEYS.GOALS, v); emit(KEYS.GOALS); },
    saveTasks(v) { Storage.set(KEYS.TASKS, v); emit(KEYS.TASKS); },
    saveHabits(v) { Storage.set(KEYS.HABITS, v); emit(KEYS.HABITS); },
    saveHabitLogs(v) { Storage.set(KEYS.HABIT_LOGS, v); emit(KEYS.HABIT_LOGS); },
    saveFocusSessions(v) { Storage.set(KEYS.FOCUS_SESSIONS, v); emit(KEYS.FOCUS_SESSIONS); },
    saveStages(v) { Storage.set('goalStages', v); emit('goalStages'); },

    getTask(id) { return this.tasks().find((t) => t.id === id) || null; },
    getGoal(id) { return this.goals().find((g) => g.id === id) || null; },
    getHabit(id) { return this.habits().find((h) => h.id === id) || null; },

    addTask(task) {
      const tasks = this.tasks();
      tasks.unshift(task);
      this.saveTasks(tasks);
      return task;
    },

    updateTask(id, patch) {
      const next = { ...patch };
      if ('status' in next) {
        if (next.status === 'completed' && !next.completedAt) next.completedAt = localDate();
        if (next.status !== 'completed') next.completedAt = null;
      }
      const tasks = this.tasks().map((t) => (t.id === id ? { ...t, ...next } : t));
      this.saveTasks(tasks);
      return tasks.find((t) => t.id === id);
    },

    /** 批量更新任务状态：一次写入、一次事件，供草稿勾选保存使用 */
    updateTasks(patches) {
      const map = new Map(patches.map((p) => [p.id, p.patch]));
      const tasks = this.tasks().map((t) => {
        const next = map.get(t.id);
        if (!next) return t;
        const merged = { ...next };
        if ('status' in merged) {
          if (merged.status === 'completed' && !merged.completedAt) merged.completedAt = localDate();
          if (merged.status !== 'completed') merged.completedAt = null;
        }
        return { ...t, ...merged };
      });
      this.saveTasks(tasks);
    },

    deleteTask(id) {
      this.saveTasks(this.tasks().filter((t) => t.id !== id));
    },

    toggleTask(id) {
      const t = this.getTask(id);
      if (!t) return null;
      const done = t.status === 'completed';
      return this.updateTask(id, {
        status: done ? 'todo' : 'completed',
        completedAt: done ? null : localDate()
      });
    },

    addGoal(goal) {
      const goals = this.goals();
      goals.unshift(goal);
      this.saveGoals(goals);
      const stages = this.stages();
      stages[goal.id] = goal.stages || [];
      this.saveStages(stages);
      return goal;
    },

    updateGoal(id, patch) {
      this.saveGoals(this.goals().map((g) => (g.id === id ? { ...g, ...patch } : g)));
    },

    deleteGoal(id) {
      this.saveGoals(this.goals().filter((g) => g.id !== id));
      this.saveTasks(this.tasks().map((t) => (t.goalId === id ? { ...t, goalId: null } : t)));
      const stages = this.stages();
      delete stages[id];
      this.saveStages(stages);
    },

    /** 删除目标时连带删除它的关联任务 */
    deleteGoalWithTasks(id) {
      this.saveGoals(this.goals().filter((g) => g.id !== id));
      this.saveTasks(this.tasks().filter((t) => t.goalId !== id));
      const stages = this.stages();
      delete stages[id];
      this.saveStages(stages);
    },

    tasksByGoal(id) {
      return this.tasks().filter((t) => t.goalId === id);
    },

    addHabit(habit) {
      const habits = this.habits();
      habits.unshift(habit);
      this.saveHabits(habits);
      return habit;
    },

    updateHabit(id, patch) {
      this.saveHabits(this.habits().map((h) => (h.id === id ? { ...h, ...patch } : h)));
    },

    deleteHabit(id) {
      this.saveHabits(this.habits().filter((h) => h.id !== id));
      this.saveHabitLogs(this.habitLogs().filter((l) => l.habitId !== id));
    },

    toggleHabit(habitId, date) {
      const logs = this.habitLogs();
      const idx = logs.findIndex((l) => l.habitId === habitId && l.date === date);
      if (idx > -1) {
        logs.splice(idx, 1);
        this.saveHabitLogs(logs);
        return false;
      }
      logs.push({ id: `hl_${habitId}_${date}`, habitId, date, completed: true });
      this.saveHabitLogs(logs);
      return true;
    },

    addFocusSession(session) {
      const sessions = this.focusSessions();
      sessions.unshift(session);
      this.saveFocusSessions(sessions);
      return session;
    },

    exportAll() {
      const out = {};
      Object.values(KEYS).concat(['goalStages']).forEach((k) => { out[k] = Storage.get(k); });
      return JSON.stringify({ app: 'LifeOS', version: 1, exportedAt: new Date().toISOString(), data: out }, null, 2);
    },

    importAll(json) {
      const parsed = JSON.parse(json);
      if (!parsed || parsed.app !== 'LifeOS' || !parsed.data) throw new Error('不是有效的 LifeOS 数据文件');
      Object.entries(parsed.data).forEach(([k, v]) => Storage.set(k, v));
      emit('import');
    },

    /**
     * 清空全部业务数据（任务/目标/习惯/打卡/专注/阶段），保留外观与偏好设置。
     * 同时把 seeded 置为 true，否则下次启动 seedIfEmpty 会把演示数据重新灌回来。
     */
    clearBusinessData() {
      [KEYS.TASKS, KEYS.GOALS, KEYS.HABITS, KEYS.HABIT_LOGS, KEYS.FOCUS_SESSIONS].forEach((k) => Storage.set(k, []));
      Storage.set('goalStages', {});
      Storage.set(KEYS.SEEDED, true);
      emit('clear');
    }
  };

  function uid(prefix) {
    return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  }

  NS.data = { subscribe, Data, uid };
})();
