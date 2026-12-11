import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { AppState, type NativeEventSubscription } from 'react-native';

import { api } from './api';

export type LovValue = { code: string; label: string; hidden?: boolean; isActive?: boolean; meta?: unknown };
export type LovList = { listId: string; name?: string; source?: string; values?: LovValue[] };
type LovData = { version: unknown; lists: Record<string, LovList>; index: Record<string, Map<string, LovValue>> };

let data: LovData = { version: null, lists: {}, index: {} };
let inFlight: Promise<void> | null = null;
let appStateSub: NativeEventSubscription | null = null;
const listeners = new Set<() => void>();

const buildIndex = (lists: Record<string, LovList>) => {
  const out: Record<string, Map<string, LovValue>> = {};
  for (const [listId, list] of Object.entries(lists || {})) {
    out[listId] = new Map((list.values || []).map((v) => [String(v.code).toLowerCase(), v]));
  }
  return out;
};

export function refreshLov(): Promise<void> {
  if (inFlight) return inFlight;
  const promise = api
    .request<{ version?: unknown; lists?: Record<string, LovList> }>({ method: 'get', url: '/lov/tenant' })
    .then((res) => {
      if (res.status !== 200) return;
      const lists = res.data?.lists || {};
      data = { version: res.data?.version ?? null, lists, index: buildIndex(lists) };
      listeners.forEach((l) => l());
    })
    .catch((err) => console.error('Lists of values: refresh failed', err))
    .finally(() => {
      if (inFlight === promise) inFlight = null;
    });
  inFlight = promise;
  return promise;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    refreshLov();
    appStateSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refreshLov();
    });
  }
  return () => {
    listeners.delete(listener);
    if (!listeners.size) {
      appStateSub?.remove();
      appStateSub = null;
    }
  };
}

const useLovData = () => useSyncExternalStore(subscribe, () => data, () => data);

const NO_VALUES: LovValue[] = [];

export function useLov(listId: string, { includeHidden = false, includeInactive = false } = {}) {
  const values = useLovData().lists[listId]?.values;
  return useMemo(() => {
    if (!values) return NO_VALUES;
    return values.filter((v) => (includeHidden || !v.hidden) && (includeInactive || v.isActive !== false));
  }, [values, includeHidden, includeInactive]);
}

export function useLovLookup() {
  const { index } = useLovData();
  return useCallback(
    (listId: string, code: unknown) =>
      code == null || code === '' ? undefined : index[listId]?.get(String(code).toLowerCase()),
    [index],
  );
}

export const useLovLists = () => useLovData().lists;

const key = (raw: unknown) => String(raw ?? '').trim().toUpperCase().replace(/[\s/-]+/g, '_');
const fromList = (codes: string[], aliases: Record<string, string> = {}) => (raw: unknown): string | null => {
  const k = key(raw);
  const code = aliases[k] || k;
  return codes.includes(code) ? code : null;
};

export const toTargetType = fromList(['ASC', 'DESC'], { ASCENDING: 'ASC', DESCENDING: 'DESC' });
export const toIndicatorType = fromList(['PRODUCTIVITY', 'PERFORMANCE']);

export type DropdownField = { lovListId?: string; options?: string | string[] };
export type DropdownOption = { value: string; label: string; disabled?: boolean };

const typedOptions = (options: unknown) =>
  (Array.isArray(options) ? options : String(options || '').split(','))
    .map((s) => String(s).trim())
    .filter(Boolean);

export const dropdownOptions = (
  field: DropdownField | null | undefined,
  lists: Record<string, LovList> | undefined,
  currentValue?: string,
): DropdownOption[] => {
  if (!field?.lovListId) return typedOptions(field?.options).map((o) => ({ value: o, label: o }));
  const values = lists?.[field.lovListId]?.values || [];
  const opts: DropdownOption[] = values
    .filter((v) => !v.hidden && v.isActive !== false)
    .map((v) => ({ value: v.code, label: v.label }));
  if (currentValue && !opts.some((o) => o.value === currentValue)) {
    const stored = values.find((v) => String(v.code).toLowerCase() === String(currentValue).toLowerCase());
    opts.push({ value: currentValue, label: stored?.label ?? currentValue, disabled: true });
  }
  return opts;
};

export const useTargetDirectionOptions = () => useLov('KPI_TARGET_DIRECTION');

export function useTargetDirectionLabel() {
  const lookup = useLovLookup();
  return useCallback(
    (descOrCode: unknown) => {
      const code = typeof descOrCode === 'boolean' ? (descOrCode ? 'DESC' : 'ASC') : toTargetType(descOrCode) || 'ASC';
      return lookup('KPI_TARGET_DIRECTION', code)?.label ?? code;
    },
    [lookup],
  );
}
