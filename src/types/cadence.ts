export const LIFECYCLE_STATUSES = [
  'Wishlist',
  'Applied',
  'OA Scheduled',
  'Recruiter Screen',
  'Technical Interview',
  'Offer Extended',
  'Offer Accepted',
  'Rejected',
  'Withdrawn',
  'Ghosted',
] as const;

export type LifecycleStatus = (typeof LIFECYCLE_STATUSES)[number];

export const TERMINAL_STATUSES: ReadonlyArray<LifecycleStatus> = [
  'Offer Accepted',
  'Rejected',
  'Withdrawn',
  'Ghosted',
];

export const KANBAN_STAGES: ReadonlyArray<LifecycleStatus> = [
  'Wishlist',
  'Applied',
  'OA Scheduled',
  'Recruiter Screen',
  'Technical Interview',
  'Offer Extended',
];

export const TERM_PERIODS = [
  'Summer 2027',
  'Fall 2027',
  'Spring 2028',
  'Immediate',
] as const;

export type TermPeriod = (typeof TERM_PERIODS)[number];
export type CohortFilter = TermPeriod | 'All Cohorts';

export const SKILL_CLUSTERS = [
  'Agentic AI',
  'Software Engineering',
  'Cloud/DevOps',
  'FinTech',
  'Data Engineering',
  'Cybersecurity',
  'Embedded/IoT',
] as const;

export type SkillCluster = (typeof SKILL_CLUSTERS)[number];

export const ACQUISITION_CHANNELS = [
  'University Portal',
  'LinkedIn',
  'Direct Referral',
  'Employer Website',
  'Career Fair',
  'IEEE Directory',
] as const;

export type AcquisitionChannel = (typeof ACQUISITION_CHANNELS)[number];

export const WORK_AUTHORIZATIONS = [
  'Direct Auth Required',
  'Sponsorship Provided',
  'CPT/OPT Eligible',
] as const;

export type WorkAuthorization = (typeof WORK_AUTHORIZATIONS)[number];

export type NavTab =
  | 'dashboard'
  | 'applications'
  | 'kanban'
  | 'analytics'
  | 'employers'
  | 'resumes'
  | 'ai-prep'
  | 'settings';

export interface EmployerRecord {
  id: string;
  userId?: string;
  name: string;
  scaleCategory: string;
  techFocus: string;
  targetDecisionMakers: string;
  outreachChannels: string;
  websiteUrl: string;
  createdAt: string;
}

export interface ContactRecord {
  id: string;
  userId?: string;
  employerId: string;
  fullName: string;
  roleTitle: string;
  email: string;
  linkedinUrl: string;
  notes: string;
  createdAt: string;
}

export interface ResumeVersionRecord {
  id: string;
  userId?: string;
  versionCode: string;
  fileName: string;
  storagePath: string;
  extractedText: string;
  createdAt: string;
}

export type ActivityEventType =
  | 'RECORD_INITIALIZED'
  | 'LIFECYCLE_STAGE_TRANSITION'
  | 'AI_PREP_BRIEF_GENERATED'
  | 'FOLLOW_UP_LOGGED'
  | 'WEEKLY_AUDIT_AUTO_GHOST'
  | 'JOB_SNAPSHOT_ARCHIVED';

export interface ActivityLogRecord {
  id: string;
  userId?: string;
  applicationId: string;
  eventType: ActivityEventType;
  previousStatus?: LifecycleStatus | null;
  newStatus?: LifecycleStatus | null;
  details: string;
  createdAt: string;
}

export interface ApplicationRecord {
  id: string;
  userId?: string;
  recordKey: string;
  employerId: string | null;
  companyName: string;
  divisionUnit: string;
  positionTitle: string;
  termPeriod: TermPeriod;
  primarySkillCluster: SkillCluster;
  acquisitionChannel: AcquisitionChannel;
  directApplicationUrl: string;
  jobDescriptionSnapshot: string;
  workAuthorization: WorkAuthorization;
  resumeVersionId: string | null;
  dateDiscovered: string;
  applicationDeadline: string | null;
  dateSubmitted: string | null;
  lifecycleStatus: LifecycleStatus;
  assessmentDueDate: string | null;
  assessmentSubmittedDate: string | null;
  offerDecisionWindow: string | null;
  primaryContactId: string | null;
  primaryContactEmail: string;
  lastFollowUpAt: string | null;
  nextActionRequired: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface CadenceSettings {
  candidateName: string;
  candidateDegree: string;
  university: string;
  defaultResume: string;
  theme: 'light' | 'dark';
  followUpThresholdDays: number;
  staleWishlistDays: number;
  archiveThresholdDays: number;
  dailyLogDone: boolean;
  weeklyAuditDone: boolean;
}

export interface ATSMatchResult {
  atsMatchScore: number;
  matchedKeywords: string[];
  missingKeywords: string[];
  bulletSuggestions: string[];
  tailoredCoverLetterParagraph: string;
}

export interface MockInterviewMessage {
  id: string;
  role: 'assistant' | 'user';
  content: string;
  timestamp: string;
}

export interface AIPrepBriefResult {
  headline: string;
  summary: string;
  subjectLine: string;
  draftMessage: string;
  keyItems: Array<{
    label: string;
    detail: string;
    priority: string;
  }>;
  actionSteps: string[];
}
