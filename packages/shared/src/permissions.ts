/** Named permissions (docs/04 §4.5, D-45). */
export const PERMISSIONS = [
  'submissions.read',
  'submissions.update',
  'submissions.decide',
  'documents.read',
  'documents.upload',
  'exports.create',
  'audit.read',
  'cms.edit',
  'cms.publish',
  'forms.edit',
  'forms.publish',
  'categories.manage',
  'privacy.anonymize',
  'settings.manage',
  'users.manage',
] as const;
export type Permission = (typeof PERMISSIONS)[number];

/** Role → permissions policy file. Phase 1: role `admin` holds everything. */
export const ROLE_PERMISSIONS: Record<string, readonly Permission[]> = {
  admin: PERMISSIONS,
};

export function permissionsForRoles(roles: readonly string[]): Set<Permission> {
  const out = new Set<Permission>();
  for (const r of roles) for (const p of ROLE_PERMISSIONS[r] ?? []) out.add(p);
  return out;
}
