import type { PriorityLevel } from './engine/clocks';
import type { EvaluatedApplication } from './analytics/queries';
import type { LifecycleStatus } from '../types/cadence';

export const EDITORIAL_AVATAR_URL =
  'https://lh3.googleusercontent.com/aida/ALJJyrB082IEwmU1S6LQXI6O7TUMw9MajRmkCm_dL3JUbYUACe6XqKfx4U_jO4laBN6GEKpCNDkat-YBxCT94T0X778sADrp61e7u1Lycry7FkoEyP3fSNTP8Ews0XUZelDAmj3K6q8fmsk0CG83IAG7ZSYxn8iFvHUJqWNXA9erTYJd-en0prmvEqeyaYSVE54hLQDny8ynK1e7cEgXMMBCVpyPi10V3ggkLGbKkZ4tA3ftSs9PQNrQCg';

export const EDITORIAL_HERO_WORKSPACE_URL =
  'https://lh3.googleusercontent.com/aida/ALJJyrDkRYkM3ULKw0s1dMVyGvnF5DVFCfutaI_u1YrYpIGOwAR34nMDq1eOq2pjcPrSwt447KcimMLizMBFg3Awl4fMEf3Pq-cdguYBVcq1-WgLXb3db7CpKVQ0nV3Hy91YyMh5cTu4B1SZk0jqoZQAJquKvfgU67Hav7-5U7RHvOO_ZE_jwg7XLYh00xTcDJaE9_uDCIaP_m5s_uweEwOUUOUIvH36hESZBqzJKf-FNztmRrxXt19ZtrvNJQ';

export const EDITORIAL_OFFICE_HUB_URL =
  'https://lh3.googleusercontent.com/aida/ALJJyrAfWhkJtcAaUuERso1Kiad7E8iWyY-bzasCyEc2VkkH3gZAYs-d6Gg-CQE9j5N0yc1gNkthUYp5BmonyBaMEo6tOsmtmvWkkAZDZDXkucBsg6MZ0l6NO6oFgrBNqmm9p1doVooTVC0nt2v0ShjSPeUqZUj5TjSxZxAVPBBzew-ldv4bwgtQgvu6_kkyl1xgaLCAvU77ruOZ89M5DZPStWOZXA5eAAcTnQjT0pfBGX04AanupQdDzmG_zRThpN4';

export function safeExternalUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed;
  }
  return null;
}

export function priorityBadgeClasses(priority: PriorityLevel): string {
  switch (priority) {
    case 'CRITICAL':
      return 'bg-ed-crimson-soft text-ed-on-crimson dark:bg-ed-dark-crimson-soft dark:text-ed-dark-on-crimson';
    case 'ACTION_REQUIRED':
      return 'bg-ed-ochre-soft text-ed-on-ochre dark:bg-ed-dark-ochre-soft dark:text-ed-dark-on-ochre';
    case 'WARNING':
      return 'bg-ed-terracotta-soft text-ed-on-terracotta dark:bg-ed-dark-terracotta-soft dark:text-ed-dark-on-terracotta';
    case 'RESOLVED':
      return 'bg-ed-linen text-ed-ink-muted dark:bg-ed-dark-linen dark:text-ed-dark-ink-muted';
    default:
      return 'bg-ed-mint-soft text-ed-on-mint dark:bg-ed-dark-mint-soft dark:text-ed-dark-on-mint';
  }
}

export function stageBadgeClasses(stage: LifecycleStatus): string {
  switch (stage) {
    case 'Wishlist':
      return 'bg-ed-linen text-ed-ink-muted dark:bg-ed-dark-linen dark:text-ed-dark-ink-muted';
    case 'Applied':
      return 'bg-ed-ochre-soft text-ed-on-ochre dark:bg-ed-dark-ochre-soft dark:text-ed-dark-on-ochre';
    case 'OA Scheduled':
      return 'bg-ed-terracotta-soft text-ed-on-terracotta dark:bg-ed-dark-terracotta-soft dark:text-ed-dark-on-terracotta';
    case 'Recruiter Screen':
      return 'bg-ed-mint-soft text-ed-on-mint dark:bg-ed-dark-mint-soft dark:text-ed-dark-on-mint';
    case 'Technical Interview':
      return 'bg-ed-forest text-ed-on-forest dark:bg-ed-dark-forest dark:text-ed-on-forest';
    case 'Offer Extended':
    case 'Offer Accepted':
      return 'bg-ed-mint-soft text-ed-on-mint dark:bg-ed-dark-mint-soft dark:text-ed-dark-on-mint';
    case 'Rejected':
    case 'Withdrawn':
    case 'Ghosted':
      return 'bg-ed-linen-deep text-ed-ink-muted dark:bg-ed-dark-linen-deep dark:text-ed-dark-ink-muted';
  }
}

export function exportApplicationsToCsv(apps: EvaluatedApplication[]): void {
  const headers = [
    'RecordKey',
    'Company',
    'Division',
    'Position',
    'Term',
    'SkillCluster',
    'Channel',
    'LifecycleStatus',
    'WorkAuth',
    'DateDiscovered',
    'DateSubmitted',
    'ActiveDeadline',
    'OperationalAlert',
    'Priority',
    'ContactEmail',
    'DirectURL',
  ];

  const escapeCsv = (val: string | null | undefined) => {
    const s = String(val ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const rows = apps.map((a) => [
    a.recordKey,
    a.companyName,
    a.divisionUnit,
    a.positionTitle,
    a.termPeriod,
    a.primarySkillCluster,
    a.acquisitionChannel,
    a.lifecycleStatus,
    a.workAuthorization,
    a.dateDiscovered,
    a.dateSubmitted ?? '',
    a.clocks.unifiedActiveDeadline.deadlineDate
      ? a.clocks.unifiedActiveDeadline.deadlineDate.toISOString().slice(0, 10)
      : '',
    a.clocks.operationalAlert,
    a.clocks.priorityLevel,
    a.primaryContactEmail,
    a.directApplicationUrl,
  ]);

  const csvContent = [
    headers.join(','),
    ...rows.map((r) => r.map(escapeCsv).join(',')),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `cadence_applications_${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
