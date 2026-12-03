/** modal.js — 通用弹窗、弹窗栈、二次确认 */
(function () {
  'use strict';
  var NS = (window.LifeOS = window.LifeOS || {});

  const stack = [];

  function openModal({ title, body, confirmText = '保存', onConfirm, danger = false, wide = false }) {
    const mask = document.createElement('div');
    mask.className = 'modal-mask';
    mask.style.zIndex = String(90 + stack.length * 2);
    mask.innerHTML = `
      <div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${title}">
        <div class="modal-head">
          <div class="modal-title">${title}</div>
          <button class="icon-btn" data-close aria-label="关闭" type="button">×</button>
        </div>
        <div class="modal-body">${body}</div>
        <div class="modal-foot">
          <button class="btn" data-close type="button">取消</button>
          <button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-confirm type="button">${confirmText}</button>
        </div>
      </div>`;

    const handle = {
      el: mask,
      _onConfirm: onConfirm,
      update(next = {}) {
        if (next.title !== undefined) mask.querySelector('.modal-title').textContent = next.title;
        if (next.body !== undefined) mask.querySelector('.modal-body').innerHTML = next.body;
        if (next.onConfirm !== undefined) handle._onConfirm = next.onConfirm;
      }
    };

    mask.addEventListener('click', (e) => {
      if (e.target === mask || e.target.closest('[data-close]')) { closeModal(handle); return; }
      if (e.target.closest('[data-confirm]')) {
        const values = {};
        mask.querySelectorAll('[name]').forEach((input) => {
          // 单选组只取被选中的那一项，否则会被组内最后一个 input 覆盖
          if (input.type === 'radio') {
            if (input.checked) values[input.name] = input.value;
            return;
          }
          values[input.name] = input.type === 'checkbox' ? input.checked : input.value;
        });
        if (handle._onConfirm) handle._onConfirm(values, mask);
      }
    });

    document.body.appendChild(mask);
    stack.push(handle);
    const first = mask.querySelector('input:not([type=hidden]), select, textarea, [data-confirm]');
    if (first) first.focus();
    return handle;
  }

  function closeModal(handle = null) {
    const target = handle || stack[stack.length - 1];
    if (!target) return;
    const idx = stack.indexOf(target);
    if (idx > -1) stack.splice(idx, 1);
    target.el.remove();
  }

  function closeAllModals() {
    while (stack.length) closeModal();
  }

  function confirmDialog(message, onYes, title = '确认操作') {
    openModal({
      title,
      body: `<p style="font-size:13px;line-height:1.8">${message}</p>`,
      confirmText: '确认',
      danger: true,
      onConfirm: () => { closeModal(); onYes(); }
    });
  }

  /* ESC 关闭顶层弹窗；Tab 焦点限制在顶层弹窗内 */
  document.addEventListener('keydown', (e) => {
    if (!stack.length) return;
    const top = stack[stack.length - 1].el;
    if (e.key === 'Escape') {
      e.preventDefault();
      closeModal();
      return;
    }
    if (e.key !== 'Tab') return;
    const items = Array.from(top.querySelectorAll('button, input:not([type=hidden]), select, textarea, a[href]'))
      .filter((el) => !el.disabled && el.offsetParent !== null);
    if (!items.length) return;
    const first = items[0], last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  NS.modal = { openModal, closeModal, closeAllModals, confirmDialog };
})();
