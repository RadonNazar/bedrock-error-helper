const form = document.querySelector('#errorForm');
const errorMessageInput = document.querySelector('#errorMessage');
const contextInput = document.querySelector('#context');
const submitButton = document.querySelector('#submitButton');
const resultPanel = document.querySelector('#resultPanel');
const healthStatus = document.querySelector('#healthStatus');

const samples = {
  runtime: {
    errorMessage: "TypeError: Cannot read properties of undefined (reading 'name')",
    context:
      'React Native екран профілю падає після відкриття. Дані користувача завантажуються асинхронно з API.',
  },
  network: {
    errorMessage: 'FetchError: request to http://localhost:5000/api/categories failed, reason: ECONNREFUSED',
    context:
      'Frontend відправляє запит на backend, але список категорій не завантажується.',
  },
  build: {
    errorMessage: 'TS2339: Property userName does not exist on type UserProfile',
    context:
      'Помилка виникла після перейменування поля name на firstName у TypeScript моделі.',
  },
};

document.querySelectorAll('[data-sample]').forEach((button) => {
  button.addEventListener('click', () => {
    const sample = samples[button.dataset.sample];
    errorMessageInput.value = sample.errorMessage;
    contextInput.value = sample.context;
    errorMessageInput.focus();
  });
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();

  const errorMessage = errorMessageInput.value.trim();
  const context = contextInput.value.trim();

  if (!errorMessage) {
    renderError('Введіть текст помилки.');
    return;
  }

  submitButton.disabled = true;
  submitButton.textContent = 'Аналізуємо...';
  renderLoading();

  try {
    const response = await fetch('/api/analyze-error', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ errorMessage, context }),
    });

    const payload = await response.json();

    if (!response.ok) {
      throw new Error(payload.error || 'Запит завершився помилкою.');
    }

    renderResult(payload);
  } catch (error) {
    renderError(error instanceof Error ? error.message : 'Невідома помилка.');
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = 'Проаналізувати через Bedrock';
  }
});

checkHealth();

async function checkHealth() {
  try {
    const response = await fetch('/api/health');
    const payload = await response.json();

    if (!response.ok || !payload.ok) {
      throw new Error('Health check failed');
    }

    healthStatus.className = 'status-panel ok';
    healthStatus.textContent = `Сервер працює. Модель: ${payload.bedrockModelId}`;
  } catch {
    healthStatus.className = 'status-panel warn';
    healthStatus.textContent = 'Сервер не відповідає. Запустіть npm start.';
  }
}

function renderLoading() {
  resultPanel.innerHTML = `
    <div class="empty-state">
      <p class="eyebrow">Запит</p>
      <h2>Відправляємо помилку на аналіз</h2>
      <p>Backend формує prompt, викликає AWS Bedrock і готує структуровану рекомендацію.</p>
    </div>
  `;
}

function renderResult(payload) {
  const recommendation = payload.recommendation;
  const sourceLabel =
    payload.source === 'aws-bedrock'
      ? `Відповідь AWS Bedrock: ${payload.modelId}`
      : 'Локальний fallback: налаштуйте AWS credentials для реального Bedrock-запиту';
  const severityClass = `severity-${escapeHtml(recommendation.severity)}`;
  const steps = recommendation.recommendationSteps
    .map((step) => `<li>${escapeHtml(step)}</li>`)
    .join('');

  resultPanel.innerHTML = `
    <div class="source-banner ${payload.source === 'aws-bedrock' ? '' : 'fallback'}">
      ${escapeHtml(sourceLabel)}
    </div>

    <div class="meta-grid">
      <div class="meta-card">
        <span>Розпізнаний тип</span>
        <strong>${escapeHtml(recommendation.requestType)}</strong>
      </div>
      <div class="meta-card">
        <span>Важливість</span>
        <strong class="${severityClass}">${escapeHtml(recommendation.severity)}</strong>
      </div>
    </div>

    <div class="result-section">
      <h3>Суть проблеми</h3>
      <p>${escapeHtml(recommendation.summary)}</p>
    </div>

    <div class="result-section">
      <h3>Ймовірна причина</h3>
      <p>${escapeHtml(recommendation.likelyCause)}</p>
    </div>

    <div class="result-section">
      <h3>Кроки виправлення</h3>
      <ol>${steps}</ol>
    </div>

    <div class="result-section">
      <h3>Профілактика</h3>
      <p>${escapeHtml(recommendation.prevention)}</p>
    </div>

    <div class="result-section">
      <h3>Уточнення</h3>
      <p>${escapeHtml(recommendation.followUpQuestion)}</p>
    </div>
  `;
}

function renderError(message) {
  resultPanel.innerHTML = `
    <div class="empty-state">
      <p class="eyebrow">Помилка</p>
      <h2>Не вдалося виконати аналіз</h2>
      <p>${escapeHtml(message)}</p>
    </div>
  `;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}
