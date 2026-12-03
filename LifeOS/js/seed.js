/**
 * seed.js — 30 天演示数据
 * 所有图表统计都来自这些原始记录，不预存统计结果。
 */
(function () {
  'use strict';
  var NS = (window.LifeOS = window.LifeOS || {});
  const { Storage, KEYS } = NS.storage;

  function isoDate(date) {
    const d = new Date(date);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function dayOffset(n) {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() + n);
    return isoDate(d);
  }

  const rnd = (n) => {
    const x = Math.sin(n * 12.9898) * 43758.5453;
    return x - Math.floor(x);
  };

  function buildDemo() {
    const profile = {
      id: 'profile_001',
      name: '用户',
      initials: 'U',
      bio: 'Organize your life, one day at a time.',
      role: '个人用户'
    };

    const settings = {
      theme: 'light',
      accent: 'violet',
      weekStart: 'Monday',
      defaultTaskView: 'list',
      defaultRange: 7,
      focusMinutes: 25,
      breakMinutes: 5,
      notifyDue: true
    };

    const goals = [
      {
        id: 'goal_001',
        title: '完成 Web 课程设计',
        description: '从需求分析到答辩演示，完整交付 LifeOS 项目',
        category: '学习成长',
        startDate: dayOffset(-14),
        deadline: dayOffset(20),
        status: 'active',
        createdAt: dayOffset(-14)
      },
      {
        id: 'goal_002',
        title: '英语能力提升计划',
        description: '每天背单词与听力练习，月底完成一次模测',
        category: '个人发展',
        startDate: dayOffset(-20),
        deadline: dayOffset(10),
        status: 'active',
        createdAt: dayOffset(-20)
      },
      {
        id: 'goal_003',
        title: '保持规律运动',
        description: '每周至少运动三次，养成健康生活习惯',
        category: '健康生活',
        startDate: dayOffset(-30),
        deadline: dayOffset(25),
        status: 'active',
        createdAt: dayOffset(-30)
      },
      {
        id: 'goal_004',
        title: '完成数据结构复习',
        description: '考前完成全部章节复习与习题',
        category: '学习成长',
        startDate: dayOffset(-35),
        deadline: dayOffset(-5),
        status: 'completed',
        createdAt: dayOffset(-35)
      }
    ];

    const stageMap = {
      goal_001: ['需求分析', 'UI 原型设计', '前端页面开发', '交互功能开发', '测试与优化', '报告与答辩'],
      goal_002: ['词汇积累', '听力训练', '模拟测试'],
      goal_003: ['建立运动习惯', '提升运动强度'],
      goal_004: ['章节复习', '习题巩固']
    };

    const defs = [
      ['完成首页高保真设计', 'high', 'in_progress', '工作', 0, 'goal_001', 'UI 原型设计'],
      ['实现任务管理 CRUD', 'high', 'todo', '工作', 1, 'goal_001', '交互功能开发'],
      ['完成数据可视化模块', 'high', 'todo', '工作', 3, 'goal_001', '交互功能开发'],
      ['撰写课程设计实验报告', 'medium', 'todo', '学习', 7, 'goal_001', '报告与答辩'],
      ['背诵英语单词 50 个', 'medium', 'completed', '学习', 0, 'goal_002', '词汇积累'],
      ['英语听力精练', 'medium', 'todo', '学习', 2, 'goal_002', '听力训练'],
      ['完成英语模拟测试', 'high', 'todo', '学习', 9, 'goal_002', '模拟测试'],
      ['跑步 3 公里', 'low', 'completed', '生活', 0, 'goal_003', '建立运动习惯'],
      ['复习数据结构章节', 'medium', 'in_progress', '学习', 1, null, ''],
      ['整理项目资料归档', 'low', 'todo', '其他', 4, null, ''],
      ['预约下周小组会议', 'low', 'todo', '工作', 2, null, ''],
      ['完成课程设计需求分析', 'high', 'completed', '工作', -8, 'goal_001', '需求分析'],
      ['完成竞品功能对比', 'high', 'completed', '学习', -2, null, ''],
      ['确定课程设计技术方案', 'high', 'completed', '工作', -4, 'goal_001', '需求分析']
    ];

    const tasks = defs.map((d, i) => ({
      id: `task_${String(i + 1).padStart(3, '0')}`,
      title: d[0],
      description: '',
      priority: d[1],
      status: d[2],
      category: d[3],
      dueDate: dayOffset(d[4]),
      goalId: d[5],
      stage: d[6] || '',
      createdAt: dayOffset(-10),
      completedAt: d[2] === 'completed' ? dayOffset(0) : null
    }));

    for (let d = 29; d >= 1; d--) {
      const count = 2 + Math.floor(rnd(d) * 4);
      for (let c = 0; c < count; c++) {
        tasks.push({
          id: `task_h_${d}_${c}`,
          title: '历史任务',
          description: '',
          priority: 'low',
          status: 'completed',
          category: ['学习', '工作', '生活', '其他'][c % 4],
          dueDate: dayOffset(-d),
          goalId: null,
          stage: '',
          createdAt: dayOffset(-d - 1),
          completedAt: dayOffset(-d)
        });
      }
    }

    const habits = [
      { id: 'habit_001', name: '阅读', description: '每天 30 分钟', icon: 'book-open', category: '学习成长', frequency: 'daily', target: '每天 30 分钟', color: '#7775d8', createdAt: dayOffset(-40) },
      { id: 'habit_002', name: '运动', description: '每天 20 分钟', icon: 'activity', category: '健康生活', frequency: 'daily', target: '每天 20 分钟', color: '#35b88a', createdAt: dayOffset(-35) },
      { id: 'habit_003', name: '英语学习', description: '每天 20 分钟', icon: 'languages', category: '学习成长', frequency: 'daily', target: '每天 20 分钟', color: '#6f9cf5', createdAt: dayOffset(-30) },
      { id: 'habit_004', name: '早睡', description: '每天 23:00 前', icon: 'moon', category: '生活作息', frequency: 'daily', target: '每天 23:00 前', color: '#f2b45e', createdAt: dayOffset(-28) }
    ];

    const habitLogs = [];
    habits.forEach((h, hi) => {
      for (let d = 0; d < 84; d++) {
        const keep = 0.52 + hi * 0.08 + (d < 7 ? 0.12 : 0);
        if (rnd(d * 11 + hi * 7 + 3) < keep) {
          habitLogs.push({
            id: `hl_${h.id}_${d}`,
            habitId: h.id,
            date: dayOffset(-d),
            completed: true
          });
        }
      }
    });

    const focusSessions = [];
    for (let d = 0; d < 30; d++) {
      const sessions = 1 + Math.floor(rnd(d * 13) * 3);
      for (let s = 0; s < sessions; s++) {
        focusSessions.push({
          id: `fs_${d}_${s}`,
          taskId: s % 2 === 0 ? 'task_001' : 'task_009',
          duration: 25,
          category: ['学习', '工作', '生活', '其他'][s % 4],
          startTime: new Date(`${dayOffset(-d)}T09:00:00`).getTime(),
          date: dayOffset(-d)
        });
      }
    }

    return { profile, settings, goals, tasks, habits, habitLogs, focusSessions, stageMap };
  }

  function seedIfEmpty(force = false) {
    if (Storage.get(KEYS.SEEDED, false) && !force) return false;
    const data = buildDemo();
    Object.entries(data).forEach(([k, v]) => {
      if (k !== 'stageMap') Storage.set(k, v);
    });
    Storage.set('goalStages', data.stageMap);
    Storage.set(KEYS.SEEDED, true);
    return true;
  }

  function resetDemoData() {
    Storage.clearAll();
    seedIfEmpty(true);
  }

  NS.seed = { KEYS, isoDate, dayOffset, seedIfEmpty, resetDemoData };
})();
