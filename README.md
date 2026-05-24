# Bedrock Error Helper

Мініпроєкт з нуля для завдання: застосунок приймає текст помилки, розпізнає тип запиту і відправляє його в AWS Bedrock, щоб отримати рекомендацію щодо виправлення.

## Що є в проєкті

- `POST /api/analyze-error` приймає `errorMessage` і `context`.
- Backend робить попереднє розпізнавання типу помилки.
- Backend надсилає prompt до AWS Bedrock Runtime.
- Bedrock повертає структуровану рекомендацію: тип запиту, важливість, причину, кроки виправлення, профілактику.
- Якщо AWS credentials не налаштовані, застосунок повертає локальний fallback, щоб демонстрація не ламалася.
- У `public/` є готовий веб-інтерфейс для ручного тестування.

## Запуск

```bash
npm install
cp .env.example .env
npm start
```

Після запуску відкрийте:

```text
http://localhost:5179
```

## Налаштування AWS Bedrock

У `.env` можна змінити:

```env
AWS_REGION=us-east-1
AWS_BEDROCK_MODEL_ID=anthropic.claude-3-haiku-20240307-v1:0
```

Credentials можна передати стандартними способами AWS SDK:

```bash
export AWS_PROFILE=your-profile
```

або через змінні середовища:

```bash
export AWS_ACCESS_KEY_ID=...
export AWS_SECRET_ACCESS_KEY=...
export AWS_SESSION_TOKEN=...
```

Також у AWS Bedrock потрібно мати доступ до вибраної моделі.

## Приклад запиту

```bash
curl -X POST http://localhost:5179/api/analyze-error \
  -H "Content-Type: application/json" \
  -d '{
    "errorMessage": "TypeError: Cannot read properties of undefined (reading name)",
    "context": "React Native screen crashes after opening user profile"
  }'
```

## Ідея роботи

1. Користувач вводить текст помилки.
2. Backend визначає попередній тип: runtime, build, API/network, database, authentication, mobile або unknown.
3. Backend формує prompt і просить Bedrock повернути тільки JSON.
4. UI показує розпізнаний тип і рекомендації.
