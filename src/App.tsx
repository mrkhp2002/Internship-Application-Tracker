import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  TERMINAL_STATUSES,
  type ActivityLogRecord,
  type ApplicationRecord,
  type CadenceSettings,
  type CohortFilter,
  type ContactRecord,
  type EmployerRecord,
  type LifecycleStatus,
  type NavTab,
  type ResumeVersionRecord,
} from './types/cadence';
import {
  DEFAULT_SETTINGS,
  REFERENCE_TODAY,
  SEED_ACTIVITY_LOGS,
  SEED_APPLICATIONS,
  SEED_CONTACTS,
  SEED_EMPLOYERS,
  SEED_RESUMES,
} from './data/seedData';
import { computePipelineAnalytics } from './lib/analytics/queries';
import { generateRecordKey } from './lib/record-key';
import type {
  CreateApplicationInput,
  CreateContactInput,
  CreateEmployerInput,
} from './lib/validators/application';
import {
  auth,
  signInWithGoogle,
  signOutUser,
  testFirestoreConnection,
} from './lib/firebase';
import {
  createActivityLogDoc,
  createApplicationDoc,
  createContactDoc,
  createEmployerDoc,
  createResumeVersionDoc,
  deleteApplicationDoc,
  deleteContactDoc,
  deleteResumeVersionDoc,
  makeSafeDocId,
  saveUserSettingsDoc,
  seedUserWorkspaceIfEmpty,
  subscribeToUserWorkspace,
  updateApplicationDoc,
} from './lib/firestoreStore';
import { ErrorBoundary } from './components/ErrorBoundary';
import { EditorialNavbar } from './components/EditorialNavbar';
import { DashboardView } from './components/DashboardView';
import { ApplicationDossierView } from './components/ApplicationDossierView';
import { ApplicationsView } from './components/ApplicationsView';
import { KanbanView } from './components/KanbanView';
import { AnalyticsView } from './components/AnalyticsView';
import { EmployersView } from './components/EmployersView';
import { ResumesView } from './components/ResumesView';
import { AIPrepHubView } from './components/AIPrepHubView';
import { SettingsView } from './components/SettingsView';
import {
  RecordInspectorDrawer,
  type DrawerMode,
} from './components/RecordInspectorDrawer';

function CadenceWorkspace() {
  const [user, setUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [fatalSyncError, setFatalSyncError] = useState<Error | null>(null);

  // Core 5-entity domain state (starts with rich demo data; switches seamlessly to Firestore when signed in)
  const [employers, setEmployers] = useState<EmployerRecord[]>(SEED_EMPLOYERS);
  const [contacts, setContacts] = useState<ContactRecord[]>(SEED_CONTACTS);
  const [resumes, setResumes] = useState<ResumeVersionRecord[]>(SEED_RESUMES);
  const [applications, setApplications] = useState<ApplicationRecord[]>(SEED_APPLICATIONS);
  const [activityLogs, setActivityLogs] = useState<ActivityLogRecord[]>(SEED_ACTIVITY_LOGS);
  const [settings, setSettings] = useState<CadenceSettings>(DEFAULT_SETTINGS);

  // Navigation & UI state
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [dossierAppId, setDossierAppId] = useState<string | null>(null);
  const [cohort, setCohort] = useState<CohortFilter>('All Cohorts');
  const [funnelStageFilter, setFunnelStageFilter] = useState<LifecycleStatus[] | null>(null);

  // Quick slide-over Drawer state (Quick Inspect, Create Opportunity, Weekly Audit)
  const [drawerMode, setDrawerMode] = useState<DrawerMode>(null);
  const [inspectedAppId, setInspectedAppId] = useState<string | null>(null);
  const [prefillEmployer, setPrefillEmployer] = useState<EmployerRecord | null>(null);

  // AI Prep deep link state
  const [aiTargetAppId, setAiTargetAppId] = useState<string | null>(null);
  const [aiInitialTab, setAiInitialTab] = useState<'ats' | 'mock' | 'brief'>('ats');

  // Toast / stage-triggered banner
  const [toastBanner, setToastBanner] = useState<{
    text: string;
    actionLabel?: string;
    onAction?: () => void;
  } | null>(null);

  if (fatalSyncError) {
    throw fatalSyncError;
  }

  // Test Firestore connectivity on boot
  useEffect(() => {
    void testFirestoreConnection();
  }, []);

  // Apply light/dark theme class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  // Firebase Auth listener + Real-time Firestore subscriptions
  useEffect(() => {
    let workspaceSub: { unsubscribeAll: () => void } | null = null;

    const unsubAuth = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      if (workspaceSub) {
        workspaceSub.unsubscribeAll();
        workspaceSub = null;
      }

      if (nextUser && nextUser.emailVerified) {
        void seedUserWorkspaceIfEmpty(nextUser.uid, {
          employers: SEED_EMPLOYERS,
          contacts: SEED_CONTACTS,
          resumes: SEED_RESUMES,
          applications: SEED_APPLICATIONS,
          activityLogs: SEED_ACTIVITY_LOGS,
          settings: DEFAULT_SETTINGS,
        }).catch((err) => {
          setFatalSyncError(err instanceof Error ? err : new Error(String(err)));
        });

        workspaceSub = subscribeToUserWorkspace(nextUser.uid, {
          onEmployers: (items) => setEmployers(items),
          onContacts: (items) => setContacts(items),
          onResumes: (items) => setResumes(items),
          onApplications: (items) => setApplications(items),
          onActivityLogs: (items) => setActivityLogs(items),
          onSettings: (s) => {
            if (s) setSettings(s);
          },
          onError: (err) => setFatalSyncError(err),
        });
      } else {
        setEmployers(SEED_EMPLOYERS);
        setContacts(SEED_CONTACTS);
        setResumes(SEED_RESUMES);
        setApplications(SEED_APPLICATIONS);
        setActivityLogs(SEED_ACTIVITY_LOGS);
        setSettings(DEFAULT_SETTINGS);
      }
    });

    return () => {
      unsubAuth();
      if (workspaceSub) workspaceSub.unsubscribeAll();
    };
  }, []);

  const isCloudSynced = Boolean(user && user.emailVerified);

  const showToast = useCallback(
    (text: string, actionLabel?: string, onAction?: () => void) => {
      setToastBanner({ text, actionLabel, onAction });
      if (!actionLabel) {
        window.setTimeout(() => {
          setToastBanner((curr) => (curr?.text === text ? null : curr));
        }, 5000);
      }
    },
    []
  );

  // Analytics & Clock Engine evaluation
  const analytics = useMemo(
    () =>
      computePipelineAnalytics(
        applications,
        cohort,
        new Date(`${REFERENCE_TODAY}T12:00:00Z`),
        {
          followUpThresholdDays: settings.followUpThresholdDays,
          staleWishlistDays: settings.staleWishlistDays,
          archiveThresholdDays: settings.archiveThresholdDays,
        }
      ),
    [
      applications,
      cohort,
      settings.followUpThresholdDays,
      settings.staleWishlistDays,
      settings.archiveThresholdDays,
    ]
  );

  const inspectedApp = useMemo(
    () =>
      analytics.evaluatedApplications.find((a) => a.id === inspectedAppId) ??
      null,
    [analytics.evaluatedApplications, inspectedAppId]
  );

  const dossierApp = useMemo(
    () =>
      analytics.evaluatedApplications.find((a) => a.id === dossierAppId) ?? null,
    [analytics.evaluatedApplications, dossierAppId]
  );

  // Auth Handlers
  const handleSignIn = async () => {
    setAuthBusy(true);
    try {
      await signInWithGoogle();
      showToast('Signed in with Google. Workspace is now syncing to Cloud Firestore.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in cancelled.';
      showToast(`Google Sign-In: ${msg}`);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthBusy(true);
    try {
      await signOutUser();
      showToast('Signed out. Switched to local demo dataset.');
    } finally {
      setAuthBusy(false);
    }
  };

  // Activity Log Helper
  const appendLog = useCallback(
    async (
      applicationId: string,
      eventType: ActivityLogRecord['eventType'],
      details: string,
      previousStatus?: LifecycleStatus | null,
      newStatus?: LifecycleStatus | null
    ) => {
      const newLog: ActivityLogRecord = {
        id: makeSafeDocId('log'),
        applicationId,
        eventType,
        previousStatus: previousStatus ?? null,
        newStatus: newStatus ?? null,
        details,
        createdAt: new Date().toISOString(),
      };
      if (isCloudSynced && user) {
        await createActivityLogDoc(user.uid, newLog);
      } else {
        setActivityLogs((prev) => [newLog, ...prev]);
      }
    },
    [isCloudSynced, user]
  );

  // Create Application (with deterministic recordKey duplicate check)
  const handleCreateApplication = async (
    input: CreateApplicationInput
  ): Promise<{ ok: boolean; error?: string }> => {
    const recordKey = generateRecordKey(
      input.companyName,
      input.positionTitle,
      input.directApplicationUrl
    );
    if (applications.some((a) => a.recordKey === recordKey)) {
      return {
        ok: false,
        error: `Duplicate application prevented: record key "${recordKey}" already exists.`,
      };
    }

    const nowIso = new Date().toISOString();
    const newApp: ApplicationRecord = {
      id: makeSafeDocId('app'),
      recordKey,
      employerId: input.employerId ?? null,
      companyName: input.companyName,
      divisionUnit: input.divisionUnit || '',
      positionTitle: input.positionTitle,
      termPeriod: input.termPeriod,
      primarySkillCluster: input.primarySkillCluster,
      acquisitionChannel: input.acquisitionChannel,
      directApplicationUrl: input.directApplicationUrl,
      jobDescriptionSnapshot: '',
      workAuthorization: input.workAuthorization,
      resumeVersionId: input.resumeVersionId ?? null,
      dateDiscovered: input.dateDiscovered,
      applicationDeadline: input.applicationDeadline ?? null,
      dateSubmitted: input.lifecycleStatus !== 'Wishlist' ? REFERENCE_TODAY : null,
      lifecycleStatus: input.lifecycleStatus,
      assessmentDueDate: input.assessmentDueDate ?? null,
      assessmentSubmittedDate: null,
      offerDecisionWindow: input.offerDecisionWindow ?? null,
      primaryContactId: input.primaryContactId ?? null,
      primaryContactEmail: input.primaryContactEmail || '',
      lastFollowUpAt: null,
      nextActionRequired: input.nextActionRequired || '',
      notes: input.notes || '',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    if (isCloudSynced && user) {
      await createApplicationDoc(user.uid, newApp);
    } else {
      setApplications((prev) => [newApp, ...prev]);
    }

    await appendLog(
      newApp.id,
      'RECORD_INITIALIZED',
      `Created ${newApp.companyName} (${newApp.positionTitle}) via ${newApp.acquisitionChannel}.`,
      null,
      newApp.lifecycleStatus
    );

    showToast(`Added ${newApp.companyName} — ${newApp.positionTitle}`);
    return { ok: true };
  };

  // Lifecycle Stage Transition
  const handleStageChange = async (appId: string, nextStatus: LifecycleStatus) => {
    const target = applications.find((a) => a.id === appId);
    if (!target || target.lifecycleStatus === nextStatus) return;
    if (TERMINAL_STATUSES.includes(target.lifecycleStatus)) return;

    const patch: Partial<ApplicationRecord> = {
      lifecycleStatus: nextStatus,
    };

    if (target.lifecycleStatus === 'Wishlist' && nextStatus === 'Applied' && !target.dateSubmitted) {
      patch.dateSubmitted = REFERENCE_TODAY;
    }
    if (
      target.lifecycleStatus === 'OA Scheduled' &&
      (nextStatus === 'Recruiter Screen' || nextStatus === 'Technical Interview') &&
      !target.assessmentSubmittedDate
    ) {
      patch.assessmentSubmittedDate = REFERENCE_TODAY;
    }

    if (isCloudSynced && user) {
      await updateApplicationDoc(appId, target.lifecycleStatus, patch);
    } else {
      setApplications((prev) =>
        prev.map((a) =>
          a.id === appId
            ? { ...a, ...patch, updatedAt: new Date().toISOString() }
            : a
        )
      );
    }

    await appendLog(
      appId,
      'LIFECYCLE_STAGE_TRANSITION',
      `Transitioned from ${target.lifecycleStatus} to ${nextStatus}.`,
      target.lifecycleStatus,
      nextStatus
    );

    if (nextStatus === 'Recruiter Screen' || nextStatus === 'Technical Interview') {
      showToast(
        `${target.companyName} advanced to ${nextStatus}. Ready to generate a stage-specific AI Interview Prep Brief?`,
        'Open AI Prep Brief',
        () => {
          setDossierAppId(null);
          setAiTargetAppId(appId);
          setAiInitialTab('brief');
          setActiveTab('ai-prep');
          setToastBanner(null);
        }
      );
    } else {
      showToast(`${target.companyName} moved to ${nextStatus}.`);
    }
  };

  const handleUpdateApplication = async (
    appId: string,
    patch: Partial<ApplicationRecord>
  ) => {
    const target = applications.find((a) => a.id === appId);
    if (!target || TERMINAL_STATUSES.includes(target.lifecycleStatus)) return;

    if (isCloudSynced && user) {
      await updateApplicationDoc(appId, target.lifecycleStatus, patch);
    } else {
      setApplications((prev) =>
        prev.map((a) =>
          a.id === appId
            ? { ...a, ...patch, updatedAt: new Date().toISOString() }
            : a
        )
      );
    }
  };

  const handleDeleteApplication = async (appId: string) => {
    if (isCloudSynced && user) {
      await deleteApplicationDoc(appId);
    } else {
      setApplications((prev) => prev.filter((a) => a.id !== appId));
    }
    if (dossierAppId === appId) {
      setDossierAppId(null);
    }
    showToast('Application record removed.');
  };

  const handleLogFollowUp = async (appId: string) => {
    const target = applications.find((a) => a.id === appId);
    if (!target || TERMINAL_STATUSES.includes(target.lifecycleStatus)) return;

    await handleUpdateApplication(appId, { lastFollowUpAt: REFERENCE_TODAY });
    await appendLog(
      appId,
      'FOLLOW_UP_LOGGED',
      `Follow-up outreach logged for ${target.companyName} on ${REFERENCE_TODAY}.`,
      target.lifecycleStatus,
      target.lifecycleStatus
    );
    showToast(`Follow-up clock reset for ${target.companyName}.`);
  };

  const handleArchiveSnapshotLogged = async (appId: string, snapshot: string) => {
    await handleUpdateApplication(appId, { jobDescriptionSnapshot: snapshot });
    await appendLog(
      appId,
      'JOB_SNAPSHOT_ARCHIVED',
      `Archived ${snapshot.length}-character job description snapshot.`
    );
  };

  const handleRunAutoGhostBatch = async (appIds: string[]) => {
    for (const id of appIds) {
      const target = applications.find((a) => a.id === id);
      if (!target || TERMINAL_STATUSES.includes(target.lifecycleStatus)) continue;
      if (isCloudSynced && user) {
        await updateApplicationDoc(id, target.lifecycleStatus, {
          lifecycleStatus: 'Ghosted',
        });
      } else {
        setApplications((prev) =>
          prev.map((a) =>
            a.id === id
              ? { ...a, lifecycleStatus: 'Ghosted', updatedAt: new Date().toISOString() }
              : a
          )
        );
      }
      await appendLog(
        id,
        'WEEKLY_AUDIT_AUTO_GHOST',
        `Auto-archived to Ghosted after exceeding ${settings.archiveThresholdDays}-day unanswered threshold.`,
        target.lifecycleStatus,
        'Ghosted'
      );
    }
    showToast(`Auto-ghosted ${appIds.length} unanswered application(s) and updated Audit Logs.`);
  };

  // Employers, Contacts, Resumes, Settings handlers
  const handleAddEmployer = async (input: CreateEmployerInput) => {
    const newEmp: EmployerRecord = {
      id: makeSafeDocId('emp'),
      name: input.name,
      scaleCategory: input.scaleCategory,
      techFocus: input.techFocus,
      targetDecisionMakers: input.targetDecisionMakers,
      outreachChannels: input.outreachChannels,
      websiteUrl: input.websiteUrl || '',
      createdAt: new Date().toISOString(),
    };
    if (isCloudSynced && user) {
      await createEmployerDoc(user.uid, newEmp);
    } else {
      setEmployers((prev) => [...prev, newEmp].sort((a, b) => a.name.localeCompare(b.name)));
    }
    showToast(`Added target employer ${newEmp.name}.`);
  };

  const handleAddContact = async (input: CreateContactInput) => {
    const newContact: ContactRecord = {
      id: makeSafeDocId('cnt'),
      employerId: input.employerId,
      fullName: input.fullName,
      roleTitle: input.roleTitle,
      email: input.email || '',
      linkedinUrl: input.linkedinUrl || '',
      notes: input.notes || '',
      createdAt: new Date().toISOString(),
    };
    if (isCloudSynced && user) {
      await createContactDoc(user.uid, newContact);
    } else {
      setContacts((prev) => [newContact, ...prev]);
    }
    showToast(`Saved contact ${newContact.fullName}.`);
  };

  const handleDeleteContact = async (contactId: string) => {
    if (isCloudSynced && user) {
      await deleteContactDoc(contactId);
    } else {
      setContacts((prev) => prev.filter((c) => c.id !== contactId));
    }
  };

  const handleAddResume = async (
    resume: Omit<ResumeVersionRecord, 'id' | 'createdAt'>
  ) => {
    const newRes: ResumeVersionRecord = {
      id: makeSafeDocId('res'),
      ...resume,
      createdAt: new Date().toISOString(),
    };
    if (isCloudSynced && user) {
      await createResumeVersionDoc(user.uid, newRes);
    } else {
      setResumes((prev) => [newRes, ...prev]);
    }
    showToast(`Saved resume snapshot ${newRes.versionCode}.`);
  };

  const handleDeleteResume = async (resumeId: string) => {
    if (isCloudSynced && user) {
      await deleteResumeVersionDoc(resumeId);
    } else {
      setResumes((prev) => prev.filter((r) => r.id !== resumeId));
    }
  };

  const handleUpdateSettings = async (next: CadenceSettings) => {
    setSettings(next);
    if (isCloudSynced && user) {
      await saveUserSettingsDoc(user.uid, next);
    }
  };

  const handleResetWorkspace = async () => {
    if (isCloudSynced && user) {
      await seedUserWorkspaceIfEmpty(
        user.uid,
        {
          employers: SEED_EMPLOYERS,
          contacts: SEED_CONTACTS,
          resumes: SEED_RESUMES,
          applications: SEED_APPLICATIONS,
          activityLogs: SEED_ACTIVITY_LOGS,
          settings: DEFAULT_SETTINGS,
        },
        true
      );
      showToast('Re-seeded reference enterprise dataset to Cloud Firestore.');
    } else {
      setEmployers(SEED_EMPLOYERS);
      setContacts(SEED_CONTACTS);
      setResumes(SEED_RESUMES);
      setApplications(SEED_APPLICATIONS);
      setActivityLogs(SEED_ACTIVITY_LOGS);
      setSettings(DEFAULT_SETTINGS);
      showToast('Reset local workspace to reference dataset.');
    }
  };

  const openAIPrepFor = (appId: string, tab: 'ats' | 'mock' | 'brief') => {
    setDossierAppId(null);
    setAiTargetAppId(appId);
    setAiInitialTab(tab);
    setActiveTab('ai-prep');
  };

  return (
    <div className="min-h-screen flex flex-col bg-ed-ground dark:bg-ed-dark-ground text-ed-ink dark:text-ed-dark-ink font-sans antialiased">
      {/* Top Sticky Editorial Navigation */}
      <EditorialNavbar
        activeTab={activeTab}
        isDossierOpen={Boolean(dossierApp)}
        onSelectTab={(tab) => {
          setDossierAppId(null);
          setActiveTab(tab);
          if (tab !== 'applications') setFunnelStageFilter(null);
        }}
        totalAppsCount={applications.length}
        employersCount={employers.length}
        candidateName={settings.candidateName}
        user={user}
        onAddOpportunity={() => {
          setPrefillEmployer(null);
          setDrawerMode('create');
        }}
      />

      {/* Action Toast Banner */}
      {toastBanner && (
        <div className="max-w-[1360px] w-full mx-auto px-5 lg:px-8 pt-5">
          <div className="px-4 py-3 rounded-xl bg-ed-forest dark:bg-ed-dark-forest text-ed-on-forest text-[13px] flex flex-wrap items-center justify-between gap-3">
            <span className="font-medium">{toastBanner.text}</span>
            <div className="flex items-center gap-3">
              {toastBanner.actionLabel && toastBanner.onAction && (
                <button
                  type="button"
                  onClick={toastBanner.onAction}
                  className="px-3 py-1 rounded-full bg-white text-ed-forest text-[12px] font-semibold hover:bg-ed-linen cursor-pointer"
                >
                  {toastBanner.actionLabel}
                </button>
              )}
              <button
                type="button"
                onClick={() => setToastBanner(null)}
                className="opacity-80 hover:opacity-100 cursor-pointer"
                aria-label="Dismiss notification"
              >
                <span className="material-symbols-outlined text-[16px]">close</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Shell */}
      <main className="flex-1 max-w-[1360px] w-full mx-auto px-5 lg:px-8 py-8">
        {dossierApp ? (
          <ApplicationDossierView
            application={dossierApp}
            contacts={contacts}
            resumes={resumes}
            activityLogs={activityLogs}
            onBack={() => setDossierAppId(null)}
            onUpdateApplication={handleUpdateApplication}
            onStageChange={handleStageChange}
            onDeleteApplication={handleDeleteApplication}
            onLogFollowUp={handleLogFollowUp}
            onArchiveSnapshotLogged={handleArchiveSnapshotLogged}
            onOpenAIPrep={openAIPrepFor}
          />
        ) : (
          <>
            {activeTab === 'dashboard' && (
              <DashboardView
                analytics={analytics}
                resumes={resumes}
                candidateName={settings.candidateName}
                cohort={cohort}
                onChangeCohort={setCohort}
                onOpenDossier={(id) => setDossierAppId(id)}
                onInspectQuickDrawer={(id) => {
                  setInspectedAppId(id);
                  setDrawerMode('inspect');
                }}
                onOpenAIPrepForApp={openAIPrepFor}
                onOpenWeeklyAudit={() => setDrawerMode('audit')}
                onFilterByStages={(stages) => {
                  setFunnelStageFilter(stages);
                  setActiveTab('applications');
                }}
                onLogFollowUp={(id) => void handleLogFollowUp(id)}
              />
            )}

            {activeTab === 'applications' && (
              <ApplicationsView
                applications={analytics.evaluatedApplications}
                stageFilter={funnelStageFilter}
                onClearStageFilter={() => setFunnelStageFilter(null)}
                onInspectApp={(id) => setDossierAppId(id)}
                onStageChange={(id, next) => void handleStageChange(id, next)}
                onOpenNewModal={() => {
                  setPrefillEmployer(null);
                  setDrawerMode('create');
                }}
              />
            )}

            {activeTab === 'kanban' && (
              <KanbanView
                applications={analytics.evaluatedApplications}
                onMoveStage={(id, next) => void handleStageChange(id, next)}
                onInspectApp={(id) => setDossierAppId(id)}
              />
            )}

            {activeTab === 'analytics' && (
              <AnalyticsView
                analytics={analytics}
                isDark={settings.theme === 'dark'}
              />
            )}

            {activeTab === 'employers' && (
              <EmployersView
                employers={employers}
                contacts={contacts}
                applications={applications}
                onAddEmployer={handleAddEmployer}
                onAddContact={handleAddContact}
                onDeleteContact={handleDeleteContact}
                onQuickAddForCompany={(emp) => {
                  setPrefillEmployer(emp);
                  setDrawerMode('create');
                }}
              />
            )}

            {activeTab === 'resumes' && (
              <ResumesView
                resumes={resumes}
                applications={applications}
                onAddResume={handleAddResume}
                onDeleteResume={handleDeleteResume}
              />
            )}

            {activeTab === 'ai-prep' && (
              <AIPrepHubView
                applications={applications}
                employers={employers}
                resumes={resumes}
                settings={settings}
                initialAppId={aiTargetAppId}
                initialTab={aiInitialTab}
                onLogAIBrief={(appId, details) =>
                  void appendLog(appId, 'AI_PREP_BRIEF_GENERATED', details)
                }
              />
            )}

            {activeTab === 'settings' && (
              <SettingsView
                settings={settings}
                resumes={resumes}
                user={user}
                authBusy={authBusy}
                onUpdateSettings={handleUpdateSettings}
                onSignIn={() => void handleSignIn()}
                onSignOut={() => void handleSignOut()}
                onResetWorkspace={handleResetWorkspace}
                onSimulateClipperCapture={handleCreateApplication}
                onOpenResumesVault={() => setActiveTab('resumes')}
              />
            )}
          </>
        )}
      </main>

      {/* Editorial Slide-Over Drawer (Quick Inspect / Add Opportunity / Weekly Audit) */}
      <RecordInspectorDrawer
        mode={drawerMode}
        application={inspectedApp}
        allApplications={applications}
        employers={employers}
        contacts={contacts}
        resumes={resumes}
        activityLogs={activityLogs}
        analytics={analytics}
        prefillEmployer={prefillEmployer}
        onClose={() => setDrawerMode(null)}
        onOpenFullDossier={(id) => setDossierAppId(id)}
        onCreateApplication={handleCreateApplication}
        onUpdateApplication={handleUpdateApplication}
        onStageChange={handleStageChange}
        onDeleteApplication={handleDeleteApplication}
        onLogFollowUp={handleLogFollowUp}
        onArchiveSnapshotLogged={handleArchiveSnapshotLogged}
        onRunAutoGhostBatch={handleRunAutoGhostBatch}
        onMarkWeeklyAuditDone={() =>
          void handleUpdateSettings({ ...settings, weeklyAuditDone: true })
        }
        onOpenAIPrep={openAIPrepFor}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <CadenceWorkspace />
    </ErrorBoundary>
  );
}
