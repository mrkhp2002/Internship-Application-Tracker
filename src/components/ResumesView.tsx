import { useRef, useState } from 'react';
import type { ApplicationRecord, ResumeVersionRecord } from '../types/cadence';

interface ResumesViewProps {
  resumes: ResumeVersionRecord[];
  applications: ApplicationRecord[];
  onAddResume: (resume: Omit<ResumeVersionRecord, 'id' | 'createdAt'>) => Promise<void> | void;
  onDeleteResume: (resumeId: string) => Promise<void> | void;
}

export function ResumesView({
  resumes,
  applications,
  onAddResume,
  onDeleteResume,
}: ResumesViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedResumeId, setSelectedResumeId] = useState<string>(resumes[0]?.id ?? '');
  const [versionCode, setVersionCode] = useState('CV_v4.3_Custom');
  const [manualText, setManualText] = useState('');
  const [uploading, setUploading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  const activeResume =
    resumes.find((r) => r.id === selectedResumeId) ?? resumes[0] ?? null;

  const handlePdfUpload = async (file: File) => {
    setStatusMessage(null);
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setStatusMessage({ type: 'err', text: 'Only .pdf resume files are supported.' });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setStatusMessage({ type: 'err', text: 'PDF exceeds the 5MB maximum size limit.' });
      return;
    }
    setUploading(true);
    try {
      const base64Pdf = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read PDF file.'));
        reader.readAsDataURL(file);
      });

      const res = await fetch('/api/resumes/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: file.name,
          versionCode: versionCode.trim() || `CV_${Date.now().toString().slice(-4)}`,
          base64Pdf,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'PDF extraction failed.');
      }
      await onAddResume({
        versionCode: data.versionCode,
        fileName: data.fileName,
        storagePath: data.storagePath,
        extractedText: data.extractedText,
      });
      setStatusMessage({
        type: 'ok',
        text: `Parsed ${data.fileName} (${data.extractedText.length} characters extracted) and saved as ${data.versionCode}.`,
      });
      setVersionCode(`CV_v4.${resumes.length + 1}_Track`);
    } catch (err) {
      setStatusMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Upload failed.',
      });
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleManualSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);
    if (!versionCode.trim() || !manualText.trim()) {
      setStatusMessage({
        type: 'err',
        text: 'Enter both a version code and resume text to save an immutable snapshot.',
      });
      return;
    }
    await onAddResume({
      versionCode: versionCode.trim(),
      fileName: `${versionCode.trim()}.txt`,
      storagePath: `/vault/resumes/${versionCode.trim()}.txt`,
      extractedText: manualText.trim(),
    });
    setManualText('');
    setStatusMessage({
      type: 'ok',
      text: `Saved resume version ${versionCode.trim()} to vault.`,
    });
  };

  return (
    <div className="space-y-8 animate-ed-enter">
      {/* Header & Ingest Panel */}
      <section className="rounded-xl bg-ed-surface dark:bg-ed-dark-surface border border-ed-border dark:border-ed-dark-border p-6 lg:p-7 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-ed-forest dark:text-ed-dark-on-mint font-semibold">
              Immutable Resumes Vault
            </span>
            <h1 className="font-serif text-[28px] lg:text-[32px] font-bold tracking-tight text-ed-ink dark:text-ed-dark-ink leading-tight">
              Versioned Resume Revisions &amp; ATS Text Layer
            </h1>
            <p className="text-[14px] text-ed-ink-muted dark:text-ed-dark-ink-muted">
              Upload PDF resumes to extract plain text via server-side unpdf for ATS matching and Mock Interview context.
            </p>
          </div>
          <span className="px-3.5 py-1.5 rounded-full bg-ed-linen dark:bg-ed-dark-linen border border-ed-border dark:border-ed-dark-border font-mono text-[12px] font-semibold text-ed-forest dark:text-ed-dark-on-mint">
            {resumes.length} versions stored
          </span>
        </div>

        {statusMessage && (
          <div
            className={`px-4 py-3 rounded-xl text-[13px] font-semibold ${
              statusMessage.type === 'ok'
                ? 'bg-ed-mint-soft text-ed-on-mint dark:bg-ed-dark-mint-soft dark:text-ed-dark-on-mint'
                : 'bg-ed-crimson-soft text-ed-on-crimson dark:bg-ed-dark-crimson-soft dark:text-ed-dark-on-crimson'
            }`}
          >
            {statusMessage.text}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Option A: PDF Upload */}
          <div className="rounded-xl bg-ed-linen/60 dark:bg-ed-dark-linen/60 border border-ed-border dark:border-ed-dark-border p-5 space-y-4">
            <div className="font-mono text-[11px] uppercase tracking-[0.1em] font-semibold text-ed-forest dark:text-ed-dark-on-mint">
              Option A · Upload PDF (Max 5MB)
            </div>
            <label className="block space-y-1.5 text-[12px]">
              <span className="font-mono text-[11px] uppercase tracking-wider text-ed-ink-muted dark:text-ed-dark-ink-muted">
                Immutable Version Code
              </span>
              <input
                value={versionCode}
                onChange={(e) => setVersionCode(e.target.value)}
                placeholder="e.g., CV_v4.3_Backend"
                className="w-full px-3.5 py-2.5 rounded-xl border border-ed-border dark:border-ed-dark-border bg-ed-surface dark:bg-ed-dark-surface text-[13px] font-mono text-ed-ink dark:text-ed-dark-ink focus:outline-none focus:border-ed-forest"
              />
            </label>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,application/pdf"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handlePdfUpload(file);
              }}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="w-full py-2.5 px-5 rounded-full bg-ed-forest dark:bg-ed-dark-forest text-ed-on-forest text-[13px] font-semibold hover:bg-ed-forest-hover transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[17px]">upload_file</span>
              <span>{uploading ? 'Extracting PDF Text...' : 'Select PDF & Extract Text'}</span>
            </button>
          </div>

          {/* Option B: Manual Paste */}
          <form
            onSubmit={handleManualSave}
            className="rounded-xl bg-ed-linen/60 dark:bg-ed-dark-linen/60 border border-ed-border dark:border-ed-dark-border p-5 space-y-4"
          >
            <div className="font-mono text-[11px] uppercase tracking-[0.1em] font-semibold text-ed-terracotta dark:text-ed-dark-on-terracotta">
              Option B · Paste Resume Text Snapshot
            </div>
            <textarea
              rows={3}
              value={manualText}
              onChange={(e) => setManualText(e.target.value)}
              placeholder="Paste skills, projects, and quantified engineering bullets..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-ed-border dark:border-ed-dark-border bg-ed-surface dark:bg-ed-dark-surface text-[12px] font-mono text-ed-ink dark:text-ed-dark-ink focus:outline-none focus:border-ed-forest"
            />
            <button
              type="submit"
              className="w-full py-2.5 px-5 rounded-full bg-ed-surface dark:bg-ed-dark-surface border border-ed-border dark:border-ed-dark-border text-[13px] font-semibold text-ed-ink dark:text-ed-dark-ink hover:bg-ed-linen dark:hover:bg-ed-dark-linen transition-colors cursor-pointer"
            >
              Save Text Version as {versionCode || 'Snapshot'}
            </button>
          </form>
        </div>
      </section>

      {/* Vault List + Extracted Text Viewer */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 space-y-3">
          {resumes.map((res) => {
            const linkedCount = applications.filter(
              (a) => a.resumeVersionId === res.id
            ).length;
            const isSelected = activeResume?.id === res.id;
            return (
              <div
                key={res.id}
                onClick={() => setSelectedResumeId(res.id)}
                className={`rounded-xl border p-5 cursor-pointer transition-colors ${
                  isSelected
                    ? 'bg-ed-forest dark:bg-ed-dark-forest text-ed-on-forest border-ed-forest dark:border-ed-dark-forest'
                    : 'bg-ed-surface dark:bg-ed-dark-surface border-ed-border dark:border-ed-dark-border hover:bg-ed-linen/60 dark:hover:bg-ed-dark-linen/60'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div
                      className={`font-serif text-[18px] font-bold ${
                        isSelected
                          ? 'text-ed-on-forest'
                          : 'text-ed-ink dark:text-ed-dark-ink'
                      }`}
                    >
                      {res.versionCode}
                    </div>
                    <div
                      className={`font-mono text-[12px] mt-0.5 ${
                        isSelected
                          ? 'text-white/75'
                          : 'text-ed-ink-muted dark:text-ed-dark-ink-muted'
                      }`}
                    >
                      {res.fileName}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void onDeleteResume(res.id);
                    }}
                    className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                      isSelected
                        ? 'text-white/70 hover:text-white hover:bg-white/10'
                        : 'text-ed-ink-muted hover:text-ed-crimson hover:bg-ed-crimson-soft/60 dark:text-ed-dark-ink-muted'
                    }`}
                    title="Delete resume version"
                  >
                    <span className="material-symbols-outlined text-[16px]">delete</span>
                  </button>
                </div>
                <div
                  className={`mt-4 pt-3 border-t flex items-center justify-between font-mono text-[11px] tabular-nums ${
                    isSelected
                      ? 'border-white/15 text-white/80'
                      : 'border-ed-border dark:border-ed-dark-border text-ed-ink-muted dark:text-ed-dark-ink-muted'
                  }`}
                >
                  <span>Used in {linkedCount} applications</span>
                  <span>{res.extractedText.length} chars</span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="lg:col-span-7 rounded-xl bg-ed-surface dark:bg-ed-dark-surface border border-ed-border dark:border-ed-dark-border p-6 space-y-4">
          {activeResume ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ed-border dark:border-ed-dark-border pb-4">
                <div>
                  <h3 className="font-serif text-[20px] font-bold text-ed-ink dark:text-ed-dark-ink">
                    {activeResume.versionCode} — Extracted ATS Text Layer
                  </h3>
                  <div className="font-mono text-[11px] text-ed-ink-muted dark:text-ed-dark-ink-muted mt-0.5">
                    {activeResume.storagePath}
                  </div>
                </div>
                <span className="px-3 py-1 rounded-full bg-ed-mint-soft dark:bg-ed-dark-mint-soft font-mono text-[11px] uppercase font-semibold text-ed-on-mint dark:text-ed-dark-on-mint">
                  IMMUTABLE
                </span>
              </div>
              <pre className="font-mono text-[12px] whitespace-pre-wrap leading-relaxed text-ed-ink dark:text-ed-dark-ink bg-ed-ground dark:bg-ed-dark-ground p-5 rounded-xl border border-ed-border dark:border-ed-dark-border max-h-[440px] overflow-y-auto">
                {activeResume.extractedText}
              </pre>
            </>
          ) : (
            <div className="py-16 text-center text-[14px] text-ed-ink-muted dark:text-ed-dark-ink-muted">
              Upload or paste a resume version to inspect its extracted ATS text layer.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
