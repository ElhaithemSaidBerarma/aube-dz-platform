import type { FormDefinition } from '@aube/forms';
import type { SubmissionStatus } from '@aube/shared';

export interface DocVersion {
  id: string;
  versionNo: number;
  filename: string;
  mime: string;
  size: number;
  source: string;
  slotKey: string | null;
  uploadedBy: string | null;
  scanStatus: 'PENDING_SCAN' | 'CLEAN' | 'INFECTED' | 'SCAN_ERROR';
  scanAttempts: number;
  threat: string | null;
  createdAt: string;
  deleted: boolean;
}

export interface Detail {
  id: string;
  reference: string;
  status: SubmissionStatus;
  rowVersion: number;
  applicantType: string;
  language: string;
  submittedAt: string;
  closedAt: string | null;
  anonymizedAt: string | null;
  followUpAt: string | null;
  howDidYouHear: string | null;
  assignedAdmin: { id: string; displayName: string } | null;
  category: { id: string; code: string; nameAr: string; nameFr: string; interviewRequired: boolean; hidden: boolean };
  formVersion: { id: string; versionNo: number; publishedAt: string; definition: FormDefinition };
  person: {
    id: string;
    fullName: string;
    email: string | null;
    phone: string | null;
    whatsapp: string | null;
    country: { code: string; nameAr: string; nameFr: string };
    wilaya: { id: number; nameAr: string; nameFr: string } | null;
    city: string | null;
    preferredLanguage: string | null;
    preferredChannel: string | null;
    mergedIntoPersonId: string | null;
    isPlaceholder: boolean;
  };
  organization: { id: string; legalName: string; legalForm: string | null; roleInOrganization: string | null } | null;
  answers: Record<string, unknown>;
  documents: Array<{ id: string; documentType: { code: string; nameAr: string; nameFr: string }; versions: DocVersion[] }>;
  emails: Array<{ id: string; template: string; status: string; attempts: number; lastError: string | null; createdAt: string; sentAt: string | null }>;
}

export interface NoteRow {
  id: string;
  kind: 'NOTE' | 'CONTACT';
  rowVersion: number;
  createdAt: string;
  createdBy: string;
  current: { versionNo: number; body: string; contactChannel: string | null; contactDirection: string | null; occurredAt: string | null; createdAt: string };
  versions: Array<{ versionNo: number; body: string; contactChannel: string | null; contactDirection: string | null; occurredAt: string | null; author: string; createdAt: string }>;
}

export interface Transition {
  toStatus: SubmissionStatus;
  reasonRequired: boolean;
  reopen: boolean;
  interviewConfirmationRequired: boolean;
}

export interface Duplicates {
  personId: string;
  people: Array<{ id: string; reasons: string[]; fullName: string; email: string | null; phone: string | null; submissions: Array<{ id: string; reference: string; status: SubmissionStatus; submittedAt: string; category: { nameAr: string; nameFr: string } }> }>;
  activeMerges: Array<{ id: string; sourcePersonId: string; targetPersonId: string; mergedAt: string; reason: string }>;
  organizations: Array<{ id: string; legalName: string; submissions: number }>;
}
