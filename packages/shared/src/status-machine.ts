import type { SubmissionStatus } from './enums';

/**
 * Transition matrix — docs/03 §3.3. Single source of truth for frontend and backend.
 * `reopen` marks transitions that reopen a closed/accepted file (reason required).
 */
export interface TransitionRule {
  to: SubmissionStatus;
  reasonRequired: boolean;
  reopen?: boolean;
}

export const TRANSITIONS: Record<SubmissionStatus, TransitionRule[]> = {
  NEW: [
    { to: 'UNDER_REVIEW', reasonRequired: false },
    { to: 'CONTACTED', reasonRequired: false },
    { to: 'REJECTED', reasonRequired: true },
    { to: 'WITHDRAWN', reasonRequired: true },
  ],
  UNDER_REVIEW: [
    { to: 'CONTACTED', reasonRequired: false },
    { to: 'ACCEPTED', reasonRequired: false },
    { to: 'REJECTED', reasonRequired: true },
    { to: 'WITHDRAWN', reasonRequired: true },
  ],
  CONTACTED: [
    { to: 'UNDER_REVIEW', reasonRequired: false },
    { to: 'CONTACTED', reasonRequired: false },
    { to: 'ACCEPTED', reasonRequired: false },
    { to: 'REJECTED', reasonRequired: true },
    { to: 'WITHDRAWN', reasonRequired: true },
  ],
  ACCEPTED: [
    { to: 'UNDER_REVIEW', reasonRequired: true, reopen: true },
    { to: 'COMPLETED', reasonRequired: false },
    { to: 'WITHDRAWN', reasonRequired: true },
  ],
  REJECTED: [{ to: 'UNDER_REVIEW', reasonRequired: true, reopen: true }],
  COMPLETED: [{ to: 'UNDER_REVIEW', reasonRequired: true, reopen: true }],
  WITHDRAWN: [{ to: 'UNDER_REVIEW', reasonRequired: true, reopen: true }],
};

export function findTransition(from: SubmissionStatus, to: SubmissionStatus): TransitionRule | undefined {
  return TRANSITIONS[from]?.find((t) => t.to === to);
}

export function isClosedStatus(s: SubmissionStatus): boolean {
  return s === 'REJECTED' || s === 'COMPLETED' || s === 'WITHDRAWN';
}

export type TransitionError =
  | 'SUBMISSION_INVALID_TRANSITION'
  | 'REASON_REQUIRED'
  | 'INTERVIEW_CONFIRMATION_REQUIRED'
  | 'CATEGORY_HIDDEN';

export interface TransitionInput {
  from: SubmissionStatus;
  to: SubmissionStatus;
  reason?: string | null;
  interviewConfirmed?: boolean;
  interviewHeldOn?: string | null; // YYYY-MM-DD
  interviewRequired: boolean;
  categoryPublicationBlocked: boolean;
  today: string; // YYYY-MM-DD (Africa/Algiers)
}

/** Pure check used by the API (and tests). Returns null when allowed. */
export function checkTransition(i: TransitionInput): TransitionError | null {
  const rule = findTransition(i.from, i.to);
  if (!rule) return 'SUBMISSION_INVALID_TRANSITION';
  if (rule.reasonRequired && !(i.reason && i.reason.trim().length >= 3)) return 'REASON_REQUIRED';
  if (i.to === 'ACCEPTED') {
    if (i.categoryPublicationBlocked) return 'CATEGORY_HIDDEN';
    if (i.interviewRequired) {
      if (!i.interviewConfirmed || !i.interviewHeldOn) return 'INTERVIEW_CONFIRMATION_REQUIRED';
      if (!/^\d{4}-\d{2}-\d{2}$/.test(i.interviewHeldOn) || i.interviewHeldOn > i.today)
        return 'INTERVIEW_CONFIRMATION_REQUIRED';
    }
  }
  return null;
}
