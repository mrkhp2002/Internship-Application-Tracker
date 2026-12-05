import { useEffect, useState } from 'react';
import {
  ACQUISITION_CHANNELS,
  LIFECYCLE_STATUSES,
  SKILL_CLUSTERS,
  TERM_PERIODS,
  TERMINAL_STATUSES,
  WORK_AUTHORIZATIONS,
  type ActivityLogRecord,
  type ApplicationRecord,
  type ContactRecord,
  type EmployerRecord,
  type LifecycleStatus,
  type ResumeVersionRecord,
} from '../types/cadence';
import type { EvaluatedApplication, PipelineAnalytics } from '../lib/analytics/queries';
import { generateRecordKey } from '../lib/record-key';
import {
  createApplicationSchema,
  type CreateApplicationInput,
} from '../lib/validators/application';
import { priorityBadgeClasses, safeExternalUrl } from '../lib/ui-helpers';
import { REFERENCE_TODAY } from '../data/seedData';

export type DrawerMode = 'inspect' | 'create' | 'audit' | null;

interface RecordInspectorDrawerProps {
  mode: DrawerMode;
  application: EvaluatedApplication | null;
  allApplications: ApplicationRecord[];
  employers: EmployerRecord[];
  contacts: ContactRecord[];
  resumes: ResumeVersionRecord[];
  activityLogs: ActivityLogRecord[];
  analytics: PipelineAnalytics;
  prefillEmployer: EmployerRecord | null;
  onClose: () => void;
  onOpenFullDossier: (appId: string) => void;
  onCreateApplication: (input: CreateApplicationInput) => Promise<{ ok: boolean; error?: string }>;
  onUpdateApplication: (
    appId: string,
    patch: Partial<ApplicationRecord>
  ) => Promise<void> | void;
  onStageChange: (appId: string, nextStatus: LifecycleStatus) => Promise<void> | void;
  onDeleteApplication: (appId: string) => Promise<void> | void;
  onLogFollowUp: (appId: string) => Promise<void> | void;
  onArchiveSnapshotLogged: (appId: string, snapshot: string) => Promise<void> | void;
  onRunAutoGhostBatch: (appIds: string[]) => Promise<void> | void;
  onMarkWeeklyAuditDone: () => void;
  onOpenAIPrep: (appId: string, tab: 'ats' | 'mock' | 'brief') => void;
}

export function RecordInspectorDrawer({
  mode,
  application,
  allApplications,
  employers,
  contacts,
  resumes,
  activityLogs,
  analytics,
  prefillEmployer,
  onClose,
  onOpenFullDossier,
  onCreateApplication,
  onUpdateApplication,
  onStageChange,
  onDeleteApplication,
  onLogFollowUp,
  onArchiveSnapshotLogged,
  onRunAutoGhostBatch,
  onMarkWeeklyAuditDone,
  onOpenAIPrep,
}: RecordInspectorDrawerProps) {
  // Create form state
  const [createForm, setCreateForm] = useState<CreateApplicationInput>({
    companyName: '',
    positionTitle: '',
    divisionUnit: '',
    termPeriod: 'Summer 2027',
    primarySkillCluster: 'Software Engineering',
    acquisitionChannel: 'University Portal',
    directApplicationUrl: '',
    workAuthorization: 'Direct Auth Required',
    dateDiscovered: REFERENCE_TODAY,
    applicationDeadline: null,
    lifecycleStatus: 'Wishlist',
    employerId: null,
    resumeVersionId: resumes[0]?.id ?? null,
    primaryContactId: null,
    primaryContactEmail: '',
    assessmentDueDate: null,
    offerDecisionWindow: null,
    nextActionRequired: '',
    notes: '',
  });
  const [createError, setCreateError] = useState<string | null>(null);

  // Inspect editable state
  const [editNotes, setEditNotes] = useState('');
  const [editNextAction, setEditNextAction] = useState('');
  const [editContactEmail, setEditContactEmail] = useState('');
  const [editResumeId, setEditResumeId] = useState('');
  const [editAppDeadline, setEditAppDeadline] = useState('');
  const [editOaDue, setEditOaDue] = useState('');
  const [editOfferWindow, setEditOfferWindow] = useState('');
  const [editSnapshot, setEditSnapshot] = useState('');
  const [archiving, setArchiving] = useState(false);
  const [archiveNotice, setArchiveNotice] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (mode === 'create') {
      setCreateError(null);
      const empContacts = prefillEmployer
        ? contacts.filter((c) => c.employerId === prefillEmployer.id)
        : [];
      setCreateForm({
        companyName: prefillEmployer?.name ?? '',
        positionTitle: '',
        divisionUnit: '',
        termPeriod: 'Summer 2027',
        primarySkillCluster: 'Software Engineering',
        acquisitionChannel: 'University Portal',
        directApplicationUrl: prefillEmployer?.websiteUrl
          ? `${prefillEmployer.websiteUrl.replace(/\/$/, '')}/intern-${Date.now().toString().slice(-4)}`
          : '',
        workAuthorization: 'Direct Auth Required',
        dateDiscovered: REFERENCE_TODAY,
        applicationDeadline: null,
        lifecycleStatus: 'Wishlist',
        employerId: prefillEmployer?.id ?? null,
        resumeVersionId: resumes[0]?.id ?? null,
        primaryContactId: empContacts[0]?.id ?? null,
        primaryContactEmail: empContacts[0]?.email ?? '',
        assessmentDueDate: null,
        offerDecisionWindow: null,
        nextActionRequired: 'Tailor resume keywords and submit application.',
        notes: '',
      });
    }
  }, [mode, prefillEmployer, contacts, resumes]);

  useEffect(() => {
    if (mode === 'inspect' && application) {
      setEditNotes(application.notes || '');
      setEditNextAction(application.nextActionRequired || '');
      setEditContactEmail(application.primaryContactEmail || '');
      setEditResumeId(application.resumeVersionId || '');
      setEditAppDeadline(application.applicationDeadline || '');
      setEditOaDue(application.assessmentDueDate || '');
      setEditOfferWindow(application.offerDecisionWindow || '');
      setEditSnapshot(application.jobDescriptionSnapshot || '');
      setArchiveNotice(null);
      setSavedNotice(false);
    }
  }, [mode, application]);

  if (!mode) return null;

  const isTerminal = application
    ? TERMINAL_STATUSES.includes(application.lifecycleStatus)
    : false;

  const appLogs = application
    ? activityLogs.filter((l) => l.applicationId === application.id)
    : [];

  const previewRecordKey =
    createForm.companyName && createForm.positionTitle && createForm.directApplicationUrl
      ? generateRecordKey(
          createForm.companyName,
          createForm.positionTitle,
          createForm.directApplicationUrl
        )
      : '';

  const duplicateDetected =
    Boolean(previewRecordKey) &&
    allApplications.some((a) => a.recordKey === previewRecordKey);

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    const parsed = createApplicationSchema.safeParse({
      ...createForm,
      applicationDeadline: createForm.applicationDeadline || null,
      assessmentDueDate: createForm.assessmentDueDate || null,
      offerDecisionWindow: createForm.offerDecisionWindow || null,
    });
    if (!parsed.success) {
      setCreateError(parsed.error.issues[0]?.message || 'Please verify all required fields.');
      return;
    }
    const res = await onCreateApplication(parsed.data);
    if (!res.ok) {
      setCreateError(res.error || 'Could not save application.');
      return;
    }
    onClose();
  };

  const handleSaveInspectChanges = async () => {
    if (!application || isTerminal) return;
    await onUpdateApplication(application.id, {
      notes: editNotes,
      nextActionRequired: editNextAction,
      primaryContactEmail: editContactEmail,
      resumeVersionId: editResumeId || null,
      applicationDeadline: editAppDeadline || null,
      assessmentDueDate: editOaDue || null,
      offerDecisionWindow: editOfferWindow || null,
      jobDescriptionSnapshot: editSnapshot,
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleArchiveUrl = async () => {
    if (!application || isTerminal) return;
    setArchiving(true);
    setArchiveNotice(null);
    try {
      const res = await fetch('/api/archive-posting', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: application.directApplicationUrl }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Unable to archive job URL.');
      }
      setEditSnapshot(data.snapshot);
      await onArchiveSnapshotLogged(application.id, data.snapshot);
      setArchiveNotice({
        type: 'ok',
        text: `Archived ${data.snapshot.length} characters via ${data.source}.`,
      });
    } catch (err) {
      setArchiveNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Archival failed.',
      });
    } finally {
      setArchiving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-ed-ink/35 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="relative z-10 w-full max-w-[540px] h-full bg-ed-surface dark:bg-ed-dark-surface border-l border-ed-border dark:border-ed-dark-border shadow-2xl flex flex-col animate-ed-drawer">
        {/* Editorial Drawer Header */}
        <div className="px-6 py-5 border-b border-ed-border dark:border-ed-dark-border flex items-start justify-between gap-3">
          <div className="min-w-0">
            <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-ed-terracotta dark:text-ed-dark-on-terracotta font-semibold">
              {mode === 'inspect'
                ? 'Application Dossier · Quick View'
                : mode === 'create'
                  ? 'New Pipeline Entry'
                  : 'Sunday 7:00 PM Operational Cadence'}
            </span>
            <h2 className="font-serif text-[22px] font-bold text-ed-ink dark:text-ed-dark-ink leading-tight mt-0.5 truncate">
              {mode === 'inspect' && application
                ? application.companyName
                : mode === 'create'
                  ? 'Add Opportunity'
                  : 'Weekly Pipeline Hygiene Audit'}
            </h2>
            {mode === 'inspect' && application && (
              <p className="text-[13px] text-ed-ink-muted dark:text-ed-dark-ink-muted truncate mt-0.5">
                {application.positionTitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full border border-ed-border dark:border-ed-dark-border flex items-center justify-center text-ed-ink-muted dark:text-ed-dark-ink-muted hover:bg-ed-linen dark:hover:bg-ed-dark-linen transition-colors cursor-pointer shrink-0"
            aria-label="Close drawer"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* INSPECT MODE */}
          {mode === 'inspect' && application && (
            <>
              {/* Summary Editorial Linen Card */}
              <div className="rounded-xl bg-ed-linen dark:bg-ed-dark-linen border border-ed-border dark:border-ed-dark-border p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`px-2.5 py-0.5 rounded-full font-mono text-[11px] font-semibold ${priorityBadgeClasses(
                      application.clocks.priorityLevel
                    )}`}
                  >
                    {application.clocks.operationalAlert}
                  </span>
                  <span className="font-mono text-[11px] text-ed-ink-muted dark:text-ed-dark-ink-muted">
                    {application.clocks.clockSummary}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div>
                    <div className="font-mono text-[10px] uppercase tracking-wider text-ed-ink-muted dark:text-ed-dark-ink-muted">
                      Record Key
                    </div>
                    <div className="font-mono text-[11px] font-semibold text-ed-ink dark:text-ed-dark-ink truncate">
                      {application.recordKey}
                    </div>
                  </div>
                  <div>
                    <div className="font-mono text-[10px] uppercase tracking-wider text-ed-ink-muted dark:text-ed-dark-ink-muted">
                      Channel
                    </div>
                    <div className="text-[12px] font-semibold text-ed-ink dark:text-ed-dark-ink truncate">
                      {application.acquisitionChannel}
                    </div>
                  </div>
                </div>
                {safeExternalUrl(application.directApplicationUrl) && (
                  <a
                    href={safeExternalUrl(application.directApplicationUrl)!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[12px] font-mono text-ed-forest dark:text-ed-dark-on-mint hover:underline break-all"
                  >
                    <span>{application.directApplicationUrl}</span>
                    <span className="material-symbols-outlined text-[14px]">open_in_new</span>
                  </a>
                )}
              </div>

              {isTerminal && (
                <div className="p-3.5 rounded-xl bg-ed-linen dark:bg-ed-dark-linen border border-ed-border dark:border-ed-dark-border text-[12px] text-ed-ink-muted dark:text-ed-dark-ink-muted">
                  This record is in terminal state (<strong>{application.lifecycleStatus}</strong>) and is locked from modification to preserve historical analytics integrity.
                </div>
              )}

              {/* Quick Actions */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onOpenFullDossier(application.id);
                    onClose();
                  }}
                  className="px-4 py-2 rounded-full bg-ed-forest dark:bg-ed-dark-forest text-ed-on-forest text-[12px] font-semibold hover:bg-ed-forest-hover transition-colors cursor-pointer inline-flex items-center gap-1.5"
                >
                  <span className="material-symbols-outlined text-[15px]">article</span>
                  <span>Open Full Dossier</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onOpenAIPrep(application.id, 'ats');
                    onClose();
                  }}
                  className="px-3.5 py-2 rounded-full bg-ed-linen dark:bg-ed-dark-linen border border-ed-border dark:border-ed-dark-border text-[12px] font-semibold text-ed-ink dark:text-ed-dark-ink hover:bg-ed-linen-deep cursor-pointer"
                >
                  ATS Match
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onOpenAIPrep(application.id, 'mock');
                    onClose();
                  }}
                  className="px-3.5 py-2 rounded-full bg-ed-linen dark:bg-ed-dark-linen border border-ed-border dark:border-ed-dark-border text-[12px] font-semibold text-ed-ink dark:text-ed-dark-ink hover:bg-ed-linen-deep cursor-pointer"
                >
                  Mock Panel
                </button>
                {!isTerminal && (
                  <button
                    type="button"
                    onClick={() => void onLogFollowUp(application.id)}
                    className="px-3.5 py-2 rounded-full bg-ed-surface dark:bg-ed-dark-surface border border-ed-border dark:border-ed-dark-border text-[12px] font-semibold text-ed-forest dark:text-ed-dark-on-mint hover:bg-ed-linen cursor-pointer"
                  >
                    Log Follow-Up
                  </button>
                )}
              </div>

              {/* Editable Core Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-[12px]">
                <label className="space-y-1">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-ed-ink-muted dark:text-ed-dark-ink-muted">
                    Lifecycle Stage
                  </span>
                  <select
                    disabled={isTerminal}
                    value={application.lifecycleStatus}
                    onChange={(e) =>
                      void onStageChange(application.id, e.target.value as LifecycleStatus)
                    }
                    className="w-full px-3 py-2 rounded-lg border border-ed-border dark:border-ed-dark-border bg-ed-ground dark:bg-ed-dark-ground text-[13px] text-ed-ink dark:text-ed-dark-ink disabled:opacity-60"
                  >
                    {LIFECYCLE_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-ed-ink-muted dark:text-ed-dark-ink-muted">
                    Linked Resume Version
                  </span>
                  <select
                    disabled={isTerminal}
                    value={editResumeId}
                    onChange={(e) => setEditResumeId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-ed-border dark:border-ed-dark-border bg-ed-ground dark:bg-ed-dark-ground text-[13px] font-mono text-ed-ink dark:text-ed-dark-ink disabled:opacity-60"
                  >
                    <option value="">None linked</option>
                    {resumes.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.versionCode}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-ed-ink-muted dark:text-ed-dark-ink-muted">
                    Application Deadline
                  </span>
                  <input
                    type="date"
                    disabled={isTerminal}
                    value={editAppDeadline}
                    onChange={(e) => setEditAppDeadline(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg border border-ed-border dark:border-ed-dark-border bg-ed-ground dark:bg-ed-dark-ground font-mono text-[12px] text-ed-ink dark:text-ed-dark-ink disabled:opacity-60"
                  />
                </label>

                <label className="space-y-1">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-ed-ink-muted dark:text-ed-dark-ink-muted">
                    OA Cutoff Date
                  </span>
                  <input
                    type="date"
                    disabled={isTerminal}
                    value={editOaDue}
                    onChange={(e) => setEditOaDue(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg border border-ed-border dark:border-ed-dark-border bg-ed-ground dark:bg-ed-dark-ground font-mono text-[12px] text-ed-ink dark:text-ed-dark-ink disabled:opacity-60"
                  />
                </label>

                <label className="space-y-1">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-ed-ink-muted dark:text-ed-dark-ink-muted">
                    Offer Decision Window
                  </span>
                  <input
                    type="date"
                    disabled={isTerminal}
                    value={editOfferWindow}
                    onChange={(e) => setEditOfferWindow(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg border border-ed-border dark:border-ed-dark-border bg-ed-ground dark:bg-ed-dark-ground font-mono text-[12px] text-ed-ink dark:text-ed-dark-ink disabled:opacity-60"
                  />
                </label>

                <label className="space-y-1">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-ed-ink-muted dark:text-ed-dark-ink-muted">
                    Primary Contact Email
                  </span>
                  <input
                    type="email"
                    disabled={isTerminal}
                    value={editContactEmail}
                    onChange={(e) => setEditContactEmail(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg border border-ed-border dark:border-ed-dark-border bg-ed-ground dark:bg-ed-dark-ground text-[12px] text-ed-ink dark:text-ed-dark-ink disabled:opacity-60"
                  />
                </label>
              </div>

              <label className="block space-y-1 text-[12px]">
                <span className="font-mono text-[10px] uppercase tracking-wider text-ed-ink-muted dark:text-ed-dark-ink-muted">
                  Next Action Required
                </span>
                <input
                  disabled={isTerminal}
                  value={editNextAction}
                  onChange={(e) => setEditNextAction(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg border border-ed-border dark:border-ed-dark-border bg-ed-ground dark:bg-ed-dark-ground text-[13px] text-ed-ink dark:text-ed-dark-ink disabled:opacity-60"
                />
              </label>

              <label className="block space-y-1 text-[12px]">
                <span className="font-mono text-[10px] uppercase tracking-wider text-ed-ink-muted dark:text-ed-dark-ink-muted">
                  Engineering &amp; Interview Notes
                </span>
                <textarea
                  rows={3}
                  disabled={isTerminal}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg border border-ed-border dark:border-ed-dark-border bg-ed-ground dark:bg-ed-dark-ground text-[13px] text-ed-ink dark:text-ed-dark-ink disabled:opacity-60"
                />
              </label>

              {/* Job Description Snapshot + URL Archiver */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-ed-ink-muted dark:text-ed-dark-ink-muted">
                    Job Description Snapshot (Anti-Link-Rot)
                  </span>
                  {!isTerminal && (
                    <button
                      type="button"
                      disabled={archiving}
                      onClick={() => void handleArchiveUrl()}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-ed-linen dark:bg-ed-dark-linen border border-ed-border dark:border-ed-dark-border text-[11px] font-semibold text-ed-forest dark:text-ed-dark-on-mint hover:bg-ed-linen-deep cursor-pointer disabled:opacity-60"
                    >
                      <span className="material-symbols-outlined text-[14px]">archive</span>
                      <span>{archiving ? 'Archiving...' : 'Archive Job URL'}</span>
                    </button>
                  )}
                </div>
                {archiveNotice && (
                  <div
                    className={`px-3 py-2 rounded-lg text-[11px] font-semibold ${
                      archiveNotice.type === 'ok'
                        ? 'bg-ed-mint-soft text-ed-on-mint dark:bg-ed-dark-mint-soft dark:text-ed-dark-on-mint'
                        : 'bg-ed-ochre-soft text-ed-on-ochre dark:bg-ed-dark-ochre-soft dark:text-ed-dark-on-ochre'
                    }`}
                  >
                    {archiveNotice.text}
                  </div>
                )}
                <textarea
                  rows={4}
                  disabled={isTerminal}
                  value={editSnapshot}
                  onChange={(e) => setEditSnapshot(e.target.value)}
                  placeholder="Archived job description text for ATS matching and interview prep..."
                  className="w-full px-3.5 py-2 rounded-lg border border-ed-border dark:border-ed-dark-border bg-ed-ground dark:bg-ed-dark-ground font-mono text-[12px] text-ed-ink dark:text-ed-dark-ink disabled:opacity-60"
                />
              </div>

              {!isTerminal ? (
                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      void onDeleteApplication(application.id);
                      onClose();
                    }}
                    className="text-[12px] font-semibold text-ed-crimson hover:underline cursor-pointer"
                  >
                    Delete Record
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSaveInspectChanges()}
                    className="px-5 py-2 rounded-full bg-ed-terracotta text-ed-on-forest text-[13px] font-semibold hover:opacity-90 cursor-pointer"
                  >
                    {savedNotice ? 'Saved!' : 'Save Changes'}
                  </button>
                </div>
              ) : (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      void onDeleteApplication(application.id);
                      onClose();
                    }}
                    className="text-[12px] font-semibold text-ed-crimson hover:underline cursor-pointer"
                  >
                    Delete Archived Record
                  </button>
                </div>
              )}

              {/* Activity Logs Audit Trail */}
              <div className="pt-4 border-t border-ed-border dark:border-ed-dark-border space-y-2.5">
                <div className="font-mono text-[11px] uppercase tracking-wider font-semibold text-ed-ink-muted dark:text-ed-dark-ink-muted">
                  Activity Audit Trail ({appLogs.length})
                </div>
                {appLogs.length === 0 ? (
                  <div className="text-[12px] text-ed-ink-muted dark:text-ed-dark-ink-muted">
                    No activity events recorded yet.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {appLogs.map((log) => (
                      <div
                        key={log.id}
                        className="rounded-xl bg-ed-ground dark:bg-ed-dark-ground border border-ed-border dark:border-ed-dark-border p-3.5 text-[12px] space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[10px] font-semibold text-ed-forest dark:text-ed-dark-on-mint">
                            {log.eventType}
                          </span>
                          <span className="font-mono text-[10px] text-ed-ink-muted dark:text-ed-dark-ink-muted">
                            {log.createdAt.slice(0, 16).replace('T', ' ')}
                          </span>
                        </div>
                        {log.previousStatus && log.newStatus && (
                          <div className="font-mono text-[11px] text-ed-ink dark:text-ed-dark-ink">
                            {log.previousStatus} &rarr; <strong>{log.newStatus}</strong>
                          </div>
                        )}
                        <p className="text-ed-ink-muted dark:text-ed-dark-ink-muted">
                          {log.details}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {/* CREATE MODE */}
          {mode === 'create' && (
            <form onSubmit={handleCreateSubmit} className="space-y-4 text-[12px]">
              {createError && (
                <div className="px-4 py-3 rounded-xl bg-ed-crimson-soft text-ed-on-crimson dark:bg-ed-dark-crimson-soft dark:text-ed-dark-on-crimson font-medium">
                  {createError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="space-y-1">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-ed-ink-muted dark:text-ed-dark-ink-muted">
                    Quick Pick Target Employer
                  </span>
                  <select
                    value={createForm.employerId ?? ''}
                    onChange={(e) => {
                      const emp = employers.find((x) => x.id === e.target.value);
                      if (emp) {
                        const c = contacts.find((ct) => ct.employerId === emp.id);
                        setCreateForm({
                          ...createForm,
                          employerId: emp.id,
                          companyName: emp.name,
                          primaryContactId: c?.id ?? null,
                          primaryContactEmail: c?.email ?? '',
                        });
                      } else {
                        setCreateForm({ ...createForm, employerId: null });
                      }
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-ed-border dark:border-ed-dark-border bg-ed-ground dark:bg-ed-dark-ground text-[13px] text-ed-ink dark:text-ed-dark-ink"
                  >
                    <option value="">Custom Company...</option>
                    {employers.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-ed-ink-muted dark:text-ed-dark-ink-muted">
                    Company Name *
                  </span>
                  <input
                    required
                    value={createForm.companyName}
                    onChange={(e) =>
                      setCreateForm({ ...createForm, companyName: e.target.value })
                    }
                    placeholder="e.g., WSO2"
                    className="w-full px-3 py-2 rounded-lg border border-ed-border dark:border-ed-dark-border bg-ed-ground dark:bg-ed-dark-ground text-[13px] text-ed-ink dark:text-ed-dark-ink"
                  />
                </label>

                <label className="space-y-1 sm:col-span-2">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-ed-ink-muted dark:text-ed-dark-ink-muted">
                    Position Title *
                  </span>
                  <input
                    required
                    value={createForm.positionTitle}
                    onChange={(e) =>
                      setCreateForm({ ...createForm, positionTitle: e.target.value })
                    }
                    placeholder="e.g., Distributed Systems Engineering Intern"
                    className="w-full px-3 py-2 rounded-lg border border-ed-border dark:border-ed-dark-border bg-ed-ground dark:bg-ed-dark-ground text-[13px] text-ed-ink dark:text-ed-dark-ink"
                  />
                </label>

                <label className="space-y-1 sm:col-span-2">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-ed-ink-muted dark:text-ed-dark-ink-muted">
                    Direct Application URL *
                  </span>
                  <input
                    required
                    type="url"
                    value={createForm.directApplicationUrl}
                    onChange={(e) =>
                      setCreateForm({ ...createForm, directApplicationUrl: e.target.value })
                    }
                    placeholder="https://company.com/careers/intern-2027"
                    className="w-full px-3 py-2 rounded-lg border border-ed-border dark:border-ed-dark-border bg-ed-ground dark:bg-ed-dark-ground text-[13px] font-mono text-ed-ink dark:text-ed-dark-ink"
                  />
                </label>

                {previewRecordKey && (
                  <div
                    className={`sm:col-span-2 px-3.5 py-2.5 rounded-xl font-mono text-[11px] ${
                      duplicateDetected
                        ? 'bg-ed-crimson-soft text-ed-on-crimson dark:bg-ed-dark-crimson-soft dark:text-ed-dark-on-crimson'
                        : 'bg-ed-linen dark:bg-ed-dark-linen text-ed-ink-muted dark:text-ed-dark-ink-muted'
                    }`}
                  >
                    Composite Record Key: <strong>{previewRecordKey}</strong>
                    {duplicateDetected && ' — DUPLICATE RECORD DETECTED'}
                  </div>
                )}

                <label className="space-y-1">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-ed-ink-muted dark:text-ed-dark-ink-muted">
                    Term Period
                  </span>
                  <select
                    value={createForm.termPeriod}
                    onChange={(e) =>
                      setCreateForm({
                        ...createForm,
                        termPeriod: e.target.value as CreateApplicationInput['termPeriod'],
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-ed-border dark:border-ed-dark-border bg-ed-ground dark:bg-ed-dark-ground text-[13px] text-ed-ink dark:text-ed-dark-ink"
                  >
                    {TERM_PERIODS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-ed-ink-muted dark:text-ed-dark-ink-muted">
                    Skill Cluster
                  </span>
                  <select
                    value={createForm.primarySkillCluster}
                    onChange={(e) =>
                      setCreateForm({
                        ...createForm,
                        primarySkillCluster:
                          e.target.value as CreateApplicationInput['primarySkillCluster'],
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-ed-border dark:border-ed-dark-border bg-ed-ground dark:bg-ed-dark-ground text-[13px] text-ed-ink dark:text-ed-dark-ink"
                  >
                    {SKILL_CLUSTERS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-ed-ink-muted dark:text-ed-dark-ink-muted">
                    Acquisition Channel
                  </span>
                  <select
                    value={createForm.acquisitionChannel}
                    onChange={(e) =>
                      setCreateForm({
                        ...createForm,
                        acquisitionChannel:
                          e.target.value as CreateApplicationInput['acquisitionChannel'],
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-ed-border dark:border-ed-dark-border bg-ed-ground dark:bg-ed-dark-ground text-[13px] text-ed-ink dark:text-ed-dark-ink"
                  >
                    {ACQUISITION_CHANNELS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-ed-ink-muted dark:text-ed-dark-ink-muted">
                    Initial Stage
                  </span>
                  <select
                    value={createForm.lifecycleStatus}
                    onChange={(e) =>
                      setCreateForm({
                        ...createForm,
                        lifecycleStatus: e.target.value as LifecycleStatus,
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-ed-border dark:border-ed-dark-border bg-ed-ground dark:bg-ed-dark-ground text-[13px] text-ed-ink dark:text-ed-dark-ink"
                  >
                    {LIFECYCLE_STATUSES.slice(0, 6).map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-ed-ink-muted dark:text-ed-dark-ink-muted">
                    Work Authorization
                  </span>
                  <select
                    value={createForm.workAuthorization}
                    onChange={(e) =>
                      setCreateForm({
                        ...createForm,
                        workAuthorization:
                          e.target.value as CreateApplicationInput['workAuthorization'],
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-ed-border dark:border-ed-dark-border bg-ed-ground dark:bg-ed-dark-ground text-[13px] text-ed-ink dark:text-ed-dark-ink"
                  >
                    {WORK_AUTHORIZATIONS.map((w) => (
                      <option key={w} value={w}>
                        {w}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-ed-ink-muted dark:text-ed-dark-ink-muted">
                    Application Deadline
                  </span>
                  <input
                    type="date"
                    value={createForm.applicationDeadline ?? ''}
                    onChange={(e) =>
                      setCreateForm({
                        ...createForm,
                        applicationDeadline: e.target.value || null,
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-ed-border dark:border-ed-dark-border bg-ed-ground dark:bg-ed-dark-ground text-[13px] font-mono text-ed-ink dark:text-ed-dark-ink"
                  />
                </label>

                <label className="space-y-1 sm:col-span-2">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-ed-ink-muted dark:text-ed-dark-ink-muted">
                    Notes
                  </span>
                  <textarea
                    rows={2}
                    value={createForm.notes}
                    onChange={(e) =>
                      setCreateForm({ ...createForm, notes: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-ed-border dark:border-ed-dark-border bg-ed-ground dark:bg-ed-dark-ground text-[13px] text-ed-ink dark:text-ed-dark-ink"
                  />
                </label>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-ed-border dark:border-ed-dark-border">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-full border border-ed-border dark:border-ed-dark-border text-[12px] font-semibold text-ed-ink dark:text-ed-dark-ink hover:bg-ed-linen cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={duplicateDetected}
                  className="px-5 py-2 rounded-full bg-ed-terracotta text-ed-on-forest text-[13px] font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer"
                >
                  Add Opportunity
                </button>
              </div>
            </form>
          )}

          {/* WEEKLY AUDIT MODE */}
          {mode === 'audit' && (
            <div className="space-y-5">
              {/* Step 1: Auto-Ghosting Job */}
              <div className="rounded-xl border border-ed-border dark:border-ed-dark-border bg-ed-ground/60 dark:bg-ed-dark-ground/60 p-5 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-ed-forest dark:text-ed-dark-on-mint font-semibold">
                      Step 1 · Auto-Ghost Archiver (&gt;30d Unanswered)
                    </div>
                    <h3 className="font-serif text-[18px] font-bold text-ed-ink dark:text-ed-dark-ink mt-0.5">
                      {analytics.autoGhostCandidates.length} Unanswered Submissions Ready to Archive
                    </h3>
                  </div>
                  {analytics.autoGhostCandidates.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        void onRunAutoGhostBatch(
                          analytics.autoGhostCandidates.map((a) => a.id)
                        )
                      }
                      className="px-4 py-1.5 rounded-full bg-ed-forest dark:bg-ed-dark-forest text-ed-on-forest text-[12px] font-semibold hover:bg-ed-forest-hover cursor-pointer"
                    >
                      Auto-Ghost All ({analytics.autoGhostCandidates.length})
                    </button>
                  )}
                </div>

                {analytics.autoGhostCandidates.length === 0 ? (
                  <p className="text-[13px] text-ed-ink-muted dark:text-ed-dark-ink-muted">
                    Pipeline is clean — zero unanswered applications exceed the 30-day ghosting threshold.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {analytics.autoGhostCandidates.map((app) => (
                      <div
                        key={app.id}
                        className="rounded-xl bg-ed-surface dark:bg-ed-dark-surface border border-ed-border dark:border-ed-dark-border p-3.5 flex items-center justify-between gap-3 text-[12px]"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-ed-ink dark:text-ed-dark-ink truncate">
                            {app.companyName} — {app.positionTitle}
                          </div>
                          <div className="font-mono text-[11px] text-ed-ink-muted dark:text-ed-dark-ink-muted mt-0.5">
                            Submitted {app.dateSubmitted} ({app.clocks.followUpStatus.daysSinceSubmission}d ago)
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void onRunAutoGhostBatch([app.id])}
                          className="px-3 py-1 rounded-full border border-ed-border dark:border-ed-dark-border font-semibold text-ed-ink dark:text-ed-dark-ink hover:bg-ed-linen cursor-pointer shrink-0"
                        >
                          Ghost
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Step 2: Stale Wishlists */}
              <div className="rounded-xl border border-ed-border dark:border-ed-dark-border bg-ed-ground/60 dark:bg-ed-dark-ground/60 p-5 space-y-3.5">
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-ed-ochre dark:text-ed-dark-on-ochre font-semibold">
                    Step 2 · Stale Wishlist Triage
                  </div>
                  <h3 className="font-serif text-[18px] font-bold text-ed-ink dark:text-ed-dark-ink mt-0.5">
                    {analytics.staleWishlistRecords.length} Saved Roles Requiring Action
                  </h3>
                </div>
                {analytics.staleWishlistRecords.length === 0 ? (
                  <p className="text-[13px] text-ed-ink-muted dark:text-ed-dark-ink-muted">
                    No stale wishlist entries pending triage.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {analytics.staleWishlistRecords.map((app) => (
                      <div
                        key={app.id}
                        className="rounded-xl bg-ed-surface dark:bg-ed-dark-surface border border-ed-border dark:border-ed-dark-border p-3.5 flex items-center justify-between gap-2 text-[12px]"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-ed-ink dark:text-ed-dark-ink truncate">
                            {app.companyName} — {app.positionTitle}
                          </div>
                          <div className="font-mono text-[11px] text-ed-ink-muted dark:text-ed-dark-ink-muted mt-0.5">
                            {app.clocks.clockSummary}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => void onStageChange(app.id, 'Applied')}
                            className="px-3 py-1 rounded-full bg-ed-forest dark:bg-ed-dark-forest text-ed-on-forest font-semibold whitespace-nowrap cursor-pointer"
                          >
                            Mark Applied
                          </button>
                          <button
                            type="button"
                            onClick={() => void onStageChange(app.id, 'Withdrawn')}
                            className="px-2.5 py-1 rounded-full border border-ed-border dark:border-ed-dark-border text-ed-ink dark:text-ed-dark-ink whitespace-nowrap cursor-pointer"
                          >
                            Drop
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    onMarkWeeklyAuditDone();
                    onClose();
                  }}
                  className="px-5 py-2.5 rounded-full bg-ed-forest dark:bg-ed-dark-forest text-ed-on-forest text-[13px] font-semibold hover:bg-ed-forest-hover transition-colors cursor-pointer"
                >
                  Complete Weekly Audit
                </button>
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
