import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

test('app/api/olx/webhooks/route.ts includes account context in thread lookup and checks isFromMe', () => {
  const fullPath = path.resolve(process.cwd(), 'app/api/olx/webhooks/route.ts');
  const content = fs.readFileSync(fullPath, 'utf8');

  // Must include account in thread query to verify account context
  assert.ok(content.includes('include: { account: true }'), 'webhook should include account relation');
  // Must check if message is from the seller account itself
  assert.ok(content.includes('isFromMe'), 'webhook should calculate isFromMe based on account user id');
  assert.ok(content.includes('olxUserId'), 'webhook should check olxUserId');
});
