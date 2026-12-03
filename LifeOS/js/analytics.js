/**
 * analytics.js — 所有统计在此由原始记录动态计算
 * Dashboard 与 Analytics 共用这里的函数，保证结果一致。
 */
(function () {
  'use strict';
  var NS = (window.LifeOS = window.LifeOS || {});
  const { Data } = NS.data;

  function isoDate(date) {
    const d = new Date(date);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function today() { return isoDate(new Date()); }

  function shiftDate(dateStr, delta) {
    const d = new Date(`${dateStr}T12:00:00`);
    d.setDate(d.getDate() + delta);
    return isoDate(d);
  }

  function daysBetween(a, b) {
    return Math.round((new Date(`${b}T12:00:00`) - new Date(`${a}T12:00:00`)) / 86400000);
  }

  /** 每周起始日由设置项决定：Monday（默认）或 Sunday */
  function weekOffset() {
    return Data.settings().weekStart === 'Sunday' ? 1 : 0;
  }

  function startOfWeek(dateStr = today()) {
    const d = new Date(`${dateStr}T12:00:00`);
    const offset = weekOffset() === 1 ? d.getDay() : (d.getDay() + 6) % 7;
    return shiftDate(dateStr, -offset);
  }

  function endOfWeek(dateStr = today()) {
    return shiftDate(startOfWeek(dateStr), 6);
  }

  /** 时间范围：7 / 30 / 'all' */
  function rangeStart(range = 7) {
    if (range === 'all') {
      const tasks = Data.tasks();
      const sessions = Data.focusSessions();
      const dates = [
        ...tasks.map((t) => t.createdAt),
        ...tasks.map((t) => t.dueDate),
        ...sessions.map((s) => s.date),
        shiftDate(today(), -29)
      ]
        .filter(Boolean)
        .map((d) => String(d).slice(0, 10))
        .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
        .sort();
      return dates[0] || shiftDate(today(), -29);
    }
    return shiftDate(today(), -(Number(range) - 1));
  }

  /** 区间实际天数：'all' 按最早一条记录算，最长 90 天，避免图表被拉成一万根柱子 */
  function rangeDays(range = 7) {
    if (range !== 'all') return Number(range);
    const span = daysBetween(rangeStart('all'), today()) + 1;
    return Math.min(90, Math.max(7, Number.isFinite(span) ? span : 7));
  }

  function inRange(date, range = 7) {
    if (!date) return false;
    const start = rangeStart(range);
    return String(date).slice(0, 10) >= start && String(date).slice(0, 10) <= today();
  }

  /** 目标进度 = 已完成关联任务数 / 关联任务总数 */
  function goalProgress(goalId) {
    if (!goalId) return { done: 0, total: 0, percent: 0 };
    const tasks = Data.tasks().filter((t) => t.goalId === goalId && t.status !== 'archived');
    const done = tasks.filter((t) => t.status === 'completed').length;
    return { done, total: tasks.length, percent: tasks.length ? Math.round((done / tasks.length) * 1000) / 10 : 0 };
  }

  function goalSummary() {
    const goals = Data.goals();
    const active = goals.filter((g) => g.status === 'active').length;
    const completed = goals.filter((g) => g.status === 'completed').length;
    const rates = goals.map((g) => goalProgress(g.id).percent);
    return { active, completed, average: rates.length ? Math.round(rates.reduce((a, b) => a + b, 0) / rates.length) : 0 };
  }

  /** Dashboard 四张统计卡 */
  function todayStats() {
    const t = today();
    const tasks = Data.tasks().filter((x) => x.dueDate === t && x.status !== 'archived');
    const done = tasks.filter((x) => x.status === 'completed').length;
    const logs = Data.habitLogs().filter((l) => l.date === t);
    const habitTotal = Data.habits().length;
    const focusMinutes = Data.focusSessions().filter((s) => s.date === t).reduce((sum, s) => sum + s.duration, 0);
    return {
      taskTotal: tasks.length,
      taskDone: done,
      habitDone: logs.length,
      habitTotal,
      habitRate: habitTotal ? Math.round((logs.length / habitTotal) * 100) : 0,
      focusMinutes
    };
  }

  function taskStats() {
    const tasks = Data.tasks().filter((t) => t.status !== 'archived');
    return {
      total: tasks.length,
      pending: tasks.filter((t) => t.status === 'todo' || t.status === 'in_progress').length,
      completed: tasks.filter((t) => t.status === 'completed').length
    };
  }

  /**
   * 统一任务排序：未完成永远在前，已归档永远在后。
   * mode: smart（默认：逾期→优先级→截止日期）/ due / priority / created
   * desc 只反转组内的主排序键，不改变"未完成在前"的分组顺序。
   */
  function sortTasks(list, mode = 'smart', desc = false) {
    const rank = { high: 0, medium: 1, low: 2 };
    const priority = (t) => rank[t.priority] ?? 3;
    const group = (t) => (t.status === 'completed' ? 1 : t.status === 'archived' ? 2 : 0);
    const date = (v) => v || '';
    const t = today();
    return [...list].sort((a, b) => {
      const ga = group(a), gb = group(b);
      if (ga !== gb) return ga - gb;

      let cmp = 0;
      if (mode === 'due') {
        cmp = date(a.dueDate).localeCompare(date(b.dueDate)) || priority(a) - priority(b);
      } else if (mode === 'priority') {
        cmp = priority(a) - priority(b) || date(a.dueDate).localeCompare(date(b.dueDate));
      } else if (mode === 'created') {
        cmp = date(a.createdAt).localeCompare(date(b.createdAt)) || date(a.dueDate).localeCompare(date(b.dueDate));
      } else if (ga === 1) {
        cmp = date(b.completedAt).localeCompare(date(a.completedAt));
      } else if (ga === 2) {
        cmp = date(a.dueDate).localeCompare(date(b.dueDate));
      } else {
        const oa = a.dueDate && a.dueDate < t ? 0 : 1;
        const ob = b.dueDate && b.dueDate < t ? 0 : 1;
        cmp = oa - ob || priority(a) - priority(b) || date(a.dueDate).localeCompare(date(b.dueDate)) || date(a.createdAt).localeCompare(date(b.createdAt));
      }
      if (cmp === 0) cmp = (a.title || '').localeCompare(b.title || '');
      return desc ? -cmp : cmp;
    });
  }

  /** 任务趋势：计划 vs 完成 */
  function taskTrend(days) {
    const out = [];
    for (let i = days - 1; i >= 0; i--) {
      const date = shiftDate(today(), -i);
      const completed = Data.tasks().filter((t) => t.completedAt === date).length;
      const planned = Data.tasks().filter((t) => t.dueDate === date).length;
      out.push({ date, completed, planned });
    }
    return out;
  }

  function habitStreak(habitId) {
    const dates = new Set(Data.habitLogs().filter((l) => l.habitId === habitId).map((l) => l.date));
    let streak = 0;
    let cursor = dates.has(today()) ? today() : shiftDate(today(), -1);
    while (dates.has(cursor)) {
      streak += 1;
      cursor = shiftDate(cursor, -1);
    }
    return streak;
  }

  function habitRate(habitId, days = 7) {
    const dates = new Set(Data.habitLogs().filter((l) => l.habitId === habitId).map((l) => l.date));
    let done = 0;
    for (let i = 0; i < days; i++) if (dates.has(shiftDate(today(), -i))) done++;
    return Math.round((done / days) * 100);
  }

  function habitStats() {
    const habits = Data.habits();
    const logs = Data.habitLogs();
    const t = today();
    const streaks = habits.map((h) => habitStreak(h.id));
    const rates = habits.map((h) => habitRate(h.id, 7));
    return {
      total: habits.length,
      todayDone: logs.filter((l) => l.date === t).length,
      longestStreak: streaks.length ? Math.max(...streaks) : 0,
      weekRate: rates.length ? Math.round(rates.reduce((a, b) => a + b, 0) / rates.length) : 0
    };
  }

  /** 最近 7 天每日完成习惯数量 */
  function habitDaily(days = 7) {
    const out = [];
    for (let i = days - 1; i >= 0; i--) {
      const date = shiftDate(today(), -i);
      const count = Data.habitLogs().filter((l) => l.date === date).length;
      const total = Data.habits().length || 1;
      out.push({ date, count, percent: Math.round((count / total) * 100) });
    }
    return out;
  }

  function focusByCategory(range = 7) {
    const map = new Map();
    Data.focusSessions()
      .filter((s) => inRange(s.date, range))
      .forEach((s) => map.set(s.category, (map.get(s.category) || 0) + s.duration));
    return Array.from(map, ([name, minutes]) => ({ name, minutes }));
  }

  function totalFocusMinutes(range = 7) {
    return Data.focusSessions()
      .filter((s) => inRange(s.date, range))
      .reduce((sum, s) => sum + s.duration, 0);
  }

  /** 截止日期落在所选区间内的未归档任务 */
  function scopedTasks(range = 7) {
    const start = rangeStart(range);
    const end = today();
    return Data.tasks().filter((t) => {
      if (t.status === 'archived' || !t.dueDate) return false;
      const due = String(t.dueDate).slice(0, 10);
      return due >= start && due <= end;
    });
  }

  /** 按优先级拆分完成率，用于判断“忙的是不是重要的事”（只统计已到期任务） */
  function priorityBreakdown(range = 7) {
    const scope = scopedTasks(range);
    const labels = { high: '高优先级', medium: '中优先级', low: '低优先级' };
    return ['high', 'medium', 'low'].map((key) => {
      const list = scope.filter((t) => t.priority === key);
      const done = list.filter((t) => t.status === 'completed').length;
      return {
        key,
        label: labels[key],
        total: list.length,
        done,
        rate: list.length ? Math.round((done / list.length) * 100) : null
      };
    });
  }

  /** 高优先级 vs 其余任务：样本太少时不用于下结论 */
  function priorityComparison(range = 7) {
    const rows = priorityBreakdown(range);
    const high = rows.find((r) => r.key === 'high');
    const rest = rows
      .filter((r) => r.key !== 'high')
      .reduce((acc, r) => ({ total: acc.total + r.total, done: acc.done + r.done }), { total: 0, done: 0 });
    rest.rate = rest.total ? Math.round((rest.done / rest.total) * 100) : null;
    const comparable = high.total >= 2 && rest.total >= 2;
    return {
      high,
      rest,
      comparable,
      gap: comparable && high.rate !== null && rest.rate !== null ? rest.rate - high.rate : 0
    };
  }

  /** 当前所有已逾期的高优先级任务，按逾期天数排序 */
  function highPriorityBacklog() {
    const t = today();
    return Data.tasks()
      .filter((x) => x.priority === 'high' && x.status !== 'completed' && x.status !== 'archived' && x.dueDate && x.dueDate < t)
      .map((x) => ({ ...x, daysLate: Math.max(1, daysBetween(x.dueDate, t)) }))
      .sort((a, b) => b.daysLate - a.daysLate);
  }

  /** 近 7 天习惯完成情况，按最弱到最强排序 */
  function habitWeekSummary() {
    return Data.habits()
      .map((h) => {
        const rate = habitRate(h.id, 7);
        return { id: h.id, name: h.name, rate, done: Math.round((rate * 7) / 100) };
      })
      .sort((a, b) => a.rate - b.rate || a.name.localeCompare(b.name));
  }

  /** 目标实际进度与时间进度的偏差；gap 为负表示落后 */
  function goalPace(goalId) {
    const g = Data.goals().find((x) => x.id === goalId);
    const p = goalProgress(goalId);
    if (!g || !g.startDate || !g.deadline) return { ...p, expected: null, gap: null };
    const total = Math.max(1, daysBetween(g.startDate, g.deadline));
    const elapsed = Math.max(0, Math.min(total, daysBetween(g.startDate, today())));
    const expected = Math.min(100, Math.round((elapsed / total) * 100));
    return { ...p, expected, gap: Math.round((p.percent - expected) * 10) / 10 };
  }

  /** 进度明显落后于时间进度的进行中目标 */
  function goalRisks() {
    return Data.goals()
      .filter((g) => g.status === 'active')
      .map((g) => ({ ...g, ...goalPace(g.id) }))
      .filter((g) => g.gap !== null && g.gap <= -5)
      .sort((a, b) => a.gap - b.gap);
  }

  /** 计划 vs 实际的汇总，包含连续低于计划的天数 */
  function taskTrendSummary(range = 7) {
    const days = rangeDays(range);
    const data = taskTrend(days);
    let streak = 0;
    let maxBelowStreak = 0;
    data.forEach((d) => {
      if (d.planned > 0 && d.completed < d.planned) {
        streak += 1;
        maxBelowStreak = Math.max(maxBelowStreak, streak);
      } else {
        streak = 0;
      }
    });
    return {
      days,
      planned: data.reduce((sum, d) => sum + d.planned, 0),
      completed: data.reduce((sum, d) => sum + d.completed, 0),
      belowDays: data.filter((d) => d.planned > 0 && d.completed < d.planned).length,
      maxBelowStreak
    };
  }

  /** 专注投入汇总：总量、主要分类和占比 */
  function focusSummary(range = 7) {
    const categories = focusByCategory(range).sort((a, b) => b.minutes - a.minutes);
    const total = categories.reduce((sum, c) => sum + c.minutes, 0);
    const top = categories[0] || null;
    return {
      total,
      categories,
      top,
      share: top && total ? Math.round((top.minutes / total) * 100) : 0
    };
  }

  /** 页面顶部诊断：一句话结论 + 三个关键发现 */
  function analyticsDiagnosis(range = 7) {
    const m = efficiencyMetrics(range);
    const scope = scopedTasks(range);
    const priorities = priorityComparison(range);
    const high = priorities.high;
    const rest = priorities.rest;
    const priorityGap = priorities.gap;
    const priorityComparable = priorities.comparable;
    const backlog = highPriorityBacklog();
    const habits = habitWeekSummary();
    const weakest = habits[0] || null;
    const risks = goalRisks();
    const focus = focusSummary(range);
    const trend = taskTrendSummary(range);
    const rangeLabel = range === 7 ? '本周' : range === 30 ? '最近 30 天' : '全部时间';
    const sufficient = scope.length >= 3 || m.focusMinutes > 0 || Data.habitLogs().length >= 3;
    const deltaText = m.completionRateDelta === null
      ? '暂无可比上期'
      : m.completionRateDelta > 0 ? `较上期 +${m.completionRateDelta}%`
        : m.completionRateDelta < 0 ? `较上期 ${m.completionRateDelta}%` : '与上期持平';
    const dueDone = scope.filter((t) => t.status === 'completed').length;
    const trendText = scope.length
      ? `到期 ${scope.length} 项，完成 ${dueDone} 项`
      : `完成 ${trend.completed} 项任务`;

    const badges = [{ text: `完成率 ${m.completionRate}%`, tone: 'neutral' }];
    if (m.completionRateDelta !== null) {
      badges.push({ text: deltaText, tone: m.completionRateDelta > 0 ? 'good' : m.completionRateDelta < 0 ? 'risk' : 'neutral' });
    }
    if (backlog.length) badges.push({ text: `高优逾期 ${backlog.length} 项`, tone: 'risk' });
    else if (priorityComparable && priorityGap >= 10) badges.push({ text: `高优完成率 ${high.rate}%`, tone: 'risk' });
    else if (weakest && weakest.done <= 2) badges.push({ text: `${weakest.name} ${weakest.done}/7`, tone: 'warn' });
    else if (risks.length) badges.push({ text: `${risks.length} 个目标落后`, tone: 'warn' });
    else if (focus.top) badges.push({ text: `${focus.top.name}占专注 ${focus.share}%`, tone: 'neutral' });

    let summary;
    if (!sufficient) {
      summary = '当前数据不足，先记录 3 天任务、专注或习惯后，诊断会更有参考价值。';
    } else {
      const parts = [`${rangeLabel}完成率 ${m.completionRate}%`, deltaText];
      if (backlog.length) parts.push(`当前高优先级任务逾期 ${backlog.length} 项`);
      else if (priorityComparable && priorityGap >= 10) parts.push(`高优先级完成率 ${high.rate}%，比其余任务低 ${priorityGap} 个百分点`);
      else if (weakest && weakest.done <= 2) parts.push(`习惯「${weakest.name}」仅完成 ${weakest.done}/7 天`);
      else if (risks.length) parts.push(`${risks.length} 个目标落后时间进度`);
      else parts.push('任务与习惯节奏基本稳定');
      summary = `${parts.join('，')}。`;
    }

    const make = (severity, kicker, title, evidence, action, href, cta, icon) => ({ severity, kicker, title, evidence, action, href, cta, icon });
    const insights = [];

    if (!scope.length) {
      insights.push(make('info', '数据不足', '本期还没有任务记录', '所选时间范围内没有带截止日期的任务，无法判断完成率。', '先创建 3 个今天要完成的任务，再回来看诊断。', 'tasks.html', '去创建任务', 'lightbulb'));
    } else if (backlog.length) {
      const top = backlog[0];
      const avg = Math.round((backlog.reduce((sum, t) => sum + t.daysLate, 0) / backlog.length) * 10) / 10;
      insights.push(make('risk', '风险', '高优先级任务正在积压', `${backlog.length} 项高优先级任务已逾期，平均逾期 ${avg} 天；最久的是「${top.title}」，已逾期 ${top.daysLate} 天。`, `建议先处理「${top.title}」，其余 ${Math.max(0, backlog.length - 1)} 项按截止时间顺延。`, 'tasks.html', '查看逾期任务', 'flame'));
    } else if (priorityComparable && priorityGap >= 10) {
      insights.push(make('risk', '风险', '高优先级任务被其他事项挤占', `已到期的高优先级任务完成率 ${high.rate}%（${high.done}/${high.total}），其余任务 ${rest.rate}%（${rest.done}/${rest.total}），低 ${priorityGap} 个百分点。`, '今天先完成 1–2 项高优先级任务，再处理其他事项。', 'tasks.html', '调整任务顺序', 'flame'));
    } else if (m.completionRate < 50) {
      insights.push(make('risk', '风险', '任务完成率偏低', `本期完成率 ${m.completionRate}%，${trendText}。`, '把每日任务压缩到 3 项以内，先保证最重要的一项完成。', 'tasks.html', '查看任务', 'flame'));
    } else if (m.completionRateDelta >= 5) {
      insights.push(make('good', '亮点', '任务完成率正在提升', `本期完成率 ${m.completionRate}%，${deltaText}。`, '保持当前每日任务量，不要因为状态好就临时加量。', 'tasks.html', '保持节奏', 'circle-check'));
    } else {
      insights.push(make('good', '亮点', '任务执行节奏稳定', `本期完成率 ${m.completionRate}%，${trendText}。`, '继续优先处理高优先级任务，避免低优先级事项占满时间。', 'tasks.html', '查看任务', 'circle-check'));
    }

    if (!habits.length) {
      insights.push(make('info', '数据不足', '还没有习惯记录', '当前没有可分析的习惯和打卡数据。', '先建立 1 个每天 5 分钟的小习惯，连续记录 3 天后再看趋势。', 'habits.html', '去建立习惯', 'lightbulb'));
    } else if (weakest.done <= 2) {
      insights.push(make('risk', '风险', '习惯出现明显断档', `「${weakest.name}」近 7 天只完成 ${weakest.done}/7 天，完成率 ${weakest.rate}%。`, '把目标降到每天 2 分钟，先恢复连续打卡，再逐步提高难度。', 'habits.html', '去打卡', 'moon'));
    } else if (weakest.done < 5) {
      insights.push(make('warn', '关注', '有习惯需要拉一把', `最弱的是「${weakest.name}」，近 7 天完成 ${weakest.done}/7 天。`, '给它固定一个触发时间，例如午饭后或睡前，减少“想起来才做”。', 'habits.html', '查看习惯', 'moon'));
    } else {
      insights.push(make('good', '亮点', '习惯保持得不错', `最弱习惯「${weakest.name}」也完成了 ${weakest.done}/7 天。`, '保持当前打卡节奏，优先守住连续性，不要同时加太多新习惯。', 'habits.html', '查看习惯', 'circle-check'));
    }

    if (risks.length) {
      const g = risks[0];
      insights.push(make('risk', '风险', '目标进度落后于时间', `「${g.title}」实际进度 ${g.percent}%，时间进度 ${g.expected}%，落后 ${Math.abs(g.gap)} 个百分点。`, `本周优先推进「${g.title}」的 1 个关联任务，避免拖到截止前。`, 'goals.html', '查看目标', 'target'));
    } else if (focus.top) {
      insights.push(make('info', '洞察', '专注投入集中在主要方向', `「${focus.top.name}」占本期专注 ${focus.share}%（${formatMinutes(focus.top.minutes)}），是投入最多的分类。`, '确认这个方向与当前目标一致；如果目标仍落后，把下一轮专注留给最关键的目标。', 'goals.html', '对照目标', 'timer'));
    } else {
      insights.push(make('info', '数据不足', '本期没有专注记录', '没有专注会话，无法判断时间实际投向了哪里。', '从一次 25 分钟专注开始，先记录真实投入。', 'tasks.html', '去任务页开始', 'timer'));
    }

    return { rangeLabel, summary, badges: badges.slice(0, 3), insights, sufficient };
  }

  /** 四张图表标题的结论文案 */
  function chartConclusions(range = 7) {
    const trend = taskTrendSummary(range);
    const focus = focusSummary(range);
    const habits = habitWeekSummary();
    const risks = goalRisks();
    const activeGoals = Data.goals().filter((g) => g.status === 'active').length;
    // 与顶部完成率同口径：截止日落在区间内的任务
    const scope = scopedTasks(range);
    const dueDone = scope.filter((t) => t.status === 'completed').length;
    const dueRate = scope.length ? Math.round((dueDone / scope.length) * 100) : null;
    return {
      trend: scope.length
        ? `到期 ${scope.length} 项，完成 ${dueDone} 项（${dueRate}%）`
        : trend.completed ? `本期完成 ${trend.completed} 项，到期任务 0 项` : '本期没有任务记录',
      donut: focus.top ? `${focus.top.name}占专注 ${focus.share}%，是主要投入方向` : '本期暂无专注记录',
      habit: habits[0] ? `最弱「${habits[0].name}」${habits[0].done}/7 天` : '还没有习惯记录',
      goal: risks.length ? `${risks.length} 个目标落后时间进度` : activeGoals ? '目标进度基本正常' : '暂无进行中目标'
    };
  }

  /** 同一批任务的完成率：分子分母都取自截止日在区间内的未归档任务 */
  function completionRateBetween(start, end) {
    const scoped = Data.tasks().filter((t) => {
      if (t.status === 'archived' || !t.dueDate) return false;
      const due = String(t.dueDate).slice(0, 10);
      return due >= start && due <= end;
    });
    if (!scoped.length) return null;
    return Math.round(scoped.filter((t) => t.status === 'completed').length / scoped.length * 100);
  }

  function efficiencyMetrics(range = 7) {
    const start = rangeStart(range);
    const end = today();
    const span = Math.max(1, rangeDays(range));
    const scoped = scopedTasks(range);
    const completed = scoped.filter((t) => t.status === 'completed').length;
    const rate = completionRateBetween(start, end);
    const prevRate = range === 'all' ? null : completionRateBetween(shiftDate(start, -span), shiftDate(end, -span));
    const habitLogs = Data.habitLogs().filter((l) => inRange(l.date, range));
    const possible = span * Math.max(1, Data.habits().length);
    return {
      completionRate: rate ?? 0,
      completionRatePrev: prevRate,
      completionRateDelta: prevRate === null || rate === null ? null : rate - prevRate,
      avgDaily: scoped.length ? Math.round((completed / span) * 10) / 10 : 0,
      focusMinutes: totalFocusMinutes(range),
      habitRate: possible ? Math.round((habitLogs.length / possible) * 100) : 0
    };
  }

  function overdueRate() {
    const t = today();
    const active = Data.tasks().filter((x) => x.status !== 'archived');
    const overdue = active.filter((x) => x.dueDate < t && x.status !== 'completed').length;
    return active.length ? Math.round((overdue / active.length) * 100) : 0;
  }

  /** 规则引擎：诊断结论直接作为行动建议，避免空泛的“保持/稳定”文案 */
  function efficiencyAdvice(range = 7) {
    const diagnosis = analyticsDiagnosis(range);
    if (!diagnosis.sufficient) {
      return [{
        title: '数据还不够，先记录三天',
        reason: '当前任务、专注或习惯样本不足，强行给结论会失真。',
        text: '先记录 3 天真实数据，再回来看趋势和建议。',
        href: 'tasks.html',
        cta: '去记录任务',
        severity: 'info'
      }];
    }
    return diagnosis.insights.map((i) => ({
      title: i.title,
      reason: i.evidence,
      text: i.action,
      href: i.href,
      cta: i.cta,
      severity: i.severity
    }));
  }

  /** 顶栏通知面板：三项内容全部由原始记录实时派生 */
  function notifications() {
    const t = today();
    const logs = Data.habitLogs();
    const overdue = Data.tasks()
      .filter((x) => x.status !== 'completed' && x.status !== 'archived' && x.dueDate && x.dueDate < t)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    const habits = Data.habits().filter((h) => !logs.some((l) => l.habitId === h.id && l.date === t));
    const soon = Data.goals()
      .filter((g) => g.status === 'active')
      .map((g) => ({ ...g, left: daysBetween(t, g.deadline) }))
      .filter((g) => g.left >= 0 && g.left <= 3)
      .sort((a, b) => a.left - b.left);
    return { overdue, habits, soon, count: overdue.length + habits.length + soon.length };
  }

  function formatMinutes(minutes) {
    if (minutes < 60) return `${minutes} 分钟`;
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return m ? `${h} 小时 ${m} 分` : `${h} 小时`;
  }

  NS.analytics = { isoDate, today, shiftDate, daysBetween, weekOffset, startOfWeek, endOfWeek, rangeStart, rangeDays, inRange, goalProgress, goalSummary, todayStats, taskStats, sortTasks, taskTrend, habitStreak, habitRate, habitStats, habitDaily, focusByCategory, totalFocusMinutes, scopedTasks, priorityBreakdown, priorityComparison, highPriorityBacklog, habitWeekSummary, goalPace, goalRisks, taskTrendSummary, focusSummary, analyticsDiagnosis, chartConclusions, efficiencyMetrics, overdueRate, efficiencyAdvice, notifications, formatMinutes };
})();
