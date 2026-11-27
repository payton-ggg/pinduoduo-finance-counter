import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

test('ProductOverviewClient.tsx includes totalExpenses in netProfit calculation', () => {
  const fullPath = path.resolve(process.cwd(), 'components/product/ProductOverviewClient.tsx');
  const content = fs.readFileSync(fullPath, 'utf8');

  assert.ok(content.includes('totalExpenses'), 'ProductOverviewClient should define totalExpenses');
  assert.ok(
    content.includes('margin + totalIncomes - totalExpenses'),
    'netProfit should equal margin + totalIncomes - totalExpenses'
  );
});
