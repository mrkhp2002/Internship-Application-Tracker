import { useMemo, useState } from 'react';
import {
  ACQUISITION_CHANNELS,
  LIFECYCLE_STATUSES,
  SKILL_CLUSTERS,
  TERMINAL_STATUSES,
  type AcquisitionChannel,
  type LifecycleStatus,
  type SkillCluster,
} from '../types/cadence';
import type { EvaluatedApplication } from '../lib/analytics/queries';
import {
  exportApplicationsToCsv,
  priorityBadgeClasses,
  stageBadgeClasses,
} from '../lib/ui-helpers';

interface ApplicationsViewProps {
  applications: EvaluatedApplication[];
  stageFilter: LifecycleStatus[] | null;
  onClearStageFilter: () => void;
  onInspectApp: (appId: string) => void;
  onStageChange: (appId: string, nextStatus: LifecycleStatus) => void;
  onOpenNewModal: () => void;
}

type SortKey =
  | 'companyName'
  | 'primarySkillCluster'
  | 'lifecycleStatus'
  | 'acquisitionChannel'
  | 'activeDeadline'
  | 'operationalStatus'
  | 'termPeriod';

const PRIORITY_RANK: Record<string, number> = {
  CRITICAL: 0,
  ACTION_REQUIRED: 1,
  WARNING: 2,
  NORMAL: 3,
  RESOLVED: 4,
};

export function ApplicationsView({
  applications,
  stageFilter,
  onClearStageFilter,
  onInspectApp,
  onStageChange,
  onOpenNewModal,
}: ApplicationsViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStage, setSelectedStage] = useState<LifecycleStatus | 'ALL'>('ALL');
  const [selectedCluster, setSelectedCluster] = useState<SkillCluster | 'ALL'>('ALL');
  const [selectedChannel, setSelectedChannel] = useState<AcquisitionChannel | 'ALL'>('ALL');
  const [sortKey, setSortKey] = useState<SortKey>('operationalStatus');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const filteredAndSorted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = applications.filter((app) => {
      if (stageFilter && stageFilter.length > 0 && !stageFilter.includes(app.lifecycleStatus)) {
        return false;
      }
      if (selectedStage !== 'ALL' && app.lifecycleStatus !== selectedStage) return false;
      if (selectedCluster !== 'ALL' && app.primarySkillCluster !== selectedCluster) return false;
      if (selectedChannel !== 'ALL' && app.acquisitionChannel !== selectedChannel) return false;
      if (q) {
        const hay = [
          app.companyName,
          app.positionTitle,
          app.divisionUnit,
          app.recordKey,
          app.primarySkillCluster,
          app.acquisitionChannel,
          app.clocks.operationalAlert,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const dir = sortDir === 'asc' ? 1 : -1;
    return [...filtered].sort((a, b) => {
      switch (sortKey) {
        case 'companyName':
          return a.companyName.localeCompare(b.companyName) * dir;
        case 'primarySkillCluster':
          return a.primarySkillCluster.localeCompare(b.primarySkillCluster) * dir;
        case 'lifecycleStatus':
          return (
            (LIFECYCLE_STATUSES.indexOf(a.lifecycleStatus) -
              LIFECYCLE_STATUSES.indexOf(b.lifecycleStatus)) *
            dir
          );
        case 'acquisitionChannel':
          return a.acquisitionChannel.localeCompare(b.acquisitionChannel) * dir;
        case 'activeDeadline': {
          const dA = a.clocks.unifiedActiveDeadline.daysRemaining ?? 9999;
          const dB = b.clocks.unifiedActiveDeadline.daysRemaining ?? 9999;
          return (dA - dB) * dir;
        }
        case 'operationalStatus': {
          const pA = PRIORITY_RANK[a.clocks.priorityLevel] ?? 9;
          const pB = PRIORITY_RANK[b.clocks.priorityLevel] ?? 9;
          if (pA !== pB) return (pA - pB) * dir;
          return a.companyName.localeCompare(b.companyName);
        }
        case 'termPeriod':
          return a.termPeriod.localeCompare(b.termPeriod) * dir;
      }
    });
  }, [
    applications,
    stageFilter,
    selectedStage,
    selectedCluster,
    selectedChannel,
    searchQuery,
    sortKey,
    sortDir,
  ]);

  const columns: Array<{ key: SortKey; label: string }> = [
    { key: 'companyName', label: 'Company & Position' },
    { key: 'primarySkillCluster', label: 'Domain Cluster' },
    { key: 'lifecycleStatus', label: 'Lifecycle Stage' },
    { key: 'acquisitionChannel', label: 'Channel' },
    { key: 'activeDeadline', label: 'Active Deadline' },
    { key: 'operationalStatus', label: 'Operational Status' },
    { key: 'termPeriod', label: 'Term' },
  ];

  return (
    <div className="flex flex-col gap-6 animate-ed-enter">
      {/* Editorial Section Heading */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="font-mono text-[11px] uppercase tracking-wider text-ed-terracotta font-semibold">
            Master Ledger &middot; {applications.length} Tracked Roles
          </span>
          <h1 className="font-serif text-[30px] leading-tight font-bold text-ed-ink dark:text-ed-dark-ink mt-1">
            Applications Pipeline
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => exportApplicationsToCsv(filteredAndSorted)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-ed-linen dark:bg-ed-dark-linen border border-ed-border dark:border-ed-dark-border text-[13px] font-semibold text-ed-ink dark:text-ed-dark-ink hover:border-ed-forest transition-colors cursor-pointer whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[16px]">download</span>
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="rounded-xl bg-ed-surface dark:bg-ed-dark-surface border border-ed-border dark:border-ed-dark-border p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <span className="material-symbols-outlined text-[18px] absolute left-3.5 top-1/2 -translate-y-1/2 text-ed-ink-muted dark:text-ed-dark-ink-muted">
              search
            </span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter by company, role, division, or composite key..."
              className="w-full pl-10 pr-4 py-2 rounded-full text-[13px] bg-ed-ground dark:bg-ed-dark-ground border border-ed-border dark:border-ed-dark-border text-ed-ink dark:text-ed-dark-ink focus:outline-none focus:border-ed-forest"
            />
          </div>

          <select
            aria-label="Filter by stage"
            value={selectedStage}
            onChange={(e) => {
              onClearStageFilter();
              setSelectedStage(e.target.value as LifecycleStatus | 'ALL');
            }}
            className="ed-select pl-3.5 py-2 rounded-full text-xs font-medium bg-ed-ground dark:bg-ed-dark-ground border border-ed-border dark:border-ed-dark-border text-ed-ink dark:text-ed-dark-ink cursor-pointer"
          >
            <option value="ALL">All Stages</option>
            {LIFECYCLE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by skill cluster"
            value={selectedCluster}
            onChange={(e) => setSelectedCluster(e.target.value as SkillCluster | 'ALL')}
            className="ed-select pl-3.5 py-2 rounded-full text-xs font-medium bg-ed-ground dark:bg-ed-dark-ground border border-ed-border dark:border-ed-dark-border text-ed-ink dark:text-ed-dark-ink cursor-pointer"
          >
            <option value="ALL">All Skill Clusters</option>
            {SKILL_CLUSTERS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by channel"
            value={selectedChannel}
            onChange={(e) => setSelectedChannel(e.target.value as AcquisitionChannel | 'ALL')}
            className="ed-select pl-3.5 py-2 rounded-full text-xs font-medium bg-ed-ground dark:bg-ed-dark-ground border border-ed-border dark:border-ed-dark-border text-ed-ink dark:text-ed-dark-ink cursor-pointer"
          >
            <option value="ALL">All Channels</option>
            {ACQUISITION_CHANNELS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        {stageFilter && stageFilter.length > 0 && (
          <div className="flex items-center justify-between px-3.5 py-2 rounded-lg bg-ed-linen dark:bg-ed-dark-linen text-xs">
            <span className="font-mono text-ed-ink-muted dark:text-ed-dark-ink-muted">
              Filtered from Stage Funnel: <strong className="text-ed-ink dark:text-ed-dark-ink">{stageFilter.join(', ')}</strong>
            </span>
            <button
              type="button"
              onClick={onClearStageFilter}
              className="text-ed-forest dark:text-ed-dark-on-mint font-semibold hover:underline cursor-pointer"
            >
              Clear Filter
            </button>
          </div>
        )}
      </div>

      {/* Editorial Master Table */}
      <div className="rounded-xl bg-ed-surface dark:bg-ed-dark-surface border border-ed-border dark:border-ed-dark-border overflow-hidden">
        <div className="px-5 py-3 border-b border-ed-border dark:border-ed-dark-border bg-ed-linen/60 dark:bg-ed-dark-linen/60 flex flex-wrap items-center justify-between gap-2 text-xs text-ed-ink-muted dark:text-ed-dark-ink-muted">
          <span className="font-mono tabular-nums">
            Showing {filteredAndSorted.length} of {applications.length} records
          </span>
          <span>Click any row to open the full Editorial Dossier</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-ed-border dark:border-ed-dark-border bg-ed-linen/40 dark:bg-ed-dark-linen/40 font-mono text-[11px] uppercase tracking-wider text-ed-ink-muted dark:text-ed-dark-ink-muted">
                {columns.map((col) => (
                  <th
                    key={col.key}
                    onClick={() => toggleSort(col.key)}
                    className="py-3 px-4 cursor-pointer select-none hover:text-ed-ink dark:hover:text-ed-dark-ink whitespace-nowrap"
                  >
                    <div className="inline-flex items-center gap-1">
                      <span>{col.label}</span>
                      {sortKey === col.key && (
                        <span className="material-symbols-outlined text-[14px]">
                          {sortDir === 'asc' ? 'arrow_upward' : 'arrow_downward'}
                        </span>
                      )}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-ed-border/70 dark:divide-ed-dark-border text-sm">
              {filteredAndSorted.length === 0 ? (
                <tr>
                  <td
                    colSpan={columns.length}
                    className="py-10 text-center text-sm text-ed-ink-muted dark:text-ed-dark-ink-muted"
                  >
                    No application records match your current filters.
                  </td>
                </tr>
              ) : (
                filteredAndSorted.map((row) => {
                  const isTerminal = TERMINAL_STATUSES.includes(row.lifecycleStatus);
                  const dl = row.clocks.unifiedActiveDeadline;
                  return (
                    <tr
                      key={row.id}
                      onClick={() => onInspectApp(row.id)}
                      className={`transition-colors cursor-pointer ${row.clocks.tableRowStyle}`}
                    >
                      <td className="py-3.5 px-4 align-middle">
                        <div className="font-bold text-ed-ink dark:text-ed-dark-ink">
                          {row.companyName}
                        </div>
                        <div className="text-xs text-ed-ink-muted dark:text-ed-dark-ink-muted">
                          {row.positionTitle}
                          {row.divisionUnit ? ` · ${row.divisionUnit}` : ''}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 align-middle">
                        <span className="text-[13px] font-medium text-ed-ink dark:text-ed-dark-ink whitespace-nowrap">
                          {row.primarySkillCluster}
                        </span>
                      </td>

                      <td
                        className="py-3.5 px-4 align-middle"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <select
                          aria-label={`Stage for ${row.companyName} ${row.positionTitle}`}
                          value={row.lifecycleStatus}
                          disabled={isTerminal}
                          onChange={(e) =>
                            onStageChange(row.id, e.target.value as LifecycleStatus)
                          }
                          className={`ed-select text-xs font-semibold pl-3 py-1 rounded-full border border-ed-border/80 dark:border-ed-dark-border focus:outline-none ${stageBadgeClasses(
                            row.lifecycleStatus
                          )} ${isTerminal ? 'opacity-75 cursor-not-allowed' : 'cursor-pointer'}`}
                        >
                          {LIFECYCLE_STATUSES.map((st) => (
                            <option
                              key={st}
                              value={st}
                              className="bg-ed-surface dark:bg-ed-dark-surface text-ed-ink dark:text-ed-dark-ink"
                            >
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="py-3.5 px-4 align-middle">
                        <span className="text-xs text-ed-ink-muted dark:text-ed-dark-ink-muted whitespace-nowrap">
                          {row.acquisitionChannel}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 align-middle">
                        {!dl.deadlineDate || dl.daysRemaining === null ? (
                          <span className="font-mono text-xs text-ed-ink-muted dark:text-ed-dark-ink-muted">
                            —
                          </span>
                        ) : (
                          <div className="font-mono text-xs tabular-nums">
                            <div className="font-semibold text-ed-ink dark:text-ed-dark-ink">
                              {dl.daysRemaining < 0
                                ? `${Math.abs(dl.daysRemaining)}d overdue`
                                : `${dl.daysRemaining}d left`}
                            </div>
                            <div className="text-[11px] text-ed-ink-muted dark:text-ed-dark-ink-muted">
                              {dl.label}
                            </div>
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 align-middle">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full font-mono text-[11px] font-semibold whitespace-nowrap ${priorityBadgeClasses(
                            row.clocks.priorityLevel
                          )}`}
                        >
                          {row.clocks.operationalAlert}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 align-middle">
                        <span className="font-mono text-xs text-ed-ink-muted dark:text-ed-dark-ink-muted whitespace-nowrap">
                          {row.termPeriod}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
