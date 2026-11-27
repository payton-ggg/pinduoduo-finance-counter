import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

test('app/api/upload/route.ts wraps upload and parsing in try/catch returning JSON error', () => {
  const fullPath = path.resolve(process.cwd(), 'app/api/upload/route.ts');
  const content = fs.readFileSync(fullPath, 'utf8');

  assert.ok(content.includes('try {'), 'upload route should contain a try block');
  assert.ok(content.includes('catch ('), 'upload route should contain a catch block');
  assert.ok(content.includes('status: 500'), 'upload route should return status 500 on failure');
});
