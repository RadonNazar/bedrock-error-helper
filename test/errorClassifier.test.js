import assert from 'node:assert/strict';
import { test } from 'node:test';

import { classifyError } from '../src/errorClassifier.js';

test('recognizes runtime errors before platform context', () => {
  const result = classifyError(
    "TypeError: Cannot read properties of undefined (reading 'name')",
    'React Native profile screen crashes after opening user profile'
  );

  assert.equal(result.type, 'runtime');
  assert.equal(result.severity, 'high');
});

test('recognizes network and API errors', () => {
  const result = classifyError('FetchError: ECONNREFUSED http://localhost:5000/api/categories');

  assert.equal(result.type, 'network');
});

test('recognizes build errors', () => {
  const result = classifyError('TS2339: Property userName does not exist on type UserProfile');

  assert.equal(result.type, 'build');
});
