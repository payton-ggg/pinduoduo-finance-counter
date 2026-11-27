import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const endpoints = [
  'app/api/variants/route.ts',
  'app/api/ai/parse/route.ts',
  'app/api/ai/parse-image/route.ts',
  'app/api/upload/route.ts',
];

test('variants, AI, and upload endpoints must invoke getAuthRole for protection', () => {
  const missing = [];
  for (const relPath of endpoints) {
    const fullPath = path.resolve(process.cwd(), relPath);
    const content = fs.readFileSync(fullPath, 'utf8');
    if (!content.includes('getAuthRole')) {
      missing.push(relPath);
    }
  }
  assert.deepEqual(missing, [], `The following endpoints are missing getAuthRole: ${missing.join(', ')}`);
});
