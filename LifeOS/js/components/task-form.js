/**
 * task-form.js — 共享任务新建/编辑弹窗
 * 任务页、目标详情、首页都复用同一份表单与校验逻辑。
 */
(function () {
  'use strict';
  var NS = (window.LifeOS = window.LifeOS || {});
  const { Data, uid } = NS.data;
  const { today } = NS.analytics;
  const { openModal, closeModal } = NS.modal;
  const { toast } = NS.toast;

  const PRIORITY = { high: '高', medium: '中', low: '低' };
  const STATUS = { todo: '待完成', in_progress: '进行中', completed: '已完成', archived: '已归档' };
  const CATEGORIES = ['学习', '工作', '生活', '其他'];

  /** @param {object|null} task 编辑对象；@param {object} defaults 预填字段；@param {Function} onSaved 保存后回调 */
  function openTaskForm(task = null, defaults = {}, onSaved = null) {
    const v = { ...(task || {}), ...defaults };
    const goals = Data.goals();
    const options = (pairs, current) => pairs.map(([key, label]) =>
      `<option value="${key}" ${current === key ? 'selected' : ''}>${label}</option>`).join('');

    const body = `
      <div class="field"><label>任务名称 *</label><input class="input" name="title" value="${v.title || ''}" placeholder="输入任务名称"></div>
      <div class="field"><label>任务描述</label><textarea class="textarea" name="description" rows="2" placeholder="补充任务内容（可选）">${v.description || ''}</textarea></div>
      <div class="field-row">
        <div class="field"><label>优先级</label><select class="select" name="priority">${options(Object.entries(PRIORITY), v.priority || 'medium')}</select></div>
        <div class="field"><label>分类</label><select class="select" name="category">${options(CATEGORIES.map((c) => [c, c]), v.category || '学习')}</select></div>
      </div>
      <div class="field-row">
        <div class="field"><label>截止日期</label><input class="input" type="date" name="dueDate" value="${v.dueDate || today()}"></div>
        <div class="field"><label>状态</label><select class="select" name="status">${options(Object.entries(STATUS), v.status || 'todo')}</select></div>
      </div>
      <div class="field-row">
        <div class="field"><label>关联目标</label><select class="select" name="goalId"><option value="">不关联</option>${goals.map((g) => `<option value="${g.id}" ${v.goalId === g.id ? 'selected' : ''}>${g.title}</option>`).join('')}</select></div>
        <div class="field"><label>目标阶段（可选）</label><input class="input" name="stage" value="${v.stage || ''}" placeholder="例如：前端页面开发"></div>
      </div>`;

    openModal({
      title: task ? '编辑任务' : '新建任务',
      body,
      onConfirm: (values) => {
        if (!values.title.trim()) { toast('请填写任务名称', 'warn'); return; }
        const patch = {
          title: values.title.trim(),
          description: values.description,
          priority: values.priority,
          category: values.category,
          dueDate: values.dueDate,
          status: values.status,
          goalId: values.goalId || null,
          stage: values.stage.trim()
        };
        if (task) {
          Data.updateTask(task.id, patch);
          toast('任务已更新');
        } else {
          Data.addTask({ id: uid('task'), createdAt: today(), ...patch });
          toast('任务已创建');
        }
        closeModal();
        if (onSaved) onSaved();
      }
    });
  }

  NS.taskForm = { openTaskForm };
})();
