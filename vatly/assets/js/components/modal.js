/**
 * Quản lý modal tùy chỉnh (không dùng alert() / confirm() mặc định).
 */
export function showModal({
  title,
  bodyHtml,
  confirmText = 'Xác nhận',
  cancelText = 'Hủy',
  confirmVariant = 'btn-primary',
  hideCancel = false,
  onConfirm,
  onCancel,
}) {
  closeActiveModal();

  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.setAttribute('role', 'dialog');
  backdrop.setAttribute('aria-modal', 'true');

  const dialog = document.createElement('div');
  dialog.className = 'modal-dialog';

  const header = document.createElement('div');
  header.className = 'modal-header';

  const titleEl = document.createElement('h3');
  titleEl.className = 'modal-title';
  titleEl.textContent = title || 'Thông báo';

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'btn btn-ghost btn-sm';
  closeBtn.setAttribute('aria-label', 'Đóng hộp thoại');
  closeBtn.textContent = '✕';

  header.append(titleEl, closeBtn);

  const body = document.createElement('div');
  body.className = 'modal-body';
  if (typeof bodyHtml === 'string') {
    body.innerHTML = bodyHtml;
  } else if (bodyHtml instanceof Node) {
    body.appendChild(bodyHtml);
  }

  const footer = document.createElement('div');
  footer.className = 'modal-footer';

  const cleanup = () => {
    document.removeEventListener('keydown', onKeyDown);
    backdrop.remove();
  };

  const handleCancel = () => {
    cleanup();
    if (typeof onCancel === 'function') onCancel();
  };

  const onKeyDown = (e) => {
    if (e.key === 'Escape') handleCancel();
  };

  if (!hideCancel) {
    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'btn';
    cancelBtn.textContent = cancelText;
    cancelBtn.addEventListener('click', handleCancel);
    footer.appendChild(cancelBtn);
  }

  const confirmBtn = document.createElement('button');
  confirmBtn.type = 'button';
  confirmBtn.className = `btn ${confirmVariant}`;
  confirmBtn.textContent = confirmText;
  confirmBtn.addEventListener('click', async () => {
    if (typeof onConfirm === 'function') {
      const keepOpen = await onConfirm({ dialog, confirmBtn, close: cleanup });
      if (keepOpen === true) return;
    }
    cleanup();
  });
  footer.appendChild(confirmBtn);

  closeBtn.addEventListener('click', handleCancel);
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) handleCancel();
  });

  dialog.append(header, body, footer);
  backdrop.appendChild(dialog);
  document.body.appendChild(backdrop);
  document.addEventListener('keydown', onKeyDown);
  confirmBtn.focus();

  return { close: cleanup, dialog, backdrop };
}

export function closeActiveModal() {
  document.querySelectorAll('.modal-backdrop').forEach((el) => el.remove());
}

export function confirmDialog({ title, message, confirmText = 'Đồng ý', cancelText = 'Hủy', danger = false }) {
  return new Promise((resolve) => {
    const p = document.createElement('p');
    p.style.margin = '0';
    p.textContent = message;

    showModal({
      title,
      bodyHtml: p,
      confirmText,
      cancelText,
      confirmVariant: danger ? 'btn-danger' : 'btn-primary',
      onConfirm: () => resolve(true),
      onCancel: () => resolve(false),
    });
  });
}
