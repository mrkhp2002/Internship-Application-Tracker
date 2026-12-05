import { z } from 'zod';
import {
  ACQUISITION_CHANNELS,
  LIFECYCLE_STATUSES,
  SKILL_CLUSTERS,
  TERM_PERIODS,
  WORK_AUTHORIZATIONS,
} from '../../types/cadence';

const isoDateString = z
  .string()
  .min(10, 'Date must be YYYY-MM-DD or ISO-8601')
  .max(40)
  .refine((val) => !Number.isNaN(Date.parse(val)), 'Invalid date format');

const httpUrlString = z
  .string()
  .url('Must be a valid target URL')
  .max(500)
  .refine(
    (val) => val.startsWith('http://') || val.startsWith('https://'),
    'URL must start with http:// or https://'
  );

export const createApplicationSchema = z.object({
  companyName: z.string().trim().min(1, 'Company name is required').max(100),
  positionTitle: z.string().trim().min(1, 'Position title is required').max(100),
  divisionUnit: z.string().trim().max(100).optional().default(''),
  termPeriod: z.enum(TERM_PERIODS),
  primarySkillCluster: z.enum(SKILL_CLUSTERS),
  acquisitionChannel: z.enum(ACQUISITION_CHANNELS),
  directApplicationUrl: httpUrlString,
  workAuthorization: z.enum(WORK_AUTHORIZATIONS),
  dateDiscovered: isoDateString,
  applicationDeadline: isoDateString.nullable().optional(),
  lifecycleStatus: z.enum(LIFECYCLE_STATUSES).default('Wishlist'),
  employerId: z.string().max(128).nullable().optional(),
  resumeVersionId: z.string().max(128).nullable().optional(),
  primaryContactId: z.string().max(128).nullable().optional(),
  primaryContactEmail: z.string().trim().max(200).optional().default(''),
  assessmentDueDate: isoDateString.nullable().optional(),
  offerDecisionWindow: isoDateString.nullable().optional(),
  nextActionRequired: z.string().trim().max(255).optional().default(''),
  notes: z.string().trim().max(2000).optional().default(''),
});

export const updateApplicationSchema = createApplicationSchema.partial().extend({
  dateSubmitted: isoDateString.nullable().optional(),
  assessmentDueDate: isoDateString.nullable().optional(),
  assessmentSubmittedDate: isoDateString.nullable().optional(),
  offerDecisionWindow: isoDateString.nullable().optional(),
  lastFollowUpAt: isoDateString.nullable().optional(),
  nextActionRequired: z.string().trim().max(255).nullable().optional(),
  jobDescriptionSnapshot: z.string().max(20000).nullable().optional(),
});

export const createEmployerSchema = z.object({
  name: z.string().trim().min(1, 'Employer name is required').max(120),
  scaleCategory: z.string().trim().min(1, 'Scale category is required').max(120),
  techFocus: z.string().trim().min(1, 'Tech focus is required').max(400),
  targetDecisionMakers: z.string().trim().min(1, 'Decision makers required').max(250),
  outreachChannels: z.string().trim().min(1, 'Outreach channels required').max(250),
  websiteUrl: httpUrlString.or(z.literal('')).optional().default(''),
});

export const createContactSchema = z.object({
  employerId: z.string().min(1, 'Employer is required').max(128),
  fullName: z.string().trim().min(1, 'Full name is required').max(120),
  roleTitle: z.string().trim().min(1, 'Role title is required').max(120),
  email: z.string().trim().email('Valid email required').max(200).or(z.literal('')).optional().default(''),
  linkedinUrl: httpUrlString.or(z.literal('')).optional().default(''),
  notes: z.string().trim().max(1000).optional().default(''),
});

export type CreateApplicationInput = z.infer<typeof createApplicationSchema>;
export type UpdateApplicationInput = z.infer<typeof updateApplicationSchema>;
export type CreateEmployerInput = z.infer<typeof createEmployerSchema>;
export type CreateContactInput = z.infer<typeof createContactSchema>;
