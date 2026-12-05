import test from 'node:test';
import assert from 'node:assert/strict';
import { addDays, subDays } from 'date-fns';
import { evaluateApplicationClocks, buildDailyDigestSummary } from './clocks';
import { generateRecordKey } from '../record-key';
import { createApplicationSchema } from '../validators/application';
import { computePipelineAnalytics } from '../analytics/queries';
import type { ApplicationRecord } from '../../types/cadence';

const now = new Date('2026-12-04T12:00:00Z');

test('evaluateApplicationClocks: active OA due in 24 hours triggers ASSESSMENT DUE and CRITICAL priority', () => {
  const res = evaluateApplicationClocks(
    {
      dateDiscovered: subDays(now, 5),
      applicationDeadline: null,
      dateSubmitted: subDays(now, 3),
      lifecycleStatus: 'OA Scheduled',
      assessmentDueDate: addDays(now, 1),
      assessmentSubmittedDate: null,
      offerDecisionWindow: null,
      lastFollowUpAt: null,
    },
    now
  );

  assert.equal(res.operationalAlert, 'ACTION: ASSESSMENT DUE');
  assert.equal(res.priorityLevel, 'CRITICAL');
  assert.equal(res.unifiedActiveDeadline.daysRemaining, 1);
  assert.equal(res.unifiedActiveDeadline.label, 'Online Assessment Cutoff');
});

test('evaluateApplicationClocks: pending offer expiring in 2 days is CRITICAL', () => {
  const res = evaluateApplicationClocks(
    {
      dateDiscovered: subDays(now, 30),
      applicationDeadline: null,
      dateSubmitted: subDays(now, 25),
      lifecycleStatus: 'Offer Extended',
      assessmentDueDate: null,
      assessmentSubmittedDate: null,
      offerDecisionWindow: addDays(now, 2),
      lastFollowUpAt: null,
    },
    now
  );

  assert.equal(res.priorityLevel, 'CRITICAL');
  assert.equal(res.operationalAlert, 'CRITICAL: DECISION PENDING');
  assert.equal(res.unifiedActiveDeadline.daysRemaining, 2);
});

test('evaluateApplicationClocks: submission 8 days old without contact triggers FOLLOW-UP OVERDUE', () => {
  const res = evaluateApplicationClocks(
    {
      dateDiscovered: subDays(now, 10),
      applicationDeadline: null,
      dateSubmitted: subDays(now, 8),
      lifecycleStatus: 'Applied',
      assessmentDueDate: null,
      assessmentSubmittedDate: null,
      offerDecisionWindow: null,
      lastFollowUpAt: null,
    },
    now
  );

  assert.equal(res.followUpStatus.status, 'FOLLOW_UP_OVERDUE');
  assert.equal(res.operationalAlert, 'ACTION: FOLLOW-UP OVERDUE');
  assert.equal(res.priorityLevel, 'ACTION_REQUIRED');
});

test('evaluateApplicationClocks: stale wishlist >= 5 days triggers WARNING', () => {
  const res = evaluateApplicationClocks(
    {
      dateDiscovered: subDays(now, 7),
      applicationDeadline: null,
      dateSubmitted: null,
      lifecycleStatus: 'Wishlist',
      assessmentDueDate: null,
      assessmentSubmittedDate: null,
      offerDecisionWindow: null,
      lastFollowUpAt: null,
    },
    now
  );

  assert.equal(res.operationalAlert, 'WARN: STALE SAVED ROLE');
  assert.equal(res.priorityLevel, 'WARNING');
});

test('evaluateApplicationClocks: terminal stages classify as RESOLVED with line-through', () => {
  const res = evaluateApplicationClocks(
    {
      dateDiscovered: subDays(now, 40),
      applicationDeadline: null,
      dateSubmitted: subDays(now, 35),
      lifecycleStatus: 'Rejected',
      assessmentDueDate: null,
      assessmentSubmittedDate: null,
      offerDecisionWindow: null,
      lastFollowUpAt: null,
    },
    now
  );

  assert.equal(res.priorityLevel, 'RESOLVED');
  assert.equal(res.followUpStatus.status, 'CONCLUDED');
  assert.ok(res.tableRowStyle.includes('line-through'));
});

test('generateRecordKey produces deterministic sanitized composite key', () => {
  const key = generateRecordKey(
    'LSEG Technology',
    'Low-Latency C++ Intern',
    'https://careers.lseg.com/jobs/98412a'
  );
  assert.equal(key, 'lsegtechnology_lowlatencycintern_obs98412a');
  assert.match(key, /^[a-z0-9_]+$/);
});

test('createApplicationSchema validates valid payload and rejects invalid URLs', () => {
  const valid = createApplicationSchema.safeParse({
    companyName: 'WSO2',
    positionTitle: 'Agentic AI Engineering Intern',
    termPeriod: 'Summer 2027',
    primarySkillCluster: 'Agentic AI',
    acquisitionChannel: 'University Portal',
    directApplicationUrl: 'https://wso2.com/careers/intern',
    workAuthorization: 'Direct Auth Required',
    dateDiscovered: '2026-12-01',
    lifecycleStatus: 'Wishlist',
  });
  assert.equal(valid.success, true);

  const invalid = createApplicationSchema.safeParse({
    companyName: 'WSO2',
    positionTitle: 'Intern',
    termPeriod: 'Summer 2027',
    primarySkillCluster: 'Agentic AI',
    acquisitionChannel: 'University Portal',
    directApplicationUrl: 'javascript:alert(1)',
    workAuthorization: 'Direct Auth Required',
    dateDiscovered: '2026-12-01',
  });
  assert.equal(invalid.success, false);
});

test('computePipelineAnalytics calculates OA Yield, Technical Pass Rate, and auto-ghost candidates', () => {
  const baseApp = (overrides: Partial<ApplicationRecord>): ApplicationRecord => ({
    id: 'id_1',
    recordKey: 'wso2_intern_1234',
    employerId: null,
    companyName: 'WSO2',
    divisionUnit: 'Core',
    positionTitle: 'SWE Intern',
    termPeriod: 'Summer 2027',
    primarySkillCluster: 'Software Engineering',
    acquisitionChannel: 'Direct Referral',
    directApplicationUrl: 'https://wso2.com/1',
    jobDescriptionSnapshot: '',
    workAuthorization: 'Direct Auth Required',
    resumeVersionId: null,
    dateDiscovered: '2026-10-20',
    applicationDeadline: null,
    dateSubmitted: '2026-10-22',
    lifecycleStatus: 'Applied',
    assessmentDueDate: null,
    assessmentSubmittedDate: null,
    offerDecisionWindow: null,
    primaryContactId: null,
    primaryContactEmail: 'hr@wso2.com',
    lastFollowUpAt: null,
    nextActionRequired: '',
    notes: '',
    createdAt: '2026-10-20T00:00:00Z',
    updatedAt: '2026-10-22T00:00:00Z',
    ...overrides,
  });

  const sample: ApplicationRecord[] = [
    baseApp({ id: 'a1', lifecycleStatus: 'Applied', dateSubmitted: '2026-10-22' }), // 43d old -> auto-ghost candidate
    baseApp({ id: 'a2', lifecycleStatus: 'OA Scheduled', assessmentDueDate: '2026-12-05' }),
    baseApp({ id: 'a3', lifecycleStatus: 'Technical Interview', dateSubmitted: '2026-11-22', dateDiscovered: '2026-11-20' }),
    baseApp({ id: 'a4', lifecycleStatus: 'Offer Extended', offerDecisionWindow: '2026-12-06' }),
  ];

  const analytics = computePipelineAnalytics(sample, 'Summer 2027', now);
  assert.equal(analytics.totalApplications, 4);
  assert.equal(analytics.oaYieldPercentage, 75.0);
  assert.equal(analytics.technicalPassRate, 66.7);
  assert.equal(analytics.pipelineVelocityDays, 2.0);
  assert.equal(analytics.autoGhostCandidates.length, 1);

  const digest = buildDailyDigestSummary(analytics.evaluatedApplications);
  assert.equal(digest.critical.length, 2);
});
