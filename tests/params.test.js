import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ARTICLE, renderArticle } from '../tools/params-report.mjs';

// Also checks that every non-choice parameter cites a known source.
test('the encyclopedia parameter list matches the registry (npm run params)', () => {
  assert.equal(readFileSync(ARTICLE, 'utf8'), renderArticle());
});
