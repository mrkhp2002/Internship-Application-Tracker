import { useEffect, useState } from 'react';
import {
  LIFECYCLE_STATUSES,
  TERMINAL_STATUSES,
  type ActivityLogRecord,
  type ApplicationRecord,
  type ContactRecord,
  type LifecycleStatus,
  type ResumeVersionRecord,
} from '../types/cadence';
import type { EvaluatedApplication } from '../lib/analytics/queries';
import {
  EDITORIAL_OFFICE_HUB_URL,
  priorityBadgeClasses,
  safeExternalUrl,
} from '../lib/ui-helpers';
import { EditorialImage } from './EditorialImage';

interface ApplicationDossierViewProps {
  application: EvaluatedApplication;
  contacts: ContactRecord[];
  resumes: ResumeVersionRecord[];
  activityLogs: ActivityLogRecord[];
  onBack: () => void;
  onUpdateApplication: (
    appId: string,
    patch: Partial<ApplicationRecord>
  ) => Promise<void> | void;
  onStageChange: (appId: string, nextStatus: LifecycleStatus) => Promise<void> | void;
  onDeleteApplication: (appId: string) => Promise<void> | void;
  onLogFollowUp: (appId: string) => Promise<void> | void;
  onArchiveSnapshotLogged: (appId: string, snapshot: string) => Promise<void> | void;
  onOpenAIPrep: (appId: string, tab: 'ats' | 'mock' | 'brief') => void;
}

export function ApplicationDossierView({
  application,
  contacts,
  resumes,
  activityLogs,
  onBack,
  onUpdateApplication,
  onStageChange,
  onDeleteApplication,
  onLogFollowUp,
  onArchiveSnapshotLogged,
  onOpenAIPrep,
}: ApplicationDossierViewProps) {
  const isTerminal = TERMINAL_STATUSES.includes(application.lifecycleStatus);
  const linkedResume = resumes.find((r) => r.id === application.resumeVersionId);
  const linkedContact = contacts.find(
    (c) =>
      c.id === application.primaryContactId ||
      (application.employerId && c.employerId === application.employerId)
  );
  const appLogs = activityLogs.filter((l) => l.applicationId === application.id);

  const [notice, setNotice] = useState<string | null>(null);
  const [editNotes, setEditNotes] = useState(application.notes || '');
  const [editNextAction, setEditNextAction] = useState(application.nextActionRequired || '');
  const [editSnapshot, setEditSnapshot] = useState(application.jobDescriptionSnapshot || '');
  const [editAppDeadline, setEditAppDeadline] = useState(application.applicationDeadline || '');
  const [editOaDue, setEditOaDue] = useState(application.assessmentDueDate || '');
  const [editOfferWindow, setEditOfferWindow] = useState(application.offerDecisionWindow || '');
  const [archiving, setArchiving] = useState(false);

  useEffect(() => {
    setEditNotes(application.notes || '');
    setEditNextAction(application.nextActionRequired || '');
    setEditSnapshot(application.jobDescriptionSnapshot || '');
    setEditAppDeadline(application.applicationDeadline || '');
    setEditOaDue(application.assessmentDueDate || '');
    setEditOfferWindow(application.offerDecisionWindow || '');
  }, [application]);

  const handleSaveDetails = async () => {
    if (isTerminal) return;
    await onUpdateApplication(application.id, {
      notes: editNotes,
      nextActionRequired: editNextAction,
      jobDescriptionSnapshot: editSnapshot,
      applicationDeadline: editAppDeadline || null,
      assessmentDueDate: editOaDue || null,
      offerDecisionWindow: editOfferWindow || null,
    });
    setNotice('Dossier changes saved to your campaign record.');
  };

  const handleArchiveUrl = async () => {
    if (isTerminal) return;
    setArchiving(true);
    try {
      const res = await fetch('/api/archive-posting', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: application.directApplicationUrl }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Archival failed.');
      setEditSnapshot(data.snapshot);
      await onArchiveSnapshotLogged(application.id, data.snapshot);
      setNotice(`Archived ${data.snapshot.length} characters from official posting URL.`);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to archive posting URL.');
    } finally {
      setArchiving(false);
    }
  };

  const handleCopyEmail = async () => {
    const email = application.primaryContactEmail || linkedContact?.email || '';
    if (!email) return;
    try {
      await navigator.clipboard.writeText(email);
      setNotice(`Copied ${email} to clipboard.`);
    } catch {
      setNotice(`Contact email: ${email}`);
    }
  };

  const safeHref = safeExternalUrl(application.directApplicationUrl);

  return (
    <div className="max-w-[1200px] mx-auto flex flex-col gap-7 animate-ed-enter">
      {/* Editorial Top Breadcrumb & Primary Decision Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-ed-border dark:border-ed-dark-border">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-ed-linen dark:bg-ed-dark-linen border border-ed-border dark:border-ed-dark-border text-ed-ink dark:text-ed-dark-ink text-[13px] font-semibold hover:border-ed-forest transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              arrow_back
            </span>
            <span>Overview</span>
          </button>
          <span className="font-mono text-[12px] text-ed-ink-muted dark:text-ed-dark-ink-muted">
            / Dossier / {application.recordKey.toUpperCase()}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isTerminal && (
            <select
              aria-label="Update lifecycle stage"
              value={application.lifecycleStatus}
              onChange={(e) => {
                const next = e.target.value as LifecycleStatus;
                void onStageChange(application.id, next);
                setNotice(`Stage updated to ${next}.`);
              }}
              className="px-3.5 py-2 rounded-full bg-ed-linen dark:bg-ed-dark-linen border border-ed-border dark:border-ed-dark-border text-ed-ink dark:text-ed-dark-ink text-[13px] font-semibold cursor-pointer"
            >
              {LIFECYCLE_STATUSES.map((st) => (
                <option key={st} value={st}>
                  Stage: {st}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => onOpenAIPrep(application.id, 'brief')}
            className="px-4 py-2 rounded-full bg-ed-linen dark:bg-ed-dark-linen border border-ed-border dark:border-ed-dark-border text-ed-ink dark:text-ed-dark-ink text-[13px] font-semibold hover:border-ed-forest transition-colors cursor-pointer"
          >
            Draft Outreach
          </button>
          {application.lifecycleStatus === 'Offer Extended' ? (
            <button
              type="button"
              onClick={() => {
                void onStageChange(application.id, 'Offer Accepted');
                setNotice('Offer accepted and logged to your internship campaign.');
              }}
              className="px-4 py-2 rounded-full bg-ed-forest text-ed-on-forest text-[13px] font-semibold hover:bg-ed-forest-hover transition-colors cursor-pointer"
            >
              Accept Offer
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onOpenAIPrep(application.id, 'ats')}
              className="px-4 py-2 rounded-full bg-ed-forest text-ed-on-forest text-[13px] font-semibold hover:bg-ed-forest-hover transition-colors cursor-pointer"
            >
              Run ATS Match
            </button>
          )}
        </div>
      </div>

      {/* Inline Notice */}
      {notice && (
        <div className="px-4 py-3 rounded-xl bg-ed-mint-soft dark:bg-ed-dark-mint-soft text-ed-on-mint dark:text-ed-dark-on-mint border border-ed-border dark:border-ed-dark-border flex items-center justify-between gap-3">
          <span className="text-[13px] font-semibold">{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="font-mono text-[11px] uppercase cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Hero Dossier Card (7 / 5 Split) */}
      <section className="bg-ed-surface dark:bg-ed-dark-surface border border-ed-border dark:border-ed-dark-border rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-7 p-7 sm:p-8 flex flex-col justify-between gap-6">
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={`px-2.5 py-0.5 rounded-full font-mono text-[11px] font-semibold uppercase ${priorityBadgeClasses(
                  application.clocks.priorityLevel
                )}`}
              >
                {application.clocks.operationalAlert}
              </span>
              <span className="font-mono text-[12px] text-ed-ink-muted dark:text-ed-dark-ink-muted tabular-nums">
                {application.clocks.clockSummary}
              </span>
            </div>

            <h1 className="font-serif text-[28px] sm:text-[32px] leading-tight font-bold text-ed-ink dark:text-ed-dark-ink">
              {application.companyName} — {application.positionTitle}
            </h1>

            <p className="text-[15px] leading-relaxed text-ed-ink-muted dark:text-ed-dark-ink-muted">
              {application.divisionUnit ? `${application.divisionUnit} · ` : ''}
              {application.primarySkillCluster} · {application.termPeriod} ({application.workAuthorization})
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-ed-border dark:border-ed-dark-border">
            <div className="flex flex-col">
              <span className="font-mono text-[11px] uppercase text-ed-ink-muted dark:text-ed-dark-ink-muted">
                Channel
              </span>
              <span className="text-[14px] font-semibold text-ed-ink dark:text-ed-dark-ink">
                {application.acquisitionChannel}
              </span>
            </div>
            <div className="flex flex-col">
              <span className="font-mono text-[11px] uppercase text-ed-ink-muted dark:text-ed-dark-ink-muted">
                Resume Used
              </span>
              <span className="font-mono text-[13px] font-semibold text-ed-forest dark:text-ed-dark-on-mint truncate">
                {linkedResume?.versionCode || 'Not linked'}
              </span>
            </div>
            <div className="flex flex-col">
              <span className="font-mono text-[11px] uppercase text-ed-ink-muted dark:text-ed-dark-ink-muted">
                Contact
              </span>
              <span className="text-[14px] font-semibold text-ed-ink dark:text-ed-dark-ink truncate">
                {linkedContact?.fullName || application.primaryContactEmail || 'Talent Team'}
              </span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 bg-ed-linen dark:bg-ed-dark-linen min-h-[240px]">
          <EditorialImage
            src={EDITORIAL_OFFICE_HUB_URL}
            alt={`${application.companyName} engineering hub`}
            fallbackLabel={application.companyName}
            fallbackIcon="apartment"
          />
        </div>
      </section>

      {/* Two-Column Dossier Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left 7 Cols: Milestones / Audit Log + Notes & Job Snapshot Editor */}
        <div className="lg:col-span-7 flex flex-col gap-6">
          <section className="bg-ed-surface dark:bg-ed-dark-surface border border-ed-border dark:border-ed-dark-border rounded-xl p-6 flex flex-col gap-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-serif text-[22px] font-bold text-ed-ink dark:text-ed-dark-ink">
                Milestones &amp; Activity Log
              </h2>
              <span className="font-mono text-[11px] uppercase text-ed-ink-muted dark:text-ed-dark-ink-muted">
                {appLogs.length} events
              </span>
            </div>

            <div className="flex flex-col gap-4 divide-y divide-ed-border dark:divide-ed-dark-border">
              {appLogs.length === 0 ? (
                <p className="text-[13px] text-ed-ink-muted dark:text-ed-dark-ink-muted">
                  Discovered on {application.dateDiscovered}. Stage transitions and AI prep briefs will log here automatically.
                </p>
              ) : (
                appLogs.map((log, i) => (
                  <div
                    key={log.id}
                    className={`${i > 0 ? 'pt-4' : 'pt-1'} flex items-start justify-between gap-4`}
                  >
                    <div className="flex flex-col gap-1">
                      <span className="text-[14px] font-bold text-ed-ink dark:text-ed-dark-ink">
                        {log.previousStatus && log.newStatus
                          ? `${log.previousStatus} → ${log.newStatus}`
                          : log.eventType.replace(/_/g, ' ')}
                      </span>
                      <p className="text-[13px] text-ed-ink-muted dark:text-ed-dark-ink-muted">
                        {log.details}
                      </p>
                    </div>
                    <span className="font-mono text-[12px] text-ed-terracotta font-semibold tabular-nums shrink-0">
                      {log.createdAt.slice(0, 10)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Editable Deadlines, Notes, & Anti-Link-Rot Job Snapshot */}
          <section className="bg-ed-surface dark:bg-ed-dark-surface border border-ed-border dark:border-ed-dark-border rounded-xl p-6 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-serif text-[20px] font-bold text-ed-ink dark:text-ed-dark-ink">
                Dossier Notes &amp; Posting Archive
              </h2>
              {!isTerminal && (
                <button
                  type="button"
                  disabled={archiving}
                  onClick={() => void handleArchiveUrl()}
                  className="px-3.5 py-1.5 rounded-full bg-ed-linen dark:bg-ed-dark-linen border border-ed-border dark:border-ed-dark-border text-xs font-semibold text-ed-ink dark:text-ed-dark-ink hover:border-ed-forest cursor-pointer disabled:opacity-60"
                >
                  {archiving ? 'Archiving URL...' : 'Archive Job URL'}
                </button>
              )}
            </div>

            {isTerminal && (
              <div className="p-3 rounded-lg bg-ed-linen dark:bg-ed-dark-linen text-xs text-ed-ink-muted dark:text-ed-dark-ink-muted">
                This dossier is in terminal state (<strong>{application.lifecycleStatus}</strong>) and locked from modification.
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <label className="flex flex-col gap-1">
                <span className="font-mono text-[11px] uppercase text-ed-ink-muted dark:text-ed-dark-ink-muted">
                  App Closes
                </span>
                <input
                  type="date"
                  disabled={isTerminal}
                  value={editAppDeadline}
                  onChange={(e) => setEditAppDeadline(e.target.value)}
                  className="rounded-lg border border-ed-border dark:border-ed-dark-border bg-ed-ground dark:bg-ed-dark-ground px-3 py-2 font-mono text-xs disabled:opacity-60"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-mono text-[11px] uppercase text-ed-ink-muted dark:text-ed-dark-ink-muted">
                  OA Cutoff
                </span>
                <input
                  type="date"
                  disabled={isTerminal}
                  value={editOaDue}
                  onChange={(e) => setEditOaDue(e.target.value)}
                  className="rounded-lg border border-ed-border dark:border-ed-dark-border bg-ed-ground dark:bg-ed-dark-ground px-3 py-2 font-mono text-xs disabled:opacity-60"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-mono text-[11px] uppercase text-ed-ink-muted dark:text-ed-dark-ink-muted">
                  Offer Window
                </span>
                <input
                  type="date"
                  disabled={isTerminal}
                  value={editOfferWindow}
                  onChange={(e) => setEditOfferWindow(e.target.value)}
                  className="rounded-lg border border-ed-border dark:border-ed-dark-border bg-ed-ground dark:bg-ed-dark-ground px-3 py-2 font-mono text-xs disabled:opacity-60"
                />
              </label>
            </div>

            <label className="flex flex-col gap-1 text-xs">
              <span className="font-mono text-[11px] uppercase text-ed-ink-muted dark:text-ed-dark-ink-muted">
                Next Action
              </span>
              <input
                disabled={isTerminal}
                value={editNextAction}
                onChange={(e) => setEditNextAction(e.target.value)}
                className="rounded-lg border border-ed-border dark:border-ed-dark-border bg-ed-ground dark:bg-ed-dark-ground px-3 py-2 text-sm disabled:opacity-60"
              />
            </label>

            <label className="flex flex-col gap-1 text-xs">
              <span className="font-mono text-[11px] uppercase text-ed-ink-muted dark:text-ed-dark-ink-muted">
                Interview &amp; Engineering Notes
              </span>
              <textarea
                rows={3}
                disabled={isTerminal}
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                className="rounded-lg border border-ed-border dark:border-ed-dark-border bg-ed-ground dark:bg-ed-dark-ground px-3 py-2 text-sm disabled:opacity-60"
              />
            </label>

            <label className="flex flex-col gap-1 text-xs">
              <span className="font-mono text-[11px] uppercase text-ed-ink-muted dark:text-ed-dark-ink-muted">
                Archived Job Description Snapshot
              </span>
              <textarea
                rows={4}
                disabled={isTerminal}
                value={editSnapshot}
                onChange={(e) => setEditSnapshot(e.target.value)}
                className="rounded-lg border border-ed-border dark:border-ed-dark-border bg-ed-ground dark:bg-ed-dark-ground px-3 py-2 font-mono text-xs disabled:opacity-60"
              />
            </label>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => {
                  void onDeleteApplication(application.id);
                  onBack();
                }}
                className="text-xs font-semibold text-ed-crimson hover:underline cursor-pointer"
              >
                Delete Record
              </button>
              {!isTerminal && (
                <button
                  type="button"
                  onClick={() => void handleSaveDetails()}
                  className="px-5 py-2 rounded-full bg-ed-forest text-ed-on-forest text-[13px] font-semibold hover:bg-ed-forest-hover cursor-pointer"
                >
                  Save Dossier
                </button>
              )}
            </div>
          </section>
        </div>

        {/* Right 5 Cols: Deep Forest Checklist + Warm Linen Recruiter Contact Card */}
        <aside className="lg:col-span-5 flex flex-col gap-6">
          <div className="bg-ed-forest text-ed-on-forest rounded-xl p-6 flex flex-col gap-4">
            <h2 className="font-serif text-[20px] font-bold">
              {application.lifecycleStatus === 'Offer Extended'
                ? 'Before You Sign'
                : 'Stage Readiness Checklist'}
            </h2>
            <ul className="flex flex-col gap-2.5 text-[13px]">
              <li className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  {application.jobDescriptionSnapshot ? 'check_circle' : 'radio_button_unchecked'}
                </span>
                <span>Archive official job description snapshot</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  {application.resumeVersionId ? 'check_circle' : 'radio_button_unchecked'}
                </span>
                <span>Verify linked resume ({linkedResume?.versionCode || 'unlinked'})</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  {application.lastFollowUpAt ? 'check_circle' : 'radio_button_unchecked'}
                </span>
                <span>Log recruiter follow-up or technical prep drill</span>
              </li>
            </ul>
            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                onClick={() => onOpenAIPrep(application.id, 'mock')}
                className="w-full py-2 rounded-full bg-ed-surface text-ed-forest font-semibold text-[13px] hover:bg-ed-linen transition-colors cursor-pointer"
              >
                Launch Principal Mock Interview
              </button>
              {!isTerminal && (
                <button
                  type="button"
                  onClick={() => {
                    void onLogFollowUp(application.id);
                    setNotice('Follow-up logged for today.');
                  }}
                  className="w-full py-2 rounded-full bg-white/10 text-ed-on-forest font-semibold text-[13px] hover:bg-white/20 transition-colors cursor-pointer"
                >
                  Log Follow-Up Sent Today
                </button>
              )}
            </div>
          </div>

          <div className="bg-ed-linen dark:bg-ed-dark-linen border border-ed-border dark:border-ed-dark-border rounded-xl p-6 flex flex-col gap-3">
            <span className="font-mono text-[11px] uppercase text-ed-terracotta font-semibold">
              Recruiter Contact
            </span>
            <span className="text-[15px] font-bold text-ed-ink dark:text-ed-dark-ink">
              {linkedContact?.fullName || `${application.companyName} Talent Team`}
            </span>
            <span className="text-[13px] text-ed-ink-muted dark:text-ed-dark-ink-muted">
              {linkedContact?.roleTitle || 'University Relations & Technical Recruiting'}
            </span>
            <div className="flex items-center justify-between pt-2 border-t border-ed-border dark:border-ed-dark-border gap-2">
              <span className="font-mono text-[12px] text-ed-ink dark:text-ed-dark-ink truncate">
                {application.primaryContactEmail || linkedContact?.email || 'No email logged'}
              </span>
              {(application.primaryContactEmail || linkedContact?.email) && (
                <button
                  type="button"
                  onClick={() => void handleCopyEmail()}
                  className="font-semibold text-[12px] text-ed-forest dark:text-ed-dark-on-mint hover:underline cursor-pointer shrink-0"
                >
                  Copy
                </button>
              )}
            </div>
            {safeHref && (
              <a
                href={safeHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 pt-2 font-mono text-[12px] text-ed-forest dark:text-ed-dark-on-mint hover:underline break-all"
              >
                <span>Open Official Job Posting</span>
                <span className="material-symbols-outlined text-[14px]">open_in_new</span>
              </a>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
