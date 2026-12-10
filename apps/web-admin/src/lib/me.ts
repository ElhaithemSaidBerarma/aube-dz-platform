import { useQuery } from '@tanstack/react-query';
import type { Permission } from '@aube/shared';
import { api } from './api';

export interface Me {
  id: string;
  sub: string;
  username: string;
  displayName: string;
  firstName: string;
  lastName: string;
  email: string;
  roles: string[];
  permissions: Permission[];
}
export const useMe = () => useQuery({ queryKey: ['me'], queryFn: () => api.get<Me>('/admin/me'), staleTime: 300_000 });
export const useAdmins = () => useQuery({ queryKey: ['admins'], queryFn: () => api.get<Array<{ id: string; displayName: string }>>('/admin/admins'), staleTime: 300_000 });

export interface Category {
  id: string;
  code: string;
  kind: string;
  nameAr: string;
  nameFr: string;
  descriptionAr: string;
  descriptionFr: string;
  icon: string;
  interviewRequired: boolean;
  interviewLocked: boolean;
  hiddenByFlag: boolean;
  publicationFlag: string | null;
  rowVersion: number;
  submissions: number;
  form: { id: string; status: string; visibleOnJoin: boolean; joinOrder: number; publishedVersionId: string | null } | null;
}
export const useCategories = () => useQuery({ queryKey: ['categories'], queryFn: () => api.get<Category[]>('/admin/categories'), staleTime: 60_000 });

export interface Ref {
  code: string;
  nameAr: string;
  nameFr: string;
  dialCode?: string;
  number?: string;
}
export const useReference = (kind: 'countries' | 'wilayas' | 'sectors' | 'services' | 'document-types') =>
  useQuery({ queryKey: ['ref', kind], queryFn: () => fetch(`/api/v1/public/reference/${kind}`).then((r) => r.json() as Promise<Ref[]>), staleTime: 3600_000 });
