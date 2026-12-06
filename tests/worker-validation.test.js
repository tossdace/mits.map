import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeStudentId,
  validateAcademicProgress,
  normalizedPagePath,
} from '../worker/index.js';

test('normalizes student IDs to uppercase', () => {
  assert.equal(normalizeStudentId('  mits/2025/001  '), 'MITS/2025/001');
});

test('rejects malformed student IDs', () => {
  assert.throws(() => normalizeStudentId('x'));
  assert.throws(() => normalizeStudentId('../admin'));
  assert.throws(() => normalizeStudentId(''));
});

test('accepts valid year and semester pairs', () => {
  assert.deepEqual(validateAcademicProgress({ year: '1', semester: '2' }), { year: 1, semester: 2 });
  assert.deepEqual(validateAcademicProgress({ year: '4', semester: '8' }), { year: 4, semester: 8 });
});

test('rejects impossible year and semester pairs', () => {
  assert.throws(() => validateAcademicProgress({ year: '1', semester: '8' }));
  assert.throws(() => validateAcademicProgress({ year: '5', semester: '9' }));
  assert.throws(() => validateAcademicProgress({ year: '2.5', semester: '4' }));
});

test('normalizes encoded and repeated page path separators', () => {
  assert.equal(normalizedPagePath('/%63lassrooms///'), '/classrooms');
  assert.equal(normalizedPagePath('/student-academic-details.html'), '/student-academic-details.html');
});
