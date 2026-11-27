import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const olxEndpoints = [
  'app/api/olx/accounts/route.ts',
  'app/api/olx/accounts/[id]/route.ts',
  'app/api/olx/sync/route.ts',
  'app/api/olx/threads/route.ts',
  'app/api/olx/threads/[id]/route.ts',
  'app/api/olx/threads/[id]/messages/route.ts',
  'app/api/olx/threads/[id]/read/route.ts',
  'app/api/olx/templates/route.ts',
  'app/api/olx/templates/[id]/route.ts',
  'app/api/olx/ai/suggest/route.ts',
  'app/api/olx/oauth/route.ts',
];

test('all OLX management endpoints must invoke getAuthRole for protection', () => {
  const missing = [];
  for (const relPath of olxEndpoints) {
    const fullPath = path.resolve(process.cwd(), relPath);
    const content = fs.readFileSync(fullPath, 'utf8');
    if (!content.includes('getAuthRole')) {
      missing.push(relPath);
    }
  }
  assert.deepEqual(missing, [], `The following OLX endpoints are missing getAuthRole: ${missing.join(', ')}`);
});
