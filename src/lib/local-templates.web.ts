/**
 * Web version of local-templates.ts: the state is kept in localStorage and the
 * uploaded files in IndexedDB (they can be too big for localStorage). Browsers
 * can't show Word files, so Preview downloads the file like Download does.
 */
import type { PickedFile } from './file-transfer';
import { cleanState, INITIAL_STATE, type LocalTemplate, type LocalTemplateState } from './local-templates-shared';

export { BUILT_IN_ID, INITIAL_STATE } from './local-templates-shared';
export type { LocalTemplate, LocalTemplateState } from './local-templates-shared';

const STATE_KEY = 'botsplanet.documentSpace.templates';
const DB_NAME = 'botsplanet-document-space';
const STORE = 'files';

/** How long a browser-storage request may take before it counts as failed (it can hang, e.g. when storage is blocked). */
const TIMEOUT_MS = 5000;

/** Runs one request against the files store. */
function withStore<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("This browser's storage didn't answer. Please try again.")), TIMEOUT_MS);
    const done = <V,>(settle: (v: V) => void) => (v: V) => {
      clearTimeout(timer);
      settle(v);
    };
    resolve = done(resolve);
    reject = done(reject);
    const open = indexedDB.open(DB_NAME, 1);
    open.onupgradeneeded = () => open.result.createObjectStore(STORE);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const req = run(db.transaction(STORE, mode).objectStore(STORE));
      req.onsuccess = () => {
        resolve(req.result);
        db.close();
      };
      req.onerror = () => {
        reject(req.error);
        db.close();
      };
    };
  });
}

export async function readLocalState(): Promise<LocalTemplateState> {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (!raw) return INITIAL_STATE;
    const saved = JSON.parse(raw) as Partial<LocalTemplateState>;
    // Only uploads need their files checked.
    if (!saved.uploads?.length) return cleanState(saved, () => true);
    const stored = new Set((await withStore('readonly', (s) => s.getAllKeys())).map(String));
    return cleanState(saved, (id) => stored.has(id));
  } catch {
    return INITIAL_STATE;
  }
}

export async function writeLocalState(state: LocalTemplateState) {
  localStorage.setItem(STATE_KEY, JSON.stringify(state));
}

export async function storeLocalFile(id: string, picked: PickedFile) {
  const blob = picked.webFile ?? (await (await fetch(picked.uri)).blob());
  await withStore('readwrite', (s) => s.put(blob, id));
}

export async function deleteLocalFile(id: string) {
  await withStore('readwrite', (s) => s.delete(id));
}

export async function openLocalFile(t: LocalTemplate, mode: 'preview' | 'save'): Promise<string | void> {
  const blob = await withStore<Blob | undefined>('readonly', (s) => s.get(t.id));
  if (!blob) throw new Error(`“${t.fileName}” is no longer stored in this browser.`);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = t.fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  if (mode === 'preview') return 'Browsers can’t show Word files, so it was downloaded. Open it in Word to see it.';
}
