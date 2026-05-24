import { BedrockRuntimeClient, InvokeModelCommand } from '@aws-sdk/client-bedrock-runtime';

import { classifyError, createFallbackRecommendation } from './errorClassifier.js';

const DEFAULT_MODEL_ID = 'anthropic.claude-3-haiku-20240307-v1:0';

export async function analyzeErrorWithBedrock({ errorMessage, context }) {
  const region = process.env.AWS_REGION || process.env.AWS_DEFAULT_REGION || 'us-east-1';
  const modelId = process.env.AWS_BEDROCK_MODEL_ID || DEFAULT_MODEL_ID;
  const preliminary = classifyError(errorMessage, context);

  try {
    const client = new BedrockRuntimeClient({ region });
    const response = await client.send(
      new InvokeModelCommand({
        modelId,
        contentType: 'application/json',
        accept: 'application/json',
        body: JSON.stringify(buildClaudeRequest(errorMessage, context, preliminary)),
      })
    );

    const decoded = JSON.parse(Buffer.from(response.body).toString('utf8'));
    const text = readClaudeText(decoded);
    const recommendation = parseJsonObject(text);

    return {
      source: 'aws-bedrock',
      modelId,
      region,
      preliminary,
      recommendation: normalizeRecommendation(recommendation, preliminary),
    };
  } catch (error) {
    return {
      source: 'local-fallback',
      modelId,
      region,
      preliminary,
      bedrockError: error instanceof Error ? error.message : String(error),
      recommendation: createFallbackRecommendation(errorMessage, context),
    };
  }
}

function buildClaudeRequest(errorMessage, context, preliminary) {
  return {
    anthropic_version: 'bedrock-2023-05-31',
    max_tokens: 1200,
    temperature: 0.2,
    system:
      'Ти senior software engineer. Аналізуй помилки програм і відповідай тільки валідним JSON без Markdown.',
    messages: [
      {
        role: 'user',
        content: [
          {
            type: 'text',
            text: buildPrompt(errorMessage, context, preliminary),
          },
        ],
      },
    ],
  };
}

function buildPrompt(errorMessage, context, preliminary) {
  return `
Проаналізуй запит користувача про помилку у програмі.

Попереднє локальне розпізнавання:
- type: ${preliminary.type}
- label: ${preliminary.label}
- severity: ${preliminary.severity}

Текст помилки:
${errorMessage}

Додатковий контекст:
${context || 'Контекст не вказано.'}

Поверни тільки JSON з такою структурою:
{
  "requestType": "короткий тип запиту українською",
  "severity": "low | medium | high",
  "summary": "1-2 речення суті проблеми",
  "likelyCause": "ймовірна причина",
  "recommendationSteps": ["крок 1", "крок 2", "крок 3"],
  "prevention": "як уникати такої помилки надалі",
  "followUpQuestion": "одне уточнювальне питання, якщо потрібно"
}
`.trim();
}

function readClaudeText(decoded) {
  if (Array.isArray(decoded.content)) {
    return decoded.content
      .map((part) => (typeof part.text === 'string' ? part.text : ''))
      .filter(Boolean)
      .join('\n');
  }

  if (typeof decoded.completion === 'string') {
    return decoded.completion;
  }

  return JSON.stringify(decoded);
}

function parseJsonObject(text) {
  try {
    return JSON.parse(text);
  } catch {
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');

    if (start >= 0 && end > start) {
      return JSON.parse(text.slice(start, end + 1));
    }

    throw new Error('Bedrock response did not contain a valid JSON object.');
  }
}

function normalizeRecommendation(value, preliminary) {
  return {
    requestType: stringOrFallback(value.requestType, preliminary.label),
    severity: normalizeSeverity(value.severity, preliminary.severity),
    summary: stringOrFallback(value.summary, 'Bedrock проаналізував помилку.'),
    likelyCause: stringOrFallback(value.likelyCause, 'Потрібно перевірити stack trace і контекст виконання.'),
    recommendationSteps: normalizeSteps(value.recommendationSteps),
    prevention: stringOrFallback(value.prevention, 'Додавайте валідацію, логування і тести для критичних сценаріїв.'),
    followUpQuestion: stringOrFallback(value.followUpQuestion, 'Який повний stack trace цієї помилки?'),
    preliminaryType: preliminary.type,
  };
}

function stringOrFallback(value, fallback) {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback;
}

function normalizeSeverity(value, fallback) {
  const normalized = typeof value === 'string' ? value.toLowerCase().trim() : '';
  return ['low', 'medium', 'high'].includes(normalized) ? normalized : fallback;
}

function normalizeSteps(value) {
  if (Array.isArray(value)) {
    const steps = value
      .map((item) => (typeof item === 'string' ? item.trim() : ''))
      .filter(Boolean);

    if (steps.length > 0) {
      return steps;
    }
  }

  return [
    'Перевірте повний текст помилки і stack trace.',
    'Знайдіть перший рядок вашого коду, який згадується у stack trace.',
    'Виправте причину і повторіть сценарій відтворення.',
  ];
}
