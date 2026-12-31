/**
 * Clean non-blocking Dialogue UI with typewriter effect and instant-complete skip.
 */
export class DialogueUI {
  constructor() {
    this.isOpen = false;
    this._fullText = '';
    this._charIdx = 0;
    this._timer = null;

    this._root = document.createElement('div');
    this._root.className = 'dz-dialogue hidden';
    this._root.innerHTML = `
      <div class="dz-dlg-head">
        <span id="dlg-speaker">NPC</span>
        <button class="dz-btn-close" id="dlg-close">✕</button>
      </div>
      <div class="dz-dlg-text" id="dlg-text"></div>
      <div class="dz-dlg-choices" id="dlg-choices"></div>
    `;
    document.body.appendChild(this._root);

    this._speaker = this._root.querySelector('#dlg-speaker');
    this._text = this._root.querySelector('#dlg-text');
    this._choices = this._root.querySelector('#dlg-choices');
    this._closeBtn = this._root.querySelector('#dlg-close');
    this._onClose = null;

    this._closeBtn.addEventListener('click', () => this._onClose?.());
    this._text.addEventListener('click', () => this._finishTyping());
  }

  open(payload) {
    this.isOpen = true;
    this._root.classList.remove('hidden');
    document.exitPointerLock?.();
    this.showNode(payload);
  }

  showNode({ speaker, text, choices, onChoose, onClose }) {
    this._onClose = onClose;
    this._speaker.textContent = speaker || 'NPC';
    this._fullText = text || '';
    this._charIdx = 0;
    this._text.textContent = '';

    clearInterval(this._timer);
    this._timer = setInterval(() => {
      this._charIdx += 2;
      if (this._charIdx >= this._fullText.length) {
        this._finishTyping();
      } else {
        this._text.textContent = this._fullText.slice(0, this._charIdx);
      }
    }, 22);

    this._choices.innerHTML = '';
    for (const c of choices || []) {
      const btn = document.createElement('button');
      btn.className = 'dz-dlg-btn';
      btn.textContent = c.label;
      btn.addEventListener('click', () => {
        this._finishTyping();
        onChoose?.(c.next);
      });
      this._choices.appendChild(btn);
    }
  }

  _finishTyping() {
    clearInterval(this._timer);
    this._timer = null;
    this._text.textContent = this._fullText;
  }

  close() {
    clearInterval(this._timer);
    this._timer = null;
    this.isOpen = false;
    this._root.classList.add('hidden');
  }

  dispose() {
    clearInterval(this._timer);
    this._root.remove();
  }
}
