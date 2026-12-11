import { useSyncExternalStore } from 'react';

import { api, ApiRequestError, setApiDepartmentId } from '@/lib/api';

export type Organization = { _id: string; orgName?: string; name?: string };

export type LoginData = {
  role?: string | null;
  roles?: string[];
  listOfOrganizations?: Organization[];
  tenantId?: string | null;
  currentTenant?: { _id?: string };
};

type SwitchTenantResponse = {
  success?: boolean;
  message?: string;
  role?: string;
  roles?: string[];
  listOfOrganizations?: Organization[];
};

export type SwitchTenantResult = { success: boolean; role?: string; message?: string };

type AuthState = {
  isLoggedIn: boolean;
  role: string | null;
  roles: string[];
  listOfOrganizations: Organization[];
  currentOrg: Organization | null;
  tenantId: string | null;
  adminDepartments: Record<string, string>;
};

const SIGNED_OUT: AuthState = {
  isLoggedIn: false,
  role: null,
  roles: [],
  listOfOrganizations: [],
  currentOrg: null,
  tenantId: null,
  adminDepartments: {},
};

let state = SIGNED_OUT;
let isLoggingOut = false;
const listeners = new Set<() => void>();

const orgKey = () => state.tenantId || state.currentOrg?._id || '';

export const getAdminDepartment = (orgId: string) => state.adminDepartments[orgId] || '';

function setState(patch: Partial<AuthState>) {
  state = { ...state, ...patch };
  setApiDepartmentId(getAdminDepartment(orgKey()) || null);
  listeners.forEach((listener) => listener());
}

export function setAdminDepartment(orgId: string, id: string) {
  const adminDepartments = { ...state.adminDepartments };
  if (id) adminDepartments[orgId] = id;
  else delete adminDepartments[orgId];
  setState({ adminDepartments });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function login(data: LoginData | null | undefined) {
  isLoggingOut = false;
  const { role: r, roles: rs, listOfOrganizations: orgs = [] } = data || {};
  const next: Partial<AuthState> = {
    isLoggedIn: true,
    role: r || null,
    roles: Array.isArray(rs) && rs.length ? rs : r ? [r] : [],
    listOfOrganizations: orgs,
  };
  if (orgs.length > 0) {
    const sessionOrg = data?.tenantId && orgs.find((o) => String(o._id) === String(data.tenantId));
    const saved = state.currentOrg;
    const match = saved && orgs.find((o) => String(o._id) === String(saved._id));
    next.currentOrg = sessionOrg || match || orgs[0];
  }
  setState(next);
}

export const signOut = () => setState(SIGNED_OUT);

export async function logout() {
  if (isLoggingOut) return;
  isLoggingOut = true;
  try {
    await api.request({ method: 'post', url: '/auth/logout' });
  } catch (err) {
    console.error('Logout error:', err);
  } finally {
    signOut();
  }
}

export const setCurrentOrg = (org: Organization | null | ((prev: Organization | null) => Organization | null)) =>
  setState({ currentOrg: typeof org === 'function' ? org(state.currentOrg) : org });

export const setTenantId = (tenantId: string | null) => setState({ tenantId });

export async function switchTenant(tenant: Organization): Promise<SwitchTenantResult> {
  if (!tenant || !tenant._id) throw new Error('Invalid tenant');

  try {
    const res = await api.request<SwitchTenantResponse>({
      method: 'post',
      url: '/auth/switch-tenant',
      data: { tenantId: tenant._id },
    });

    if (res?.data?.success) {
      const next: Partial<AuthState> = { currentOrg: tenant };
      if (res.data.listOfOrganizations) next.listOfOrganizations = res.data.listOfOrganizations;
      if (res.data.role) next.role = res.data.role;
      if (Array.isArray(res.data.roles)) next.roles = res.data.roles;
      setState(next);
      return { success: true, role: res.data.role };
    }
    return { success: false, message: res?.data?.message || 'Switch failed' };
  } catch (err) {
    console.error('switchTenant error:', err);
    const data = err instanceof ApiRequestError ? (err.response?.data as { message?: string } | null) : null;
    return { success: false, message: data?.message || (err as Error).message };
  }
}

export function useAuth() {
  return useSyncExternalStore(subscribe, () => state, () => SIGNED_OUT);
}

export function useIsSignedIn() {
  return useSyncExternalStore(subscribe, () => state.isLoggedIn, () => false);
}
