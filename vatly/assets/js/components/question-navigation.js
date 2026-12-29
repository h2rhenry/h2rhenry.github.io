import { isQuestionAnswered } from '../exam/answer-handler.js';

export function renderQuestionNavigation({ container, session, onSelect }) {
  container.innerHTML = '';

  for (const section of session.config.sections) {
    const questions = session.questions[section.key] || [];
    const answeredCount = questions.filter((q) => isQuestionAnswered(session, section.key, q)).length;

    const group = document.createElement('div');
    group.className = 'nav-group';

    const title = document.createElement('div');
    title.className = 'nav-group-title';
    title.innerHTML = `<span>${section.shortTitle}</span><span>${answeredCount}/${questions.length}</span>`;

    const grid = document.createElement('div');
    grid.className = 'nav-grid';

    questions.forEach((q, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'q-nav-btn';
      btn.textContent = String(idx + 1);
      btn.setAttribute('aria-label', `${section.shortTitle} câu ${idx + 1}`);

      if (isQuestionAnswered(session, section.key, q)) {
        btn.classList.add('answered');
      }
      if (session.flags[q.id]) {
        btn.classList.add('flagged');
      }
      if (session.currentSectionKey === section.key && session.currentIndex === idx) {
        btn.classList.add('current');
      }

      btn.addEventListener('click', () => onSelect(section.key, idx));
      grid.appendChild(btn);
    });

    group.append(title, grid);
    container.appendChild(group);
  }

  const legend = document.createElement('div');
  legend.className = 'nav-legend';
  legend.innerHTML = `
    <div class="legend-item"><span class="legend-swatch"></span>Chưa trả lời</div>
    <div class="legend-item"><span class="legend-swatch answered"></span>Đã trả lời</div>
    <div class="legend-item"><span class="legend-swatch flagged"></span>Đã đánh dấu</div>
    <div class="legend-item"><span class="legend-swatch current"></span>Đang xem</div>
  `;
  container.appendChild(legend);
}
