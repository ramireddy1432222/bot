import { router } from 'expo-router';

type Pending = { module: string; state: unknown };

let pending: Pending | null = null;

export function navigateWithState(module: string, params: Record<string, string | undefined> = {}, state?: unknown) {
  pending = state === undefined ? null : { module, state };
  router.setParams({ module, tab: undefined, ...params });
}

export function peekNavState<T>(module: string): T | null {
  return pending && pending.module === module ? (pending.state as T) : null;
}

export function clearNavState(module: string) {
  if (pending?.module === module) pending = null;
}
