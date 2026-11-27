import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

test('Product pages must safely navigate folder property with optional chaining', () => {
  const pages = [
    'app/product/[id]/overview/page.tsx',
    'app/product/[id]/page.tsx',
  ];

  for (const page of pages) {
    const fullPath = path.resolve(process.cwd(), page);
    const content = fs.readFileSync(fullPath, 'utf8');
    assert.ok(
      content.includes('product.folder?.allowedForSecondPassword'),
      `${page} should use optional chaining for product.folder?.allowedForSecondPassword`
    );
  }
});
