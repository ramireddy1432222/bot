import { useCallback, useEffect, useState } from 'react';

import { api } from '@/lib/api';
import { type Organization, getAdminDepartment, setAdminDepartment, setCurrentOrg, useAuth } from '@/lib/session';

export type AdminProfile = { userName?: string; profileImage?: string };
export type AdminDepartment = { _id: string; departmentName: string };
type MyDepartments = { orgWide: boolean; departments: AdminDepartment[] };
type Wallet = { balance: number; currency: string; firstTopUpAt: string | null };
type WalletResponse = { success?: boolean; wallet: Wallet };

export const COIN_RATE = 100;
const toCoins = (rupees: number) => (Number(rupees) || 0) / COIN_RATE;
export const fmtINR = (rupees: number) => '₹' + Math.round(Number(rupees) || 0).toLocaleString('en-IN');
const coinCount = (rupees: number) => toCoins(rupees).toLocaleString('en-IN', { maximumFractionDigits: 2 });
export const fmtCoins = (rupees: number) => {
  const c = toCoins(rupees);
  return `${coinCount(rupees)} ${c === 1 ? 'coin' : 'coins'}`;
};

function useQuery<T>(load: () => Promise<T>, key: string) {
  const [data, setData] = useState<T | undefined>(undefined);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let active = true;
    load()
      .then((result) => {
        if (active) setData(result);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [key, version]); // eslint-disable-line react-hooks/exhaustive-deps
  const refetch = useCallback(() => setVersion((v) => v + 1), []);
  return { data, refetch };
}

const fetchProfile = async () => (await api.request<AdminProfile>({ method: 'get', url: '/my-profile' })).data;

const fetchOrgResources = async () => {
  const { data } = await api.request<Organization & { orgName?: string }>({ method: 'get', url: '/admin/org_resources' });
  return { data };
};

const fetchMyDepartments = async () =>
  (await api.request<{ data?: MyDepartments }>({ method: 'get', url: '/admin/my-departments' })).data?.data || {
    orgWide: false,
    departments: [],
  };

async function fetchWallet() {
  try {
    const { data } = await api.request<WalletResponse>({ method: 'get', url: '/admin/wallet' });
    return data?.success ? data : null;
  } catch (err) {
    console.warn('Failed to load wallet', err);
    return null;
  }
}

export function useAdminProfile(orgId: string) {
  return useQuery(fetchProfile, orgId);
}

export function useOrgResources(orgId: string) {
  const { data } = useQuery(fetchOrgResources, orgId);
  useEffect(() => {
    const org = data?.data;
    if (org?.orgName) setCurrentOrg((prev) => ({ ...prev, orgName: org.orgName, name: org.orgName, ...org }));
  }, [data, orgId]);
}

export function useWallet(orgId: string) {
  const [wallet, setWallet] = useState<Wallet>({ balance: 0, currency: 'INR', firstTopUpAt: null });
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const data = await fetchWallet();
    if (data) setWallet(data.wallet);
    setLoading(false);
    return data;
  }, []);

  useEffect(() => {
    let active = true;
    fetchWallet().then((data) => {
      if (!active) return;
      if (data) setWallet(data.wallet);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [orgId]);

  return { balance: wallet.balance || 0, wallet, loading, refresh };
}

export function useAdminDepartmentSwitcher(orgId: string, onChange?: (id: string) => void) {
  const { data } = useQuery(fetchMyDepartments, orgId);
  useAuth();
  const selected = getAdminDepartment(orgId);

  const departments = data?.departments || [];
  const orgWide = !!data?.orgWide;

  useEffect(() => {
    if (!data || !selected) return;
    if (!departments.some((d) => d._id === selected)) {
      setAdminDepartment(orgId, '');
      onChange?.('');
    }
  }, [data]); // eslint-disable-line react-hooks/exhaustive-deps

  const allLabel = orgWide ? 'All departments' : 'All my departments';
  const options: AdminDepartment[] = [
    ...(orgWide || departments.length > 1 ? [{ _id: '', departmentName: allLabel }] : []),
    ...departments,
  ];
  const current = departments.find((d) => d._id === selected);
  const label = current?.departmentName || (options[0]?._id === '' ? allLabel : departments[0]?.departmentName);

  const select = (id: string) => {
    if (id === selected) return;
    setAdminDepartment(orgId, id);
    onChange?.(id);
  };

  return {
    visible: !!data && (orgWide || departments.length > 0),
    options,
    selected,
    label,
    canSwitch: options.length > 1,
    isActive: (d: AdminDepartment) => d._id === selected || (!selected && d._id === ''),
    select,
  };
}
