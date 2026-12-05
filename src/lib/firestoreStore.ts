import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  TERMINAL_STATUSES,
  type ActivityLogRecord,
  type ApplicationRecord,
  type CadenceSettings,
  type ContactRecord,
  type EmployerRecord,
  type ResumeVersionRecord,
} from '../types/cadence';

function timestampToIso(val: unknown, fallback = new Date().toISOString()): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string' && val.length > 0) {
    return val;
  }
  return fallback;
}

export function makeSafeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export interface WorkspaceSubscriptions {
  unsubscribeAll: () => void;
}

export function subscribeToUserWorkspace(
  uid: string,
  callbacks: {
    onEmployers: (items: EmployerRecord[]) => void;
    onContacts: (items: ContactRecord[]) => void;
    onResumes: (items: ResumeVersionRecord[]) => void;
    onApplications: (items: ApplicationRecord[]) => void;
    onActivityLogs: (items: ActivityLogRecord[]) => void;
    onSettings: (settings: CadenceSettings | null) => void;
    onError: (err: Error) => void;
  }
): WorkspaceSubscriptions {
  const unsubs: Unsubscribe[] = [];

  const handleErr = (op: OperationType, path: string) => (err: unknown) => {
    try {
      handleFirestoreError(err, op, path);
    } catch (wrapped) {
      callbacks.onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
    }
  };

  unsubs.push(
    onSnapshot(
      query(collection(db, 'employers'), where('userId', '==', uid)),
      (snap) => {
        const items: EmployerRecord[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            userId: String(data.userId || uid),
            name: String(data.name || ''),
            scaleCategory: String(data.scaleCategory || ''),
            techFocus: String(data.techFocus || ''),
            targetDecisionMakers: String(data.targetDecisionMakers || ''),
            outreachChannels: String(data.outreachChannels || ''),
            websiteUrl: String(data.websiteUrl || ''),
            createdAt: timestampToIso(data.createdAt),
          };
        });
        items.sort((a, b) => a.name.localeCompare(b.name));
        callbacks.onEmployers(items);
      },
      handleErr(OperationType.LIST, 'employers')
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'contacts'), where('userId', '==', uid)),
      (snap) => {
        const items: ContactRecord[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            userId: String(data.userId || uid),
            employerId: String(data.employerId || ''),
            fullName: String(data.fullName || ''),
            roleTitle: String(data.roleTitle || ''),
            email: String(data.email || ''),
            linkedinUrl: String(data.linkedinUrl || ''),
            notes: String(data.notes || ''),
            createdAt: timestampToIso(data.createdAt),
          };
        });
        callbacks.onContacts(items);
      },
      handleErr(OperationType.LIST, 'contacts')
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'resumeVersions'), where('userId', '==', uid)),
      (snap) => {
        const items: ResumeVersionRecord[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            userId: String(data.userId || uid),
            versionCode: String(data.versionCode || ''),
            fileName: String(data.fileName || ''),
            storagePath: String(data.storagePath || ''),
            extractedText: String(data.extractedText || ''),
            createdAt: timestampToIso(data.createdAt),
          };
        });
        items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        callbacks.onResumes(items);
      },
      handleErr(OperationType.LIST, 'resumeVersions')
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'applications'), where('userId', '==', uid)),
      (snap) => {
        const items: ApplicationRecord[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            userId: String(data.userId || uid),
            recordKey: String(data.recordKey || d.id),
            employerId: data.employerId ?? null,
            companyName: String(data.companyName || ''),
            divisionUnit: String(data.divisionUnit || ''),
            positionTitle: String(data.positionTitle || ''),
            termPeriod: data.termPeriod,
            primarySkillCluster: data.primarySkillCluster,
            acquisitionChannel: data.acquisitionChannel,
            directApplicationUrl: String(data.directApplicationUrl || ''),
            jobDescriptionSnapshot: String(data.jobDescriptionSnapshot || ''),
            workAuthorization: data.workAuthorization,
            resumeVersionId: data.resumeVersionId ?? null,
            dateDiscovered: String(data.dateDiscovered || ''),
            applicationDeadline: data.applicationDeadline ?? null,
            dateSubmitted: data.dateSubmitted ?? null,
            lifecycleStatus: data.lifecycleStatus,
            assessmentDueDate: data.assessmentDueDate ?? null,
            assessmentSubmittedDate: data.assessmentSubmittedDate ?? null,
            offerDecisionWindow: data.offerDecisionWindow ?? null,
            primaryContactId: data.primaryContactId ?? null,
            primaryContactEmail: String(data.primaryContactEmail || ''),
            lastFollowUpAt: data.lastFollowUpAt ?? null,
            nextActionRequired: String(data.nextActionRequired || ''),
            notes: String(data.notes || ''),
            createdAt: timestampToIso(data.createdAt),
            updatedAt: timestampToIso(data.updatedAt),
          };
        });
        items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
        callbacks.onApplications(items);
      },
      handleErr(OperationType.LIST, 'applications')
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'activityLogs'), where('userId', '==', uid)),
      (snap) => {
        const items: ActivityLogRecord[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            userId: String(data.userId || uid),
            applicationId: String(data.applicationId || ''),
            eventType: data.eventType,
            previousStatus: data.previousStatus ?? null,
            newStatus: data.newStatus ?? null,
            details: String(data.details || ''),
            createdAt: timestampToIso(data.createdAt),
          };
        });
        items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        callbacks.onActivityLogs(items);
      },
      handleErr(OperationType.LIST, 'activityLogs')
    )
  );

  unsubs.push(
    onSnapshot(
      doc(db, 'userSettings', uid),
      (snap) => {
        if (!snap.exists()) {
          callbacks.onSettings(null);
          return;
        }
        const data = snap.data();
        callbacks.onSettings({
          candidateName: String(data.candidateName || 'Candidate'),
          candidateDegree: String(data.candidateDegree || ''),
          university: String(data.university || ''),
          defaultResume: String(data.defaultResume || ''),
          theme: data.theme === 'dark' ? 'dark' : 'light',
          followUpThresholdDays: Number(data.followUpThresholdDays ?? 7),
          staleWishlistDays: Number(data.staleWishlistDays ?? 5),
          archiveThresholdDays: Number(data.archiveThresholdDays ?? 30),
          dailyLogDone: Boolean(data.dailyLogDone),
          weeklyAuditDone: Boolean(data.weeklyAuditDone),
        });
      },
      handleErr(OperationType.GET, `userSettings/${uid}`)
    )
  );

  return {
    unsubscribeAll: () => {
      unsubs.forEach((u) => u());
    },
  };
}

export async function createEmployerDoc(
  uid: string,
  employer: EmployerRecord
): Promise<void> {
  const path = `employers/${employer.id}`;
  try {
    await setDoc(doc(db, 'employers', employer.id), {
      userId: uid,
      name: employer.name.slice(0, 120),
      scaleCategory: employer.scaleCategory.slice(0, 120),
      techFocus: employer.techFocus.slice(0, 400),
      targetDecisionMakers: employer.targetDecisionMakers.slice(0, 250),
      outreachChannels: employer.outreachChannels.slice(0, 250),
      websiteUrl: (employer.websiteUrl || '').slice(0, 500),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function createContactDoc(
  uid: string,
  contact: ContactRecord
): Promise<void> {
  const path = `contacts/${contact.id}`;
  try {
    await setDoc(doc(db, 'contacts', contact.id), {
      userId: uid,
      employerId: contact.employerId,
      fullName: contact.fullName.slice(0, 120),
      roleTitle: contact.roleTitle.slice(0, 120),
      email: (contact.email || '').slice(0, 200),
      linkedinUrl: (contact.linkedinUrl || '').slice(0, 500),
      notes: (contact.notes || '').slice(0, 1000),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteContactDoc(contactId: string): Promise<void> {
  const path = `contacts/${contactId}`;
  try {
    await deleteDoc(doc(db, 'contacts', contactId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function createResumeVersionDoc(
  uid: string,
  resume: ResumeVersionRecord
): Promise<void> {
  const path = `resumeVersions/${resume.id}`;
  try {
    await setDoc(doc(db, 'resumeVersions', resume.id), {
      userId: uid,
      versionCode: resume.versionCode.slice(0, 64),
      fileName: resume.fileName.slice(0, 180),
      storagePath: resume.storagePath.slice(0, 300),
      extractedText: (resume.extractedText || '').slice(0, 30000),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteResumeVersionDoc(resumeId: string): Promise<void> {
  const path = `resumeVersions/${resumeId}`;
  try {
    await deleteDoc(doc(db, 'resumeVersions', resumeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function createApplicationDoc(
  uid: string,
  app: ApplicationRecord
): Promise<void> {
  const path = `applications/${app.id}`;
  try {
    await setDoc(doc(db, 'applications', app.id), {
      userId: uid,
      recordKey: app.recordKey.slice(0, 200),
      employerId: app.employerId ?? null,
      companyName: app.companyName.slice(0, 100),
      divisionUnit: (app.divisionUnit || '').slice(0, 100),
      positionTitle: app.positionTitle.slice(0, 100),
      termPeriod: app.termPeriod,
      primarySkillCluster: app.primarySkillCluster,
      acquisitionChannel: app.acquisitionChannel,
      directApplicationUrl: app.directApplicationUrl.slice(0, 500),
      jobDescriptionSnapshot: (app.jobDescriptionSnapshot || '').slice(0, 20000),
      workAuthorization: app.workAuthorization,
      resumeVersionId: app.resumeVersionId ?? null,
      dateDiscovered: app.dateDiscovered,
      applicationDeadline: app.applicationDeadline ?? null,
      dateSubmitted: app.dateSubmitted ?? null,
      lifecycleStatus: app.lifecycleStatus,
      assessmentDueDate: app.assessmentDueDate ?? null,
      assessmentSubmittedDate: app.assessmentSubmittedDate ?? null,
      offerDecisionWindow: app.offerDecisionWindow ?? null,
      primaryContactId: app.primaryContactId ?? null,
      primaryContactEmail: (app.primaryContactEmail || '').slice(0, 200),
      lastFollowUpAt: app.lastFollowUpAt ?? null,
      nextActionRequired: (app.nextActionRequired || '').slice(0, 255),
      notes: (app.notes || '').slice(0, 2000),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateApplicationDoc(
  appId: string,
  currentStatus: ApplicationRecord['lifecycleStatus'],
  patch: Partial<
    Omit<
      ApplicationRecord,
      'id' | 'userId' | 'recordKey' | 'dateDiscovered' | 'createdAt' | 'updatedAt'
    >
  >
): Promise<void> {
  if (TERMINAL_STATUSES.includes(currentStatus)) {
    return;
  }
  const path = `applications/${appId}`;
  const cleanPatch: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  const allowedKeys = [
    'employerId',
    'companyName',
    'divisionUnit',
    'positionTitle',
    'termPeriod',
    'primarySkillCluster',
    'acquisitionChannel',
    'directApplicationUrl',
    'jobDescriptionSnapshot',
    'workAuthorization',
    'resumeVersionId',
    'applicationDeadline',
    'dateSubmitted',
    'lifecycleStatus',
    'assessmentDueDate',
    'assessmentSubmittedDate',
    'offerDecisionWindow',
    'primaryContactId',
    'primaryContactEmail',
    'lastFollowUpAt',
    'nextActionRequired',
    'notes',
  ] as const;

  for (const key of allowedKeys) {
    if (key in patch && patch[key] !== undefined) {
      cleanPatch[key] = patch[key];
    }
  }

  try {
    await updateDoc(doc(db, 'applications', appId), cleanPatch);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteApplicationDoc(appId: string): Promise<void> {
  const path = `applications/${appId}`;
  try {
    await deleteDoc(doc(db, 'applications', appId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function createActivityLogDoc(
  uid: string,
  log: ActivityLogRecord
): Promise<void> {
  const path = `activityLogs/${log.id}`;
  try {
    await setDoc(doc(db, 'activityLogs', log.id), {
      userId: uid,
      applicationId: log.applicationId,
      eventType: log.eventType,
      previousStatus: log.previousStatus ?? null,
      newStatus: log.newStatus ?? null,
      details: log.details.slice(0, 10000),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function saveUserSettingsDoc(
  uid: string,
  settings: CadenceSettings
): Promise<void> {
  const path = `userSettings/${uid}`;
  try {
    await setDoc(doc(db, 'userSettings', uid), {
      userId: uid,
      candidateName: settings.candidateName.slice(0, 120),
      candidateDegree: settings.candidateDegree.slice(0, 180),
      university: settings.university.slice(0, 180),
      defaultResume: settings.defaultResume.slice(0, 120),
      theme: settings.theme,
      followUpThresholdDays: Math.round(settings.followUpThresholdDays),
      staleWishlistDays: Math.round(settings.staleWishlistDays),
      archiveThresholdDays: Math.round(settings.archiveThresholdDays),
      dailyLogDone: settings.dailyLogDone,
      weeklyAuditDone: settings.weeklyAuditDone,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function seedUserWorkspaceIfEmpty(
  uid: string,
  seed: {
    employers: EmployerRecord[];
    contacts: ContactRecord[];
    resumes: ResumeVersionRecord[];
    applications: ApplicationRecord[];
    activityLogs: ActivityLogRecord[];
    settings: CadenceSettings;
  },
  forceSeed = false
): Promise<boolean> {
  try {
    if (!forceSeed) {
      const existingApps = await getDocs(
        query(collection(db, 'applications'), where('userId', '==', uid))
      );
      if (!existingApps.empty) {
        return false;
      }
    }

    // Batch 1: Parent collections (employers, resumeVersions, applications, userSettings)
    // Committed first so Master Gate exists()/get() rules on contacts & activityLogs pass.
    const batch1 = writeBatch(db);
    const idPrefix = uid.slice(0, 6);

    const empIdMap = new Map<string, string>();
    for (const emp of seed.employers) {
      const scopedId = `${idPrefix}_${emp.id}`;
      empIdMap.set(emp.id, scopedId);
      batch1.set(doc(db, 'employers', scopedId), {
        userId: uid,
        name: emp.name.slice(0, 120),
        scaleCategory: emp.scaleCategory.slice(0, 120),
        techFocus: emp.techFocus.slice(0, 400),
        targetDecisionMakers: emp.targetDecisionMakers.slice(0, 250),
        outreachChannels: emp.outreachChannels.slice(0, 250),
        websiteUrl: (emp.websiteUrl || '').slice(0, 500),
        createdAt: serverTimestamp(),
      });
    }

    const resIdMap = new Map<string, string>();
    for (const res of seed.resumes) {
      const scopedId = `${idPrefix}_${res.id}`;
      resIdMap.set(res.id, scopedId);
      batch1.set(doc(db, 'resumeVersions', scopedId), {
        userId: uid,
        versionCode: res.versionCode.slice(0, 64),
        fileName: res.fileName.slice(0, 180),
        storagePath: res.storagePath.slice(0, 300),
        extractedText: res.extractedText.slice(0, 30000),
        createdAt: serverTimestamp(),
      });
    }

    const appIdMap = new Map<string, string>();
    for (const app of seed.applications) {
      const scopedId = `${idPrefix}_${app.id}`;
      appIdMap.set(app.id, scopedId);
      batch1.set(doc(db, 'applications', scopedId), {
        userId: uid,
        recordKey: app.recordKey.slice(0, 200),
        employerId: app.employerId ? (empIdMap.get(app.employerId) ?? null) : null,
        companyName: app.companyName.slice(0, 100),
        divisionUnit: (app.divisionUnit || '').slice(0, 100),
        positionTitle: app.positionTitle.slice(0, 100),
        termPeriod: app.termPeriod,
        primarySkillCluster: app.primarySkillCluster,
        acquisitionChannel: app.acquisitionChannel,
        directApplicationUrl: app.directApplicationUrl.slice(0, 500),
        jobDescriptionSnapshot: (app.jobDescriptionSnapshot || '').slice(0, 20000),
        workAuthorization: app.workAuthorization,
        resumeVersionId: app.resumeVersionId ? (resIdMap.get(app.resumeVersionId) ?? null) : null,
        dateDiscovered: app.dateDiscovered,
        applicationDeadline: app.applicationDeadline ?? null,
        dateSubmitted: app.dateSubmitted ?? null,
        lifecycleStatus: app.lifecycleStatus,
        assessmentDueDate: app.assessmentDueDate ?? null,
        assessmentSubmittedDate: app.assessmentSubmittedDate ?? null,
        offerDecisionWindow: app.offerDecisionWindow ?? null,
        primaryContactId: null,
        primaryContactEmail: (app.primaryContactEmail || '').slice(0, 200),
        lastFollowUpAt: app.lastFollowUpAt ?? null,
        nextActionRequired: (app.nextActionRequired || '').slice(0, 255),
        notes: (app.notes || '').slice(0, 2000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    batch1.set(doc(db, 'userSettings', uid), {
      userId: uid,
      candidateName: seed.settings.candidateName.slice(0, 120),
      candidateDegree: seed.settings.candidateDegree.slice(0, 180),
      university: seed.settings.university.slice(0, 180),
      defaultResume: seed.settings.defaultResume.slice(0, 120),
      theme: seed.settings.theme,
      followUpThresholdDays: Math.round(seed.settings.followUpThresholdDays),
      staleWishlistDays: Math.round(seed.settings.staleWishlistDays),
      archiveThresholdDays: Math.round(seed.settings.archiveThresholdDays),
      dailyLogDone: seed.settings.dailyLogDone,
      weeklyAuditDone: seed.settings.weeklyAuditDone,
      updatedAt: serverTimestamp(),
    });

    await batch1.commit();

    // Batch 2: Child collections referencing parent employers & applications
    const batch2 = writeBatch(db);
    for (const contact of seed.contacts) {
      const parentEmp = empIdMap.get(contact.employerId);
      if (!parentEmp) continue;
      const scopedId = `${idPrefix}_${contact.id}`;
      batch2.set(doc(db, 'contacts', scopedId), {
        userId: uid,
        employerId: parentEmp,
        fullName: contact.fullName.slice(0, 120),
        roleTitle: contact.roleTitle.slice(0, 120),
        email: (contact.email || '').slice(0, 200),
        linkedinUrl: (contact.linkedinUrl || '').slice(0, 500),
        notes: (contact.notes || '').slice(0, 1000),
        createdAt: serverTimestamp(),
      });
    }

    for (const log of seed.activityLogs) {
      const parentApp = appIdMap.get(log.applicationId);
      if (!parentApp) continue;
      const scopedId = `${idPrefix}_${log.id}`;
      batch2.set(doc(db, 'activityLogs', scopedId), {
        userId: uid,
        applicationId: parentApp,
        eventType: log.eventType,
        previousStatus: log.previousStatus ?? null,
        newStatus: log.newStatus ?? null,
        details: log.details.slice(0, 10000),
        createdAt: serverTimestamp(),
      });
    }

    await batch2.commit();
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'workspace_seed');
  }
}
