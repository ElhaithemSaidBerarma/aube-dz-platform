import { describe, expect, it } from 'vitest';
import { SUBMISSION_STATUSES, type SubmissionStatus } from './enums';
import { TRANSITIONS, checkTransition } from './status-machine';

// docs/03 §3.3 matrix, written out independently so the test catches any drift in TRANSITIONS.
const ALLOWED: Record<SubmissionStatus, SubmissionStatus[]> = {
  NEW: ['UNDER_REVIEW', 'CONTACTED', 'REJECTED', 'WITHDRAWN'],
  UNDER_REVIEW: ['CONTACTED', 'ACCEPTED', 'REJECTED', 'WITHDRAWN'],
  CONTACTED: ['UNDER_REVIEW', 'CONTACTED', 'ACCEPTED', 'REJECTED', 'WITHDRAWN'],
  ACCEPTED: ['UNDER_REVIEW', 'COMPLETED', 'WITHDRAWN'],
  REJECTED: ['UNDER_REVIEW'],
  COMPLETED: ['UNDER_REVIEW'],
  WITHDRAWN: ['UNDER_REVIEW'],
};
const base = { reason: 'motif valable', interviewRequired: false, categoryPublicationBlocked: false, today: '2026-12-09' };

describe('status machine (docs/03 §3.3)', () => {
  for (const from of SUBMISSION_STATUSES)
    for (const to of SUBMISSION_STATUSES) {
      const allowed = ALLOWED[from].includes(to);
      it(`${from} → ${to} is ${allowed ? 'allowed' : 'refused'}`, () => {
        const r = checkTransition({ ...base, from, to });
        expect(r === 'SUBMISSION_INVALID_TRANSITION').toBe(!allowed);
      });
    }

  it('matrix table matches the documented matrix exactly', () => {
    for (const s of SUBMISSION_STATUSES) expect(TRANSITIONS[s].map((t) => t.to).sort()).toEqual([...ALLOWED[s]].sort());
  });

  it.each([
    ['NEW', 'REJECTED'],
    ['UNDER_REVIEW', 'WITHDRAWN'],
    ['REJECTED', 'UNDER_REVIEW'],
    ['ACCEPTED', 'UNDER_REVIEW'],
    ['COMPLETED', 'UNDER_REVIEW'],
  ] as const)('reason required for %s → %s', (from, to) => {
    expect(checkTransition({ ...base, from, to, reason: '' })).toBe('REASON_REQUIRED');
    expect(checkTransition({ ...base, from, to, reason: '  ' })).toBe('REASON_REQUIRED');
    expect(checkTransition({ ...base, from, to })).toBeNull();
  });

  it('no reason needed for NEW → UNDER_REVIEW', () => {
    expect(checkTransition({ ...base, from: 'NEW', to: 'UNDER_REVIEW', reason: '' })).toBeNull();
  });

  describe('interview confirmation (D-41)', () => {
    const acc = { ...base, from: 'UNDER_REVIEW' as const, to: 'ACCEPTED' as const, interviewRequired: true };
    it('refused without confirmation', () => expect(checkTransition(acc)).toBe('INTERVIEW_CONFIRMATION_REQUIRED'));
    it('refused with checkbox but no date', () => expect(checkTransition({ ...acc, interviewConfirmed: true })).toBe('INTERVIEW_CONFIRMATION_REQUIRED'));
    it('refused with a future date', () => expect(checkTransition({ ...acc, interviewConfirmed: true, interviewHeldOn: '2026-12-10' })).toBe('INTERVIEW_CONFIRMATION_REQUIRED'));
    it('accepted with checkbox and past date', () => expect(checkTransition({ ...acc, interviewConfirmed: true, interviewHeldOn: '2026-12-01' })).toBeNull());
    it('not required for other categories', () => expect(checkTransition({ ...acc, interviewRequired: false })).toBeNull());
  });

  it('cannot accept while the category is hidden by its flag', () => {
    expect(checkTransition({ ...base, from: 'UNDER_REVIEW', to: 'ACCEPTED', categoryPublicationBlocked: true })).toBe('CATEGORY_HIDDEN');
  });
});
