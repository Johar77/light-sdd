import test from 'node:test';
import { quickFilter } from '../src/quick-filter.mjs';
import { assertFilter } from './fixture.mjs';

test('RF-001 quick filter', () => assertFilter(quickFilter));
