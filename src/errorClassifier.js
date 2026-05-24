const RULES = [
  {
    type: 'authentication',
    label: 'Помилка авторизації або доступу',
    severity: 'medium',
    patterns: [
      /unauthorized/i,
      /\b401\b/,
      /\b403\b/,
      /forbidden/i,
      /jwt/i,
      /token/i,
      /access denied/i,
    ],
  },
  {
    type: 'database',
    label: 'Помилка бази даних',
    severity: 'high',
    patterns: [
      /sql/i,
      /database/i,
      /dbcontext/i,
      /migration/i,
      /connection string/i,
      /entity framework/i,
      /duplicate key/i,
      /foreign key/i,
    ],
  },
  {
    type: 'network',
    label: 'Помилка API або мережі',
    severity: 'medium',
    patterns: [
      /network/i,
      /fetch/i,
      /timeout/i,
      /econnrefused/i,
      /enotfound/i,
      /cors/i,
      /\b404\b/,
      /\b500\b/,
      /failed to load/i,
    ],
  },
  {
    type: 'build',
    label: 'Помилка збірки або компіляції',
    severity: 'medium',
    patterns: [
      /build failed/i,
      /compile/i,
      /compiler/i,
      /typescript/i,
      /ts\d{4}/i,
      /eslint/i,
      /npm err/i,
      /gradle/i,
      /cs\d{4}/i,
    ],
  },
  {
    type: 'runtime',
    label: 'Runtime-помилка програми',
    severity: 'high',
    patterns: [
      /exception/i,
      /typeerror/i,
      /referenceerror/i,
      /nullreference/i,
      /undefined/i,
      /cannot read/i,
      /object reference/i,
      /crash/i,
    ],
  },
  {
    type: 'mobile',
    label: 'Помилка мобільного застосунку',
    severity: 'medium',
    patterns: [
      /android/i,
      /ios/i,
      /expo/i,
      /react native/i,
      /metro/i,
      /emulator/i,
      /simulator/i,
    ],
  },
];

export function classifyError(errorMessage, context = '') {
  const input = `${errorMessage}\n${context}`;

  const matchedRule = RULES.find((rule) =>
    rule.patterns.some((pattern) => pattern.test(input))
  );

  if (matchedRule) {
    return {
      type: matchedRule.type,
      label: matchedRule.label,
      severity: matchedRule.severity,
    };
  }

  return {
    type: 'unknown',
    label: 'Невідомий тип запиту',
    severity: 'low',
  };
}

export function createFallbackRecommendation(errorMessage, context = '') {
  const classification = classifyError(errorMessage, context);

  return {
    requestType: classification.label,
    severity: classification.severity,
    summary: 'Bedrock не відповів, тому показано локальну рекомендацію.',
    likelyCause: buildFallbackCause(classification.type),
    recommendationSteps: buildFallbackSteps(classification.type),
    prevention: 'Додавайте логування, валідацію вхідних даних і короткий опис сценарію, у якому виникла помилка.',
    followUpQuestion: 'У якому файлі або екрані виникає ця помилка?',
    preliminaryType: classification.type,
  };
}

function buildFallbackCause(type) {
  switch (type) {
    case 'authentication':
      return 'Ймовірно, запит виконується без валідного токена або користувач не має потрібних прав.';
    case 'database':
      return 'Ймовірно, проблема у схемі БД, підключенні, міграціях або обмеженнях даних.';
    case 'network':
      return 'Ймовірно, клієнт не може дістатися API або сервер повертає помилковий HTTP-статус.';
    case 'build':
      return 'Ймовірно, є помилка компіляції, залежностей або конфігурації збірки.';
    case 'mobile':
      return 'Ймовірно, проблема повʼязана з платформою, Metro, Expo, Android/iOS конфігурацією або permissions.';
    case 'runtime':
      return 'Ймовірно, код звертається до null/undefined або не обробляє неочікуваний стан.';
    default:
      return 'Тип помилки не вдалося визначити точно без додаткового контексту.';
  }
}

function buildFallbackSteps(type) {
  const commonSteps = [
    'Скопіюйте повний stack trace, а не лише перший рядок помилки.',
    'Визначте останню дію користувача або запит, після якого сталася помилка.',
  ];

  switch (type) {
    case 'authentication':
      return [
        ...commonSteps,
        'Перевірте, чи передається Authorization header.',
        'Переконайтеся, що токен не протермінований і має потрібні claims/roles.',
      ];
    case 'database':
      return [
        ...commonSteps,
        'Перевірте connection string і доступність сервера БД.',
        'Звірте модель даних із актуальними міграціями.',
        'Подивіться, чи не порушуються unique/foreign-key constraints.',
      ];
    case 'network':
      return [
        ...commonSteps,
        'Перевірте URL, порт, CORS і доступність backend.',
        'Відкрийте Network tab або server logs і знайдіть реальний HTTP-статус.',
      ];
    case 'build':
      return [
        ...commonSteps,
        'Запустіть збірку локально і виправте першу помилку у логах.',
        'Перевірте версії пакетів, lockfile і конфігураційні файли.',
      ];
    case 'mobile':
      return [
        ...commonSteps,
        'Перезапустіть Metro/Expo cache, якщо помилка повʼязана із bundle.',
        'Перевірте permissions, platform-specific файли і налаштування емулятора.',
      ];
    case 'runtime':
      return [
        ...commonSteps,
        'Знайдіть рядок у stack trace, де виникає помилка.',
        'Додайте перевірку null/undefined або default value перед зверненням до поля.',
        'Покрийте цей сценарій тестом або ручним кейсом.',
      ];
    default:
      return [
        ...commonSteps,
        'Додайте технологію, файл, фрагмент коду і точний сценарій відтворення.',
      ];
  }
}
