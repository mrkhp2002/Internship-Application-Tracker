# Cadence Internship Application Tracker — Security Specification

## 1. Data Invariants
1. **Multi-Tenant Isolation**: Every document in `employers`, `contacts`, `resumeVersions`, `applications`, `activityLogs`, and `userSettings` belongs strictly to a single authenticated, email-verified user (`userId == request.auth.uid`). Cross-user reads, queries, and mutations are unconditionally denied.
2. **Relational Integrity (Master Gate)**:
   - A `contact` cannot be created unless its parent `employers/{employerId}` exists and belongs to `request.auth.uid`.
   - An `activityLog` cannot be created unless its parent `applications/{applicationId}` exists and belongs to `request.auth.uid`.
3. **Immutable Audit & Identity Fields**:
   - `userId`, `createdAt`, and `recordKey` cannot be altered after creation.
   - `activityLogs` are append-only (updates are forbidden).
4. **Terminal State Locking**:
   - Once an application's `lifecycleStatus` enters a terminal state (`Offer Accepted`, `Rejected`, `Withdrawn`, `Ghosted`), subsequent updates are blocked to preserve historical conversion metrics.
5. **Temporal Integrity**:
   - `createdAt` must equal `request.time` on document creation.
   - `updatedAt` must equal `request.time` on document creation and updates.
6. **Strict Schema & Boundary Enforcement**:
   - Every string enforces explicit `.size()` bounds matching `firebase-blueprint.json`.
   - Document IDs match `^[a-zA-Z0-9_\-]+$` with max length 128 on single-document operations.
   - Shadow/unknown fields are rejected via `keys().hasOnly(...)` on create and `affectedKeys().hasOnly(...)` on update.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Identity Spoofing on Application Create**: Authenticated as `user_A`, attempt to create an application with `userId: "user_B"`.
2. **Unverified Email Write**: Authenticated with `email_verified: false`, attempt to create an employer.
3. **Shadow Field Injection on Create**: Valid application payload with an extra ghost key `isAdmin: true`.
4. **Path Variable ID Poisoning**: Attempt to create `/applications/{200-char-invalid-chars}` with `$` or `..` in document ID.
5. **Orphaned Contact Creation**: Attempt to create a `contact` referencing a non-existent `employerId`.
6. **Cross-Tenant Contact Attachment**: Attempt to create a `contact` referencing `user_B`'s `employerId`.
7. **Terminal Application Mutation**: Attempt to update `lifecycleStatus` on an application whose existing status is `Rejected` or `Offer Accepted`.
8. **Immutable Field Tampering**: Attempt to update `recordKey` or `createdAt` on an active application.
9. **Client Timestamp Forgery**: Attempt to create an application with a client-supplied `createdAt` not matching `request.time`.
10. **Oversized Payload (Denial of Wallet)**: Attempt to set `notes` to a 5,000-character string (exceeding `maxLength: 2000`).
11. **PII Cross-User Read**: Authenticated as `user_A`, attempt `get` or unfiltered `list` on `contacts` belonging to `user_B`.
12. **Activity Log Tampering**: Attempt to `update` an existing `activityLogs` entry.
