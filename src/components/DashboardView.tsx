import { useMemo, useState } from 'react';
import type { EvaluatedApplication, PipelineAnalytics } from '../lib/analytics/queries';
import { buildDailyDigestSummary, type PriorityLevel } from '../lib/engine/clocks';
import {
  EDITORIAL_HERO_WORKSPACE_URL,
  priorityBadgeClasses,
} from '../lib/ui-helpers';
import {
  TERM_PERIODS,
  type CohortFilter,
  type LifecycleStatus,
  type ResumeVersionRecord,
} from '../types/cadence';
import { EditorialImage } from './EditorialImage';
import { REFERENCE_TODAY } from '../data/seedData';

interface DashboardViewProps {
  analytics: PipelineAnalytics;
  resumes: ResumeVersionRecord[];
  candidateName: string;
  cohort: CohortFilter;
  onChangeCohort: (next: CohortFilter) => void;
  onOpenDossier: (appId: string) => void;
  onInspectQuickDrawer: (appId: string) => void;
  onOpenAIPrepForApp: (appId: string, tab: 'ats' | 'mock' | 'brief') => void;
  onOpenWeeklyAudit: () => void;
  onFilterByStages: (stages: LifecycleStatus[]) => void;
  onLogFollowUp: (appId: string) => void;
}

type QueueFilter = 'ALL' | 'CRITICAL' | 'ACTION_REQUIRED' | 'WARNING';

const CHANNEL_BAR_CLASSES = [
  'bg-ed-forest',
  'bg-ed-terracotta',
  'bg-ed-ochre',
  'bg-ed-ink-muted',
];

const CHANNEL_TEXT_CLASSES = [
  'text-ed-forest dark:text-ed-dark-on-mint',
  'text-ed-terracotta dark:text-ed-dark-on-terracotta',
  'text-ed-ochre dark:text-ed-dark-on-ochre',
  'text-ed-ink-muted dark:text-ed-dark-ink-muted',
];

export function DashboardView({
  analytics,
  resumes,
  candidateName,
  cohort,
  onChangeCohort,
  onOpenDossier,
  onInspectQuickDrawer,
  onOpenAIPrepForApp,
  onOpenWeeklyAudit,
  onFilterByStages,
  onLogFollowUp,
}: DashboardViewProps) {
  const [queueFilter, setQueueFilter] = useState<QueueFilter>('ALL');
  const [showDigest, setShowDigest] = useState(false);
  const [digestCopied, setDigestCopied] = useState(false);

  const firstName = (candidateName || 'Candidate').trim().split(/\s+/)[0];

  const digest = useMemo(
    () => buildDailyDigestSummary(analytics.evaluatedApplications),
    [analytics.evaluatedApplications]
  );

  // Urgent Focus Spotlight: prioritize Offer Extended or top CRITICAL active clock
  const spotlightApp = useMemo(() => {
    const offerCritical = analytics.activeClocks.find(
      (a) => a.lifecycleStatus === 'Offer Extended'
    );
    return (
      offerCritical ??
      analytics.activeClocks[0] ??
      analytics.evaluatedApplications[0] ??
      null
    );
  }, [analytics.activeClocks, analytics.evaluatedApplications]);

  const spotlightResume = resumes.find(
    (r) => r.id === spotlightApp?.resumeVersionId
  );

  // Queue excludes the spotlight item if there are multiple clocks so every item stays fresh
  const queueItems = useMemo(() => {
    const base =
      analytics.activeClocks.length > 1 && spotlightApp
        ? analytics.activeClocks.filter((a) => a.id !== spotlightApp.id)
        : analytics.activeClocks;
    if (queueFilter === 'ALL') return base;
    return base.filter((a) => a.clocks.priorityLevel === queueFilter);
  }, [analytics.activeClocks, spotlightApp, queueFilter]);

  const allQueuePool = useMemo(
    () =>
      analytics.activeClocks.length > 1 && spotlightApp
        ? analytics.activeClocks.filter((a) => a.id !== spotlightApp.id)
        : analytics.activeClocks,
    [analytics.activeClocks, spotlightApp]
  );

  const criticalCount = analytics.activeClocks.filter(
    (a) => a.clocks.priorityLevel === 'CRITICAL'
  ).length;
  const qCriticalCount = allQueuePool.filter(
    (a) => a.clocks.priorityLevel === 'CRITICAL'
  ).length;
  const qFollowUpCount = allQueuePool.filter(
    (a) => a.clocks.priorityLevel === 'ACTION_REQUIRED'
  ).length;
  const qWarnCount = allQueuePool.filter(
    (a) => a.clocks.priorityLevel === 'WARNING'
  ).length;

  const headlineCopy =
    criticalCount === 0
      ? `Good morning, ${firstName}. Your pipeline clocks are calm today.`
      : criticalCount === 1
        ? `Good morning, ${firstName}. One urgent clock needs your call today.`
        : `Good morning, ${firstName}. ${criticalCount} clocks need your call today.`;

  const secondaryCritical = analytics.activeClocks.find(
    (a) => a.id !== spotlightApp?.id
  );

  const secondaryAlertLabel = secondaryCritical
    ? secondaryCritical.clocks.operationalAlert
        .replace(/^CRITICAL:\s*/i, '')
        .replace(/^ACTION:\s*/i, '')
        .replace(/^WARNING:\s*/i, '')
        .toLowerCase()
    : '';

  const heroSubcopy = spotlightApp
    ? `${spotlightApp.companyName} (${spotlightApp.positionTitle}) is at ${spotlightApp.lifecycleStatus} with ${spotlightApp.clocks.clockSummary}${
        secondaryCritical
          ? `, and ${secondaryCritical.companyName}'s ${secondaryAlertLabel} is queued next.`
          : '.'
      } Everything else across your ${analytics.totalApplications}-role campaign is mapped below.`
    : `All ${analytics.totalApplications} tracked internship roles are organized below.`;

  const handleCopyDigest = async () => {
    try {
      await navigator.clipboard.writeText(digest.plainText);
      setDigestCopied(true);
      setTimeout(() => setDigestCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div className="flex flex-col gap-8 animate-ed-enter">
      {/* Row 1: Editorial Hero Banner (8 Cols) + Urgent Focus Spotlight (4 Cols) */}
      <section
        aria-label="Campaign Overview"
        className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch"
      >
        {/* Left 8 Cols: Editorial Welcome + Visual */}
        <div className="lg:col-span-8 bg-ed-surface dark:bg-ed-dark-surface border border-ed-border dark:border-ed-dark-border rounded-xl overflow-hidden grid grid-cols-1 md:grid-cols-12">
          <div className="md:col-span-7 p-7 flex flex-col justify-between gap-5">
            <div className="flex flex-col gap-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[12px] uppercase tracking-wider text-ed-terracotta font-semibold">
                  {cohort === 'All Cohorts' ? 'Summer 2027 Campaign' : `${cohort} Campaign`} &middot; {REFERENCE_TODAY}
                </span>
                <select
                  aria-label="Filter campaign cohort"
                  value={cohort}
                  onChange={(e) => onChangeCohort(e.target.value as CohortFilter)}
                  className="ed-select font-mono text-[11px] bg-ed-linen dark:bg-ed-dark-linen border border-ed-border dark:border-ed-dark-border rounded-full pl-3 py-1 text-ed-ink dark:text-ed-dark-ink cursor-pointer"
                >
                  <option value="All Cohorts">All Cohorts</option>
                  {TERM_PERIODS.map((term) => (
                    <option key={term} value={term}>
                      {term}
                    </option>
                  ))}
                </select>
              </div>
              <h1 className="font-serif text-[28px] sm:text-[30px] leading-tight font-bold text-ed-ink dark:text-ed-dark-ink text-balance">
                {headlineCopy}
              </h1>
              <p className="text-[14px] leading-relaxed text-ed-ink-muted dark:text-ed-dark-ink-muted">
                {heroSubcopy}
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-4 pt-4 border-t border-ed-border dark:border-ed-dark-border">
              <div className="flex flex-col">
                <span className="font-serif text-[26px] font-bold text-ed-ink dark:text-ed-dark-ink tabular-nums">
                  {analytics.activePipelineVolume}
                </span>
                <span className="text-[12px] font-medium text-ed-ink-muted dark:text-ed-dark-ink-muted">
                  Active Roles
                </span>
              </div>
              <div className="flex flex-col">
                <span className="font-serif text-[26px] font-bold text-ed-forest dark:text-ed-dark-on-mint tabular-nums">
                  {analytics.oaYieldPercentage.toFixed(1)}%
                </span>
                <span className="text-[12px] font-medium text-ed-ink-muted dark:text-ed-dark-ink-muted">
                  OA Yield
                </span>
              </div>
              <div className="flex flex-col">
                <span className="font-serif text-[26px] font-bold text-ed-terracotta dark:text-ed-dark-on-terracotta tabular-nums">
                  {analytics.interviewConversionRate.toFixed(1)}%
                </span>
                <span className="text-[12px] font-medium text-ed-ink-muted dark:text-ed-dark-ink-muted">
                  Interview Rate
                </span>
              </div>
              <div className="flex flex-col">
                <span className="font-serif text-[26px] font-bold text-ed-ink dark:text-ed-dark-ink tabular-nums">
                  {analytics.pipelineVelocityDays.toFixed(1)}d
                </span>
                <span className="text-[12px] font-medium text-ed-ink-muted dark:text-ed-dark-ink-muted">
                  Avg. Velocity
                </span>
              </div>
            </div>
          </div>

          <div className="md:col-span-5 bg-ed-linen dark:bg-ed-dark-linen relative min-h-[240px]">
            <EditorialImage
              src={EDITORIAL_HERO_WORKSPACE_URL}
              alt="Minimalist engineering workspace illustration"
              fallbackLabel="Editorial Campaign Desk"
              fallbackIcon="menu_book"
            />
          </div>
        </div>

        {/* Right 4 Cols: Urgent Focus Spotlight (Deep Botanical Forest) */}
        <aside className="lg:col-span-4 bg-ed-forest text-ed-on-forest rounded-xl p-6 flex flex-col justify-between gap-5">
          {spotlightApp ? (
            <>
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2.5 py-1 rounded-full bg-ed-terracotta text-ed-on-forest font-mono text-[11px] font-semibold uppercase tracking-wide whitespace-nowrap">
                    {spotlightApp.lifecycleStatus === 'Offer Extended'
                      ? `Decision Pending · ${spotlightApp.clocks.unifiedActiveDeadline.daysRemaining ?? 0}d Left`
                      : spotlightApp.clocks.operationalAlert}
                  </span>
                  <span className="font-mono text-[12px] opacity-80 tabular-nums">
                    {spotlightApp.offerDecisionWindow ||
                      spotlightApp.assessmentDueDate ||
                      spotlightApp.applicationDeadline ||
                      REFERENCE_TODAY}
                  </span>
                </div>
                <h2 className="font-serif text-[22px] leading-snug font-bold">
                  {spotlightApp.companyName} — {spotlightApp.positionTitle}
                </h2>
                <p className="text-[13px] leading-relaxed opacity-90">
                  {spotlightApp.nextActionRequired ||
                    spotlightApp.notes ||
                    `Active in ${spotlightApp.lifecycleStatus} via ${spotlightApp.acquisitionChannel}. Review timeline and confirm next milestone.`}
                </p>
              </div>

              <div className="flex items-center justify-between gap-3 pt-4 border-t border-white/20">
                <span className="font-mono text-[12px] opacity-85 truncate">
                  {spotlightResume?.fileName || `${spotlightResume?.versionCode || 'CV_v4.2_Systems'}.pdf`}
                </span>
                <button
                  type="button"
                  onClick={() => onOpenDossier(spotlightApp.id)}
                  className="px-4 py-2 rounded-full bg-ed-surface text-ed-forest font-semibold text-[13px] hover:bg-ed-linen transition-colors whitespace-nowrap cursor-pointer shrink-0"
                >
                  {spotlightApp.lifecycleStatus === 'Offer Extended'
                    ? 'Review Offer'
                    : 'Open Dossier'}
                </button>
              </div>
            </>
          ) : (
            <div className="my-auto text-center space-y-2">
              <h2 className="font-serif text-[22px] font-bold">All Clocks Clear</h2>
              <p className="text-[13px] opacity-85">
                Log a new internship opportunity to start tracking deadlines and assessments.
              </p>
            </div>
          )}
        </aside>
      </section>

      {/* Collapsible Daily Alert Digest */}
      {showDigest && (
        <section className="bg-ed-surface dark:bg-ed-dark-surface border border-ed-border dark:border-ed-dark-border rounded-xl p-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="font-mono text-[11px] uppercase text-ed-terracotta font-semibold">
                Automated 08:00 AM Schedule
              </span>
              <h2 className="font-serif text-[20px] font-bold text-ed-ink dark:text-ed-dark-ink">
                Daily Alert Digest
              </h2>
              <p className="font-mono text-xs text-ed-ink-muted dark:text-ed-dark-ink-muted">
                {digest.subject}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyDigest}
                className="px-3.5 py-1.5 rounded-full bg-ed-linen dark:bg-ed-dark-linen border border-ed-border dark:border-ed-dark-border text-xs font-semibold text-ed-ink dark:text-ed-dark-ink hover:bg-ed-linen-deep cursor-pointer"
              >
                {digestCopied ? 'Copied' : 'Copy Digest'}
              </button>
              <button
                type="button"
                onClick={() => setShowDigest(false)}
                className="w-8 h-8 rounded-full bg-ed-linen dark:bg-ed-dark-linen border border-ed-border dark:border-ed-dark-border flex items-center justify-center text-ed-ink-muted cursor-pointer"
                aria-label="Close daily digest"
              >
                <span className="material-symbols-outlined text-[16px]">close</span>
              </button>
            </div>
          </div>
          <pre className="font-mono text-xs bg-ed-linen/70 dark:bg-ed-dark-linen p-4 rounded-lg border border-ed-border dark:border-ed-dark-border whitespace-pre-wrap text-ed-ink dark:text-ed-dark-ink overflow-x-auto">
            {digest.plainText}
          </pre>
        </section>
      )}

      {/* Row 2: Lower Bento Grid — Outreach & Deadlines Queue (8 Cols) + Insights & Weekly Cadence (4 Cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 8 Cols: Card-Based Outreach & Deadlines Queue */}
        <section
          aria-label="Priority Outreach and Clocks"
          className="lg:col-span-8 flex flex-col gap-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-serif text-[22px] font-bold text-ed-ink dark:text-ed-dark-ink">
              Outreach &amp; Deadlines Queue
            </h2>
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter queue">
              {(
                [
                  { id: 'ALL', label: `All (${allQueuePool.length})` },
                  { id: 'CRITICAL', label: `Critical (${qCriticalCount})` },
                  { id: 'ACTION_REQUIRED', label: `Follow-Up (${qFollowUpCount})` },
                  { id: 'WARNING', label: `Stale / Due (${qWarnCount})` },
                ] as const
              ).map((chip) => {
                const active = queueFilter === chip.id;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setQueueFilter(chip.id)}
                    className={`px-3 py-1 rounded-full text-[12px] transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-ed-forest text-ed-on-forest font-semibold'
                        : 'bg-ed-surface dark:bg-ed-dark-surface border border-ed-border dark:border-ed-dark-border text-ed-ink-muted dark:text-ed-dark-ink-muted hover:text-ed-ink dark:hover:text-ed-dark-ink font-medium'
                    }`}
                  >
                    {chip.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-3">
            {queueItems.length === 0 ? (
              <div className="bg-ed-surface dark:bg-ed-dark-surface border border-ed-border dark:border-ed-dark-border rounded-xl p-8 text-center text-sm text-ed-ink-muted dark:text-ed-dark-ink-muted">
                No active clocks in this filter tier. Your outreach cadence is up to date.
              </div>
            ) : (
              queueItems.map((app: EvaluatedApplication) => {
                const isCritical = app.clocks.priorityLevel === 'CRITICAL';
                const isFollowUp = app.clocks.operationalAlert.includes('FOLLOW-UP');
                const accentText =
                  app.clocks.priorityLevel === 'CRITICAL'
                    ? 'text-ed-crimson dark:text-ed-dark-on-crimson'
                    : app.clocks.priorityLevel === 'ACTION_REQUIRED'
                      ? 'text-ed-ochre dark:text-ed-dark-on-ochre'
                      : 'text-ed-terracotta dark:text-ed-dark-on-terracotta';

                const badgeShortLabel = app.clocks.operationalAlert
                  .replace(/^CRITICAL:\s*/, '')
                  .replace(/^ACTION:\s*/, '')
                  .replace(/^WARN:\s*/, '');

                return (
                  <article
                    key={app.id}
                    onClick={() => onInspectQuickDrawer(app.id)}
                    className="bg-ed-surface dark:bg-ed-dark-surface border border-ed-border dark:border-ed-dark-border hover:border-ed-forest/60 dark:hover:border-ed-dark-forest hover:shadow-[0_6px_18px_-10px_rgba(27,67,50,0.18)] rounded-xl p-4 flex flex-wrap items-center justify-between gap-4 cursor-pointer transition-all duration-150"
                  >
                    <div className="flex flex-col gap-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h3 className="text-[15px] font-bold text-ed-ink dark:text-ed-dark-ink">
                          {app.companyName} — {app.positionTitle}
                        </h3>
                        <span
                          className={`px-2 py-0.5 rounded-full font-mono text-[11px] font-semibold uppercase whitespace-nowrap ${priorityBadgeClasses(
                            app.clocks.priorityLevel as PriorityLevel
                          )}`}
                        >
                          {badgeShortLabel}
                        </span>
                      </div>
                      <p className="text-[13px] text-ed-ink-muted dark:text-ed-dark-ink-muted">
                        {app.acquisitionChannel} &middot;{' '}
                        <span className={`font-mono font-medium tabular-nums ${accentText}`}>
                          {app.clocks.clockSummary}
                        </span>
                      </p>
                    </div>

                    <div
                      className="flex items-center gap-2 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {isFollowUp ? (
                        <>
                          <button
                            type="button"
                            onClick={() => onOpenAIPrepForApp(app.id, 'brief')}
                            className="px-4 py-1.5 rounded-full bg-ed-linen dark:bg-ed-dark-linen border border-ed-border dark:border-ed-dark-border text-ed-ink dark:text-ed-dark-ink hover:bg-ed-linen-deep dark:hover:bg-ed-dark-linen-deep text-[13px] font-semibold whitespace-nowrap cursor-pointer"
                          >
                            Send Follow-Up
                          </button>
                          <button
                            type="button"
                            onClick={() => onLogFollowUp(app.id)}
                            className="px-3 py-1.5 rounded-full bg-ed-surface dark:bg-ed-dark-surface border border-ed-border dark:border-ed-dark-border text-ed-ink-muted dark:text-ed-dark-ink-muted hover:text-ed-forest text-[12px] font-medium whitespace-nowrap cursor-pointer"
                            title="Mark follow-up sent today"
                          >
                            Mark Sent
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onOpenDossier(app.id)}
                          className={`px-4 py-1.5 rounded-full text-[13px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                            isCritical
                              ? 'bg-ed-forest text-ed-on-forest hover:bg-ed-forest-hover'
                              : 'bg-ed-linen dark:bg-ed-dark-linen border border-ed-border dark:border-ed-dark-border text-ed-ink dark:text-ed-dark-ink hover:bg-ed-linen-deep dark:hover:bg-ed-dark-linen-deep'
                          }`}
                        >
                          {app.clocks.actionButtonLabel}
                        </button>
                      )}
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </section>

        {/* Right 4 Cols: Channel Yield + Funnel Snapshot + Weekly Audit Habit */}
        <aside
          aria-label="Funnel and Channel Insights"
          className="lg:col-span-4 flex flex-col gap-6"
        >
          {/* Where Interviews Come From */}
          <article className="bg-ed-surface dark:bg-ed-dark-surface border border-ed-border dark:border-ed-dark-border rounded-xl p-5 flex flex-col gap-4">
            <header className="flex items-center justify-between">
              <h2 className="font-serif text-[18px] font-bold text-ed-ink dark:text-ed-dark-ink">
                Where Interviews Come From
              </h2>
              <span className="font-mono text-[11px] uppercase text-ed-ink-muted dark:text-ed-dark-ink-muted">
                Yield %
              </span>
            </header>

            <div className="flex flex-col gap-3">
              {analytics.channelEfficiency.slice(0, 5).map((ch, idx) => (
                <div key={ch.channel} className="flex flex-col gap-1">
                  <div className="flex items-center justify-between text-[13px]">
                    <span className="font-medium text-ed-ink dark:text-ed-dark-ink">
                      {ch.channel}
                    </span>
                    <span
                      className={`font-mono font-semibold tabular-nums ${
                        CHANNEL_TEXT_CLASSES[Math.min(idx, CHANNEL_TEXT_CLASSES.length - 1)]
                      }`}
                    >
                      {ch.conversionRate.toFixed(1)}%
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-ed-linen dark:bg-ed-dark-linen overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        CHANNEL_BAR_CLASSES[Math.min(idx, CHANNEL_BAR_CLASSES.length - 1)]
                      }`}
                      style={{
                        width: `${Math.max(ch.conversionRate > 0 ? 8 : 0, Math.min(100, Math.round(ch.conversionRate)))}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </article>

          {/* Compact Pipeline Funnel */}
          <article className="bg-ed-surface dark:bg-ed-dark-surface border border-ed-border dark:border-ed-dark-border rounded-xl p-5 flex flex-col gap-3.5">
            <header className="flex items-center justify-between">
              <h2 className="font-serif text-[18px] font-bold text-ed-ink dark:text-ed-dark-ink">
                Pipeline Stages
              </h2>
              <button
                type="button"
                onClick={() => setShowDigest((v) => !v)}
                className="font-mono text-[11px] uppercase text-ed-forest dark:text-ed-dark-on-mint font-semibold hover:underline cursor-pointer"
              >
                {showDigest ? 'Hide Digest' : 'Daily Digest'}
              </button>
            </header>

            <div className="flex flex-col gap-2.5">
              {analytics.funnel
                .filter((s) => s.key !== 'closed')
                .map((stage) => (
                  <button
                    key={stage.key}
                    type="button"
                    onClick={() => onFilterByStages(stage.stages)}
                    className="w-full text-left flex items-center justify-between text-[13px] py-1 hover:text-ed-forest dark:hover:text-ed-dark-on-mint transition-colors cursor-pointer"
                  >
                    <span className="text-ed-ink dark:text-ed-dark-ink font-medium">
                      {stage.label}
                    </span>
                    <span className="font-mono font-semibold text-ed-forest dark:text-ed-dark-on-mint tabular-nums">
                      {stage.count}
                    </span>
                  </button>
                ))}
            </div>
          </article>

          {/* Weekly Pipeline Audit Warm Linen Card */}
          <article className="bg-ed-linen dark:bg-ed-dark-linen border border-ed-border dark:border-ed-dark-border rounded-xl p-5 flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <span className="font-mono text-[11px] uppercase text-ed-terracotta font-semibold">
                Weekly Habit &middot; 15 Min
              </span>
              <h3 className="font-serif text-[18px] font-bold text-ed-ink dark:text-ed-dark-ink">
                Weekly Pipeline Audit
              </h3>
              <p className="text-[13px] text-ed-ink-muted dark:text-ed-dark-ink-muted">
                Review {analytics.staleWishlistRecords.length} stale wishlist role(s) and archive{' '}
                {analytics.autoGhostCandidates.length} unanswered submission(s) older than 30 days.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenWeeklyAudit}
              className="w-full py-2.5 rounded-full bg-ed-forest text-ed-on-forest hover:bg-ed-forest-hover text-[13px] font-semibold transition-colors cursor-pointer"
            >
              Start Weekly Audit
            </button>
          </article>
        </aside>
      </div>
    </div>
  );
}
