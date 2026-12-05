import { useEffect, useState } from 'react';
import type {
  AIPrepBriefResult,
  ApplicationRecord,
  ATSMatchResult,
  CadenceSettings,
  EmployerRecord,
  MockInterviewMessage,
  ResumeVersionRecord,
} from '../types/cadence';

interface AIPrepHubViewProps {
  applications: ApplicationRecord[];
  employers: EmployerRecord[];
  resumes: ResumeVersionRecord[];
  settings: CadenceSettings;
  initialAppId: string | null;
  initialTab: 'ats' | 'mock' | 'brief';
  onLogAIBrief: (appId: string, details: string) => void;
}

export function AIPrepHubView({
  applications,
  employers,
  resumes,
  settings,
  initialAppId,
  initialTab,
  onLogAIBrief,
}: AIPrepHubViewProps) {
  const [activeTab, setActiveTab] = useState<'ats' | 'mock' | 'brief'>(initialTab);
  const [selectedAppId, setSelectedAppId] = useState<string>(
    initialAppId || applications[0]?.id || ''
  );
  const [selectedResumeId, setSelectedResumeId] = useState<string>(
    resumes[0]?.id || ''
  );

  // Sync incoming deep-link props
  useEffect(() => {
    if (initialAppId) setSelectedAppId(initialAppId);
  }, [initialAppId]);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const selectedApp =
    applications.find((a) => a.id === selectedAppId) ?? applications[0] ?? null;

  useEffect(() => {
    if (selectedApp?.resumeVersionId) {
      setSelectedResumeId(selectedApp.resumeVersionId);
    }
  }, [selectedApp?.id, selectedApp?.resumeVersionId]);

  const selectedResume =
    resumes.find((r) => r.id === selectedResumeId) ?? resumes[0] ?? null;
  const matchedEmployer = employers.find(
    (e) =>
      e.id === selectedApp?.employerId ||
      e.name.toLowerCase() === selectedApp?.companyName.toLowerCase()
  );

  // ATS State
  const [atsLoading, setAtsLoading] = useState(false);
  const [atsError, setAtsError] = useState<string | null>(null);
  const [atsResult, setAtsResult] = useState<ATSMatchResult | null>(null);

  // Mock Interview State
  const [mockMessages, setMockMessages] = useState<MockInterviewMessage[]>([]);
  const [mockInput, setMockInput] = useState('');
  const [mockLoading, setMockLoading] = useState(false);
  const [mockError, setMockError] = useState<string | null>(null);

  // Brief / Follow-up State
  const [briefMode, setBriefMode] = useState<'follow-up' | 'stage-prep'>('follow-up');
  const [briefLoading, setBriefLoading] = useState(false);
  const [briefError, setBriefError] = useState<string | null>(null);
  const [briefResult, setBriefResult] = useState<AIPrepBriefResult | null>(null);
  const [copiedDraft, setCopiedDraft] = useState(false);

  const handleRunAtsMatch = async () => {
    if (!selectedApp) return;
    setAtsLoading(true);
    setAtsError(null);
    try {
      const res = await fetch('/api/ai/resume-match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyName: selectedApp.companyName,
          positionTitle: selectedApp.positionTitle,
          skillCluster: selectedApp.primarySkillCluster,
          jobDescription: selectedApp.jobDescriptionSnapshot,
          resumeText: selectedResume?.extractedText || '',
          resumeVersionCode: selectedResume?.versionCode || settings.defaultResume,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to run ATS audit.');
      setAtsResult(data.result as ATSMatchResult);
    } catch (err) {
      setAtsError(err instanceof Error ? err.message : 'ATS alignment failed.');
    } finally {
      setAtsLoading(false);
    }
  };

  const handleMockTurn = async (userAnswer?: string) => {
    if (!selectedApp) return;
    setMockLoading(true);
    setMockError(null);
    let nextMessages = [...mockMessages];
    if (userAnswer && userAnswer.trim()) {
      nextMessages.push({
        id: `u_${Date.now()}`,
        role: 'user',
        content: userAnswer.trim(),
        timestamp: new Date().toISOString(),
      });
      setMockMessages(nextMessages);
      setMockInput('');
    } else {
      nextMessages = [];
      setMockMessages([]);
    }

    try {
      const res = await fetch('/api/ai/mock-interview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyName: selectedApp.companyName,
          positionTitle: selectedApp.positionTitle,
          employerTechFocus: matchedEmployer?.techFocus || selectedApp.primarySkillCluster,
          jobDescription: selectedApp.jobDescriptionSnapshot,
          resumeText: selectedResume?.extractedText || '',
          messages: nextMessages.map((m) => ({ role: m.role, content: m.content })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Mock interview request failed.');
      setMockMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          content: data.reply,
          timestamp: new Date().toISOString(),
        },
      ]);
    } catch (err) {
      setMockError(err instanceof Error ? err.message : 'Mock interview failed.');
    } finally {
      setMockLoading(false);
    }
  };

  const handleGenerateBrief = async () => {
    if (!selectedApp) return;
    setBriefLoading(true);
    setBriefError(null);
    try {
      const res = await fetch('/api/ai/prep-brief', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: briefMode,
          application: {
            companyName: selectedApp.companyName,
            positionTitle: selectedApp.positionTitle,
            lifecycleStatus: selectedApp.lifecycleStatus,
            acquisitionChannel: selectedApp.acquisitionChannel,
            primaryContactEmail: selectedApp.primaryContactEmail,
            notes: selectedApp.notes,
            jobDescriptionSnapshot: selectedApp.jobDescriptionSnapshot,
          },
          employerTechFocus: matchedEmployer?.techFocus || selectedApp.primarySkillCluster,
          candidateName: settings.candidateName,
          candidateDegree: settings.candidateDegree,
          resumeText: selectedResume?.extractedText || '',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate AI brief.');
      const parsed = data.result as AIPrepBriefResult;
      setBriefResult(parsed);
      onLogAIBrief(
        selectedApp.id,
        `${briefMode === 'follow-up' ? 'Follow-Up Email Draft' : 'Stage Interview Prep Brief'}: ${parsed.headline}`
      );
    } catch (err) {
      setBriefError(err instanceof Error ? err.message : 'AI brief generation failed.');
    } finally {
      setBriefLoading(false);
    }
  };

  return (
    <div className="space-y-8 animate-ed-enter">
      {/* Context Selector Bar */}
      <section className="rounded-xl bg-ed-surface dark:bg-ed-dark-surface border border-ed-border dark:border-ed-dark-border p-6 lg:p-7 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-ed-terracotta dark:text-ed-dark-on-terracotta font-semibold">
              AI Career Acceleration Studio
            </span>
            <h1 className="font-serif text-[28px] lg:text-[32px] font-bold tracking-tight text-ed-ink dark:text-ed-dark-ink leading-tight">
              ATS Alignment, Mock Panels &amp; Outreach Briefs
            </h1>
            <p className="text-[14px] text-ed-ink-muted dark:text-ed-dark-ink-muted">
              Grounded in your archived job description, employer tech stack, and extracted resume text layer.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 bg-ed-linen dark:bg-ed-dark-linen p-1.5 rounded-full border border-ed-border dark:border-ed-dark-border">
            {(
              [
                { id: 'ats', label: 'ATS Resume Match', icon: 'fact_check' },
                { id: 'mock', label: 'Mock Interview', icon: 'forum' },
                { id: 'brief', label: 'Follow-Up & Prep', icon: 'mail' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[12px] font-semibold transition-colors cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-ed-forest dark:bg-ed-dark-forest text-ed-on-forest'
                    : 'text-ed-ink-muted dark:text-ed-dark-ink-muted hover:text-ed-ink dark:hover:text-ed-dark-ink'
                }`}
              >
                <span className="material-symbols-outlined text-[15px]">{tab.icon}</span>
                <span>{tab.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="space-y-1.5 text-[12px]">
            <span className="font-mono uppercase tracking-wider text-[11px] text-ed-ink-muted dark:text-ed-dark-ink-muted">
              Target Application Context
            </span>
            <select
              value={selectedApp?.id || ''}
              onChange={(e) => {
                setSelectedAppId(e.target.value);
                setMockMessages([]);
                setAtsResult(null);
                setBriefResult(null);
              }}
              className="ed-select w-full pl-3.5 py-2.5 rounded-xl border border-ed-border dark:border-ed-dark-border bg-ed-ground dark:bg-ed-dark-ground text-[14px] text-ed-ink dark:text-ed-dark-ink focus:outline-none focus:border-ed-forest cursor-pointer"
            >
              {applications.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.companyName} — {a.positionTitle} ({a.lifecycleStatus})
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1.5 text-[12px]">
            <span className="font-mono uppercase tracking-wider text-[11px] text-ed-ink-muted dark:text-ed-dark-ink-muted">
              Resume Version for Comparison
            </span>
            <select
              value={selectedResume?.id || ''}
              onChange={(e) => setSelectedResumeId(e.target.value)}
              className="ed-select w-full pl-3.5 py-2.5 rounded-xl border border-ed-border dark:border-ed-dark-border bg-ed-ground dark:bg-ed-dark-ground text-[14px] text-ed-ink dark:text-ed-dark-ink font-mono focus:outline-none focus:border-ed-forest cursor-pointer"
            >
              {resumes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.versionCode} ({r.fileName})
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>

      {/* TAB 1: ATS RESUME MATCH */}
      {activeTab === 'ats' && (
        <section className="rounded-xl bg-ed-surface dark:bg-ed-dark-surface border border-ed-border dark:border-ed-dark-border p-6 lg:p-7 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-serif text-[22px] font-bold text-ed-ink dark:text-ed-dark-ink">
                Structured ATS Alignment Audit
              </h2>
              <p className="text-[13px] text-ed-ink-muted dark:text-ed-dark-ink-muted mt-0.5">
                Compares <strong>{selectedResume?.versionCode || 'selected CV'}</strong> against{' '}
                <strong>{selectedApp?.companyName}</strong>&apos;s archived job snapshot.
              </p>
            </div>
            <button
              type="button"
              disabled={atsLoading || !selectedApp}
              onClick={handleRunAtsMatch}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-ed-terracotta text-ed-on-forest text-[13px] font-semibold hover:opacity-90 disabled:opacity-60 transition-opacity cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">auto_awesome</span>
              <span>{atsLoading ? 'Auditing Alignment...' : 'Run ATS Match Audit'}</span>
            </button>
          </div>

          {atsError && (
            <div className="px-4 py-3 rounded-xl bg-ed-crimson-soft text-ed-on-crimson dark:bg-ed-dark-crimson-soft dark:text-ed-dark-on-crimson text-[13px] font-medium">
              {atsError}
            </div>
          )}

          {atsResult ? (
            <div className="space-y-6 pt-2">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div className="rounded-xl bg-ed-forest dark:bg-ed-dark-forest text-ed-on-forest p-5 flex flex-col justify-center">
                  <div className="font-mono text-[11px] uppercase tracking-[0.1em] text-white/70">
                    ATS Match Score
                  </div>
                  <div className="font-serif text-[44px] font-bold leading-none mt-2 tabular-nums">
                    {atsResult.atsMatchScore}
                    <span className="text-[18px] font-mono text-white/65 ml-1">/100</span>
                  </div>
                </div>

                <div className="rounded-xl bg-ed-linen/60 dark:bg-ed-dark-linen/60 border border-ed-border dark:border-ed-dark-border p-5 space-y-3">
                  <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-ed-forest dark:text-ed-dark-on-mint font-semibold">
                    Matched Keywords
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {atsResult.matchedKeywords.map((kw, i) => (
                      <span
                        key={i}
                        className="px-2.5 py-0.5 rounded-full bg-ed-mint-soft text-ed-on-mint dark:bg-ed-dark-mint-soft dark:text-ed-dark-on-mint text-[11px] font-mono font-medium"
                      >
                        {kw}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl bg-ed-linen/60 dark:bg-ed-dark-linen/60 border border-ed-border dark:border-ed-dark-border p-5 space-y-3">
                  <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-ed-terracotta dark:text-ed-dark-on-terracotta font-semibold">
                    Missing / Gap Keywords
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {atsResult.missingKeywords.map((kw, i) => (
                      <span
                        key={i}
                        className="px-2.5 py-0.5 rounded-full bg-ed-terracotta-soft text-ed-on-terracotta dark:bg-ed-dark-terracotta-soft dark:text-ed-dark-on-terracotta text-[11px] font-mono font-medium"
                      >
                        {kw}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <div className="font-serif text-[18px] font-bold text-ed-ink dark:text-ed-dark-ink">
                  Quantified Resume Bullet Improvements
                </div>
                <ul className="space-y-2.5">
                  {atsResult.bulletSuggestions.map((b, idx) => (
                    <li
                      key={idx}
                      className="text-[13px] leading-relaxed p-4 rounded-xl bg-ed-ground dark:bg-ed-dark-ground border border-ed-border dark:border-ed-dark-border text-ed-ink dark:text-ed-dark-ink"
                    >
                      {b}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2">
                <div className="font-serif text-[18px] font-bold text-ed-ink dark:text-ed-dark-ink">
                  Tailored Technical Pitch Paragraph
                </div>
                <p className="text-[13px] leading-relaxed p-4 rounded-xl bg-ed-linen/60 dark:bg-ed-dark-linen/60 border border-ed-border dark:border-ed-dark-border text-ed-ink dark:text-ed-dark-ink">
                  {atsResult.tailoredCoverLetterParagraph}
                </p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="rounded-xl bg-ed-linen/60 dark:bg-ed-dark-linen/60 border border-ed-border dark:border-ed-dark-border p-5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-ed-forest dark:text-ed-dark-on-mint font-semibold">
                    Archived Role Snapshot
                  </span>
                  <span className="font-mono text-[11px] text-ed-ink-muted dark:text-ed-dark-ink-muted">
                    {selectedApp?.primarySkillCluster}
                  </span>
                </div>
                <p className="text-[13px] leading-relaxed text-ed-ink-muted dark:text-ed-dark-ink-muted line-clamp-4">
                  {selectedApp?.jobDescriptionSnapshot ||
                    'No job description archived yet. Open the Application Dossier to snapshot the posting URL before running an ATS audit.'}
                </p>
              </div>
              <div className="rounded-xl bg-ed-linen/60 dark:bg-ed-dark-linen/60 border border-ed-border dark:border-ed-dark-border p-5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-ed-terracotta dark:text-ed-dark-on-terracotta font-semibold">
                    Selected Resume Layer
                  </span>
                  <span className="font-mono text-[11px] text-ed-ink-muted dark:text-ed-dark-ink-muted">
                    {selectedResume?.extractedText.length ?? 0} chars
                  </span>
                </div>
                <p className="font-mono text-[11px] leading-relaxed text-ed-ink-muted dark:text-ed-dark-ink-muted line-clamp-4">
                  {selectedResume?.extractedText ||
                    'Upload a PDF resume in the Resumes Vault to unlock tailored keyword comparison.'}
                </p>
              </div>
            </div>
          )}
        </section>
      )}

      {/* TAB 2: MULTI-TURN MOCK INTERVIEW SIMULATOR */}
      {activeTab === 'mock' && (
        <section className="rounded-xl bg-ed-surface dark:bg-ed-dark-surface border border-ed-border dark:border-ed-dark-border p-6 lg:p-7 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-serif text-[22px] font-bold text-ed-ink dark:text-ed-dark-ink">
                Principal Engineer Technical Mock Interviewer
              </h2>
              <p className="text-[13px] text-ed-ink-muted dark:text-ed-dark-ink-muted mt-0.5">
                Role-specific technical probing grounded in {selectedApp?.companyName}&apos;s stack ({matchedEmployer?.techFocus.slice(0, 75) || selectedApp?.primarySkillCluster}).
              </p>
            </div>
            <button
              type="button"
              disabled={mockLoading || !selectedApp}
              onClick={() => void handleMockTurn()}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-ed-forest dark:bg-ed-dark-forest text-ed-on-forest text-[13px] font-semibold hover:bg-ed-forest-hover disabled:opacity-60 transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">play_arrow</span>
              <span>
                {mockMessages.length > 0 ? 'Restart Interview' : 'Start Mock Interview'}
              </span>
            </button>
          </div>

          {mockError && (
            <div className="px-4 py-3 rounded-xl bg-ed-crimson-soft text-ed-on-crimson dark:bg-ed-dark-crimson-soft dark:text-ed-dark-on-crimson text-[13px] font-medium">
              {mockError}
            </div>
          )}

          <div className="rounded-xl bg-ed-ground dark:bg-ed-dark-ground border border-ed-border dark:border-ed-dark-border p-5 min-h-[300px] max-h-[440px] overflow-y-auto space-y-3.5">
            {mockMessages.length === 0 ? (
              <div className="h-[240px] flex items-center justify-center text-[13px] text-ed-ink-muted dark:text-ed-dark-ink-muted text-center max-w-md mx-auto">
                Click <strong>Start Mock Interview</strong> to launch a realistic multi-turn technical panel for{' '}
                {selectedApp?.companyName} ({selectedApp?.positionTitle}).
              </div>
            ) : (
              mockMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-xl px-4 py-3 text-[13px] leading-relaxed whitespace-pre-wrap ${
                      msg.role === 'user'
                        ? 'bg-ed-forest dark:bg-ed-dark-forest text-ed-on-forest'
                        : 'bg-ed-surface dark:bg-ed-dark-surface border border-ed-border dark:border-ed-dark-border text-ed-ink dark:text-ed-dark-ink'
                    }`}
                  >
                    <div className="font-mono text-[10px] uppercase tracking-wider opacity-75 mb-1">
                      {msg.role === 'user'
                        ? settings.candidateName
                        : `Principal Engineer · ${selectedApp?.companyName}`}
                    </div>
                    {msg.content}
                  </div>
                </div>
              ))
            )}
            {mockLoading && (
              <div className="text-[12px] font-mono text-ed-ink-muted dark:text-ed-dark-ink-muted">
                Interviewer is evaluating your response...
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (mockInput.trim() && !mockLoading) {
                void handleMockTurn(mockInput);
              }
            }}
            className="flex flex-wrap sm:flex-nowrap items-center gap-2.5"
          >
            <input
              type="text"
              value={mockInput}
              onChange={(e) => setMockInput(e.target.value)}
              disabled={mockLoading || mockMessages.length === 0}
              placeholder={
                mockMessages.length === 0
                  ? 'Start the interview above first...'
                  : 'Type your architectural explanation, complexity analysis, or code approach...'
              }
              className="flex-1 px-4 py-2.5 rounded-full border border-ed-border dark:border-ed-dark-border bg-ed-ground dark:bg-ed-dark-ground text-[14px] text-ed-ink dark:text-ed-dark-ink disabled:opacity-50 focus:outline-none focus:border-ed-forest"
            />
            <button
              type="submit"
              disabled={mockLoading || !mockInput.trim() || mockMessages.length === 0}
              className="px-5 py-2.5 rounded-full bg-ed-terracotta text-ed-on-forest text-[13px] font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer shrink-0"
            >
              Send Answer
            </button>
          </form>
        </section>
      )}

      {/* TAB 3: FOLLOW-UP & STAGE PREP BRIEF */}
      {activeTab === 'brief' && (
        <section className="rounded-xl bg-ed-surface dark:bg-ed-dark-surface border border-ed-border dark:border-ed-dark-border p-6 lg:p-7 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 bg-ed-linen dark:bg-ed-dark-linen p-1 rounded-full border border-ed-border dark:border-ed-dark-border">
              <button
                type="button"
                onClick={() => setBriefMode('follow-up')}
                className={`px-3.5 py-1.5 rounded-full text-[12px] font-semibold transition-colors cursor-pointer ${
                  briefMode === 'follow-up'
                    ? 'bg-ed-forest dark:bg-ed-dark-forest text-ed-on-forest'
                    : 'text-ed-ink-muted dark:text-ed-dark-ink-muted hover:text-ed-ink dark:hover:text-ed-dark-ink'
                }`}
              >
                Follow-Up Email Drafter
              </button>
              <button
                type="button"
                onClick={() => setBriefMode('stage-prep')}
                className={`px-3.5 py-1.5 rounded-full text-[12px] font-semibold transition-colors cursor-pointer ${
                  briefMode === 'stage-prep'
                    ? 'bg-ed-forest dark:bg-ed-dark-forest text-ed-on-forest'
                    : 'text-ed-ink-muted dark:text-ed-dark-ink-muted hover:text-ed-ink dark:hover:text-ed-dark-ink'
                }`}
              >
                Stage Interview Prep Brief
              </button>
            </div>
            <button
              type="button"
              disabled={briefLoading || !selectedApp}
              onClick={handleGenerateBrief}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-ed-terracotta text-ed-on-forest text-[13px] font-semibold hover:opacity-90 disabled:opacity-60 transition-opacity cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">auto_awesome</span>
              <span>
                {briefLoading
                  ? 'Generating...'
                  : briefMode === 'follow-up'
                    ? 'Draft Follow-Up Email'
                    : 'Generate Prep Brief'}
              </span>
            </button>
          </div>

          {briefError && (
            <div className="px-4 py-3 rounded-xl bg-ed-crimson-soft text-ed-on-crimson dark:bg-ed-dark-crimson-soft dark:text-ed-dark-on-crimson text-[13px] font-medium">
              {briefError}
            </div>
          )}

          {briefResult ? (
            <div className="space-y-5">
              <div className="p-5 rounded-xl bg-ed-linen/70 dark:bg-ed-dark-linen/70 border border-ed-border dark:border-ed-dark-border space-y-1.5">
                <div className="font-serif text-[20px] font-bold text-ed-ink dark:text-ed-dark-ink">
                  {briefResult.headline}
                </div>
                <p className="text-[13px] text-ed-ink-muted dark:text-ed-dark-ink-muted">
                  {briefResult.summary}
                </p>
              </div>

              {briefResult.draftMessage && (
                <div className="rounded-xl border border-ed-border dark:border-ed-dark-border p-5 space-y-3 bg-ed-surface dark:bg-ed-dark-surface">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-mono text-[12px] font-semibold text-ed-ink dark:text-ed-dark-ink">
                      Subject: {briefResult.subjectLine}
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(
                            `Subject: ${briefResult.subjectLine}\n\n${briefResult.draftMessage}`
                          );
                          setCopiedDraft(true);
                          setTimeout(() => setCopiedDraft(false), 2000);
                        } catch {
                          // ignore clipboard failure
                        }
                      }}
                      className="px-3.5 py-1.5 rounded-full bg-ed-linen dark:bg-ed-dark-linen border border-ed-border dark:border-ed-dark-border text-[12px] font-semibold text-ed-forest dark:text-ed-dark-on-mint hover:bg-ed-linen-deep transition-colors cursor-pointer"
                    >
                      {copiedDraft ? 'Copied' : 'Copy Email'}
                    </button>
                  </div>
                  <pre className="text-[13px] whitespace-pre-wrap font-sans leading-relaxed text-ed-ink dark:text-ed-dark-ink bg-ed-ground dark:bg-ed-dark-ground p-4 rounded-xl border border-ed-border dark:border-ed-dark-border">
                    {briefResult.draftMessage}
                  </pre>
                </div>
              )}

              {briefResult.keyItems?.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {briefResult.keyItems.map((item, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl bg-ed-ground dark:bg-ed-dark-ground border border-ed-border dark:border-ed-dark-border p-4 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-bold text-ed-ink dark:text-ed-dark-ink">
                          {item.label}
                        </span>
                        <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-ed-linen dark:bg-ed-dark-linen text-ed-forest dark:text-ed-dark-on-mint font-semibold">
                          {item.priority}
                        </span>
                      </div>
                      <p className="text-[12px] text-ed-ink-muted dark:text-ed-dark-ink-muted">
                        {item.detail}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {briefResult.actionSteps?.length > 0 && (
                <div className="space-y-2">
                  <div className="font-mono text-[11px] uppercase tracking-wider text-ed-ink-muted dark:text-ed-dark-ink-muted font-semibold">
                    Recommended Action Steps
                  </div>
                  <ul className="list-disc pl-5 text-[13px] space-y-1.5 text-ed-ink dark:text-ed-dark-ink">
                    {briefResult.actionSteps.map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <div className="py-12 px-6 text-center text-[13px] text-ed-ink-muted dark:text-ed-dark-ink-muted border border-dashed border-ed-border dark:border-ed-dark-border rounded-xl bg-ed-ground/60 dark:bg-ed-dark-ground/60">
              Generate a tailored follow-up email or stage-specific technical prep brief for{' '}
              <strong>{selectedApp?.companyName}</strong>. Generated briefs are automatically logged to the application&apos;s Activity Log.
            </div>
          )}
        </section>
      )}
    </div>
  );
}
