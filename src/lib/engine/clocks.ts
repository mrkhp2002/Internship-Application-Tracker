import { differenceInCalendarDays, isPast, parseISO } from 'date-fns';
import { TERMINAL_STATUSES, type LifecycleStatus } from '../../types/cadence';

export interface ApplicationClockInput {
  dateDiscovered: Date | string;
  applicationDeadline: Date | string | null;
  dateSubmitted: Date | string | null;
  lifecycleStatus: LifecycleStatus | string;
  assessmentDueDate: Date | string | null;
  assessmentSubmittedDate: Date | string | null;
  offerDecisionWindow: Date | string | null;
  lastFollowUpAt: Date | string | null;
}

export interface ClockThresholds {
  followUpThresholdDays?: number;
  staleWishlistDays?: number;
}

export type PriorityLevel =
  | 'CRITICAL'
  | 'WARNING'
  | 'ACTION_REQUIRED'
  | 'RESOLVED'
  | 'NORMAL';

export type FollowUpState =
  | 'NOT_APPLICABLE'
  | 'PENDING'
  | 'DUE_SOON'
  | 'FOLLOW_UP_OVERDUE'
  | 'ESCALATED_OVERDUE'
  | 'CONCLUDED';

export interface ApplicationClockEvaluations {
  daysToApplicationDeadline: number | null;
  unifiedActiveDeadline: {
    deadlineDate: Date | null;
    label: string;
    daysRemaining: number | null;
    isOverdue: boolean;
  };
  followUpStatus: {
    daysSinceSubmission: number | null;
    daysSinceLastContact: number | null;
    status: FollowUpState;
  };
  operationalAlert: string;
  priorityLevel: PriorityLevel;
  tableRowStyle: string;
  clockSummary: string;
  actionButtonLabel: string;
}

function toDate(val: Date | string | null | undefined): Date | null {
  if (!val) return null;
  if (val instanceof Date) return val;
  const parsed = parseISO(val);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function formatIsoDate(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function evaluateApplicationClocks(
  input: ApplicationClockInput,
  referenceNow: Date = new Date(),
  thresholds: ClockThresholds = {}
): ApplicationClockEvaluations {
  const followUpDays = thresholds.followUpThresholdDays ?? 7;
  const staleWishlistDays = thresholds.staleWishlistDays ?? 5;

  const discovered = toDate(input.dateDiscovered) ?? referenceNow;
  const deadline = toDate(input.applicationDeadline);
  const submitted = toDate(input.dateSubmitted);
  const assessment = toDate(input.assessmentDueDate);
  const offerWindow = toDate(input.offerDecisionWindow);
  const lastContact = toDate(input.lastFollowUpAt) ?? submitted;

  const isTerminal = (TERMINAL_STATUSES as ReadonlyArray<string>).includes(
    input.lifecycleStatus
  );

  // 1. Application Deadline Countdown
  const daysToAppDeadline = deadline
    ? differenceInCalendarDays(deadline, referenceNow)
    : null;

  // 2. Unified Active Deadline Engine
  let activeDeadlineDate: Date | null = null;
  let activeLabel = 'None';

  if (input.lifecycleStatus === 'Offer Extended' && offerWindow) {
    activeDeadlineDate = offerWindow;
    activeLabel = 'Offer Acceptance Window';
  } else if (
    input.lifecycleStatus === 'OA Scheduled' &&
    assessment &&
    !input.assessmentSubmittedDate
  ) {
    activeDeadlineDate = assessment;
    activeLabel = 'Online Assessment Cutoff';
  } else if (input.lifecycleStatus === 'Wishlist' && deadline) {
    activeDeadlineDate = deadline;
    activeLabel = 'Application Closes';
  }

  const daysRemainingActive = activeDeadlineDate
    ? differenceInCalendarDays(activeDeadlineDate, referenceNow)
    : null;
  const isActiveOverdue = activeDeadlineDate
    ? isPast(activeDeadlineDate) && (daysRemainingActive ?? 0) < 0
    : false;

  // 3. Dynamic Follow-Up Scheduler
  const daysSinceSub = submitted
    ? differenceInCalendarDays(referenceNow, submitted)
    : null;
  const daysSinceContact = lastContact
    ? differenceInCalendarDays(referenceNow, lastContact)
    : null;

  let followUpState: FollowUpState = 'NOT_APPLICABLE';
  if (isTerminal) {
    followUpState = 'CONCLUDED';
  } else if (
    input.lifecycleStatus === 'Applied' ||
    input.lifecycleStatus === 'Recruiter Screen'
  ) {
    if (daysSinceContact !== null) {
      if (daysSinceContact > followUpDays * 2) followUpState = 'ESCALATED_OVERDUE';
      else if (daysSinceContact > followUpDays) followUpState = 'FOLLOW_UP_OVERDUE';
      else if (daysSinceContact >= Math.max(3, followUpDays - 2)) followUpState = 'DUE_SOON';
      else followUpState = 'PENDING';
    }
  }

  // 4. Operational Alert Generator
  let alert = 'ON TRACK';
  let actionButtonLabel = 'Inspect';
  let clockSummary = `Updated: ${formatIsoDate(lastContact ?? discovered)}`;

  const wishlistAge = differenceInCalendarDays(referenceNow, discovered);

  if (
    input.lifecycleStatus === 'Offer Extended' &&
    daysRemainingActive !== null &&
    daysRemainingActive <= 3
  ) {
    alert = 'CRITICAL: DECISION PENDING';
    actionButtonLabel = 'Review Offer';
    clockSummary = `Offer Window: ${formatIsoDate(activeDeadlineDate!)} (${daysRemainingActive}d)`;
  } else if (
    input.lifecycleStatus === 'OA Scheduled' &&
    daysRemainingActive !== null &&
    daysRemainingActive <= 2
  ) {
    alert = 'ACTION: ASSESSMENT DUE';
    actionButtonLabel = 'Start OA';
    clockSummary = `OA Due: ${formatIsoDate(activeDeadlineDate!)} (${daysRemainingActive}d)`;
  } else if (
    input.lifecycleStatus === 'Wishlist' &&
    daysRemainingActive !== null &&
    daysRemainingActive <= 3
  ) {
    alert = 'WARN: DUE SOON';
    actionButtonLabel = 'Finalize CV';
    clockSummary = `App Closes: ${formatIsoDate(activeDeadlineDate!)} (${daysRemainingActive}d)`;
  } else if (input.lifecycleStatus === 'Wishlist' && wishlistAge >= staleWishlistDays) {
    alert = 'WARN: STALE SAVED ROLE';
    actionButtonLabel = 'Tailor & Apply';
    clockSummary = `Discovered: ${formatIsoDate(discovered)} (${wishlistAge}d)`;
  } else if (
    followUpState === 'ESCALATED_OVERDUE' ||
    followUpState === 'FOLLOW_UP_OVERDUE'
  ) {
    alert = 'ACTION: FOLLOW-UP OVERDUE';
    actionButtonLabel = 'Send Follow-Up';
    clockSummary = `Submitted: ${formatIsoDate(lastContact ?? submitted ?? discovered)} (${daysSinceContact}d)`;
  } else if (activeDeadlineDate && daysRemainingActive !== null) {
    clockSummary = `${activeLabel}: ${formatIsoDate(activeDeadlineDate)} (${daysRemainingActive}d)`;
  }

  // 5. Priority Classifier & Row Styles
  let priority: PriorityLevel = 'NORMAL';
  let rowStyle =
    'bg-ed-surface dark:bg-ed-dark-surface hover:bg-ed-linen/60 dark:hover:bg-ed-dark-linen/60 text-ed-ink dark:text-ed-dark-ink';

  if (isTerminal) {
    priority = 'RESOLVED';
    rowStyle =
      'bg-ed-linen/50 dark:bg-ed-dark-linen/40 text-ed-ink-muted dark:text-ed-dark-ink-muted line-through';
  } else if (
    alert.startsWith('CRITICAL') ||
    (daysRemainingActive !== null && daysRemainingActive <= 1)
  ) {
    priority = 'CRITICAL';
    rowStyle =
      'bg-ed-crimson-soft/30 dark:bg-ed-dark-crimson-soft/30 hover:bg-ed-crimson-soft/45 dark:hover:bg-ed-dark-crimson-soft/45 text-ed-ink dark:text-ed-dark-ink font-medium';
  } else if (
    alert.startsWith('WARN') ||
    daysRemainingActive === 2 ||
    daysRemainingActive === 3
  ) {
    priority = 'WARNING';
    rowStyle =
      'bg-ed-ochre-soft/30 dark:bg-ed-dark-ochre-soft/25 hover:bg-ed-ochre-soft/45 dark:hover:bg-ed-dark-ochre-soft/40 text-ed-ink dark:text-ed-dark-ink';
  } else if (
    alert.startsWith('ACTION') ||
    followUpState === 'FOLLOW_UP_OVERDUE' ||
    followUpState === 'ESCALATED_OVERDUE'
  ) {
    priority = 'ACTION_REQUIRED';
    rowStyle =
      'bg-ed-terracotta-soft/30 dark:bg-ed-dark-terracotta-soft/25 hover:bg-ed-terracotta-soft/45 dark:hover:bg-ed-dark-terracotta-soft/40 text-ed-ink dark:text-ed-dark-ink';
  }

  return {
    daysToApplicationDeadline: daysToAppDeadline,
    unifiedActiveDeadline: {
      deadlineDate: activeDeadlineDate,
      label: activeLabel,
      daysRemaining: daysRemainingActive,
      isOverdue: isActiveOverdue,
    },
    followUpStatus: {
      daysSinceSubmission: daysSinceSub,
      daysSinceLastContact: daysSinceContact,
      status: followUpState,
    },
    operationalAlert: alert,
    priorityLevel: priority,
    tableRowStyle: rowStyle,
    clockSummary,
    actionButtonLabel,
  };
}

export interface DigestEntry {
  companyName: string;
  positionTitle: string;
  clocks: ApplicationClockEvaluations;
}

export function buildDailyDigestSummary(entries: DigestEntry[]) {
  const critical = entries.filter((e) => e.clocks.priorityLevel === 'CRITICAL');
  const actionRequired = entries.filter(
    (e) => e.clocks.priorityLevel === 'ACTION_REQUIRED'
  );
  const warnings = entries.filter((e) => e.clocks.priorityLevel === 'WARNING');

  const subject = `Daily Brief: ${critical.length} Critical | ${actionRequired.length} Actions Required | ${warnings.length} Warnings`;
  const plainTextLines = [
    subject,
    '='.repeat(subject.length),
    '',
    ...(critical.length
      ? [
          'CRITICAL ACTIONS:',
          ...critical.map(
            (i) =>
              `- ${i.companyName} (${i.positionTitle}): ${i.clocks.operationalAlert} — ${i.clocks.clockSummary}`
          ),
          '',
        ]
      : []),
    ...(actionRequired.length
      ? [
          'ACTION REQUIRED:',
          ...actionRequired.map(
            (i) =>
              `- ${i.companyName} (${i.positionTitle}): ${i.clocks.operationalAlert} — ${i.clocks.clockSummary}`
          ),
          '',
        ]
      : []),
    ...(warnings.length
      ? [
          'WARNINGS & APPROACHING DEADLINES:',
          ...warnings.map(
            (i) =>
              `- ${i.companyName} (${i.positionTitle}): ${i.clocks.operationalAlert} — ${i.clocks.clockSummary}`
          ),
        ]
      : []),
  ];

  return {
    subject,
    critical,
    actionRequired,
    warnings,
    plainText: plainTextLines.join('\n'),
  };
}
