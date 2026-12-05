import { useState } from 'react';
import type { User } from 'firebase/auth';
import type { CadenceSettings, ResumeVersionRecord } from '../types/cadence';
import type { CreateApplicationInput } from '../lib/validators/application';
import { REFERENCE_TODAY } from '../data/seedData';
import { EDITORIAL_AVATAR_URL } from '../lib/ui-helpers';
import { EditorialImage } from './EditorialImage';

interface SettingsViewProps {
  settings: CadenceSettings;
  resumes: ResumeVersionRecord[];
  user: User | null;
  authBusy: boolean;
  onUpdateSettings: (next: CadenceSettings) => Promise<void> | void;
  onSignIn: () => void;
  onSignOut: () => void;
  onResetWorkspace: () => Promise<void> | void;
  onSimulateClipperCapture: (
    input: CreateApplicationInput
  ) => Promise<{ ok: boolean; error?: string }>;
  onOpenResumesVault: () => void;
}

type SettingsTab = 'identity' | 'clocks' | 'resumes' | 'sync';

export function SettingsView({
  settings,
  resumes,
  user,
  authBusy,
  onUpdateSettings,
  onSignIn,
  onSignOut,
  onResetWorkspace,
  onSimulateClipperCapture,
  onOpenResumesVault,
}: SettingsViewProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>('identity');
  const [draft, setDraft] = useState<CadenceSettings>(settings);
  const [savedToast, setSavedToast] = useState(false);

  // Browser Clipper Simulator
  const [clipCompany, setClipCompany] = useState('Surge Global');
  const [clipTitle, setClipTitle] = useState('Backend Software Engineering Intern');
  const [clipUrl, setClipUrl] = useState('https://surge.global/careers/backend-intern-2027');
  const [clipFeedback, setClipFeedback] = useState<string | null>(null);

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    await onUpdateSettings(draft);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2600);
  };

  const handleSimulateClip = async (e: React.FormEvent) => {
    e.preventDefault();
    setClipFeedback(null);
    const res = await onSimulateClipperCapture({
      companyName: clipCompany.trim(),
      positionTitle: clipTitle.trim(),
      divisionUnit: 'Clipped via Extension',
      termPeriod: 'Summer 2027',
      primarySkillCluster: 'Software Engineering',
      acquisitionChannel: 'Employer Website',
      directApplicationUrl: clipUrl.trim(),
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
      nextActionRequired: 'Review clipped posting & run ATS Resume Match.',
      notes: 'Captured in one click via Cadence Browser Clipper (MV3).',
    });
    if (res.ok) {
      setClipFeedback('Captured directly into Wishlist! Check Applications or Kanban Board.');
    } else {
      setClipFeedback(res.error || 'Clipper rejected duplicate or invalid URL.');
    }
  };

  const tabItems: Array<{ id: SettingsTab; label: string; icon: string }> = [
    { id: 'identity', label: 'Candidate Identity', icon: 'badge' },
    { id: 'clocks', label: 'Clock Thresholds', icon: 'schedule' },
    { id: 'resumes', label: 'Resume Revisions & Theme', icon: 'description' },
    { id: 'sync', label: 'Cloud Sync & Browser Clipper', icon: 'cloud_sync' },
  ];

  const avatarSrc = user?.photoURL || EDITORIAL_AVATAR_URL;

  return (
    <div className="max-w-[1120px] mx-auto space-y-8 animate-ed-enter">
      {/* Saved confirmation banner */}
      {savedToast && (
        <div className="px-4 py-3 rounded-xl bg-ed-mint-soft dark:bg-ed-dark-mint-soft text-ed-on-mint dark:text-ed-dark-on-mint text-[13px] font-semibold flex items-center gap-2">
          <span className="material-symbols-outlined text-[18px]">check_circle</span>
          <span>Preferences saved to your campaign profile.</span>
        </div>
      )}

      {/* Candidate Hero Banner Card (matches Editorial Tabs spec) */}
      <section className="bg-ed-surface dark:bg-ed-dark-surface border border-ed-border dark:border-ed-dark-border rounded-xl p-6 flex flex-wrap items-center justify-between gap-6">
        <div className="flex items-center gap-4 min-w-0">
          <EditorialImage
            src={avatarSrc}
            alt={draft.candidateName}
            fallbackLabel={draft.candidateName.slice(0, 2).toUpperCase()}
            className="w-16 h-16 rounded-full object-cover border border-ed-border dark:border-ed-dark-border shrink-0"
          />
          <div className="flex flex-col gap-1 min-w-0">
            <h1 className="font-serif text-[26px] font-bold text-ed-ink dark:text-ed-dark-ink truncate">
              {draft.candidateName}
            </h1>
            <p className="text-[14px] text-ed-ink-muted dark:text-ed-dark-ink-muted truncate">
              {draft.candidateDegree} · {draft.university}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="px-3.5 py-1.5 rounded-full bg-ed-linen dark:bg-ed-dark-linen border border-ed-border dark:border-ed-dark-border font-mono text-[12px] text-ed-forest dark:text-ed-dark-on-mint font-semibold">
            Direct Auth Eligible
          </span>
          <button
            type="button"
            onClick={() => void handleSave()}
            className="px-5 py-2 rounded-full bg-ed-terracotta text-ed-on-forest text-[13px] font-semibold hover:opacity-90 transition-opacity cursor-pointer"
          >
            Save Changes
          </button>
        </div>
      </section>

      {/* Editorial 12-Col Vertical Tabs Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <aside className="lg:col-span-4 flex flex-col gap-2">
          {tabItems.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`text-left px-4 py-3 rounded-xl text-[14px] flex items-center gap-2.5 transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-ed-forest dark:bg-ed-dark-forest text-ed-on-forest font-semibold'
                    : 'bg-ed-surface dark:bg-ed-dark-surface border border-ed-border dark:border-ed-dark-border text-ed-ink dark:text-ed-dark-ink hover:bg-ed-linen dark:hover:bg-ed-dark-linen'
                }`}
              >
                <span className="material-symbols-outlined text-[18px]">{tab.icon}</span>
                <span>{tab.label}</span>
              </button>
            );
          })}
        </aside>

        <section className="lg:col-span-8 bg-ed-surface dark:bg-ed-dark-surface border border-ed-border dark:border-ed-dark-border rounded-xl p-6 lg:p-7 flex flex-col gap-6">
          {/* TAB 1: CANDIDATE IDENTITY */}
          {activeTab === 'identity' && (
            <form onSubmit={handleSave} className="flex flex-col gap-5">
              <div>
                <h2 className="font-serif text-[22px] font-bold text-ed-ink dark:text-ed-dark-ink">
                  Candidate Identity
                </h2>
                <p className="text-[13px] text-ed-ink-muted dark:text-ed-dark-ink-muted mt-0.5">
                  Personalizes your Editorial dashboard greeting, AI outreach email signatures, and dossier metadata.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-ed-ink-muted dark:text-ed-dark-ink-muted">
                    Candidate Full Name
                  </span>
                  <input
                    required
                    type="text"
                    value={draft.candidateName}
                    onChange={(e) => setDraft({ ...draft, candidateName: e.target.value })}
                    className="rounded-lg border border-ed-border dark:border-ed-dark-border bg-ed-ground dark:bg-ed-dark-ground px-3.5 py-2 text-[14px] text-ed-ink dark:text-ed-dark-ink focus:outline-none focus:border-ed-forest"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-ed-ink-muted dark:text-ed-dark-ink-muted">
                    Degree / Specialization
                  </span>
                  <input
                    type="text"
                    value={draft.candidateDegree}
                    onChange={(e) => setDraft({ ...draft, candidateDegree: e.target.value })}
                    className="rounded-lg border border-ed-border dark:border-ed-dark-border bg-ed-ground dark:bg-ed-dark-ground px-3.5 py-2 text-[14px] text-ed-ink dark:text-ed-dark-ink focus:outline-none focus:border-ed-forest"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-ed-ink-muted dark:text-ed-dark-ink-muted">
                    University
                  </span>
                  <input
                    type="text"
                    value={draft.university}
                    onChange={(e) => setDraft({ ...draft, university: e.target.value })}
                    className="rounded-lg border border-ed-border dark:border-ed-dark-border bg-ed-ground dark:bg-ed-dark-ground px-3.5 py-2 text-[14px] text-ed-ink dark:text-ed-dark-ink focus:outline-none focus:border-ed-forest"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-ed-ink-muted dark:text-ed-dark-ink-muted">
                    Default Resume Revision
                  </span>
                  <select
                    value={draft.defaultResume}
                    onChange={(e) => setDraft({ ...draft, defaultResume: e.target.value })}
                    className="rounded-lg border border-ed-border dark:border-ed-dark-border bg-ed-ground dark:bg-ed-dark-ground px-3.5 py-2 text-[14px] font-mono text-ed-ink dark:text-ed-dark-ink focus:outline-none focus:border-ed-forest"
                  >
                    {resumes.map((r) => (
                      <option key={r.id} value={r.versionCode}>
                        {r.versionCode}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  className="px-5 py-2 rounded-full bg-ed-forest dark:bg-ed-dark-forest text-ed-on-forest text-[13px] font-semibold hover:bg-ed-forest-hover transition-colors cursor-pointer"
                >
                  Save Identity
                </button>
              </div>
            </form>
          )}

          {/* TAB 2: CLOCK THRESHOLDS */}
          {activeTab === 'clocks' && (
            <form onSubmit={handleSave} className="flex flex-col gap-5">
              <div>
                <h2 className="font-serif text-[22px] font-bold text-ed-ink dark:text-ed-dark-ink">
                  Clock Thresholds
                </h2>
                <p className="text-[14px] text-ed-ink-muted dark:text-ed-dark-ink-muted mt-1">
                  Follow-up overdue after {draft.followUpThresholdDays} days · Stale wishlist after{' '}
                  {draft.staleWishlistDays} days · Auto-ghost at {draft.archiveThresholdDays} days.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-ed-ink-muted dark:text-ed-dark-ink-muted">
                    Follow-Up SLA (Days)
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={draft.followUpThresholdDays}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        followUpThresholdDays: Number(e.target.value) || 7,
                      })
                    }
                    className="rounded-lg border border-ed-border dark:border-ed-dark-border bg-ed-ground dark:bg-ed-dark-ground px-3.5 py-2 font-mono text-[14px] text-ed-ink dark:text-ed-dark-ink"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-ed-ink-muted dark:text-ed-dark-ink-muted">
                    Stale Wishlist (Days)
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={draft.staleWishlistDays}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        staleWishlistDays: Number(e.target.value) || 5,
                      })
                    }
                    className="rounded-lg border border-ed-border dark:border-ed-dark-border bg-ed-ground dark:bg-ed-dark-ground px-3.5 py-2 font-mono text-[14px] text-ed-ink dark:text-ed-dark-ink"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-ed-ink-muted dark:text-ed-dark-ink-muted">
                    Auto-Ghost Cutoff (Days)
                  </span>
                  <input
                    type="number"
                    min={7}
                    max={180}
                    value={draft.archiveThresholdDays}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        archiveThresholdDays: Number(e.target.value) || 30,
                      })
                    }
                    className="rounded-lg border border-ed-border dark:border-ed-dark-border bg-ed-ground dark:bg-ed-dark-ground px-3.5 py-2 font-mono text-[14px] text-ed-ink dark:text-ed-dark-ink"
                  />
                </label>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  className="px-5 py-2 rounded-full bg-ed-forest dark:bg-ed-dark-forest text-ed-on-forest text-[13px] font-semibold hover:bg-ed-forest-hover transition-colors cursor-pointer"
                >
                  Apply Thresholds
                </button>
              </div>
            </form>
          )}

          {/* TAB 3: RESUME REVISIONS & APPEARANCE */}
          {activeTab === 'resumes' && (
            <div className="flex flex-col gap-6">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-serif text-[22px] font-bold text-ed-ink dark:text-ed-dark-ink">
                    Resume Revisions
                  </h2>
                  <button
                    type="button"
                    onClick={onOpenResumesVault}
                    className="px-4 py-1.5 rounded-full bg-ed-linen dark:bg-ed-dark-linen border border-ed-border dark:border-ed-dark-border text-[12px] font-semibold text-ed-forest dark:text-ed-dark-on-mint hover:bg-ed-linen-deep cursor-pointer"
                  >
                    Open Full Resumes Vault &rarr;
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {resumes.map((r) => (
                    <span
                      key={r.id}
                      className="px-3 py-1.5 rounded-full bg-ed-linen dark:bg-ed-dark-linen border border-ed-border dark:border-ed-dark-border font-mono text-[12px] text-ed-forest dark:text-ed-dark-on-mint font-medium"
                    >
                      {r.versionCode} ({r.fileName})
                    </span>
                  ))}
                </div>
              </div>

              <div className="pt-5 border-t border-ed-border dark:border-ed-dark-border flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="font-serif text-[18px] font-bold text-ed-ink dark:text-ed-dark-ink">
                    Editorial Appearance
                  </h3>
                  <p className="text-[13px] text-ed-ink-muted dark:text-ed-dark-ink-muted mt-0.5">
                    Toggle between Warm Parchment Light Mode and Espresso Dark Mode.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const nextTheme: 'light' | 'dark' =
                      draft.theme === 'light' ? 'dark' : 'light';
                    const updated: CadenceSettings = { ...draft, theme: nextTheme };
                    setDraft(updated);
                    void onUpdateSettings(updated);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-ed-linen dark:bg-ed-dark-linen border border-ed-border dark:border-ed-dark-border text-[13px] font-semibold text-ed-ink dark:text-ed-dark-ink hover:bg-ed-linen-deep transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[17px]">
                    {draft.theme === 'light' ? 'dark_mode' : 'light_mode'}
                  </span>
                  <span>{draft.theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}</span>
                </button>
              </div>
            </div>
          )}

          {/* TAB 4: CLOUD SYNC & BROWSER CLIPPER */}
          {activeTab === 'sync' && (
            <div className="flex flex-col gap-6">
              {/* Firebase Cloud Sync */}
              <div className="rounded-xl bg-ed-linen/60 dark:bg-ed-dark-linen/60 border border-ed-border dark:border-ed-dark-border p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1 max-w-md">
                  <div className="font-mono text-[11px] uppercase tracking-[0.1em] text-ed-forest dark:text-ed-dark-on-mint font-semibold">
                    Firebase Cloud Persistence
                  </div>
                  <h3 className="font-serif text-[20px] font-bold text-ed-ink dark:text-ed-dark-ink">
                    {user ? `Synced as ${user.email}` : 'Local Demo Workspace'}
                  </h3>
                  <p className="text-[13px] text-ed-ink-muted dark:text-ed-dark-ink-muted">
                    {user
                      ? 'All 5 normalized collections sync live to your isolated Firestore workspace.'
                      : 'Sign in with Google to persist your pipeline, resumes, and audit logs across devices.'}
                  </p>
                </div>
                <div className="flex items-center gap-2.5">
                  {user ? (
                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={onSignOut}
                      className="px-4 py-2 rounded-full border border-ed-border dark:border-ed-dark-border bg-ed-surface dark:bg-ed-dark-surface text-[13px] font-semibold hover:bg-ed-linen cursor-pointer"
                    >
                      Sign Out
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={onSignIn}
                      className="px-5 py-2 rounded-full bg-ed-forest dark:bg-ed-dark-forest text-ed-on-forest text-[13px] font-semibold hover:bg-ed-forest-hover cursor-pointer"
                    >
                      Sign in with Google
                    </button>
                  )}
                </div>
              </div>

              {/* MV3 Browser Clipper Simulator */}
              <div className="space-y-4 pt-2 border-t border-ed-border dark:border-ed-dark-border">
                <div>
                  <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-ed-terracotta dark:text-ed-dark-on-terracotta font-semibold">
                    Manifest V3 Companion Extension (/extension)
                  </span>
                  <h3 className="font-serif text-[20px] font-bold text-ed-ink dark:text-ed-dark-ink mt-0.5">
                    One-Click Job Posting Clipper Simulator
                  </h3>
                  <p className="text-[13px] text-ed-ink-muted dark:text-ed-dark-ink-muted mt-0.5">
                    Load <code className="font-mono">/extension</code> unpacked in Chrome to clip job postings in one click, or test instant Wishlist capture below.
                  </p>
                </div>

                {clipFeedback && (
                  <div className="px-4 py-2.5 rounded-xl bg-ed-mint-soft dark:bg-ed-dark-mint-soft text-ed-on-mint dark:text-ed-dark-on-mint text-[12px] font-semibold">
                    {clipFeedback}
                  </div>
                )}

                <form onSubmit={handleSimulateClip} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    required
                    value={clipCompany}
                    onChange={(e) => setClipCompany(e.target.value)}
                    placeholder="Company Name"
                    className="px-3.5 py-2 rounded-lg border border-ed-border dark:border-ed-dark-border bg-ed-ground dark:bg-ed-dark-ground text-[13px] text-ed-ink dark:text-ed-dark-ink"
                  />
                  <input
                    required
                    value={clipTitle}
                    onChange={(e) => setClipTitle(e.target.value)}
                    placeholder="Position Title"
                    className="px-3.5 py-2 rounded-lg border border-ed-border dark:border-ed-dark-border bg-ed-ground dark:bg-ed-dark-ground text-[13px] text-ed-ink dark:text-ed-dark-ink"
                  />
                  <input
                    required
                    type="url"
                    value={clipUrl}
                    onChange={(e) => setClipUrl(e.target.value)}
                    placeholder="https://..."
                    className="px-3.5 py-2 rounded-lg border border-ed-border dark:border-ed-dark-border bg-ed-ground dark:bg-ed-dark-ground text-[13px] font-mono text-ed-ink dark:text-ed-dark-ink"
                  />
                  <div className="sm:col-span-3 flex flex-wrap items-center justify-between gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => void onResetWorkspace()}
                      className="text-[12px] font-semibold text-ed-ink-muted dark:text-ed-dark-ink-muted hover:text-ed-crimson cursor-pointer"
                    >
                      Reset / Re-seed Sample Dataset
                    </button>
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-ed-forest dark:bg-ed-dark-forest text-ed-on-forest text-[12px] font-semibold hover:bg-ed-forest-hover cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[15px]">content_cut</span>
                      <span>Clip Posting to Wishlist</span>
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
