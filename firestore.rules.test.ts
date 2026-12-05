/**
 * Security Rule Verification Suite — Dirty Dozen Invariant Checks
 * Evaluates structural rule assertions against the finalized firestore.rules contract.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = fs.existsSync(path.resolve('firestore.rules'))
  ? path.resolve('firestore.rules')
  : path.resolve('DRAFT_firestore.rules');

const rulesContent = fs.readFileSync(rulesPath, 'utf8');

test('Dirty Dozen #1 & #2: Default deny, email_verified gate, and owner UID check present', () => {
  assert.match(rulesContent, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
  assert.match(rulesContent, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesContent, /data\.userId == request\.auth\.uid/);
});

test('Dirty Dozen #3 & #8: Strict hasOnly() key checks on create and affectedKeys().hasOnly() on update', () => {
  assert.match(rulesContent, /data\.keys\(\)\.hasAll\(/);
  assert.match(rulesContent, /data\.keys\(\)\.hasOnly\(/);
  assert.match(rulesContent, /incoming\(\)\.diff\(existing\(\)\)\.affectedKeys\(\)\.hasOnly\(/);
  assert.match(rulesContent, /incoming\(\)\.recordKey == existing\(\)\.recordKey/);
  assert.match(rulesContent, /incoming\(\)\.createdAt == existing\(\)\.createdAt/);
});

test('Dirty Dozen #4: Path variable hardening via isValidId()', () => {
  assert.match(rulesContent, /function isValidId\(id\)/);
  assert.match(rulesContent, /isValidId\(applicationId\)/);
  assert.match(rulesContent, /isValidId\(employerId\)/);
  assert.match(rulesContent, /isValidId\(contactId\)/);
  assert.match(rulesContent, /isValidId\(resumeId\)/);
  assert.match(rulesContent, /isValidId\(logId\)/);
});

test('Dirty Dozen #5 & #6: Master Gate parent ownership check on contacts and activityLogs', () => {
  assert.match(
    rulesContent,
    /get\(\/databases\/\$\(database\)\/documents\/employers\/\$\(incoming\(\)\.employerId\)\)\.data\.userId == request\.auth\.uid/
  );
  assert.match(
    rulesContent,
    /get\(\/databases\/\$\(database\)\/documents\/applications\/\$\(incoming\(\)\.applicationId\)\)\.data\.userId == request\.auth\.uid/
  );
});

test('Dirty Dozen #7: Terminal lifecycle state lock prevents post-resolution mutations', () => {
  assert.match(rulesContent, /function isTerminalStatus\(status\)/);
  assert.match(rulesContent, /!isTerminalStatus\(existing\(\)\.lifecycleStatus\)/);
});

test('Dirty Dozen #9 & #10: Server timestamp integrity and string size bounds', () => {
  assert.match(rulesContent, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rulesContent, /incoming\(\)\.updatedAt == request\.time/);
  assert.match(rulesContent, /isOptionalString\(data, 'notes', 2000\)/);
});

test('Dirty Dozen #11 & #12: PII isolation on list/get and immutable activityLogs', () => {
  assert.match(rulesContent, /allow list: if isVerifiedUser\(\) && resource\.data\.userId == request\.auth\.uid;/);
  assert.match(rulesContent, /match \/activityLogs\/\{logId\}[\s\S]*allow update: if false;/);
});
