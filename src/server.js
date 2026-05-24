import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { analyzeErrorWithBedrock } from './bedrockService.js';

dotenv.config();

const app = express();
const port = Number(process.env.PORT || 5179);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const publicDir = path.join(__dirname, '..', 'public');

app.use(cors());
app.use(express.json({ limit: '256kb' }));
app.use(express.static(publicDir));

app.get('/api/health', (request, response) => {
  response.json({
    ok: true,
    service: 'bedrock-error-helper',
    bedrockModelId:
      process.env.AWS_BEDROCK_MODEL_ID || 'anthropic.claude-3-haiku-20240307-v1:0',
  });
});

app.post('/api/analyze-error', async (request, response) => {
  const errorMessage = normalizeInput(request.body?.errorMessage);
  const context = normalizeInput(request.body?.context);

  if (!errorMessage) {
    response.status(400).json({
      error: 'Поле errorMessage є обовʼязковим.',
    });
    return;
  }

  if (errorMessage.length > 6000 || context.length > 3000) {
    response.status(413).json({
      error: 'Запит занадто великий. Скоротіть текст помилки або контекст.',
    });
    return;
  }

  const result = await analyzeErrorWithBedrock({
    errorMessage,
    context,
  });

  response.json(result);
});

app.use((request, response) => {
  response.status(404).json({
    error: 'Маршрут не знайдено.',
  });
});

app.listen(port, () => {
  console.log(`Bedrock Error Helper is running on http://localhost:${port}`);
});

function normalizeInput(value) {
  return typeof value === 'string' ? value.trim() : '';
}
