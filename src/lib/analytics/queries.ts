import { differenceInCalendarDays, parseISO } from 'date-fns';
import {
  ACQUISITION_CHANNELS,
  TERMINAL_STATUSES,
  type AcquisitionChannel,
  type ApplicationRecord,
  type CohortFilter,
  type LifecycleStatus,
  type SkillCluster,
  SKILL_CLUSTERS,
} from '../../types/cadence';
import {
  evaluateApplicationClocks,
  type ApplicationClockEvaluations,
  type ClockThresholds,
} from '../engine/clocks';

export interface EvaluatedApplication extends ApplicationRecord {
  clocks: ApplicationClockEvaluations;
}

export interface ChannelEfficiencyMetric {
  channel: AcquisitionChannel;
  totalCount: number;
  screenCount: number;
  conversionRate: number;
  highlight: boolean;
}

export interface FunnelStageMetric {
  key: string;
  label: string;
  stages: LifecycleStatus[];
  count: number;
  percent: number;
  barClass: string;
  valueClass: string;
  chartFill: string;
}

export interface DiagnosticBenchmark {
  id: string;
  metricName: string;
  formula: string;
  currentValue: string;
  targetBenchmark: string;
  status: 'healthy' | 'warning' | 'neutral';
  diagnosticMessage: string;
}

export interface PipelineAnalytics {
  evaluatedApplications: EvaluatedApplication[];
  totalApplications: number;
  totalSubmitted: number;
  activePipelineVolume: number;
  oaReachedCount: number;
  oaYieldPercentage: number;
  interviewReachedCount: number;
  interviewConversionRate: number;
  technicalPassedCount: number;
  technicalPassRate: number;
  pipelineVelocityDays: number;
  oaDiagnosticAlert: string;
  funnel: FunnelStageMetric[];
  channelEfficiency: ChannelEfficiencyMetric[];
  skillClusterBreakdown: Array<{ cluster: SkillCluster; count: number; interviewCount: number }>;
  benchmarks: DiagnosticBenchmark[];
  activeClocks: EvaluatedApplication[];
  pendingFollowUpsCount: number;
  staleWishlistRecords: EvaluatedApplication[];
  autoGhostCandidates: EvaluatedApplication[];
}

const OA_PLUS_STATUSES: ReadonlyArray<LifecycleStatus> = [
  'OA Scheduled',
  'Recruiter Screen',
  'Technical Interview',
  'Offer Extended',
  'Offer Accepted',
];

const INTERVIEW_PLUS_STATUSES: ReadonlyArray<LifecycleStatus> = [
  'Recruiter Screen',
  'Technical Interview',
  'Offer Extended',
  'Offer Accepted',
];

const TECH_PLUS_STATUSES: ReadonlyArray<LifecycleStatus> = [
  'Technical Interview',
  'Offer Extended',
  'Offer Accepted',
];

export function filterApplicationsByCohort(
  records: ApplicationRecord[],
  cohort: CohortFilter
): ApplicationRecord[] {
  if (cohort === 'All Cohorts') return records;
  return records.filter((r) => r.termPeriod === cohort);
}

export function computePipelineAnalytics(
  records: ApplicationRecord[],
  cohort: CohortFilter = 'All Cohorts',
  referenceNow: Date = new Date('2026-12-04T12:00:00Z'),
  thresholds: ClockThresholds & { archiveThresholdDays?: number } = {}
): PipelineAnalytics {
  const scoped = filterApplicationsByCohort(records, cohort);
  const archiveDays = thresholds.archiveThresholdDays ?? 30;

  const evaluatedApplications: EvaluatedApplication[] = scoped.map((app) => ({
    ...app,
    clocks: evaluateApplicationClocks(
      {
        dateDiscovered: app.dateDiscovered,
        applicationDeadline: app.applicationDeadline,
        dateSubmitted: app.dateSubmitted,
        lifecycleStatus: app.lifecycleStatus,
        assessmentDueDate: app.assessmentDueDate,
        assessmentSubmittedDate: app.assessmentSubmittedDate,
        offerDecisionWindow: app.offerDecisionWindow,
        lastFollowUpAt: app.lastFollowUpAt,
      },
      referenceNow,
      thresholds
    ),
  }));

  const totalApplications = evaluatedApplications.length;
  const activePipelineVolume = evaluatedApplications.filter(
    (app) => !TERMINAL_STATUSES.includes(app.lifecycleStatus)
  ).length;

  const submittedNonWishlist = evaluatedApplications.filter(
    (app) => app.lifecycleStatus !== 'Wishlist'
  );
  const totalSubmitted = submittedNonWishlist.length;

  const oaReachedCount = evaluatedApplications.filter((app) =>
    OA_PLUS_STATUSES.includes(app.lifecycleStatus)
  ).length;

  const oaYieldPercentage =
    totalSubmitted > 0
      ? Number(((oaReachedCount / totalSubmitted) * 100).toFixed(1))
      : 0;

  const interviewReachedCount = evaluatedApplications.filter((app) =>
    INTERVIEW_PLUS_STATUSES.includes(app.lifecycleStatus)
  ).length;

  const interviewConversionRate =
    totalSubmitted > 0
      ? Number(((interviewReachedCount / totalSubmitted) * 100).toFixed(1))
      : 0;

  const technicalPassedCount = evaluatedApplications.filter((app) =>
    TECH_PLUS_STATUSES.includes(app.lifecycleStatus)
  ).length;

  const oaAndTechDenominator = evaluatedApplications.filter(
    (app) =>
      app.lifecycleStatus === 'OA Scheduled' ||
      TECH_PLUS_STATUSES.includes(app.lifecycleStatus)
  ).length;

  const technicalPassRate =
    oaAndTechDenominator > 0
      ? Number(((technicalPassedCount / oaAndTechDenominator) * 100).toFixed(1))
      : 0;

  const velocityDeltas = evaluatedApplications
    .filter((app) => app.dateSubmitted && app.dateDiscovered)
    .map((app) => {
      const diff = differenceInCalendarDays(
        parseISO(app.dateSubmitted!),
        parseISO(app.dateDiscovered)
      );
      return Math.max(0, diff);
    });

  const pipelineVelocityDays =
    velocityDeltas.length > 0
      ? Number(
          (
            velocityDeltas.reduce((sum, d) => sum + d, 0) / velocityDeltas.length
          ).toFixed(1)
        )
      : 0;

  const oaDiagnosticAlert =
    oaYieldPercentage > 0 && oaYieldPercentage < 18
      ? 'ATS WARNING: OA Yield below 18% benchmark. Review ATS keyword parsing and customize resumes.'
      : 'NOMINAL: Assessment progression rate is healthy.';

  // Funnel stages (grouped for high-clarity dashboard & Recharts view)
  const wishlistCount = evaluatedApplications.filter(
    (a) => a.lifecycleStatus === 'Wishlist'
  ).length;
  const appliedCount = evaluatedApplications.filter(
    (a) => a.lifecycleStatus === 'Applied'
  ).length;
  const oaCount = evaluatedApplications.filter(
    (a) => a.lifecycleStatus === 'OA Scheduled'
  ).length;
  const interviewCount = evaluatedApplications.filter(
    (a) =>
      a.lifecycleStatus === 'Recruiter Screen' ||
      a.lifecycleStatus === 'Technical Interview'
  ).length;
  const offerCount = evaluatedApplications.filter(
    (a) =>
      a.lifecycleStatus === 'Offer Extended' ||
      a.lifecycleStatus === 'Offer Accepted'
  ).length;
  const closedCount = evaluatedApplications.filter(
    (a) =>
      a.lifecycleStatus === 'Rejected' ||
      a.lifecycleStatus === 'Withdrawn' ||
      a.lifecycleStatus === 'Ghosted'
  ).length;

  const maxCount = Math.max(
    1,
    wishlistCount,
    appliedCount,
    oaCount,
    interviewCount,
    offerCount
  );

  const funnel: FunnelStageMetric[] = [
    {
      key: 'wishlist',
      label: 'Wishlist / Saved',
      stages: ['Wishlist'],
      count: wishlistCount,
      percent: Math.round((wishlistCount / maxCount) * 100),
      barClass: 'bg-ed-ink-muted dark:bg-ed-dark-ink-muted',
      valueClass: 'text-ed-ink dark:text-ed-dark-ink',
      chartFill: '#57534E',
    },
    {
      key: 'applied',
      label: 'Applied',
      stages: ['Applied'],
      count: appliedCount,
      percent: Math.round((appliedCount / maxCount) * 100),
      barClass: 'bg-ed-ochre',
      valueClass: 'text-ed-ink dark:text-ed-dark-ink',
      chartFill: '#B45309',
    },
    {
      key: 'oa',
      label: 'OA / Screening Test',
      stages: ['OA Scheduled'],
      count: oaCount,
      percent: Math.round((oaCount / maxCount) * 100),
      barClass: 'bg-ed-terracotta',
      valueClass: 'text-ed-ink dark:text-ed-dark-ink',
      chartFill: '#C2410C',
    },
    {
      key: 'interview',
      label: 'Recruiter & Tech Interview',
      stages: ['Recruiter Screen', 'Technical Interview'],
      count: interviewCount,
      percent: Math.round((interviewCount / maxCount) * 100),
      barClass: 'bg-ed-forest dark:bg-ed-dark-forest',
      valueClass: 'text-ed-forest dark:text-ed-dark-on-mint',
      chartFill: '#1B4332',
    },
    {
      key: 'offer',
      label: 'Offer Extended / Accepted',
      stages: ['Offer Extended', 'Offer Accepted'],
      count: offerCount,
      percent: Math.round((offerCount / maxCount) * 100),
      barClass: 'bg-ed-forest dark:bg-ed-dark-forest',
      valueClass: 'text-ed-forest dark:text-ed-dark-on-mint',
      chartFill: '#2D6A4F',
    },
    {
      key: 'closed',
      label: 'Closed (Rejected / Ghosted / Withdrawn)',
      stages: ['Rejected', 'Withdrawn', 'Ghosted'],
      count: closedCount,
      percent: 0,
      barClass: '',
      valueClass: 'text-ed-ink-muted dark:text-ed-dark-ink-muted',
      chartFill: '#A8A29E',
    },
  ];

  const channelEfficiency: ChannelEfficiencyMetric[] = ACQUISITION_CHANNELS.map((channel) => {
    const matches = evaluatedApplications.filter((a) => a.acquisitionChannel === channel);
    const totalCount = matches.length;
    const screenCount = matches.filter((a) =>
      INTERVIEW_PLUS_STATUSES.includes(a.lifecycleStatus)
    ).length;
    const conversionRate =
      totalCount > 0 ? Number(((screenCount / totalCount) * 100).toFixed(1)) : 0;
    return {
      channel,
      totalCount,
      screenCount,
      conversionRate,
      highlight: channel === 'Direct Referral',
    };
  })
    .filter((c) => c.totalCount > 0)
    .sort((a, b) => b.conversionRate - a.conversionRate);

  const skillClusterBreakdown = SKILL_CLUSTERS.map((cluster) => {
    const matches = evaluatedApplications.filter((a) => a.primarySkillCluster === cluster);
    return {
      cluster,
      count: matches.length,
      interviewCount: matches.filter((a) =>
        INTERVIEW_PLUS_STATUSES.includes(a.lifecycleStatus)
      ).length,
    };
  }).filter((s) => s.count > 0);

  const benchmarks: DiagnosticBenchmark[] = [
    {
      id: 'oa-yield',
      metricName: 'OA Yield',
      formula: '(OA+ / Total Applied) * 100',
      currentValue: `${oaYieldPercentage}%`,
      targetBenchmark: '> 20.0%',
      status:
        totalSubmitted === 0
          ? 'neutral'
          : oaYieldPercentage < 18
            ? 'warning'
            : 'healthy',
      diagnosticMessage: oaDiagnosticAlert,
    },
    {
      id: 'interview-conv',
      metricName: 'Interview Conversion',
      formula: '(Screens + Tech + Offers) / Applied',
      currentValue: `${interviewConversionRate}%`,
      targetBenchmark: '10.0% – 15.0%',
      status:
        totalSubmitted === 0
          ? 'neutral'
          : interviewConversionRate < 8
            ? 'warning'
            : 'healthy',
      diagnosticMessage:
        interviewConversionRate < 8 && totalSubmitted > 0
          ? 'OUTREACH WARNING: Below 8% conversion. Target engineering managers directly and increase referrals.'
          : 'NOMINAL: Recruiter and technical interview conversion is above benchmark.',
    },
    {
      id: 'tech-pass',
      metricName: 'Technical Pass Rate',
      formula: 'Tech+ / (OA + Tech+)',
      currentValue: `${technicalPassRate}%`,
      targetBenchmark: '> 40.0%',
      status:
        oaAndTechDenominator === 0
          ? 'neutral'
          : technicalPassRate < 35
            ? 'warning'
            : 'healthy',
      diagnosticMessage:
        technicalPassRate < 35 && oaAndTechDenominator > 0
          ? 'ALGO/SYSTEMS GAP: Below 35%. Review DSA patterns and run Mock Interviews in AI Prep Hub.'
          : 'NOMINAL: Technical assessment-to-interview pass rate is strong.',
    },
    {
      id: 'velocity',
      metricName: 'Pipeline Velocity',
      formula: 'AVG(date_submitted - date_discovered)',
      currentValue: `${pipelineVelocityDays}d`,
      targetBenchmark: '< 2.5 Days',
      status:
        velocityDeltas.length === 0
          ? 'neutral'
          : pipelineVelocityDays > 4.0
            ? 'warning'
            : 'healthy',
      diagnosticMessage:
        pipelineVelocityDays > 4.0
          ? 'LATENCY WARNING: Exceeds 4.0 days from discovery to apply. Use Browser Clipper for daily 5m log.'
          : 'NOMINAL: Rapid execution from role discovery to submission.',
    },
  ];

  // Active operational clocks (sorted by urgency: CRITICAL -> ACTION_REQUIRED -> WARNING)
  const priorityOrder: Record<string, number> = {
    CRITICAL: 0,
    ACTION_REQUIRED: 1,
    WARNING: 2,
    NORMAL: 3,
    RESOLVED: 4,
  };

  const activeClocks = evaluatedApplications
    .filter(
      (app) =>
        app.clocks.priorityLevel === 'CRITICAL' ||
        app.clocks.priorityLevel === 'ACTION_REQUIRED' ||
        app.clocks.priorityLevel === 'WARNING'
    )
    .sort((a, b) => {
      const pDiff =
        priorityOrder[a.clocks.priorityLevel] - priorityOrder[b.clocks.priorityLevel];
      if (pDiff !== 0) return pDiff;
      const dA = a.clocks.unifiedActiveDeadline.daysRemaining ?? 99;
      const dB = b.clocks.unifiedActiveDeadline.daysRemaining ?? 99;
      return dA - dB;
    });

  const pendingFollowUpsCount = evaluatedApplications.filter(
    (a) =>
      a.clocks.followUpStatus.status === 'FOLLOW_UP_OVERDUE' ||
      a.clocks.followUpStatus.status === 'ESCALATED_OVERDUE'
  ).length;

  const staleWishlistRecords = evaluatedApplications.filter(
    (a) =>
      a.lifecycleStatus === 'Wishlist' &&
      (a.clocks.operationalAlert.includes('STALE') ||
        a.clocks.operationalAlert.includes('DUE SOON'))
  );

  const autoGhostCandidates = evaluatedApplications.filter(
    (a) =>
      a.lifecycleStatus === 'Applied' &&
      (a.clocks.followUpStatus.daysSinceSubmission ?? 0) >= archiveDays
  );

  return {
    evaluatedApplications,
    totalApplications,
    totalSubmitted,
    activePipelineVolume,
    oaReachedCount,
    oaYieldPercentage,
    interviewReachedCount,
    interviewConversionRate,
    technicalPassedCount,
    technicalPassRate,
    pipelineVelocityDays,
    oaDiagnosticAlert,
    funnel,
    channelEfficiency,
    skillClusterBreakdown,
    benchmarks,
    activeClocks,
    pendingFollowUpsCount,
    staleWishlistRecords,
    autoGhostCandidates,
  };
}
